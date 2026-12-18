// "Add a recipe" helper for the recipe site.
//
// Runs as a Cloudflare Worker. The site's add.html page posts photos here with
// the family passcode. The helper asks Claude to transcribe the recipe, then
// saves the recipe and the photos to the GitHub repo in one commit. A GitHub
// Action in the repo then rebuilds the site (PDF, share card, recipe list).
//
// Secrets to set in Cloudflare (Settings > Variables and Secrets):
//   ANTHROPIC_API_KEY  key from console.anthropic.com
//   GITHUB_TOKEN       fine-grained token with Contents: read and write on the recipes repo
//   PASSCODE           the family passcode typed on the Add a recipe page
//
// Written as one file with plain fetch calls so it can be pasted straight into
// the Cloudflare dashboard editor, which has no build step for npm packages.

const REPO = "NoCoAdSpace-Claude/recipes";
const BRANCH = "main";
const SITE_ORIGIN = "https://nocoadspace-claude.github.io";
const MODEL = "claude-opus-5-5";
const MAX_PHOTOS = 4;
const MAX_PHOTO_BYTES = 6_000_000; // per photo, as base64 text

const PROMPT = `You are transcribing printed or handwritten recipes from photos for a family recipe binder.
Rules:
- Transcribe VERBATIM: keep the source's exact words, spelling, punctuation, capitalisation, abbreviations and fractions (use ½ ⅓ ¼ ¾ ⅔ characters where the source shows them). Never rewrite, correct, convert units or invent anything.
- One recipe per complete recipe on the photos. If several photos are given they may be pages of the same recipe. If a recipe is cut off and incomplete, do NOT transcribe it; mention it in a "transcriber" note on the complete recipe instead.
- Pen or pencil marks added by hand go in notes with type "handwritten", exactly as written.
- Printed tips, sidebars, "cook's notes" go in notes with type "source" and a short "label" taken from the source's own heading.
- Anything you need to tell the reader about the source (unreadable words, missing ingredient list, ingredients mentioned in steps but not listed, cut-off text, anything you were unsure how to read) goes in notes with type "transcriber". Mark unreadable words in the text as [illegible].
- If the source has no separate ingredient list, build one from the quantities and items named in the method, word for word, and add a transcriber note saying so.
- Split steps the way the source numbers or paragraphs them. A step's own heading (e.g. "10 MINUTES") goes in "label".
- "headline" is a printed kicker or section heading above the title, if there is one. "description" is the printed intro text, if any.
- Nobody reviews your transcription before it is published, so take care with every quantity.
Return ONLY JSON of this shape, with no other text:
{"recipes":[{"title":"","headline":null,"description":null,
"source":{"publication":null,"date":null,"page":null,"author":null,"url":null},
"meta":{"servings":null,"yield":null,"prep_time":null,"hands_on_time":null,"total_time":null},
"ingredients":[""],"steps":[{"label":null,"text":"","aside":null}],"nutrition":null,
"notes":[{"type":"handwritten|source|transcriber","label":null,"text":""}]}]}
If the photos show no recipe, return {"recipes":[],"problem":"short reason"}.`;

export default {
  async fetch(request, env) {
    const cors = {
      "Access-Control-Allow-Origin": SITE_ORIGIN,
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
      "Access-Control-Max-Age": "86400",
    };
    const reply = (status, body) =>
      new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
    if (request.method === "GET") return reply(200, { ok: true, service: "recipe helper" });
    if (request.method !== "POST") return reply(405, { error: "Use POST." });

    let input;
    try { input = await request.json(); } catch { return reply(400, { error: "The request could not be read." }); }

    if (!env.PASSCODE || !env.ANTHROPIC_API_KEY || !env.GITHUB_TOKEN)
      return reply(500, { error: "The helper is missing a setting (passcode, Claude key or GitHub token)." });
    if (!(await sameText(String(input.passcode || ""), env.PASSCODE)))
      return reply(401, { error: "That passcode isn't right.", code: "passcode" });
    if (input.check) return reply(200, { ok: true }); // passcode check only

    const photos = Array.isArray(input.photos) ? input.photos : [];
    if (!photos.length || photos.length > MAX_PHOTOS)
      return reply(400, { error: `Send between 1 and ${MAX_PHOTOS} photos.` });
    for (const p of photos)
      if (typeof p !== "string" || !p.length || p.length > MAX_PHOTO_BYTES || !/^[A-Za-z0-9+/=]+$/.test(p.slice(0, 200)))
        return reply(400, { error: "One of the photos is too large or isn't a JPEG." });

    // 1. Claude reads the photos.
    let out;
    try { out = await transcribe(photos, env.ANTHROPIC_API_KEY); }
    catch (e) { return reply(502, { error: e.message || "Claude could not read the photos." }); }
    const list = Array.isArray(out.recipes) ? out.recipes.filter(r => r && r.title && Array.isArray(r.ingredients) && Array.isArray(r.steps)) : [];
    if (!list.length) return reply(422, { error: out.problem ? `No recipe found: ${out.problem}` : "No recipe was found in the photo." });

    // 2. Save to GitHub in one commit.
    try {
      const gh = github(env.GITHUB_TOKEN);
      const taken = new Set((await gh.list("data/added")).concat(await gh.list("data/binder")).map(n => n.replace(/\.json$/, "")));
      const now = new Date().toISOString();
      const files = [];
      const saved = [];
      let photoPaths = null;
      for (const raw of list) {
        let id = slug(raw.title), n = 2;
        while (taken.has(id)) id = `${slug(raw.title)}-${n++}`;
        taken.add(id);
        if (!photoPaths) {
          photoPaths = photos.map((_, i) => `originals/${id}${i ? "-" + (i + 1) : ""}.jpg`);
          photos.forEach((b64, i) => files.push({ path: photoPaths[i], base64: b64 }));
        }
        const r = clean({
          schema_version: 1,
          id,
          title: raw.title,
          headline: raw.headline,
          description: raw.description,
          source: { ...(raw.source || {}), image: `${raw.title}.jpg`, photos: photoPaths, completeness: "complete" },
          meta: raw.meta,
          ingredients: raw.ingredients.map(i => String(i || "").trim()).filter(Boolean),
          steps: raw.steps.filter(st => st && st.text),
          nutrition: raw.nutrition,
          notes: raw.notes,
          added_at: now,
          added_via: "photo",
        });
        files.push({ path: `data/added/${id}.json`, text: JSON.stringify(r, null, 2) + "\n" });
        saved.push({ id, title: r.title });
      }
      await gh.commit(files, `Add recipe from photo: ${saved.map(s => s.title).join(", ")}`);
      return reply(200, { ok: true, recipes: saved });
    } catch (e) {
      return reply(502, { error: "Claude read the recipe, but it could not be saved to GitHub. " + (e.message || "") });
    }
  },
};

async function transcribe(photos, key) {
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": key,
      "anthropic-version": "2026-10-21",
      "anthropic-beta": "server-side-fallback-2026-07-01",
    },
    body: JSON.stringify({
      model: MODEL,
      max_tokens: 16000,
      output_config: { effort: "medium" },
      fallbacks: "default",
      system: PROMPT,
      messages: [{
        role: "user",
        content: [
          ...photos.map(data => ({ type: "image", source: { type: "base64", media_type: "image/jpeg", data } })),
          { type: "text", text: photos.length > 1 ? `Transcribe the recipe in these ${photos.length} photos.` : "Transcribe the recipe in this photo." },
        ],
      }],
    }),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 429 || res.status === 529) throw new Error("Claude is busy right now. Please try again in a minute.");
    if (res.status === 401) throw new Error("The Claude API key in the helper isn't working.");
    if (body.error && /credit|billing/i.test(body.error.message || "")) throw new Error("The Claude API account is out of credit.");
    throw new Error("Claude could not read the photos" + (body.error ? `: ${body.error.message}` : "."));
  }
  if (body.stop_reason === "refusal") throw new Error("Claude declined to read these photos.");
  if (body.stop_reason === "max_tokens") throw new Error("The recipe was too long to read in one go.");
  const text = (body.content || []).filter(b => b.type === "text").map(b => b.text).join("");
  const json = text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1);
  try { return JSON.parse(json); } catch { throw new Error("Claude's answer could not be understood. Please try again."); }
}

function github(token) {
  const api = async (path, init = {}) => {
    const res = await fetch(`https://api.github.com/repos/${REPO}/${path}`, {
      ...init,
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
        "User-Agent": "recipe-helper",
        ...(init.body ? { "Content-Type": "application/json" } : {}),
      },
    });
    if (res.status === 404 && init.allow404) return null;
    if (!res.ok) throw new Error(`GitHub said ${res.status} for ${path.split("?")[0]}.`);
    return res.json();
  };
  return {
    async list(dir) {
      const items = await api(`contents/${dir}?ref=${BRANCH}`, { allow404: true });
      return Array.isArray(items) ? items.map(i => i.name) : [];
    },
    async commit(files, message) {
      for (let attempt = 0; attempt < 3; attempt++) {
        const ref = await api(`git/ref/heads/${BRANCH}`);
        const parent = await api(`git/commits/${ref.object.sha}`);
        const tree = [];
        for (const f of files) {
          const blob = await api("git/blobs", {
            method: "POST",
            body: JSON.stringify(f.base64 ? { content: f.base64, encoding: "base64" } : { content: f.text, encoding: "utf-8" }),
          });
          tree.push({ path: f.path, mode: "100644", type: "blob", sha: blob.sha });
        }
        const newTree = await api("git/trees", { method: "POST", body: JSON.stringify({ base_tree: parent.tree.sha, tree }) });
        const commit = await api("git/commits", {
          method: "POST",
          body: JSON.stringify({ message, tree: newTree.sha, parents: [ref.object.sha] }),
        });
        try {
          await api(`git/refs/heads/${BRANCH}`, { method: "PATCH", body: JSON.stringify({ sha: commit.sha, force: false }) });
          return;
        } catch (e) {
          if (attempt === 2) throw e; // someone else pushed at the same moment; try again on top of theirs
        }
      }
    },
  };
}

const slug = s =>
  String(s).toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/&/g, " ")
    .replace(/[^a-z0-9\s-]/g, "").trim().replace(/[\s-]+/g, "-").slice(0, 60).replace(/-$/, "") || "recipe";

function clean(o) {
  if (Array.isArray(o)) return o.map(clean);
  if (o && typeof o === "object") {
    const r = {};
    for (const [k, v] of Object.entries(o)) if (v !== null && v !== undefined && v !== "" && !(Array.isArray(v) && !v.length)) r[k] = clean(v);
    return r;
  }
  return o;
}

// Compares the passcode without leaking how much of it matched.
async function sameText(a, b) {
  const enc = new TextEncoder();
  const [x, y] = await Promise.all([crypto.subtle.digest("SHA-256", enc.encode(a)), crypto.subtle.digest("SHA-256", enc.encode(b))]);
  const u = new Uint8Array(x), v = new Uint8Array(y);
  let d = 0;
  for (let i = 0; i < u.length; i++) d |= u[i] ^ v[i];
  return d === 0;
}

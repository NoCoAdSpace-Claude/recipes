# Setting up "Add a recipe"

The **Add a recipe** button on the site lets someone snap a photo of a recipe.
Claude reads it, and the recipe appears on the site a couple of minutes later,
with its own printable PDF and share card.

Three free or cheap accounts make that work:

| Piece | What it does | Cost |
|---|---|---|
| Anthropic API (Claude) | Reads the photo | About 5 to 15 cents per recipe, prepaid |
| GitHub token | Lets the helper save the recipe into this repo | Free |
| Cloudflare Worker | The small helper that sits between the site and Claude, so the Claude key is never on the public site | Free |

It takes about 20 minutes. Do the steps in order, and keep a notes app open to
paste the two keys into as you go. **Don't paste the keys in chat or anywhere public.**

---

## 1. Get a Claude API key

The API is separate from a Claude.ai subscription.

1. Go to **https://console.anthropic.com** and sign up (or sign in).
2. Open **Billing** (or **Plans & billing**) and buy a small amount of credit, for example $10.
3. Optional but recommended: under **Limits**, set a monthly spend limit, for example $10.
4. Open **API keys** and tap **Create key**. Name it `recipe helper`.
5. Copy the key (it starts with `sk-ant-`) into your notes. It is only shown once.

## 2. Make a GitHub token for the helper

1. On **github.com**, tap your profile picture (top right), then **Settings**.
2. Scroll to the bottom of the left menu and tap **Developer settings**.
3. Tap **Personal access tokens**, then **Fine-grained tokens**, then **Generate new token**.
4. Fill it in:
   - **Token name:** `recipe helper`
   - **Expiration:** the longest option offered (GitHub will email you before it runs out)
   - **Repository access:** **Only select repositories**, then pick **recipes**
   - **Permissions:** open **Repository permissions**, find **Contents**, and set it to **Read and write**
5. Tap **Generate token** and copy it (it starts with `github_pat_`) into your notes.

## 3. Create the helper on Cloudflare

1. Go to **https://dash.cloudflare.com/sign-up** and make a free account.
2. In the left menu open **Compute (Workers)** (it may be called **Workers & Pages**), then tap **Create**.
3. Choose **Start with Hello World**. Name it `recipe-helper` and tap **Deploy**.
4. Tap **Edit code**. Select everything in the editor and delete it.
5. Open the helper code here:
   **https://raw.githubusercontent.com/NoCoAdSpace-Claude/recipes/main/helper/worker.js**
   Select all, copy, and paste it into the Cloudflare editor. Tap **Deploy**.
6. Go back to the worker's page and open **Settings**, then **Variables and Secrets**. Add three, each with type **Secret**:

   | Variable name | Value |
   |---|---|
   | `ANTHROPIC_API_KEY` | the `sk-ant-` key from step 1 |
   | `GITHUB_TOKEN` | the `github_pat_` token from step 2 |
   | `PASSCODE` | a family passcode you make up, for example three words like `blue pancake tuesday` |

   Tap **Deploy** (or **Save**) when done.
7. On the worker's page, copy its address. It looks like
   `https://recipe-helper.YOUR-NAME.workers.dev`.

## 4. Connect it to the site

Send the worker address (not the keys) to Claude in the Recipe App project, and
Claude will plug it into the site. Or do it yourself: in this repo, open
`add.html`, tap the pencil, find the line `const HELPER = '';`, put the address
between the quotes, and commit.

Then give your son the passcode. The first time he taps **Add a recipe** he
types it once, and his phone remembers it.

---

## Good to know

- **No review step.** The recipe goes straight onto the site. Claude follows the
  same rules as the binder (word for word, pen marks marked as handwritten notes,
  anything unclear flagged in a Transcription note), but it can misread a word or
  a number. To fix or remove a recipe, edit or delete its file in `data/added/`
  on GitHub; the site rebuilds itself.
- **The passcode** keeps strangers from running up the Claude bill. To change it,
  change `PASSCODE` in Cloudflare; everyone types the new one once.
- **If it stops working**, the page shows the reason. The usual ones: Claude
  credit ran out (top up at console.anthropic.com), or the GitHub token expired
  (make a new one as in step 2 and update `GITHUB_TOKEN` in Cloudflare).
- **"Exceeded CPU" errors** from Cloudflare would mean the free plan is too
  small for big photos. Workers Paid ($5 a month) removes that limit.

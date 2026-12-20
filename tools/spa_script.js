{
const BUILTIN = JSON.parse(document.getElementById('all').textContent);
let ADDED = [];
let ALL = [...BUILTIN];
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let R = null, KEY = '';
const store = { get: (k, d) => { try { return JSON.parse(localStorage.getItem(KEY + k)) ?? d; } catch { return d; } },
                set: (k, v) => { try { localStorage.setItem(KEY + k, JSON.stringify(v)); } catch {} } };
const gstore = { get: (k, d) => { try { return JSON.parse(localStorage.getItem('recipes:' + k)) ?? d; } catch { return d; } },
                 set: (k, v) => { try { localStorage.setItem('recipes:' + k, JSON.stringify(v)); } catch {} } };
let ingDone = new Set(), stepDone = new Set();

const itemHtml = r => `<a class="item" href="#${esc(r.id)}"><span>${esc(r.headline || (r.source && r.source.publication) || 'Recipe')}</span><b>${esc(r.title)}</b></a>`;
function renderList() {
  ALL = [...BUILTIN, ...ADDED];
  $('list').innerHTML = BUILTIN.map(itemHtml).join('');
  $('added-wrap').hidden = !ADDED.length;
  $('added').innerHTML = ADDED.map(itemHtml).join('');
}
renderList();

const chipNames = [['servings','Serves'],['yield','Yield'],['prep_time','Prep'],['hands_on_time','Hands-on'],['cook_time','Cook'],['total_time','Total']];
const noteHtml = n => n.type === 'handwritten'
  ? `<div class="note handwritten"><span class="lbl">✎ Handwritten on original</span><span class="t">${esc(n.text)}</span></div>`
  : n.type === 'source' ? `<div class="note source"><span class="lbl">${esc(n.label || 'Tip')}</span>${esc(n.text)}</div>`
  : `<div class="note transcriber"><span class="lbl">Transcription note</span>${esc(n.text)}</div>`;
const block = (id, ic, title, badge, body, open) => `<details id="${id}" ${open ? 'open' : ''}><summary><span class="ic">${ic}</span>${title}<span class="badge">${badge}</span></summary><div class="dbody">${body}</div></details>`;

function renderIngs() {
  const html = R.ingredients.map((t,i) => `<li data-i="${i}" class="${ingDone.has(i)?'done':''}" role="checkbox" aria-checked="${ingDone.has(i)}"><span class="box"></span><span class="txt">${esc(t)}</span></li>`).join('');
  $('ings').innerHTML = html; $('ings-peek').innerHTML = html;
  $('ing-count').textContent = `${ingDone.size}/${R.ingredients.length}`;
}
function renderSteps() {
  const numbered = R.steps.map((s,i) => [s,i]).filter(([s]) => !s.unnumbered).map(([,i]) => i);
  const current = numbered.find(i => !stepDone.has(i));
  $('steps').innerHTML = R.steps.map((s,i) => {
    const cls = [s.unnumbered ? '' : 'num', stepDone.has(i) ? 'done' : '', i === current ? 'current' : ''].join(' ');
    return `<li data-i="${i}" class="${cls}">${s.label ? `<span class="slabel">${esc(s.label)}</span>` : ''}${esc(s.text)}${s.aside ? ` <span class="aside">${esc(s.aside)}</span>` : ''}</li>`;
  }).join('');
  $('step-count').textContent = `${stepDone.size}/${numbered.length}`;
}
for (const ul of [$('ings'), $('ings-peek')]) ul.addEventListener('click', e => {
  const li = e.target.closest('li'); if (!li) return; const i = +li.dataset.i;
  ingDone.has(i) ? ingDone.delete(i) : ingDone.add(i); store.set('ing', [...ingDone]); renderIngs();
});
$('steps').addEventListener('click', e => {
  const li = e.target.closest('li'); if (!li || !li.classList.contains('num')) return; const i = +li.dataset.i;
  stepDone.has(i) ? stepDone.delete(i) : stepDone.add(i); store.set('step', [...stepDone]); renderSteps();
});
window.resetChecks = which => { (which === 'ing' ? ingDone : stepDone).clear(); store.set(which, []); renderIngs(); renderSteps(); };

function setView(v) {
  document.body.classList.remove('view-ingredients', 'view-steps'); document.body.classList.add('view-' + v);
  $('tab-ingredients').setAttribute('aria-selected', v === 'ingredients');
  $('tab-steps').setAttribute('aria-selected', v === 'steps');
}
window.show = v => { setView(v); store.set('view', v); const seg = document.querySelector('.seg'); if (seg.getBoundingClientRect().top < 70) seg.scrollIntoView({block: 'start'}); };
window.sheet = open => $('sheetwrap').classList.toggle('open', open);
window.fontStep = d => { const n = Math.min(26, Math.max(15, gstore.get('fs', 18) + d * 2)); gstore.set('fs', n); document.documentElement.style.setProperty('--fs', n + 'px'); };
if (gstore.get('fs', null)) document.documentElement.style.setProperty('--fs', gstore.get('fs') + 'px');
window.toggleDesc = () => { const c = $('desc').classList.toggle('clamp'); $('more').textContent = c ? 'Read more' : 'Show less'; };
let lock = null;
if (!('wakeLock' in navigator)) $('wake').style.display = 'none';
window.toggleWake = async () => {
  try { if (lock) { await lock.release(); lock = null; } else { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; $('wake').classList.remove('on'); }); } }
  catch { $('wake').style.display = 'none'; }
  $('wake').classList.toggle('on', !!lock);
};
window.viewer = open => $('viewer').classList.toggle('show', open);
window.shareCard = () => { $('vimg').src = R._added ? cardImage(R) : 'cards/' + R.id + '.jpg'; viewer(true); };

function openRecipe(r) {
  R = r; KEY = 'recipe:' + r.id + ':';
  ingDone = new Set(store.get('ing', [])); stepDone = new Set(store.get('step', []));
  document.body.classList.remove('home');
  $('bar-title').textContent = r.title;
  $('kicker').textContent = r.headline || (r.source && r.source.publication) || 'Recipe';
  $('title').textContent = r.title;
  const d = $('desc'); d.classList.add('clamp'); $('more').textContent = 'Read more'; $('more').hidden = true;
  if (r.description) { d.hidden = false; d.textContent = r.description; requestAnimationFrame(() => { if (d.scrollHeight > d.clientHeight + 2) $('more').hidden = false; }); }
  else d.hidden = true;
  $('chips').innerHTML = chipNames.filter(([k]) => r.meta && r.meta[k]).map(([k,n]) => `<span class="chip"><b>${n}</b>${esc(r.meta[k])}</span>`).join('');
  const notes = r.notes || [];
  const hw = notes.filter(n => n.type === 'handwritten'), tips = notes.filter(n => n.type === 'source'), tn = notes.filter(n => n.type === 'transcriber');
  const S = r.source || {};
  const link = S.url ? (/^https?:/.test(S.url) && !S.url.endsWith('…') ? `<a href="${esc(S.url)}" target="_blank" rel="noopener">${esc(S.url)}</a>` : esc(S.url)) : '';
  const rows = [['Publication', esc(S.publication)], ['Author', esc(S.author)], ['Date', esc(S.date)], ['Page', esc(S.page)], ['Link', link]]
    .filter(([,v]) => v).map(([k,v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('');
  let ex = block('d-notes', '✎', 'Notes', hw.length ? `${hw.length} handwritten` : 'Add yours',
    hw.map(noteHtml).join('') + `<textarea id="mynotes" placeholder="Your notes for next time…"></textarea>`, hw.length > 0);
  if (tips.length) ex += block('d-tips', '💡', 'Tips from the source', tips.length, tips.map(noteHtml).join(''));
  if (r.nutrition) ex += block('d-nut', '🥗', 'Nutrition', '', `<div>${esc(r.nutrition).replace(/\n/g, '<br>')}</div>`);
  ex += block('d-src', '📖', 'Source', S.publication ? '' : 'Unnamed',
    `<dl class="kv">${rows || '<dt>Publication</dt><dd>Not named on the original</dd>'}</dl>` + tn.map(noteHtml).join('') +
    (r._added ? (r.source.asset_ids || []).map(id => `<img class="srcimg" loading="lazy" src="/_blob/${esc(id)}" alt="Photo of the original recipe">`).join('') +
      `<div id="delwrap"><button class="btn" style="margin-top:12px;max-width:none;width:100%" onclick="askDelete()">Remove this recipe</button></div>`
      : `<img class="srcimg" loading="lazy" src="originals/${esc(r.id)}.jpg" alt="Photo of the original recipe">`));
  $('extras').innerHTML = ex;
  const ta = $('mynotes'); ta.value = store.get('notes', ''); ta.addEventListener('input', () => store.set('notes', ta.value));
  setView(store.get('view', 'ingredients'));
  renderIngs(); renderSteps(); scrollTo(0, 0);
}
function route() {
  const r = ALL.find(x => x.id === location.hash.slice(1));
  sheet(false); viewer(false);
  if (r) openRecipe(r); else { document.body.className = 'home'; $('bar-title').textContent = ''; scrollTo(0, 0); }
}
addEventListener('hashchange', route);
addEventListener('scroll', () => $('appbar').classList.toggle('scrolled', scrollY > 90), { passive: true });
/*ADDON*/
route();
}

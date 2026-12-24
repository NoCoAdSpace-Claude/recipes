{
// Folders. Each person's folders are plain data, { v, folders: [{ id, name, items: [recipe ids] }], used, hidden },
// read and written only by loadFolders() and save(), so they can move to user accounts later.
// For now they live in this browser, on this device.
const RECIPES = JSON.parse(document.getElementById('all').textContent);
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const byId = id => RECIPES.find(r => r.id === id);
const count = n => n + (n === 1 ? ' recipe' : ' recipes');
const SAVE = 'recipes:folders';
const SUGGESTIONS = JSON.parse(document.getElementById('folder-suggestions').textContent); // data/folder-suggestions.json
function loadFolders() {
  let d; try { d = JSON.parse(localStorage.getItem(SAVE)); } catch {}
  return { v: 1, folders: d?.folders || [], used: d?.used || [], hidden: d?.hidden || [] };
}
let S = loadFolders();
function save() {
  try { localStorage.setItem(SAVE, JSON.stringify(S)); return true; } catch { return false; }
}
const recipesIn = f => f.items.map(byId).filter(Boolean);   // skips recipes since removed from the site

const FOLDER = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7a2 2 0 0 1 2-2h4l2 3h8a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>';
const PLUS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7a2 2 0 0 1 2-2h4l2 3h8a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM12 11v5M9.5 13.5h5"/></svg>';
const SPARK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11 4l1.8 5.2L18 11l-5.2 1.8L11 18l-1.8-5.2L4 11l5.2-1.8zM19 16v5M16.500 18.500h5"/></svg>';
const GO = '<svg class="go" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>';

const MODE = 'recipes:homeview';     // the home screen switch: 'recipes' | 'folders'
let mode = 'recipes'; try { mode = localStorage.getItem(MODE) === 'folders' ? 'folders' : 'recipes'; } catch {}
let viewing = null;                 // folder shown on the home screen
let screen = { name: 'menu' };      // panel screen: menu | edit
const here = () => byId(location.hash.slice(1));
const folder = id => S.folders.find(f => f.id === id);

/* ---------- panel ---------- */
const head = (title, back) => `<div class="fp-head${back ? ' sub' : ''}">${back ? '<button class="iconbtn" data-a="menu" aria-label="Back to folders"><svg viewBox="0 0 24 24"><path d="M15 18l-6-6 6-6"/></svg></button>' : ''}<h2 id="fp-title" tabindex="-1">${esc(title)}</h2><button class="iconbtn" data-a="close" aria-label="Close folders"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>`;

function menuHtml() {
  const r = here();
  const open = SUGGESTIONS.filter(s => !S.used.includes(s.id) && !S.hidden.includes(s.id) && (!r || s.items.includes(r.id)));
  const hidden = SUGGESTIONS.some(s => S.hidden.includes(s.id) && (!r || s.items.includes(r.id)));
  const rows = S.folders.map(f => r
    ? `<button class="frow" role="checkbox" aria-checked="${f.items.includes(r.id)}" data-a="toggle" data-id="${esc(f.id)}"><span class="box"></span><span class="n"><b>${esc(f.name)}</b><small>${count(recipesIn(f).length)}</small></span></button>`
    : `<button class="frow" data-a="view" data-id="${esc(f.id)}">${FOLDER}<span class="n"><b>${esc(f.name)}</b><small>${count(recipesIn(f).length)}</small></span>${GO}</button>`).join('');
  return head('Folders') + `<div class="fp-body">
    <button class="btn primary" data-a="new">${PLUS}Create new folder</button>
    <h3>Your folders</h3>
    ${r && S.folders.length ? `<p>Tick the folders that ${esc(r.title)} belongs in. A recipe can be in more than one.</p>` : ''}
    ${rows ? `<div class="fgroup">${rows}</div>` : '<p>No folders yet. Create one above, or start with a suggestion below.</p>'}
    <h3 id="fp-ai">AI suggestions</h3>
    ${open.length ? `<p>${r ? 'Folders this recipe would fit in, with others like it.' : 'Not sure how to organize? These come from reading your recipes.'}</p>` : `<p>${r ? 'No other suggestions for this recipe.' : 'You have been through every suggestion.'}</p>`}
    ${open.map(s => `<div class="sug"><div class="top">${SPARK}<b>${esc(s.name)}</b><span>${count(s.items.length)}</span></div><p>${esc(s.why)}</p><div class="acts"><button class="btn" data-a="review" data-id="${s.id}" aria-label="Review ${esc(s.name)}">Review</button><button class="plain" data-a="hide" data-id="${s.id}" aria-label="Hide ${esc(s.name)}">No thanks</button></div></div>`).join('')}
    ${hidden ? '<button class="plain link" data-a="unhide">Show the ones I turned down</button>' : ''}
  </div>`;
}
function editHtml() {
  const e = screen, order = e.order;
  return head(e.title, true) + `<div class="fp-body">
    <label for="fp-name">Folder name</label>
    <input id="fp-name" maxlength="40" autocomplete="off" placeholder="Sunday dinners" value="${esc(e.value)}">
    <p class="err" id="fp-err" role="alert" hidden></p>
    ${e.why ? `<p>${esc(e.why)} Untick any that don't belong.</p>` : ''}
    <h3>Recipes</h3>
    <div class="fgroup">${order.map(r => `<button class="frow" role="checkbox" aria-checked="${e.picked.has(r.id)}" data-a="pick" data-id="${esc(r.id)}"><span class="box"></span><span class="n"><b>${esc(r.title)}</b></span></button>`).join('')}</div>
    ${e.folder ? '<button class="plain link" data-a="delete">Delete this folder</button>' : ''}
  </div><div class="fp-foot"><button class="btn primary" data-a="save" id="fp-save"></button></div>`;
}
function saveLabel() {
  const b = $('fp-save'); if (!b) return;
  b.textContent = screen.folder ? 'Save changes' : screen.picked.size ? `Create folder with ${count(screen.picked.size)}` : 'Create empty folder';
}
function draw(focus) {
  $('fp').innerHTML = screen.name === 'menu' ? menuHtml() : editHtml();
  saveLabel();
  if (focus) $('fp-title').focus({ preventScroll: true });
}
function edit(o) {
  const picked = new Set(o.items || []);
  screen = { name: 'edit', value: '', ...o, picked, order: [...RECIPES].sort((a, b) => picked.has(b.id) - picked.has(a.id) || a.title.localeCompare(b.title)) };
  openPanel();
}
function openPanel() { $('fp').style.setProperty('--fp-top', $('appbar').getBoundingClientRect().bottom + 4 + 'px'); document.body.classList.add('fp-open'); $('folderbtn').setAttribute('aria-expanded', 'true'); draw(true); }
function closePanel() {
  if (!document.body.classList.contains('fp-open')) return;
  document.body.classList.remove('fp-open'); $('folderbtn').setAttribute('aria-expanded', 'false'); $('folderbtn').focus({ preventScroll: true });
}
function done(msg, undo) {
  const ok = save(); drawFolder();
  ok ? notify(msg, undo) : notify("This browser isn't letting the app save folders. Private browsing can cause that.");
}

const ACT = {
  close: closePanel,
  menu() { screen = { name: 'menu' }; draw(true); },
  new(from) { const r = here(); edit({ title: 'New folder', items: r ? [r.id] : [], fromHome: from === 'home' }); },
  mode(to) { mode = to; try { localStorage.setItem(MODE, to); } catch {} drawHome(); },
  suggest() { screen = { name: 'menu' }; openPanel(); const b = $('fp').querySelector('.fp-body'); b.scrollTop = $('fp-ai').offsetTop - b.offsetTop; },
  review(id) { const s = SUGGESTIONS.find(x => x.id === id); edit({ title: 'Suggested folder', value: s.name, why: s.why, items: s.items, from: id }); },
  hide(id) { S.hidden.push(id); save(); draw(true); },
  unhide() { S.hidden = []; save(); draw(true); },
  view(id) { closePanel(); viewing = id; drawFolder(); scrollTo(0, 0); },
  toggle(id, el) {
    const f = folder(id), r = here(), on = f.items.includes(r.id);
    f.items = on ? f.items.filter(x => x !== r.id) : [...f.items, r.id];
    el.setAttribute('aria-checked', !on); el.querySelector('small').textContent = count(recipesIn(f).length);
    done(on ? `Removed from ${f.name}` : `Added to ${f.name}`);
  },
  pick(id, el) { const p = screen.picked, on = p.has(id); on ? p.delete(id) : p.add(id); el.setAttribute('aria-checked', !on); saveLabel(); },
  save() {
    const name = $('fp-name').value.trim(), err = $('fp-err');
    const clash = S.folders.some(f => f.id !== screen.folder && f.name.toLowerCase() === name.toLowerCase());
    if (!name || clash) { err.textContent = name ? 'You already have a folder with that name.' : 'Give the folder a name first.'; err.hidden = false; $('fp-name').focus(); return; }
    const items = screen.order.filter(r => screen.picked.has(r.id)).map(r => r.id);
    if (screen.folder) { Object.assign(folder(screen.folder), { name, items }); closePanel(); done('Folder saved'); return; }
    S.folders.push({ id: 'f' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7), name, items, ...(screen.from && { from: screen.from }) });
    if (screen.from) S.used.push(screen.from);
    navigator.storage?.persist?.().catch(() => {});   // ask the browser not to clear them
    if (screen.fromHome) closePanel(); else { screen = { name: 'menu' }; draw(true); }
    done(`${name} created`);
  },
  delete() {
    const before = JSON.stringify(S), id = screen.folder, from = folder(id).from;
    S.folders = S.folders.filter(f => f.id !== id); S.used = S.used.filter(x => x !== from); viewing = null; closePanel();
    done('Folder deleted. The recipes are still here.', () => { S = JSON.parse(before); viewing = id; save(); drawFolder(); });
  },
  edit() { const f = folder(viewing); edit({ title: 'Edit folder', value: f.name, items: f.items, folder: f.id }); },
  all() { viewing = null; drawFolder(); scrollTo(0, 0); },
};
addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b) { e.preventDefault(); ACT[b.dataset.a](b.dataset.id, b); } });
addEventListener('keydown', e => {
  if (!document.body.classList.contains('fp-open')) return;
  if (e.key === 'Escape') closePanel();
  if (e.key === 'Enter' && e.target.id === 'fp-name') ACT.save();
  if (e.key === 'Tab') {
    const f = [...$('fp').querySelectorAll('button,input')], a = document.activeElement;
    if (e.shiftKey && (a === f[0] || a.id === 'fp-title')) { e.preventDefault(); f.at(-1).focus(); }
    else if (!e.shiftKey && a === f.at(-1)) { e.preventDefault(); f[0].focus(); }
  }
});
$('folderbtn').addEventListener('click', () => { if (document.body.classList.contains('fp-open')) return closePanel(); screen = { name: 'menu' }; openPanel(); });
addEventListener('hashchange', () => { document.body.classList.remove('fp-open'); });

/* ---------- home screen: Recipes | Folders switch ---------- */
function drawHome() {
  const on = mode === 'folders';
  $('home').classList.toggle('byfolder', on);
  $('vs-recipes').setAttribute('aria-pressed', !on); $('vs-folders').setAttribute('aria-pressed', on);
  $('vs-recipes').innerHTML = `Recipes<span class="count">${RECIPES.length}</span>`;
  $('vs-folders').innerHTML = `Folders<span class="count">${S.folders.length}</span>`;
  const rows = S.folders.map(f => `<button class="frow" data-a="view" data-id="${esc(f.id)}">${FOLDER}<span class="n"><b>${esc(f.name)}</b><small>${count(recipesIn(f).length)}</small></span>${GO}</button>`).join('');
  const more = SUGGESTIONS.some(s => !S.used.includes(s.id) && !S.hidden.includes(s.id));
  $('folderlist').innerHTML = (rows ? `<div class="fgroup">${rows}</div>` : '<p>No folders yet. Create one, or start with an AI suggestion.</p>') +
    `<div class="flacts"><button class="btn" data-a="new" data-id="home">${PLUS}Create new folder</button>${more ? '<button class="btn" data-a="suggest">' + SPARK + 'AI suggestions</button>' : ''}</div>`;
}

/* ---------- a folder on the home screen ---------- */
function drawFolder() {
  drawHome();
  const f = viewing && folder(viewing);
  $('home').classList.toggle('infolder', !!f);
  if (!f) { viewing = null; return; }
  const list = recipesIn(f);
  $('folderview').innerHTML = `<button class="plain back" data-a="all">${mode === 'folders' ? 'All folders' : 'All recipes'}</button><div class="kicker" style="margin-top:4px">Folder</div><h1>${esc(f.name)}</h1>
    <div class="homeacts"><button class="btn" data-a="edit">Edit folder</button></div>
    <div class="list">${list.map(r => `<a class="item" href="#${esc(r.id)}"><span>${esc(r.headline || (r.source && r.source.publication) || 'Recipe')}</span><b>${esc(r.title)}</b></a>`).join('') || '<p class="none">Nothing in here yet. Choose Edit folder to add recipes.</p>'}</div>`;
}
let timer;
function notify(msg, undo) {
  const t = $('toast'); t.textContent = msg;
  if (undo) { const b = document.createElement('button'); b.textContent = 'Undo'; b.onclick = () => { undo(); t.classList.remove('show'); }; t.append(b); }
  t.classList.add('show'); clearTimeout(timer); timer = setTimeout(() => t.classList.remove('show'), undo ? 7000 : 3500);
}

// Another tab or window changed the folders.
addEventListener('storage', e => { 
  if (e.key !== SAVE) return;
  S = loadFolders(); drawFolder();
  if (!document.body.classList.contains('fp-open')) return;
  if (screen.folder && !folder(screen.folder)) closePanel(); else if (screen.name === 'menu') draw();
 });
drawHome();
}

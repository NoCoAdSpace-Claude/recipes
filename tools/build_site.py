"""Rebuilds the site from the recipe data in this repo.

  data/binder/*.json   the original binder recipes (order in data/binder/order.json)
  data/added/*.json    recipes added from photos on the site (newest first)
  data/folder-suggestions.json   the AI suggestions shown in the Folders menu

For any recipe without a printable page yet, this renders pdfs/<id>.pdf and the
share card cards/<id>.jpg, then refreshes pdfs/all-recipes.pdf and index.html.
Run from the repo root:  python tools/build_site.py
"""
import glob, json, os, re, subprocess, sys, tempfile
from PIL import Image
from pypdf import PdfWriter
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from card import doc, page_html, render_fit
from weasyprint import HTML

TPL = os.path.dirname(os.path.abspath(__file__))
SITE = os.path.dirname(TPL)
P = lambda *a: os.path.join(SITE, *a)
load = lambda f: json.load(open(f, encoding="utf-8"))

binder = [load(P("data", "binder", i + ".json")) for i in load(P("data", "binder", "order.json"))]
added = sorted((load(f) for f in glob.glob(P("data", "added", "*.json"))), key=lambda r: r.get("added_at", ""), reverse=True)
recipes = binder + added
ids = {r["id"] for r in recipes}

# Printable page + share card for recipes that don't have them yet.
new = []
for r in recipes:
    pdf = P("pdfs", r["id"] + ".pdf")
    if os.path.exists(pdf) and os.path.exists(P("cards", r["id"] + ".jpg")):
        continue
    scale, lines = render_fit(r)
    HTML(string=doc(page_html(r, scale, lines))).write_pdf(pdf)
    with tempfile.TemporaryDirectory() as t:
        subprocess.run(["pdftoppm", "-png", "-r", "150", "-singlefile", pdf, f"{t}/card"], check=True)
        im = Image.open(f"{t}/card.png").convert("RGB"); im.thumbnail((1275, 1650)); im.save(P("cards", r["id"] + ".jpg"), quality=85)
    new.append(r["id"]); print("rendered", r["id"])

# Files of recipes that were removed from data/.
for folder, pat in (("pdfs", r"(.+)\.pdf$"), ("cards", r"(.+)\.jpg$"), ("originals", r"(.+?)(-\d+)?\.jpg$")):
    for f in os.listdir(P(folder)):
        m = re.match(pat, f)
        if m and f != "all-recipes.pdf" and m.group(1) not in ids and f[:-4] not in ids:
            os.remove(P(folder, f)); print("removed", folder, f)

# All recipes in one PDF, rebuilt only when the set of recipes changes.
order = [r["id"] for r in recipes]
lst = P("pdfs", "all-recipes.json")
if new or not os.path.exists(lst) or load(lst) != order:
    w = PdfWriter()
    for i in order: w.append(P("pdfs", i + ".pdf"))
    w.write(P("pdfs", "all-recipes.pdf"))
    json.dump(order, open(lst, "w"), indent=1)

# index.html
T = open(f"{TPL}/app_template.html", encoding="utf-8").read()
head, rest = T.split('<body class="view-ingredients">')
markup = rest.split('<!-- Recipe data')[0]
head = head.replace("<title>Recipe</title>", '''<title>Recipes</title>
<link rel="manifest" href="manifest.webmanifest">
<link rel="apple-touch-icon" href="apple-touch-icon.png">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="Recipes">
<meta name="apple-mobile-web-app-status-bar-style" content="default">''')
extra_css = """
<style>
[hidden]{display:none!important}
#home .list{display:grid;gap:10px;margin:8px 0 40px}
#home a.item{display:flex;flex-direction:column;gap:2px;padding:14px 16px;min-height:60px;background:var(--card);border-radius:16px;text-decoration:none;color:inherit;box-shadow:0 1px 2px #0001}
#home a.item span{font-size:.72rem;color:var(--accent);font-weight:700;letter-spacing:.06em;text-transform:uppercase}
#home a.item b{font-size:1.05rem}
#home #added{margin-bottom:8px}
h2.sec{font-size:.75rem;letter-spacing:.12em;text-transform:uppercase;color:var(--muted);margin:18px 2px 8px}
body.home #recipe,body.home .actions,body.home .appbar .rb{display:none!important}
body:not(.home) #home{display:none}
.homeacts{display:flex;gap:10px;margin:4px 0 14px}.homeacts .btn{max-width:none;text-decoration:none}
#toast{position:fixed;left:50%;width:max-content;bottom:90px;transform:translateX(-50%);background:#2b2622;color:#fff;padding:12px 18px;border-radius:12px;z-index:50;opacity:0;pointer-events:none;transition:opacity .2s;max-width:90vw}
#toast.show{opacity:1}
.viewer{position:fixed;inset:0;z-index:40;background:#000d;display:none;flex-direction:column;align-items:center;justify-content:center;padding:16px}
.viewer.show{display:flex}
.viewer img{max-width:100%;max-height:78vh;border-radius:6px;background:#fff}
.viewer p{color:#fff;text-align:center;margin:12px 8px;font-size:.9rem}
.viewer button{min-height:48px;padding:0 24px;border-radius:14px;border:0;background:#fff;color:#2b2622;font-weight:700}
</style>"""
DL = '<svg viewBox="0 0 24 24"><path d="M12 3v12M7 10l5 5 5-5M5 21h14"/></svg>'
CAM = '<svg viewBox="0 0 24 24"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>'
markup = markup.replace('<main class="wrap">', f'''<section id="home" class="wrap"><div class="kicker">Recipe binder</div><h1>Recipes</h1>
<div class="homeacts"><a class="btn primary" href="add.html">{CAM}Add a recipe</a><a class="btn" href="pdfs/all-recipes.pdf" download="All recipes.pdf">{DL}All as PDF</a></div>
<div id="added-wrap" hidden><h2 class="sec">Added from photos</h2><div class="list" id="added"></div><h2 class="sec">From the binder</h2></div>
<div class="list" id="list"></div></section>
<div id="recipe"><main class="wrap">''').replace('</main>', '</main></div>')
for b in ['aria-label="Smaller text"', 'aria-label="Larger text"', 'id="wake"']:
    markup = markup.replace('class="iconbtn fontbtn" ' + b, 'class="iconbtn fontbtn rb" ' + b).replace('class="iconbtn" ' + b, 'class="iconbtn rb" ' + b)
markup = markup.replace("onclick=\"history.length > 1 ? history.back() : location.href='index.html'\"", "onclick=\"location.hash=''\"").replace('class="iconbtn" aria-label="Back to recipes"', 'class="iconbtn rb" aria-label="Back to recipes"')
markup = re.sub(r'<button class="btn pdf".*?</button>', f'<button class="btn pdf" id="pdfbtn" aria-label="Download PDF" onclick="pdfThis()">{DL}<span class="lbl">PDF</span></button>', markup, flags=re.S)
markup += '<div id="toast" role="status"></div><div class="viewer" id="viewer"><img id="vimg" alt="Recipe card"><p>Press and hold the card, then choose Save to Photos (or Add to Photos).</p><button onclick="viewer(false)">Done</button></div>'
STANDALONE = r"""
ADDED = BUILTIN.filter(r => r.added_at); BUILTIN.splice(0, BUILTIN.length, ...BUILTIN.filter(r => !r.added_at)); renderList();
window.toast = msg => { const t = $('toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove('show'), 3500); };
window.pdfThis = () => { const a = document.createElement('a'); a.href = 'pdfs/' + R.id + '.pdf'; a.download = R.title + '.pdf'; document.body.appendChild(a); a.click(); a.remove(); };
window.shareCard = async () => {
  const src = 'cards/' + R.id + '.jpg';
  try {
    const blob = await (await fetch(src)).blob();
    const file = new File([blob], R.title + '.jpg', { type: 'image/jpeg' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: R.title }); return; }
  } catch (e) { if (e && e.name === 'AbortError') return; }
  $('vimg').src = src; viewer(true);
};
"""
script = open(f"{TPL}/spa_script.js", encoding="utf-8").read().replace("/*ADDON*/", STANDALONE)
old_img = '`<img class="srcimg" loading="lazy" src="originals/${esc(r.id)}.jpg" alt="Photo of the original recipe">`'
assert old_img in script
script = script.replace(old_img, '(S.photos || [`originals/${r.id}.jpg`]).map(p => `<img class="srcimg" loading="lazy" src="${esc(p)}" alt="Photo of the original recipe">`).join(\'\')')
embed = lambda d: json.dumps(d, ensure_ascii=False).replace("</", "<\\/")
data = embed(recipes)

# Folders: the button in the top bar, the menu, and the suggestions (minus recipes since removed).
suggestions = [{**s, "items": [i for i in s["items"] if i in ids]} for s in load(P("data", "folder-suggestions.json"))]
suggestions = [s for s in suggestions if s["items"]]
folders_css, folders_js = (open(f"{TPL}/folders.{x}", encoding="utf-8").read() for x in ("css", "js"))
extra_css += f"\n<style>\n{folders_css}</style>"
FOLDER_BTN = '''  <button class="iconbtn" id="folderbtn" aria-haspopup="dialog" aria-expanded="false" aria-controls="fp">
    <span>Folders</span><svg viewBox="0 0 24 24"><path d="M3 7a2 2 0 0 1 2-2h4l2 3h8a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg></button>
'''
markup = markup.replace("</header>", FOLDER_BTN + "</header>", 1).replace('<section id="home" class="wrap">', '<section id="home" class="wrap"><div id="folderview"></div>')
SWITCH = '''<div class="vs" role="group" aria-label="Show"><button id="vs-recipes" data-a="mode" data-id="recipes">Recipes</button><button id="vs-folders" data-a="mode" data-id="folders">Folders</button></div>
<div id="folderlist"></div>
'''
assert markup.count('<div id="added-wrap"') == 1
markup = markup.replace('<div id="added-wrap"', SWITCH + '<div id="added-wrap"')
markup += '<div class="fp-bg" data-a="close"></div><div class="fp" id="fp" role="dialog" aria-modal="true" aria-labelledby="fp-title"></div>'
page = head.replace("</head>", extra_css + "</head>") + '<body class="home">' + markup + f'<script type="application/json" id="all">{data}</script><script type="application/json" id="folder-suggestions">{embed(suggestions)}</script><script>{script}</script><script>\n{folders_js}</script></body></html>'
open(P("index.html"), "w", encoding="utf-8").write(page)
print("index.html", len(page), "bytes,", len(binder), "binder +", len(added), "added recipes")

"""Binder page layout (US Letter, 3-hole gutter) shared by the PDF and the share card.
Copied from the Recipe App project's Template/build.py so the site can be rebuilt here."""
import html
from weasyprint import HTML

E = lambda s: html.escape(s or "")

CSS = r"""
@page { size: Letter; margin: 0; }
* { box-sizing: border-box; }
html { font-size: calc(10.5pt * var(--s, 1)); }
body { margin: 0; font-family: 'Liberation Sans', 'DejaVu Sans', sans-serif; color: #2b2622; }
.page { position: relative; width: 8.5in; height: 11in; padding: 0.55in 0.6in 1.25in 1.15in; overflow: hidden; background: #fff; }
/* binder gutter: keep-clear zone + 3-hole guides */
.gutter { position: absolute; left: 0; top: 0; bottom: 0; width: 0.85in; border-right: 1px dashed #e2d6cc; }
.hole { position: absolute; left: 0.32in; width: 0.28in; height: 0.28in; border-radius: 50%;
        border: 1px solid #e2d6cc; }
.gutter-label { position: absolute; left: 0.12in; top: 50%; transform: rotate(-90deg); transform-origin: left top;
        font-size: 6.5pt; letter-spacing: 0.12em; color: #cbbcb0; text-transform: uppercase; white-space: nowrap; }
.kicker { font-size: 0.78rem; letter-spacing: 0.14em; text-transform: uppercase; color: #b5523b; font-weight: bold; }
h1 { font-family: 'DejaVu Serif', serif; font-weight: bold; font-size: 2.15rem; line-height: 1.1; margin: 0.1rem 0 0.35rem; }
.desc { font-family: 'DejaVu Serif', serif; font-style: italic; font-size: 0.88rem; line-height: 1.4; color: #5a4f47; margin: 0 0 0.5rem; }
.meta { margin: 0.15rem 0 0.6rem; }
.chip { display: inline-block; margin: 0 0.3rem 0.25rem 0; border: 1px solid #e6d3c5; background: #fbf4ee; border-radius: 99px; padding: 0.16rem 0.6rem; font-size: 0.78rem; }
.chip b { color: #b5523b; font-weight: bold; text-transform: uppercase; letter-spacing: 0.06em; font-size: 0.68rem; margin-right: 0.25rem; }
.rule { height: 2px; background: #b5523b; margin: 0 0 0.7rem; }
.cols { display: table; width: 100%; table-layout: fixed; }
.ing { display: table-cell; width: 37%; vertical-align: top; padding-right: 0.3in; }
.steps { display: table-cell; vertical-align: top; }
h2 { font-size: 0.8rem; letter-spacing: 0.16em; text-transform: uppercase; color: #b5523b; margin: 0 0 0.45rem;
     padding-bottom: 0.25rem; border-bottom: 1px solid #ecdcd0; }
ul.ing-list { list-style: none; margin: 0; padding: 0; }
ul.ing-list li { position: relative; padding: 0.22rem 0 0.22rem 1.25rem; font-size: 0.92rem; line-height: 1.3;
                 border-bottom: 1px dotted #eadfd6; }
ul.ing-list li:before { content: ""; position: absolute; left: 0; top: 0.36rem; width: 0.62rem; height: 0.62rem;
                 border: 1.2px solid #b9a597; border-radius: 2px; }
ol.step-list { list-style: none; margin: 0; padding: 0; counter-reset: st; }
ol.step-list li { position: relative; padding: 0 0 0.6rem 2rem; font-size: 0.92rem; line-height: 1.42; }
ol.step-list li.num { counter-increment: st; }
ol.step-list li.num:before { content: counter(st); position: absolute; left: 0; top: 0; width: 1.35rem; height: 1.35rem;
                 border-radius: 50%; background: #b5523b; color: #fff; font-weight: bold; font-size: 0.78rem;
                 text-align: center; line-height: 1.35rem; }
.step-label { display: block; font-weight: bold; font-size: 0.72rem; letter-spacing: 0.1em; text-transform: uppercase; color: #7d6a5d; }
.aside { font-style: italic; color: #5a4f47; }
.bottom { margin-top: 0.5rem; }
.note { border-radius: 6px; padding: 0.4rem 0.6rem; margin: 0 0 0.35rem; font-size: 0.82rem; line-height: 1.35; }
.note .lbl { font-weight: bold; font-size: 0.66rem; letter-spacing: 0.12em; text-transform: uppercase; display: block; margin-bottom: 0.08rem; }
.note.source { background: #f4f1e8; }
.note.source .lbl { color: #6d7a3a; }
.note.handwritten { border: 1px solid #c9d6ea; background: #f3f7fd; color: #1d3f78; }
.note.handwritten .hw { font-family: 'DejaVu Serif', serif; font-style: italic; font-size: 1rem; }
.note.handwritten .lbl { color: #3b5f9a; }
.note.transcriber { background: none; border-left: 3px solid #d9cfc6; border-radius: 0; color: #7a6f67; font-size: 0.74rem; padding: 0.15rem 0.5rem; }
.note.transcriber .lbl { color: #9a8e85; }
.nutrition { font-size: 0.76rem; color: #5a4f47; margin: 0.15rem 0 0.35rem; }
.nutrition b { color: #2b2622; }
.myn { border-top: 1px solid #ecdcd0; padding-top: 0.25rem; font-size: 0.66rem; letter-spacing: 0.12em; text-transform: uppercase; color: #b5523b; font-weight: bold; }
.ln { height: 0.27in; border-bottom: 1px solid #e3d6cb; }
ul.ing-list li.blank { height: 0.3in; }
.blank-step .ln { height: 0.3in; }
.footer { position: absolute; left: 1.15in; right: 0.6in; bottom: 0.45in; display: flex; align-items: center; justify-content: space-between; gap: 0.25in; border-top: 2px solid #2b2622;
          padding-top: 0.12in; font-size: 0.7rem; color: #5a4f47; }
.footer .src { flex: 1 1 auto; line-height: 1.35; }
.share { flex: 0 0 auto; display: flex; align-items: center; gap: 0.08in; border: 1.5px solid #b5523b; color: #b5523b;
         border-radius: 99px; padding: 0.05in 0.14in 0.05in 0.08in; font-weight: bold; font-size: 0.74rem; text-decoration: none; }
.share svg { width: 0.22in; height: 0.22in; }
.share small { display: block; font-weight: normal; color: #8a7b70; font-size: 0.6rem; }
.blank .lines-ing { height: 100%; }
"""

SHARE_SVG = ('<svg viewBox="0 0 24 24" fill="none" stroke="#b5523b" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'
             '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>')

def holes():
    # Standard 3-hole punch: centres 4.25in apart, middle hole at page centre.
    return "".join(f'<div class="hole" style="top:{y-0.14}in"></div>' for y in (1.25, 5.5, 9.75))

def chips(meta):
    names = [("servings", "Serves"), ("yield", "Yield"), ("prep_time", "Prep"), ("hands_on_time", "Hands-on"), ("cook_time", "Cook"), ("total_time", "Total")]
    return "".join(f'<span class="chip"><b>{n}</b>{E(meta[k])}</span>' for k, n in names if meta.get(k))

def source_line(r):
    s = r["source"]
    parts = [p for p in (s.get("publication"), s.get("author") and f"by {s['author']}", s.get("date"),
                         s.get("page") and f"p. {s['page']}") if p]
    line = " · ".join(E(p) for p in parts) or "Source publication not named on the original"
    if s.get("url"):
        line += f"<br>{E(s['url'])}"
    return f"<b>Source:</b> {line}<br>Original: {E(s['image'])}"

def note_html(n):
    if n["type"] == "handwritten":
        return f'<div class="note handwritten"><span class="lbl">✎ Handwritten note on original</span><span class="hw">{E(n["text"])}</span></div>'
    if n["type"] == "source":
        return f'<div class="note source"><span class="lbl">{E(n.get("label","Tip"))}</span>{E(n["text"])}</div>'
    return f'<div class="note transcriber"><span class="lbl">Transcription note</span>{E(n["text"])}</div>'

def step_html(st):
    cls = "" if st.get("unnumbered") else "num"
    lab = f'<span class="step-label">{E(st["label"])}</span>' if st.get("label") else ""
    aside = f' <span class="aside">{E(st["aside"])}</span>' if st.get("aside") else ""
    return f'<li class="{cls}">{lab}{E(st["text"])}{aside}</li>'

def page_html(r, scale=1.0, lines_in=0.55, share_href=None):
    kicker = r.get("headline") or r["source"].get("publication") or "Recipe"
    desc = f'<p class="desc">{E(r["description"])}</p>' if r.get("description") else ""
    nut = f'<div class="nutrition"><b>Nutrition</b> — {E(r["nutrition"]).replace(chr(10), '<br>')}</div>' if r.get("nutrition") else ""
    notes = "".join(note_html(n) for n in r.get("notes", []))
    tag = "a" if share_href else "div"
    href = f' href="{E(share_href)}" id="share"' if share_href else ""
    return f"""
<div class="page" style="--s:{scale}; --lines:{lines_in}in">
  <div class="gutter">{holes()}<div class="gutter-label">Binder edge · keep clear</div></div>
  <div class="kicker">{E(kicker)}</div>
  <h1>{E(r['title'])}</h1>
  {desc}
  <div class="meta">{chips(r.get('meta', {}))}</div>
  <div class="rule"></div>
  <div class="cols">
    <div class="ing"><h2>Ingredients</h2><ul class="ing-list">{''.join(f'<li>{E(i)}</li>' for i in r['ingredients'])}</ul></div>
    <div class="steps"><h2>Step by step</h2><ol class="step-list">{''.join(step_html(s) for s in r['steps'])}</ol></div>
  </div>
  <div class="bottom">
    {notes}{nut}
    <div class="myn">My notes</div>{"".join('<div class="ln"></div>' for _ in range(int(lines_in / 0.27 + 0.01)))}
  </div>
  <div class="footer">
    <div class="src">{source_line(r)}</div>
    <{tag} class="share"{href}>{SHARE_SVG}<span>Share recipe<small>App: snaps this card to your Photos</small></span></{tag}>
  </div>
</div>"""

def doc(body, extra_head=""):
    return f'<!DOCTYPE html><html><head><meta charset="utf-8"><title>Recipe</title><style>{CSS}</style>{extra_head}</head><body>{body}</body></html>'

def fits(r, scale, lines):
    body = (page_html(r, scale, lines)
            .replace('class="page" style="', 'class="page" style="height:auto; overflow:visible; padding-bottom:0.45in; ', 1)
            .replace('class="footer"', 'class="footer" style="position:static; margin-top:0.2in"', 1))
    return len(HTML(string=doc(body)).render().pages) == 1

def render_fit(r):
    """Shrink type until the recipe fits on one page; give leftover room to the 'My notes' lines."""
    scale = 1.0
    while not fits(r, scale, 0.55) and scale > 0.7:
        scale = round(scale - 0.03, 2)
    lines = 0.55
    while lines + 0.27 <= 2.44 and fits(r, scale, lines + 0.27):
        lines += 0.27
    return scale, lines

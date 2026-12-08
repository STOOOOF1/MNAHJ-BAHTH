#!/usr/bin/env python3
"""يبني «حقيبة المراجعة» من فصول Markdown.

المخرجات:
  files/مناهج-البحث-مرجع.md      المرجع الموحّد (يدخل في برومبت التصحيح)
  build/out/hqiba.html             الكتيّب للطباعة
ثم يُطبع PDF عبر build/print.js
"""
import html
import json
import re
import sys
from pathlib import Path

import markdown

ROOT = Path(__file__).resolve().parent.parent
CH = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "build" / "chapters"
OUT = ROOT / "build" / "out"
OUT.mkdir(parents=True, exist_ok=True)

AR = str.maketrans("0123456789", "٠١٢٣٤٥٦٧٨٩")
PG = re.compile(r"\(ص\s*([0-9٠-٩][0-9٠-٩\s،,\-–و]*)\)")
BLOCK = re.compile(r"^:::[ \t]*(\w+)[ \t]*([^\n]*?)[ \t]*\n(.*?)\n:::[ \t]*$", re.S | re.M)


def md(text):
    out = markdown.markdown(text.strip(), extensions=["tables", "sane_lists"])
    return PG.sub(lambda m: f'<span class="pg">ص {m.group(1).strip()}</span>', out)


def split_meta(rest):
    parts = [p.strip() for p in rest.split("|")]
    label = parts[0] if parts else ""
    page = parts[1] if len(parts) > 1 else ""
    page = page.replace("ص", "").strip()
    return label, page


def parse(path):
    raw = path.read_text(encoding="utf-8")
    m = re.search(r"^#\s+(.+)$", raw, re.M)
    title = m.group(1).strip() if m else path.stem
    pm = re.search(r"pages:\s*([0-9]+)\s*[-–]\s*([0-9]+)", raw)
    pages = (int(pm.group(1)), int(pm.group(2))) if pm else None
    num = int(re.sub(r"\D", "", path.stem))
    plc, essay, quiz, big = [], "", "", ""
    parts, pos = [], 0
    body = raw[m.end():] if m else raw
    body = re.sub(r"<!--.*?-->", "", body, flags=re.S)
    for b in BLOCK.finditer(body):
        parts.append(("md", body[pos:b.start()]))
        kind, rest, inner = b.group(1), b.group(2), b.group(3)
        if kind == "plc":
            plc = [re.sub(r"^[-*]\s*", "", l).strip() for l in inner.splitlines() if l.strip()]
        elif kind == "essay":
            essay = inner
        elif kind == "quiz":
            quiz = inner
        elif kind == "big":
            big = inner
        else:
            parts.append((kind, rest, inner))
        pos = b.end()
    parts.append(("md", body[pos:]))
    return dict(num=num, title=title, pages=pages, parts=parts, plc=plc,
                essay=essay, quiz=quiz, big=big, raw=raw)


def short_title(t):
    return re.sub(r"^الوحدة\s*[0-9٠-٩]+\s*[·:\-–]\s*", "", t)


def render_chapter(c):
    pr = f'المذكرة ص {c["pages"][0]}–{c["pages"][1]}' if c["pages"] else ""
    h = [f'<section class="chap" id="u{c["num"]}">',
         f'<header class="ch-h"><span class="no">{str(c["num"]).translate(AR)}</span>'
         f'<h1>{html.escape(short_title(c["title"]))}</h1><span class="src">{pr}</span>'
         '<span class="boxes"><i>①</i><i>②</i><i>③</i></span></header>',
         f'<div class="big"><span class="lyr">① التصوّر</span>{md(c["big"])}</div>',
         '<div class="body">']
    for p in c["parts"]:
        if p[0] == "md":
            if p[1].strip():
                h.append(md(p[1]))
        elif p[0] == "def":
            term, page = split_meta(p[1])
            pg = f'<span class="pg">ص {page}</span>' if page else ""
            h.append(f'<div class="def"><b class="term">{html.escape(term)}</b>{pg}{md(p[2])}</div>')
        elif p[0] == "detail":
            label, page = split_meta(p[1])
            pg = f'<span class="pg">ص {page}</span>' if page else ""
            h.append(f'<aside class="detail"><b class="dl">③ {html.escape(label or "تفصيل")}</b>{pg}{md(p[2])}</aside>')
        else:
            h.append(md(p[2]))
    h.append("</div>")
    if c["quiz"]:
        h.append('<div class="quiz"><b>✎ اختبر نفسك</b><small> بعد قراءة ② اقلب الصفحة واكتب من ذاكرتك ٥ دقائق، ثم صحّح بالأحمر</small>'
                 f'{md(c["quiz"])}</div>')
    h.append("</section>")
    return "\n".join(h)


SCHEDULE = [
    # (اليوم، الجولة، المحتوى)
    ("الثلاثاء ليلًا", "①", "الأزرق: الوحدات ١–٤"),
    ("الثلاثاء ليلًا", "①", "الأزرق: الوحدات ٥–٧"),
    ("الثلاثاء ليلًا", "①", "الأزرق: الوحدات ٨–١٠ ثم التلوين الأول"),
    ("الأربعاء", "②", "الوحدتان ١ و٢"),
    ("الأربعاء", "②", "الوحدة ٣"),
    ("الأربعاء", "②", "الوحدة ٤"),
    ("الأربعاء", "②", "الوحدة ٥"),
    ("الأربعاء", "②", "الوحدة ٦"),
    ("الأربعاء", "②", "الوحدة ٧"),
    ("الجمعة صباحًا", "②", "الوحدة ٨"),
    ("الجمعة صباحًا", "②", "الوحدة ٩"),
    ("الجمعة صباحًا", "②", "الوحدة ١٠ ثم التلوين الثاني"),
    ("الجمعة عصرًا", "③", "البرتقالي والأحمر: ١–٣"),
    ("الجمعة عصرًا", "③", "البرتقالي والأحمر: ٤–٥"),
    ("الجمعة مساءً", "③", "البرتقالي والأحمر: ٦–٧"),
    ("السبت صباحًا", "③", "البرتقالي والأحمر: ٨–١٠"),
    ("السبت صباحًا", "③", "الحولية: مخطط كل سؤال في دقيقتين"),
    ("السبت صباحًا", "③", "التلوين الثالث + ما بقي أحمر"),
    ("السبت ظهرًا", "✓", "الاختبار التحريري في الموقع (ساعتان)"),
]


def render_lead(chs):
    rows = "".join(
        f'<tr><td class="n">{str(i + 1).translate(AR)}</td><td>{d}</td><td class="r">{r}</td><td>{t}</td><td class="ck">☐</td></tr>'
        for i, (d, r, t) in enumerate(SCHEDULE))
    units = "".join(
        f'<li><b>{str(c["num"]).translate(AR)}</b> {html.escape(short_title(c["title"]))}'
        f'<span class="pg">ص {c["pages"][0]}–{c["pages"][1]}</span></li>' if c["pages"] else
        f'<li><b>{str(c["num"]).translate(AR)}</b> {html.escape(short_title(c["title"]))}</li>'
        for c in chs)
    plc = []
    for c in chs:
        items = "".join(f'<tr><td>{html.escape(x)}</td><td class="tl">○</td><td class="tl">○</td><td class="tl">○</td></tr>'
                        for x in c["plc"])
        plc.append(f'<tbody><tr class="uh"><th colspan="4">{str(c["num"]).translate(AR)} · {html.escape(short_title(c["title"]))}</th></tr>{items}</tbody>')
    return f"""
<section class="lead">
<header class="cover">
 <p class="k">مقرر قصد ٥٢٠٠ · ماجستير الاقتصاد الإسلامي</p>
 <h1>حقيبة مراجعة «مناهج البحث الاقتصادي»</h1>
 <p class="s">مبنية على المذكرة المعتمدة (د. عبد السلام أحمد سومر، ٩٩ صفحة) · ثلاث جولات في ٢٠ ساعة</p>
</header>
<div class="how">
 <div class="l1"><b>① التصوّر</b> اقرأ الصناديق الزرقاء وحدها.</div>
 <div class="l2"><b>② الاستيعاب</b> اقرأ الأزرق والمتن (التعريفات بشريطها الأخضر، والقوائم، والجداول)، ثم «اختبر نفسك».</div>
 <div class="l3"><b>③ الدقة</b> اقرأ الصناديق البرتقالية المتقطعة، وكل بند بقي أحمر.</div>
</div>
<p class="rule">الجلسة ٤٥ دقيقة ثم راحة ١٠ · بعد كل جلسة اكتب للمدرّب «أنهيت الوحدة …» فيسألك ٣ أسئلة · المرجع عند الشك: المذكرة برقم صفحتها.</p>
<div class="two">
 <table class="sched"><thead><tr><th>#</th><th>اليوم</th><th>ج</th><th>المهمة</th><th>✓</th></tr></thead><tbody>{rows}</tbody></table>
 <div><h3>الوحدات العشر</h3><ol class="units">{units}</ol>
 <p class="warn">صيغت هذه الحقيبة بالذكاء الاصطناعي من صور صفحات المذكرة المعتمدة، وراجعها مدقق آلي بعينات. الأصل المعتمد للاختبار هو المذكرة، فعند أي اختلاف ارجع إلى الصفحة المذكورة.</p></div>
</div>
</section>
<section class="lead plcs">
<h2>قائمة التقييم الذاتي · لوّن الدائرة في آخر كل جولة: أحمر = لا أعرفه · أصفر = ناقص · أخضر = أتقنه</h2>
<table class="plc"><thead><tr><th>أستطيع أن…</th><th>①</th><th>②</th><th>③</th></tr></thead>{''.join(plc)}</table>
</section>"""


METHOD = """
<section class="method">
<h1>منهجية الإجابة المقالية</h1>
<p class="note">إرشاد منهجي عام من خارج المذكرة (مستفاد من نماذج التصحيح الجزائرية والكندية والبريطانية)، والمحتوى نفسه من المذكرة.</p>
<div class="three">
 <div><h3>١. المقدمة (سطران)</h3><p>جملة تمهيد، ثم تعريف المفهوم المسؤول عنه، ثم ما ستعرضه.</p></div>
 <div><h3>٢. العرض</h3><p>عناوين فرعية مرقّمة على قدر المطلوب: التعريف ← العناصر أو الأنواع كاملة ← شرح كل عنصر بجملة ← مثال ← مقارنة إن لزمت.</p></div>
 <div><h3>٣. الخاتمة (سطران)</h3><p>النتيجة أو الخلاصة، وربطها بالاقتصاد الإسلامي إن ناسب.</p></div>
</div>
<table class="cmd"><thead><tr><th>أمر السؤال</th><th>المطلوب منك</th></tr></thead><tbody>
<tr><td>عرّف</td><td>التعريف بلفظ المذكرة، ثم عناصر التعريف أو خصائصه.</td></tr>
<tr><td>عدّد / اذكر</td><td>القائمة كاملة مرقّمة بعددها الصحيح، وسطر لكل عنصر.</td></tr>
<tr><td>اشرح / وضّح</td><td>الفكرة، ثم كيف أو لماذا، ثم مثال.</td></tr>
<tr><td>قارن / فرّق</td><td>جدول بأوجه المقارنة: التعريف، الهدف، الأداة أو الطريقة، المزايا، العيوب.</td></tr>
<tr><td>ناقش / علّل</td><td>القول، ثم الحجة، ثم ما يقابله، ثم الترجيح أو النتيجة.</td></tr>
<tr><td>طبّق</td><td>أنزل المفهوم على مثال اقتصادي خطوة بخطوة، بمصطلحات المذكرة.</td></tr>
</tbody></table>
<h3>سلّم التقدير الذي يصحّح به الموقع</h3>
<table class="cmd"><thead><tr><th>المعيار</th><th>الوزن</th><th>الدرجة العليا</th></tr></thead><tbody>
<tr><td>المعرفة</td><td>٥٠٪</td><td>تعريفات دقيقة وقوائم مكتملة بمصطلحات المذكرة</td></tr>
<tr><td>التفكير</td><td>٢٠٪</td><td>ربط وتحليل ومقارنة، لا سرد فقط</td></tr>
<tr><td>التنظيم</td><td>٢٠٪</td><td>مقدمة وعرض مرقّم وخاتمة، بلا حشو</td></tr>
<tr><td>التطبيق</td><td>١٠٪</td><td>مثال مناسب من الاقتصاد أو الاقتصاد الإسلامي</td></tr>
</tbody></table>
<p class="note"><b>ما يُخسر الدرجة:</b> نقص عناصر القائمة · الخلط بين المتقاربات (راجع صناديق «لا تخلط») · الحشو · غياب المثال.</p>
</section>"""


def render_hawlia(chs):
    items = "".join(
        f'<div class="hw"><h3>{str(c["num"]).translate(AR)} · {html.escape(short_title(c["title"]))}</h3>{md(c["essay"])}</div>'
        for c in chs if c["essay"])
    return f'<section class="hawlia"><h1>الحولية المقترحة · ارسم مخطط كل سؤال في دقيقتين ثم قارن بالعناصر</h1>{items}</section>'


def kb(chs):
    head = ("# مرجع مقرر «مناهج البحث الاقتصادي» مركّزًا من المذكرة المعتمدة\n\n"
            "> مذكرة: جمع وإعداد د. عبد السلام أحمد سومر (٩٩ صفحة). أُعيدت صياغتها بالذكاء الاصطناعي من صور الصفحات، "
            "مع الإبقاء على كل تعريف وقائمة وتقسيم ومثال، و(ص n) رقم صفحة المذكرة الأصلية.\n\n")
    parts = []
    for c in chs:
        t = re.sub(r"<!--.*?-->\n?", "", c["raw"], flags=re.S)
        t = re.sub(r"^:::\s*(quiz|plc|essay)\b.*?^:::\s*$\n?", "", t, flags=re.S | re.M)
        t = re.sub(r"^:::\s*big\s*$", "**الفكرة الكبرى:**", t, flags=re.M)
        t = re.sub(r"^:::\s*def\s+(.*?)\s*$", lambda m: f"**تعريف — {m.group(1)}:**", t, flags=re.M)
        t = re.sub(r"^:::\s*detail\s+(.*?)\s*$", lambda m: f"> **{m.group(1)}:**", t, flags=re.M)
        t = re.sub(r"^:::\s*$\n?", "", t, flags=re.M)
        parts.append(t.strip())
    return head + "\n\n---\n\n".join(parts) + "\n"


def main():
    chs = sorted((parse(p) for p in CH.glob("u*.md")), key=lambda c: c["num"])
    css = (ROOT / "build" / "hqiba.css").read_text(encoding="utf-8")
    doc = f"""<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8">
<title>حقيبة مراجعة مناهج البحث الاقتصادي</title><style>{css}</style></head><body>
{render_lead(chs)}
{''.join(render_chapter(c) for c in chs)}
{METHOD}
{render_hawlia(chs)}
</body></html>"""
    (OUT / "hqiba.html").write_text(doc, encoding="utf-8")
    (ROOT / "files" / "مناهج-البحث-مرجع.md").write_text(kb(chs), encoding="utf-8")
    ex = ROOT / "sites" / "exam"
    ex.mkdir(parents=True, exist_ok=True)
    (ex / "kb.js").write_text("window.KB = " + json.dumps(kb(chs), ensure_ascii=False) + ";\n", encoding="utf-8")
    (OUT / "essay.json").write_text(json.dumps(
        [dict(num=c["num"], title=short_title(c["title"]), essay=c["essay"]) for c in chs],
        ensure_ascii=False, indent=1), encoding="utf-8")
    print("chapters:", [c["num"] for c in chs])


if __name__ == "__main__":
    main()

#!/usr/bin/env python3
"""يبني «حقيبة المراجعة» من فصول Markdown.

المخرجات:
  files/مناهج-البحث-مرجع.md      المرجع الموحّد (يدخل في برومبت التصحيح)
  sites/hqiba/a4.html              الحقيبة بقياس A4 (Paged.js) — تنسيقها a4-base.css وa4-blocks.css
  sites/hqiba/index.html           النسخة المتجاوبة للأجهزة — تنسيقها web.css وweb.js
  sites/exam/kb.js                 المرجع لموقع الاختبار
ثم يُطبع PDF عبر: node build/print.js files/حقيبة-المراجعة.pdf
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
         f'<div class="ch-wrap"><header class="ch-h"><span class="no">{str(c["num"]).translate(AR)}</span>'
         f'<h1>{html.escape(short_title(c["title"]))}</h1><span class="src">{pr}</span>'
         '<span class="boxes"><i>①</i><i>②</i><i>③</i></span></header><div class="ch-keep"></div></div>',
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
        h.append('<div class="quiz"><b>✎ اختبر نفسك</b><small> ليلة الثلاثاء: أجب قبل أن تقرأ (اختبار قبلي) · بعد القراءة: أجب من ذاكرتك ثم صحّح بالأحمر وضع ✗ في الهامش على كل خطأ</small>'
                 f'{md(c["quiz"])}</div>')
    h.append("</section>")
    return "\n".join(h)


SCHEDULE = [
    # (اليوم، الجولة، المدة، المهمة)
    ("الثلاثاء ليلًا", "①", "١٥ د", "اقرأ هذه الصفحة: الأفكار الكبرى العشر"),
    ("الثلاثاء ليلًا", "①", "٦٠ د", "اختبار قبلي: أسئلة «اختبر نفسك» للوحدات العشر بلا قراءة، وضع ✓ أو ✗"),
    ("الثلاثاء ليلًا", "①", "١٥ د", "صحّح من الخريطة، ولا تحزن على الأخطاء فهي المقصودة"),
    ("الأربعاء", "②", "٥٠ د", "الوحدة ٣ · أنواع البحوث"),
    ("الأربعاء", "②", "٦٠ د", "الوحدة ٤ · المناهج"),
    ("الأربعاء", "②", "٥٠ د", "الوحدة ٥ · الموضوع والمشكلة"),
    ("الأربعاء", "②", "٥٠ د", "الوحدة ٦ · المتغيرات والفرضيات"),
    ("الأربعاء", "②", "٩٠ د", "الوحدة ٨ · جمع البيانات والصدق والثبات"),
    ("الجمعة صباحًا", "②", "٢٥ د", "الوحدتان ١ و٢"),
    ("الجمعة صباحًا", "②", "٣٥ د", "الوحدة ٧ · مصادر المعرفة"),
    ("الجمعة صباحًا", "②", "٤٥ د", "الوحدة ٩ · العينات"),
    ("الجمعة صباحًا", "②", "٤٥ د", "الوحدة ١٠ · التحليل والتوثيق"),
    ("الجمعة مساءً", "✎", "٩٠ د", "النموذج (أ) في الموقع: ٦ أسئلة في ٧٥ د، ثم التصحيح"),
    ("السبت صباحًا", "③", "٣٠ د", "ارسم الخريطة الكبرى من ذاكرتك على ورقة بيضاء، ثم صحّح"),
    ("السبت صباحًا", "③", "٢٠ د", "صناديق «لا تخلط» كلها (سطور ≠ في الخريطة)"),
    ("السبت صباحًا", "✎", "٩٠ د", "النموذج (ب) في الموقع ٧٥ د، ثم راجع ما خُصم منه ومن اختبار الجمعة مع علامات ✗، ثم توقّف وارتح"),
]


def load_map():
    """سطور الخريطة الكبرى من build/map/uN.md"""
    d = ROOT / "build" / "map"
    out = {}
    for f in sorted(d.glob("u*.md")):
        out[int(re.sub(r"\D", "", f.stem))] = f.read_text(encoding="utf-8")
    return out


def render_map_unit(text):
    lines, h = [], ""
    for l in text.splitlines():
        l = l.strip()
        if not l:
            continue
        if l.startswith("## "):
            h = f'<h3>{md(l[3:])[3:-4]}</h3>'
        elif l.startswith(">"):
            continue  # الفكرة الكبرى في الصفحة الأولى
        elif l.startswith("≠"):
            lines.append(f'<li class="ne">{md(l)[3:-4]}</li>')
        elif l.startswith("- "):
            body = md(l[2:])[3:-4]
            body = re.sub(r"^(.*?)\((\d+|[٠-٩]+)\):", r'<b>\1<span class="cnt">\2</span></b>', body, count=1)
            lines.append(f"<li>{body}</li>")
    return f'<div class="mu">{h}<ul>{"".join(lines)}</ul></div>'


STEPS = [
    # (رقم، اليوم، العنوان، ماذا تفعل، المدة)
    ("١", "الثلاثاء ليلًا", "التصوّر", "اقرأ صفحة الأفكار الكبرى، ثم أجب عن «اختبر نفسك» للوحدات العشر بلا قراءة، ثم صحّح.", "١٫٥ س"),
    ("٢", "الأربعاء", "الاستيعاب (١)", "الوحدات ٣ و٤ و٥ و٦ و٨ بطريقة الوحدة أدناه.", "٥ س"),
    ("٣", "الجمعة صباحًا", "الاستيعاب (٢)", "الوحدات ١ و٢ و٧ و٩ و١٠ بالطريقة نفسها.", "٢٫٥ س"),
    ("٤", "الجمعة مساءً", "الاختبار", "النموذج (أ) في الموقع: ٦ أسئلة في ٧٥ دقيقة، ثم التصحيح.", "١٫٥ س"),
    ("٥", "السبت صباحًا", "الدقة", "الخريطة من ذاكرتك، ثم «لا تخلط»، ثم النموذج (ب) وما عليه ✗. ثم ارتح.", "١٤٠ د"),
]
UNIT_WAY = [
    ("اقرأ", "اقرأ الفصل مرة واحدة بتركيز."),
    ("استرجع", "غطِّ ما بعد النقطتين في الخريطة واكتب القوائم من ذاكرتك."),
    ("اشرح", "اشرح الوحدة بصوتك ٣ دقائق كأنك تدرّسها."),
    ("علّم", "ضع ✗ في الهامش على كل ما أخطأت فيه، لتعود إليه السبت."),
]


def render_steps():
    st = "".join(
        f'<li class="st"><span class="st-n">{n}</span><div class="st-b"><span class="st-d">{d}</span>'
        f'<h3 class="st-t">{t}</h3><p class="st-x">{x}</p></div><span class="st-m">{m}</span><span class="ck">☐</span></li>'
        for n, d, t, x, m in STEPS)
    way = "".join(
        f'<li class="wy"><span class="wy-n">{str(i + 1).translate(AR)}</span><b>{t}</b><p>{x}</p></li>'
        for i, (t, x) in enumerate(UNIT_WAY))
    return f"""<section class="steps" id="steps">
<header class="cover">
 <p class="k">مقرر قصد ٥٢٠٠ · ماجستير الاقتصاد الإسلامي · من المذكرة المعتمدة (د. عبد السلام أحمد سومر، ٩٩ صفحة)</p>
 <h1>حقيبة مراجعة «مناهج البحث الاقتصادي»</h1>
 <p class="sub">١٢ ساعة نشطة · ثلاث جولات · اختبار السبت مساءً</p>
</header>
<h2 class="steps-h">خطتك في خمس محطات</h2>
<ol class="st-list">{st}</ol>
<h2 class="steps-h">طريقة كل وحدة</h2>
<ol class="wy-list">{way}</ol>
<ul class="tips">
 <li>الجلسة ٤٥–٥٠ دقيقة، ثم راحة ١٠ دقائق.</li>
 <li>اكتب للمدرّب «بدأت» و«أنهيت الوحدة …» فيسألك ٣ أسئلة.</li>
 <li>عند الشك: المرجع هو المذكرة برقم صفحتها <span class="pg">ص n</span>.</li>
</ul>
</section>"""


def render_sched():
    rows = "".join(
        f'<tr><td>{d}</td><td class="r">{r}</td><td class="t">{m}</td><td>{t}</td><td class="ck">☐</td></tr>'
        for d, r, m, t in SCHEDULE)
    return f"""<section class="lead" id="sched">
<h2>الجدول التفصيلي · ١٦ خطوة</h2>
<div class="how">
 <div class="l1"><b>① التصوّر · الثلاثاء</b> الأفكار الكبرى، ثم اختبار قبلي قبل أي قراءة.</div>
 <div class="l2"><b>② الاستيعاب · الأربعاء والجمعة</b> لكل وحدة: اقرأ ← استرجع بتلميح الخريطة ← اشرح بصوتك ٣ د ← ✗ في الهامش.</div>
 <div class="l3"><b>③ الدقة · السبت</b> ارسم الخريطة من ذاكرتك ← سطور ≠ «لا تخلط» ← النموذج (ب) وكل ✗. وصناديق ③ البرتقالية للبنود التي عليها ✗.</div>
</div>
<table class="sched"><thead><tr><th>اليوم</th><th>ج</th><th>المدة</th><th>المهمة</th><th>✓</th></tr></thead><tbody>{rows}</tbody></table>
<p class="warn">صيغت الحقيبة بالذكاء الاصطناعي من صور صفحات المذكرة المعتمدة، ودققها مدققان آليان على المذكرة صفحةً صفحة. الأصل المعتمد للاختبار هو المذكرة.</p>
</section>"""


def render_bigs(chs):
    bigs = "".join(
        f'<div class="bi"><b class="bn">{str(c["num"]).translate(AR)}</b><div><h4>{html.escape(short_title(c["title"]))}'
        f'{f"""<span class="pg">ص {c["pages"][0]}–{c["pages"][1]}</span>""" if c["pages"] else ""}</h4>{md(c["big"])}</div></div>'
        for c in chs)
    return f'<section class="lead bigs" id="bigs"><h2>① الأفكار الكبرى للوحدات العشر</h2>{bigs}</section>'


def render_map(chs):
    mp = load_map()
    maps = "".join(render_map_unit(mp[c["num"]]) for c in chs if c["num"] in mp)
    return (f'<section class="map" id="map"><h2>الخريطة الكبرى · كل قائمة بعددها وأول كلمة من كل عنصر · '
            f'غطِّ ما بعد النقطتين واسترجع</h2>{maps}</section>')


METHOD = """
<section class="method" id="method">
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


APPLIED = """
- **س:** اختر موضوعًا في الاقتصاد الإسلامي، وصُغ له مشكلة بحثية بالصياغة الاستفهامية، ثم بيّن معايير الصياغة التي راعيتها.
  **العناصر:** الصياغة الاستفهامية ومثالها (ص 34-35) · معايير الصياغة (ص 35)
- **س:** صُغ لموضوع «أثر الزكاة على الحد من الفقر» فرضية موجهة وأخرى غير موجهة، وحدّد فيهما المتغير المستقل والتابع.
  **العناصر:** المستقل والتابع (ص 40) · الموجهة وغير الموجهة (ص 44-45) · معايير الفرضية (ص 45-46)
- **س:** باحث يدرس رضا عملاء مصرف إسلامي ولا يملك قائمة بأسمائهم: أي نوع من العينات يختار ولماذا؟ وكيف يحدد حجمها؟
  **العناصر:** إطار المعاينة (ص 73) · الاحتمالية وغير الاحتمالية (ص 74-78) · عوامل الحجم وأساليبه (ص 79-81)
- **س:** وثّق في قائمة المراجع كتابًا ورسالة جامعية وفق ضوابط المذكرة، ثم رتّبهما.
  **العناصر:** طرق التوثيق (ص 95-96) · ضوابط قائمة المراجع وترتيبها (ص 97-99)
"""


def render_hawlia(chs):
    items = "".join(
        f'<div class="hw"><h3>{str(c["num"]).translate(AR)} · {html.escape(short_title(c["title"]))}</h3>{md(c["essay"])}</div>'
        for c in chs if c["essay"])
    applied = md(APPLIED)
    return (f'<section class="hawlia" id="hawlia"><h1>الحولية المقترحة · ارسم مخطط كل سؤال في دقيقتين ثم قارن بالعناصر</h1>'
            f'<div class="hw ap"><h3>✦ أسئلة تطبيقية: اكتبها كاملة لا مخططًا</h3>{applied}</div>{items}</section>')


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


def page(title, head, body):
    return f"""<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{title}</title>
<link rel="stylesheet" href="fonts.css">{head}</head><body>
{body}
</body></html>"""


def main():
    chs = sorted((parse(p) for p in CH.glob("u*.md")), key=lambda c: c["num"])
    content = "\n".join([render_steps(), render_sched(), render_bigs(chs), render_map(chs),
                         "".join(render_chapter(c) for c in chs), METHOD, render_hawlia(chs)])
    site = ROOT / "sites" / "hqiba"
    site.mkdir(parents=True, exist_ok=True)
    # نسخة A4: Paged.js يقسّمها صفحات على الشاشة، و?raw يعطّله (للطباعة الأصلية)
    (site / "a4.html").write_text(page(
        "حقيبة مراجعة مناهج البحث · A4",
        '\n<link rel="stylesheet" href="a4-base.css"><link rel="stylesheet" href="a4-blocks.css">'
        '<link rel="stylesheet" href="breaks.css">'
        '\n<script>if(!/[?&]raw\\b/.test(location.search)){window.PagedConfig={auto:true};'
        'document.write(\'<script src="paged.polyfill.min.js"><\\/script>\')}</script>',
        '<div class="toolbar"><button onclick="print()">طباعة / حفظ PDF</button>'
        '<a href="index.html">النسخة المتجاوبة للأجهزة</a></div>\n<main class="doc">' + content + '</main>'),
        encoding="utf-8")
    (site / "index.html").write_text(page(
        "حقيبة مراجعة مناهج البحث",
        '\n<script>try{var t=(JSON.parse(localStorage.getItem(\'mnahj-hqiba-v1\'))||{}).theme;'
        'if(t)document.documentElement.setAttribute(\'data-theme\',t)}catch(e){}</script>'
        '\n<link rel="stylesheet" href="web.css"><script defer src="web.js"></script>',
        '<main class="doc">' + content + '</main>'), encoding="utf-8")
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

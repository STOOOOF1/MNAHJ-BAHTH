# يولّد js/notes-pages.js من نص المذكرة الحرفي (files/مذكرة-مناهج-البحث-الاقتصادي.md): نص كل صفحة برقمها
import re, json, pathlib
root = pathlib.Path(__file__).resolve().parents[3]
src = (root / 'files' / 'مذكرة-مناهج-البحث-الاقتصادي.md').read_text(encoding='utf-8')
parts = re.split(r'<!-- ص (\d+) -->', src)
pages = {}
for i in range(1, len(parts), 2):
    t = parts[i + 1].strip()
    t = re.sub(r'\*\*', '', t)
    t = re.sub(r'^#+\s*', '', t, flags=re.M)
    t = re.sub(r'\n{3,}', '\n\n', t)
    pages[int(parts[i])] = t
out = root / 'games' / 'madinat-albahith' / 'js' / 'notes-pages.js'
out.write_text('/* مولَّد آليًا من نص المذكرة الحرفي بـ tools/build-notes.py — لا تعدّله يدويًا */\nwindow.NOTES_PAGES = ' + json.dumps(pages, ensure_ascii=False) + ';\n', encoding='utf-8')
print(len(pages), out.stat().st_size)

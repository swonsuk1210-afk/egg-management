"""출고/입고: 검수 메뉴 링크 + 🖨️ 인쇄·저장 아이콘(관리자) + 검수 표시"""
import sys
path, page, SP = sys.argv[1], sys.argv[2], sys.argv[3]
s = open(path, encoding='utf-8').read()
def rep(old, new, count=1):
    global s
    n = s.count(old)
    if n != count: raise SystemExit(f"[{page}] expected {count} got {n}: {old[:80]!r}")
    s = s.replace(old, new)
if page == 'out':
    rep('''    <a class="nv-m" href="egg-in.html">📥 입고</a>\n''', '''    <a class="nv-m" href="egg-check.html">🔍 검수</a>\n    <a class="nv-m" href="egg-in.html">📥 입고</a>\n''')
else:
    rep('''    <a class="nv-m" href="egg-out.html">🚚 출고</a>\n''', '''    <a class="nv-m" href="egg-out.html">🚚 출고</a>\n    <a class="nv-m" href="egg-check.html">🔍 검수</a>\n''')
rep('''    <button type="button" class="nv-ico" onclick="openAccountMenu()" aria-label="계정">👤</button>''',
    f'''    <button type="button" class="nv-ico admin-only" onclick="openReport('{page}')" aria-label="인쇄·PDF·엑셀">🖨️</button>
    <button type="button" class="nv-ico" onclick="openAccountMenu()" aria-label="계정">👤</button>''')
rep('</style>', open(SP+'/report.css',encoding='utf-8').read() + '</style>')
rep('<div id="toast"></div>\n', '<div id="toast"></div>\n<div id="printArea"></div>\n')
rep('${okBadge(entry)}', '${okBadge(entry,m)}')
rep('\ninitApp();initAuth();\n', '\n' + open(SP+'/report.js',encoding='utf-8').read() + '\ninitApp();initAuth();\n')
open(path, 'w', encoding='utf-8').write(s)
print(page, 'report ok', len(s))

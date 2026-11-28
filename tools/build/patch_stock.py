"""출고/입고 공통: 재고 메뉴 링크 + 승인 표시 + 관리자 품목 관리"""
import sys
path, page = sys.argv[1], sys.argv[2]
s = open(path, encoding='utf-8').read()
SP = sys.argv[3]  # shared js/html dir

def rep(old, new, count=1):
    global s
    n = s.count(old)
    if n != count:
        raise SystemExit(f"[{page}] expected {count} got {n}: {old[:80]!r}")
    s = s.replace(old, new)

shared_css = open(SP + '/shared.css', encoding='utf-8').read()
shared_html = open(SP + '/shared.html', encoding='utf-8').read()
shared_js = open(SP + '/shared.js', encoding='utf-8').read()

# 메뉴: 재고 링크
if page == 'out':
    rep('''    <a class="nv-m" href="egg-in.html">📥 입고</a>
''', '''    <a class="nv-m" href="egg-in.html">📥 입고</a>
    <a class="nv-m" href="egg-stock.html">📦 재고</a>
''')
else:
    rep('''    <button type="button" id="menuIn" class="nv-m active-in" onclick="goSection('in')">📥 입고</button>
''', '''    <button type="button" id="menuIn" class="nv-m active-in" onclick="goSection('in')">📥 입고</button>
    <a class="nv-m" href="egg-stock.html">📦 재고</a>
''')

rep('</style>', shared_css + '</style>')
rep('<div id="toast"></div>\n', shared_html + '<div id="toast"></div>\n')

# 품목 설정 적용 (초기화 때 + 서버에서 받을 때)
rep("  $('sections').innerHTML=MODES.map(buildSection).join('');\n",
    "  applyMenuCfg(loadJSON('egg_menu',null));\n  $('sections').innerHTML=MODES.map(buildSection).join('');\n")
rep("  srvRev=j.rev;refreshUI();\n", "  if(j.menu!==undefined){saveJSON('egg_menu',j.menu);applyMenuCfg(j.menu);}\n  if(Array.isArray(j.adjust))saveJSON('egg_adjust',j.adjust);\n  if(j.settings!==undefined)saveJSON('egg_settings',j.settings);\n  srvRev=j.rev;refreshUI();\n")

# 빠른 수량 버튼: 관리자가 정한 버튼이 있으면 그걸 사용
rep("  units.forEach(u=>{", "  if(Array.isArray(selectedMenu.btns)&&selectedMenu.btns.length)units=selectedMenu.btns;\n  units.forEach(u=>{")

# 저장 시각 (폰 저장 모드) — 재고 화면 '오늘' 계산용
rep("const entry={client:title,items:sortItems(JSON.parse(JSON.stringify(orders)),m),checked:true};",
    "const entry={client:title,items:sortItems(JSON.parse(JSON.stringify(orders)),m),checked:true,at:nowStr(),ok:false};")

# 저장 목록 카드에 승인 표시
rep("<strong>[${idx+1}] ${icon} ${esc(entry.client)}</strong>${veh}", "<strong>[${idx+1}] ${icon} ${esc(entry.client)}</strong>${okBadge(entry)}${veh}")
rep('return `<div class="saved-client-card ${entry.checked?\'checked\':\'\'}">', 'return `<div class="saved-client-card ${entry.checked?\'checked\':\'\'} ${entry.ok?\'is-ok\':\'is-wait\'}">')

# 👤 메뉴에 품목 관리 추가
rep("  if(isAdmin())btns.push({t:'🔑 비밀번호 변경',bg:'#0b57d0',fn:openPwChange});",
    "  if(isAdmin()){btns.push({t:'🔑 비밀번호 변경',bg:'#0b57d0',fn:openPwChange});btns.push({t:'🧺 품목 관리',bg:'#146c2e',fn:()=>openMenuEditor(MODES[0])});}")

# 백업에 품목 설정·재고 조정 포함
rep("vehicles:loadJSON('egg_vehicles',[]),autoClientCount});" if page == 'in' else "vehicles,autoClientCount});",
    ("vehicles:loadJSON('egg_vehicles',[]),autoClientCount" if page == 'in' else "vehicles,autoClientCount") + ",menu:loadJSON('egg_menu',null),adjust:loadJSON('egg_adjust',[]),settings:loadJSON('egg_settings',null)});")
rep("  if(Array.isArray(data.vehicles))body.vehicles=data.vehicles;\n",
    "  if(Array.isArray(data.vehicles))body.vehicles=data.vehicles;\n  if(data.menu!==undefined)body.menu=data.menu;\n  if(Array.isArray(data.adjust))body.adjust=data.adjust;\n  if(data.settings)body.settings=data.settings;\n")
rep("    if(data.autoClientCount)autoClientCount=parseInt(data.autoClientCount,10)||1;\n    saveToStorage();refreshUI();closeBackupModal();",
    "    if(data.autoClientCount)autoClientCount=parseInt(data.autoClientCount,10)||1;\n    if(data.menu!==undefined){saveJSON('egg_menu',data.menu);applyMenuCfg(data.menu);}\n    if(Array.isArray(data.adjust))saveJSON('egg_adjust',data.adjust);\n    if(data.settings)saveJSON('egg_settings',data.settings);\n    saveToStorage();refreshUI();closeBackupModal();")

rep('\ninitApp();initAuth();\n', '\n' + shared_js + '\ninitApp();initAuth();\n')
open(path, 'w', encoding='utf-8').write(s)
print(page, 'stock ok', len(s))

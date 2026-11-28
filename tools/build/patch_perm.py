"""입출고 4화면: 직원별 로그인(이름+비밀번호) · 권한별 버튼 · 직원·권한 관리 연결"""
import sys
path, page = sys.argv[1], sys.argv[2]
s = open(path, encoding='utf-8').read()
def rep(old, new, need=1):
    global s
    n = s.count(old)
    if (need == 'any' and n < 1) or (need != 'any' and n != need):
        raise SystemExit(f"[perm {page}] expected {need} got {n}: {old[:90]!r}")
    s = s.replace(old, new)
# 로그인 화면: 이름 고르기
rep('<input type="password" id="loginPw"', '<select id="loginName" class="client-input" style="display:none;width:100%;margin-bottom:8px;flex:none" aria-label="이름"></select>\n    <input type="password" id="loginPw"')
rep("function pickRole(r){\n  loginRole=r;", "function pickRole(r){\n  loginRole=r;\n  {const ln=document.getElementById('loginName');if(ln)ln.style.display=(r==='staff'&&ln.options.length>1)?'block':'none';}")
rep("function showLogin(){\n  $('loginPw').value='';pickRole('staff');", "function loadStaffNames(){\n  api('staffnames').then(j=>{const ln=$('loginName');if(!ln)return;ln.innerHTML=j.names&&j.names.length?'<option value=\"\">이름을 고르세요</option>'+j.names.map(n=>`<option>${esc(n)}</option>`).join(''):'';const last=lsGet('egg_last_name','');if(last&&(j.names||[]).includes(last))ln.value=last;pickRole(loginRole);}).catch(()=>{});\n}\nfunction showLogin(){\n  $('loginPw').value='';pickRole('staff');if(SERVER)loadStaffNames();")
rep("const j=await api('login',{role:loginRole,pw:$('loginPw').value});", "const j=await api('login',{role:loginRole,pw:$('loginPw').value,name:($('loginName')&&$('loginName').value)||''});\n    if(loginRole==='staff'&&$('loginName')&&$('loginName').value)lsSet('egg_last_name',$('loginName').value);")
rep("showToast(isAdmin()?'👑 관리자로 로그인했습니다':'👷 직원으로 로그인했습니다');", "showToast(`${window.eggWho?eggWho():(isAdmin()?'관리자':'직원')}님 로그인했습니다`);", 2)
rep("try{sessionStorage.setItem('egg_token',srvToken);sessionStorage.setItem('egg_role',role);}catch(x){}", "try{sessionStorage.setItem('egg_token',srvToken);sessionStorage.setItem('egg_role',role);}catch(x){}if(window.EGG_applyPerms)EGG_applyPerms();")
# 서버 응답마다 내 권한 갱신
rep("  if(!j||!j.ok)throw new Error((j&&j.error)||'서버 오류');\n  return j;", "  if(!j||!j.ok)throw new Error((j&&j.error)||'서버 오류');\n  if(j.me){try{sessionStorage.setItem('egg_perms',JSON.stringify(j.me.perms));sessionStorage.setItem('egg_name',j.me.name);sessionStorage.setItem('egg_role',j.me.role);}catch(x){}if(j.me.role&&typeof role!=='undefined'&&role!==j.me.role){role=j.me.role;applyRoleUI();}if(window.EGG_applyPerms)EGG_applyPerms();}\n  return j;")
rep("try{sessionStorage.removeItem('egg_token');sessionStorage.removeItem('egg_role');}catch(e){}role=null;", "try{['egg_token','egg_role','egg_perms','egg_name'].forEach(k=>sessionStorage.removeItem(k));}catch(e){}if(window.EGG_applyPerms)EGG_applyPerms();role=null;")
rep("role=null;try{sessionStorage.removeItem('egg_role');}catch(e){}applyRoleUI();showLogin();}", "role=null;try{['egg_role','egg_perms','egg_name'].forEach(k=>sessionStorage.removeItem(k));}catch(e){}applyRoleUI();if(window.EGG_applyPerms)EGG_applyPerms();showLogin();}")
# 계정 메뉴: 이름 표시 + 직원·권한 관리
rep("${isAdmin()?'👑 관리자':'👷 직원'}로 로그인 중", "${esc(window.eggWho?eggWho():(isAdmin()?'관리자':'직원'))}님 로그인 중", 'any')
rep("{t:'🔑 비밀번호 변경',bg:'#0b57d0',fn:openPwChange}", "{t:'🔑 비밀번호 변경',bg:'#0b57d0',fn:openPwChange},{t:'직원·권한 관리',bg:'#6941C6',fn:()=>window.openUsers&&openUsers()}", 'any')
# 인쇄 아이콘: 관리자만 → 인쇄 권한
rep('class="nv-ico admin-only" onclick="openReport(', 'class="nv-ico need-print" onclick="openReport(')
rep("function openReport(defType){\n  if(!needAdmin())return;", "function openReport(defType){\n  if(!needPerm('print'))return;")
if page in ('out', 'in'):
    rep('select-tool-btn danger-tool-btn admin-only', 'select-tool-btn danger-tool-btn need-delete')
    rep('card-tool-btn delete-btn admin-only', 'card-tool-btn delete-btn need-delete')
    rep("function deleteSavedClient(m,i){if(!needAdmin())return;", "function deleteSavedClient(m,i){if(!needPerm('delete'))return;")
    rep("function clearAllSavedOrders(m){\n  if(!needAdmin())return;", "function clearAllSavedOrders(m){\n  if(!needPerm('delete'))return;")
    rep("function saveClientOrder(m){\n  if(SERVER)", "function saveClientOrder(m){\n  if(!needPerm('save'))return;\n  if(SERVER)")
    rep("function editSavedClient(m,idx){\n  setMode(m);", "function editSavedClient(m,idx){\n  setMode(m);\n  if(!needPerm('edit'))return;")
if page == 'stock':
    rep('wi-btn undo admin-only', 'wi-btn undo need-approve')
    rep('wi-btn ok admin-only', 'wi-btn ok need-approve')
    rep('<th class="admin-only">처리</th>', '<th class="need-approve">처리</th>')
    rep('<td class="admin-only">${e.ok?', '<td class="need-approve">${e.ok?')
    rep('class="pill-btn admin-only" style="background:var(--warn-bg);color:var(--warn)" onclick="approveAll()"', 'class="pill-btn need-approve" style="background:var(--warn-bg);color:var(--warn)" onclick="approveAll()"')
    for b in ('b-xls', 'b-pdf', 'b-share', 'b-print'):
        rep(f'class="{b} admin-only"', f'class="{b} need-print"')
    rep("async function approve(m,i,ok,force){\n  if(!needAdmin())return;", "async function approve(m,i,ok,force){\n  if(!needPerm('approve'))return;")
    rep("function approveAll(){\n  if(!needAdmin())return;", "function approveAll(){\n  if(!needPerm('approve'))return;")
    for f in ('rpExcel(){', 'async function rpPdf(){\n  ', 'function rpShareMenu(){\n  '):
        rep(f + "if(!needAdmin())return;", f + "if(!needPerm('print'))return;")
if page == 'check':
    rep("function submitInspect(force){\n", "function submitInspect(force){\n  if(!needPerm('inspect'))return;\n")
open(path, 'w', encoding='utf-8').write(s)
print(page, 'perm ok')

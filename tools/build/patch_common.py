"""출고/입고 파일 공통: 서로 오가는 메뉴 + 백업 합치기(출고) + 직원·관리자 로그인"""
import sys
path, page = sys.argv[1], sys.argv[2]   # page = out | in
s = open(path, encoding='utf-8').read()

def rep(old, new, count=1):
    global s
    n = s.count(old)
    if n != count:
        raise SystemExit(f"[{page}] expected {count} got {n}: {old[:80]!r}")
    s = s.replace(old, new)

if page == 'out':
    rep('''    <button type="button" id="menuOut" class="nv-m active-out" onclick="goSection('out')">🚚 출고</button>
''', '''    <button type="button" id="menuOut" class="nv-m active-out" onclick="goSection('out')">🚚 출고</button>
    <a class="nv-m" href="egg-in.html">📥 입고</a>
''')
    # 백업에 입고 내역도 함께 담기
    rep("const txt=JSON.stringify({app:'egg-erp',version:4,date:nowStr(),outOrders:S.out.saved,vehicles,autoClientCount});",
        "const txt=JSON.stringify({app:'egg-erp',version:4,date:nowStr(),outOrders:S.out.saved,inOrders:loadJSON('egg_saved_in_orders',[]),vehicles,autoClientCount});")
    rep('''    if(Array.isArray(data.outOrders))S.out.saved=data.outOrders;
''', '''    if(Array.isArray(data.outOrders))S.out.saved=data.outOrders;
    if(Array.isArray(data.inOrders))saveJSON('egg_saved_in_orders',data.inOrders);
''')
    rep("if(!data||typeof data!=='object'||!Array.isArray(data.outOrders)){", "if(!data||typeof data!=='object'||(!Array.isArray(data.outOrders)&&!Array.isArray(data.inOrders))){")

# ---------- 로그인: CSS (기존 디자인은 그대로, 규칙 1줄만 추가) ----------
rep('</style>', '''/* 직원·관리자: 관리자 전용 버튼은 직원에게 숨김 */
body:not(.role-admin) .admin-only{display:none!important}
</style>''')

# ---------- 로그인 화면 ----------
rep('<body>\n', '''<body>

<!-- 로그인 (직원·관리자) -->
<div id="loginModal" class="modal" style="display:flex;z-index:5000;background:#f8fafd;backdrop-filter:none">
  <div class="modal-content" style="max-width:360px">
    <div class="qty-modal-title">🔒 로그인</div>
    <div class="btn-group" style="margin-bottom:10px">
      <button type="button" class="btn" id="roleStaffBtn" style="padding:12px 2px;font-size:14px" onclick="pickRole('staff')">👷 직원</button>
      <button type="button" class="btn" id="roleAdminBtn" style="padding:12px 2px;font-size:14px" onclick="pickRole('admin')">👑 관리자</button>
    </div>
    <input type="password" id="loginPw" class="client-input" inputmode="numeric" autocomplete="current-password" style="width:100%;margin-bottom:8px;flex:none" placeholder="비밀번호" onkeydown="if(event.key==='Enter')doLogin()">
    <div id="loginError" style="display:none;color:#dc2626;font-size:12.5px;font-weight:900;text-align:center;margin-bottom:6px"></div>
    <button type="button" class="modal-confirm-btn" onclick="doLogin()">로그인</button>
    <p id="loginHint" style="font-size:11.5px;color:#64748b;margin:10px 0 0;line-height:1.5;text-align:center">처음 비밀번호 · 직원 <b>1111</b> / 관리자 <b>0000</b><br>관리자로 로그인해서 👤 → 비밀번호 변경으로 꼭 바꿔 주세요.</p>
  </div>
</div>
''')

# 헤더: 계정 버튼 추가, 백업 버튼은 관리자만
rep('''    <button type="button" class="nv-ico" onclick="openBackupModal()" aria-label="백업·복원">💾</button>
''', '''    <button type="button" class="nv-ico admin-only" onclick="openBackupModal()" aria-label="백업·복원">💾</button>
    <button type="button" class="nv-ico" onclick="openAccountMenu()" aria-label="계정">👤</button>
''')

# 삭제 버튼은 관리자만
rep('''<button class="select-tool-btn danger-tool-btn" onclick="clearAllSavedOrders('${m}')">🧹 삭제</button>''',
    '''<button class="select-tool-btn danger-tool-btn admin-only" onclick="clearAllSavedOrders('${m}')">🧹 삭제</button>''')
rep('''<button class="card-tool-btn delete-btn" onclick="deleteSavedClient('${m}',${idx})">🗑️</button>''',
    '''<button class="card-tool-btn delete-btn admin-only" onclick="deleteSavedClient('${m}',${idx})">🗑️</button>''')

# 관리자 확인 (버튼을 숨겨도 한 번 더 막기)
rep("function openBackupModal(){", "function openBackupModal(){if(!needAdmin())return;")
rep("function clearAllSavedOrders(m){\n", "function clearAllSavedOrders(m){\n  if(!needAdmin())return;\n")
rep("function deleteSavedClient(m,i){", "function deleteSavedClient(m,i){if(!needAdmin())return;")

# ---------- 로그인 JS ----------
rep('\ninitApp();\n', r'''
/* ===== 로그인 (직원·관리자) ===== */
const PW_DEFAULT={staff:'1111',admin:'0000'};
function pwHash(s){let h=2166136261;s='egg-erp:'+s;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619);}return (h>>>0).toString(16);}
function pwGet(r){return lsGet('egg_pw_'+r,'')||pwHash(PW_DEFAULT[r]);}
let role=null,loginRole='staff';
function isAdmin(){return role==='admin';}
function needAdmin(){if(isAdmin())return true;showToast('관리자만 할 수 있습니다');return false;}
function applyRoleUI(){document.body.classList.toggle('role-admin',isAdmin());}
function pickRole(r){
  loginRole=r;
  const on={background:'var(--ac)',color:'#fff'},off={background:'#eef2f9',color:'#3c4043'};
  Object.assign($('roleStaffBtn').style,r==='staff'?on:off);Object.assign($('roleAdminBtn').style,r==='admin'?on:off);
  $('loginError').style.display='none';$('loginPw').focus();
}
function showLogin(){
  $('loginPw').value='';pickRole('staff');
  $('loginHint').style.display=(lsGet('egg_pw_staff','')&&lsGet('egg_pw_admin',''))?'none':'block';
  $('loginModal').style.display='flex';
}
function doLogin(){
  if(pwHash($('loginPw').value)!==pwGet(loginRole)){const e=$('loginError');e.innerText='비밀번호가 맞지 않습니다';e.style.display='block';$('loginPw').value='';return;}
  role=loginRole;try{sessionStorage.setItem('egg_role',role);}catch(e){}
  applyRoleUI();$('loginModal').style.display='none';
  showToast(isAdmin()?'👑 관리자로 로그인했습니다':'👷 직원으로 로그인했습니다');
}
function logout(){role=null;try{sessionStorage.removeItem('egg_role');}catch(e){}applyRoleUI();showLogin();}
function openAccountMenu(){
  const btns=[{t:'닫기',bg:'#64748b'},{t:'로그아웃',bg:'#dc2626',fn:logout}];
  if(isAdmin())btns.push({t:'🔑 비밀번호 변경',bg:'#0b57d0',fn:openPwChange});
  showHtmlDialog(`<div style="font-size:16px;font-weight:900">${isAdmin()?'👑 관리자':'👷 직원'}로 로그인 중</div>`,btns);
}
function openPwChange(){
  showHtmlDialog(`<div style="font-size:16px;font-weight:900;margin-bottom:10px">🔑 비밀번호 변경</div><div style="text-align:left"><label class="field-label">👷 직원 새 비밀번호 (안 바꾸면 비워 두세요)</label><input type="password" id="pwStaffNew" class="client-input" inputmode="numeric" style="width:100%;margin-bottom:8px"><label class="field-label">👑 관리자 새 비밀번호 (안 바꾸면 비워 두세요)</label><input type="password" id="pwAdminNew" class="client-input" inputmode="numeric" style="width:100%"></div>`,
   [{t:'취소',bg:'#64748b'},{t:'저장',bg:'#0b57d0',fn:()=>{
     const a=$('pwStaffNew').value.trim(),b=$('pwAdminNew').value.trim();
     if(!a&&!b){showToast('바뀐 내용이 없습니다');return;}
     if((a&&a.length<4)||(b&&b.length<4)){showToast('비밀번호는 4자리 이상으로 해 주세요');return;}
     const sa=a?pwHash(a):pwGet('staff'),sb=b?pwHash(b):pwGet('admin');
     if(sa===sb){showToast('직원과 관리자 비밀번호는 서로 달라야 합니다');return;}
     if(a)lsSet('egg_pw_staff',sa);if(b)lsSet('egg_pw_admin',sb);
     showToast('비밀번호를 바꿨습니다');
   }}]);
}
function initAuth(){
  let r=null;try{r=sessionStorage.getItem('egg_role');}catch(e){}
  if(r==='staff'||r==='admin'){role=r;applyRoleUI();$('loginModal').style.display='none';}else showLogin();
}

initApp();initAuth();
''')

open(path, 'w', encoding='utf-8').write(s)
print(page, "ok", len(s))

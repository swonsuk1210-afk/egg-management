"""입출고 4화면: 회사 코드(보기 모드) · 로그인 유지 · 필요할 때만 로그인 · 오늘 것만 보기 · 오류 수정"""
import sys
path, page = sys.argv[1], sys.argv[2]
s = open(path, encoding='utf-8').read()
def rep(old, new, need=1):
    global s
    n = s.count(old)
    if (need == 'any' and n < 1) or (need != 'any' and n != need):
        raise SystemExit(f"[auth {page}] expected {need} got {n}: {old[:90]!r}")
    s = s.replace(old, new)
# 1) 로그인 정보는 폰에 계속 기억 (탭 → 폰)
s = s.replace('sessionStorage', 'localStorage')
# 2) 서버 모드: 로그인 화면 대신 '회사 코드' (처음 한 번), 로그인 창은 필요할 때만
rep("function showLogin(){\n", "function showLogin(){\n  if(SERVER){$('loginModal').style.display='none';if(window.eggAuthGate)eggAuthGate();return;}\n")
rep("function initAuth(){\n  if(SERVER)return srvInitAuth();", "function initAuth(){\n  if(SERVER){$('loginModal').style.display='none';return srvInitAuth();}")
rep("function logout(){if(SERVER){", "function logout(){if(SERVER&&window.eggLogoutToGuest){eggLogoutToGuest();return;}if(SERVER){")
rep("function openAccountMenu(){", "function __pageAccountMenu(){", 'any')
rep("""function srvInitAuth(){
  let t=null,r=null;try{t=localStorage.getItem('egg_token');r=localStorage.getItem('egg_role');}catch(e){}
  if(t&&(r==='staff'||r==='admin')){srvToken=t;role=r;applyRoleUI();$('loginModal').style.display='none';srvSync().catch(e=>showToast('❌ 불러오기 실패: '+e.message));}
  else showLogin();""","""function srvInitAuth(){
  let t=null,r=null;try{t=localStorage.getItem('egg_token');r=localStorage.getItem('egg_role');}catch(e){}
  if(typeof cur==='function'&&typeof srvEditId==='function')MODES.forEach(m=>{try{if(srvEditId(m)&&!cur(m).length)srvSetEditId(m,'');}catch(e){}});   // 수정하다 그만둔 내역이 숨어 있지 않게
  if(t&&(r==='staff'||r==='admin'||r==='guest')){srvToken=t;role=r;applyRoleUI();$('loginModal').style.display='none';srvSync().catch(e=>showToast('❌ 불러오기 실패: '+e.message));}
  else showLogin();""")
rep("function srvSaveChecked(){", """window.onEggAuth=function(){let t=null,r=null;try{t=localStorage.getItem('egg_token');r=localStorage.getItem('egg_role');}catch(e){}srvToken=t;role=r;applyRoleUI();srvRev=-1;srvSync().catch(()=>{});};
function srvSaveChecked(){""")
if page in ('out', 'in'):
    # 3) 바뀐 게 있을 때만 받기 + 최근 62일만 (폰 데이터 절약)
    rep("function srvSync(){if(!srvToken)return Promise.resolve();return api('load').then(j=>{if(j.rev!==srvRev)srvApply(j);});}",
        "function srvSync(){if(!srvToken)return Promise.resolve();return api('rev').then(r=>{if(r.rev!==srvRev)return api('load',{days:62}).then(srvApply);});}")
    # 4) 출고·입고 화면은 '고른 날짜(기본 오늘)' 것만
    rep("function srvApply(j){\n", "let VIEW_DATE='',LAST_J=null;\nfunction viewDateOf(){return VIEW_DATE||todayStr();}\nfunction setViewDate(m,v){VIEW_DATE=(v&&v!==todayStr())?v:'';if(LAST_J)srvApply(LAST_J);}\nfunction srvApply(j){\n  LAST_J=j;const VD=viewDateOf();\n")
    rep("S[m].saved=(j[m]||[]).filter(e=>e.id!==ed).map(", "S[m].saved=(j[m]||[]).filter(e=>e.id!==ed&&String(e.at||'').slice(0,10)===VD).map(")
    rep("  srvRev=j.rev;refreshUI();\n", "  srvRev=j.rev;refreshUI();\n  MODES.forEach(m=>{const vd=document.getElementById('viewDate_'+m);if(vd){vd.style.display='';if(vd.value!==VD)vd.value=VD;}});\n", 1)
    rep("<div class=\"saved-clients-header\"><h4>📦 저장된 ${L.act} 목록</h4>", "<div class=\"saved-clients-header\"><h4>📦 저장된 ${L.act} 목록</h4><input type=\"date\" id=\"viewDate_${m}\" class=\"view-date\" style=\"display:none\" onchange=\"setViewDate('${m}',this.value)\" aria-label=\"날짜\">")
    rep("const d=new Date(),days=['일','월','화','수','목','금','토'];", "const d=(typeof VIEW_DATE!=='undefined'&&VIEW_DATE)?parseDate(VIEW_DATE):new Date(),days=['일','월','화','수','목','금','토'];")
    # 5) 일괄 삭제는 '그날 승인 전 것만' (지난 기록·재고 보호)
    rep("""function srvClearAll(m){
  if(!S[m].saved.length)return;
  showCustomConfirm(`저장된 모든 ${LB[m].act} 내역을 삭제하시겠습니까?`,()=>{api('clear',{m}).then(j=>{srvApply(j);showToast('모두 삭제했습니다');}).catch(x=>showToast('❌ 삭제 실패: '+x.message));});
}""","""function srvClearAll(m){
  const n=S[m].saved.filter(e=>!e.ok).length,day=viewDateOf();
  if(!n){showToast('승인 전 내역이 없습니다 (승인된 내역은 재고 보호를 위해 일괄 삭제하지 않아요)');return;}
  showCustomConfirm(`${day} 승인 전 ${LB[m].act} ${n}건을 삭제할까요?\\n(승인된 내역·지난 기록은 지켜요)`,()=>{api('clear',{m,day}).then(j=>{srvApply(j);showToast(`${j.removed}건 삭제했습니다`);}).catch(x=>showToast('❌ 삭제 실패: '+x.message));});
}""")
    # 6) 이름 없이 저장하면 서버가 오늘 번호를 매김 (폰마다 안 겹침)
    rep("  if(!title){title=`${L.auto} ${autoClientCount}`;auto=true;}\n  const entry={client:title", "  if(!title){title=L.auto;auto=true;}\n  const entry={client:title")
    rep("    const j=await api(eid?'update':'add',{m,id:eid,entry});\n    if(auto)autoClientCount++;", "    const j=await api(eid?'update':'add',{m,id:eid,entry,autoName:auto&&!eid});\n    if(j.saved)title=j.saved.client;")
    # 7) 전체 백업 (직원 명단·산란 예측 포함)
    rep("function makeBackupText(){\n", "function makeBackupText(){\n  if(SERVER){api('backup').then(j=>{const txt=JSON.stringify(j.data);$('backupText').value=txt;copyText(txt,'백업 내용을 복사했습니다. (직원 명단·산란 예측 포함) 메모장이나 카톡 \"나에게 보내기\"에 보관하세요.');}).catch(e=>showToast('❌ '+e.message));return;}\n")
    rep("  if(data.settings)body.settings=data.settings;\n", "  if(data.settings)body.settings=data.settings;\n  if(Array.isArray(data.users))body.users=data.users;\n  if(data.farm)body.farm=data.farm;\n")
    # 8) 로그인이 필요하면 로그인 후 이어서
    rep("if(!needPerm('save'))return;", "if(!needPerm('save',()=>saveClientOrder(m)))return;")
    rep("if(!needPerm('edit'))return;", "if(!needPerm('edit',()=>editSavedClient(m,idx)))return;")
    rep("function deleteSavedClient(m,i){if(!needPerm('delete'))return;", "function deleteSavedClient(m,i){if(!needPerm('delete',()=>deleteSavedClient(m,i)))return;")
    rep("function clearAllSavedOrders(m){\n  if(!needPerm('delete'))return;", "function clearAllSavedOrders(m){\n  if(!needPerm('delete',()=>clearAllSavedOrders(m)))return;")
    rep("function openBackupModal(){if(!needAdmin())return;", "function openBackupModal(){if(!needAdmin(()=>openBackupModal()))return;")
rep("function openReport(defType){\n  if(!needPerm('print'))return;", "function openReport(defType){\n  if(!needPerm('print',()=>openReport(defType)))return;")
if page == 'stock':
    rep("async function approve(m,i,ok,force){\n  if(!needPerm('approve'))return;", "async function approve(m,i,ok,force){\n  if(!needPerm('approve',()=>approve(m,i,ok,force)))return;")
    rep("function approveAll(){\n  if(!needPerm('approve'))return;", "function approveAll(){\n  if(!needPerm('approve',()=>approveAll()))return;")
    rep("rpExcel(){if(!needPerm('print'))return;", "rpExcel(){if(!needPerm('print',()=>rpExcel()))return;")
    rep("async function rpPdf(){\n  if(!needPerm('print'))return;", "async function rpPdf(){\n  if(!needPerm('print',()=>rpPdf()))return;")
    rep("function rpShareMenu(){\n  if(!needPerm('print'))return;", "function rpShareMenu(){\n  if(!needPerm('print',()=>rpShareMenu()))return;")
if page == 'check':
    rep("function submitInspect(force){\n  if(!needPerm('inspect'))return;", "function submitInspect(force){\n  if(!needPerm('inspect',()=>submitInspect(force)))return;")
    rep("function srvSync(){if(!srvToken)return Promise.resolve();return api('rev').then(r=>{if(r.rev!==srvRev)return api('load').then(srvApply);});}",
        "function srvSync(){if(!srvToken)return Promise.resolve();return api('rev').then(r=>{if(r.rev!==srvRev)return api('load',{days:62}).then(srvApply);});}")
open(path, 'w', encoding='utf-8').write(s)
print(page, 'auth ok')

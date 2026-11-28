"""출고/입고 공통: 카페24 서버(egg_api.php) 저장 연결.
   - 주소가 http(s)로 열리면 서버 모드, 파일(file://)로 열면 지금처럼 폰 안에만 저장"""
import sys
path, page = sys.argv[1], sys.argv[2]
s = open(path, encoding='utf-8').read()

def rep(old, new, count=1):
    global s
    n = s.count(old)
    if n != count:
        raise SystemExit(f"[{page}] expected {count} got {n}: {old[:80]!r}")
    s = s.replace(old, new)

# ---- 기존 함수 앞머리에 "서버 모드면 서버로" 한 줄씩 ----
rep("function saveClientOrder(m){\n", "function saveClientOrder(m){\n  if(SERVER)return srvSaveClientOrder(m);\n")
rep("function deleteSavedClient(m,i){if(!needAdmin())return;", "function deleteSavedClient(m,i){if(!needAdmin())return;if(SERVER)return srvDeleteSavedClient(m,i);")
rep("function clearAllSavedOrders(m){\n  if(!needAdmin())return;\n", "function clearAllSavedOrders(m){\n  if(!needAdmin())return;\n  if(SERVER)return srvClearAll(m);\n")
rep("function editSavedClient(m,idx){\n  setMode(m);\n", "function editSavedClient(m,idx){\n  setMode(m);\n  if(SERVER)return srvEditSavedClient(m,idx);\n")
rep("function saveToStorage(){", "function saveToStorage(){if(SERVER){srvSaveChecked();lsSet('egg_auto_client_count',String(autoClientCount));return;}")
rep("showCustomConfirm(`현재 작성 중인 ${LB[mode].act} 내역을 삭제하시겠습니까?`,()=>{setCur(mode,[]);",
    "showCustomConfirm(`현재 작성 중인 ${LB[mode].act} 내역을 삭제하시겠습니까?`,()=>{if(SERVER)srvCancelEdit(mode);setCur(mode,[]);")
rep("  showCustomConfirm('현재 저장된 데이터가 백업 내용으로 바뀝니다.\\n계속할까요?',()=>{\n",
    "  showCustomConfirm('현재 저장된 데이터가 백업 내용으로 바뀝니다.\\n계속할까요?',()=>{\n    if(SERVER){srvRestore(data);return;}\n")
if page == 'out':
    rep("function saveVehicles(){saveJSON('egg_vehicles',vehicles);}",
        "function saveVehicles(){saveJSON('egg_vehicles',vehicles);if(SERVER&&srvToken)api('vehicles',{list:vehicles}).then(srvApply).catch(e=>showToast('❌ 차량 저장 실패: '+e.message));}")

# ---- 로그인 함수: 서버 모드 분기 ----
rep("function showLogin(){\n  $('loginPw').value='';pickRole('staff');\n  $('loginHint').style.display=(lsGet('egg_pw_staff','')&&lsGet('egg_pw_admin',''))?'none':'block';",
    "function showLogin(){\n  $('loginPw').value='';pickRole('staff');\n  $('loginHint').style.display=(SERVER?lsGet('egg_srv_pwset','0')==='1':(lsGet('egg_pw_staff','')&&lsGet('egg_pw_admin','')))?'none':'block';")
rep("function doLogin(){\n", "function doLogin(){\n  if(SERVER)return srvLogin();\n")
rep("function logout(){role=null;", "function logout(){if(SERVER){if(srvToken)api('logout').catch(()=>{});srvToken=null;try{sessionStorage.removeItem('egg_token');}catch(e){}}role=null;")
rep("     const a=$('pwStaffNew').value.trim(),b=$('pwAdminNew').value.trim();\n",
    "     const a=$('pwStaffNew').value.trim(),b=$('pwAdminNew').value.trim();\n     if(SERVER){api('setpw',{staff:a,admin:b}).then(()=>{lsSet('egg_srv_pwset','1');showToast('비밀번호를 바꿨습니다 (다른 기기는 다시 로그인해야 합니다)');}).catch(e=>showToast('❌ '+e.message));return;}\n")
rep("function initAuth(){\n  let r=null;try{r=sessionStorage.getItem('egg_role');}catch(e){}\n",
    "function initAuth(){\n  if(SERVER)return srvInitAuth();\n  let r=null;try{r=sessionStorage.getItem('egg_role');}catch(e){}\n")

# ---- 서버 연결 코드 ----
rep('\ninitApp();initAuth();\n', r'''
/* ===== 서버 저장 (카페24 egg_api.php) ===== */
const SERVER=/^https?:$/.test(location.protocol);
const API='egg_api.php';
let srvToken=null,srvRev=-1,srvBusy=false;
async function api(action,body){
  let r;
  try{r=await fetch(API,{method:'POST',headers:{'Content-Type':'application/json'},cache:'no-store',body:JSON.stringify(Object.assign({},body||{},{action,token:srvToken}))});}
  catch(e){throw new Error('인터넷 연결을 확인해 주세요');}
  let j;try{j=await r.json();}catch(e){throw new Error('서버 응답 오류('+r.status+') · egg_api.php 가 같은 폴더에 있는지 확인해 주세요');}
  if(j&&j.error==='login'){srvToken=null;try{sessionStorage.removeItem('egg_token');sessionStorage.removeItem('egg_role');}catch(e){}role=null;applyRoleUI();showLogin();throw new Error('로그인이 끝났습니다. 다시 로그인해 주세요');}
  if(!j||!j.ok)throw new Error((j&&j.error)||'서버 오류');
  return j;
}
function srvEditId(m){return lsGet('egg_edit_'+m,'');}
function srvSetEditId(m,id){lsSet('egg_edit_'+m,id||'');}
function srvSaveChecked(){MODES.forEach(m=>{const map={};S[m].saved.forEach(e=>{if(e.id&&!e.checked)map[e.id]=false;});saveJSON('egg_checked_'+m,map);});}
function srvApply(j){
  saveJSON('egg_saved_out_orders',j.out||[]);saveJSON('egg_saved_in_orders',j.in||[]);saveJSON('egg_vehicles',j.vehicles||[]);
  MODES.forEach(m=>{const chk=loadJSON('egg_checked_'+m,{}),ed=srvEditId(m);S[m].saved=(j[m]||[]).filter(e=>e.id!==ed).map(e=>Object.assign({},e,{checked:chk[e.id]!==false}));});
  if(MODES.includes('out')&&Array.isArray(j.vehicles))vehicles=j.vehicles.slice();
  srvRev=j.rev;refreshUI();
}
function srvSync(){if(!srvToken)return Promise.resolve();return api('load').then(j=>{if(j.rev!==srvRev)srvApply(j);});}
async function srvLogin(){
  const e=$('loginError');
  try{
    const j=await api('login',{role:loginRole,pw:$('loginPw').value});
    srvToken=j.token;role=j.role;try{sessionStorage.setItem('egg_token',srvToken);sessionStorage.setItem('egg_role',role);}catch(x){}
    lsSet('egg_srv_pwset',j.defaultPw?'0':'1');
    applyRoleUI();$('loginModal').style.display='none';srvApply(j);
    showToast(isAdmin()?'👑 관리자로 로그인했습니다':'👷 직원으로 로그인했습니다');
    if(j.defaultPw&&isAdmin())setTimeout(()=>showToast('⚠️ 처음 비밀번호 그대로입니다. 👤 → 비밀번호 변경으로 바꿔 주세요'),2900);
  }catch(x){e.innerText=x.message;e.style.display='block';$('loginPw').value='';}
}
function srvInitAuth(){
  let t=null,r=null;try{t=sessionStorage.getItem('egg_token');r=sessionStorage.getItem('egg_role');}catch(e){}
  if(t&&(r==='staff'||r==='admin')){srvToken=t;role=r;applyRoleUI();$('loginModal').style.display='none';srvSync().catch(e=>showToast('❌ 불러오기 실패: '+e.message));}
  else showLogin();
  setInterval(()=>{if(document.visibilityState==='visible')srvSync().catch(()=>{});},20000);
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')srvSync().catch(()=>{});});
}
async function srvSaveClientOrder(m){
  if(srvBusy)return;
  const orders=cur(m),L=LB[m];
  if(!orders.length){showToast('선택된 품목이 없습니다');return;}
  let title=nameOf(m),auto=false;
  if(!title){title=`${L.auto} ${autoClientCount}`;auto=true;}
  const entry={client:title,items:sortItems(JSON.parse(JSON.stringify(orders)),m)};
  if(m==='out')entry.vehicle=currentVehicle;
  const eid=srvEditId(m);
  srvBusy=true;showToast('⏳ 서버에 저장하는 중…');
  try{
    const j=await api(eid?'update':'add',{m,id:eid,entry});
    if(auto)autoClientCount++;
    srvSetEditId(m,'');
    $('name_'+m).value="";
    setCur(m,[]);latestAddedKey=null;
    srvApply(j);saveToStorage();showToast(`'${title}' ${eid?'수정':'저장'} 완료`);
    $('saved_'+m).scrollIntoView({behavior:'smooth'});
  }catch(e){showToast('❌ 저장 실패: '+e.message+' (작성 내용은 그대로 있어요)');}
  finally{srvBusy=false;}
}
function srvEditSavedClient(m,idx){
  const target=S[m].saved[idx];if(!target)return;
  const go=()=>{
    $('name_'+m).value=target.client;
    if(m==='out')currentVehicle=target.vehicle||'';
    setCur(m,sortItems(JSON.parse(JSON.stringify(target.items)),m));latestAddedKey=null;
    srvSetEditId(m,target.id);S[m].saved.splice(idx,1);refreshUI();$('name_'+m).scrollIntoView({behavior:'smooth',block:'center'});
    showToast('수정 중입니다. 저장을 누르면 고친 내용으로 바뀝니다.');
  };
  if(cur(m).length>0)showCustomConfirm("현재 작성 중인 내용이 있습니다.\n덮어쓰시겠습니까?",go);else go();
}
function srvCancelEdit(m){if(srvEditId(m)){srvSetEditId(m,'');srvRev=-1;srvSync().catch(()=>{});}}
function srvDeleteSavedClient(m,i){
  const e=S[m].saved[i];if(!e)return;
  showCustomConfirm(`'${e.client}' 내역을 삭제하시겠습니까?`,()=>{api('delete',{m,id:e.id}).then(j=>{srvApply(j);showToast('삭제했습니다');}).catch(x=>showToast('❌ 삭제 실패: '+x.message));});
}
function srvClearAll(m){
  if(!S[m].saved.length)return;
  showCustomConfirm(`저장된 모든 ${LB[m].act} 내역을 삭제하시겠습니까?`,()=>{api('clear',{m}).then(j=>{srvApply(j);showToast('모두 삭제했습니다');}).catch(x=>showToast('❌ 삭제 실패: '+x.message));});
}
function srvRestore(data){
  const body={};
  if(Array.isArray(data.outOrders))body.out=data.outOrders;
  if(Array.isArray(data.inOrders))body.in=data.inOrders;
  if(Array.isArray(data.vehicles))body.vehicles=data.vehicles;
  api('restore',body).then(j=>{
    if(data.autoClientCount)autoClientCount=parseInt(data.autoClientCount,10)||1;
    srvApply(j);saveToStorage();closeBackupModal();showToast('서버에 복원했습니다');
  }).catch(x=>showToast('❌ 복원 실패: '+x.message));
}

initApp();initAuth();
''')

open(path, 'w', encoding='utf-8').write(s)
print(page, "server ok", len(s))

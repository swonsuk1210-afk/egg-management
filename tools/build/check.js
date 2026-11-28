/* ===================================================================
   🔍 출고 검수: 상차할 때 품목마다 ✔ → 실제 수량 → 품질 확인 → 완료
   =================================================================== */
const IS_TV=false;
let lastSync=null,syncFail=false,cFilter='todo',insIdx=-1,insQ=[],insOk=[];
const CHECKS=[['lay','📅 산란일자 확인'],['sort','🥚 파란·오염란 골라냄'],['pack','📦 포장·난좌 상태'],['load','🚛 적재 고정·차량 소독']];
function srvEditId(){return '';}
function srvApply(j){
  saveJSON('egg_saved_out_orders',j.out||[]);saveJSON('egg_saved_in_orders',j.in||[]);saveJSON('egg_vehicles',j.vehicles||[]);
  S.out.saved=j.out||[];S.in.saved=j.in||[];
  if(j.menu!==undefined){saveJSON('egg_menu',j.menu);applyMenuCfg(j.menu);}
  if(Array.isArray(j.adjust))saveJSON('egg_adjust',j.adjust);
  if(j.settings!==undefined)saveJSON('egg_settings',j.settings);
  srvRev=j.rev;lastSync=new Date();refreshUI();
}
function srvSync(){if(!srvToken)return Promise.resolve();return api('rev').then(r=>{if(r.rev!==srvRev)return api('load').then(srvApply);});}
function loadLocal(){S.out.saved=loadJSON('egg_saved_out_orders',[]);S.in.saved=loadJSON('egg_saved_in_orders',[]);applyMenuCfg(loadJSON('egg_menu',null));}
function saveLocalLists(){saveJSON('egg_saved_out_orders',S.out.saved);}
function refreshUI(){renderCheck();}
function openAccountMenu(){
  const btns=[{t:'닫기',bg:'#64748b'},{t:'로그아웃',bg:'#dc2626',fn:logout}];
  if(isAdmin())btns.push({t:'🔑 비밀번호 변경',bg:'#0b57d0',fn:openPwChange});
  showHtmlDialog(`<div style="font-size:16px;font-weight:900">${isAdmin()?'👑 관리자':'👷 직원'}로 로그인 중</div>`,btns);
}
function applyTheme(){const dark=lsGet('egg_theme','light')==='dark';document.body.classList.toggle('dark',dark);document.documentElement.className='';$('themeBtn').innerHTML=dark?HDR_ICON.sun:HDR_ICON.moon;}
function toggleTheme(){lsSet('egg_theme',document.body.classList.contains('dark')?'light':'dark');applyTheme();}
function dayOf(s){return String(s||'').slice(0,10);}
function pan(eggs){const v=Math.round(eggs/30*10)/10;return v.toLocaleString(undefined,{maximumFractionDigits:1});}

/* --- 목록 --- */
function setFilter(f){cFilter=f;renderCheck();}
function renderCheck(){
  const d=$('cDate').value;
  const day=S.out.saved.map((e,i)=>({e,i})).filter(x=>!d||dayOf(x.e.at)===d);
  const done=day.filter(x=>x.e.chk&&x.e.chk.done),diff=done.filter(x=>x.e.chk.diff),broken=done.reduce((s,x)=>s+(x.e.chk.broken||0),0);
  $('ckKpi').innerHTML=`<div class="kpi out"><small>🚚 출고</small><b>${day.length}<em>건</em></b><div class="kpi-sub">${d===todayStr()?'오늘':esc(d||'전체')}</div></div>`
    +`<div class="kpi in"><small>🔍 검수 완료</small><b>${done.length}<em>/${day.length}</em></b><div class="prog"><i style="width:${day.length?Math.round(done.length/day.length*100):0}%"></i></div></div>`
    +`<div class="kpi wait"><small>⚠️ 수량 차이</small><b>${diff.length}<em>건</em></b><div class="kpi-sub">${diff.length?'관리자 확인 필요':'이상 없음'}</div></div>`
    +`<div class="kpi total"><small>🥚 파란 합계</small><b>${broken.toLocaleString()}<em>알</em></b></div>`;
  document.querySelectorAll('.chip[data-f]').forEach(b=>b.classList.toggle('on',b.dataset.f===cFilter));
  const list=day.filter(x=>cFilter==='all'||(cFilter==='todo'?!(x.e.chk&&x.e.chk.done):(x.e.chk&&x.e.chk.done)))
    .sort((a,b)=>cFilter==='todo'?String(a.e.at||'').localeCompare(String(b.e.at||'')):String((b.e.chk&&b.e.chk.at)||b.e.at||'').localeCompare(String((a.e.chk&&a.e.chk.at)||a.e.at||'')));
  $('ckCountTodo').innerText=day.length-done.length;
  $('ckList').innerHTML=list.length?list.map(({e,i})=>{
    const c=e.chk&&e.chk.done?e.chk:null,cls=!c?'todo':(c.diff?'diff':'ok');
    const items=e.items.map((it,k)=>{const q=shipQty('out',e,k);return `${esc(it.name)} <b>${q!==it.qty?`<s style="opacity:.55">${it.qty.toLocaleString()}</s> <span style="color:var(--bad)">${q.toLocaleString()}</span>`:it.qty.toLocaleString()}</b>${it.p34||it.p44?` <small>📦${(it.p34||0)+(it.p44||0)}</small>`:''}`;}).join(' · ');
    return `<div class="ck-card ${cls}"><div class="ck-top"><span class="ck-name">${esc(e.client)}${e.vehicle?` <small>· 🚛 ${esc(e.vehicle)}</small>`:''}</span>${okBadge(e,'out')}</div><div class="ck-items">${items}</div><div class="ck-foot">저장 ${esc(e.at||'')}${c?` · 검수 ${esc(c.at||'')} · ${esc(c.who||'')}${c.broken?` · 파란 ${c.broken}알`:''}${c.note?` · 📝 ${esc(c.note)}`:''}`:''}</div>${c?`<div style="display:flex;gap:6px"><button type="button" class="ck-go re" onclick="openInspect(${i})">🔁 다시 검수</button><button type="button" class="ck-go re admin-only" style="flex:.6" onclick="cancelInspect(${i})">↩ 검수 취소</button></div>`:`<button type="button" class="ck-go" onclick="openInspect(${i})">🔍 검수하기</button>`}</div>`;
  }).join(''):`<div class="d-empty" style="grid-column:1/-1">${cFilter==='todo'?'✨ 검수할 출고가 없습니다':'해당 내역이 없습니다'}</div>`;
}

/* --- 검수 창 --- */
function openInspect(i){
  const e=S.out.saved[i];if(!e)return;
  insIdx=i;insQ=e.items.map((it,k)=>shipQty('out',e,k));insOk=e.items.map(()=>false);
  $('insTitle').innerText=`🔍 ${e.client}`;
  $('insSub').innerText=`${e.vehicle?'🚛 '+e.vehicle+' · ':''}저장 ${e.at||''} · 품목마다 확인 후 ✔를 눌러 주세요`;
  const c=e.chk||{};
  $('insChecks').innerHTML=CHECKS.map(([k,t])=>`<label class="ins-chk"><input type="checkbox" id="ic_${k}" ${c.checks&&c.checks[k]?'checked':''}><span>${t}</span></label>`).join('');
  $('insBroken').value=c.broken||'';$('insWho').value=c.who||lsGet('egg_inspector','');$('insNote').value=c.note||'';
  insRender();$('insModal').style.display='flex';
}
function insRender(){
  const e=S.out.saved[insIdx];if(!e)return;
  $('insRows').innerHTML=e.items.map((it,k)=>{const d=insQ[k]!==it.qty;const pal=[it.p34?'3×4 '+it.p34:'',it.p44?'4×4 '+it.p44:''].filter(Boolean).join(' / ');
    return `<div class="ins-row ${d?'diff':(insOk[k]?'ok':'')}"><div class="ins-name">${esc(it.name)}<small>주문 ${it.qty.toLocaleString()}${pal?' · 📦 '+pal:''}${it.note?' · '+esc(it.note):''}</small></div><div class="ins-qty"><button type="button" onclick="insStep(${k},-1)">−</button><input type="number" inputmode="numeric" min="0" value="${insQ[k]}" onchange="insSet(${k},this.value)" onfocus="this.select()"><button type="button" onclick="insStep(${k},1)">+</button></div><button type="button" class="ins-ok" onclick="insToggle(${k})" aria-label="확인">${insOk[k]?'✔':'○'}</button></div>`;}).join('');
  const diffs=e.items.map((it,k)=>insQ[k]!==it.qty?`${esc(it.name)} ${insQ[k]-it.qty>0?'+':''}${(insQ[k]-it.qty).toLocaleString()}`:'').filter(Boolean);
  $('insDiff').innerHTML=diffs.length?`<div class="ins-diff">⚠️ 주문과 다름: ${diffs.join(' · ')}</div>`:'';
  const left=insOk.filter(v=>!v).length;
  $('insDoneBtn').innerText=left?`✔ ${left}개 남음`:'✅ 검수 완료';
}
function insToggle(k){insOk[k]=!insOk[k];insRender();}
function insSet(k,v){insQ[k]=Math.max(0,parseInt(v,10)||0);insOk[k]=true;insRender();}
function insStep(k,n){insQ[k]=Math.max(0,insQ[k]+n);insOk[k]=true;insRender();}
function insAllOk(){const e=S.out.saved[insIdx];insQ=e.items.map(it=>it.qty);insOk=e.items.map(()=>true);insRender();}
function closeInspect(){$('insModal').style.display='none';insIdx=-1;}
function submitInspect(force){
  const e=S.out.saved[insIdx];if(!e)return;
  if(insOk.some(v=>!v)){showToast('✔를 안 누른 품목이 있어요. 하나씩 확인해 주세요');return;}
  const who=$('insWho').value.trim();
  if(!who){showToast('검수자 이름을 적어 주세요');$('insWho').focus();return;}
  const checks={};CHECKS.forEach(([k])=>checks[k]=$('ic_'+k).checked);
  if(!force&&CHECKS.some(([k])=>!checks[k])){showCustomConfirm('체크하지 않은 품질 확인 항목이 있어요.\n그래도 검수 완료할까요?',()=>submitInspect(true));return;}
  const chk={items:insQ.slice(),broken:Math.max(0,parseInt($('insBroken').value,10)||0),checks,who,note:$('insNote').value.trim()};
  lsSet('egg_inspector',who);
  const name=e.client,diff=e.items.some((it,k)=>insQ[k]!==it.qty);
  const done=()=>{closeInspect();showToast(diff?`⚠️ '${name}' 수량 차이로 검수 완료 · 관리자 확인 필요`:`✅ '${name}' 검수 완료`);};
  if(SERVER){api('inspect',{id:e.id,chk}).then(j=>{srvApply(j);done();}).catch(x=>showToast('❌ 저장 실패: '+x.message));}
  else{e.chk=Object.assign({done:true,diff,at:nowStr(),by:role},chk);if(diff&&e.ok){e.ok=false;delete e.okAt;}saveLocalLists();renderCheck();done();}
}
function cancelInspect(i){
  if(!needAdmin())return;
  const e=S.out.saved[i];if(!e)return;
  showCustomConfirm(`'${e.client}' 검수 결과를 취소할까요?\n(다시 '검수 전'이 됩니다)`,()=>{
    if(SERVER)api('inspect',{id:e.id,cancel:true}).then(j=>{srvApply(j);showToast('검수를 취소했습니다');}).catch(x=>showToast('❌ '+x.message));
    else{delete e.chk;saveLocalLists();renderCheck();showToast('검수를 취소했습니다');}
  });
}
function tick(){const d=new Date();$('stkClock').innerText=`출고 검수 · ${d.getMonth()+1}월 ${d.getDate()}일 ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;}

function initCheck(){
  applyTheme();loadLocal();$('cDate').value=todayStr();renderCheck();tick();setInterval(tick,10000);
  setInterval(()=>{if(SERVER&&srvToken&&document.visibilityState==='visible'&&insIdx<0)srvSync().catch(()=>{});},8000);
  window.addEventListener('storage',e=>{if(!SERVER&&e.key&&e.key.indexOf('egg_')===0&&insIdx<0){loadLocal();renderCheck();}});
}
initCheck();initAuth();

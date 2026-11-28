
/* ===================================================================
   재고 대시보드: 하나의 주소에서 폰·PC·전광판(?mode=tv) 자동 전환
   =================================================================== */
const IS_TV=/[?&]mode=tv\b/.test(location.search);
const PALETTE=['#6b4bb8','#0b57d0','#b45f06','#0e7490','#9a3412','#475569','#c026d3','#4d7c0f'];
const SIG_COLOR={good:'#1e8e3e',mid:'#f9ab00',low:'#d93025'};
let lastSync=null,syncFail=false,tickerText='';

/* --- 서버/폰 데이터 --- */
function srvEditId(){return '';}   // 대시보드는 '수정 중' 숨김 없이 모두 표시
function srvApply(j){
  saveJSON('egg_saved_out_orders',j.out||[]);saveJSON('egg_saved_in_orders',j.in||[]);saveJSON('egg_vehicles',j.vehicles||[]);
  S.out.saved=j.out||[];S.in.saved=j.in||[];
  if(j.menu!==undefined){saveJSON('egg_menu',j.menu);applyMenuCfg(j.menu);}
  ADJ=Array.isArray(j.adjust)?j.adjust:[];saveJSON('egg_adjust',ADJ);
  if(j.settings!==undefined){saveJSON('egg_settings',j.settings);setSettings(j.settings);}
  srvRev=j.rev;lastSync=new Date();syncFail=false;refreshUI();
}
// 바뀐 게 있을 때만 전체를 받아 옴 (7초마다 확인해도 가벼움)
function srvSync(){
  if(!srvToken)return Promise.resolve();
  return api('rev').then(r=>{lastSync=new Date();syncFail=false;if(r.rev!==srvRev)return api('load').then(srvApply);renderLive();})
    .catch(e=>{syncFail=true;renderLive();throw e;});
}
function setSettings(st){SET={safety:(st&&st.safety&&typeof st.safety==='object')?st.safety:{},fifoDays:(st&&+st.fifoDays)||3};}
function loadLocal(){
  S.out.saved=loadJSON('egg_saved_out_orders',[]);S.in.saved=loadJSON('egg_saved_in_orders',[]);
  ADJ=loadJSON('egg_adjust',[]);if(!Array.isArray(ADJ))ADJ=[];
  applyMenuCfg(loadJSON('egg_menu',null));setSettings(loadJSON('egg_settings',null));
}
function saveLocalLists(){saveJSON('egg_saved_out_orders',S.out.saved);saveJSON('egg_saved_in_orders',S.in.saved);saveJSON('egg_adjust',ADJ);}
function refreshUI(){renderAll();}
function openAccountMenu(){
  const btns=[{t:'닫기',bg:'#64748b'},{t:'로그아웃',bg:'#dc2626',fn:logout}];
  if(isAdmin())btns.push({t:'🔑 비밀번호 변경',bg:'#0b57d0',fn:openPwChange});
  showHtmlDialog(`<div style="font-size:16px;font-weight:900">${isAdmin()?'👑 관리자':'👷 직원'}로 로그인 중</div>`,btns);
}

/* --- 계산 --- */
function pan(eggs){const v=Math.round(eggs/30*10)/10;return v.toLocaleString(undefined,{maximumFractionDigits:1});}
function dayOf(s){return String(s||'').slice(0,10);}
function daysBetween(a,b){return Math.round((parseDate(b)-parseDate(a))/86400000);}
function entryEggs(m,e){return e.items.reduce((s,it,i)=>s+shipQty(m,e,i)*itemInfo(m,it.name).eggs,0);}
function sortItems(list,m){const menu=MENU[m];return [...list].sort((a,b)=>{const ia=menu.findIndex(x=>x.name===a.name),ib=menu.findIndex(x=>x.name===b.name);return (ia<0?999:ia)-(ib<0?999:ib)||String(a.layDate||'').localeCompare(String(b.layDate||''));});}
// before = 'YYYY-MM-DD' 이면 그 날짜 전까지만 계산 (어제 대비용)
function calcStock(before){
  const G={},order=[],etc={};
  const g=k=>{if(!G[k]){G[k]={name:k,inOk:0,outOk:0,inWait:0,outWait:0,adj:0};order.push(k);}return G[k];};
  ['in','out'].forEach(m=>MENU[m].forEach(x=>{const f=itemInfo(m,x.name);if(f.group)g(f.group);}));
  Object.keys(SET.safety||{}).forEach(k=>g(k));
  ['in','out'].forEach(m=>S[m].saved.forEach(e=>{
    if(before&&!(dayOf(e.at)<before))return;
    e.items.forEach((it,i)=>{
      const f=itemInfo(m,it.name),q=shipQty(m,e,i);
      if(!f.group){if(m==='out'){const x=etc[it.name]||(etc[it.name]={ok:0,wait:0});if(e.ok)x.ok+=q;else x.wait+=q;}return;}
      const eggs=q*f.eggs,x=g(f.group);
      if(m==='in'){if(e.ok)x.inOk+=eggs;else x.inWait+=eggs;}else{if(e.ok)x.outOk+=eggs;else x.outWait+=eggs;}
    });
  }));
  ADJ.forEach(a=>{if(before&&!(dayOf(a.at)<before))return;g(a.group).adj+=(+a.delta||0);});
  const list=order.map((k,i)=>{
    const x=G[k];x.stock=x.inOk-x.outOk+x.adj;
    x.safe=((SET.safety||{})[k]||0)*30;
    x.sig=!x.safe?'':(x.stock<x.safe?'low':(x.stock<x.safe*1.5?'mid':'good'));
    x.color=x.sig?SIG_COLOR[x.sig]:PALETTE[i%PALETTE.length];
    return x;
  }).filter(x=>x.stock||x.inWait||x.outWait||x.inOk||x.outOk||x.adj||x.safe);
  return{list,etc};
}
// 선입선출: 승인된 입고를 산란일(없으면 저장일) 순으로 쌓고, 출고는 오래된 것부터 뺌
function fifoCalc(){
  const days=SET.fifoDays||3,today=todayStr(),B={},cons={};
  const push=(g,b)=>{(B[g]=B[g]||[]).push(b);};
  S.in.saved.forEach(e=>{if(!e.ok)return;e.items.forEach(it=>{const f=itemInfo('in',it.name);if(!f.group||!f.eggs)return;const lay=isDateStr(it.layDate);push(f.group,{date:lay?it.layDate:(dayOf(e.at)||today),eggs:it.qty*f.eggs,lay});});});
  ADJ.forEach(a=>{const v=+a.delta||0;if(v>0)push(a.group,{date:dayOf(a.at)||today,eggs:v,lay:false});else cons[a.group]=(cons[a.group]||0)-v;});
  S.out.saved.forEach(e=>{if(!e.ok)return;e.items.forEach((it,i)=>{const f=itemInfo('out',it.name);if(f.group)cons[f.group]=(cons[f.group]||0)+shipQty('out',e,i)*f.eggs;});});
  const map={};
  Object.keys(B).forEach(g=>{
    let c=cons[g]||0;
    B[g].sort((a,b)=>a.date.localeCompare(b.date)).forEach(b=>{
      const use=Math.min(c,b.eggs);c-=use;const left=b.eggs-use;if(left<=0)return;
      const age=daysBetween(b.date,today);
      if(age<days-1)return;
      const k=g+'|'+b.date,x=map[k]||(map[k]={group:g,date:b.date,age,eggs:0,lay:b.lay,mid:age<days});x.eggs+=left;
    });
  });
  return Object.values(map).sort((a,b)=>b.age-a.age||b.eggs-a.eggs);
}
function todayStats(){
  const t=todayStr(),r={in:{all:0,ok:0,n:0,okn:0},out:{all:0,ok:0,n:0,okn:0,chk:0,diff:0},wait:0};
  ['in','out'].forEach(m=>S[m].saved.forEach(e=>{if(!e.ok)r.wait++;if(dayOf(e.at)!==t)return;const v=entryEggs(m,e);r[m].all+=v;r[m].n++;if(m==='out'&&e.chk&&e.chk.done){r.out.chk++;if(e.chk.diff)r.out.diff++;}if(e.ok){r[m].ok+=v;r[m].okn++;}}));
  return r;
}

/* --- 화면 그리기 --- */
function renderAll(){renderClock();renderLive();if(IS_TV)renderTV();else renderApp();}
function kpiHtml(cls,list,ts){
  const total=list.reduce((s,x)=>s+x.stock,0),yTotal=calcStock(todayStr()).list.reduce((s,x)=>s+x.stock,0),diff=total-yTotal;
  const pct=o=>o.all?Math.round(o.ok/o.all*100):0;
  const dTxt=diff?`<span class="${diff>0?'up':'down'}">${diff>0?'▲':'▼'} ${pan(Math.abs(diff))}판</span>`:'변동 없음';
  return `<div class="${cls} total"><small>📦 현재 총 재고</small><b>${pan(total)}<em>판</em></b><div class="kpi-sub">어제 대비 ${dTxt}</div></div>`
   +`<div class="${cls} in"><small>📥 금일 입고</small><b>${pan(ts.in.all)}<em>판</em></b><div class="kpi-sub">승인 진행률 ${pct(ts.in)}% · ${ts.in.okn}/${ts.in.n}건</div><div class="prog"><i style="width:${pct(ts.in)}%"></i></div></div>`
   +`<div class="${cls} out"><small>🚚 금일 출고</small><b>${pan(ts.out.all)}<em>판</em></b><div class="kpi-sub">🔍 검수 ${ts.out.chk}/${ts.out.n}건${ts.out.diff?` · ⚠️ 차이 ${ts.out.diff}`:''} · 승인 ${pct(ts.out)}%</div><div class="prog"><i style="width:${ts.out.n?Math.round(ts.out.chk/ts.out.n*100):0}%"></i></div></div>`
   +`<div class="${cls} wait"><small>⏳ 승인 대기</small><b>${ts.wait}<em>건</em></b><div class="kpi-sub">${ts.wait?'관리자 확인 필요':'모두 확인 완료'}</div></div>`;
}
function sigLabel(x){return x.sig==='low'?'🔴 부족':x.sig==='mid'?'🟡 주의':x.sig==='good'?'🟢 충분':'';}
function gaugeParts(x,max){
  const w1=Math.max(0,x.stock)/max*100,w2=x.inWait/max*100;
  return `<div class="g-track"><div class="g-bar main" style="width:${w1}%;background:${x.color}"></div><div class="g-bar wait" style="width:${w2}%"></div>${x.safe?`<div class="g-safe" style="left:${Math.min(99.5,x.safe/max*100)}%" title="안전재고"></div>`:''}</div>`;
}
function renderApp(){
  const {list,etc}=calcStock(),ts=todayStats(),fifo=fifoCalc();
  $('kpiRow').innerHTML=kpiHtml('kpi',list,ts);
  const max=Math.max(1,...list.map(x=>Math.max(Math.max(0,x.stock)+x.inWait,x.safe*1.5)));
  $('gauges').innerHTML=list.length?list.map(x=>{
    const wt=(x.inWait||x.outWait)?` · <b class="w">대기 ${x.inWait?'입고 +'+pan(x.inWait):''}${x.inWait&&x.outWait?' / ':''}${x.outWait?'출고 −'+pan(x.outWait):''}</b>`:'';
    return `<div class="g-row ${x.sig==='low'?'low':''}"><div class="g-head"><span class="g-name"><i class="g-dot" style="background:${x.color}"></i>${esc(x.name)} ${x.sig?`<span class="sig ${x.sig}">${sigLabel(x)}</span>`:''}</span><span class="g-val">${x.stock<0?'⚠️ ':''}${pan(x.stock)}<small>판</small></span></div>${gaugeParts(x,max)}<div class="g-sub">${x.stock.toLocaleString()}알 · 입고 +${pan(x.inOk)} · 출고 −${pan(x.outOk)}${x.adj?` · 맞춤 ${x.adj>0?'+':'−'}${pan(Math.abs(x.adj))}`:''}${x.safe?` · 안전 ${pan(x.safe)}판`:''}${wt}</div></div>`;
  }).join(''):'<div class="d-empty">아직 승인된 입고·출고가 없습니다.<br>입고·출고에서 저장 → 관리자 승인하면 여기에 쌓여요.</div>';
  // 선입선출
  $('fifoRule').innerText=`산란 ${SET.fifoDays}일 이상 경과`;
  $('fifoList').innerHTML=fifo.length?fifo.slice(0,8).map(f=>`<div class="fifo ${f.mid?'mid':''}"><div class="fifo-age">${f.age}일<br><small>${f.mid?'내일':'경과'}</small></div><div class="fifo-main"><b>${esc(f.group)}</b><br>${f.lay?'산란':'입고'} ${esc(f.date.slice(5))}${f.mid?' · 곧 기준일':''}</div><div class="fifo-qty">${pan(f.eggs)}판</div></div>`).join(''):'<div class="d-empty">✨ 오래된 재고가 없습니다</div>';
  // 도넛
  const pos=list.filter(x=>x.stock>0),sum=pos.reduce((s,x)=>s+x.stock,0);
  if(!sum)$('donut').innerHTML='<div class="d-empty">표시할 재고가 없습니다.</div>';
  else{
    let off=25,segs='';
    pos.forEach((x,i)=>{const p=x.stock/sum*100,c=PALETTE[list.indexOf(x)%PALETTE.length];segs+=`<circle cx="21" cy="21" r="15.9155" fill="none" stroke="${c}" stroke-width="6" stroke-dasharray="${p} ${100-p}" stroke-dashoffset="${off}"></circle>`;off-=p;});
    $('donut').innerHTML=`<div class="donut-wrap"><svg class="donut-svg" viewBox="0 0 42 42" role="img" aria-label="재고 비율" style="color:var(--d-fg)"><circle cx="21" cy="21" r="15.9155" fill="none" stroke="var(--d-soft)" stroke-width="6"></circle>${segs}<text x="21" y="20.5" text-anchor="middle" font-size="5.2" font-weight="900" fill="currentColor">${pan(sum)}</text><text x="21" y="26" text-anchor="middle" font-size="2.8" font-weight="700" fill="currentColor" opacity=".6">판</text></svg><div class="donut-legend">${pos.map(x=>`<div><i style="background:${PALETTE[list.indexOf(x)%PALETTE.length]}"></i>${esc(x.name)}<span>${(x.stock/sum*100).toFixed(1)}%</span></div>`).join('')}</div></div>`;
  }
  // 승인 대기 / 최근 승인
  const all=allEntries();
  const waits=all.filter(x=>!x.e.ok),oks=all.filter(x=>x.e.ok).sort((a,b)=>String(b.e.okAt||'').localeCompare(String(a.e.okAt||''))).slice(0,10);
  $('waitCnt').innerText=waits.length?`(${waits.length}건)`:'';
  $('waitList').innerHTML=waits.length?waits.map(x=>wiCard(x,false)).join(''):'<div class="d-empty">✨ 승인 대기 중인 내역이 없습니다.</div>';
  $('okList').innerHTML=oks.length?oks.map(x=>wiCard(x,true)).join(''):'<div class="d-empty">아직 승인된 내역이 없습니다.</div>';
  const ek=Object.keys(etc);
  $('etcList').innerHTML=ek.length?`<div class="etc-grid">${ek.map(k=>`<div class="etc-item">${esc(k)}<b>${etc[k].ok.toLocaleString()}</b>${etc[k].wait?`<small style="color:var(--warn)">대기 +${etc[k].wait.toLocaleString()}</small>`:''}</div>`).join('')}</div>`:'<div class="d-empty">없음</div>';
  $('adjList').innerHTML=ADJ.length?ADJ.slice(-15).reverse().map(a=>`<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;padding:7px 2px;border-bottom:1px solid var(--d-line);font-size:12.5px;font-weight:800"><span><b>${esc(a.group)}</b> ${a.delta>0?'+':'−'}${pan(Math.abs(a.delta))}판 <small style="color:var(--d-sub)">(${Math.abs(a.delta).toLocaleString()}알) ${esc(a.at||'')}${a.note?' · '+esc(a.note):''}</small></span><button type="button" class="delete-row-btn" onclick="delAdjust('${esc(a.id||'')}')">❌</button></div>`).join(''):'<div class="d-empty" style="padding:6px">기록 없음</div>';
  renderTable();
}
function allEntries(){const all=[];['in','out'].forEach(m=>S[m].saved.forEach((e,i)=>all.push({m,e,i})));return all.sort((a,b)=>String(b.e.editedAt||b.e.at||'').localeCompare(String(a.e.editedAt||a.e.at||'')));}
function itemsText(m,e,html){return e.items.map((it,i)=>{const q=shipQty(m,e,i),d=q!==it.qty;return html?`${esc(it.name)}${it.layDate?`<small>(${esc(it.layDate)})</small>`:''} <b>${d?`<s style="opacity:.6">${it.qty.toLocaleString()}</s> <span style="color:var(--bad)">${q.toLocaleString()}</span>`:q.toLocaleString()}</b>`:`${it.name}${it.layDate?`(${it.layDate})`:''} ${q}`;}).join(html?' · ':', ');}
function wiCard({m,e,i},isOk){
  const who=e.by==='admin'?'관리자':(e.by==='staff'?'직원':'');
  const btn=isOk?`<button type="button" class="wi-btn undo admin-only" onclick="approve('${m}',${i},false)">↩ 승인 취소</button>`:`<button type="button" class="wi-btn ok admin-only" onclick="approve('${m}',${i},true)">✅ 승인</button>`;
  return `<div class="wi ${isOk?'ok':'wait'}"><div class="wi-top"><span class="wi-tag ${m}">${m==='in'?'📥 입고':'🚚 출고'}</span><span class="wi-name">${esc(e.client)}${e.vehicle?` <small>· 🚛 ${esc(e.vehicle)}</small>`:''}</span>${okBadge(e,m)}</div><div class="wi-items">${itemsText(m,e,true)}</div><div class="wi-foot"><span>${esc(e.at||'')}${who?' · '+who:''}${e.editedAt?' · ✏️ 수정됨':''}${isOk&&e.okAt?' · 승인 '+esc(e.okAt):''}</span>${btn}</div></div>`;
}

/* --- PC 상세 표 · 엑셀 --- */
function setRange(n){const d=new Date();$('fTo').value=fmtDate(d);d.setDate(d.getDate()-n);$('fFrom').value=fmtDate(d);renderTable();}
function filtered(){
  const from=$('fFrom').value,to=$('fTo').value,fm=$('fMode').value,fs=$('fState').value,q=($('fQ').value||'').trim().toLowerCase();
  return allEntries().filter(({m,e})=>{
    const d=dayOf(e.at);
    if(from&&d&&d<from)return false;if(to&&d&&d>to)return false;
    if(fm&&m!==fm)return false;if(fs==='ok'&&!e.ok)return false;if(fs==='wait'&&e.ok)return false;
    if(q&&![e.client,e.vehicle,...e.items.map(i=>i.name)].some(t=>String(t||'').toLowerCase().includes(q)))return false;
    return true;
  });
}
function renderTable(){
  if(!$('tblBody')||IS_TV)return;
  const rows=filtered();let sIn=0,sOut=0;
  $('tblBody').innerHTML=rows.length?rows.map(({m,e,i})=>{
    const eg=entryEggs(m,e);if(m==='in')sIn+=eg;else sOut+=eg;
    return `<tr class="${e.ok?'':'st-wait'}"><td style="white-space:nowrap">${esc(e.at||'-')}</td><td><span class="wi-tag ${m}">${m==='in'?'📥 입고':'🚚 출고'}</span></td><td style="font-weight:900">${esc(e.client)}${e.vehicle?`<br><small>🚛 ${esc(e.vehicle)}</small>`:''}</td><td style="font-size:12px">${itemsText(m,e,true)}</td><td class="num">${pan(eg)}</td><td>${okBadge(e,m)}</td><td class="admin-only">${e.ok?`<button type="button" class="wi-btn undo" onclick="approve('${m}',${i},false)">↩</button>`:`<button type="button" class="wi-btn ok" style="padding:6px 12px;font-size:12px" onclick="approve('${m}',${i},true)">✅ 승인</button>`}</td></tr>`;
  }).join(''):`<tr><td colspan="7" class="d-empty">조건에 맞는 내역이 없습니다.</td></tr>`;
  $('tblFoot').innerHTML=`<tr><td colspan="4">${rows.length}건 · 📥 입고 ${pan(sIn)}판 · 🚚 출고 ${pan(sOut)}판</td><td class="num">${pan(sIn-sOut)}</td><td colspan="2"></td></tr>`;
}
function downloadExcel(){
  const rows=filtered();if(!rows.length){showToast('내려받을 내역이 없습니다');return;}
  const c=v=>{const s=String(v==null?'':v);return /[",\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s;};
  const lines=[['일시','구분','거래처·농가','차량','품목','산란일자','수량','검수수량','1개당 알 수','알 수','판','비고','검수','승인','승인일시','저장자'].join(',')];
  rows.forEach(({m,e})=>e.items.forEach((it,i)=>{const f=itemInfo(m,it.name),q=shipQty(m,e,i),eg=q*f.eggs,ck=e.chk&&e.chk.done;
    lines.push([e.at||'',m==='in'?'입고':'출고',e.client,e.vehicle||'',it.name,it.layDate||'',it.qty,m==='out'&&ck?q:'',f.eggs,eg,Math.round(eg/30*10)/10,it.note||'',m==='out'?(ck?(e.chk.diff?'수량차이':'검수완료'):'검수 전'):'',e.ok?'승인':'승인대기',e.okAt||'',e.by==='admin'?'관리자':(e.by==='staff'?'직원':'')].map(c).join(','));}));
  const blob=new Blob(['﻿'+lines.join('\r\n')],{type:'text/csv;charset=utf-8'});
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=`egg_inout_${($('fFrom').value||'').replace(/-/g,'')}-${($('fTo').value||'').replace(/-/g,'')}.csv`;
  document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},500);
  showToast('엑셀 파일(CSV)을 내려받았습니다');
}

/* --- 📺 전광판 --- */
function renderTV(){
  const {list}=calcStock(),ts=todayStats(),fifo=fifoCalc();
  $('tvKpis').innerHTML=kpiHtml('tv-kpi',list,ts);
  const max=Math.max(1,...list.map(x=>Math.max(Math.max(0,x.stock)+x.inWait,x.safe*1.5)));
  $('tvGauges').innerHTML=list.length?list.map(x=>`<div class="tv-g ${x.sig==='low'?'low':''}"><span class="g-name"><i class="g-dot" style="background:${x.color}"></i>${esc(x.name)}</span>${gaugeParts(x,max)}<span class="g-val">${x.sig==='low'?'🔴 ':''}${pan(x.stock)}<small>판</small></span></div>`).join(''):'<div class="tv-ok-empty">승인된 재고가 없습니다</div>';
  $('tvFifoRule').innerText=`${SET.fifoDays}일 이상`;
  $('tvFifo').innerHTML=fifo.length?fifo.slice(0,5).map(f=>`<div class="tv-item ${f.mid?'mid':'bad'}"><span class="t-age">${f.age}일</span><span class="t-main">${esc(f.group)} · ${f.lay?'산란':'입고'} ${esc(f.date.slice(5))}</span><span class="t-qty">${pan(f.eggs)}판</span></div>`).join(''):'<div class="tv-ok-empty">✨ 오래된 재고 없음</div>';
  const waits=allEntries().filter(x=>!x.e.ok);
  $('tvWaitCnt').innerText=waits.length?`${waits.length}건`:'';
  $('tvWait').innerHTML=waits.length?waits.slice(0,5).map(({m,e})=>`<div class="tv-item wait"><span class="t-main">${m==='in'?'📥':'🚚'} ${esc(e.client)}${m==='out'?(e.chk&&e.chk.done?(e.chk.diff?' ⚠️':' 🔍✔'):' · 검수 전'):''}</span><span class="t-qty">${pan(entryEggs(m,e))}판</span></div>`).join('')+(waits.length>5?`<div class="tv-item" style="color:#9aa0a6">외 ${waits.length-5}건</div>`:''):'<div class="tv-ok-empty">✅ 모두 승인 완료</div>';
  // 하단 자막
  const msg=[];
  list.filter(x=>x.sig==='low').forEach(x=>msg.push(`🔴 ${x.name} 재고 부족 ${pan(x.stock)}판 (안전재고 ${pan(x.safe)}판)`));
  fifo.filter(f=>!f.mid).slice(0,3).forEach(f=>msg.push(`🥚 우선 출고: ${f.group} ${f.date.slice(5)} ${f.lay?'산란':'입고'}분 ${pan(f.eggs)}판 (${f.age}일 경과)`));
  if(ts.wait)msg.push(`⏳ 승인 대기 ${ts.wait}건`);
  const recent=allEntries().slice(0,4).map(({m,e})=>`${m==='in'?'📥 입고':'🚚 출고'} ${e.client} ${pan(entryEggs(m,e))}판 (${String(e.at||'').slice(11)})`);
  msg.push(...recent);
  if(!msg.length)msg.push('🥚 오늘도 안전 운행 · 방역 수칙을 지켜 주세요');
  const txt=msg.join('　　·　　');
  if(txt!==tickerText){tickerText=txt;const el=$('tvTicker');el.textContent=txt;el.style.animationDuration=Math.max(18,txt.length*0.28)+'s';}
}
function renderLive(){
  if(!IS_TV)return;
  const el=$('tvLive');if(!el)return;
  if(!SERVER){el.className='tv-live';el.innerText='● 이 기기 저장';return;}
  const age=lastSync?(Date.now()-lastSync)/1000:999;
  const off=syncFail||age>40;
  el.className='tv-live'+(off?' off':'');el.innerText=off?'● 연결 확인 중':`● 실시간 ${pad2(lastSync.getHours())}:${pad2(lastSync.getMinutes())}:${pad2(lastSync.getSeconds())}`;
}
function renderClock(){
  const d=new Date(),days=['일','월','화','수','목','금','토'];
  const hm=`${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
  if(IS_TV){$('tvClock').innerText=`${d.getMonth()+1}/${d.getDate()}(${days[d.getDay()]}) ${hm}`;}
  else $('stkClock').innerText=`재고 현황 · ${d.getMonth()+1}월 ${d.getDate()}일 ${hm}`;
}
let wakeLock=null;
function keepAwake(){try{if(navigator.wakeLock)navigator.wakeLock.request('screen').then(l=>{wakeLock=l;}).catch(()=>{});}catch(e){}}
function tvFull(){try{const r=document.documentElement.requestFullscreen&&document.documentElement.requestFullscreen();if(r&&r.catch)r.catch(()=>{});}catch(e){}}

/* --- 테마 --- */
function applyTheme(){
  const dark=IS_TV||lsGet('egg_theme','light')==='dark';
  document.body.classList.toggle('dark',dark);document.documentElement.className='';
  const b=$('themeBtn');if(b)b.innerHTML=dark?HDR_ICON.sun:HDR_ICON.moon;
  const meta=document.querySelector('meta[name="theme-color"]');if(meta)meta.content=dark?'#16181d':'#ffffff';
}
function toggleTheme(){lsSet('egg_theme',document.body.classList.contains('dark')?'light':'dark');applyTheme();showToast(document.body.classList.contains('dark')?'🌙 어두운 화면':'☀️ 밝은 화면');}

/* --- 승인 (관리자) --- */
async function approve(m,i,ok,force){
  if(!needAdmin())return;
  const e=S[m].saved[i];if(!e)return;
  if(ok&&!force&&m==='out'&&!(e.chk&&e.chk.done)){showCustomConfirm(`'${e.client}' 출고는 아직 검수 전입니다.\n그래도 승인할까요?`,()=>approve(m,i,true,true));return;}
  try{
    if(SERVER){const j=await api('approve',{m,id:e.id,ok});srvApply(j);}
    else{e.ok=ok;if(ok)e.okAt=nowStr();else delete e.okAt;saveLocalLists();renderAll();}
    showToast(ok?`✅ '${e.client}' 승인했습니다`:`↩ '${e.client}' 승인을 취소했습니다`);
  }catch(x){showToast('❌ '+x.message);}
}
function approveAll(){
  if(!needAdmin())return;
  const n=S.out.saved.filter(e=>!e.ok).length+S.in.saved.filter(e=>!e.ok).length;
  if(!n){showToast('승인 대기 중인 내역이 없습니다');return;}
  showCustomConfirm(`승인 대기 ${n}건을 모두 승인할까요?`,async()=>{
    try{
      if(SERVER){const j=await api('approveall');srvApply(j);}
      else{['out','in'].forEach(m=>S[m].saved.forEach(e=>{if(!e.ok){e.ok=true;e.okAt=nowStr();}}));saveLocalLists();renderAll();}
      showToast(`✅ ${n}건 승인했습니다`);
    }catch(x){showToast('❌ '+x.message);}
  });
}
/* --- 안전재고 · 선입선출 기준 (관리자) --- */
function allGroups(){return [...new Set([...calcStock().list.map(x=>x.name),...['in','out'].flatMap(m=>MENU[m].map(x=>itemInfo(m,x.name).group)).filter(Boolean)])];}
function openSettings(){
  if(!needAdmin())return;
  const gs=allGroups();
  showHtmlDialog(`<div style="font-size:16px;font-weight:900;margin-bottom:10px">🚦 안전재고 · 선입선출</div><div style="text-align:left"><p style="font-size:12px;color:var(--d-sub);margin:0 0 8px;line-height:1.5">안전재고보다 적으면 🔴 빨간 막대가 깜빡이고, 1.5배보다 적으면 🟡 주의로 바뀌어요. 0이나 빈칸이면 신호등을 쓰지 않아요.</p><div style="display:grid;grid-template-columns:1fr 1fr;gap:6px">${gs.map((g,i)=>`<div><label class="field-label">${esc(g)} 안전재고 (판)</label><input type="number" inputmode="numeric" min="0" class="client-input set-safe" data-g="${esc(g)}" style="width:100%" value="${(SET.safety||{})[g]||''}"></div>`).join('')}</div><label class="field-label" style="margin-top:10px">🥚 우선 출고 알림: 산란(입고) 후 며칠부터?</label><input type="number" inputmode="numeric" min="1" max="60" id="setFifo" class="client-input" style="width:100%" value="${SET.fifoDays||3}"></div>`,
   [{t:'취소',bg:'#64748b'},{t:'저장',bg:'#6b4bb8',fn:saveSettings}]);
}
async function saveSettings(){
  const safety={};document.querySelectorAll('.set-safe').forEach(i=>{const v=parseInt(i.value,10);if(v>0)safety[i.dataset.g]=v;});
  const st={safety,fifoDays:Math.max(1,Math.min(60,parseInt($('setFifo').value,10)||3))};
  try{
    if(SERVER){const j=await api('setsettings',{settings:st});srvApply(j);}
    else{saveJSON('egg_settings',st);setSettings(st);renderAll();}
    showToast('🚦 설정을 저장했습니다');
  }catch(x){showToast('❌ '+x.message);}
}
/* --- 재고 맞추기 (관리자) --- */
function openAdjust(){
  if(!needAdmin())return;
  const groups=allGroups();
  if(!groups.length){showToast('재고 묶음이 없습니다. 품목 관리에서 먼저 정해 주세요');return;}
  showHtmlDialog(`<div style="font-size:16px;font-weight:900;margin-bottom:10px">⚖️ 재고 맞추기</div><div style="text-align:left"><p style="font-size:12px;color:var(--d-sub);margin:0 0 8px;line-height:1.5">실제로 세어 본 재고를 넣으면, 화면 재고와의 차이만큼 맞춤 기록이 남아요.</p><label class="field-label">재고 묶음</label><select id="adjGroup" class="client-input" style="width:100%;margin-bottom:8px" onchange="adjPreview()">${groups.map(g=>`<option value="${esc(g)}">${esc(g)}</option>`).join('')}</select><div id="adjNow" style="font-size:12.5px;font-weight:900;color:var(--pri);margin-bottom:8px"></div><div style="display:grid;grid-template-columns:1fr 1fr;gap:6px"><div><label class="field-label">실제 재고 (판)</label><input id="adjPan" type="number" inputmode="numeric" min="0" class="client-input" style="width:100%" oninput="adjPreview()"></div><div><label class="field-label">+ 낱알 (알)</label><input id="adjEgg" type="number" inputmode="numeric" min="0" class="client-input" style="width:100%" oninput="adjPreview()"></div></div><label class="field-label" style="margin-top:8px">메모</label><input id="adjNote" class="client-input" style="width:100%" placeholder="예: 월말 실사, 파손 20판"></div>`,
   [{t:'취소',bg:'#64748b'},{t:'맞추기',bg:'#6b4bb8',fn:doAdjust}]);
  adjPreview();
}
function adjCurrent(g){const x=calcStock().list.find(y=>y.name===g);return x?x.stock:0;}
function adjTarget(){const p=$('adjPan').value,e=$('adjEgg').value;if(p===''&&e==='')return null;return (parseInt(p,10)||0)*30+(parseInt(e,10)||0);}
function adjPreview(){const g=$('adjGroup').value,c=adjCurrent(g),t=adjTarget();$('adjNow').innerHTML=`화면 재고: ${pan(c)}판 (${c.toLocaleString()}알)`+(t===null?'':` → 실제 ${pan(t)}판 · 차이 <b>${t-c>0?'+':''}${(t-c).toLocaleString()}알</b>`);}
async function doAdjust(){
  const g=$('adjGroup').value,t=adjTarget(),note=$('adjNote').value.trim();
  if(t===null){showToast('실제 재고를 입력해 주세요');return;}
  const delta=t-adjCurrent(g);
  if(!delta){showToast('화면 재고와 같아서 맞출 필요가 없습니다');return;}
  try{
    if(SERVER){const j=await api('adjust',{group:g,delta,note});srvApply(j);}
    else{ADJ.push({id:'a'+Date.now().toString(36),group:g,delta,note,at:nowStr()});saveLocalLists();renderAll();}
    showToast(`⚖️ ${g} 재고를 맞췄습니다`);
  }catch(x){showToast('❌ '+x.message);}
}
function delAdjust(id){
  if(!needAdmin())return;
  showCustomConfirm('이 재고 맞추기 기록을 지울까요?',async()=>{
    try{
      if(SERVER){const j=await api('deladjust',{id});srvApply(j);}
      else{ADJ=ADJ.filter(a=>a.id!==id);saveLocalLists();renderAll();}
    }catch(x){showToast('❌ '+x.message);}
  });
}

/* --- 시작 --- */
function initDash(){
  if(IS_TV){document.body.classList.add('tv');keepAwake();document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')keepAwake();});}
  applyTheme();loadLocal();
  if(!IS_TV)setRange(6);
  renderAll();
  setInterval(()=>{renderClock();renderLive();},1000);
  // 서버: 7초마다 변경 확인 / 폰 저장: 다른 탭에서 저장하면 바로 반영
  setInterval(()=>{if(SERVER&&srvToken&&document.visibilityState==='visible')srvSync().catch(()=>{});},7000);
  window.addEventListener('storage',e=>{if(!SERVER&&e.key&&e.key.indexOf('egg_')===0){loadLocal();renderAll();}});
  if(!SERVER)setInterval(()=>{loadLocal();renderAll();},10000);
  // 날짜가 바뀌면(자정) 오늘 수치를 다시 계산
  let day=todayStr();setInterval(()=>{if(todayStr()!==day){day=todayStr();renderAll();}},60000);
}

initDash();initAuth();

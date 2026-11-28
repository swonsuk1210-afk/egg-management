/* ===== 🖨️ 인쇄 · PDF · 엑셀 (관리자, 모든 화면) ===== */
const RPT_TYPES={out:'🚚 출고 내역',check:'🔍 출고 검수 결과',in:'📥 입고 내역',stock:'📦 재고 현황',all:'📋 입출고 전체'};
function rInfo(m,name){const cfg=loadJSON('egg_menu',null),list=(cfg&&Array.isArray(cfg[m])&&cfg[m].length)?cfg[m]:[];const it=list.find(x=>x.name===name);return{eggs:it&&it.eggs!=null?+it.eggs:defEggs(m,name),group:it&&it.group!=null?it.group:defGroup(m,name)};}
function rData(){const st=loadJSON('egg_settings',null);return{out:loadJSON('egg_saved_out_orders',[]),in:loadJSON('egg_saved_in_orders',[]),adj:loadJSON('egg_adjust',[])||[],safety:(st&&st.safety)||{}};}
function rPan(e){const v=Math.round(e/30*10)/10;return v.toLocaleString(undefined,{maximumFractionDigits:1});}
function rDay(s){return String(s||'').slice(0,10);}
function rFilter(list,o){return list.filter(e=>{const d=rDay(e.at);if(o.from&&d&&d<o.from)return false;if(o.to&&d&&d>o.to)return false;if(o.okOnly&&!e.ok)return false;return true;}).sort((a,b)=>String(a.at||'').localeCompare(String(b.at||'')));}
function rState(e,m){const ok=e.ok?'승인':'승인대기';if(m!=='out')return ok;const c=e.chk;return (!c||!c.done?'검수 전':(c.diff?'수량차이':'검수완료'))+' / '+ok;}
function rStock(D){
  const G={},order=[],g=k=>{if(!G[k]){G[k]={name:k,inOk:0,outOk:0,adj:0,wait:0};order.push(k);}return G[k];};
  ['in','out'].forEach(m=>D[m].forEach(e=>e.items.forEach((it,i)=>{const f=rInfo(m,it.name);if(!f.group)return;const v=shipQty(m,e,i)*f.eggs,x=g(f.group);if(!e.ok){x.wait+=m==='in'?v:-v;return;}if(m==='in')x.inOk+=v;else x.outOk+=v;})));
  D.adj.forEach(a=>{g(a.group).adj+=(+a.delta||0);});
  Object.keys(D.safety).forEach(k=>g(k));
  return order.map(k=>{const x=G[k];x.stock=x.inOk-x.outOk+x.adj;x.safe=(+D.safety[k]||0)*30;return x;});
}
function rOpts(){return{type:$('rType').value,from:$('rFrom').value,to:$('rTo').value,okOnly:$('rOk').checked};}
function rRange(n){const d=new Date();$('rTo').value=fmtDate(d);if(n==='m')d.setDate(1);else d.setDate(d.getDate()-n);$('rFrom').value=fmtDate(d);}
function openReport(defType){
  if(!needAdmin())return;
  const t=todayStr();
  showHtmlDialog(`<div style="font-size:16px;font-weight:900;margin-bottom:10px">🖨️ 인쇄 · PDF · 엑셀</div><div style="text-align:left">
    <label class="field-label">무엇을</label><select id="rType" class="client-input" style="width:100%;margin-bottom:8px">${Object.keys(RPT_TYPES).map(k=>`<option value="${k}" ${k===defType?'selected':''}>${RPT_TYPES[k]}</option>`).join('')}</select>
    <label class="field-label">기간 (재고 현황은 지금 기준)</label><div style="display:flex;gap:4px;align-items:center;margin-bottom:6px"><input type="date" id="rFrom" class="client-input" style="flex:1;min-width:0;padding:8px" value="${t}">~<input type="date" id="rTo" class="client-input" style="flex:1;min-width:0;padding:8px" value="${t}"></div>
    <div style="display:flex;gap:4px;flex-wrap:wrap;margin-bottom:8px"><button type="button" class="select-tool-btn" onclick="rRange(0)">오늘</button><button type="button" class="select-tool-btn" onclick="rRange(6)">7일</button><button type="button" class="select-tool-btn" onclick="rRange('m')">이번 달</button><button type="button" class="select-tool-btn" onclick="rRange(29)">30일</button></div>
    <label style="display:flex;gap:6px;align-items:center;font-size:13px;font-weight:800;cursor:pointer"><input type="checkbox" id="rOk" style="width:18px;height:18px"> 승인된 것만</label>
    <p style="font-size:11.5px;color:#64748b;margin:8px 0 0;line-height:1.55">• <b>PDF 저장</b>: 인쇄 창에서 프린터(대상)를 <b>'PDF로 저장'</b>으로 고르세요<br>• <b>엑셀</b>: CSV 파일로 저장돼요 (엑셀에서 바로 열림)</p></div>`,
   [{t:'닫기',bg:'#64748b'},{t:'📊 엑셀',bg:'#1e8e3e',fn:()=>rExcel(rOpts())},{t:'🖨️ 인쇄·PDF',bg:'#0b57d0',fn:()=>rPrint(rOpts())}]);
}
/* --- 인쇄용 화면 만들기 --- */
function rSign(labels){return `<table class="pr-sign"><tr>${labels.map(l=>`<td>${l}</td>`).join('')}</tr><tr>${labels.map(()=>'<td></td>').join('')}</tr></table>`;}
function rSumTable(m,list){
  const sum={},order=[];
  list.forEach(e=>e.items.forEach((it,i)=>{if(!sum[it.name]){sum[it.name]={q:0,eg:0};order.push(it.name);}const q=shipQty(m,e,i);sum[it.name].q+=q;sum[it.name].eg+=q*rInfo(m,it.name).eggs;}));
  if(!order.length)return '';
  let tq=0,te=0;
  return `<table class="pr-table" style="width:auto;min-width:50%"><thead><tr><th>품목</th><th>수량 합계</th><th>판 환산</th></tr></thead><tbody>${order.map(k=>{tq+=sum[k].q;te+=sum[k].eg;return `<tr><td>${esc(k)}</td><td class="n">${sum[k].q.toLocaleString()}</td><td class="n">${sum[k].eg?rPan(sum[k].eg):'-'}</td></tr>`;}).join('')}<tr class="tot"><td>합계</td><td class="n">${tq.toLocaleString()}</td><td class="n">${rPan(te)}</td></tr></tbody></table>`;
}
function rOutHtml(D,o){
  const list=rFilter(D.out,o);
  if(!list.length)return '<p class="pr-note">해당 기간 출고 내역이 없습니다.</p>';
  let rows='';
  list.forEach((e,n)=>{const span=e.items.length;e.items.forEach((it,i)=>{const sq=shipQty('out',e,i),diff=sq!==it.qty,pal=[it.p34?'3×4 '+it.p34:'',it.p44?'4×4 '+it.p44:''].filter(Boolean).join(' / ');
    rows+=`<tr>${i===0?`<td rowspan="${span}">${n+1}</td><td rowspan="${span}" style="white-space:nowrap">${esc(e.at||'')}</td><td rowspan="${span}"><b>${esc(e.client)}</b>${e.vehicle?`<br>🚛 ${esc(e.vehicle)}`:''}</td>`:''}<td>${esc(it.name)}</td><td class="n">${it.qty.toLocaleString()}</td><td class="n ${diff?'diff':''}">${e.chk&&e.chk.done?sq.toLocaleString():'-'}</td><td>${pal}</td><td>${esc(it.note||'')}</td>${i===0?`<td rowspan="${span}" style="white-space:nowrap">${rState(e,'out')}</td>`:''}</tr>`;});});
  return `<table class="pr-table"><thead><tr><th>No</th><th>일시</th><th>거래처 · 차량</th><th>품목</th><th>주문</th><th>검수</th><th>파레트</th><th>비고</th><th>상태</th></tr></thead><tbody>${rows}</tbody></table>
    <div class="pr-h2">품목별 합계 (검수 수량 기준, ${list.length}건)</div>${rSumTable('out',list)}`;
}
function rInHtml(D,o){
  const list=rFilter(D.in,o);
  if(!list.length)return '<p class="pr-note">해당 기간 입고 내역이 없습니다.</p>';
  let rows='';
  list.forEach((e,n)=>{const span=e.items.length;e.items.forEach((it,i)=>{const eg=it.qty*rInfo('in',it.name).eggs;
    rows+=`<tr>${i===0?`<td rowspan="${span}">${n+1}</td><td rowspan="${span}" style="white-space:nowrap">${esc(e.at||'')}</td><td rowspan="${span}"><b>${esc(e.client)}</b></td>`:''}<td>${esc(it.name)}</td><td>${esc(it.layDate||'-')}</td><td class="n">${it.qty.toLocaleString()}</td><td class="n">${eg?rPan(eg):'-'}</td><td>${[it.p34?'3×4 '+it.p34:'',it.p44?'4×4 '+it.p44:''].filter(Boolean).join(' / ')}</td><td>${esc(it.note||'')}</td>${i===0?`<td rowspan="${span}" style="white-space:nowrap">${rState(e,'in')}</td>`:''}</tr>`;});});
  return `<table class="pr-table"><thead><tr><th>No</th><th>일시</th><th>농가</th><th>품목</th><th>산란일자</th><th>수량</th><th>판</th><th>파레트</th><th>비고</th><th>상태</th></tr></thead><tbody>${rows}</tbody></table>
    <div class="pr-h2">품목별 합계 (${list.length}건)</div>${rSumTable('in',list)}`;
}
function rStockHtml(D){
  const list=rStock(D);
  if(!list.length)return '<p class="pr-note">재고 자료가 없습니다.</p>';
  let tot=0;
  return `<p class="pr-note">기준: ${nowStr()} · 관리자가 승인한 입고 − 출고(검수 수량) + 재고 맞추기</p><table class="pr-table"><thead><tr><th>재고 묶음</th><th>재고 (판)</th><th>재고 (알)</th><th>입고</th><th>출고</th><th>맞추기</th><th>승인 대기</th><th>안전재고</th><th>상태</th></tr></thead><tbody>${list.map(x=>{tot+=x.stock;const st=!x.safe?'-':(x.stock<x.safe?'부족':(x.stock<x.safe*1.5?'주의':'충분'));return `<tr><td><b>${esc(x.name)}</b></td><td class="n">${rPan(x.stock)}</td><td class="n">${x.stock.toLocaleString()}</td><td class="n">+${rPan(x.inOk)}</td><td class="n">−${rPan(x.outOk)}</td><td class="n">${x.adj?(x.adj>0?'+':'−')+rPan(Math.abs(x.adj)):'-'}</td><td class="n">${x.wait?(x.wait>0?'+':'−')+rPan(Math.abs(x.wait)):'-'}</td><td class="n">${x.safe?rPan(x.safe):'-'}</td><td class="${st==='부족'?'diff':''}">${st}</td></tr>`;}).join('')}<tr class="tot"><td>합계</td><td class="n">${rPan(tot)}</td><td class="n">${tot.toLocaleString()}</td><td colspan="6"></td></tr></tbody></table>`;
}
const CHK_LABEL={lay:'산란일',sort:'파란·오염 선별',pack:'포장·난좌',load:'적재·소독'};
function rCheckHtml(D,o){
  const list=rFilter(D.out,o);
  if(!list.length)return '<p class="pr-note">해당 기간 출고 내역이 없습니다.</p>';
  const done=list.filter(e=>e.chk&&e.chk.done).length,diffN=list.filter(e=>e.chk&&e.chk.diff).length,broken=list.reduce((s,e)=>s+(e.chk?e.chk.broken||0:0),0);
  return `<p class="pr-note">출고 ${list.length}건 · 검수 완료 ${done}건 · 수량 차이 ${diffN}건 · 파란 합계 ${broken.toLocaleString()}알</p><table class="pr-table"><thead><tr><th>No</th><th>출고 일시</th><th>거래처 · 차량</th><th>검수 결과</th><th>파란</th><th>확인 항목</th><th>검수자 · 시각</th><th>메모</th></tr></thead><tbody>${list.map((e,n)=>{const c=e.chk;
    if(!c||!c.done)return `<tr><td>${n+1}</td><td>${esc(e.at||'')}</td><td><b>${esc(e.client)}</b>${e.vehicle?`<br>🚛 ${esc(e.vehicle)}`:''}</td><td class="diff">검수 전</td><td></td><td></td><td></td><td></td></tr>`;
    const diffs=e.items.map((it,i)=>{const q=shipQty('out',e,i);return q!==it.qty?`${esc(it.name)} ${it.qty}→${q} (${q-it.qty>0?'+':''}${q-it.qty})`:'';}).filter(Boolean);
    return `<tr><td>${n+1}</td><td style="white-space:nowrap">${esc(e.at||'')}</td><td><b>${esc(e.client)}</b>${e.vehicle?`<br>🚛 ${esc(e.vehicle)}`:''}</td><td class="${diffs.length?'diff':''}">${diffs.length?diffs.join('<br>'):'이상 없음'}</td><td class="n">${c.broken?c.broken.toLocaleString()+'알':'-'}</td><td style="font-size:8pt">${Object.keys(CHK_LABEL).map(k=>(c.checks&&c.checks[k]?'✔ ':'✘ ')+CHK_LABEL[k]).join('<br>')}</td><td style="white-space:nowrap">${esc(c.who||'')}<br>${esc(c.at||'')}</td><td>${esc(c.note||'')}</td></tr>`;}).join('')}</tbody></table>`;
}
function rPrint(o){
  const D=rData(),title=RPT_TYPES[o.type].replace(/^\S+\s/,'');
  let body='';
  if(o.type==='out')body=rOutHtml(D,o)+rSign(['담당','검수','관리자']);
  else if(o.type==='in')body=rInHtml(D,o)+rSign(['담당','관리자']);
  else if(o.type==='stock')body=rStockHtml(D)+rSign(['담당','관리자']);
  else if(o.type==='check')body=rCheckHtml(D,o)+rSign(['검수','관리자']);
  else body=`<div class="pr-h2">📥 입고</div>${rInHtml(D,o)}<div class="pr-h2">🚚 출고</div>${rOutHtml(D,o)}<div class="pr-h2">📦 재고 현황</div>${rStockHtml(D)}`+rSign(['담당','검수','관리자']);
  const period=o.type==='stock'?'현재 기준':`${o.from} ~ ${o.to}`;
  $('printArea').innerHTML=`<div class="pr-head"><div class="pr-title">🥚 ${esc(title)}</div><div class="pr-meta">기간: ${esc(period)}${o.okOnly&&o.type!=='stock'?' · 승인된 것만':''}<br>출력: ${nowStr()}</div></div>${body}`;
  setTimeout(()=>{try{window.print();}catch(e){showToast('이 기기에서는 인쇄를 지원하지 않습니다');}},120);
}
/* --- 엑셀(CSV) --- */
function rCsvCell(v){const s=String(v==null?'':v);return /[",\r\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s;}
function rExcel(o){
  const D=rData(),rows=[];
  const outRows=()=>{rows.push(['구분','일시','거래처','차량','품목','주문수량','검수수량','알 수','판','파레트3x4','파레트4x4','비고','검수','승인','검수자','파란(알)']);rFilter(D.out,o).forEach(e=>e.items.forEach((it,i)=>{const q=shipQty('out',e,i),eg=q*rInfo('out',it.name).eggs,c=e.chk;rows.push(['출고',e.at||'',e.client,e.vehicle||'',it.name,it.qty,c&&c.done?q:'',eg,Math.round(eg/30*10)/10,it.p34||'',it.p44||'',it.note||'',!c||!c.done?'검수 전':(c.diff?'수량차이':'검수완료'),e.ok?'승인':'승인대기',c?c.who||'':'',i===0&&c?c.broken||'':'']);}));};
  const inRows=()=>{rows.push(['구분','일시','농가','품목','산란일자','수량','알 수','판','파레트3x4','파레트4x4','비고','승인']);rFilter(D.in,o).forEach(e=>e.items.forEach(it=>{const eg=it.qty*rInfo('in',it.name).eggs;rows.push(['입고',e.at||'',e.client,it.name,it.layDate||'',it.qty,eg,Math.round(eg/30*10)/10,it.p34||'',it.p44||'',it.note||'',e.ok?'승인':'승인대기']);}));};
  const stockRows=()=>{rows.push(['재고 묶음','재고(판)','재고(알)','입고(알)','출고(알)','맞추기(알)','승인대기(알)','안전재고(판)']);rStock(D).forEach(x=>rows.push([x.name,Math.round(x.stock/30*10)/10,x.stock,x.inOk,x.outOk,x.adj,x.wait,x.safe/30||'']));};
  const checkRows=()=>{rows.push(['출고 일시','거래처','차량','검수','차이 내역','파란(알)','산란일','파란·오염 선별','포장·난좌','적재·소독','검수자','검수 시각','메모']);rFilter(D.out,o).forEach(e=>{const c=e.chk;if(!c||!c.done){rows.push([e.at||'',e.client,e.vehicle||'','검수 전']);return;}const d=e.items.map((it,i)=>{const q=shipQty('out',e,i);return q!==it.qty?`${it.name} ${it.qty}→${q}`:'';}).filter(Boolean).join(' / ');rows.push([e.at||'',e.client,e.vehicle||'',c.diff?'수량차이':'이상 없음',d,c.broken||0,...['lay','sort','pack','load'].map(k=>c.checks&&c.checks[k]?'O':'X'),c.who||'',c.at||'',c.note||'']);});};
  if(o.type==='out')outRows();else if(o.type==='in')inRows();else if(o.type==='stock')stockRows();else if(o.type==='check')checkRows();
  else{inRows();rows.push([]);outRows();rows.push([]);stockRows();}
  if(rows.length<=1&&o.type!=='stock'){showToast('해당 기간 내역이 없습니다');return;}
  const csv='﻿'+rows.map(r=>r.map(rCsvCell).join(',')).join('\r\n');
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));
  a.download=`egg_${o.type}_${o.type==='stock'?todayStr().replace(/-/g,''):o.from.replace(/-/g,'')+'-'+o.to.replace(/-/g,'')}.csv`;
  document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},800);
  showToast('📊 엑셀 파일(CSV)을 저장했습니다');
}
/* ===== 팝업(미리보기) 빠르게 닫기: ✕ · 폰 뒤로가기 · ESC · 바깥 누르기 ===== */
const MX_CLOSE={qtyModal:'closeQtyModal',vehicleModal:'closeVehicleModal',customItemModal:'closeCustomModal',zoomModal:'closeZoomModal',splitImageModal:'closeSplitImageModal',itemDetailModal:'closeItemDetailModal',backupModal:'closeBackupModal',menuEditModal:'closeMenuEditor',insModal:'closeInspect',rpModal:'closeRpt'};
const MX_TAPOUT=['zoomModal','splitImageModal','itemDetailModal','rpModal'];
let mxSkip=false,mxWasOpen=false;
function mxOpen(){return [...document.querySelectorAll('.modal')].filter(m=>m.id!=='loginModal'&&m.style.display==='flex');}
function mxTop(){const o=mxOpen();return o.length?o.map((m,i)=>({m,i,z:parseInt(getComputedStyle(m).zIndex,10)||0})).sort((a,b)=>b.z-a.z||b.i-a.i)[0].m:null;}
function mxClose(m){const f=MX_CLOSE[m.id];if(f&&typeof window[f]==='function')window[f]();else m.style.display='none';}
function mxWatch(recs){
  recs.forEach(r=>{if(r.target.style.display==='flex'){const c=r.target.querySelector('.modal-content');if(c&&!r.target.dataset.mxOpen)c.scrollTop=0;r.target.dataset.mxOpen='1';}else delete r.target.dataset.mxOpen;});
  const open=mxOpen().length>0;
  if(open&&!mxWasOpen){if(!(history.state&&history.state.mx))history.pushState({mx:1},'');}
  else if(!open&&mxWasOpen){if(history.state&&history.state.mx){mxSkip=true;history.back();}}
  mxWasOpen=open;
}
function mxInit(){
  document.querySelectorAll('.modal').forEach(m=>{
    if(m.id==='loginModal')return;
    const c=m.querySelector('.modal-content');if(!c||c.querySelector(':scope>.mx-close'))return;
    const b=document.createElement('button');b.type='button';b.className='mx-close';b.setAttribute('aria-label','닫기');b.textContent='✕';
    b.onclick=e=>{e.stopPropagation();mxClose(m);};c.insertBefore(b,c.firstChild);
    if(MX_TAPOUT.includes(m.id))m.addEventListener('click',e=>{if(e.target===m)mxClose(m);});
    new MutationObserver(mxWatch).observe(m,{attributes:true,attributeFilter:['style']});
  });
  document.addEventListener('keydown',e=>{if(e.key==='Escape'){const t=mxTop();if(t){e.preventDefault();mxClose(t);}}});
  // 폰 '뒤로가기'를 누르면 페이지를 떠나지 않고 팝업만 닫힘
  window.addEventListener('popstate',()=>{if(mxSkip){mxSkip=false;return;}const t=mxTop();if(t){mxClose(t);if(mxOpen().length)history.pushState({mx:1},'');}});
}
mxInit();
const HDR_ICON={};

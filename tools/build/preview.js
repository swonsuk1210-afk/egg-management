/* ===== 출고 현황 크게 보기 (재고 화면) · 엑셀 · PDF · 보내기 ===== */
let rpOpt={from:'',to:'',okOnly:false};
function openRpt(){
  const t=todayStr();if(!rpOpt.from){rpOpt.from=t;rpOpt.to=t;}
  $('rpFrom').value=rpOpt.from;$('rpTo').value=rpOpt.to;$('rpOk').checked=rpOpt.okOnly;
  rpRender();$('rpModal').style.display='flex';
}
function closeRpt(){$('rpModal').style.display='none';}
function rpRange(n){const d=new Date();if(n===1){d.setDate(d.getDate()-1);$('rpTo').value=fmtDate(d);$('rpFrom').value=fmtDate(d);}else{$('rpTo').value=fmtDate(d);if(n==='m')d.setDate(1);else d.setDate(d.getDate()-n);$('rpFrom').value=fmtDate(d);}rpRender();}
function rpPeriod(){return rpOpt.from===rpOpt.to?rpOpt.from:`${rpOpt.from} ~ ${rpOpt.to}`;}
function rpFile(ext){return `egg_out_report_${rpOpt.from.replace(/-/g,'')}${rpOpt.to!==rpOpt.from?'-'+rpOpt.to.replace(/-/g,''):''}.${ext}`;}
function rpData(){
  const list=S.out.saved.filter(e=>{const d=dayOf(e.at);if(rpOpt.from&&d&&d<rpOpt.from)return false;if(rpOpt.to&&d&&d>rpOpt.to)return false;if(rpOpt.okOnly&&!e.ok)return false;return true;}).sort((a,b)=>String(a.at||'').localeCompare(String(b.at||'')));
  const items={},clients={},tot={q:0,eg:0,p34:0,p44:0,n:list.length,ok:0};
  list.forEach(e=>{
    if(e.ok)tot.ok++;
    const c=clients[e.client]||(clients[e.client]={name:e.client,veh:new Set(),q:0,eg:0,p34:0,p44:0,n:0,ok:0,items:{}});
    c.n++;if(e.ok)c.ok++;if(e.vehicle)c.veh.add(e.vehicle);
    e.items.forEach((it,i)=>{
      const q=shipQty('out',e,i),f=itemInfo('out',it.name),eg=q*f.eggs,p34=it.p34||0,p44=it.p44||0;
      const x=items[it.name]||(items[it.name]={name:it.name,group:f.group,q:0,eg:0,p34:0,p44:0,cl:new Set()});
      x.q+=q;x.eg+=eg;x.p34+=p34;x.p44+=p44;x.cl.add(e.client);
      c.q+=q;c.eg+=eg;c.p34+=p34;c.p44+=p44;c.items[it.name]=(c.items[it.name]||0)+q;
      tot.q+=q;tot.eg+=eg;tot.p34+=p34;tot.p44+=p44;
    });
  });
  const order=MENU.out.map(x=>x.name);
  const il=Object.values(items).sort((a,b)=>{const x=order.indexOf(a.name),y=order.indexOf(b.name);return (x<0?999:x)-(y<0?999:y)||a.name.localeCompare(b.name);});
  const cl=Object.values(clients).sort((a,b)=>b.q-a.q);
  const groups={};il.forEach(x=>{if(!x.group)return;const g=groups[x.group]||(groups[x.group]={name:x.group,q:0,eg:0});g.q+=x.q;g.eg+=x.eg;});
  return{list,il,cl,tot,groups:Object.values(groups)};
}
function rpHtml(D){
  const t=D.tot,P=t.p34+t.p44,n=v=>v.toLocaleString();
  if(!D.list.length)return `<div class="rp-paper"><div class="rp-empty">${esc(rpPeriod())} 출고 내역이 없습니다.</div></div>`;
  const maxEg=Math.max(1,...D.il.map(x=>x.eg));
  let h=`<div class="rp-paper"><div class="rp-head"><div><div class="rp-title">출고 현황 보고서</div><div class="rp-sub">기간 ${esc(rpPeriod())}${rpOpt.okOnly?' · 승인된 것만':''} · 수량은 검수 수량 기준</div></div><div class="rp-meta">출력 ${nowStr()}<br>출고 ${t.n}건 · 승인 ${t.ok}건</div></div>`;
  h+=`<div class="rp-kpis"><div class="rp-kpi"><small>거래처</small><b>${D.cl.length}<em>곳</em></b><span>출고 ${t.n}건</span></div>`
    +`<div class="rp-kpi k2"><small>총 출고 수량</small><b>${n(t.q)}<em>개</em></b><span>판·박스 단위 합계</span></div>`
    +`<div class="rp-kpi k3"><small>판 환산</small><b>${pan(t.eg)}<em>판</em></b><span>${n(t.eg)}알</span></div>`
    +`<div class="rp-kpi k4"><small>파레트</small><b>${P}<em>개</em></b><span>3×4 ${t.p34} · 4×4 ${t.p44}</span></div></div>`;
  // 계란별
  h+=`<div class="rp-h"><span>계란별 출고 수량</span><small>품목 ${D.il.length}종</small></div><div class="rp-scroll"><table class="rp-t"><thead><tr><th>품목</th><th class="n">거래처</th><th class="n">수량</th><th class="n">알 수</th><th class="n">판</th><th style="width:22%">비중 (알 기준)</th></tr></thead><tbody>`;
  D.il.forEach(x=>{const pct=t.eg&&x.eg?(x.eg/t.eg*100):0;h+=`<tr><td><b>${esc(x.name)}</b></td><td class="n">${x.cl.size}곳</td><td class="n">${n(x.q)}</td><td class="n">${x.eg?n(x.eg):'-'}</td><td class="n">${x.eg?pan(x.eg):'-'}</td><td>${x.eg?pct.toFixed(1)+'%':'-'}${x.eg?`<span class="bar" style="width:${x.eg/maxEg*100}%"></span>`:''}</td></tr>`;});
  h+=`<tr class="tot"><td>합계</td><td class="n">${D.cl.length}곳</td><td class="n">${n(t.q)}</td><td class="n">${n(t.eg)}</td><td class="n">${pan(t.eg)}</td><td>100%</td></tr>`;
  if(D.groups.length)h+=D.groups.map(g=>`<tr class="grp"><td>└ ${esc(g.name)} 묶음</td><td></td><td class="n">${n(g.q)}</td><td class="n">${n(g.eg)}</td><td class="n">${pan(g.eg)}</td><td>${t.eg?(g.eg/t.eg*100).toFixed(1)+'%':''}</td></tr>`).join('');
  h+=`</tbody></table></div>`;
  // 파레트
  const pi=D.il.filter(x=>x.p34||x.p44);
  h+=`<div class="rp-h"><span>파레트 (종류별 나간 개수)</span><small>총 ${P}개</small></div><div class="rp-grid2"><table class="rp-t"><thead><tr><th>품목</th><th class="n">3×4</th><th class="n">4×4</th><th class="n">합계</th></tr></thead><tbody>${pi.length?pi.map(x=>`<tr><td>${esc(x.name)}</td><td class="n">${x.p34||'-'}</td><td class="n">${x.p44||'-'}</td><td class="n">${x.p34+x.p44}</td></tr>`).join(''):'<tr><td colspan="4" style="text-align:center;color:#98A2B3">파레트 출고 없음</td></tr>'}</tbody></table>`
    +`<table class="rp-t"><thead><tr><th>파레트 종류</th><th class="n">개수</th></tr></thead><tbody><tr><td>3×4 파레트</td><td class="n">${t.p34}</td></tr><tr><td>4×4 파레트</td><td class="n">${t.p44}</td></tr><tr class="tot"><td>합계</td><td class="n">${P}</td></tr></tbody></table></div>`;
  // 거래처별
  h+=`<div class="rp-h"><span>거래처별 전체 수량</span><small>${D.cl.length}곳 · 수량 많은 순</small></div><div class="rp-scroll"><table class="rp-t rp-cl"><colgroup><col style="width:5%"><col style="width:17%"><col style="width:12%"><col style="width:30%"><col style="width:10%"><col style="width:9%"><col style="width:6%"><col style="width:6%"><col style="width:5%"></colgroup><thead><tr><th class="c">No</th><th>거래처</th><th>차량</th><th>품목 내역</th><th class="n">총 수량</th><th class="n">판</th><th class="n">3×4</th><th class="n">4×4</th><th class="c">승인</th></tr></thead><tbody>`;
  D.cl.forEach((c,i)=>{h+=`<tr><td class="c">${i+1}</td><td><b>${esc(c.name)}</b>${c.n>1?`<div class="sm">${c.n}건 합침</div>`:''}</td><td>${[...c.veh].map(esc).join('<br>')||'-'}</td><td class="it">${Object.keys(c.items).map(k=>`<span class="it-chip">${esc(k)}<b>${n(c.items[k])}</b></span>`).join('')}</td><td class="n">${n(c.q)}</td><td class="n">${pan(c.eg)}</td><td class="n">${c.p34||'-'}</td><td class="n">${c.p44||'-'}</td><td class="c"><span class="st ${c.ok===c.n?'ok':'wait'}">${c.ok}/${c.n}</span></td></tr>`;});
  h+=`<tr class="tot"><td></td><td>합계</td><td></td><td class="it">품목 ${D.il.length}종</td><td class="n">${n(t.q)}</td><td class="n">${pan(t.eg)}</td><td class="n">${t.p34}</td><td class="n">${t.p44}</td><td class="c">${t.ok}/${t.n}</td></tr></tbody></table></div>`;
  // 거래처 × 품목
  h+=`<div class="rp-h"><span>거래처 × 품목 수량표</span><small>칸 = 출고 수량</small></div><div class="rp-scroll"><table class="rp-t rp-mx"><thead><tr><th>거래처</th>${D.il.map(x=>`<th class="n">${esc(x.name)}</th>`).join('')}<th class="n">합계</th></tr></thead><tbody>`;
  D.cl.forEach(c=>{h+=`<tr><td><b>${esc(c.name)}</b></td>${D.il.map(x=>c.items[x.name]?`<td class="n">${n(c.items[x.name])}</td>`:'<td class="n z">·</td>').join('')}<td class="n"><b>${n(c.q)}</b></td></tr>`;});
  h+=`<tr class="tot"><td>합계</td>${D.il.map(x=>`<td class="n">${n(x.q)}</td>`).join('')}<td class="n">${n(t.q)}</td></tr></tbody></table></div>`;
  h+=`<table class="rp-sign"><tr><td>담당</td><td>검수</td><td>관리자</td></tr><tr><td></td><td></td><td></td></tr></table></div>`;
  return h;
}
function rpRender(){
  rpOpt={from:$('rpFrom').value||todayStr(),to:$('rpTo').value||$('rpFrom').value||todayStr(),okOnly:$('rpOk').checked};
  if(rpOpt.to<rpOpt.from){const x=rpOpt.from;rpOpt.from=rpOpt.to;rpOpt.to=x;}
  $('rpBody').innerHTML=rpHtml(rpData());$('rpBody').scrollTop=0;
}
/* --- 엑셀(CSV) --- */
function rpCsvBlob(){
  const D=rpData(),t=D.tot,c=v=>{const s=String(v==null?'':v);return /[",\r\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s;},R=[];
  R.push(['출고 현황 보고서','기간',rpPeriod(),'출력',nowStr()]);R.push([]);
  R.push(['[요약]']);R.push(['거래처 수','출고 건수','총 수량','알 수','판','파레트 3x4','파레트 4x4','파레트 합계']);R.push([D.cl.length,t.n,t.q,t.eg,Math.round(t.eg/30*10)/10,t.p34,t.p44,t.p34+t.p44]);R.push([]);
  R.push(['[계란별 출고 수량]']);R.push(['품목','재고 묶음','거래처 수','수량','알 수','판','비중(%)','파레트 3x4','파레트 4x4']);
  D.il.forEach(x=>R.push([x.name,x.group,x.cl.size,x.q,x.eg,Math.round(x.eg/30*10)/10,t.eg?(x.eg/t.eg*100).toFixed(1):'',x.p34,x.p44]));
  R.push(['합계','',D.cl.length,t.q,t.eg,Math.round(t.eg/30*10)/10,100,t.p34,t.p44]);R.push([]);
  R.push(['[거래처별 전체 수량]']);R.push(['거래처','차량','출고 건수','승인','총 수량','알 수','판','파레트 3x4','파레트 4x4','품목 내역']);
  D.cl.forEach(x=>R.push([x.name,[...x.veh].join(' '),x.n,x.ok,x.q,x.eg,Math.round(x.eg/30*10)/10,x.p34,x.p44,Object.keys(x.items).map(k=>k+' '+x.items[k]).join(' / ')]));R.push([]);
  R.push(['[거래처 x 품목 수량표]']);R.push(['거래처',...D.il.map(x=>x.name),'합계']);
  D.cl.forEach(x=>R.push([x.name,...D.il.map(i=>x.items[i.name]||''),x.q]));R.push(['합계',...D.il.map(i=>i.q),t.q]);
  return new Blob(['﻿'+R.map(r=>r.map(c).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'});
}
function rpSave(blob,name){const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},1500);}
function rpExcel(){if(!needAdmin())return;if(!rpData().list.length){showToast('해당 기간 출고 내역이 없습니다');return;}rpSave(rpCsvBlob(),rpFile('csv'));showToast('엑셀 파일(CSV)을 저장했습니다');}
/* --- PDF (A4) --- */
function rpLoad(src,ok){return ok()?Promise.resolve():new Promise((res,rej)=>{const s=document.createElement('script');s.src=src;s.onload=()=>res();s.onerror=()=>rej(new Error('PDF 프로그램을 불러오지 못했습니다 (인터넷 확인)'));document.head.appendChild(s);});}
async function rpPdfBlob(){
  await rpLoad('https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js',()=>window.html2canvas);
  await rpLoad('https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js',()=>window.jspdf&&window.jspdf.jsPDF);
  const box=document.createElement('div');box.className='rp-pdf';box.style.cssText='position:fixed;left:-12000px;top:0;width:860px;background:#fff;padding:0';
  box.innerHTML=rpHtml(rpData());document.body.appendChild(box);
  try{if(document.fonts&&document.fonts.ready)await document.fonts.ready;}catch(e){}
  const paper=box.querySelector('.rp-paper');
  const M=10,W=210-M*2,H=297-M*2-6,GAP=10;                 // mm (아래 6mm는 쪽 번호 자리)
  const pxmm=W/paper.clientWidth,pagePx=H/pxmm;              // 1px = pxmm mm
  const hgt=el=>el.getBoundingClientRect().height;
  // 1) 구역 나누기: [제목 + 내용] 단위
  const blocks=[];let head=null;
  [...paper.children].forEach(el=>{if(el.classList.contains('rp-h')){head=el;return;}blocks.push({head,el});head=null;});
  // 2) 쪽 배치 (px 단위로 먼저 계산)
  const pages=[[]];let y=0;
  const newPage=()=>{pages.push([]);y=0;};
  const place=(els,h)=>{if(y>0&&y+h>pagePx)newPage();pages[pages.length-1].push(...els);y+=h+GAP;};
  for(const b of blocks){
    const hh=b.head?hgt(b.head)+6:0,bh=hgt(b.el),table=b.el.querySelector&&b.el.querySelector('table.rp-t');
    if(hh+bh<=pagePx-y||!table||hh+bh<=pagePx*0.98&&y===0){place(b.head?[b.head,b.el]:[b.el],hh+bh);continue;}
    if(hh+bh<=pagePx){newPage();place(b.head?[b.head,b.el]:[b.el],hh+bh);continue;}
    // 긴 표: 줄 단위로 나누고 머리줄 반복, 합계(끝의 tot·grp 줄)는 마지막 덩어리에
    const rows=[...table.tBodies[0].rows];let tail=0;while(tail<rows.length&&/\b(tot|grp)\b/.test(rows[rows.length-1-tail].className))tail++;
    const body=rows.slice(0,rows.length-tail),tailRows=rows.slice(rows.length-tail);
    const thH=table.tHead?hgt(table.tHead):0,tailH=tailRows.reduce((s,r)=>s+hgt(r),0);
    let k=0,part=0;
    while(k<body.length){
      let avail=pagePx-y-thH-hh;
      if(avail<thH*3){newPage();continue;}
      let used=0,end=k;
      while(end<body.length&&used+hgt(body[end])<=avail){used+=hgt(body[end]);end++;}
      if(end===k)end=k+1;
      const last=end>=body.length;
      if(last&&used+tailH>avail){ if(body.length-k>2){end=Math.max(k+1,end-2);} else {newPage();continue;} }
      const isLast=end>=body.length;
      // 덩어리 표 만들기
      const wrap=document.createElement('div');wrap.className=b.el.className;
      const t2=table.cloneNode(false);if(table.querySelector('colgroup'))t2.appendChild(table.querySelector('colgroup').cloneNode(true));
      if(table.tHead)t2.appendChild(table.tHead.cloneNode(true));
      const tb=document.createElement('tbody');body.slice(k,end).forEach(r=>tb.appendChild(r.cloneNode(true)));if(isLast)tailRows.forEach(r=>tb.appendChild(r.cloneNode(true)));
      t2.appendChild(tb);wrap.appendChild(t2);paper.appendChild(wrap);
      const els=[];
      if(part===0&&b.head)els.push(b.head);
      else if(b.head){const c=b.head.cloneNode(true);c.querySelector('span').textContent+=' (계속)';paper.appendChild(c);els.push(c);}
      els.push(wrap);
      const h=els.reduce((s,e)=>s+hgt(e),0)+(els.length>1?6:0);
      if(y>0&&y+h>pagePx)newPage();
      pages[pages.length-1].push(...els);y+=h+GAP;
      k=end;part++;
      if(k<body.length)newPage();
    }
  }
  // 3) 그리기
  const {jsPDF}=window.jspdf,pdf=new jsPDF({unit:'mm',format:'a4',orientation:'portrait'});
  const scale=2,total=pages.filter(p=>p.length).length;let pn=0;
  for(const pg of pages){
    if(!pg.length)continue;
    if(pn)pdf.addPage();
    let yy=M;
    for(let q=0;q<pg.length;q++){
      const el=pg[q],cv=await html2canvas(el,{scale,backgroundColor:'#ffffff',useCORS:true,windowWidth:900});
      const hmm=cv.height/scale*pxmm;
      const wmm=cv.width/scale*pxmm,x=el.classList.contains('rp-sign')?M+W-wmm:M;
      pdf.addImage(cv.toDataURL('image/jpeg',0.93),'JPEG',x,yy,wmm,hmm);
      yy+=hmm+(el.classList.contains('rp-h')?2:GAP*pxmm);
    }
    pn++;pdf.setFontSize(8);pdf.setTextColor(150);pdf.text(`${pn} / ${total}`,210-M,297-5,{align:'right'});
  }
  box.remove();
  return pdf.output('blob');
}
async function rpPdf(){
  if(!needAdmin())return;if(!rpData().list.length){showToast('해당 기간 출고 내역이 없습니다');return;}
  showToast('PDF 만드는 중…');
  try{rpSave(await rpPdfBlob(),rpFile('pdf'));showToast('PDF 파일을 저장했습니다');}
  catch(e){showToast(e.message+' · 인쇄 창에서 PDF로 저장해 주세요');rpPrint();}
}
/* --- 보내기 (카톡·문자·메일 등 폰 공유) --- */
function rpShareMenu(){
  if(!needAdmin())return;if(!rpData().list.length){showToast('해당 기간 출고 내역이 없습니다');return;}
  showHtmlDialog(`<div style="font-size:16px;font-weight:700;margin-bottom:6px">보내기</div><div style="font-size:12.5px;color:#475467;line-height:1.5">카카오톡·문자·메일 등으로 바로 보낼 수 있어요.<br>공유가 안 되는 기기는 파일로 저장되니 직접 첨부해 주세요.</div>`,
    [{t:'닫기',bg:'#64748b'},{t:'엑셀로 보내기',bg:'#067647',fn:()=>rpShare('xls')},{t:'PDF로 보내기',bg:'#B42318',fn:()=>rpShare('pdf')}]);
}
async function rpShare(kind){
  let file;
  try{
    if(kind==='pdf'){showToast('PDF 만드는 중…');file=new File([await rpPdfBlob()],rpFile('pdf'),{type:'application/pdf'});}
    else file=new File([rpCsvBlob()],rpFile('csv'),{type:'text/csv'});
  }catch(e){showToast(e.message);return;}
  if(navigator.canShare&&navigator.canShare({files:[file]})){
    try{await navigator.share({files:[file],title:'출고 현황 보고서',text:`출고 현황 보고서 (${rpPeriod()})`});return;}
    catch(e){if(e&&e.name==='AbortError')return;}
  }
  rpSave(file,file.name);showToast('파일을 저장했어요. 카카오톡·문자에서 첨부해 보내세요');
}
/* --- 인쇄 --- */
function rpPrint(){
  $('printArea').innerHTML=`<div class="rp-pdf">${rpHtml(rpData())}</div>`;
  setTimeout(()=>{try{window.print();}catch(e){}},120);
}

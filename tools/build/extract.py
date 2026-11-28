import sys, re
src, dst = sys.argv[1], sys.argv[2]
s = open(src, encoding='utf-8').read()

def rep(old, new, count=1):
    global s
    n = s.count(old)
    if n != count:
        raise SystemExit(f"expected {count} got {n}: {old[:80]!r}")
    s = s.replace(old, new)

def cut(start, end, new=''):
    """start부터 end 직전까지 잘라냄"""
    global s
    a = s.index(start); b = s.index(end, a)
    assert s.count(start) == 1
    s = s[:a] + new + s[b:]

# ---------- HTML ----------
rep('<title>계란 입출고 관리</title>', '<title>계란 출고 관리</title>')
rep('''    <button type="button" id="menuIn" class="nv-m" onclick="goSection('in')">📥 입고</button>
    <button type="button" id="menuPrice" class="nv-m" onclick="goSection('price')">📊 시세</button>
    <button type="button" id="menuVet" class="nv-m" onclick="goSection('vet')">🚨 방역</button>
    <a id="menuFarm" class="nv-m nv-farm" href="farm.html">🐔 농장</a>
''', '')
rep('<!-- 출고 → 입고가 이어서 나옵니다 (스크롤) -->', '<!-- 출고 화면 -->')
rep('<!-- 수량 모달 (출고/입고 공용) -->', '<!-- 수량 모달 -->')
# 산란일(입고 전용) 영역 제거
cut('    <div id="modalExistingBatchesBox"', '    <div class="btn-group" id="btnGroupAdd">')
# 시세·방역 팝업 제거
cut('<div id="priceEditModal"', '<div id="customItemModal"')
# 차트(시세 전용) 라이브러리 제거
rep('<script src="https://cdn.jsdelivr.net/npm/chart.js@4.4.1/dist/chart.umd.min.js"></script>\n', '')

# ---------- JS: 데이터 ----------
rep('''{name:"깐메추리1kg"}],
  in:[{name:"왕란"},{name:"특란"},{name:"대란"},{name:"중란"},{name:"초란"},{name:"등란"},{name:"기타원란"},{name:"왕란(포장)"},{name:"특란(포장)"},{name:"대란(포장)"}]
};''', '''{name:"깐메추리1kg"}]
};''')
rep("/* ===== 데이터 (m = 'out' 출고 / 'in' 입고) ===== */", "/* ===== 데이터 (출고) ===== */")
rep(",in:{unit:'농가',icon:'🏡',act:'입고',auto:'원란농가'}};", "};")
rep("const MODES=['out','in'];", "const MODES=['out'];")
rep("const S={out:{cur:[],saved:[]},in:{cur:[],saved:[]}};", "const S={out:{cur:[],saved:[]}};")
rep('let modalLayDateMode="single",editingBatchKey=null,modalP34=0,modalP44=0;', 'let modalP34=0,modalP44=0;')

# 시세 + 방역 전체 제거
cut('/* ===== 시세 ===== */', '/* ===== 검색 (저장된 거래처·농가·차량) ===== */')

# ---------- 검색 ----------
rep('/* ===== 검색 (저장된 거래처·농가·차량) ===== */', '/* ===== 검색 (저장된 거래처·차량) ===== */')
rep("info.innerHTML=`🔍 검색 결과 · 출고 <b>${f('out')}</b>건 · 입고 <b>${f('in')}</b>건`;", "info.innerHTML=`🔍 검색 결과 · 출고 <b>${f('out')}</b>건`;")
rep("const m=S.out.saved.some(matchSearch)?'out':(S.in.saved.some(matchSearch)?'in':null);", "const m=S.out.saved.some(matchSearch)?'out':null;")

# ---------- 구역 이동 · 스크롤 ----------
cut('/* ===== 구역 이동 · 스크롤 감지 ===== */', '/* ===== 헤더 현황 ===== */', r'''/* ===== 구역 이동 · 스크롤 감지 ===== */
let activeSec='out';
function applyMenuUI(){
  $('menuOut').className='nv-m'+(activeSec==='out'?' active-out':'');
}
function applyModeUI(){applyMenuUI();}
function setMode(m){
  if(mode===m)return;
  mode=m;applyModeUI();renderCurrentOrders();updateClientTitleDisplay();updateMiniBarDisplay();
}
function goSection(m){$('sec-'+m).scrollIntoView({behavior:'smooth',block:'start'});}
function setupScrollSpy(){
  const check=()=>{
    const top=$('toTop');if(top)top.style.display=window.scrollY>500?'block':'none';
    document.querySelectorAll('.reveal:not(.shown)').forEach(x=>{if(x.getBoundingClientRect().top<window.innerHeight)x.classList.add('shown');});
  };
  window.addEventListener('scroll',check,{passive:true});window.addEventListener('resize',check);
  const secs=document.querySelectorAll('.reveal');
  if('IntersectionObserver' in window){
    const io=new IntersectionObserver(es=>es.forEach(en=>{if(en.isIntersecting){en.target.classList.add('shown');io.unobserve(en.target);}}),{threshold:0.04,rootMargin:'0px 0px -6% 0px'});
    secs.forEach(x=>io.observe(x));
  }else secs.forEach(x=>x.classList.add('shown'));
  check();
}

/* ===== 초기화 ===== */
function initApp(){
  S.out.saved=loadJSON('egg_saved_out_orders',[]);
  vehicles=loadJSON('egg_vehicles',[]);if(!Array.isArray(vehicles))vehicles=[];
  autoClientCount=parseInt(lsGet('egg_auto_client_count','1'),10)||1;
  $('sections').innerHTML=MODES.map(buildSection).join('');
  const dO=loadJSON('egg_out_draft',null);
  if(dO){S.out.cur=Array.isArray(dO.items)?dO.items:[];if(dO.clientName)$('name_out').value=dO.clientName;currentVehicle=dO.vehicle||'';}
  if(S.out.cur.length)setTimeout(()=>showToast('작성 중이던 내역을 복구했습니다'),500);
  document.body.addEventListener('click',closePopupOnOutsideClick);
  applyModeUI();applyOrderViewMode(orderViewMode,false);refreshUI();setupScrollSpy();
}
function saveDraft(){
  saveJSON('egg_out_draft',{items:S.out.cur,clientName:$('name_out')?$('name_out').value:'',vehicle:currentVehicle});
}
function onNameInput(m){setMode(m);updateClientTitleDisplay();}

''')

# ---------- 헤더 현황 ----------
rep("const oi=S.out.saved.flatMap(e=>e.items),ii=S.in.saved.flatMap(e=>e.items);", "const oi=S.out.saved.flatMap(e=>e.items);")
rep("const oq=oi.reduce((s,i)=>s+i.qty,0),iq=ii.reduce((s,i)=>s+i.qty,0),pt=palletTotals(oi);", "const oq=oi.reduce((s,i)=>s+i.qty,0),pt=palletTotals(oi);")
rep("    +tile('t-in','📥 입고',`${S.in.saved.length}곳 · ${iq.toLocaleString()}`)\n", "")
rep("    +(vet.status.level?tile('','🚨 AI 경보',vet.status.level):'')\n", "")

# ---------- 수량 모달 (산란일 기능 제거) ----------
cut('function usesLayDate(name,m)', 'function loadSimpleModal(){', r'''function openMenu(m,i){setMode(m);openQtyModal(MENU[m][i].name);}
function openQtyModal(menuName){
  qtyMode=mode;
  selectedMenu=MENU[qtyMode].find(x=>x.name===menuName)||{name:menuName};
  $('modalMenuTitle').innerText='🥚 '+selectedMenu.name;
  loadSimpleModal();
  buildModalQtyButtons();
  $('qtyModal').style.display='flex';
}
''')
cut('function prepareNewBatchEntry(){', 'function buildModalQtyButtons(){')
rep('''  let a='',s='',units;
  if(qtyMode==='in')units=[1,10,100,360,480];
  else{
    const std=["왕란","특란","대란"].some(k=>selectedMenu.name.includes(k))&&["30구","60구","90구"].some(k=>selectedMenu.name.includes(k));
    units=std?[1,10,100,240]:[1,10,100];
    if(selectedMenu.name.includes("90구"))units=[1,10,100,252];
  }
''', '''  let a='',s='',units;
  const std=["왕란","특란","대란"].some(k=>selectedMenu.name.includes(k))&&["30구","60구","90구"].some(k=>selectedMenu.name.includes(k));
  units=std?[1,10,100,240]:[1,10,100];
  if(selectedMenu.name.includes("90구"))units=[1,10,100,252];
''')
rep('''  let orders=cur(m);
  if(usesLayDate(name,m)){
    const layDate=getModalSelectedLayDate(),newKey=layDate||'';
    if(editingBatchKey!==null){
      const idx=orders.findIndex(o=>o.name===name&&(o.layDate||'')===editingBatchKey);
      if(idx!==-1)orders.splice(idx,1);
    }else if(qty<=0){closeQtyModal();return;}
    if(qty>0){
      const dup=orders.find(o=>o.name===name&&(o.layDate||'')===newKey);
      if(dup){dup.qty+=qty;if(note)dup.note=dup.note?dup.note+' / '+note:note;showToast('같은 산란일이 있어 수량을 합산했습니다 → '+dup.qty.toLocaleString());}
      else orders.push({name,qty,layDate,note});
      latestAddedKey=`${name}_${newKey}`;
    }
  }else{
    orders=orders.filter(o=>!(o.name===name&&!o.layDate));
    const pal=isPalletItem(name,m),p34=pal?modalP34:0,p44=pal?modalP44:0;
    if(qty>0||p34>0||p44>0){const it={name,qty,layDate:null,note};if(p34)it.p34=p34;if(p44)it.p44=p44;orders.push(it);latestAddedKey=`${name}_`;}
  }
''', '''  let orders=cur(m);
  orders=orders.filter(o=>!(o.name===name&&!o.layDate));
  const pal=isPalletItem(name,m),p34=pal?modalP34:0,p44=pal?modalP44:0;
  if(qty>0||p34>0||p44>0){const it={name,qty,layDate:null,note};if(p34)it.p34=p34;if(p44)it.p44=p44;orders.push(it);latestAddedKey=`${name}_`;}
''')
rep('''  if(usesLayDate(name,m)){if(editingBatchKey===null)return;orders=orders.filter(o=>!(o.name===name&&(o.layDate||'')===editingBatchKey));}
  else orders=orders.filter(o=>!(o.name===name&&!o.layDate));''', '''  orders=orders.filter(o=>!(o.name===name&&!o.layDate));''')
rep("function closeQtyModal(){$('qtyModal').style.display='none';editingBatchKey=null;}", "function closeQtyModal(){$('qtyModal').style.display='none';}")
rep("if(mode==='in')openQtyModal(t.name,t.layDate||'');else openQtyModal(t.name);", "openQtyModal(t.name);")

# ---------- 저장 ----------
rep("function saveToStorage(){saveJSON('egg_saved_out_orders',S.out.saved);saveJSON('egg_saved_in_orders',S.in.saved);", "function saveToStorage(){saveJSON('egg_saved_out_orders',S.out.saved);")

# ---------- 백업/복원 ----------
rep("const txt=JSON.stringify({app:'egg-erp',version:4,date:nowStr(),outOrders:S.out.saved,inOrders:S.in.saved,vehicles,priceData,priceHistory,vet,autoClientCount});",
    "const txt=JSON.stringify({app:'egg-erp',version:4,date:nowStr(),outOrders:S.out.saved,vehicles,autoClientCount});")
rep("if(!data||typeof data!=='object'||(!Array.isArray(data.outOrders)&&!Array.isArray(data.inOrders))){", "if(!data||typeof data!=='object'||!Array.isArray(data.outOrders)){")
rep('''    if(Array.isArray(data.inOrders))S.in.saved=data.inOrders;
''', '')
rep('''    if(data.priceData&&data.priceData.grades){saveJSON('egg_price_data',data.priceData);}
    if(Array.isArray(data.priceHistory)){saveJSON('egg_price_history',data.priceHistory);}
    if(data.vet&&typeof data.vet==='object'){saveJSON('egg_vet_data',data.vet);initVet();}
    if(data.priceData||data.priceHistory){priceData=loadPrice();priceHistory=loadJSON('egg_price_history',[]);changePriceGrade(priceGrade);}
''', '')

open(dst, 'w', encoding='utf-8').write(s)
print("ok", len(s))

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
    global s
    assert s.count(start) == 1, start
    a = s.index(start); b = s.index(end, a)
    s = s[:a] + new + s[b:]

# ---------- HTML ----------
rep('<title>계란 입출고 관리</title>', '<title>계란 입고 관리</title>')
rep('''    <button type="button" id="menuOut" class="nv-m active-out" onclick="goSection('out')">🚚 출고</button>
    <button type="button" id="menuIn" class="nv-m" onclick="goSection('in')">📥 입고</button>
    <button type="button" id="menuPrice" class="nv-m" onclick="goSection('price')">📊 시세</button>
    <button type="button" id="menuVet" class="nv-m" onclick="goSection('vet')">🚨 방역</button>
    <a id="menuFarm" class="nv-m nv-farm" href="farm.html">🐔 농장</a>
''', '''    <a class="nv-m" href="egg-out.html">🚚 출고</a>
    <button type="button" id="menuIn" class="nv-m active-in" onclick="goSection('in')">📥 입고</button>
''')
rep('<!-- 출고 → 입고가 이어서 나옵니다 (스크롤) -->', '<!-- 입고 화면 -->')
rep('<!-- 수량 모달 (출고/입고 공용) -->', '<!-- 수량 모달 -->')
# 차량(출고 전용) + 시세·방역 팝업 제거
cut('<div id="vehicleModal"', '<div id="customItemModal"')
rep('<script src="https://cdn.jsdelivr.net/npm/chart.js@4.4.1/dist/chart.umd.min.js"></script>\n', '')

# ---------- JS: 데이터 ----------
s, n = re.subn(r'  out:\[\{name:"왕란30구"\}.*?\{name:"깐메추리1kg"\}\],\n', '', s, count=1, flags=re.S)
assert n == 1
rep("/* ===== 데이터 (m = 'out' 출고 / 'in' 입고) ===== */", "/* ===== 데이터 (입고) ===== */")
rep("const LB={out:{unit:'거래처',icon:'🏢',act:'출고',auto:'거래처'},in:", "const LB={in:")
rep("const MODES=['out','in'];", "const MODES=['in'];")
rep("const S={out:{cur:[],saved:[]},in:{cur:[],saved:[]}};", "const S={in:{cur:[],saved:[]}};")
rep("let mode='out';", "let mode='in';")
rep("let selectedMenu=null,qtyMode='out',customMode='out',", "let selectedMenu=null,qtyMode='in',customMode='in',")
rep("let vehicles=[],currentVehicle='',vehInput='';", "let currentVehicle='';")

# 시세 + 방역 제거
cut('/* ===== 시세 ===== */', '/* ===== 검색 (저장된 거래처·농가·차량) ===== */')

# ---------- 검색 ----------
rep('/* ===== 검색 (저장된 거래처·농가·차량) ===== */', '/* ===== 검색 (저장된 농가) ===== */')
rep("info.innerHTML=`🔍 검색 결과 · 출고 <b>${f('out')}</b>건 · 입고 <b>${f('in')}</b>건`;", "info.innerHTML=`🔍 검색 결과 · 입고 <b>${f('in')}</b>건`;")
rep("const m=S.out.saved.some(matchSearch)?'out':(S.in.saved.some(matchSearch)?'in':null);", "const m=S.in.saved.some(matchSearch)?'in':null;")

# ---------- 구역 이동 · 초기화 ----------
cut('/* ===== 구역 이동 · 스크롤 감지 ===== */', '/* ===== 헤더 현황 ===== */', r'''/* ===== 구역 이동 · 스크롤 감지 ===== */
let activeSec='in';
function applyMenuUI(){
  $('menuIn').className='nv-m'+(activeSec==='in'?' active-in':'');
}
function applyModeUI(){document.body.classList.toggle('mode-in',mode==='in');applyMenuUI();}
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
  S.in.saved=loadJSON('egg_saved_in_orders',[]);
  autoClientCount=parseInt(lsGet('egg_auto_client_count','1'),10)||1;
  $('sections').innerHTML=MODES.map(buildSection).join('');
  const dI=loadJSON('egg_in_draft',null);
  if(dI){S.in.cur=Array.isArray(dI.items)?dI.items:[];if(dI.farmName)$('name_in').value=dI.farmName;}
  if(S.in.cur.length)setTimeout(()=>showToast('작성 중이던 내역을 복구했습니다'),500);
  $('palletLayDate').value=todayStr();
  document.body.addEventListener('click',closePopupOnOutsideClick);
  applyModeUI();applyOrderViewMode(orderViewMode,false);refreshUI();setupScrollSpy();
}
function saveDraft(){
  saveJSON('egg_in_draft',{items:S.in.cur,farmName:$('name_in')?$('name_in').value:''});
}
function onNameInput(m){setMode(m);updateClientTitleDisplay();}

''')

# ---------- 헤더 현황 ----------
cut('  const oi=S.out.saved.flatMap(e=>e.items)', '/* ===== 차량 선택 (출고) ===== */', r'''  const ii=S.in.saved.flatMap(e=>e.items);
  const iq=ii.reduce((s,i)=>s+i.qty,0);
  const tile=(cls,label,val)=>`<div class="today-tile ${cls}"><small>${label}</small><b>${val}</b></div>`;
  el.innerHTML=`<div class="today-date">📅 ${d.getMonth()+1}월 ${d.getDate()}일 (${days[d.getDay()]}) · 오늘 현황</div><div class="today-grid">`
    +tile('t-in','📥 입고',`${S.in.saved.length}곳 · ${iq.toLocaleString()}`)
    +`</div>`;
}

''')
# 차량 기능 제거 (출고 전용)
cut('/* ===== 차량 선택 (출고) ===== */', '/* ===== 파레트 (출고) ===== */')
rep("  updateHeaderStats();renderVehicles();\n", "  updateHeaderStats();\n")

# ---------- 저장 ----------
rep("function saveToStorage(){saveJSON('egg_saved_out_orders',S.out.saved);saveJSON('egg_saved_in_orders',S.in.saved);", "function saveToStorage(){saveJSON('egg_saved_in_orders',S.in.saved);")

# ---------- 백업/복원 (출고 내역도 함께 담음) ----------
rep("const txt=JSON.stringify({app:'egg-erp',version:4,date:nowStr(),outOrders:S.out.saved,inOrders:S.in.saved,vehicles,priceData,priceHistory,vet,autoClientCount});",
    "const txt=JSON.stringify({app:'egg-erp',version:4,date:nowStr(),outOrders:loadJSON('egg_saved_out_orders',[]),inOrders:S.in.saved,vehicles:loadJSON('egg_vehicles',[]),autoClientCount});")
rep('''    if(Array.isArray(data.outOrders))S.out.saved=data.outOrders;
''', '''    if(Array.isArray(data.outOrders))saveJSON('egg_saved_out_orders',data.outOrders);
''')
rep("    if(Array.isArray(data.vehicles)){vehicles=data.vehicles;saveVehicles();}\n", "    if(Array.isArray(data.vehicles))saveJSON('egg_vehicles',data.vehicles);\n")
rep('''    if(data.priceData&&data.priceData.grades){saveJSON('egg_price_data',data.priceData);}
    if(Array.isArray(data.priceHistory)){saveJSON('egg_price_history',data.priceHistory);}
    if(data.vet&&typeof data.vet==='object'){saveJSON('egg_vet_data',data.vet);initVet();}
    if(data.priceData||data.priceHistory){priceData=loadPrice();priceHistory=loadJSON('egg_price_history',[]);changePriceGrade(priceGrade);}
''', '')

open(dst, 'w', encoding='utf-8').write(s)
print("ok", len(s))

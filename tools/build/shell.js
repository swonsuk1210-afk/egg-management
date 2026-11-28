/* ===== 📱 하단 탭바 (폰): 출고 · 검수 · 입고 · 재고 · 더보기(차량·입고농장·산란예측) ===== */
(function(){
  const S=d=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const IC={
    out:S('<path d="M2.5 7.5h11v8.5h-11z"/><path d="M13.5 10h4l3.5 4v2h-7.5z"/><circle cx="6.5" cy="17.5" r="1.8"/><circle cx="17" cy="17.5" r="1.8"/>'),
    check:S('<rect x="4" y="4" width="16" height="16" rx="3"/><path d="m8.5 12 2.5 2.5 4.5-5"/>'),
    in:S('<path d="M12 4v10M8 10l4 4 4-4"/><path d="M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"/>'),
    stock:S('<path d="M3 20h18M6 20v-7M11 20V5M16 20v-10"/>'),
    more:S('<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>'),
    car:S('<path d="M2.5 9.5h11.5v6.5H2.5z"/><path d="M14 7h4.2l3.3 4.6V16H14z"/><circle cx="6.5" cy="17.6" r="1.9"/><circle cx="17.5" cy="17.6" r="1.9"/>'),
    partner:S('<path d="M3 21V10l9-6 9 6v11"/><path d="M9 21v-6h6v6"/>'),
    farm:S('<path d="M12 21c4 0 6.5-3.3 6.5-7.3C18.5 9 15.5 3 12 3S5.5 9 5.5 13.7C5.5 17.7 8 21 12 21z"/><path d="M9.5 14.5c.6 1.4 1.5 2.1 2.5 2.1"/>')};
  const TABS=[['out','egg-out.html','출고'],['check','egg-check.html','검수'],['in','egg-in.html','입고'],['stock','egg-stock.html','재고']];
  const MORE=[['car','car.html','차량','주행·오일·검사'],['partner','partner.html','입고농장','길안내·연락처'],['farm','farm.html','산란 예측','계사·등급·12주']];
  const file=location.pathname.split('/').pop()||'';
  const cur=(TABS.find(t=>t[1]===file)||[])[0]||((MORE.find(t=>t[1]===file)||[])[0]?'more':(file===''||file==='index.html'?'stock':''));
  const curMore=(MORE.find(t=>t[1]===file)||[])[0]||'';
  const J=(k,d)=>{try{const v=localStorage.getItem(k);return v?JSON.parse(v):d;}catch(e){return d;}};
  const pad=n=>String(n).padStart(2,'0'),today=()=>{const d=new Date();return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());};
  function init(){
    if(/[?&]mode=tv\b/.test(location.search))return;
    // PC 위쪽 메뉴: 차량·입고농장·산란 예측 추가 (입출고 화면)
    const menu=document.querySelector('.nv-menu');
    if(menu&&!menu.querySelector('a[href="car.html"],a[href="partner.html"],a[href="farm.html"],[data-more]'))menu.insertAdjacentHTML('beforeend',MORE.map(m=>`<a class="nv-m" data-more="1" href="${m[1]}">${m[2]}</a>`).join(''));
    const nav=document.createElement('nav');nav.className='tabbar';nav.setAttribute('aria-label','메뉴');
    nav.innerHTML=TABS.map(([k,h,l])=>`<a href="${h}" class="tab-${k}${k===cur?' on':''}"${k===cur?' aria-current="page"':''}><span class="ic">${IC[k]}</span><span>${l}</span><b class="bd" id="tabBd_${k}" hidden></b></a>`).join('')
      +`<button type="button" class="tab-more${cur==='more'?' on':''}" aria-haspopup="true" aria-expanded="false"><span class="ic">${IC.more}</span><span>더보기</span></button>`;
    document.body.appendChild(nav);document.body.classList.add('has-tab');
    // 화면이 body 표시 설정을 통째로 바꿔도 탭바 설정은 유지
    new MutationObserver(()=>{if(!document.body.classList.contains('has-tab'))document.body.classList.add('has-tab');}).observe(document.body,{attributes:true,attributeFilter:['class']});
    const back=document.createElement('div');back.className='more-back';
    const sheet=document.createElement('div');sheet.className='more-sheet';sheet.setAttribute('role','menu');
    sheet.innerHTML=`<h4>더보기</h4><div class="more-grid">${MORE.map(([k,h,l,d])=>`<a href="${h}" class="${k===curMore?'on':''}" role="menuitem">${IC[k]}<span>${l}</span><small>${d}</small></a>`).join('')}</div>`;
    document.body.appendChild(back);document.body.appendChild(sheet);
    const mb=nav.querySelector('.tab-more');
    const close=()=>{sheet.classList.remove('open');back.classList.remove('open');mb.setAttribute('aria-expanded','false');};
    mb.onclick=()=>{const o=!sheet.classList.contains('open');sheet.classList.toggle('open',o);back.classList.toggle('open',o);mb.setAttribute('aria-expanded',String(o));};
    back.onclick=close;document.addEventListener('keydown',e=>{if(e.key==='Escape')close();});
    const on=nav.querySelector('a.on');if(on)on.addEventListener('click',e=>{e.preventDefault();window.scrollTo({top:0,behavior:'smooth'});});
    badges();setInterval(badges,3000);window.addEventListener('storage',badges);
    swipe();
  }
  function badges(){
    const out=J('egg_saved_out_orders',[])||[],inn=J('egg_saved_in_orders',[])||[],t=today();
    const set=(k,n)=>{const b=document.getElementById('tabBd_'+k);if(!b)return;b.hidden=!n;b.textContent=n>99?'99+':n;};
    set('check',out.filter(e=>String(e.at||'').slice(0,10)===t&&!(e.chk&&e.chk.done)).length);
    set('stock',out.filter(e=>!e.ok).length+inn.filter(e=>!e.ok).length);
  }
  // 화면 빈 곳을 옆으로 길게 밀면 옆 메뉴로 (출고·검수·입고·재고 사이에서만)
  function swipe(){
    const i=TABS.findIndex(t=>t[0]===cur);if(i<0)return;
    let sx=0,sy=0,st=0,ok=false;
    const busy=()=>!!document.querySelector('.modal[style*="flex"],.more-sheet.open');
    document.addEventListener('touchstart',e=>{
      if(e.touches.length!==1||innerWidth>=768){ok=false;return;}
      ok=!e.target.closest('input,textarea,select,button,a,label,.modal,.tbl-wrap,.rp-body,.nv-menu,.vehicle-chips,.order-box,.tabbar,.filter-chips')&&!busy();
      sx=e.touches[0].clientX;sy=e.touches[0].clientY;st=Date.now();
    },{passive:true});
    document.addEventListener('touchend',e=>{
      if(!ok)return;ok=false;
      const t=e.changedTouches[0],dx=t.clientX-sx,dy=t.clientY-sy;
      if(Date.now()-st>700||Math.abs(dx)<110||Math.abs(dy)>Math.abs(dx)*0.4)return;
      const j=i+(dx<0?1:-1);if(j<0||j>=TABS.length)return;
      document.body.classList.add(dx<0?'tab-leave-l':'tab-leave-r');
      setTimeout(()=>{location.href=TABS[j][1];},130);
    },{passive:true});
    window.addEventListener('pageshow',()=>document.body.classList.remove('tab-leave-l','tab-leave-r'));
  }
  /* ===== 직원 권한 (관리자가 정한 보기·기능) ===== */
  const KEYOF={'egg-out.html':'out','egg-check.html':'check','egg-in.html':'in','egg-stock.html':'stock','car.html':'car','partner.html':'partner','farm.html':'farm','index.html':'stock','':'stock'};
  const VIEW_L={out:'출고',check:'검수',in:'입고',stock:'재고',car:'차량',partner:'입고농장',farm:'산란 예측'};
  const ACT_L={save:'출고·입고 등록',edit:'저장 내역 수정',inspect:'출고 검수',approve:'승인 (재고 반영)',delete:'삭제',print:'인쇄·PDF·엑셀',carlog:'차량 주행·사진 기록',caredit:'차량 정보 수정',partnernews:'농장 소식 올리기',partneredit:'농장 정보 수정',farmedit:'산란 예측 수정'};
  const HREF={out:'egg-out.html',check:'egg-check.html',in:'egg-in.html',stock:'egg-stock.html',car:'car.html',partner:'partner.html',farm:'farm.html'};
  const ss=k=>{try{return localStorage.getItem(k)}catch(e){return null}};
  const sset=(k,v)=>{try{if(v==null)localStorage.removeItem(k);else localStorage.setItem(k,v);}catch(e){}};
  // 예전(탭에만 기억) 로그인 정보 옮기기
  try{const SSt=window['session'+'Storage'];if(!localStorage.getItem('egg_token')&&SSt.getItem('egg_token'))['egg_token','egg_role','egg_perms','egg_name'].forEach(k=>{const v=SSt.getItem(k);if(v)localStorage.setItem(k,v);SSt.removeItem(k);});}catch(e){}
  const who=()=>({role:ss('egg_role'),name:ss('egg_name')||'',perms:(()=>{try{return JSON.parse(ss('egg_perms')||'null')}catch(e){return null}})()});
  window.eggWho=()=>{const w=who();return w.role==='admin'?'관리자':(w.name||'직원');};
  window.eggCan=k=>{const w=who();if(w.role==='admin')return true;if(w.role==='guest')return false;if(!w.role||!w.perms)return true;return !!(w.perms.act&&w.perms.act[k]);};
  window.eggCanView=k=>{const w=who();if(!w.role||w.role==='admin'||!w.perms)return true;return !!(w.perms.view&&w.perms.view[k]);};
  window.needPerm=(k,retry)=>{
    if(window.eggCan(k))return true;
    const w=who();
    if(w.role==='guest'||(!w.role&&isSrv()))askLogin(`'${ACT_L[k]||'이 기능'}'은(는) 로그인이 필요해요.\n로그인할까요?`,retry);
    else toast(`${w.name||'직원'}님은 '${ACT_L[k]||k}' 권한이 없어요. 관리자에게 요청해 주세요`);
    return false;};
  window.needAdmin=(retry)=>{
    const w=who();if(w.role==='admin'||(!isSrv()&&typeof window.isAdmin==='function'&&isAdmin()))return true;
    if(w.role==='guest'||!w.role)askLogin('관리자만 할 수 있어요.\n관리자로 로그인할까요?',retry,'admin');else toast('관리자만 할 수 있습니다');
    return false;};
  function applyPerms(){
    const w=who(),lim=w.role==='staff'&&w.perms;
    Object.keys(ACT_L).forEach(k=>document.body.classList.toggle('no-'+k,!!lim&&!(w.perms.act||{})[k]));
    const hideView=k=>!!lim&&!(w.perms.view||{})[k];
    document.querySelectorAll('.tabbar a[class*="tab-"]').forEach(a=>{const k=([...a.classList].find(c=>c.indexOf('tab-')===0)||'').slice(4);a.classList.toggle('perm-hide',hideView(k));});
    document.querySelectorAll('.more-grid a,.nv-menu a').forEach(a=>{const k=KEYOF[a.getAttribute('href')];if(k)a.classList.toggle('perm-hide',hideView(k));});
    const allMoreHidden=['car','partner','farm'].every(hideView);const mb=document.querySelector('.tabbar .tab-more');if(mb)mb.classList.toggle('perm-hide',allMoreHidden);
    const tb=document.querySelector('.tabbar');if(tb)tb.style.gridTemplateColumns=`repeat(${tb.querySelectorAll(':scope>*:not(.perm-hide)').length},1fr)`;
    // 이 화면을 볼 수 없으면 막기
    const pk=KEYOF[file];let blk=document.getElementById('permBlock');
    if(pk&&hideView(pk)){
      const ok=Object.keys(VIEW_L).filter(k=>!hideView(k));
      if(!blk){blk=document.createElement('div');blk.id='permBlock';blk.className='perm-block';document.body.appendChild(blk);}
      blk.innerHTML=`<div class="pb"><b>${VIEW_L[pk]} 화면을 볼 권한이 없어요</b><p>${esc(w.name)}님에게 허용된 화면으로 가 주세요.<br>필요하면 관리자에게 요청해 주세요.</p>${ok.map(k=>`<a href="${HREF[k]}">${VIEW_L[k]}</a>`).join('')}<button type="button" id="pbOut">로그아웃</button></div>`;
      blk.querySelector('#pbOut').onclick=eggLogout;
    }else if(blk)blk.remove();
  }
  window.EGG_applyPerms=applyPerms;
  const esc=t=>String(t==null?'':t).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  async function eggApi(action,body){
    const r=await fetch('egg_api.php',{method:'POST',headers:{'Content-Type':'application/json'},cache:'no-store',body:JSON.stringify(Object.assign({},body||{},{action,token:ss('egg_token')}))});
    let j;try{j=await r.json();}catch(e){throw new Error('서버 응답 오류('+r.status+')');}
    if(!j.ok)throw new Error(j.error==='login'?'로그인이 끝났습니다. 다시 로그인해 주세요':j.error);
    return j;
  }
  function eggLogout(){
    eggApi('logout',{toGuest:true}).then(j=>{setAuth(null,'guest',j.me);toast('로그아웃했어요 · 보기 모드');afterAuth();}).catch(()=>{['egg_token','egg_role','egg_perms','egg_name'].forEach(k=>sset(k,null));afterAuth();});
  }
  window.eggLogoutToGuest=eggLogout;
  const isSrv=()=>/^https?:$/.test(location.protocol);
  const toast=m=>(window.showToast||((t)=>{const d=document.createElement('div');d.className='egg-toast';d.textContent=t;document.body.appendChild(d);setTimeout(()=>d.remove(),2600);}))(m);
  function setAuth(token,role,me){
    if(token)sset('egg_token',token);sset('egg_role',role);
    if(me){sset('egg_perms',JSON.stringify(me.perms||null));sset('egg_name',me.name||'');}
  }
  function afterAuth(){applyPerms();if(typeof window.onEggAuth==='function')window.onEggAuth();else location.reload();}
  /* ===== 처음 한 번: 회사 코드 → 이 기기는 계속 보기 모드 ===== */
  function eggAuthGate(){
    if(!isSrv()||document.getElementById('eggGate'))return;
    const el=document.createElement('div');el.id='eggGate';el.className='egg-gate';
    el.innerHTML=`<div class="eg-card"><div class="eg-logo">${S('<path d="M12 21c4 0 6.5-3.3 6.5-7.3C18.5 9 15.5 3 12 3S5.5 9 5.5 13.7C5.5 17.7 8 21 12 21z"/>')}</div><b>계란 입출고 관리</b><p>처음 한 번만 <b>회사 코드</b>를 넣어 주세요.<br>이 기기는 다음부터 바로 열려요.</p><input id="egCode" type="password" inputmode="numeric" autocomplete="off" placeholder="회사 코드"><div class="eg-err" id="egErr"></div><button type="button" class="eg-ok" id="egOk">확인</button><button type="button" class="eg-link" id="egLogin">직원·관리자로 바로 로그인</button></div>`;
    document.body.appendChild(el);
    const go=async()=>{const c=el.querySelector('#egCode').value.trim();if(!c)return;
      try{const j=await eggApi('guest',{code:c});setAuth(j.token,'guest',j.me);el.remove();toast('이 기기를 등록했어요 · 보기 모드');afterAuth();}
      catch(e){el.querySelector('#egErr').textContent=e.message;el.querySelector('#egCode').value='';}};
    el.querySelector('#egOk').onclick=go;el.querySelector('#egCode').onkeydown=e=>{if(e.key==='Enter')go();};
    el.querySelector('#egLogin').onclick=()=>eggLogin('직원·관리자 로그인',()=>{const g=document.getElementById('eggGate');if(g)g.remove();});
    setTimeout(()=>{const i=el.querySelector('#egCode');if(i)i.focus();},50);
  }
  window.eggAuthGate=eggAuthGate;
  /* ===== 로그인 창 (필요할 때만) ===== */
  function askLogin(msg,cb,prefer){
    const el=document.createElement('div');el.className='um-back';
    el.innerHTML=`<div class="um" style="max-width:360px"><div class="um-body" style="padding:20px 18px 6px;text-align:center"><div style="font-size:15.5px;font-weight:600;line-height:1.55;white-space:pre-line">${esc(msg)}</div></div><div class="um-foot"><button type="button" data-n>취소</button><button type="button" class="ok" data-y>로그인</button></div></div>`;
    document.body.appendChild(el);el.querySelector('[data-n]').onclick=()=>el.remove();el.onclick=e=>{if(e.target===el)el.remove();};
    el.querySelector('[data-y]').onclick=()=>{el.remove();eggLogin('',cb,prefer);};
  }
  window.askLogin=askLogin;
  async function eggLogin(title,cb,prefer){
    const old=document.getElementById('eggLoginBox');if(old)old.remove();
    let names=[];if(ss('egg_token'))try{names=(await eggApi('staffnames')).names||[];}catch(e){}
    const last=(()=>{try{return localStorage.getItem('egg_last_name')||''}catch(e){return ''}})();
    let roleSel=prefer==='admin'?'admin':'staff';
    const el=document.createElement('div');el.className='um-back';el.id='eggLoginBox';el.style.zIndex='4700';
    el.innerHTML=`<div class="um" style="max-width:380px"><div class="um-head"><b>${esc(title||'로그인')}</b><button class="um-x" type="button">✕</button></div><div class="um-body" style="padding-bottom:6px">
      <div class="el-tabs"><button type="button" data-r="staff">직원</button><button type="button" data-r="admin">관리자</button></div>
      <div id="elName">${names.length?`<select id="elNameIn" class="el-in"><option value="">이름을 고르세요</option>${names.map(n=>`<option ${n===last?'selected':''}>${esc(n)}</option>`).join('')}</select>`:`<input id="elNameIn" class="el-in" type="text" placeholder="이름 (직원 등록 전이면 비워 두세요)" value="${esc(last)}">`}</div>
      <input id="elPw" class="el-in" type="password" inputmode="numeric" autocomplete="current-password" placeholder="비밀번호">
      <div class="eg-err" id="elErr"></div><p class="el-hint">이 기기는 로그인이 계속 유지돼요. (로그아웃은 오른쪽 위 사람 아이콘)</p></div>
      <div class="um-foot"><button type="button" data-n>취소</button><button type="button" class="ok" data-y>로그인</button></div></div>`;
    document.body.appendChild(el);
    const setR=r=>{roleSel=r;el.querySelectorAll('[data-r]').forEach(b=>b.classList.toggle('on',b.dataset.r===r));el.querySelector('#elName').style.display=r==='staff'?'':'none';el.querySelector('#elPw').focus();};
    el.querySelectorAll('[data-r]').forEach(b=>b.onclick=()=>setR(b.dataset.r));setR(roleSel);
    const close=()=>el.remove();el.querySelector('.um-x').onclick=close;el.querySelector('[data-n]').onclick=close;
    const go=async()=>{
      const name=roleSel==='staff'?(el.querySelector('#elNameIn').value||'').trim():'',pw=el.querySelector('#elPw').value;
      if(!pw){el.querySelector('#elErr').textContent='비밀번호를 넣어 주세요';return;}
      try{
        const j=await eggApi('login',{role:roleSel,name,pw,oldToken:ss('egg_token')||''});
        setAuth(j.token,j.role,j.me);if(name)try{localStorage.setItem('egg_last_name',name);}catch(e){}
        close();toast(`${j.me?j.me.name:''}님 로그인했어요`);
        if(j.role==='admin'&&(j.defaultPw||j.viewDefault))setTimeout(()=>toast('처음 값 그대로예요 · 사람 아이콘 → 비밀번호·회사 코드에서 바꿔 주세요'),2800);
        applyPerms();if(typeof window.onEggAuth==='function')window.onEggAuth();
        if(cb)setTimeout(cb,150);else if(typeof window.onEggAuth!=='function')location.reload();
      }catch(e){el.querySelector('#elErr').textContent=e.message;el.querySelector('#elPw').value='';}
    };
    el.querySelector('[data-y]').onclick=go;el.querySelector('#elPw').onkeydown=e=>{if(e.key==='Enter')go();};
  }
  window.eggLogin=eggLogin;
  /* ===== 계정 메뉴 (모든 화면 같음) ===== */
  window.openAccountMenu=function(){
    if(!isSrv()&&window.__pageAccountMenu)return window.__pageAccountMenu();
    const w=who(),el=document.createElement('div');el.className='um-back';
    const item=(k,t,sub)=>`<button type="button" class="um-add am-it" data-k="${k}">${t}${sub?`<small>${sub}</small>`:''}</button>`;
    let body='';
    if(!w.role)body+=`<p class="um-hint">회사 코드를 먼저 넣어 주세요.</p>`+item('gate','회사 코드 넣기');
    else if(w.role==='guest')body+=`<p class="um-hint">지금은 <b>보기 모드</b>예요. 저장·수정 같은 기능은 로그인하면 쓸 수 있어요.</p>`+item('login','로그인','직원·관리자');
    else{
      body+=item('logout','로그아웃','이 기기는 보기 모드로');
      if(w.role==='admin'){
        body+=item('pw','비밀번호 · 회사 코드 변경')+item('users','직원·권한 관리')+item('devices','로그인된 기기','분실 폰 원격 로그아웃')+item('log','변경 기록','누가 · 언제 · 무엇을');
        if(typeof window.openMenuEditor==='function'&&typeof MODES!=='undefined'&&MODES.length===1)body+=item('menu','품목 관리');
      }
    }
    el.innerHTML=`<div class="um" style="max-width:380px"><div class="um-head"><b>${w.role==='admin'?'관리자':w.role==='staff'?esc(w.name)+'님':w.role==='guest'?'보기 모드':'계정'}</b><button class="um-x" type="button">✕</button></div><div class="um-body" style="display:flex;flex-direction:column;gap:8px;padding-bottom:16px">${body}</div></div>`;
    document.body.appendChild(el);const close=()=>el.remove();el.querySelector('.um-x').onclick=close;el.onclick=e=>{if(e.target===el)close();};
    el.querySelectorAll('[data-k]').forEach(b=>b.onclick=()=>{close();({gate:eggAuthGate,login:()=>eggLogin(),logout:eggLogout,pw:pwDialog,users:openUsers,devices:openDevices,log:openLog,menu:()=>openMenuEditor(MODES[0])})[b.dataset.k]();});
  };
  function pwDialog(){
    const el=document.createElement('div');el.className='um-back';
    el.innerHTML=`<div class="um" style="max-width:400px"><div class="um-head"><b>비밀번호 · 회사 코드</b><button class="um-x" type="button">✕</button></div><div class="um-body">
      <label class="el-lb">관리자 새 비밀번호 <small>(안 바꾸면 비워 두세요)</small></label><input id="pwA" class="el-in" type="password" inputmode="numeric" autocomplete="new-password">
      <label class="el-lb">회사 코드 <small>(처음 1234 · 바꾸면 보기 모드 기기는 새 코드를 한 번 넣어야 해요)</small></label><input id="pwV" class="el-in" type="password" inputmode="numeric" autocomplete="new-password">
      <p class="um-hint" style="margin-top:8px">직원 비밀번호는 <b>직원·권한 관리</b>에서 사람마다 정해요.</p></div>
      <div class="um-foot"><button type="button" data-n>닫기</button><button type="button" class="ok" data-y>저장</button></div></div>`;
    document.body.appendChild(el);const close=()=>el.remove();el.querySelector('.um-x').onclick=close;el.querySelector('[data-n]').onclick=close;
    el.querySelector('[data-y]').onclick=async()=>{
      const a=el.querySelector('#pwA').value.trim(),v=el.querySelector('#pwV').value.trim();
      if(!a&&!v){toast('바뀐 내용이 없어요');return;}
      try{if(a)await eggApi('setpw',{admin:a});if(v)await eggApi('setviewcode',{code:v});try{localStorage.setItem('egg_srv_pwset','1');}catch(e){}close();toast('저장했어요'+(a?' · 다른 관리자 기기는 다시 로그인':''));}
      catch(e){toast(e.message);}
    };
  }
  function uaName(u){u=u||'';const os=/iPhone/.test(u)?'아이폰':/iPad/.test(u)?'아이패드':/Android/.test(u)?'안드로이드':/Windows/.test(u)?'윈도우 PC':/Mac OS/.test(u)?'맥':/Smart-?TV|TV/i.test(u)?'TV':'기기';
    const br=/SamsungBrowser/.test(u)?'삼성 인터넷':/Edg\//.test(u)?'엣지':/Chrome\//.test(u)?'크롬':/Safari\//.test(u)?'사파리':/Firefox/.test(u)?'파이어폭스':'';return os+(br?' · '+br:'');}
  async function openDevices(){
    let j;try{j=await eggApi('devices');}catch(e){toast(e.message);return;}
    const el=document.createElement('div');el.className='um-back';
    const render=list=>`<div class="um" style="max-width:520px"><div class="um-head"><b>로그인된 기기 (${list.length})</b><button class="um-x" type="button">✕</button></div><div class="um-body"><p class="um-hint">폰을 잃어버리거나 직원이 그만두면 그 기기만 <b>로그아웃</b>하세요. 그 기기는 회사 코드부터 다시 넣어야 해요.</p>${list.map(d=>`<div class="dv"><div><b>${esc(d.name)}</b>${d.me?' <span class="dv-me">이 기기</span>':''}<br><small>${esc(uaName(d.ua))} · 마지막 사용 ${esc(d.last||'-')} · 등록 ${esc(d.at||'-')}</small></div>${d.me?'':`<button type="button" class="um-del" data-k="${esc(d.key)}">로그아웃</button>`}</div>`).join('')||'<p class="um-hint">없음</p>'}</div></div>`;
    el.innerHTML=render(j.devices);document.body.appendChild(el);
    el.onclick=async e=>{if(e.target===el||e.target.classList.contains('um-x')){el.remove();return;}const k=e.target.dataset&&e.target.dataset.k;if(!k)return;
      if(!confirm('이 기기를 로그아웃할까요?'))return;try{await eggApi('devicekill',{key:k});const r=await eggApi('devices');el.innerHTML=render(r.devices);toast('로그아웃했어요');}catch(x){toast(x.message);}};
  }
  async function openLog(){
    let j;try{j=await eggApi('log');}catch(e){toast(e.message);return;}
    const el=document.createElement('div');el.className='um-back';
    el.innerHTML=`<div class="um" style="max-width:640px"><div class="um-head"><b>변경 기록 (최근 ${j.log.length}건)</b><button class="um-x" type="button">✕</button></div><div class="um-body"><input id="lgQ" class="el-in" type="search" placeholder="검색 (이름 · 거래처 · 승인 · 삭제 …)"><div id="lgList"></div></div></div>`;
    document.body.appendChild(el);
    const draw=()=>{const q=(el.querySelector('#lgQ').value||'').trim().toLowerCase();el.querySelector('#lgList').innerHTML=j.log.filter(r=>!q||(r.who+' '+r.act+' '+r.detail).toLowerCase().includes(q)).slice(0,300).map(r=>`<div class="lg"><span class="lg-t">${esc(r.at)}</span><b>${esc(r.who)}</b><span class="lg-a">${esc(r.act)}</span><span>${esc(r.detail||'')}</span></div>`).join('')||'<p class="um-hint">기록이 없어요</p>';};
    el.querySelector('#lgQ').oninput=draw;draw();el.onclick=e=>{if(e.target===el||e.target.classList.contains('um-x'))el.remove();};
  }
  /* 계란 탭 아이콘 */
  (function(){if(document.querySelector('link[rel="icon"]'))return;const l=document.createElement('link');l.rel='icon';l.href='data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#1e293b"/><path d="M32 54c10 0 16-8 16-18C48 24 40 10 32 10S16 24 16 36c0 10 6 18 16 18z" fill="#fff"/></svg>');document.head.appendChild(l);})();
  /* 차량·입고농장·산란 예측 화면: 위쪽에 계정 버튼 */
  function acctButton(){
    if(document.querySelector('.nv-ico[aria-label="계정"]'))return;
    const top=document.querySelector('.nv-top');if(!top)return;
    const b=document.createElement('button');b.type='button';b.className='acct-btn';b.setAttribute('aria-label','계정');
    b.innerHTML=S('<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-6.5 8-6.5s8 2.5 8 6.5"/>');
    b.onclick=()=>window.openAccountMenu();top.appendChild(b);
  }
  function acctMenu(){
    const w=who(),el=document.createElement('div');el.className='um-back';
    el.innerHTML=`<div class="um" style="max-width:360px"><div class="um-head"><b>${w.role?esc(window.eggWho())+' 로그인 중':'입출고 로그인 안 됨'}</b><button class="um-x" type="button">✕</button></div><div class="um-body" style="display:flex;flex-direction:column;gap:8px;padding-bottom:16px">${w.role?'':'<p class="um-hint">입출고에 로그인하면 권한이 자동으로 적용돼요.</p><a class="um-add" style="text-align:center;text-decoration:none" href="egg-stock.html">입출고 로그인하러 가기</a>'}${w.role==='admin'?'<button type="button" class="um-add" data-u>직원·권한 관리</button>':''}${w.role?'<button type="button" class="um-add" data-o>로그아웃</button>':''}</div></div>`;
    document.body.appendChild(el);const close=()=>el.remove();
    el.querySelector('.um-x').onclick=close;el.onclick=e=>{if(e.target===el)close();};
    const u=el.querySelector('[data-u]');if(u)u.onclick=()=>{close();openUsers();};
    const o=el.querySelector('[data-o]');if(o)o.onclick=()=>{close();eggLogout();};
  }
  /* ===== 직원·권한 관리 (관리자) ===== */
  let UM=[];
  async function openUsers(){
    if(who().role!=='admin'){(window.showToast||alert)('관리자만 할 수 있습니다');return;}
    let j;try{j=await eggApi('users');}catch(e){(window.showToast||alert)(e.message);return;}
    UM=j.users.map(u=>Object.assign({},u,{pin:''}));window.__umDef=j.defaults;
    const el=document.createElement('div');el.className='um-back';el.id='umBack';
    el.innerHTML=`<div class="um" role="dialog" aria-label="직원·권한 관리"><div class="um-head"><b>직원·권한 관리</b><button class="um-x" type="button" aria-label="닫기">✕</button></div>
      <div class="um-body"><p class="um-hint">• 직원 이름과 <b>비밀번호</b>(예: 전화번호 뒷자리 4자리)를 정해 주세요. 직원은 로그인 화면에서 <b>이름을 고르고 그 번호</b>로 들어와요.<br>• <b>체크한 화면만</b> 보이고, <b>체크한 기능만</b> 쓸 수 있어요. 바꾸면 그 직원 화면에 바로 적용돼요.<br>• 직원을 1명이라도 등록하면 <b>공용 직원 비밀번호</b>로는 더 이상 들어올 수 없어요.<br>• 비밀번호를 바꾸거나 '사용'을 끄면 그 직원은 바로 로그아웃돼요.</p><div id="umList"></div><button type="button" class="um-add" id="umAdd">＋ 직원 추가</button></div>
      <div class="um-foot"><button type="button" id="umCancel">닫기</button><button type="button" class="ok" id="umSave">저장</button></div></div>`;
    document.body.appendChild(el);
    const close=()=>el.remove();
    el.querySelector('.um-x').onclick=close;el.querySelector('#umCancel').onclick=close;
    el.querySelector('#umAdd').onclick=()=>{umRead();UM.push({id:'',name:'',pin:'',active:true,perms:JSON.parse(JSON.stringify(window.__umDef))});umRender();const ins=el.querySelectorAll('.um-card input[data-f="name"]');if(ins.length){ins[ins.length-1].focus();ins[ins.length-1].scrollIntoView({block:'center'});}};
    el.querySelector('#umSave').onclick=umSave;
    umRender();
  }
  function umRender(){
    const box=document.getElementById('umList');if(!box)return;
    box.innerHTML=UM.length?UM.map((u,i)=>`<div class="um-card${u.active?'':' off'}" data-i="${i}">
      <div class="um-row"><input type="text" data-f="name" value="${esc(u.name)}" placeholder="이름 (예: 김철수)" maxlength="20"><input type="password" data-f="pin" value="${esc(u.pin)}" inputmode="numeric" autocomplete="new-password" placeholder="${u.id?'비밀번호 (바꿀 때만)':'비밀번호 (예: 전화 뒷자리)'}"><label class="um-sw"><input type="checkbox" data-f="active" ${u.active?'checked':''}>사용</label><button type="button" class="um-del" data-del="${i}">삭제</button></div>
      <div class="um-sec">볼 수 있는 화면<span><button type="button" data-all="view">전체</button><button type="button" data-none="view">없음</button></span></div>
      <div class="um-grid">${Object.keys(VIEW_L).map(k=>`<label><input type="checkbox" data-v="${k}" ${u.perms.view[k]?'checked':''}><span>${VIEW_L[k]}</span></label>`).join('')}</div>
      <div class="um-sec">할 수 있는 기능<span><button type="button" data-all="act">전체</button><button type="button" data-none="act">보기만</button></span></div>
      <div class="um-grid">${Object.keys(ACT_L).map(k=>`<label><input type="checkbox" data-a="${k}" ${u.perms.act[k]?'checked':''}><span>${ACT_L[k]}</span></label>`).join('')}</div></div>`).join(''):'<p class="um-hint" style="text-align:center">아직 등록된 직원이 없어요. 아래 <b>＋ 직원 추가</b>를 눌러 주세요.</p>';
    box.onclick=e=>{const t=e.target,card=t.closest('.um-card');if(!card)return;const i=+card.dataset.i;
      if(t.dataset.del!==undefined){umRead();if(confirm(`'${UM[i].name||'이름 없음'}' 직원을 삭제할까요? (저장을 눌러야 적용)`)){UM.splice(i,1);umRender();}return;}
      const g=t.dataset.all||t.dataset.none;if(g){card.querySelectorAll(g==='view'?'[data-v]':'[data-a]').forEach(c=>c.checked=!!t.dataset.all);}};
  }
  function umRead(){document.querySelectorAll('#umList .um-card').forEach(card=>{const u=UM[+card.dataset.i];if(!u)return;
    u.name=card.querySelector('[data-f="name"]').value.trim();u.pin=card.querySelector('[data-f="pin"]').value.trim();u.active=card.querySelector('[data-f="active"]').checked;
    card.querySelectorAll('[data-v]').forEach(c=>u.perms.view[c.dataset.v]=c.checked);card.querySelectorAll('[data-a]').forEach(c=>u.perms.act[c.dataset.a]=c.checked);});}
  async function umSave(){
    umRead();
    for(const u of UM){if(!u.name){(window.showToast||alert)('이름이 빈 직원이 있어요');return;}if(!u.id&&!u.pin){(window.showToast||alert)(`'${u.name}' 비밀번호를 넣어 주세요`);return;}if(u.pin&&u.pin.length<4){(window.showToast||alert)(`'${u.name}' 비밀번호는 4자리 이상으로 해 주세요`);return;}}
    const b=document.getElementById('umSave');b.disabled=true;b.textContent='저장 중…';
    try{const j=await eggApi('usersave',{users:UM.map(u=>({id:u.id,name:u.name,pin:u.pin,active:u.active,perms:u.perms}))});UM=j.users.map(u=>Object.assign({},u,{pin:''}));umRender();(window.showToast||alert)(`직원 ${UM.length}명 저장했어요`);}
    catch(e){(window.showToast||alert)(e.message);}finally{b.disabled=false;b.textContent='저장';}
  }
  window.openUsers=openUsers;
  init();acctButton();applyPerms();
  // 회사 코드를 아직 안 넣은 기기 (입출고 화면은 각 화면이 직접 부름)
  if(isSrv()&&!ss('egg_token'))eggAuthGate();
})();

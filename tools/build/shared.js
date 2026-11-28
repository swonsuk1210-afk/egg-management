/* ===== 품목 설정 (관리자 🧺 품목 관리) · 승인 표시 ===== */
const MENU_DEFAULT=JSON.parse(JSON.stringify(MENU));
const MODE_LABEL={out:'🚚 출고',in:'📥 입고'};
function defEggs(m,name){if(m==='in')return 30;const r=/(\d+)구/.exec(name);return r?parseInt(r[1],10):0;}
function defGroup(m,name){if(m==='out'){const g=/^(왕란|특란|대란)/.exec(name);return g?g[1]:'';}return String(name).replace(/\(포장\)$/,'');}
function itemInfo(m,name){const it=(MENU[m]||[]).find(x=>x.name===name);return{eggs:it&&it.eggs!=null?+it.eggs:defEggs(m,name),group:it&&it.group!=null?it.group:defGroup(m,name)};}
function applyMenuCfg(cfg){Object.keys(MENU).forEach(k=>{const src=(cfg&&Array.isArray(cfg[k])&&cfg[k].length)?cfg[k]:MENU_DEFAULT[k];MENU[k].splice(0,MENU[k].length,...src.map(x=>Object.assign({},x)));});}
// 출고는 검수한 실제 수량, 아니면 저장한 수량
function shipQty(m,e,i){const c=e&&e.chk;if(m==='out'&&c&&c.done&&Array.isArray(c.items)&&c.items[i]!=null)return +c.items[i];return e.items[i].qty;}
function chkBadge(e,m){if(m!=='out')return '';const c=e&&e.chk;if(!c||!c.done)return '<span class="ok-badge chk-no">🔍 검수 전</span>';return c.diff?'<span class="ok-badge chk-diff">⚠️ 수량차이</span>':'<span class="ok-badge chk-ok">🔍 검수완료</span>';}
function okBadge(e,m){return chkBadge(e,m)+(e&&e.ok?'<span class="ok-badge ok">✅ 승인</span>':'<span class="ok-badge wait">⏳ 승인대기</span>');}
let medM='out',medList=[];
function openMenuEditor(m){
  if(!needAdmin())return;
  medM=m;medList=MENU[m].map(x=>{const f=itemInfo(m,x.name);return{orig:x.name,name:x.name,eggs:f.eggs,group:f.group,btns:(x.btns||[]).join(',')};});
  $('medTitle').innerText=`🧺 ${MODE_LABEL[m]} 품목 관리`;medRender();$('menuEditModal').style.display='flex';
}
function closeMenuEditor(){$('menuEditModal').style.display='none';}
function medRead(){document.querySelectorAll('#medRows .med-row').forEach((r,i)=>{const g=f=>r.querySelector(`[data-f="${f}"]`).value;medList[i]=Object.assign({},medList[i],{name:g('name').trim(),eggs:g('eggs'),group:g('group').trim(),btns:g('btns')});});}
function medRender(){
  const groups=new Set();Object.keys(MENU).forEach(k=>MENU[k].forEach(x=>{const g=itemInfo(k,x.name).group;if(g)groups.add(g);}));medList.forEach(x=>{if(x.group)groups.add(x.group);});
  $('medGroups').innerHTML=[...groups].map(g=>`<option value="${esc(g)}">`).join('');
  $('medRows').innerHTML=medList.map((x,i)=>`<div class="med-row"><div style="display:flex;gap:4px;align-items:center"><span style="font-size:11px;color:#64748b;font-weight:900;width:20px;text-align:center">${i+1}</span><input class="client-input" data-f="name" value="${esc(x.name)}" placeholder="품목명" style="flex:1;padding:8px 12px;font-size:14px"><button type="button" class="select-tool-btn" onclick="medMove(${i},-1)">▲</button><button type="button" class="select-tool-btn" onclick="medMove(${i},1)">▼</button><button type="button" class="delete-row-btn" onclick="medDel(${i})">❌</button></div><div class="med-grid"><label><span class="field-label">1개당 알 수</span><input class="client-input" type="number" inputmode="numeric" min="0" data-f="eggs" value="${esc(x.eggs)}"></label><label><span class="field-label">재고 묶음</span><input class="client-input" data-f="group" list="medGroups" value="${esc(x.group)}" placeholder="비우면 재고 제외"></label><label><span class="field-label">빠른 버튼</span><input class="client-input" data-f="btns" value="${esc(x.btns)}" placeholder="기본값"></label></div></div>`).join('')||'<div style="color:#94a3b8;text-align:center;padding:12px">품목이 없습니다</div>';
}
function medMove(i,d){medRead();const j=i+d;if(j<0||j>=medList.length)return;[medList[i],medList[j]]=[medList[j],medList[i]];medRender();}
function medDel(i){medRead();medList.splice(i,1);medRender();}
function medAdd(){medRead();medList.push({name:'',eggs:medM==='in'?30:0,group:'',btns:''});medRender();const r=document.querySelectorAll('#medRows .med-row');if(r.length){const inp=r[r.length-1].querySelector('[data-f="name"]');inp.focus();inp.scrollIntoView({block:'center'});}}
function medReset(){showCustomConfirm(`${MODE_LABEL[medM]} 품목을 처음 기본값으로 되돌릴까요?\n(저장을 눌러야 적용됩니다)`,()=>{medList=MENU_DEFAULT[medM].map(x=>({name:x.name,eggs:defEggs(medM,x.name),group:defGroup(medM,x.name),btns:''}));medRender();});}
async function medSave(){
  medRead();
  const seen=new Set(),list=[];
  for(const x of medList){
    if(!x.name)continue;
    if(seen.has(x.name)){showToast(`'${x.name}' 품목이 두 번 있습니다`);return;}seen.add(x.name);
    const it={name:x.name.slice(0,40),eggs:Math.max(0,parseInt(x.eggs,10)||0),group:x.group.slice(0,20)};
    const b=String(x.btns||'').split(/[,\s]+/).map(v=>parseInt(v,10)).filter(v=>v>0).slice(0,6);if(b.length)it.btns=b;
    list.push(it);
  }
  if(!list.length){showToast('품목을 1개 이상 남겨 주세요');return;}
  const cfg=Object.assign({},loadJSON('egg_menu',null)||{});cfg[medM]=list;
  try{
    if(SERVER){const j=await api('setmenu',{menu:cfg});srvApply(j);}
    else{saveJSON('egg_menu',cfg);applyMenuCfg(cfg);refreshUI();}
    closeMenuEditor();showToast('품목을 저장했습니다');
    const pairs=medList.filter(x=>x.orig&&x.name&&x.orig!==x.name).map(x=>[x.orig,x.name]);
    if(SERVER&&pairs.length)showCustomConfirm(`품목 이름을 바꿨어요.\n${pairs.map(p=>p[0]+' → '+p[1]).join('\n')}\n\n예전 기록의 품목 이름도 같이 바꿀까요?\n(안 바꾸면 예전 기록이 재고 계산에서 빠질 수 있어요)`,async()=>{try{const j=await api('renameitem',{m:medM,pairs});srvApply(j);showToast(`예전 기록 ${j.renamed}줄의 이름을 바꿨어요`);}catch(e){showToast('❌ '+e.message);}});
  }catch(e){showToast('❌ 저장 실패: '+e.message);}
}

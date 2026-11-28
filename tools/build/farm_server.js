/* ===== 산란 예측: 사이트 저장 (입출고 로그인 + 관리자가 준 권한) ===== */
(function(){
  const tok=(()=>{try{return localStorage.getItem('egg_token')||''}catch(e){return ''}})();
  const note=document.getElementById('sampleNote'),info=document.createElement('div');info.className='note';info.id='farmSrv';
  if(note)note.after(info);
  if(!tok||location.protocol==='file:'){info.textContent='지금은 이 기기에만 저장됩니다. 입출고에 로그인한 뒤 들어오면 사이트에 저장되어 다른 폰에서도 보여요.';return;}
  const call=(action,body)=>fetch('egg_api.php',{method:'POST',headers:{'Content-Type':'application/json'},cache:'no-store',body:JSON.stringify(Object.assign({},body||{},{action,token:tok}))}).then(r=>r.json());
  let canEdit=false,t=null;
  info.textContent='사이트에서 불러오는 중…';
  call('farmload').then(j=>{
    if(!j.ok){info.textContent=j.error==='login'?'입출고 로그인이 끝났습니다. 다시 로그인하면 사이트에 저장됩니다.':'⚠ '+j.error;return;}
    canEdit=!!j.canEdit;
    if(j.farm&&Array.isArray(j.farm.houses)){st=j.farm;['crack','other','mort','calib'].forEach(k=>{const el=document.getElementById(k);if(el)el.value=st[k];});renderHouses();render();}
    info.textContent=(canEdit?'사이트에 저장됩니다 (다른 폰에서도 보여요)':'보기 전용입니다 · 산란 예측 수정 권한이 없어요')+(j.farm&&j.farm.at?` · 마지막 저장 ${j.farm.at} ${j.farm.by||''}`:'');
    document.body.classList.toggle('farm-ro',!canEdit);
    const _save=save;
    save=function(){_save();if(!canEdit)return;clearTimeout(t);t=setTimeout(()=>{call('farmsave',{farm:st}).then(r=>{if(r.ok&&r.farm){info.textContent=`사이트에 저장됨 · ${r.farm.at} ${r.farm.by||''}`;}else info.textContent='⚠ 저장 실패: '+(r.error||'');}).catch(()=>{info.textContent='⚠ 저장 실패 (인터넷 확인)';});},700);};
  }).catch(()=>{info.textContent='사이트에 연결하지 못했습니다. 이 기기에만 저장됩니다.';});
})();

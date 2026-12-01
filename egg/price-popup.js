/* 단가 변동 팝업 (시뮬레이션) — 나중에 egg-ui.js 에 합침
   - 앱 열 때 '아직 확인 안 한 단가 변경'이 있으면 팝업
   - [확인했어요] 누르면 누가 언제 확인했는지 기록 → 같은 변경은 다시 안 뜸 */
(function(){
  var CH = { id:'2026-12-01-1', from:'12/1(화)', by:'김소장', at:'07:52',
    rows:[['왕란',5600,5800],['특란',5200,5500],['대란',4700,4700],['중란',4200,4100]],
    memo:'산지 시세 상승. A마트는 +200원 유지.' };
  var KEY='priceSeen';
  try{ if(localStorage.getItem(KEY)===CH.id && !/pricepop/.test(location.search)) return; }catch(e){}
  var w=function(n){return n.toLocaleString('ko-KR')};
  var css='#pp{position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,.45);display:flex;align-items:flex-end;justify-content:center;font-family:Pretendard,sans-serif}'+
  '#pp .bx{background:#fff;width:100%;max-width:480px;border-radius:20px 20px 0 0;padding:20px 18px calc(18px + env(safe-area-inset-bottom,0px));animation:ppu .25s ease-out}'+
  '@keyframes ppu{from{transform:translateY(40px);opacity:0}}'+
  '#pp .hd{display:flex;align-items:center;gap:8px;margin-bottom:4px}#pp .hd b{font-size:19px;font-weight:900;flex:1}'+
  '#pp .bd{font-size:12px;font-weight:900;color:#fff;background:#d93025;border-radius:99px;padding:3px 9px}'+
  '#pp .sb{font-size:13px;color:#5f6368;margin:0 0 12px}'+
  '#pp table{width:100%;border-collapse:collapse;font-size:16px}#pp td{padding:10px 4px;border-bottom:1px solid #eef0f3;text-align:right}#pp td:first-child{text-align:left;font-weight:900}'+
  '#pp .o{color:#9aa0a6;text-decoration:line-through;font-size:14px}#pp .n{font-weight:900}'+
  '#pp .up{color:#d93025;font-weight:900}#pp .dn{color:#0b57d0;font-weight:900}#pp .eq{color:#9aa0a6}'+
  '#pp tr.same td{opacity:.45}'+
  '#pp .memo{background:#fff7ed;border-radius:10px;padding:10px;font-size:14px;margin:12px 0;color:#9a3412;font-weight:700}'+
  '#pp .bt{display:flex;gap:8px}#pp button{flex:1;border:0;border-radius:12px;padding:14px;font-size:16px;font-weight:900;font-family:inherit}'+
  '#pp .ok{background:#6941C6;color:#fff;flex:2}#pp .ls{background:#f1f3f5;color:#1f1f1f}';
  var s=document.createElement('style');s.textContent=css;document.head.appendChild(s);
  var d=document.createElement('div');d.id='pp';
  d.innerHTML='<div class="bx" role="dialog" aria-modal="true">'+
   '<div class="hd"><span style="font-size:24px">📢</span><b>단가가 바뀌었어요</b><span class="bd">NEW</span></div>'+
   '<p class="sb"><b>'+CH.from+' 출고부터</b> 적용 · '+CH.by+' '+CH.at+' 변경</p>'+
   '<table>'+CH.rows.map(function(r){var df=r[2]-r[1];
     return '<tr class="'+(df?'':'same')+'"><td>'+r[0]+'</td><td class="o">'+(df?w(r[1]):'')+'</td><td class="n">'+w(r[2])+'원</td><td class="'+(df>0?'up':df<0?'dn':'eq')+'">'+(df>0?'▲'+w(df):df<0?'▼'+w(-df):'그대로')+'</td></tr>';}).join('')+'</table>'+
   (CH.memo?'<div class="memo">💬 '+CH.memo+'</div>':'')+
   '<div class="bt"><button class="ls" id="ppL">거래처별 보기</button><button class="ok" id="ppO">확인했어요 ✓</button></div></div>';
  document.body.appendChild(d);
  document.getElementById('ppO').onclick=function(){try{localStorage.setItem(KEY,CH.id)}catch(e){} d.remove();};
  document.getElementById('ppL').onclick=function(){location.href='price-sim.html';};
})();

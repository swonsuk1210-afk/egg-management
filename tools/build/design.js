/* ===== 업무용 디자인: 장식 이모지 정리 · 얇은 선 아이콘 ===== */
(function(){
  const LN=d=>`<span class="ln-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg></span>`;
  const LN_IC={
    '🗑':LN('<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>'),
    '❌':LN('<path d="M6 6l12 12M18 6 6 18"/>'),
    '🔍':LN('<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>'),
    '💾':LN('<path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><path d="M17 21v-8H7v8M7 3v5h8"/>'),
    '✏':LN('<path d="M4 20h4L19 9l-4-4L4 16z"/>')
  };
  // 남겨 둘 기호 (닫기·체크·화살표 등)
  const KEEP=new Set(['✕','✔','✓','○','▲','▼','◀','▶','↩','⌫','⛶','×','→','←','↑','↓']);
  const RE=/(\p{Extended_Pictographic})(?:\uFE0F|\u200D\p{Extended_Pictographic}\uFE0F?)*\s?/gu;
  const clean=t=>t.replace(/📦(?=\s?\d)/gu,'파레트 ').replace(RE,(m,ch)=>KEEP.has(ch)?m:'');
  const skip=el=>!el||el.closest('svg,script,style,textarea,.tabbar');
  function fixText(n){
    const v=n.nodeValue;if(!v)return;
    const out=clean(v);if(out===v)return;
    const p=n.parentElement;if(skip(p))return;
    if(!out.trim()){const m=v.match(/\p{Extended_Pictographic}/u),ic=m&&LN_IC[m[0]];if(ic&&p.childNodes.length===1){p.innerHTML=ic;return;}}
    n.nodeValue=out;
  }
  function fixNode(root){
    if(root.nodeType===3){fixText(root);return;}
    if(root.nodeType!==1||skip(root))return;
    const ph=root.matches('input[placeholder]')?[root]:[...root.querySelectorAll('input[placeholder]')];
    ph.forEach(i=>{const c=clean(i.placeholder).trim();if(c!==i.placeholder)i.placeholder=c;});
    const w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT),list=[];while(w.nextNode())list.push(w.currentNode);list.forEach(fixText);
  }
  fixNode(document.body);
  new MutationObserver(rs=>rs.forEach(r=>{if(r.type==='characterData')fixText(r.target);else r.addedNodes.forEach(fixNode);})).observe(document.body,{childList:true,subtree:true,characterData:true});
})();

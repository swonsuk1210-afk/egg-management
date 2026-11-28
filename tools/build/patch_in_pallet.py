"""입고: 수량 창에 파레트(3×4 / 4×4) 추가 — 산란일 배치마다 기록"""
import sys
path = sys.argv[1]
s = open(path, encoding='utf-8').read()
def rep(old, new, count=1):
    global s
    n = s.count(old)
    if n != count: raise SystemExit(f"[in-pallet] expected {count} got {n}: {old[:80]!r}")
    s = s.replace(old, new)
rep('📦 파레트 추가 (왕란·특란·대란)', '📦 파레트 추가')
rep("function isPalletItem(name,m){return (m||qtyMode)==='out'&&/^(왕란|특란|대란)/.test(name);}",
    "function isPalletItem(name,m){const k=m||qtyMode;return k==='in'||(k==='out'&&/^(왕란|특란|대란)/.test(name));}")
rep("    $('palletBox').style.display='none';\n  }else{editingBatchKey=null;loadSimpleModal();}",
    "    $('palletBox').style.display=isPalletItem(selectedMenu.name)?'block':'none';updatePalletUI();\n  }else{editingBatchKey=null;loadSimpleModal();}")
rep("  $('modalQtyInput').value=0;$('modalNoteInput').value='';$('modalDeleteBtn').style.display='none';\n  renderModalBatchChips();",
    "  $('modalQtyInput').value=0;$('modalNoteInput').value='';$('modalDeleteBtn').style.display='none';\n  modalP34=0;modalP44=0;updatePalletUI();\n  renderModalBatchChips();")
rep("  $('modalQtyInput').value=ex.qty;$('modalNoteInput').value=ex.note||'';$('modalDeleteBtn').style.display='block';",
    "  $('modalQtyInput').value=ex.qty;$('modalNoteInput').value=ex.note||'';$('modalDeleteBtn').style.display='block';\n  modalP34=ex.p34||0;modalP44=ex.p44||0;updatePalletUI();")
rep("""    }else if(qty<=0){closeQtyModal();return;}
    if(qty>0){
      const dup=orders.find(o=>o.name===name&&(o.layDate||'')===newKey);
      if(dup){dup.qty+=qty;if(note)dup.note=dup.note?dup.note+' / '+note:note;showToast('같은 산란일이 있어 수량을 합산했습니다 → '+dup.qty.toLocaleString());}
      else orders.push({name,qty,layDate,note});""","""    }else if(qty<=0&&!modalP34&&!modalP44){closeQtyModal();return;}
    const pal=isPalletItem(name,m),p34=pal?modalP34:0,p44=pal?modalP44:0;
    if(qty>0||p34||p44){
      const dup=orders.find(o=>o.name===name&&(o.layDate||'')===newKey);
      if(dup){dup.qty+=qty;if(p34)dup.p34=(dup.p34||0)+p34;if(p44)dup.p44=(dup.p44||0)+p44;if(note)dup.note=dup.note?dup.note+' / '+note:note;showToast('같은 산란일이 있어 수량을 합산했습니다 → '+dup.qty.toLocaleString());}
      else{const it={name,qty,layDate,note};if(p34)it.p34=p34;if(p44)it.p44=p44;orders.push(it);}""")
rep("    if(o){const pt=palletTotals(ms);pc=pt.p34+pt.p44;", "    {const pt=palletTotals(ms);pc=pt.p34+pt.p44;")
rep("const pt=o?palletTotals(list.flatMap(e=>e.items)):{p34:0,p44:0};", "const pt=palletTotals(list.flatMap(e=>e.items));")
rep(":`총 ${grand.toLocaleString()} 입고`;", ":`총 ${grand.toLocaleString()} 입고${pt.p34+pt.p44?` · 파레트 ${pt.p34+pt.p44}`:''}`;")
rep("""<td style="font-size:10.5px;color:#64748b;word-break:keep-all">${esc(it.note||'')}</td></tr>`;""",
    """<td style="font-size:10.5px;color:#64748b;word-break:keep-all">${palletText(it)?`<b style="color:#0066ff">${palletText(it)}</b> `:''}${esc(it.note||'')}</td></tr>`;""", 2)
rep("${o?palletFinalCard(listData,title):''}", "${palletFinalCard(listData,title)}")
rep("${o?palletSection(items):''}", "${palletSection(items)}")
rep("  copyText(full.trim());\n}", "  if(!o){const pt=palletTotals([...sel.flatMap(e=>e.items),...cu]);if(pt.p34||pt.p44)full+=`📦 파레트 합계: 3×4 ${pt.p34}개 / 4×4 ${pt.p44}개 (총 ${pt.p34+pt.p44}개)\\n`;}\n  copyText(full.trim());\n}")
rep("  const iq=ii.reduce((s,i)=>s+i.qty,0);", "  const iq=ii.reduce((s,i)=>s+i.qty,0),pt=palletTotals(ii);")
rep("    +tile('t-in','📥 입고',`${S.in.saved.length}곳 · ${iq.toLocaleString()}`)\n", "    +tile('t-in','📥 입고',`${S.in.saved.length}곳 · ${iq.toLocaleString()}`)\n    +((pt.p34+pt.p44)?tile('','📦 파레트',`${pt.p34+pt.p44}개`):'')\n")
open(path, 'w', encoding='utf-8').write(s)
print('in pallet ok')

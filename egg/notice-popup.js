/* 팝업 공지 보여주기 (첫 화면 index + 관리 화면 미리보기 공용)
   NoticePopup.show(공지, 닫을때함수, 미리보기여부)
   NoticePopup.auto(끝나면함수) : 서버에서 지금 띄울 공지를 받아 안 본 것만 차례로 */
(function () {
  var w = function (n) { return (+n || 0).toLocaleString('ko-KR'); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var css = '#npop{position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,.5);display:flex;align-items:flex-end;justify-content:center;font-family:Pretendard,-apple-system,"Malgun Gothic",sans-serif}' +
    '@media(min-width:600px){#npop{align-items:center}#npop .bx{border-radius:20px!important}}' +
    '#npop .bx{background:#fff;color:#1f1f1f;width:100%;max-width:480px;max-height:92vh;overflow:auto;border-radius:20px 20px 0 0;padding:20px 18px calc(18px + env(safe-area-inset-bottom,0px));animation:npu .25s ease-out}' +
    '@keyframes npu{from{transform:translateY(40px);opacity:0}}' +
    '#npop .hd{display:flex;align-items:center;gap:8px;margin-bottom:4px}#npop .hd b{font-size:19px;font-weight:900;flex:1;line-height:1.3}' +
    '#npop .bd{font-size:12px;font-weight:900;color:#fff;background:#d93025;border-radius:99px;padding:3px 9px;flex:none}' +
    '#npop .sb{font-size:13px;color:#5f6368;margin:0 0 12px}' +
    '#npop table{width:100%;border-collapse:collapse;font-size:16px}#npop td{padding:10px 4px;border-bottom:1px solid #eef0f3;text-align:right}#npop td:first-child{text-align:left;font-weight:900}' +
    '#npop .o{color:#9aa0a6;text-decoration:line-through;font-size:14px}#npop .n{font-weight:900}' +
    '#npop .up{color:#d93025;font-weight:900}#npop .dn{color:#0b57d0;font-weight:900}#npop .eq{color:#9aa0a6}#npop tr.same td{opacity:.45}' +
    '#npop .txt{font-size:15px;line-height:1.6;white-space:pre-wrap;margin:4px 0 12px}' +
    '#npop .memo{background:#fff7ed;border-radius:10px;padding:10px;font-size:14px;margin:12px 0;color:#9a3412;font-weight:700;white-space:pre-wrap}' +
    '#npop .ph{display:grid;gap:8px;margin:10px 0}#npop .ph img{width:100%;max-height:55vh;object-fit:contain;border-radius:12px;display:block;background:#f1f3f5}' +
    '#npop .cnt{font-size:12px;color:#9aa0a6;font-weight:800;margin-left:auto}' +
    '#npop .bt{display:flex;gap:8px;margin-top:12px}#npop button{flex:1;border:0;border-radius:12px;padding:14px;font-size:16px;font-weight:900;font-family:inherit;cursor:pointer}' +
    '#npop .ok{background:#6941C6;color:#fff;flex:2}#npop .ls{background:#f1f3f5;color:#1f1f1f;font-size:14px}';
  function addCss() { if (document.getElementById('npopCss')) return; var s = document.createElement('style'); s.id = 'npopCss'; s.textContent = css; document.head.appendChild(s); }
  function photoUrl(f, tok) { return f.indexOf('data:') === 0 ? f : 'notice_api.php?photo=' + encodeURIComponent(f) + (tok ? '&t=' + encodeURIComponent(tok) : ''); }

  function show(n, done, opt) {
    opt = opt || {}; addCss();
    var old = document.getElementById('npop'); if (old) old.remove();
    var price = n.type === 'price', rows = n.rows || [];
    var h = '<div class="bx" role="dialog" aria-modal="true">' +
      '<div class="hd"><span style="font-size:24px">' + (price ? '📢' : '📌') + '</span><b>' + esc(n.title) + '</b><span class="bd">' + (price ? '단가' : '공지') + '</span></div>' +
      '<p class="sb">' + (n.from ? '<b>' + esc(n.from) + '</b> · ' : '') + esc((n.at || '').slice(5).replace('-', '/')) + ' 올림' + (opt.count ? '<span class="cnt" style="float:right">' + opt.count + '</span>' : '') + '</p>';
    if (price && rows.length) {
      h += '<table>' + rows.map(function (r) {
        var df = (r['new'] || 0) - (r.old || 0), has = !!r.old;
        return '<tr class="' + (has && !df ? 'same' : '') + '"><td>' + esc(r.name) + '</td><td class="o">' + (has && df ? w(r.old) : '') + '</td><td class="n">' + w(r['new']) + '원</td><td class="' + (!has ? 'eq' : df > 0 ? 'up' : df < 0 ? 'dn' : 'eq') + '">' + (!has ? '' : df > 0 ? '▲' + w(df) : df < 0 ? '▼' + w(-df) : '그대로') + '</td></tr>';
      }).join('') + '</table>';
      if (n.body) h += '<div class="memo">💬 ' + esc(n.body) + '</div>';
    } else if (n.body) h += '<div class="txt">' + esc(n.body) + '</div>';
    if ((n.photos || []).length) h += '<div class="ph">' + n.photos.map(function (f) { return '<img alt="공지 사진" loading="lazy" src="' + esc(photoUrl(f, opt.token)) + '">'; }).join('') + '</div>';
    h += '<div class="bt">' + (opt.preview ? '' : '<button class="ls" id="npT">오늘 안 보기</button>') + '<button class="ok" id="npO">' + (opt.preview ? '미리보기 닫기' : '확인했어요 ✓') + '</button></div></div>';
    var d = document.createElement('div'); d.id = 'npop'; d.innerHTML = h; document.body.appendChild(d);
    function close(today) { d.remove(); if (done) done(today); }
    document.getElementById('npO').onclick = function () { close(false); };
    var t = document.getElementById('npT'); if (t) t.onclick = function () { close(true); };
  }

  function seenGet() { try { return JSON.parse(localStorage.getItem('noticeSeen') || '{}'); } catch (e) { return {}; } }
  function seenSet(o) { try { localStorage.setItem('noticeSeen', JSON.stringify(o)); } catch (e) {} }
  function auto(end) {
    end = end || function () {};
    if (/mode=tv/.test(location.search)) return end();      // 전광판(TV)은 팝업 안 띄움
    var x = new XMLHttpRequest(); x.open('GET', 'notice_api.php?a=active&_=' + Date.now()); x.timeout = 4000;
    x.onload = function () {
      var j; try { j = JSON.parse(x.responseText); } catch (e) { return end(); }
      var seen = seenGet(), today = new Date().toISOString().slice(0, 10);
      var list = (j && j.list || []).filter(function (n) { var s = seen[n.id]; if (!s) return true; if (s.d) return s.d !== today; return s.v !== n.ver; });   // 확인 → 고칠 때까지 안 뜸 · 오늘 안 보기 → 내일 다시
      var i = 0;
      (function next() {
        if (i >= list.length) return end();
        var n = list[i++];
        show(n, function (todayOnly) { seen[n.id] = todayOnly ? { d: today } : { v: n.ver }; seenSet(seen); next(); }, { count: list.length > 1 ? i + '/' + list.length : '' });
      })();
    };
    x.onerror = x.ontimeout = function () { end(); };
    x.send();
  }
  window.NoticePopup = { show: show, auto: auto };
})();

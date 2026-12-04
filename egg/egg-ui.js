/* =========================================================
   egg-ui.js — 모든 페이지 공통 (화면 편의 기능)
   1) 낮/밤 화면: 한 번 바꾸면 모든 페이지에서 그대로 유지
   2) 옆으로 밀기: 재고 ↔ 출고 ↔ 검수 ↔ 입고
   3) 누름 표시: 버튼을 누르면 눌린 것이 확실히 보이게
   4) 팝업 ✕ 버튼이 내용과 겹치지 않게
   5) 글꼴 통일(Pretendard) + 중요한 숫자 포인트 색
   각 HTML의 <head> 안에 <script src="egg-ui.js"></script> 한 줄만 넣으면 됩니다.
   ========================================================= */
(function () {
  'use strict';
  var KEY = 'egg_theme';
  var IS_TV = /[?&]mode=tv\b/.test(location.search);
  function lsGet(k, d) { try { var v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function isDark() { return IS_TV || lsGet(KEY, 'light') === 'dark'; }

  /* ---------- 공통 꾸밈 ---------- */
  var css = [
    /* ===== 글꼴 통일 (2026-11-30): 폰·PC 어디서나 똑같이 Pretendard =====
       예전엔 "Noto Sans KR" 이 1순위였는데 서버에 없어서 기기마다 다른 글꼴이 나왔음 */
    "@font-face{font-family:'Pretendard';src:url('fonts/Pretendard-Medium.woff2') format('woff2');font-weight:100 500;font-display:swap}",
    "@font-face{font-family:'Pretendard';src:url('fonts/Pretendard-SemiBold.woff2') format('woff2');font-weight:600;font-display:swap}",
    "@font-face{font-family:'Pretendard';src:url('fonts/Pretendard-Bold.woff2') format('woff2');font-weight:700 900;font-display:swap}",
    ":root,body{--font:'Pretendard','Apple SD Gothic Neo','Malgun Gothic',sans-serif!important}",
    'html{-webkit-text-size-adjust:100%;text-size-adjust:100%}',
    'body,button,input,select,textarea{font-family:var(--font)!important}',
    /* ===== 중요한 숫자 뒤 포인트 색 (연한 파랑 형광펜) =====
       새 화면에서 쓰려면 글씨에 class="egg-hl" 만 붙이면 됨 */
    '.egg-hl,.kpi b,.report-kpi-val,.g-val{display:table;background:linear-gradient(transparent 56%,#d3e5ff 56%);padding:0 4px;border-radius:3px}',
    '.summary-item>span{display:table!important;margin:2px auto 0;background:linear-gradient(transparent 56%,#d3e5ff 56%);padding:0 4px;border-radius:3px}',
    'span.egg-hl,em.egg-hl,b.egg-hl{display:inline}',
    'body.dark .egg-hl,body.dark .kpi b,body.dark .report-kpi-val,body.dark .g-val,body.dark .summary-item>span,[data-theme="dark"] .egg-hl,[data-theme="dark"] .kpi b,[data-theme="dark"] .summary-item>span{background:linear-gradient(transparent 56%,rgba(96,165,250,.32) 56%)}',
    /* 누름 표시: 손가락을 대는 순간 살짝 눌리고 어두워짐 */
    'button,a,[onclick],[role="button"],.menu-card{transition:transform .08s ease,filter .08s ease,box-shadow .08s ease}',
    '.egg-pressed{transform:scale(.95)!important;filter:brightness(.88)!important}',
    '.egg-pressed.wide{transform:none!important}',
    'body.dark .egg-pressed,[data-theme="dark"] .egg-pressed{filter:brightness(1.25)!important}',
    /* 품목 수량이 바뀌면 카드가 한 번 톡 튀어서 "들어갔다"를 알려 줌 */
    '@keyframes eggPop{0%{transform:scale(1)}40%{transform:scale(1.08)}100%{transform:scale(1)}}',
    '.egg-pop{animation:eggPop .28s ease}',
    /* 팝업 ✕ 와 제목이 겹치지 않게: 제목 줄 높이를 ✕ 만큼 확보 */
    '.modal-content>.mx-close+.qty-modal-title,.modal-content>.mx-close+[class*="title"],.modal-content>.mx-close+h2,.modal-content>.mx-close+h3{min-height:38px;padding-left:40px;padding-right:40px;box-sizing:border-box;display:flex;align-items:center;justify-content:center}',
    /* 헤더 로고 = 홈 버튼 */
    'a.nv-logo{cursor:pointer;text-decoration:none}',
    /* 옆으로 밀기 안내 */
    '.egg-swipe-hint{position:fixed;top:50%;z-index:99999;transform:translateY(-50%);padding:12px 16px;border-radius:999px;background:rgba(15,23,42,.88);color:#fff;font:900 15px/1 Pretendard,system-ui,sans-serif;pointer-events:none;opacity:0;transition:opacity .1s;white-space:nowrap;box-shadow:0 6px 18px rgba(0,0,0,.25)}',
    '.egg-swipe-hint.l{left:10px}.egg-swipe-hint.r{right:10px}',
    '.egg-swipe-hint.go{background:#2563eb}',
    /* ---- 알림(토스트)이 직원 관리 등 창 뒤에 숨지 않게 ---- */
    '#toast{z-index:6000!important}',
    /* ---- 직원·권한 관리: 저장 상태·직원 정보 ---- */
    '.um-status{flex:none;margin:0 12px 8px;padding:10px 12px;border-radius:12px;font-size:14px;font-weight:900;line-height:1.4;text-align:center}',
    '.um-status.info{background:#eef2f9;color:#334155}',
    '.um-status.warn{background:#fff4e5;color:#b45309;border:1.5px solid #f59e0b}',
    '.um-status.ok{background:#e7f6ec;color:#166534;border:1.5px solid #22c55e}',
    '.um-status.err{background:#fdecec;color:#b91c1c;border:1.5px solid #ef4444}',
    '.um-info{margin:6px 0 2px;font-size:12px;font-weight:800;color:#475569;line-height:1.5}',
    '.um-info small{font-weight:700;color:#94a3b8}',
    '.um-new{color:#b45309}',
    '.um-eye{flex:none;width:42px;height:42px;min-height:42px;padding:0;border:1.5px solid #cbd5e1;border-radius:10px;background:#fff;font-size:18px;line-height:1;cursor:pointer}',
    '.um-eye.on{background:#e8f0fe;border-color:#8ab4f8}',
    '@keyframes umSaved{0%{box-shadow:0 0 0 3px #22c55e}100%{box-shadow:0 0 0 0 transparent}}',
    '.um-card.um-saved{animation:umSaved 1.6s ease}',
    '#umSave.dirty{background:#f59e0b!important;color:#fff!important}',
    'body.dark .um-status.info{background:#262a33;color:#e8eaed}body.dark .um-info{color:#9aa0a6}body.dark .um-eye{background:#262a33;border-color:#3c4250}',
    /* ---- 직원 현황·관리자 설정 페이지의 위쪽 메뉴 ---- */
    '.egg-topnav{display:flex;gap:2px;overflow-x:auto;scrollbar-width:none;padding:0 8px;border-top:1px solid #f1f3f5}',
    '.egg-topnav .nv-m{flex:none;padding:11px 14px 9px;font-size:14.5px;font-weight:900;color:#6b7280;text-decoration:none;border-bottom:3px solid transparent;white-space:nowrap}',
    '.egg-topnav .nv-m.on{color:#101828;border-bottom-color:#101828}',
    'body.dark .egg-topnav{border-color:#2d323c}body.dark .egg-topnav .nv-m{color:#9aa0a6}body.dark .egg-topnav .nv-m.on{color:#e8eaed;border-color:#e8eaed}',
    /* ---- 차량: 관리자만 등록·삭제 안내 ---- */
    '.veh-note{font-size:12px;font-weight:800;color:#94a3b8;align-self:center}',
    /* ---- 어두운 화면 보충 (원래 파일에 빠져 있던 부분) ---- */
    /* 차량·입고농장·산란예측: 바깥 배경과 제목 */
    'html[data-theme="dark"],html[data-theme="dark"] body{background:#0f1115!important}',
    'html[data-theme="dark"] .sec-banner span{color:#e8eaed!important}',
    'html[data-theme="dark"] .sec-banner small{color:#9aa0a6}',
    /* 출고·입고: 가운데 내용 — 원래 밝은 색 디자인을 색 반전으로 어둡게 (글자 대비 유지) */
    'body.dark.egg-io{background:#0f1115}',
    'body.dark.egg-io .page,body.dark.egg-io .order-box,body.dark.egg-io .modal-content{filter:invert(.9) hue-rotate(180deg)}',
    'body.dark.egg-io .modal-content img,body.dark.egg-io .page img,body.dark.egg-io .page input{filter:invert(1) hue-rotate(180deg)}'
  ].join('\n');

  /* ---------- 1) 낮/밤 화면 ---------- */
  var MOON = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>';
  var SUN = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4.5"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>';

  // 화면이 그려지기 전에 먼저 적용 (깜빡임 줄이기)
  document.documentElement.setAttribute('data-theme', isDark() ? 'dark' : 'light');

  function applyAll() {
    var dark = isDark();
    document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
    if (typeof window.applyTheme === 'function') { try { window.applyTheme(); } catch (e) {} }   // 재고·검수 페이지 원래 기능
    else if (document.body) document.body.classList.toggle('dark', dark);
    var b = document.getElementById('themeBtn');
    if (b && typeof window.applyTheme !== 'function') b.innerHTML = dark ? SUN : MOON;
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = dark ? '#16181d' : '#ffffff';
  }
  function toggle() {
    lsSet(KEY, isDark() ? 'light' : 'dark');
    applyAll();
    var msg = isDark() ? '🌙 어두운 화면' : '☀️ 밝은 화면';
    if (typeof window.showToast === 'function') window.showToast(msg);
    else if (typeof window.toast === 'function') window.toast(msg);
  }
  window.eggToggleTheme = toggle;

  function addThemeButton() {
    if (document.getElementById('themeBtn')) return;             // 이미 있는 페이지(재고·검수)
    var top = document.querySelector('.nv-top'); if (!top) return;
    var b = document.createElement('button');
    b.type = 'button'; b.id = 'themeBtn'; b.className = 'nv-ico'; b.setAttribute('aria-label', '다크/라이트 전환');
    b.innerHTML = isDark() ? SUN : MOON;
    b.addEventListener('click', toggle);
    var icons = top.querySelectorAll('.nv-ico');
    var last = icons.length ? icons[icons.length - 1] : null;   // 맨 끝(계정) 버튼 바로 앞에 넣기
    if (last) top.insertBefore(b, last); else top.appendChild(b);
  }

  /* ---------- 2) 옆으로 밀어 페이지 이동 ---------- */
  var ORDER = [['egg-stock.html', '재고'], ['egg-out.html', '출고'], ['egg-check.html', '검수'], ['egg-in.html', '입고']];
  function curFile() { var f = location.pathname.split('/').pop(); return f === '' || f === 'index.html' ? 'egg-stock.html' : f; }
  function allowedPages() {
    // 권한 때문에 메뉴에서 숨겨진 페이지는 건너뜀
    function vis(a) { return a.offsetParent !== null; }
    var all = [].slice.call(document.querySelectorAll('.tabbar a[href], .nv-menu a[href]')).filter(vis);
    if (!all.length) return ORDER;                       // 메뉴가 안 보이는 화면이면 전부 허용
    return ORDER.filter(function (p) {
      if (p[0] === curFile()) return true;
      return all.some(function (a) { return a.getAttribute('href') === p[0]; });
    });
  }
  function neighbor(dir) {   // dir: +1 다음, -1 이전
    var list = allowedPages(), i = -1;
    for (var k = 0; k < list.length; k++) if (list[k][0] === curFile()) i = k;
    if (i < 0) return null;
    return list[i + dir] || null;
  }
  function blocked(el) {
    for (var n = el; n && n !== document.body && n.nodeType === 1; n = n.parentElement) {
      var tag = n.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || n.isContentEditable) return true;
      var s = getComputedStyle(n);
      if (s.position === 'fixed' && !n.classList.contains('nv')) return true;          // 팝업·아래 메뉴 위
      if ((s.overflowX === 'auto' || s.overflowX === 'scroll') && n.scrollWidth > n.clientWidth + 4) return true;   // 옆으로 넘기는 목록
    }
    var open = document.querySelector('.modal[data-mx-open="1"]');
    return !!(open && open.offsetParent !== null);
  }
  function setupSwipe() {
    if (IS_TV) return;
    var here = curFile(), onMain = false;
    for (var k = 0; k < ORDER.length; k++) if (ORDER[k][0] === here) onMain = true;
    if (!onMain) return;
    var hint = document.createElement('div'); hint.className = 'egg-swipe-hint'; document.body.appendChild(hint);
    var sx = 0, sy = 0, t0 = 0, active = false, target = null;
    var GO = 80;   // 이만큼(px) 밀면 넘어감
    document.addEventListener('touchstart', function (e) {
      active = false; target = null; hint.style.opacity = '0';
      if (e.touches.length !== 1 || blocked(e.target)) return;
      sx = e.touches[0].clientX; sy = e.touches[0].clientY; t0 = Date.now(); active = true;
    }, { passive: true });
    document.addEventListener('touchmove', function (e) {
      if (!active) return;
      var dx = e.touches[0].clientX - sx, dy = e.touches[0].clientY - sy;
      if (Math.abs(dy) > 40 && Math.abs(dy) > Math.abs(dx)) { active = false; hint.style.opacity = '0'; return; }   // 위아래 스크롤
      if (Math.abs(dx) < 25) return;
      target = neighbor(dx < 0 ? +1 : -1);
      if (!target) { hint.style.opacity = '0'; return; }
      hint.className = 'egg-swipe-hint ' + (dx < 0 ? 'r' : 'l') + (Math.abs(dx) >= GO ? ' go' : '');
      hint.textContent = dx < 0 ? target[1] + ' →' : '← ' + target[1];
      hint.style.opacity = String(Math.min(1, Math.abs(dx) / GO));
    }, { passive: true });
    // 원래 파일에도 '빈 곳 밀기' 기능이 있어서, 이쪽이 넘길 때는 그쪽이 같이 움직이지 않게 먼저 받음
    window.addEventListener('touchend', function (e) {
      if (!active) return; active = false;
      var t = e.changedTouches[0], dx = t.clientX - sx, dy = t.clientY - sy;
      if (target && Math.abs(dx) >= GO && Math.abs(dx) > Math.abs(dy) * 1.8 && Date.now() - t0 < 900) {
        e.stopPropagation(); hint.style.opacity = '1'; location.href = target[0];
      } else hint.style.opacity = '0';
    }, { passive: true, capture: true });
    document.addEventListener('touchcancel', function () { active = false; hint.style.opacity = '0'; }, { passive: true });
  }

  /* ---------- 3) 누름 표시 ---------- */
  function setupPress() {
    var SEL = 'button,a,[onclick],[role="button"],.menu-card,label.chk';
    var on = null, tOn = 0;
    function clear() { if (!on) return; var el = on; on = null; var wait = Math.max(0, 110 - (Date.now() - tOn)); setTimeout(function () { el.classList.remove('egg-pressed'); }, wait); }
    document.addEventListener('pointerdown', function (e) {
      if (e.button && e.button !== 0) return;
      var el = e.target.closest ? e.target.closest(SEL) : null;
      if (!el || el.disabled || el.classList.contains('modal')) return;
      on = el; tOn = Date.now(); el.classList.add('egg-pressed');
      el.classList.toggle('wide', el.offsetWidth > window.innerWidth * 0.6);   // 넓은 줄은 줄어들지 않고 색만 바뀜
    }, { passive: true });
    ['pointerup', 'pointercancel', 'pointerleave', 'dragstart'].forEach(function (ev) { document.addEventListener(ev, clear, { passive: true }); });
    document.addEventListener('scroll', clear, { passive: true, capture: true });
    // 품목 수량이 바뀌면 카드가 톡 튐 (카드를 새로 그려도 품목 이름으로 비교)
    var last = {}, queued = false;
    function scan(first) {
      queued = false;
      document.querySelectorAll('.menu-card').forEach(function (card) {
        var t = card.querySelector('.menu-card-title'), bd = card.querySelector('.menu-card-badge');
        if (!t) return;
        var k = t.textContent.trim(), v = card.classList.contains('has-qty') && bd ? bd.textContent.trim() : '';
        if (!first && v && last[k] !== v) { card.classList.remove('egg-pop'); void card.offsetWidth; card.classList.add('egg-pop'); }
        last[k] = v;
      });
    }
    scan(true);
    new MutationObserver(function () { if (!queued) { queued = true; requestAnimationFrame(function () { scan(false); }); } })
      .observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['class'] });
  }

  /* ---------- 5) 화면 디자인 (관리자 설정 페이지에서 정한 값) ---------- */
  var FONTS = {
    pretendard: { css: '', fam: 'Pretendard,"Pretendard Variable",system-ui,sans-serif' },
    system: { css: '', fam: 'system-ui,-apple-system,"Apple SD Gothic Neo","Malgun Gothic",sans-serif' },
    noto: { css: 'https://fonts.googleapis.com/css2?family=Noto+Sans+KR:wght@500;700;900&display=swap', fam: '"Noto Sans KR",sans-serif' },
    nanum: { css: 'https://fonts.googleapis.com/css2?family=Nanum+Gothic:wght@400;700;800&display=swap', fam: '"Nanum Gothic",sans-serif' },
    gowun: { css: 'https://fonts.googleapis.com/css2?family=Gowun+Dodum&display=swap', fam: '"Gowun Dodum",sans-serif' }
  };
  function hexOk(v) { return typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v); }
  function designCss(d) {
    if (!d) return '';
    var c = [], f = FONTS[d.font] || FONTS.pretendard;
    if (d.font && d.font !== 'pretendard') c.push('body,body *:not(svg):not(path){font-family:' + f.fam + '!important}');
    if (d.size && d.size !== 100) c.push('html{zoom:' + (d.size / 100) + '}');
    if (hexOk(d.accent)) c.push(':root,body{--ac:' + d.accent + ';--pri:' + d.accent + ';--acdk:' + d.accent + '}');
    if (hexOk(d.header)) c.push('body:not(.dark) .nv{background:' + d.header + '!important}');
    if (hexOk(d.thBg)) c.push('table th,.pr-table th,.modern-table th{background:' + d.thBg + '!important}');
    if (hexOk(d.thFg)) c.push('table th,.pr-table th,.modern-table th{color:' + d.thFg + '!important}');
    if (d.stripe) c.push('table tbody tr:nth-child(even) td{background:rgba(100,116,139,.08)}');
    return c.join('\n');
  }
  function applyDesign(d) {
    var st = document.getElementById('eggDesign');
    if (!st) { st = document.createElement('style'); st.id = 'eggDesign'; (document.head || document.documentElement).appendChild(st); }
    st.textContent = designCss(d);
    var f = d && FONTS[d.font]; var lk = document.getElementById('eggDesignFont');
    if (f && f.css) { if (!lk) { lk = document.createElement('link'); lk.id = 'eggDesignFont'; lk.rel = 'stylesheet'; document.head.appendChild(lk); } if (lk.href !== f.css) lk.href = f.css; }
    else if (lk) lk.remove();
    if (d && d.title && !/^직원|^관리자/.test(document.title)) document.title = d.title + ' · ' + document.title.replace(/^.* · /, '');
    addLinks(d);
  }
  window.eggApplyDesign = applyDesign;           // 관리자 설정 페이지의 '미리보기'용
  function cachedDesign() { try { return JSON.parse(localStorage.getItem('egg_design') || 'null'); } catch (e) { return null; } }
  applyDesign(cachedDesign());                    // 저장해 둔 값으로 먼저 (빠르게)
  function refreshDesign() {                      // 서버의 최신 값으로 다시
    try {
      fetch('egg_api.php', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'design' }) })
        .then(function (r) { return r.json(); }).then(function (j) {
          if (!j || !j.ok) return; lsSet('egg_design', JSON.stringify(j.design || null)); applyDesign(j.design); addTopLinks();
        }).catch(function () {});
    } catch (e) {}
  }
  /* 더보기 메뉴: 관리자가 만든 바로가기 링크 */
  function addLinks(d) {
    var grid = document.querySelector('.more-grid'); if (!grid) return;
    [].slice.call(grid.querySelectorAll('a.egg-link')).forEach(function (a) { a.remove(); });
    ((d && d.links) || []).forEach(function (l) {
      if (!/^(https?:\/\/|tel:|mailto:|sms:)/i.test(l.url || '')) return;
      var a = document.createElement('a'); a.className = 'egg-link'; a.href = l.url; a.setAttribute('role', 'menuitem');
      if (/^https?:/i.test(l.url)) { a.target = '_blank'; a.rel = 'noopener'; }
      var i = document.createElement('b'); i.style.cssText = 'font-size:24px;line-height:26px'; i.textContent = l.icon || '🔗';
      var t = document.createElement('span'); t.textContent = l.name || '링크';
      var sm = document.createElement('small'); sm.textContent = '바로가기';
      a.appendChild(i); a.appendChild(t); a.appendChild(sm); grid.appendChild(a);
    });
  }

  /* ---------- 4) 더보기 메뉴에 '직원' 바로가기 ---------- */
  var STAFF_IC = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-3.6 3.3-6 6.5-6s5.9 2.4 6.5 6"/><circle cx="17" cy="9" r="2.5"/><path d="M16.5 14.2c2.6.3 4.4 2.4 5 5.3"/></svg>';
  function addStaffLink() {
    var grid = document.querySelector('.more-grid');
    if (!grid || grid.querySelector('a[href="staff.html"]')) return !!grid;
    var a = document.createElement('a'); a.href = 'staff.html'; a.setAttribute('role', 'menuitem');
    if (curFile() === 'staff.html') a.className = 'on';
    a.innerHTML = STAFF_IC + '<span>직원</span><small>직원 카드·활동 기록</small>';
    grid.appendChild(a);
    if (lsGet('egg_role', '') === 'admin' && !grid.querySelector('a[href="manage.html"]')) {   // 거래처 (관리자)
      var c = document.createElement('a'); c.href = 'manage.html'; c.setAttribute('role', 'menuitem');
      c.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 21V7l9-4 9 4v14"/><path d="M9 21v-6h6v6"/></svg><span>거래처</span><small>매출·부가세·미수금</small>';
      grid.insertBefore(c, grid.firstChild);
    }
    if (lsGet('egg_role', '') === 'admin' && !grid.querySelector('a[href="admin.html"]')) {   // 관리자에게만 보임
      var g = document.createElement('a'); g.href = 'admin.html'; g.setAttribute('role', 'menuitem'); if (curFile() === 'admin.html') g.className = 'on';
      g.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg><span>관리자 설정</span><small>기록·재고·품목·디자인</small>';
      grid.appendChild(g);
    }
    addLinks(cachedDesign());
    return true;
  }
  /* PC(넓은 화면)는 아래 메뉴 대신 위쪽 메뉴를 써서, 위쪽 메뉴에도 같은 바로가기를 넣음 */
  var NAV_MAIN = [['egg-stock.html', '📊 재고'], ['egg-out.html', '🚚 출고'], ['egg-check.html', '🔍 검수'], ['egg-in.html', '📥 입고']];
  function addTopLinks() {
    var nav = document.querySelector('.nv-menu');
    var here = curFile(), admin = lsGet('egg_role', '') === 'admin';
    if (!nav) {                                   // 직원 현황·관리자 설정 페이지: 위쪽 메뉴를 새로 만들어 줌
      var hd = document.querySelector('header.nv'); if (!hd || hd.querySelector('.egg-topnav')) return;
      nav = document.createElement('nav'); nav.className = 'nv-menu egg-topnav'; nav.setAttribute('aria-label', '메뉴');
      NAV_MAIN.forEach(function (x) { var a = document.createElement('a'); a.className = 'nv-m'; a.href = x[0]; a.textContent = x[1]; nav.appendChild(a); });
      var tabs = hd.querySelector('.tabs'); hd.insertBefore(nav, tabs || null);
    }
    function add(href, label, cls) {
      if (nav.querySelector('a[href="' + href + '"]')) return;
      var a = document.createElement('a'); a.className = 'nv-m ' + (cls || ''); a.href = href; a.textContent = label;
      if (href === here) { a.classList.add('on'); a.setAttribute('aria-current', 'page'); }
      nav.appendChild(a);
    }
    add('staff.html', '👥 직원');
    if (admin) add('admin.html', '⚙️ 관리자 설정');
    [].slice.call(nav.querySelectorAll('a.egg-toplink')).forEach(function (a) { a.remove(); });
    var d = cachedDesign();
    ((d && d.links) || []).forEach(function (l) {
      if (!/^(https?:\/\/|tel:|mailto:|sms:)/i.test(l.url || '')) return;
      var a = document.createElement('a'); a.className = 'nv-m egg-toplink'; a.href = l.url; a.textContent = (l.icon ? l.icon + ' ' : '') + (l.name || '링크');
      if (/^https?:/i.test(l.url)) { a.target = '_blank'; a.rel = 'noopener'; }
      nav.appendChild(a);
    });
  }
  function watchMore() {
    addTopLinks();
    if (addStaffLink()) return;
    var mo = new MutationObserver(function () { if (addStaffLink()) mo.disconnect(); });
    mo.observe(document.body, { childList: true, subtree: true });
    setTimeout(function () { mo.disconnect(); }, 15000);
  }

  function init() {
    var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
    var f = curFile(); if (f === 'egg-out.html' || f === 'egg-in.html') document.body.classList.add('egg-io');
    addThemeButton();
    applyAll();
    setupSwipe();
    setupPress();
    watchMore();
    refreshDesign();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
  // 뒤로가기로 돌아왔을 때(휴대폰이 예전 화면을 기억해 둔 경우)에도 최신 낮/밤 상태로
  window.addEventListener('pageshow', applyAll);
  window.addEventListener('storage', function (e) { if (e.key === KEY) applyAll(); });
})();

/* =========================================================
   📢 공지 (모든 화면 공통 · 폰/PC 같이)
   - 지금 기간인 공지가 있으면 위쪽에 공지 띠가 뜸
   - '중요' 공지를 아직 안 읽었으면 화면을 열자마자 팝업
   - 더보기에 📢 공지 메뉴: 직원은 보기, 관리자는 쓰기·고치기·읽은 사람 보기
   - 서버: notice_api.php · 자료: notice_data/notice.json
   ========================================================= */
(function () {
  'use strict';
  if (/[?&]mode=tv\b/.test(location.search)) return;              // TV 화면에는 안 띄움
  function ls(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  var TOKEN = ls('egg_token'); if (!TOKEN) return;
  var LIST = [], ME = null, popped = {};
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var today = function () { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); };
  var addDays = function (n) { var d = new Date(); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); };
  var live = function (n) { var t = today(); return n.from <= t && n.to >= t; };

  var st = document.createElement('style');
  st.textContent = [
    '.ntc-bar{display:flex;align-items:center;gap:8px;margin:8px 12px 0;padding:10px 12px;border-radius:12px;background:#eef4ff;border:1px solid #cfe0ff;color:#14306b;font-size:14px;font-weight:700;cursor:pointer}',
    '.ntc-bar.imp{background:#fff1ec;border-color:#ffc9b5;color:#8a2a0b}',
    '.ntc-bar b{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '.ntc-bar .n{flex:none;font-size:12px;background:#fff;border-radius:99px;padding:2px 8px}',
    '.ntc-bg{position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:9998;display:flex;align-items:flex-end;justify-content:center}',
    '@media(min-width:700px){.ntc-bg{align-items:center}}',
    '.ntc-box{background:#fff;color:#1d2230;width:100%;max-width:560px;max-height:86vh;overflow:auto;border-radius:18px 18px 0 0;padding:18px 16px calc(18px + env(safe-area-inset-bottom,0px))}',
    '@media(min-width:700px){.ntc-box{border-radius:18px}}',
    '.ntc-box h3{margin:0 0 12px;font-size:19px;font-weight:800;display:flex;align-items:center;gap:8px}',
    '.ntc-box h3 span{flex:1}',
    '.ntc-x{border:none;background:#eef0f4;border-radius:10px;padding:7px 12px;font-size:14px;font-weight:700;color:#333}',
    '.ntc-item{border:1px solid #e6e8ee;border-radius:14px;padding:12px;margin-bottom:10px}',
    '.ntc-item.imp{border-color:#ffc9b5;background:#fff8f5}',
    '.ntc-item .t{font-size:16px;font-weight:800;margin:0 0 4px;display:flex;gap:6px;align-items:center;flex-wrap:wrap}',
    '.ntc-item .d{font-size:12px;color:#7a8091}',
    '.ntc-item .b{white-space:pre-wrap;font-size:14.5px;line-height:1.6;margin:8px 0 0}',
    '.ntc-tag{font-size:11px;font-weight:800;padding:2px 8px;border-radius:99px;background:#ffe2d6;color:#b3360c}',
    '.ntc-tag.new{background:#dbeafe;color:#1d4ed8}.ntc-tag.off{background:#eceff3;color:#6b7280}',
    '.ntc-btn{border:none;border-radius:12px;padding:12px 14px;font-size:15px;font-weight:800;background:#2563eb;color:#fff}',
    '.ntc-btn.gray{background:#eef0f4;color:#333}.ntc-btn.red{background:#fde4e1;color:#b42318}',
    '.ntc-row{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}.ntc-row>*{flex:1}',
    '.ntc-f{display:flex;flex-direction:column;gap:10px}',
    '.ntc-f label{font-size:13px;font-weight:700;color:#555;display:flex;flex-direction:column;gap:4px}',
    '.ntc-f input,.ntc-f textarea,.ntc-f select{font-size:15px;padding:10px;border:1px solid #d5d9e0;border-radius:10px;background:#fff;color:#111}',
    '.ntc-f textarea{min-height:120px;resize:vertical}',
    '.ntc-reads{font-size:13px;color:#444;margin-top:8px;line-height:1.7}',
    'body.dark .ntc-box{background:#1f232b;color:#eef0f4}body.dark .ntc-item{border-color:#343a46}body.dark .ntc-item.imp{background:#33231d;border-color:#6b3a28}',
    'body.dark .ntc-bar{background:#1b2a46;border-color:#2c4475;color:#cfe0ff}body.dark .ntc-bar.imp{background:#3a2219;border-color:#6b3a28;color:#ffc9b5}',
    'body.dark .ntc-x,body.dark .ntc-btn.gray{background:#2c313b;color:#eee}body.dark .ntc-f input,body.dark .ntc-f textarea,body.dark .ntc-f select{background:#15181e;color:#eee;border-color:#3a404c}'
  ].join('\n');
  document.head.appendChild(st);

  function api(action, body) {
    var b = body || {}; b.action = action; b.token = TOKEN;
    return fetch('notice_api.php', { method: 'POST', headers: { 'Content-Type': 'application/json' }, cache: 'no-store', body: JSON.stringify(b) })
      .then(function (r) { return r.json(); })
      .then(function (j) { if (!j || !j.ok) throw new Error(j && j.error === 'admin' ? '관리자만 할 수 있어요' : (j && j.error) || '서버 오류'); LIST = j.list || []; ME = j.me; draw(); return j; });
  }
  function close() { var b = document.querySelector('.ntc-bg'); if (b) b.remove(); }
  function sheet(title, html) {
    close();
    var bg = document.createElement('div'); bg.className = 'ntc-bg';
    bg.innerHTML = '<div class="ntc-box" role="dialog" aria-modal="true"><h3><span>' + title + '</span><button type="button" class="ntc-x" data-x>닫기</button></h3>' + html + '</div>';
    bg.addEventListener('click', function (e) { if (e.target === bg || e.target.hasAttribute('data-x')) close(); });
    document.body.appendChild(bg); return bg;
  }
  function item(n, admin) {
    var tags = (n.level === 'important' ? '<span class="ntc-tag">중요</span>' : '') + (!n.read && !admin ? '<span class="ntc-tag new">안 읽음</span>' : '') + (admin && !live(n) ? '<span class="ntc-tag off">' + (n.to < today() ? '기간 끝' : '예약') + '</span>' : '');
    var reads = admin ? Object.keys(n.reads || {}) : [];
    return '<div class="ntc-item ' + (n.level === 'important' ? 'imp' : '') + '"><p class="t">' + tags + esc(n.title) + '</p>' +
      '<div class="d">' + esc(n.at.slice(0, 10)) + ' 등록 · ' + esc(n.from.slice(5)) + ' ~ ' + esc(n.to.slice(5)) + ' 표시</div>' +
      (n.body ? '<p class="b">' + esc(n.body) + '</p>' : '') +
      (admin ? '<div class="ntc-reads">👀 읽은 사람 ' + reads.length + '명' + (reads.length ? ': ' + reads.map(function (k) { return esc(k) + ' <small style="color:#999">' + esc(String(n.reads[k]).slice(5)) + '</small>'; }).join(', ') : '') + '</div>' +
        '<div class="ntc-row"><button type="button" class="ntc-btn gray" data-edit="' + n.id + '">✏️ 고치기</button><button type="button" class="ntc-btn red" data-del="' + n.id + '">🗑️ 지우기</button></div>'
        : (!n.read ? '<div class="ntc-row"><button type="button" class="ntc-btn" data-read="' + n.id + '">✅ 확인했어요</button></div>' : '')) + '</div>';
  }
  function openList() {
    var admin = ME && ME.admin, rows = admin ? LIST : LIST.filter(live);
    var bg = sheet('📢 공지', (admin ? '<div class="ntc-row" style="margin:0 0 12px"><button type="button" class="ntc-btn" data-new>＋ 새 공지 쓰기</button></div>' : '') +
      (rows.length ? rows.map(function (n) { return item(n, admin); }).join('') : '<p style="color:#888;text-align:center;padding:24px 0">지금 공지가 없어요</p>'));
    bg.addEventListener('click', function (e) {
      var t = e.target.closest('[data-read],[data-edit],[data-del],[data-new]'); if (!t) return;
      if (t.hasAttribute('data-new')) return openForm({});
      if (t.dataset.read) return api('read', { id: t.dataset.read }).then(openList);
      if (t.dataset.edit) return openForm(LIST.filter(function (n) { return n.id === t.dataset.edit; })[0] || {});
      if (t.dataset.del) {
        if (t.dataset.sure) return api('delete', { id: t.dataset.del }).then(openList).catch(function (er) { alert(er.message); });
        t.dataset.sure = 1; t.textContent = '한 번 더 누르면 지워져요';
      }
    });
  }
  function openForm(n) {
    var bg = sheet(n.id ? '✏️ 공지 고치기' : '＋ 새 공지', '<form class="ntc-f">' +
      '<label>제목<input name="title" maxlength="60" required value="' + esc(n.title || '') + '" placeholder="예: 12월 5일(금) 출고 마감 2시간 빨라요"></label>' +
      '<label>내용<textarea name="body" maxlength="2000" placeholder="자세한 내용 (없어도 돼요)">' + esc(n.body || '') + '</textarea></label>' +
      '<label>중요도<select name="level"><option value="normal">일반 · 위쪽 공지 띠에만 보여요</option><option value="important"' + (n.level === 'important' ? ' selected' : '') + '>중요 · 화면을 열면 팝업으로 떠요</option></select></label>' +
      '<div class="ntc-row" style="margin:0"><label>보이기 시작<input type="date" name="from" value="' + (n.from || today()) + '"></label><label>보이기 끝<input type="date" name="to" value="' + (n.to || addDays(7)) + '"></label></div>' +
      (n.id ? '<label style="flex-direction:row;align-items:center;gap:8px"><input type="checkbox" name="reset" style="width:20px;height:20px"> 내용을 크게 바꿨어요 → 모두 다시 읽게 하기</label>' : '') +
      '<div class="ntc-row"><button type="button" class="ntc-btn gray" data-x>취소</button><button type="submit" class="ntc-btn">📢 ' + (n.id ? '저장' : '공지 올리기') + '</button></div></form>');
    var f = bg.querySelector('form');
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      var v = { id: n.id || '', title: f.title.value, body: f.body.value, level: f.level.value, from: f.from.value, to: f.to.value, resetReads: !!(f.reset && f.reset.checked) };
      api('save', { notice: v }).then(openList).catch(function (er) { alert(er.message); });
    });
  }
  function popup(n) {
    popped[n.id] = 1;
    var bg = sheet('📢 중요 공지', item(n, false));
    bg.querySelector('[data-x]').textContent = '나중에';
    bg.addEventListener('click', function (e) { if (e.target.dataset && e.target.dataset.read) api('read', { id: e.target.dataset.read }).then(close).then(check); });
  }
  function check() {   // 안 읽은 중요 공지가 있으면 하나씩 팝업
    if (document.querySelector('.ntc-bg') || (ME && ME.admin)) return;   // 관리자는 쓴 사람이라 팝업 안 띄움
    var n = LIST.filter(function (x) { return live(x) && x.level === 'important' && !x.read && !popped[x.id]; })[0];
    if (n) popup(n);
  }
  function draw() {
    var old = document.querySelector('.ntc-bar'); if (old) old.remove();
    var rows = LIST.filter(live); if (!rows.length) return;
    var unread = rows.filter(function (n) { return !n.read; }).length, top = rows.filter(function (n) { return n.level === 'important'; })[0] || rows[0];
    var bar = document.createElement('div'); bar.className = 'ntc-bar' + (top.level === 'important' ? ' imp' : ''); bar.setAttribute('role', 'button'); bar.tabIndex = 0;
    bar.innerHTML = '<span aria-hidden="true">📢</span><b>' + esc(top.title) + '</b><span class="n">' + (unread ? '안 읽음 ' + unread : '공지 ' + rows.length) + '</span>';
    bar.onclick = openList; bar.onkeydown = function (e) { if (e.key === 'Enter') openList(); };
    var hd = document.querySelector('header.nv, header, .page-tab-bar');
    if (hd && hd.parentNode) hd.parentNode.insertBefore(bar, hd.nextSibling); else document.body.insertBefore(bar, document.body.firstChild);
  }
  function addMore() {   // 더보기 메뉴(폰)와 위쪽 메뉴(PC)에 📢 공지
    var nav = document.querySelector('.nv-menu');
    if (nav && !nav.querySelector('a.ntc-top')) { var t = document.createElement('a'); t.className = 'nv-m ntc-top'; t.href = '#'; t.textContent = '📢 공지'; t.onclick = function (e) { e.preventDefault(); openList(); }; nav.appendChild(t); }
    var grid = document.querySelector('.more-grid'); if (!grid || grid.querySelector('a.ntc-more')) return !!grid;
    var a = document.createElement('a'); a.className = 'ntc-more'; a.href = '#'; a.setAttribute('role', 'menuitem');
    a.innerHTML = '<b style="font-size:24px;line-height:26px">📢</b><span>공지</span><small>' + (ME && ME.admin ? '공지 쓰기·읽음 확인' : '회사 공지 보기') + '</small>';
    a.onclick = function (e) { e.preventDefault(); openList(); };
    grid.insertBefore(a, grid.firstChild); return true;
  }
  function start() {
    api('list').then(function () { check(); if (!addMore()) { var mo = new MutationObserver(function () { if (addMore()) mo.disconnect(); }); mo.observe(document.body, { childList: true, subtree: true }); setTimeout(function () { mo.disconnect(); }, 15000); } }).catch(function () {});
    setInterval(function () { if (!document.hidden) api('list').then(check).catch(function () {}); }, 5 * 60 * 1000);   // 5분마다 새 공지 확인
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();

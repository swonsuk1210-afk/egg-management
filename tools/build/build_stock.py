"""재고 대시보드(egg-stock.html): 하나의 주소에서 폰·PC·TV(?mode=tv)에 맞게 자동 전환"""
import sys
sys.path.insert(0, sys.argv[4])
from icons import svg
orig_path, out_built, dst, SP = sys.argv[1:5]
orig = open(orig_path, encoding='utf-8').read()
built = open(out_built, encoding='utf-8').read()

def between(s, a, b, inc_a=True):
    i = s.index(a); j = s.index(b, i)
    return s[i if inc_a else i + len(a):j]

css = between(orig, '<style>\n', '</style>', inc_a=False)
helpers = between(orig, '/* ===== 공통 도우미 ===== */', '/* ===== 데이터')
menu = between(orig, 'const MENU={', '\nconst LB=') + '\n'
dialogs = between(orig, '/* ===== 대화상자 ===== */', '/* ===== 백업/복원')
login_html = between(built, '<!-- 로그인 (직원·관리자) -->', '<!-- 헤더')
login_js = between(built, '/* ===== 로그인 (직원·관리자) ===== */', '/* ===== 서버 저장')
server_js = between(built, '/* ===== 서버 저장', '/* ===== 품목 설정')
shared_css = open(SP + '/shared.css', encoding='utf-8').read()
shared_html = open(SP + '/shared.html', encoding='utf-8').read()
shared_js = open(SP + '/shared.js', encoding='utf-8').read() + open(SP + '/report.js', encoding='utf-8').read()
shared_css = shared_css + open(SP + '/report.css', encoding='utf-8').read()
logo = between(orig, '<div class="nv-logo">', '</div>\n    <div class="nv-search">', inc_a=False)

dash_css = r'''
/* ===== 직원·관리자 ===== */
body:not(.role-admin) .admin-only{display:none!important}

/* ===== 대시보드 색 (밝게 / 어둡게) ===== */
body{--d-bg:#f8fafd;--d-card:#fff;--d-line:#e3e6ec;--d-fg:#1f1f1f;--d-sub:#5f6368;--d-soft:#eef2f9;
  --ok:#146c2e;--ok-bg:#e6f4ea;--ok-bd:#81c995;--warn:#b45f06;--warn-bg:#fef7e0;--warn-bd:#f9ab00;--bad:#b3261e;--bad-bg:#fce8e6;--bad-bd:#f28b82;
  --pri:#6b4bb8;--pri-bg:#f3edfc}
body.dark{--d-bg:#0f1115;--d-card:#1b1e25;--d-line:#2d323c;--d-fg:#e8eaed;--d-sub:#9aa0a6;--d-soft:#262a33;
  --ok:#81c995;--ok-bg:#15291c;--ok-bd:#2f6b41;--warn:#fdd663;--warn-bg:#33290f;--warn-bd:#a8790a;--bad:#f28b82;--bad-bg:#3a1c1a;--bad-bd:#8c2f28;
  --pri:#c5b3f5;--pri-bg:#2a2340;background:var(--d-bg);color:var(--d-fg)}
body.dark .nv{background:#16181d;box-shadow:0 1px 0 #2d323c}
body.dark .nv-search{background:#262a33}
body.dark .nv-m{color:#9aa0a6}
body.dark .nv-m.active-stock{background:#3b2f63;color:#e8def8}
body.dark .modal-content{background:#1b1e25;color:#e8eaed}
body.dark .client-input,body.dark select.client-input{background:#262a33;border-color:#3c4250;color:#e8eaed}
body.dark .select-tool-btn{background:#262a33;color:#e8eaed}
body.dark .med-row{background:#262a33}
body.dark .field-label,body.dark .custom-dialog-msg{color:#c4c7cc}
body.dark .btn{background:#262a33;color:#e8eaed}
body.dark #loginModal{background:#0f1115!important}

.nv-m.active-stock{background:#e8def8;color:#4a2c8a;border-bottom:none}
.stk-clock{min-width:0;font-size:14px;font-weight:900;color:var(--d-fg);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.dash{padding:12px max(14px,env(safe-area-inset-right,0px)) 30px max(14px,env(safe-area-inset-left,0px));max-width:1500px;margin:0 auto}
.d-card{background:var(--d-card);border:1px solid var(--d-line);border-radius:22px;padding:14px;margin-bottom:12px;min-width:0}
.d-title{font-size:15px;font-weight:900;display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:10px}
.d-title small{font-size:11.5px;color:var(--d-sub);font-weight:800}
.d-empty{color:var(--d-sub);text-align:center;padding:14px;font-size:13px;font-weight:800;line-height:1.6;opacity:.8}
.pill-btn{border:none;border-radius:99px;padding:8px 14px;font-weight:900;font-size:12.5px;cursor:pointer;background:var(--d-soft);color:var(--d-fg);font-family:var(--font);white-space:nowrap}

/* KPI */
.kpi-row{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:12px}
.kpi{border-radius:22px;padding:12px 14px;min-width:0}
.kpi small{display:block;font-size:12px;font-weight:900;opacity:.85}
.kpi b{display:block;font-size:26px;font-weight:900;line-height:1.2;margin-top:2px;white-space:nowrap}
.kpi b em{font-style:normal;font-size:.55em;margin-left:2px;opacity:.8}
.kpi .kpi-sub{font-size:11.5px;font-weight:800;margin-top:3px;opacity:.9}
.kpi .prog{height:7px;border-radius:99px;background:rgba(0,0,0,.08);margin-top:6px;overflow:hidden}
.kpi .prog i{display:block;height:100%;border-radius:99px;background:currentColor;transition:width .6s}
.kpi.total{grid-column:1/-1;background:#e8def8;color:#4a2c8a}
.kpi.wait{grid-column:1/-1}
.kpi.in{background:#c4eed0;color:#0b4a1f}.kpi.out{background:#d3e3fd;color:#0842a0}
.kpi.wait{background:#fdefc3;color:#6b4e00}
body.dark .kpi.total{background:#2a2340;color:#e8def8}body.dark .kpi.in{background:#15291c;color:#a8dab5}
body.dark .kpi.out{background:#172238;color:#a8c7fa}body.dark .kpi.wait{background:#33290f;color:#fdd663}
body.dark .kpi .prog{background:rgba(255,255,255,.1)}
.up{color:#b3261e}.down{color:#0b57d0}
body.dark .up{color:#f28b82}body.dark .down{color:#8ab4f8}
.quick-row{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:12px}
.quick-row a{display:flex;align-items:center;justify-content:center;gap:6px;min-height:58px;border-radius:20px;font-size:17px;font-weight:900;text-decoration:none}
.quick-row .q-in{background:#146c2e;color:#fff}.quick-row .q-out{background:#0b57d0;color:#fff}

/* 게이지 */
.g-row{padding:9px 0;border-bottom:1px solid var(--d-line)}
.g-row:last-child{border-bottom:none}
.g-head{display:flex;justify-content:space-between;align-items:baseline;gap:8px;margin-bottom:6px}
.g-name{font-size:16px;font-weight:900;display:flex;align-items:center;gap:6px;min-width:0}
.g-dot{width:12px;height:12px;border-radius:50%;flex:none}
.g-val{font-size:24px;font-weight:900;white-space:nowrap}
.g-val small{font-size:.55em;margin-left:2px;color:var(--d-sub)}
.g-track{position:relative;height:18px;background:var(--d-soft);border-radius:99px;overflow:hidden;display:flex}
.g-bar{height:100%;transition:width .6s ease}
.g-bar.wait{background:repeating-linear-gradient(45deg,#f9ab00 0 6px,#fde293 6px 12px)}
.g-safe{position:absolute;top:0;bottom:0;width:3px;background:var(--d-fg);opacity:.55}
.g-sub{font-size:11.5px;font-weight:800;color:var(--d-sub);margin-top:5px;line-height:1.5}
.g-sub .w{color:var(--warn)}
.sig{font-size:11px;font-weight:900;padding:2px 8px;border-radius:99px;white-space:nowrap}
.sig.good{background:var(--ok-bg);color:var(--ok)}.sig.mid{background:var(--warn-bg);color:var(--warn)}.sig.low{background:var(--bad-bg);color:var(--bad)}
.g-row.low .g-val{color:var(--bad)}
.g-row.low .g-bar.main{animation:blink 1s steps(2,start) infinite}
@keyframes blink{50%{opacity:.25}}
@media (prefers-reduced-motion:reduce){.g-row.low .g-bar.main{animation:none}}
.legend{font-size:11px;font-weight:800;color:var(--d-sub);display:flex;gap:8px;align-items:center;flex-wrap:wrap}
.legend i{display:inline-block;width:11px;height:11px;border-radius:3px;vertical-align:-1px;margin-right:3px}

/* 도넛 */
.donut-wrap{display:flex;align-items:center;gap:14px;flex-wrap:wrap;justify-content:center}
.donut-svg{width:170px;height:170px;flex:none}
.donut-legend{flex:1;min-width:140px;display:flex;flex-direction:column;gap:6px}
.donut-legend div{display:flex;align-items:center;gap:7px;font-size:13px;font-weight:900}
.donut-legend i{width:12px;height:12px;border-radius:4px;flex:none}
.donut-legend span{margin-left:auto;color:var(--d-sub);font-weight:800}

/* 선입선출 */
.fifo{display:flex;align-items:center;gap:10px;padding:9px 11px;border-radius:16px;background:var(--bad-bg);border:1.5px solid var(--bad-bd);margin-bottom:7px}
.fifo.mid{background:var(--warn-bg);border-color:var(--warn-bd)}
.fifo-age{flex:none;font-size:13px;font-weight:900;color:#fff;background:var(--bad);border-radius:12px;padding:6px 9px;text-align:center;line-height:1.15}
body.dark .fifo-age{color:#1b1e25}
.fifo.mid .fifo-age{background:var(--warn)}
.fifo-main{flex:1;min-width:0;font-size:13px;font-weight:800;line-height:1.4}
.fifo-main b{font-size:15px}
.fifo-qty{flex:none;font-size:17px;font-weight:900}

/* 승인 카드 */
.wi{border-radius:18px;padding:10px 12px;margin-bottom:8px}
.wi.wait{background:var(--warn-bg);border:2px dashed var(--warn-bd)}
.wi.ok{background:var(--ok-bg);border:2px solid var(--ok-bd)}
.wi-top{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
.wi-tag{font-size:11.5px;font-weight:900;padding:2px 9px;border-radius:99px;white-space:nowrap}
.wi-tag.out{background:#d3e3fd;color:#0842a0}.wi-tag.in{background:#c4eed0;color:#0b4a1f}
.wi-name{font-size:15px;font-weight:900;flex:1;min-width:0;word-break:keep-all}
.wi-items{font-size:12.5px;font-weight:800;margin:5px 0;line-height:1.55;opacity:.9}
.wi-foot{display:flex;justify-content:space-between;align-items:center;gap:6px;font-size:11.5px;color:var(--d-sub);font-weight:800;flex-wrap:wrap}
.wi-btn{border:none;border-radius:99px;padding:10px 18px;font-weight:900;font-size:14px;cursor:pointer;font-family:var(--font)}
.wi-btn.ok{background:#146c2e;color:#fff}
.wi-btn.undo{background:var(--d-card);color:var(--d-sub);border:1px solid var(--d-line);padding:6px 12px;font-size:12px}

/* 상세 표 (PC) */
.filters{display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-bottom:10px}
.filters input,.filters select{padding:8px 12px;font-size:13px;border-radius:99px;border:1.5px solid var(--d-line);background:var(--d-card);color:var(--d-fg);font-family:var(--font);font-weight:800}
.filters input[type=search]{flex:1;min-width:150px}
.tbl-wrap{overflow:auto;max-height:520px;border:1px solid var(--d-line);border-radius:16px}
.tbl{width:100%;border-collapse:collapse;font-size:13px}
.tbl th{position:sticky;top:0;background:var(--d-soft);color:var(--d-fg);font-weight:900;padding:9px 8px;text-align:left;white-space:nowrap;font-size:12.5px;z-index:1}
.tbl td{padding:8px;border-top:1px solid var(--d-line);vertical-align:top;font-weight:700}
.tbl td.num{text-align:right;font-weight:900;white-space:nowrap}
.tbl tr.st-wait td{background:var(--warn-bg)}
.tbl tfoot td{font-weight:900;background:var(--d-soft);position:sticky;bottom:0}
.excel-btn{background:#1e8e3e!important;color:#fff!important}

.tool-row{display:grid;grid-template-columns:repeat(2,1fr);gap:6px}
.tool-row button{border:none;border-radius:99px;padding:12px 4px;font-size:13px;font-weight:900;cursor:pointer;background:var(--d-soft);color:var(--d-fg);font-family:var(--font)}
.etc-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:6px}
.etc-item{background:var(--d-soft);border-radius:14px;padding:8px 6px;text-align:center;font-size:12px;font-weight:900;word-break:keep-all}
.etc-item b{display:block;font-size:16px;margin-top:2px}

/* 화면 크기별 */
.pc-only{display:none}
@media (max-width:639px){ .phone-hide{display:none!important} }
@media (min-width:640px){
  .kpi-row{grid-template-columns:repeat(4,1fr)} .kpi.total,.kpi.wait{grid-column:auto}
  .quick-row{grid-template-columns:repeat(2,minmax(0,240px));justify-content:end}
  .quick-row a{min-height:46px;font-size:15px}
  .dash-grid{display:grid;grid-template-columns:1fr 1fr;gap:12px;align-items:start}
  .tool-row{grid-template-columns:repeat(4,1fr)}
}
@media (min-width:1024px){
  .pc-only{display:block}
  .phone-only{display:none!important}
  .dash-grid{grid-template-columns:1.5fr 1fr 1fr}
  .dash-grid.two{grid-template-columns:1fr 1fr}
  .kpi b{font-size:30px}
}

/* ===== 📺 전광판 (?mode=tv): 다크 고정 · 스크롤 없음 ===== */
#tvView{display:none}
body.tv{overflow:hidden;padding:0!important}
body.tv .nv,body.tv #appView,body.tv .to-top{display:none!important}
body.tv #tvView{display:grid;position:fixed;inset:0;grid-template-rows:auto auto 1fr auto;gap:1.1vh;padding:1.4vh 1.4vw 0;background:#0b0d12;color:#e8eaed;font-family:var(--font)}
.tv-top{display:flex;align-items:center;gap:1vw}
.tv-top h1{margin:0;font-size:clamp(18px,2.2vw,46px);font-weight:900;flex:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.tv-clock{font-size:clamp(18px,2.4vw,52px);font-weight:900;font-variant-numeric:tabular-nums}
.tv-live{font-size:clamp(11px,1vw,20px);font-weight:900;padding:.4vh .8vw;border-radius:99px;background:#15291c;color:#81c995;white-space:nowrap}
.tv-live.off{background:#3a1c1a;color:#f28b82}
.tv-mini{border:none;background:#1b1e25;color:#9aa0a6;border-radius:99px;font-size:clamp(11px,.9vw,18px);padding:.5vh .8vw;cursor:pointer;font-family:var(--font);opacity:.6}
.tv-kpis{display:grid;grid-template-columns:1.3fr 1fr 1fr .8fr;gap:1vw}
.tv-kpi{border-radius:1.4vw;padding:1.3vh 1.3vw;min-width:0}
.tv-kpi small{display:block;font-size:clamp(13px,1.3vw,28px);font-weight:900;opacity:.85}
.tv-kpi b{display:block;font-size:clamp(28px,4.6vw,100px);font-weight:900;line-height:1.1;white-space:nowrap}
.tv-kpi b em{font-style:normal;font-size:.45em;opacity:.8;margin-left:.2vw}
.tv-kpi .kpi-sub{font-size:clamp(12px,1.15vw,26px);font-weight:800;opacity:.9;margin-top:.9vh}
.tv-kpi .prog{height:1vh;min-height:6px;border-radius:99px;background:rgba(255,255,255,.12);margin-top:.8vh;overflow:hidden}
.tv-kpi .prog i{display:block;height:100%;background:currentColor;border-radius:99px;transition:width .6s}
.tv-kpi.total{background:#2a2340;color:#e8def8}.tv-kpi.in{background:#15291c;color:#a8dab5}.tv-kpi.out{background:#172238;color:#a8c7fa}.tv-kpi.wait{background:#33290f;color:#fdd663}
.tv-main{display:grid;grid-template-columns:1.65fr 1fr;gap:1vw;min-height:0}
.tv-panel{background:#16181d;border-radius:1.4vw;padding:1.4vh 1.3vw;min-height:0;overflow:hidden;display:flex;flex-direction:column}
.tv-panel h2{margin:0 0 1vh;font-size:clamp(15px,1.5vw,32px);font-weight:900;display:flex;justify-content:space-between;align-items:center;gap:1vw}
.tv-panel h2 small{font-size:.6em;color:#9aa0a6}
.tv-gauges{flex:1;display:grid;grid-auto-rows:1fr;gap:.8vh;min-height:0}
.tv-g{display:grid;grid-template-columns:minmax(0,9vw) 1fr auto;align-items:center;gap:1vw;min-height:0}
.tv-g .g-name{font-size:clamp(16px,2vw,44px)}
.tv-g .g-dot{width:1.2vw;height:1.2vw;min-width:12px;min-height:12px}
.tv-g .g-track{height:min(5.5vh,60%);min-height:16px;background:#262a33}
.tv-g .g-val{font-size:clamp(22px,3.3vw,76px);min-width:13vw;text-align:right}
.tv-g .g-val small{color:#9aa0a6}
.tv-g.low .g-val{color:#f28b82}
.tv-g.low .g-bar.main{animation:blink 1s steps(2,start) infinite}
.tv-side{display:grid;grid-template-rows:1fr 1fr;gap:1vw;min-height:0}
.tv-list{flex:1;display:flex;flex-direction:column;gap:.8vh;min-height:0;overflow:hidden}
.tv-item{display:flex;align-items:center;gap:.8vw;padding:1vh .9vw;border-radius:1vw;font-size:clamp(13px,1.25vw,28px);font-weight:900;min-width:0}
.tv-item .t-age{flex:none;border-radius:.7vw;padding:.4vh .6vw;color:#1b1e25;font-size:.85em}
.tv-item .t-main{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.tv-item .t-qty{flex:none}
.tv-item.bad{background:#3a1c1a}.tv-item.bad .t-age{background:#f28b82}
.tv-item.mid{background:#33290f}.tv-item.mid .t-age{background:#fdd663}
.tv-item.wait{background:#262a33;border:2px dashed #a8790a}
.tv-ok-empty{color:#81c995;font-size:clamp(14px,1.3vw,28px);font-weight:900;text-align:center;margin:auto}
.tv-ticker{overflow:hidden;white-space:nowrap;background:#16181d;border-top:2px solid #2d323c;margin:0 -1.4vw;padding:1vh 0;font-size:clamp(15px,1.6vw,36px);font-weight:900}
.tv-ticker span{display:inline-block;padding-left:100%;animation:ticker linear infinite}
@keyframes ticker{to{transform:translateX(-100%)}}
'''

html = f'''<!doctype html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>계란 재고 대시보드</title>
<meta name="claude:viewport-fit-sides" content="cover">
<meta name="theme-color" content="#ffffff">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Noto+Sans+KR:wght@400;500;700;900&display=swap">
<script>/* 깜빡임 방지: 테마·전광판 먼저 적용 */(function(){{try{{var tv=/[?&]mode=tv\\b/.test(location.search);var th=localStorage.getItem('egg_theme');document.documentElement.className=(tv||th==='dark')?'pre-dark':'';}}catch(e){{}}}})();</script>
<style>
{css}{dash_css}{shared_css}
html.pre-dark,html.pre-dark body{{background:#0f1115}}
</style>
</head>
<body>

{login_html}
<!-- ===== 일반 화면 (폰·PC) ===== -->
<header class="nv">
  <div class="nv-top">
    <div class="nv-logo">{logo}</div>
    <div class="nv-search"><span id="stkClock" class="stk-clock">📦 재고 현황</span></div>
    <button type="button" class="nv-ico" id="themeBtn" onclick="toggleTheme()" aria-label="다크/라이트 전환">🌙</button>
    <button type="button" class="nv-ico" onclick="location.href='?mode=tv'" aria-label="전광판 모드">📺</button>
    <button type="button" class="nv-ico admin-only" onclick="openReport('stock')" aria-label="인쇄·PDF·엑셀">🖨️</button>
    <button type="button" class="nv-ico" onclick="openAccountMenu()" aria-label="계정">👤</button>
  </div>
  <nav class="nv-menu" aria-label="현재 위치">
    <a class="nv-m" href="egg-out.html">🚚 출고</a>
    <a class="nv-m" href="egg-check.html">🔍 검수</a>
    <a class="nv-m" href="egg-in.html">📥 입고</a>
    <button type="button" class="nv-m active-stock">📦 재고</button>
  </nav>
</header>

<div id="appView" class="dash">
  <div class="kpi-row" id="kpiRow"></div>
  <div class="quick-row">
    <a class="q-in" href="egg-in.html">📥 입고 등록</a>
    <a class="q-out" href="egg-out.html">🚚 출고 등록</a>
  </div>
  <button type="button" class="rp-open" onclick="openRpt()">RP_ICON 출고 현황 크게 보기 <small>계란별 · 파레트 · 거래처별</small></button>
  <div class="dash-grid">
    <div class="d-card">
      <div class="d-title"><span>📊 품목별 재고 게이지</span><span class="legend"><span><i style="background:#1e8e3e"></i>충분</span><span><i style="background:#f9ab00"></i>주의</span><span><i style="background:#d93025"></i>부족</span><span><i style="background:repeating-linear-gradient(45deg,#f9ab00 0 3px,#fde293 3px 6px)"></i>승인대기</span></span></div>
      <div id="gauges"></div>
    </div>
    <div>
      <div class="d-card">
        <div class="d-title"><span>🥚 우선 출고 필요 (선입선출)</span><small id="fifoRule"></small></div>
        <div id="fifoList"></div>
      </div>
      <div class="d-card phone-hide">
        <div class="d-title"><span>🍩 재고 비율</span></div>
        <div id="donut"></div>
      </div>
    </div>
    <div class="d-card">
      <div class="d-title"><span>⏳ 승인 대기 <span id="waitCnt"></span></span><button type="button" class="pill-btn admin-only" style="background:var(--warn-bg);color:var(--warn)" onclick="approveAll()">✅ 모두 승인</button></div>
      <div id="waitList"></div>
    </div>
  </div>

  <div class="d-card pc-only">
    <div class="d-title"><span>📋 입출고 상세 내역</span><button type="button" class="pill-btn excel-btn" onclick="downloadExcel()">📥 엑셀 다운로드</button></div>
    <div class="filters">
      <input type="date" id="fFrom" onchange="renderTable()"> ~ <input type="date" id="fTo" onchange="renderTable()">
      <select id="fMode" onchange="renderTable()"><option value="">입고+출고</option><option value="in">📥 입고</option><option value="out">🚚 출고</option></select>
      <select id="fState" onchange="renderTable()"><option value="">전체 상태</option><option value="wait">⏳ 승인대기</option><option value="ok">✅ 승인</option></select>
      <input type="search" id="fQ" placeholder="🔍 거래처·농가·차량·품목 검색" oninput="renderTable()">
      <button type="button" class="pill-btn" onclick="setRange(0)">오늘</button><button type="button" class="pill-btn" onclick="setRange(6)">7일</button><button type="button" class="pill-btn" onclick="setRange(29)">30일</button>
    </div>
    <div class="tbl-wrap"><table class="tbl"><thead><tr><th>일시</th><th>구분</th><th>거래처·농가</th><th>품목 내역</th><th style="text-align:right">판 환산</th><th>상태</th><th class="admin-only">처리</th></tr></thead><tbody id="tblBody"></tbody><tfoot id="tblFoot"></tfoot></table></div>
  </div>

  <div class="dash-grid two">
    <div class="d-card phone-only">
      <div class="d-title"><span>✅ 최근 승인</span></div>
      <div id="okList"></div>
    </div>
    <div class="d-card">
      <div class="d-title"><span>🥚 재고 외 출고 품목</span><small>승인된 출고 누적 · 개수</small></div>
      <div id="etcList"></div>
    </div>
    <div class="d-card admin-only">
      <div class="d-title"><span>🛠️ 관리자 도구</span></div>
      <div class="tool-row">
        <button type="button" onclick="openMenuEditor('out')">🧺 출고 품목</button>
        <button type="button" onclick="openMenuEditor('in')">🧺 입고 품목</button>
        <button type="button" onclick="openSettings()">🚦 안전재고·선입선출</button>
        <button type="button" onclick="openAdjust()">⚖️ 재고 맞추기</button>
      </div>
      <div style="font-size:11.5px;color:var(--d-sub);font-weight:800;margin:10px 0 6px">⚖️ 재고 맞추기 기록</div>
      <div id="adjList"></div>
    </div>
  </div>
</div>

<!-- ===== 📺 전광판 화면 (?mode=tv) ===== -->
<div id="tvView" aria-live="polite">
  <div class="tv-top">
    <div class="nv-logo" style="width:3.2vw;height:3.2vw;min-width:34px;min-height:34px">{logo}</div>
    <h1>🥚 계란 재고 현황</h1>
    <span class="tv-live" id="tvLive">● 실시간</span>
    <span class="tv-clock" id="tvClock">--:--</span>
    <button type="button" class="tv-mini" onclick="tvFull()">⛶</button>
    <button type="button" class="tv-mini" onclick="location.href=location.pathname">✕</button>
  </div>
  <div class="tv-kpis" id="tvKpis"></div>
  <div class="tv-main">
    <div class="tv-panel"><h2><span>📊 품목별 재고</span><small id="tvUnit">단위: 판(30알)</small></h2><div class="tv-gauges" id="tvGauges"></div></div>
    <div class="tv-side">
      <div class="tv-panel"><h2><span>🥚 우선 출고 필요</span><small id="tvFifoRule"></small></h2><div class="tv-list" id="tvFifo"></div></div>
      <div class="tv-panel"><h2><span>⏳ 승인 대기</span><small id="tvWaitCnt"></small></h2><div class="tv-list" id="tvWait"></div></div>
    </div>
  </div>
  <div class="tv-ticker"><span id="tvTicker"></span></div>
</div>

{shared_html}<div id="customDialogModal" class="modal" style="z-index:2000">
  <div class="modal-content" style="max-width:380px">
    <div class="custom-dialog-box">
      <div id="customDialogMsg" class="custom-dialog-msg">알림</div>
      <div class="custom-dialog-btns" id="customDialogBtns"></div>
    </div>
  </div>
</div>
<div id="toast"></div>
<div id="printArea"></div>

<script>
{helpers}
/* ===== 데이터 (출고·입고 품목 기본값) ===== */
{menu}const MODES=['out','in'];
const S={{out:{{saved:[]}},in:{{saved:[]}}}};
let vehicles=[],ADJ=[],SET={{safety:{{}},fifoDays:3}};

{dialogs}
{login_js}
{server_js}
{shared_js}
''' + open(SP + '/dash.js', encoding='utf-8').read() + '''
</script>
</body></html>
'''
html = html.replace('RP_ICON', svg('<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 9h10M7 13h10M7 17h6"/>')).replace('<div id="customDialogModal"', open(SP + '/preview.html', encoding='utf-8').read() + '<div id="customDialogModal"', 1)
html = html.replace('</style>', open(SP + '/preview.css', encoding='utf-8').read() + '</style>', 1)
html = html.replace('\ninitDash();initAuth();', '\n' + open(SP + '/preview.js', encoding='utf-8').read() + '\ninitDash();initAuth();', 1)
open(dst, 'w', encoding='utf-8').write(html)
open(SP + '/dash.css', 'w', encoding='utf-8').write(dash_css)
print('dashboard ok', len(html))

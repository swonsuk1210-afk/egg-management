"""출고 검수 화면(egg-check.html)"""
import sys
orig_path, out_built, dst, SP = sys.argv[1:5]
orig = open(orig_path, encoding='utf-8').read(); built = open(out_built, encoding='utf-8').read()
def between(s, a, b, inc_a=True):
    i = s.index(a); j = s.index(b, i); return s[i if inc_a else i + len(a):j]
css = between(orig, '<style>\n', '</style>', inc_a=False)
helpers = between(orig, '/* ===== 공통 도우미 ===== */', '/* ===== 데이터')
menu = between(orig, 'const MENU={', '\nconst LB=') + '\n'
dialogs = between(orig, '/* ===== 대화상자 ===== */', '/* ===== 백업/복원')
login_html = between(built, '<!-- 로그인 (직원·관리자) -->', '<!-- 헤더')
login_js = between(built, '/* ===== 로그인 (직원·관리자) ===== */', '/* ===== 서버 저장')
server_js = between(built, '/* ===== 서버 저장', '/* ===== 품목 설정')
logo = between(orig, '<div class="nv-logo">', '</div>\n    <div class="nv-search">', inc_a=False)
rd = lambda f: open(SP + '/' + f, encoding='utf-8').read()
html = f'''<!doctype html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>출고 검수</title>
<meta name="theme-color" content="#ffffff">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Noto+Sans+KR:wght@400;500;700;900&display=swap">
<script>(function(){{try{{if(localStorage.getItem('egg_theme')==='dark')document.documentElement.className='pre-dark';}}catch(e){{}}}})();</script>
<style>
{css}{rd('dash.css')}{rd('shared.css')}{rd('report.css')}{rd('check.css')}
html.pre-dark,html.pre-dark body{{background:#0f1115}}
</style>
</head>
<body>

{login_html}
<header class="nv">
  <div class="nv-top">
    <div class="nv-logo">{logo}</div>
    <div class="nv-search"><span id="stkClock" class="stk-clock">🔍 출고 검수</span></div>
    <button type="button" class="nv-ico" id="themeBtn" onclick="toggleTheme()" aria-label="다크/라이트 전환">🌙</button>
    <button type="button" class="nv-ico admin-only" onclick="openReport('check')" aria-label="인쇄·PDF·엑셀">🖨️</button>
    <button type="button" class="nv-ico" onclick="openAccountMenu()" aria-label="계정">👤</button>
  </div>
  <nav class="nv-menu" aria-label="현재 위치">
    <a class="nv-m" href="egg-out.html">🚚 출고</a>
    <button type="button" class="nv-m active-check">🔍 검수</button>
    <a class="nv-m" href="egg-in.html">📥 입고</a>
    <a class="nv-m" href="egg-stock.html">📦 재고</a>
  </nav>
</header>

<div id="appView" class="dash">
  <div class="kpi-row" id="ckKpi"></div>
  <div class="filter-chips">
    <button type="button" class="chip" data-f="todo" onclick="setFilter('todo')">⏳ 검수 전 <b id="ckCountTodo">0</b></button>
    <button type="button" class="chip" data-f="done" onclick="setFilter('done')">✅ 검수 완료</button>
    <button type="button" class="chip" data-f="all" onclick="setFilter('all')">전체</button>
    <input type="date" id="cDate" class="chip-date" onchange="renderCheck()" aria-label="출고 날짜">
  </div>
  <div class="ck-list" id="ckList"></div>
</div>

<!-- 검수 창 -->
<div id="insModal" class="modal">
  <div class="modal-content" style="max-width:520px">
    <div class="qty-modal-title" id="insTitle" style="margin-bottom:2px">🔍 검수</div>
    <div id="insSub" style="text-align:center;font-size:12px;color:var(--d-sub);font-weight:800;margin-bottom:10px"></div>
    <button type="button" class="pill-btn" style="width:100%;margin-bottom:8px;background:var(--ok-bg);color:var(--ok);padding:13px;font-size:14px" onclick="insAllOk()">✔ 모두 주문대로 실었음</button>
    <div id="insRows"></div>
    <div id="insDiff"></div>
    <div class="ins-sec">품질 확인</div>
    <div id="insChecks"></div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-top:10px">
      <div><label class="field-label">🥚 파란 (깨진 알 수)</label><input type="number" inputmode="numeric" min="0" id="insBroken" class="client-input" style="width:100%" placeholder="0"></div>
      <div><label class="field-label">👤 검수자 이름 (필수)</label><input type="text" id="insWho" class="client-input" style="width:100%" placeholder="예: 김기사"></div>
    </div>
    <input type="text" id="insNote" class="client-input" style="width:100%;margin-top:6px" placeholder="📝 메모 (예: 특란 2판 다음 차로)">
    <div class="modal-btn-group">
      <button type="button" class="modal-confirm-btn" style="background:#64748b;flex:.6" onclick="closeInspect()">취소</button>
      <button type="button" class="modal-confirm-btn" id="insDoneBtn" style="background:#1e8e3e" onclick="submitInspect()">✅ 검수 완료</button>
    </div>
  </div>
</div>

<div id="customDialogModal" class="modal" style="z-index:2000">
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
{menu}const MODES=['out','in'];
const S={{out:{{saved:[]}},in:{{saved:[]}}}};
let vehicles=[];
{dialogs}
{login_js}
{server_js}
{rd('shared.js')}
{rd('report.js')}
{rd('check.js')}
</script>
</body></html>
'''
open(dst, 'w', encoding='utf-8').write(html)
print('check ok', len(html))

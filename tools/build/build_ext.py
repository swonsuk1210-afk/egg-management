"""차량(car) · 입고농장(partner) · 산란예측(farm) 화면을 입출고 시스템에 맞추기"""
import sys,re
src, dst, page, SP = sys.argv[1:5]
sys.path.insert(0, SP)
from icons import ICON
s = open(src, encoding='utf-8').read()
def rep(old, new, count=1, regex=False):
    global s
    if regex:
        s2, n = re.subn(old, new, s, flags=re.S)
        if n != count: raise SystemExit(f"[{page}] regex {n}: {old[:60]}")
        s = s2; return
    n = s.count(old)
    if n != count: raise SystemExit(f"[{page}] expected {count} got {n}: {old[:80]!r}")
    s = s.replace(old, new)
ACC = {'car': ('#6941C6', '#F4F3FF', '#53389E'), 'partner': ('#047857', '#ECFDF3', '#054F31'), 'farm': ('#B54708', '#FFFAEB', '#7A2E0E')}[page]
NAV = [('egg-out.html','출고'),('egg-check.html','검수'),('egg-in.html','입고'),('egg-stock.html','재고'),('car.html','차량'),('partner.html','입고농장'),('farm.html','산란 예측')]
me = page + '.html'
nav = '<nav class="nv-menu" aria-label="메뉴">\n' + '\n'.join(
    (f'    <span class="nv-m on"{" id=\"tabCar\"" if page=="car" else ""} aria-current="page">{l}</span>' if h == me else f'    <a class="nv-m" href="{h}">{l}</a>') for h, l in NAV) + '\n  </nav>'
rep(r'<nav class="nv-menu" aria-label="메뉴">.*?</nav>', nav.replace('\\', '\\\\'), regex=True)
rep('<html lang="ko">', '<html lang="ko" data-theme="light">')
rep('<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Noto+Sans+KR:wght@400;500;700;900&display=swap">',
    '<link rel="preload" href="fonts/Pretendard-Medium.woff2" as="font" type="font/woff2" crossorigin>\n<link rel="preload" href="fonts/Pretendard-Bold.woff2" as="font" type="font/woff2" crossorigin>')
rep('aria-label="검색" onclick="document.getElementById(\'' , 'aria-label="검색" data-x="1" onclick="document.getElementById(\'')
s = re.sub(r'(<button type="button" class="nv-go"[^>]*>)🔍(</button>)', lambda m: m.group(1) + ICON['search'] + m.group(2), s, count=1)
rep('<a href="index.html" id="dockHome">🏠 입출고 화면</a>', '<a href="egg-stock.html" id="dockHome">입출고 화면으로</a>')
s = re.sub(r'(<div class="sec-banner"><span>)<svg class="ico-basket".*?</svg>\s*', r'\1', s, count=1, flags=re.S)
css = open(SP + '/ext.css', encoding='utf-8').read() + open(SP + '/shell.css', encoding='utf-8').read()
css += f':root{{--pri:{ACC[0]}!important;--pri-fg:#fff!important;--pri-soft:{ACC[1]}!important;--pri-dk:{ACC[2]}!important}}\n.dock button{{background:{ACC[0]}!important;color:#fff!important}}\n'
i = s.rindex('</style>'); s = s[:i] + css + s[i:]
if page in ('car', 'partner'):
    # 입출고 로그인 그대로 쓰기 (같은 탭에서 들어오면 비밀번호를 다시 묻지 않음)
    rep("PKEY='egg_car_pass'", "PKEY='egg_car_pass';\nlet EGG_TOK=(()=>{try{return localStorage.getItem('egg_token')||''}catch(e){return ''}})()")
    rep("...(pass?{'X-Car-Pass':pass}:{})}", "...(pass?{'X-Car-Pass':pass}:{}),...(EGG_TOK?{'X-Egg-Token':EGG_TOK}:{})}")
    rep("    if(pass){try{role=(await api('whoami')).role;}catch(e){if(e.auth){pass='';lsSet(PKEY,'');}role='viewer';}}",
        "    if(pass||EGG_TOK){try{role=(await api('whoami')).role;}catch(e){if(e.auth){pass='';lsSet(PKEY,'');EGG_TOK='';}role='viewer';}}")
    rep("function logout(){pass='';", "function logout(){if(window.eggLogoutToGuest&&EGG_TOK){eggLogoutToGuest();return;}EGG_TOK='';pass='';")
    # 기록하려면 로그인 → 입출고와 같은 로그인 창 (예전 차량 번호 대신)
    rep("function askPass(m){", "function askPass(m){if(window.eggLogin&&location.protocol!=='file:'){eggLogin('기록하려면 로그인해 주세요',()=>location.reload());return;}")
    s = re.sub(r'(<p class="hint">보기는 로그인 없이 됩니다\.[^<]*<br>)', lambda m: m.group(1) + '• <b>입출고에 로그인한 상태</b>로 들어오면 자동으로 됩니다<br>', s, count=1)
js = open(SP + '/design.js', encoding='utf-8').read() + open(SP + '/shell.js', encoding='utf-8').read()
if page == 'farm':
    js = open(SP + '/farm_server.js', encoding='utf-8').read() + js
    css_ro = 'body.farm-ro .wrap input{pointer-events:none;background:transparent!important}\nbody.farm-ro #addHouse,body.farm-ro [data-del],body.farm-ro #applyCalib,body.farm-ro .dock{display:none!important}\n'
    i = s.rindex('</style>'); s = s[:i] + css_ro + s[i:]
i = s.rindex('</script>'); s = s[:i] + '\n' + js + '\n' + s[i:]
open(dst, 'w', encoding='utf-8').write(s)
print(page, 'ext ok', len(s))

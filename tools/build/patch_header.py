"""헤더 정리: 컬러 이모지 → 깔끔한 선 아이콘, 차분한 업무용 디자인 / 장바구니 → 1톤 트럭"""
import sys
sys.path.insert(0, sys.argv[3])
from icons import ICON
path, page = sys.argv[1], sys.argv[2]
s = open(path, encoding='utf-8').read()
def rep(old, new, count=1):
    global s
    n = s.count(old)
    if n != count: raise SystemExit(f"[hdr {page}] expected {count} got {n}: {old[:80]!r}")
    s = s.replace(old, new)
rep('aria-label="계정">👤</button>', 'aria-label="계정">' + ICON['user'] + '</button>')
rep('aria-label="인쇄·PDF·엑셀">🖨️</button>', 'aria-label="인쇄·PDF·엑셀">' + ICON['printer'] + '</button>')
if page in ('out', 'in'):
    rep('aria-label="오더창 설정">⚙️</button>', 'aria-label="오더창 설정">' + ICON['sliders'] + '</button>')
    rep('aria-label="백업·복원">💾</button>', 'aria-label="백업·복원">' + ICON['save'] + '</button>')
    rep('aria-label="검색">🔍</button>', 'aria-label="검색">' + ICON['search'] + '</button>')
    rep('placeholder="이름·차량 검색"', 'placeholder="' + ('거래처·차량' if page == 'out' else '농가 이름') + '"')
    # 오더창: 장바구니 → 1톤 트럭
    rep('<span style="font-size:20px;line-height:1">🛒</span>', '<span class="fab-truck">' + ICON['truck'] + '</span>')
    rep("opt('fab','2. 우측 하단 장바구니 버튼','둥근 🛒 버튼만 표시')", "opt('fab','2. 우측 하단 트럭 버튼','둥근 1톤 트럭 버튼만 표시')")
if page in ('stock', 'check'):
    rep('aria-label="다크/라이트 전환">🌙</button>', 'aria-label="다크/라이트 전환">' + ICON['moon'] + '</button>')
if page == 'stock':
    rep('aria-label="전광판 모드">📺</button>', 'aria-label="전광판 모드">' + ICON['monitor'] + '</button>')
    rep(">📦 재고 현황</span>", ">재고 현황</span>")
if page == 'check':
    rep(">🔍 출고 검수</span>", ">출고 검수</span>")
# 테마 버튼 아이콘 (JS)
s = s.replace("const HDR_ICON={};", "const HDR_ICON={sun:" + repr(ICON['sun']) + ",moon:" + repr(ICON['moon']) + "};")
# 업무용 디자인: 글꼴·스타일(맨 마지막) + 이모지 정리 스크립트(맨 마지막)
SP=sys.argv[3]
rep('<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Noto+Sans+KR:wght@400;500;700;900&display=swap">\n', '<link rel="preload" href="fonts/Pretendard-Medium.woff2" as="font" type="font/woff2" crossorigin>\n<link rel="preload" href="fonts/Pretendard-Bold.woff2" as="font" type="font/woff2" crossorigin>\n')
i=s.rindex('</style>'); s=s[:i]+open(SP+'/design.css',encoding='utf-8').read()+open(SP+'/shell.css',encoding='utf-8').read()+s[i:]
i=s.rindex('</script>'); s=s[:i]+'\n'+open(SP+'/design.js',encoding='utf-8').read()+'\n'+open(SP+'/shell.js',encoding='utf-8').read()+'\n'+s[i:]
open(path, 'w', encoding='utf-8').write(s)
print(page, 'header+design ok')

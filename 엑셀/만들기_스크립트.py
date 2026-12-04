import datetime as dt, sys
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.worksheet.datavalidation import DataValidation
from openpyxl.utils import get_column_letter as L

OUT = sys.argv[1]
N = 500            # 입력 줄 끝
H, S = 5, 6        # 머리글 줄, 데이터 시작 줄
F = "맑은 고딕"
thin = Side(style="thin", color="D9D9D9")
BOX = Border(left=thin, right=thin, top=thin, bottom=thin)
fill = lambda c: PatternFill("solid", fgColor=c)
HEAD, NOTE, SAMPLE, AUTO = fill("C8812A"), fill("FFF4D6"), fill("E8F1FB"), fill("F2F2F2")
D = lambda s: dt.date.fromisoformat(s)
R = lambda c: f"${c}${S}:${c}${N}"            # 고정 범위
X = lambda sh, c: f"'{sh}'!${c}${S}:${c}${N}"  # 다른 시트 범위

wb = Workbook()
ws0 = wb.active; ws0.title = "📖사용법"
DV_CLIENT = f"='거래처'!$A${S}:$A$300"
DV_ITEM = f"='단가표'!$A${S}:$A$100"

def sheet(name, title, desc, cols, samples, rows_with_formula=N, how="노란 칸 설명대로 흰 칸에 입력 → 회색 칸은 자동 계산 (지우지 마세요)"):
    """cols: (머리글, 너비, 수식 or None, 형식, 목록)"""
    ws = wb.create_sheet(name)
    ws["A1"] = title; ws["A1"].font = Font(name=F, size=16, bold=True, color="7A4A12")
    for r, t in ((2, "📌 " + desc), (3, "✍️ " + how)):
        ws.cell(r, 1, t).font = Font(name=F, size=10, color="5A4A2A")
        ws.merge_cells(start_row=r, end_row=r, start_column=1, end_column=len(cols))
        for c in range(1, len(cols) + 1): ws.cell(r, c).fill = NOTE
    ws.cell(4, 1, "🔵 파란 줄 = 사용 예시 (보고 따라 쓰고, 다 알았으면 지워도 돼요)").font = Font(name=F, size=9, italic=True, color="2F6DB3")
    for i, (h, w, f, fmt, dv) in enumerate(cols, 1):
        c = ws.cell(H, i, h); c.fill = HEAD; c.font = Font(name=F, bold=True, color="FFFFFF")
        c.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True); c.border = BOX
        ws.column_dimensions[L(i)].width = w
        if dv:
            v = DataValidation(type="list", formula1=dv, allow_blank=True, showErrorMessage=True, errorStyle="warning",
                               error="목록에 없는 이름이에요. 그래도 쓸까요?", errorTitle="확인")
            ws.add_data_validation(v); v.add(f"{L(i)}{S}:{L(i)}{N}")
    ws.row_dimensions[H].height = 30
    for r in range(S, rows_with_formula + 1):
        smp = samples[r - S] if r - S < len(samples) else None
        for i, (h, w, f, fmt, dv) in enumerate(cols, 1):
            c = ws.cell(r, i)
            if f: c.value = f.replace("{r}", str(r)); c.fill = AUTO
            elif smp is not None and smp[i - 1] is not None: c.value = smp[i - 1]
            if smp is not None: c.fill = SAMPLE; c.font = Font(name=F, color="2F6DB3")
            else: c.font = Font(name=F)
            if fmt: c.number_format = fmt
            if r < S + 40 or f: c.border = BOX
    ws.freeze_panes = f"A{S}"
    ws.sheet_view.zoomScale = 110
    return ws

W, DATE, Q = "#,##0", "yyyy-mm-dd", "#,##0"

# ① 단가표 (기준 목록)
sheet("단가표", "🏷️ 단가표 (품목 목록)", "모든 시트의 품목 목록과 단가가 여기서 나와요. 값이 바뀌면 여기만 고치면 돼요.",
      [("품목", 14, None, None, None), ("규격", 10, None, None, None), ("판당 기준가(원)", 14, None, W, None),
       ("알 1개 가격", 12, '=IF(C{r}="","",C{r}/IFERROR(VALUE(SUBSTITUTE(B{r},"구","")),30))', W, None),
       ("적용일", 12, None, DATE, None), ("비고", 24, None, None, None)],
      [("왕란30구", "30구", 7500, None, D("2026-12-01"), "예시 단가"), ("특란30구", "30구", 6900, None, D("2026-12-01"), None),
       ("대란30구", "30구", 6300, None, D("2026-12-01"), None), ("중란30구", "30구", 5700, None, D("2026-12-01"), None),
       ("특란10구", "10구", 2600, None, D("2026-12-01"), "소포장")], rows_with_formula=100)

# ② 거래처
sheet("거래처", "🏢 거래처 목록", "출고·입금·명세서의 거래처 목록이 여기서 나와요. 판당 조정에 -300 넣으면 그 거래처는 300원 싸게 계산돼요.",
      [("거래처명", 16, None, None, None), ("대표자", 10, None, None, None), ("연락처", 15, None, None, None),
       ("주소", 28, None, None, None), ("결제조건", 12, None, None, '"현금,월말,익월10일,익월15일,익월말"'),
       ("판당 단가조정(원)", 12, None, W, None), ("사업자번호", 15, None, None, None), ("비고", 20, None, None, None)],
      [("Q마트 본점", "김사장", "010-1234-5678", "경기 ○○시 ○○로 12", "월말", 0, "123-45-67890", "매일 오전 배송"),
       ("행복식당", "이대표", "010-2222-3333", "경기 ○○시 △△길 5", "현금", -300, None, "대량 할인")], rows_with_formula=300)

# ③ 출고
sheet("출고", "🚚 출고 기록 (판매)", "하루 출고를 한 줄씩 적어요. 단가는 단가표 + 거래처 조정으로 자동, 직접 쓰면 그 값이 우선이에요.",
      [("날짜", 12, None, DATE, None), ("거래처", 16, None, None, DV_CLIENT), ("품목", 13, None, None, DV_ITEM),
       ("수량(판)", 10, None, Q, None), ("단가(자동)", 12,
        '=IF(OR(B{r}="",C{r}=""),"",IFERROR(VLOOKUP(C{r},' + X("단가표", "A").split(":")[0] + ":$C$100,3,FALSE),0)+IFERROR(VLOOKUP(B{r},'거래처'!$A$6:$F$300,6,FALSE),0))", W, None),
       ("직접 단가", 11, None, W, None), ("금액", 13, '=IF(D{r}="","",D{r}*IF(F{r}<>"",F{r},N(E{r})))', W, None),
       ("차량/기사", 12, None, None, None), ("비고", 20, None, None, None)],
      [(D("2026-12-04"), "Q마트 본점", "왕란30구", 50, None, None, None, "1호차 김기사", None),
       (D("2026-12-04"), "행복식당", "특란30구", 20, None, 6500, None, "2호차", "특가 직접 입력")])

# ④ 입고
sheet("입고", "🐔 입고 기록 (매입)", "농장에서 들어온 계란을 적어요. 산란일을 넣으면 며칠 지났는지 자동으로 보여요.",
      [("날짜", 12, None, DATE, None), ("농장", 16, None, None, None), ("품목", 13, None, None, DV_ITEM),
       ("수량(판)", 10, None, Q, None), ("매입단가", 11, None, W, None), ("금액", 13, '=IF(D{r}="","",D{r}*N(E{r}))', W, None),
       ("산란일", 12, None, DATE, None), ("경과일", 9, '=IF(G{r}="","",TODAY()-G{r})', "0\"일\"", None),
       ("신선도", 11, '=IF(H{r}="","",IF(H{r}>=7,"🔴 빨리 출고",IF(H{r}>=3,"🟡 주의","🟢 신선")))', None, None),
       ("비고", 20, None, None, None)],
      [(D("2026-12-04"), "○○농장", "왕란30구", 300, 6200, None, D("2026-12-03"), None, None, None),
       (D("2026-12-04"), "△△농장", "특란30구", 200, 5600, None, D("2026-12-02"), None, None, "파손 2판 있었음")])

# ⑤ 파손·반품
sheet("파손반품", "💔 파손 · 반품 · 폐기", "깨지거나 돌아온 계란을 적으면 재고에서 빠지고, 손실 금액이 자동 계산돼요.",
      [("날짜", 12, None, DATE, None), ("거래처/농장", 16, None, None, None), ("품목", 13, None, None, DV_ITEM),
       ("수량(판)", 10, None, Q, None), ("구분", 10, None, None, '"파손,반품,폐기"'), ("원인", 20, None, None, None),
       ("손실금액", 12, '=IF(OR(C{r}="",D{r}=""),"",D{r}*IFERROR(VLOOKUP(C{r},\'단가표\'!$A$6:$C$100,3,FALSE),0))', W, None),
       ("처리", 16, None, None, None)],
      [(D("2026-12-04"), "Q마트 본점", "왕란30구", 2, "반품", "배송 중 깨짐", None, "다음 배송 때 교환")])

# ⑥ 재고
inv_cols = [("품목", 14, '=IF(\'단가표\'!A{r}="","",\'단가표\'!A{r})', None, None), ("기초재고(판)", 12, None, Q, None),
            ("입고 합계", 11, '=IF(A{r}="","",SUMIFS(' + X("입고", "D") + "," + X("입고", "C") + ",A{r}))", Q, None),
            ("출고 합계", 11, '=IF(A{r}="","",SUMIFS(' + X("출고", "D") + "," + X("출고", "C") + ",A{r}))", Q, None),
            ("파손·폐기", 10, '=IF(A{r}="","",SUMIFS(' + X("파손반품", "D") + "," + X("파손반품", "C") + ",A{r}," + X("파손반품", "E") + ',"<>반품"))', Q, None),
            ("현재고(판)", 12, '=IF(A{r}="","",N(B{r})+C{r}-D{r}-E{r})', Q, None), ("안전재고", 10, None, Q, None),
            ("상태", 11, '=IF(OR(A{r}="",G{r}=""),"",IF(F{r}<G{r},"🔴 부족",IF(F{r}<G{r}*1.5,"🟡 주의","🟢 충분")))', None, None),
            ("재고금액", 13, '=IF(A{r}="","",F{r}*IFERROR(VLOOKUP(A{r},\'단가표\'!$A$6:$C$100,3,FALSE),0))', W, None)]
sheet("재고", "📦 재고 현황 (자동)", "입고 − 출고 − 파손·폐기 를 품목별로 자동 계산해요. 품목은 단가표에서 자동으로 와요.",
      inv_cols, [(None, 100, None, None, None, None, 80)], rows_with_formula=100,
      how="흰 칸(기초재고·안전재고)만 넣으면 끝. 반품은 다시 팔 수 있어서 재고에서 안 빼요")

# ⑦ 입금
sheet("입금", "💰 입금 기록", "거래처에서 돈이 들어오면 적어요. 미수금 시트에 자동 반영돼요.",
      [("날짜", 12, None, DATE, None), ("거래처", 16, None, None, DV_CLIENT), ("금액", 13, None, W, None),
       ("방법", 10, None, None, '"계좌,현금,카드,어음"'), ("입금자명", 12, None, None, None), ("비고", 22, None, None, None)],
      [(D("2026-12-04"), "Q마트 본점", 300000, "계좌", "Q마트", "11월분 일부")])

# ⑧ 미수금
sheet("미수금", "📒 거래처별 미수금 (외상)", "거래처별로 받을 돈이 얼마 남았는지 자동으로 보여요.",
      [("거래처", 16, '=IF(\'거래처\'!A{r}="","",\'거래처\'!A{r})', None, None), ("전부터 남은 돈", 14, None, W, None),
       ("총 매출", 14, '=IF(A{r}="","",SUMIFS(' + X("출고", "G") + "," + X("출고", "B") + ",A{r}))", W, None),
       ("총 입금", 14, '=IF(A{r}="","",SUMIFS(' + X("입금", "C") + "," + X("입금", "B") + ",A{r}))", W, None),
       ("받을 돈", 14, '=IF(A{r}="","",N(B{r})+C{r}-D{r})', W, None),
       ("마지막 입금일", 13, '=IF(A{r}="","",IF(SUMPRODUCT(MAX((' + X("입금", "B") + '=A{r})*' + X("입금", "A") + '))=0,"없음",SUMPRODUCT(MAX((' + X("입금", "B") + '=A{r})*' + X("입금", "A") + '))))', DATE, None),
       ("상태", 12, '=IF(A{r}="","",IF(E{r}<=0,"✅ 완납",IF(E{r}>=1000000,"🔴 독촉","🟡 미수")))', None, None)],
      [(None, 200000)], rows_with_formula=300, how="흰 칸(전부터 남은 돈 = 이 장부 쓰기 전 외상)만 넣기. 나머지는 자동")

# ⑨ 월별매출
ws = wb.create_sheet("월별매출")
ws["A1"] = "📊 월별 매출 (거래처 × 월, 자동)"; ws["A1"].font = Font(name=F, size=16, bold=True, color="7A4A12")
ws["A2"] = "📌 출고 기록을 거래처별·월별로 자동 합계해요. 연도만 바꾸면 그 해가 나와요."
ws["A3"] = "✍️ 연도 →"; ws["B3"] = 2026; ws["B3"].fill = fill("FFFFFF"); ws["B3"].border = BOX; ws["B3"].font = Font(name=F, bold=True, size=12)
for r in (2, 3): ws.cell(r, 1).font = Font(name=F, size=10, color="5A4A2A")
for c in range(1, 15):
    ws.cell(2, c).fill = NOTE
    if c != 2: ws.cell(3, c).fill = NOTE
ws.cell(4, 1, "🔵 거래처는 거래처 시트에서 자동으로 와요").font = Font(name=F, size=9, italic=True, color="2F6DB3")
heads = ["거래처"] + [f"{m}월" for m in range(1, 13)] + ["합계"]
for i, h in enumerate(heads, 1):
    c = ws.cell(H, i, h); c.fill = HEAD; c.font = Font(name=F, bold=True, color="FFFFFF"); c.alignment = Alignment(horizontal="center"); c.border = BOX
    ws.column_dimensions[L(i)].width = 16 if i == 1 else 11
last = 105
for r in range(S, last):
    ws.cell(r, 1, f"=IF('거래처'!A{r}=\"\",\"\",'거래처'!A{r})")
    for m in range(1, 13):
        ws.cell(r, m + 1, f'=IF($A{r}="","",SUMIFS({X("출고","G")},{X("출고","B")},$A{r},{X("출고","A")},">="&DATE($B$3,{m},1),{X("출고","A")},"<"&DATE($B$3,{m + 1},1)))')
    ws.cell(r, 14, f'=IF($A{r}="","",SUM(B{r}:M{r}))')
    for c in range(1, 15):
        x = ws.cell(r, c); x.fill = AUTO; x.border = BOX; x.number_format = W; x.font = Font(name=F)
ws.cell(last, 1, "합계").font = Font(name=F, bold=True)
for c in range(2, 15):
    x = ws.cell(last, c, f"=SUM({L(c)}{S}:{L(c)}{last - 1})"); x.number_format = W; x.font = Font(name=F, bold=True); x.fill = fill("FBE3C0"); x.border = BOX
ws.cell(last, 1).fill = fill("FBE3C0")
ws.freeze_panes = "B6"

# ⑩ 배송일지
sheet("배송일지", "🛻 배송 · 차량 일지", "차량별 주행거리·기름값을 적어요. 주행거리와 1km당 비용이 자동으로 나와요.",
      [("날짜", 12, None, DATE, None), ("차량번호", 12, None, None, None), ("기사", 10, None, None, None),
       ("출발 km", 10, None, Q, None), ("도착 km", 10, None, Q, None), ("주행 km", 10, '=IF(OR(D{r}="",E{r}=""),"",E{r}-D{r})', Q, None),
       ("주유비", 11, None, W, None), ("통행료·기타", 11, None, W, None), ("배송처 수", 9, None, Q, None),
       ("1km당 비용", 11, '=IF(OR(F{r}="",F{r}=0),"",(N(G{r})+N(H{r}))/F{r})', W, None), ("비고", 18, None, None, None)],
      [(D("2026-12-04"), "12가3456", "김기사", 45210, 45338, None, 60000, 4800, 7, None, "오일 교환 1,200km 남음")])

# ⑪ 거래명세서 (출력용)
ws = wb.create_sheet("거래명세서")
for col, w in zip("ABCDEF", (5, 18, 10, 12, 14, 18)): ws.column_dimensions[col].width = w
ws.merge_cells("A1:F1"); ws["A1"] = "거 래 명 세 서"; ws["A1"].font = Font(name=F, size=20, bold=True); ws["A1"].alignment = Alignment(horizontal="center")
ws["A2"] = "✍️ 노란 칸만 넣으면 단가·금액은 자동. 파일 → 인쇄(A4)로 뽑아서 드리면 돼요. (계란은 면세 품목)"
ws.merge_cells("A2:F2"); ws["A2"].font = Font(name=F, size=9, color="5A4A2A"); ws["A2"].fill = NOTE
info = [("공급받는자", "Q마트 본점"), ("거래일자", D("2026-12-04")), ("공급자", "○○유통 (대표 ○○○ / 000-00-00000)")]
for i, (k, v) in enumerate(info):
    r = 4 + i
    ws.cell(r, 1, k).font = Font(name=F, bold=True); ws.merge_cells(start_row=r, end_row=r, start_column=1, end_column=2)
    ws.cell(r, 3, v).fill = fill("FFF9C4"); ws.merge_cells(start_row=r, end_row=r, start_column=3, end_column=6)
    if isinstance(v, dt.date): ws.cell(r, 3).number_format = "yyyy년 m월 d일"
    for c in range(1, 7): ws.cell(r, c).border = BOX
dv = DataValidation(type="list", formula1=DV_CLIENT, allow_blank=True, errorStyle="warning"); ws.add_data_validation(dv); dv.add("C4")
hr = 8
for i, h in enumerate(["No", "품목", "수량(판)", "단가", "금액", "비고"], 1):
    c = ws.cell(hr, i, h); c.fill = HEAD; c.font = Font(name=F, bold=True, color="FFFFFF"); c.alignment = Alignment(horizontal="center"); c.border = BOX
dvi = DataValidation(type="list", formula1=DV_ITEM, allow_blank=True, errorStyle="warning"); ws.add_data_validation(dvi)
smp = [("왕란30구", 50), ("특란30구", 20)]
for k in range(12):
    r = hr + 1 + k
    ws.cell(r, 1, k + 1).alignment = Alignment(horizontal="center")
    if k < len(smp): ws.cell(r, 2, smp[k][0]); ws.cell(r, 3, smp[k][1])
    for c in (2, 3): ws.cell(r, c).fill = fill("FFF9C4")
    dvi.add(f"B{r}")
    ws.cell(r, 4, f'=IF(B{r}="","",IFERROR(VLOOKUP(B{r},\'단가표\'!$A$6:$C$100,3,FALSE),0)+IFERROR(VLOOKUP($C$4,\'거래처\'!$A$6:$F$300,6,FALSE),0))').fill = AUTO
    ws.cell(r, 5, f'=IF(OR(B{r}="",C{r}=""),"",C{r}*D{r})').fill = AUTO
    for c in range(1, 7): ws.cell(r, c).border = BOX; ws.cell(r, c).font = Font(name=F)
    for c in (3, 4, 5): ws.cell(r, c).number_format = W
tr = hr + 13
ws.cell(tr, 2, "합계 (면세)").font = Font(name=F, bold=True)
ws.cell(tr, 3, f"=SUM(C{hr + 1}:C{tr - 1})").number_format = W
ws.cell(tr, 5, f"=SUM(E{hr + 1}:E{tr - 1})").number_format = W
for c in range(1, 7): ws.cell(tr, c).fill = fill("FBE3C0"); ws.cell(tr, c).border = BOX; ws.cell(tr, c).font = Font(name=F, bold=True)
ws.cell(tr + 2, 1, "인수자 :                     (인)").font = Font(name=F)
ws.page_setup.paperSize = 9; ws.print_area = f"A1:F{tr + 2}"

# 사용법
ws0["A1"] = "🥚 계란 유통 엑셀 장부"; ws0["A1"].font = Font(name=F, size=20, bold=True, color="7A4A12")
ws0["A2"] = "아래 시트를 차례로 쓰면 재고·미수금·매출이 자동으로 계산돼요."; ws0["A2"].font = Font(name=F, color="5A4A2A")
legend = [("흰 칸", "직접 입력하는 칸", fill("FFFFFF")), ("회색 칸", "자동 계산 (지우지 마세요)", AUTO),
          ("파란 줄", "사용 예시 (보고 따라 쓰고 지워도 돼요)", SAMPLE), ("노란 줄", "그 시트 설명", NOTE)]
for i, (a, b, f_) in enumerate(legend):
    ws0.cell(4 + i, 1, a).fill = f_; ws0.cell(4 + i, 1).border = BOX; ws0.cell(4 + i, 2, b)
rows = [("시트", "언제 쓰나요", "자동으로 되는 것"),
        ("① 단가표", "처음 한 번 + 단가 바뀔 때", "모든 시트의 품목 목록·단가"),
        ("② 거래처", "새 거래처 생길 때", "거래처 목록, 거래처별 할인"),
        ("③ 출고", "매일 (판매할 때마다)", "단가·금액"),
        ("④ 입고", "매일 (농장에서 받을 때)", "금액, 산란 경과일, 신선도"),
        ("⑤ 파손반품", "깨지거나 반품될 때", "손실금액, 재고 차감"),
        ("⑥ 재고", "보기만 (처음에 기초재고)", "품목별 현재고, 부족 경고"),
        ("⑦ 입금", "돈 들어올 때", "미수금에 반영"),
        ("⑧ 미수금", "보기만", "거래처별 받을 돈, 독촉 표시"),
        ("⑨ 월별매출", "보기만 (연도만 바꾸기)", "거래처 × 월 매출표"),
        ("⑩ 배송일지", "매일 (차량별)", "주행거리, 1km당 비용"),
        ("⑪ 거래명세서", "거래처에 줄 때 (인쇄)", "단가·금액·합계")]
for i, row in enumerate(rows):
    for j, v in enumerate(row, 1):
        c = ws0.cell(9 + i, j, v); c.border = BOX; c.font = Font(name=F, bold=(i == 0), color="FFFFFF" if i == 0 else "000000")
        if i == 0: c.fill = HEAD
ws0.cell(22, 1, "💡 순서: 단가표 → 거래처 → (매일) 출고·입고·입금 → 재고·미수금·월별매출은 자동").font = Font(name=F, bold=True, color="C8812A")
ws0.cell(23, 1, "💡 파란 예시 줄을 지우면 그 숫자도 합계에서 빠져요. 줄을 지울 때는 [내용 지우기](Delete 키)로 지우세요.").font = Font(name=F, color="5A4A2A")
for col, w in zip("ABC", (16, 26, 34)): ws0.column_dimensions[col].width = w
wb.save(OUT)
print("saved", OUT)

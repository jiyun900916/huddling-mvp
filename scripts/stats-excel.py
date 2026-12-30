# 📊 이용 통계 엑셀 만들기 (D358) — 표와 그래프로 한눈에
#   python scripts/stats-excel.py 통계/raw-20261228.json 통계/리픽-통계-20261228.xlsx
# raw = Supabase tap_counts를 [날짜, 화면, 기기, 이름, 숫자] 줄로 담은 것. 통계/ 폴더는 GitHub에 올리지 않아요.
# 만든 뒤 엑셀에서 한 번 열어 저장해야 계산 값이 들어가요.
import json, sys
from datetime import date, timedelta
from openpyxl import Workbook
from openpyxl.chart import BarChart, Reference
from openpyxl.chart.label import DataLabelList
from openpyxl.chart.shapes import GraphicalProperties
from openpyxl.chart.text import RichText
from openpyxl.drawing.line import LineProperties
from openpyxl.drawing.text import CharacterProperties, Paragraph, ParagraphProperties, Font as DFont
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side

src, out = sys.argv[1:3]
raw = json.load(open(src, encoding="utf8"))
NAVY, BLUE, SKY, PALE, INK, GRAY, LINE = "1E2A44", "2F6BD8", "DFEEFF", "F4F7FB", "19212D", "5B6675", "D9DFE8"
KINDS = ("단계", "오늘", "사람", "유입")
CHANNELS = ["스레드", "인스타그램", "링크드인", "유튜브", "카카오톡", "디스코드"]  # lib/channels.ts와 같게
STEPS = ["들어옴", "써 봄", "시작함", "사용자"]
SCREENS = ["홈", "프로젝트 자료", "보드", "일정", "소개", "그 밖의 화면"]
PLAIN = {"닫기", "확인", "취소", "완료", "저장", "이전", "다음", "도움말 닫기", "그 밖의 버튼"}  # 어느 창에나 있는 버튼은 순위에서 빼요
F = "맑은 고딕"

rows = []
for day, screen, device, name, n in raw:
    head, _, tail = name.partition(" · ")
    kind, label = (head, tail) if tail and head in KINDS else ("횟수", name)
    rows.append([date.fromisoformat(day), kind, label, screen, device, n])
rows.sort(key=lambda r: (r[0], r[1], r[3], -r[5]))

wb = Workbook()
dash, tab, data, how = wb.active, wb.create_sheet("표"), wb.create_sheet("원본 숫자"), wb.create_sheet("읽는 법")
dash.title = "한눈에 보기"
font = lambda size=10, bold=False, color=INK: Font(name=F, size=size, bold=bold, color=color)
fill = lambda c: PatternFill("solid", fgColor=c)
mid = Alignment(horizontal="center", vertical="center", wrap_text=True)
left = Alignment(vertical="center", wrap_text=True)
under = Border(bottom=Side(style="thin", color=LINE))
for ws in wb:
    ws.sheet_view.showGridLines = False

# 원본 숫자
for i, h in enumerate(["날짜", "종류", "이름", "화면", "기기", "숫자"], 1):
    c = data.cell(1, i, h); c.font = font(10, True, "FFFFFF"); c.fill = fill(NAVY); c.alignment = mid
for r, row in enumerate(rows, 2):
    for i, v in enumerate(row, 1):
        c = data.cell(r, i, v); c.font = font(); c.border = under
    data.cell(r, 1).number_format = "yyyy-mm-dd"
for col, w in zip("ABCDEF", (13, 9, 30, 16, 8, 8)):
    data.column_dimensions[col].width = w
data.freeze_panes = "A2"; data.auto_filter.ref = f"A1:F{len(rows) + 1}"
R = lambda c: f"'원본 숫자'!${c}$2:${c}${len(rows) + 1}"
def sumifs(**k):
    cols = dict(day="A", kind="B", name="C", screen="D", device="E")
    return f"=SUMIFS({R('F')}," + ",".join(f"{R(cols[a])},{v}" for a, v in k.items()) + ")"

# 표
def table(top, title, heads, body, note=""):
    tab.cell(top, 2, title).font = font(13, True)
    if note: tab.cell(top, 2 + len(heads) + 1, note).font = font(9, False, GRAY)
    for i, h in enumerate(heads):
        c = tab.cell(top + 1, 2 + i, h); c.font = font(10, True, "FFFFFF"); c.fill = fill(NAVY); c.alignment = mid
    for r, line in enumerate(body, top + 2):
        for i, v in enumerate(line):
            c = tab.cell(r, 2 + i, v); c.font = font(); c.border = under
            if isinstance(v, date): c.number_format = "m/d"; c.alignment = Alignment(horizontal="left")
            elif i: c.number_format = "0%" if "비율" in heads[i] else "#,##0"
    return top + 2, top + 1 + len(body)
tab.column_dimensions["A"].width = 3
for col, w in zip("BCDEFG", (28, 14, 14, 14, 14, 14)):
    tab.column_dimensions[col].width = w

s1, s2 = table(2, "1. 어디까지 왔나요", ["단계", "사람 수", "들어온 사람 중 비율", "바로 앞 단계에서 온 비율"],
    [[s, sumifs(kind='"단계"', name=f"$B{4 + i}"), f"=IF($C$4=0,0,C{4 + i}/$C$4)", f"=IF(C{3 + i}=0,0,C{4 + i}/C{3 + i})" if i else "=IF(C4=0,0,1)"] for i, s in enumerate(STEPS)])
tab.cell(s2 + 1, 2, "다시 옴 (다른 날 또 옴)").font = font()
c = tab.cell(s2 + 1, 3, sumifs(kind='"단계"', name='"다시 옴"')); c.font = font()
c = tab.cell(s2 + 1, 4, f"=IF($C$4=0,0,C{s2 + 1}/$C$4)"); c.font = font(); c.number_format = "0%"
back = s2 + 1

seen = [r[0] for r in rows if r[1] == "오늘"] or [rows[-1][0]]
first, last = max(min(seen), rows[-1][0] - timedelta(days=29)), rows[-1][0]
days = [first + timedelta(days=i) for i in range((last - first).days + 1)]
t = back + 3
d1, d2 = table(t, "2. 날짜별로 온 사람", ["날짜", *STEPS, "모두"],
    [[d, *[sumifs(day=f"$B{t + 2 + i}", kind='"오늘"', name=f"{c}${t + 1}") for c in "CDEF"], f"=SUM(C{t + 2 + i}:F{t + 2 + i})"] for i, d in enumerate(days)], "그날 처음 열었을 때의 단계예요. 최근 30일까지")
peak = max(sum(r[5] for r in rows if r[1] == "오늘" and r[0] == d) for d in days)
t = d2 + 3
c1, c2 = table(t, "3. 화면별로 누른 횟수", ["화면", "PC", "폰", "모두", "비율"],
    [[s, *[sumifs(kind='"횟수"', screen=f"$B{t + 2 + i}", device=f"{c}${t + 1}") for c in "CD"], f"=C{t + 2 + i}+D{t + 2 + i}", f"=IF(SUM($E${t + 2}:$E${t + 1 + len(SCREENS)})=0,0,E{t + 2 + i}/SUM($E${t + 2}:$E${t + 1 + len(SCREENS)}))"] for i, s in enumerate(SCREENS)])
total = {}
for r in rows:
    if r[1] == "횟수" and r[2] not in PLAIN: total[r[2]] = total.get(r[2], 0) + r[5]
top = sorted(total, key=lambda k: (-total[k], k))[:10]
t = c2 + 3
b1, b2 = table(t, "4. 많이 누른 버튼 10개", ["버튼", "누른 횟수", "누른 사람 (하루 단위로 더함)"],
    [[n, sumifs(kind='"횟수"', name=f"$B{t + 2 + i}"), sumifs(kind='"사람"', name=f"$B{t + 2 + i}")] for i, n in enumerate(top)], "닫기 · 확인처럼 어느 창에나 있는 버튼은 뺐어요")
other = b2 + 1
tab.cell(other, 2, "그 밖의 버튼 (이름 없이 센 것)").font = font(10, False, GRAY)
c = tab.cell(other, 3, sumifs(kind='"횟수"', name='"그 밖의 버튼"')); c.font = font(10, False, GRAY); c.number_format = "#,##0"
h1, h2 = table(other + 3, "5. 어느 채널에서 왔나요", ["채널", "들어온 사람 (하루 단위로 더함)"],
    [[c, sumifs(kind='"유입"', name=f"$B{other + 5 + i}")] for i, c in enumerate(CHANNELS)], "UTM 링크를 누르고 온 사람만 세요")
for r in (3, d1 - 1, c1 - 1, b1 - 1, h1 - 1): tab.row_dimensions[r].height = 32

# 한눈에 보기
dash.column_dimensions["A"].width = 3
COLS = "BCDEFGHIJKLM"
for col in COLS: dash.column_dimensions[col].width = 11
def put(ref, v, f, bg=None, al=left, nf=None):
    dash.merge_cells(ref); a, b = ref.split(":")
    for line in dash[ref]:
        for c in line:
            if bg: c.fill = fill(bg)
    c = dash[a]; c.value = v; c.font = f; c.alignment = al
    if nf: c.number_format = nf
dash.row_dimensions[1].height = 12
put("B2:M2", "리픽 이용 통계", font(20, True)); dash.row_dimensions[2].height = 36
put("B3:M3", f'="{min(r[0] for r in rows):%Y.%m.%d} ~ {last:%Y.%m.%d}  ·  만든 사람만 보는 자료"', font(10, False, GRAY)); dash.row_dimensions[3].height = 20
dash.row_dimensions[4].height = 8
cards = [("B", "D", "들어온 사람", "='표'!C4", '#,##0"명"'), ("E", "G", "시작한 사람", "='표'!C6", '#,##0"명"'), ("H", "J", "계속 쓰는 사용자", "='표'!C7", '#,##0"명"'), ("K", "M", "들어와서 시작한 비율", "='표'!D6", "0%")]
for i, (a, b, label, v, nf) in enumerate(cards):
    bg, fg, sub = (NAVY, "FFFFFF", "D5DEEE") if i == 2 else (SKY, NAVY, GRAY)
    put(f"{a}5:{b}5", label, font(11, True, sub), bg, mid); put(f"{a}6:{b}6", v, font(26, True, fg), bg, mid, nf)
    for r in (5, 6):  # 칸 사이 흰 틈
        for c, s in ((a, "left"), (b, "right")):
            cell = dash[f"{c}{r}"]; cell.border = Border(**{s: Side(style="thick", color="FFFFFF")})
dash.row_dimensions[5].height = 26; dash.row_dimensions[6].height = 48; dash.row_dimensions[7].height = 10
put("B8:M8", "한 줄로 보면", font(13, True)); dash.row_dimensions[8].height = 24
E_, B_ = f"'표'!$E${c1}:$E${c2}", f"'표'!$B${c1}:$B${c2}"
says = [
    f"=\"• 들어온 \"&'표'!C4&\"명 중 \"&'표'!C6&\"명이 내 프로젝트를 만들었고, \"&'표'!C7&\"명이 이틀 이상 자료를 담았어요.\"",
    f'="• 가장 많이 쓴 화면: ‘"&INDEX({B_},MATCH(MAX({E_}),{E_},0))&"’ (누른 횟수의 "&TEXT(MAX({E_})/MAX(1,SUM({E_})),"0%")&")"',
    f"=\"• 이름을 붙인 버튼 중에는 ‘\"&'표'!B{b1}&\"’ \"&'표'!C{b1}&\"번이 가장 많아요. 폰에서 누른 비율은 \"&TEXT(SUM('표'!D{c1}:D{c2})/MAX(1,SUM({E_})),\"0%\")&\"예요.\"",
    "=IF('표'!C4<30,\"• 아직 \"&'표'!C4&\"명뿐이라 비율은 참고만 하세요. 30명쯤 모이면 흐름을 보기 좋아요. [가정]\",\"• 다른 날 다시 온 사람은 \"&'표'!C" + str(back) + "&\"명이에요.\")",
]
for i, s in enumerate(says, 9):
    put(f"B{i}:M{i}", s, font(11), PALE); dash.row_dimensions[i].height = 24
dash.row_dimensions[13].height = 12

def text(size=900, color=GRAY, bold=False):
    cp = CharacterProperties(sz=size, b=bold, solidFill=color, latin=DFont(typeface=F), ea=DFont(typeface=F))
    return RichText(p=[Paragraph(pPr=ParagraphProperties(defRPr=cp), endParaRPr=cp)])
def chart(at, title, cats, vals, horizontal, colors, stacked=False, unit="명", gap=50):
    put(f"{at[0]}{at[1]}:{COLS[COLS.index(at[0]) + 5]}{at[1]}", title, font(13, True)); dash.row_dimensions[at[1]].height = 26
    ch = BarChart(); ch.type = "bar" if horizontal else "col"; ch.style = 10; ch.gapWidth = gap
    ch.add_data(vals, titles_from_data=True); ch.set_categories(cats)
    for s, color in zip(ch.series, colors):
        s.graphicalProperties = GraphicalProperties(solidFill=color); s.graphicalProperties.line = LineProperties(noFill=True)
        if not stacked:
            s.dLbls = DataLabelList(showVal=True, showSerName=False, showCatName=False, showLegendKey=False, showPercent=False)
            s.dLbls.numFmt = f'#,##0"{unit}"'; s.dLbls.position = "outEnd"; s.dLbls.txPr = text(1000, INK, True)
    if stacked: ch.grouping = "stacked"; ch.overlap = 100; ch.legend.position = "t"; ch.legend.overlay = False; ch.legend.txPr = text()
    else: ch.legend = None
    ch.roundedCorners = False
    ch.x_axis.delete = False; ch.y_axis.delete = not stacked
    ch.x_axis.txPr = text(1000, INK); ch.y_axis.txPr = text()
    ch.x_axis.majorTickMark = ch.y_axis.majorTickMark = "none"
    ch.x_axis.graphicalProperties = GraphicalProperties(ln=LineProperties(solidFill=LINE))
    ch.y_axis.graphicalProperties = GraphicalProperties(ln=LineProperties(noFill=True))
    ch.y_axis.scaling.min = 0; ch.y_axis.number_format = "#,##0"
    if stacked: ch.y_axis.majorGridlines.spPr = GraphicalProperties(ln=LineProperties(solidFill="EDF1F6")); ch.x_axis.number_format = "m/d"
    else: ch.y_axis.majorGridlines = None
    if stacked: ch.y_axis.majorUnit = max(1, -(-peak // 5))
    if horizontal: ch.x_axis.scaling.orientation = "maxMin"
    ch.graphical_properties = GraphicalProperties(noFill=True, ln=LineProperties(noFill=True))
    ch.width, ch.height = 12.4, 7.4
    dash.add_chart(ch, f"{at[0]}{at[1] + 1}")
ref = lambda c, a, b, c_end=None: Reference(tab, min_col=c, max_col=c_end or c, min_row=a, max_row=b)
chart(("B", 14), "어디까지 왔나요", ref(2, s1, s2), ref(3, s1 - 1, s2), True, [BLUE])
chart(("H", 14), "날짜별로 온 사람", ref(2, d1, d2), ref(3, d1 - 1, d2, 6), False, ["BFD3F2", "8DB1EA", BLUE, NAVY], True, gap=300 if len(days) < 4 else 50)
chart(("B", 31), "어느 화면을 많이 쓰나요", ref(2, c1, c2), ref(5, c1 - 1, c2), True, [BLUE], unit="번")
chart(("H", 31), "많이 누른 버튼 10개", ref(2, b1, b2), ref(3, b1 - 1, b2), True, [BLUE], unit="번")
for r in list(range(15, 31)) + list(range(32, 48)): dash.row_dimensions[r].height = 14
put("B48:M48", "자세한 숫자는 [표], 뜻과 한계는 [읽는 법]에 있어요.", font(9, False, GRAY))

# 읽는 법
how.column_dimensions["A"].width = 3; how.column_dimensions["B"].width = 22; how.column_dimensions["C"].width = 92
how["B2"] = "읽는 법"; how["B2"].font = font(16, True)
for i, (a, b) in enumerate([
    ("들어옴", "리픽을 처음 연 사람"), ("써 봄", "자료 · 보드 · 일정 화면에서 버튼을 한 번이라도 누른 사람"),
    ("시작함", "내 프로젝트를 만든 사람"), ("사용자", "내 프로젝트에 이틀 이상(서로 다른 날) 자료를 담은 사람"), ("다시 옴", "처음 온 날이 아닌 날에 또 온 사람"),
    ("사람 수를 센 날", "2026-12-28 배포 뒤부터예요. 버튼 횟수는 2026-12-27에 세기 시작했어요."),
    ("채널", "UTM 링크로 온 사람을 하루 한 번 세요. 2026-12-31 배포 뒤부터예요. 그냥 주소로 온 사람과 소개 페이지로 바로 온 사람은 빠져요."),
    ("한 사람이 둘로", "폰과 PC를 같이 쓰거나 사이트 데이터를 지우면 두 명으로 세요."),
    ("빠지는 것", "기록을 끈 사람, 소개 페이지만 보고 나간 사람은 단계에 안 들어가요."),
    ("내 것 빼기", "도움말의 [기록 끄기]를 누르기 전에 내가 쓴 것은 섞여 있어요. 누군지 남기지 않아서 나중에 골라낼 수 없어요."),
    ("그 밖의 버튼", "이름을 정해 두지 않은 버튼이에요. 2026-12-28에 주요 버튼 이름을 더 넣어서 앞으로는 줄어요."),
    ("뺀 숫자", "2026-12-28 배포를 확인하려고 보낸 시험 숫자 1개 (그 밖의 화면 · 다시 옴)"),
    ("30명 기준", "비율을 볼 만한 사람 수로 정한 어림값이에요. [가정]"),
    ("출처", "Supabase tap_counts 표. [표]와 [한눈에 보기]의 숫자는 [원본 숫자]에서 계산돼요."),
], 4):
    how.cell(i, 2, a).font = font(10, True); c = how.cell(i, 3, b); c.font = font(); c.alignment = left
    how.cell(i, 2).border = c.border = under; how.row_dimensions[i].height = 24; how.cell(i, 2).alignment = left

data.print_title_rows = "1:1"
for ws, area in ((dash, "A1:M48"), (tab, None), (data, None), (how, None)):
    ws.page_setup.orientation = "portrait"; ws.page_setup.paperSize = 9; ws.page_setup.fitToWidth = 1; ws.page_setup.fitToHeight = 1 if area else 0
    ws.sheet_properties.pageSetUpPr.fitToPage = True
    if area: ws.print_area = area; ws.print_options.horizontalCentered = True
wb.save(out); print("만듦", out, "버튼", top)

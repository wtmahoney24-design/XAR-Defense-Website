"""Build analysis/XAR_Advice_Model.xlsx: the Advice tab's model as a live Excel workbook.

Every result is an Excel formula that traces back to the Inputs sheet and the monthly
data, so changing an input recalculates everything. The formulas mirror assets/advice.js.

Data comes from data/advice_data.js (scripts/advice_data.py) plus two reference values
from the site (the Drivers tab regression and the Strength Index backtest), which the
Checks sheet compares against.

The workbook only changes when a new month of returns completes, so this script skips the
rebuild otherwise (pass --force to rebuild anyway). The month-end Strength Index values in it
refresh at the next monthly rebuild.
"""
import hashlib
import json
import sys
from pathlib import Path

from openpyxl import Workbook
from openpyxl.comments import Comment
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.workbook.properties import CalcProperties
from openpyxl.worksheet.datavalidation import DataValidation

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "analysis" / "XAR_Advice_Model.xlsx"
STAMP = ROOT / "analysis" / ".workbook_source"

# Published gross expense ratios, from the fund websites (Dec 2026).
FEES = {
    "XAR": (0.0035, "State Street SPDR fund page, gross expense ratio 0.35% (ssga.com, Dec 2026)"),
    "SPY": (0.000945, "State Street SPDR fund page, gross expense ratio 0.0945% (ssga.com, Dec 2026)"),
    "ITA": (0.0038, "iShares fund page, gross expense ratio 0.38% (ishares.com / blackrock.com, Dec 2026)"),
}

FONT = "Arial"
BLUE = Font(name=FONT, color="0000FF")
GREEN = Font(name=FONT, color="008000")
BLACK = Font(name=FONT, color="000000")
BOLD = Font(name=FONT, bold=True)
TITLE = Font(name=FONT, bold=True, size=14, color="1F3864")
HEAD = Font(name=FONT, bold=True, color="FFFFFF")
NOTE = Font(name=FONT, italic=True, color="667085", size=9)
YELLOW = PatternFill("solid", fgColor="FFFF00")
NAVY = PatternFill("solid", fgColor="1F3864")
LIGHT = PatternFill("solid", fgColor="F0F3F8")
GOOD = PatternFill("solid", fgColor="E3F4EA")
THIN = Border(bottom=Side(style="thin", color="E4E7EC"))
USD = '$#,##0;($#,##0);"-"'
PCT = '0.0%;(0.0%);"-"'
PCT2 = '0.00%;(0.00%);"-"'
NUM = "0.000"


def load_js(path):
    s = path.read_text(encoding="utf-8")
    s = s[s.index("=") + 1:].strip().rstrip(";")
    return json.loads(s)


def header(ws, row, labels, col=1):
    for i, t in enumerate(labels):
        c = ws.cell(row=row, column=col + i, value=t)
        c.font, c.fill = HEAD, NAVY
        c.alignment = Alignment(wrap_text=True, vertical="center")


def put(ws, ref, value, font=BLACK, fmt=None, fill=None, note=None):
    c = ws[ref]
    c.value = value
    c.font = font
    if fmt:
        c.number_format = fmt
    if fill:
        c.fill = fill
    if note:
        c.comment = Comment(note, "XAR Advice Model")
    return c


def widths(ws, w):
    for col, width in w.items():
        ws.column_dimensions[col].width = width


def build(data, drv, bt):
    months = data["months"]
    n = len(months)
    wb = Workbook()
    wb.calculation = CalcProperties(fullCalcOnLoad=True)

    # ------------------------------------------------------------------ README
    rd = wb.active
    rd.title = "README"
    lines = [
        ("XAR Advice Model", TITLE),
        ("Should a client move part of a $100,000 S&P 500 (SPY) portfolio into XAR for 12 months, and how much?", BOLD),
        ("For research and education only. This is not investment advice.", BOLD),
        ("", None),
        ("How to use", BOLD),
        ("1. Go to the Inputs sheet. Cells with blue text on a yellow fill are inputs: type a new value and every sheet recalculates.", None),
        ("2. Historical inputs (returns, volatility, correlation, beta) default to a formula that reads the Drivers sheet. Type a number over one to override it; copy the formula from column C of the same row to restore it.", None),
        ("3. Recommendation shows the answer. Scenarios has the detail for every allocation and scenario. Stress shows a market crash.", None),
        ("4. Checks compares the key numbers with independent calculations (the site's Python regression, the Monte Carlo sheet, a sensitivity grid).", None),
        ("5. MonteCarlo uses RAND(), so its numbers change every time the workbook recalculates (press F9). Small differences from the formula are expected.", None),
        ("", None),
        ("Sheets", BOLD),
        ("Inputs: client, history, fees, less favorable case and additional-question settings", None),
        ("Data: monthly total returns (dividends included) for XAR, SPY and ITA, and the month-end News Strength Index", None),
        ("Drivers: historical statistics for the data window: average return, volatility, correlation, beta (SLOPE), R² (RSQ)", None),
        ("Scenarios: baseline, less favorable, and three additional questions (ITA instead of XAR, higher fees, Strength Index flips negative)", None),
        ("Recommendation: largest allocation meeting the loss limit in each scenario, and whether the advice changes", None),
        ("Stress: deterministic market-crash what-if", None),
        ("MonteCarlo: 1,000 simulated years as a cross-check on the formula", None),
        ("Checks: manual checks with expected and actual values", None),
        ("", None),
        ("Method", BOLD),
        ("Expected annual return = (1 + average monthly return)^12 − 1. Annual volatility = monthly standard deviation × √12.", None),
        ("Portfolio: μp = w·μ(risky) + (1 − w)·μ(SPY); σp = √(w²σr² + (1 − w)²σs² + 2w(1 − w)ρσrσs).", None),
        ("Expected ending value = amount × ((1 + μp) × (1 − portfolio fee))^T, with T = horizon ÷ 12.", None),
        ("Growth is treated as lognormal: ln(growth) has mean T·ln((1 + μp)(1 − fee)) − σp²T/2 and standard deviation σp√T.", None),
        ("Bad-market value = amount × EXP(mean + NORMSINV(bad-market share) × sd). With 5%, that's a 1-in-20 bad year.", None),
        ("Chance of losing more than the limit = NORMSDIST((LN(1 − limit) − mean) / sd).", None),
        ("Meets the limit: bad-market value ≥ amount × (1 − limit). In the less favorable case the expected value is tested by default, because that case already is a bad year.", None),
        ("Less favorable XAR return = beta × SPY weak-year return + defense-specific shock. Alpha is left out because it isn't statistically significant.", None),
        ("Fund returns are historical total returns, already net of each fund's expense ratio; only a change from the published fee is subtracted.", None),
        ("", None),
        ("Sources", BOLD),
        (data.get("source", ""), None),
        (f"Data file: data/advice_data.js, built {data.get('updated', '')} by scripts/advice_data.py. {n} months, {months[0][0]} to {months[-1][0]}.", None),
        ("News Strength Index: the site's own index (data/strength_daily.csv), scored from Google News, Defense News and Breaking Defense headlines.", None),
        ("Expense ratios: " + "; ".join(f"{k} {v[1]}" for k, v in FEES.items()), None),
        ("Site: https://wtmahoney24-design.github.io/XAR-Defense-Website/#advice", None),
        ("", None),
        ("Limits", BOLD),
        ("Five years of history is short. Returns are not exactly normal, correlations rise in crises, and there are no taxes or trading costs. Analyst consensus targets, geopolitical risk data and NDAA event studies are not included yet.", None),
    ]
    for i, (t, f) in enumerate(lines, start=1):
        c = rd.cell(row=i, column=1, value=t)
        c.font = f or Font(name=FONT)
        c.alignment = Alignment(wrap_text=True, vertical="top")
    rd.column_dimensions["A"].width = 130

    # ------------------------------------------------------------------ Data
    da = wb.create_sheet("Data")
    header(da, 1, ["Month", "XAR return", "SPY return", "ITA return", "Strength Index (month end)"])
    for i, (m, x, s, it, si) in enumerate(months, start=2):
        da.cell(row=i, column=1, value=m).font = BLACK
        for col, v in ((2, x), (3, s), (4, it)):
            c = da.cell(row=i, column=col, value=None if v is None else v / 100)
            c.font, c.number_format = BLUE, PCT2
        c = da.cell(row=i, column=5, value=si)
        c.font, c.number_format = BLUE, "0.00"
    da.freeze_panes = "A2"
    widths(da, {"A": 10, "B": 12, "C": 12, "D": 12, "E": 16})
    da.cell(row=1, column=7, value="Monthly % return from month-end dividend-adjusted closes (Yahoo Finance via yfinance), completed months only. Source: data/advice_data.js.").font = NOTE

    # ------------------------------------------------------------------ Inputs
    ip = wb.create_sheet("Inputs", 1)
    put(ip, "A1", "Inputs", TITLE)
    put(ip, "A2", "Blue text on yellow = input. Black = formula. Green = reads another sheet.", NOTE)
    header(ip, 3, ["Input", "Value used", "From data / reference", "Notes"])
    rows = {}

    def inp(r, key, label, value, fmt, note="", ref=None, ref_fmt=None):
        rows[key] = r
        put(ip, f"A{r}", label, BLACK)
        is_formula = isinstance(value, str) and value.startswith("=")
        put(ip, f"B{r}", value, GREEN if is_formula else BLUE, fmt, YELLOW)
        if ref is not None:
            put(ip, f"C{r}", ref, GREEN if isinstance(ref, str) and ref.startswith("=") else BLUE, ref_fmt or fmt)
        put(ip, f"D{r}", note, NOTE)

    def calc(r, key, label, formula, fmt, note=""):
        rows[key] = r
        put(ip, f"A{r}", label, BLACK)
        put(ip, f"B{r}", formula, BLACK, fmt)
        put(ip, f"D{r}", note, NOTE)

    put(ip, "A4", "Client", BOLD)
    inp(5, "amount", "Amount invested ($)", 100000, USD, "Client's current SPY holding")
    inp(6, "horizon", "Horizon (months)", 12, "0")
    calc(7, "T", "Horizon (years), T", "=B6/12", "0.00")
    inp(8, "limit", "Maximum acceptable loss", 0.15, PCT)
    inp(9, "conf", "Bad market = worse than this share of outcomes", 0.05, PCT, "5% = a 1-in-20 bad year")
    calc(10, "z", "z for the bad market", "=NORMSINV(B9)", NUM)
    calc(11, "floor", "Loss-limit floor ($)", "=B5*(1-B8)", USD, "Ending value must stay at or above this")
    inp(12, "window", "Data window (months)", 60, "0", "Last N completed months of Data")
    put(ip, "A13", "XAR allocations to compare", BLACK)
    for j, a in enumerate([0, 0.10, 0.25, 0.50]):
        put(ip, f"{'BCDE'[j]}13", a, BLUE, "0%", YELLOW)
    rows["alloc"] = 13

    put(ip, "A15", "History (defaults from the Drivers sheet)", BOLD)
    hist = [
        ("mx", "XAR expected annual return", "=Drivers!B8", PCT2),
        ("vx", "XAR annual volatility", "=Drivers!B9", PCT2),
        ("ms", "SPY expected annual return", "=Drivers!C8", PCT2),
        ("vs", "SPY annual volatility", "=Drivers!C9", PCT2),
        ("rho", "XAR–SPY correlation", "=Drivers!B11", NUM),
        ("beta", "XAR beta to SPY", "=Drivers!B12", NUM),
        ("mi", "ITA expected annual return", "=Drivers!D8", PCT2),
        ("vi", "ITA annual volatility", "=Drivers!D9", PCT2),
        ("rhoI", "ITA–SPY correlation", "=Drivers!D11", NUM),
    ]
    for k, (key, label, f, fmt) in enumerate(hist):
        r = 16 + k
        inp(r, key, label, f, fmt, "Type a number to override; copy column C back to restore", ref=f)

    put(ip, "A26", "Fees and news", BOLD)
    for k, (t, key) in enumerate((("XAR", "feeX"), ("SPY", "feeS"), ("ITA", "feeI"))):
        r = 27 + k
        inp(r, key, f"{t} expense ratio (per year)", FEES[t][0], '0.000%', "Published value in column C. Returns are already net of it; only a change is subtracted.",
            ref=FEES[t][0], ref_fmt='0.000%')
        ip[f"C{r}"].comment = Comment("Source: " + FEES[t][1], "XAR Advice Model")
    inp(30, "tilt", "Strength Index adjustment to XAR return (pp per 10 index points)", 0, "0.00",
        "Default 0: the backtest found no predictive power (see Checks)")
    calc(31, "siNow", "Strength Index, latest month end", "=Drivers!B15", "0.0")
    calc(32, "siMean", "Strength Index, window average", "=Drivers!B14", "0.0")
    inp(33, "btCoef", "Backtest slope: next-month XAR return per index point (%)", bt["coef"], "0.0000",
        f"From the site's Strength Index backtest (p = {bt['p']}, n = {bt['n']}); data/strength.js")
    calc(34, "btYear", "Backtest slope as annual return per index point", "=B33/100*12", "0.00000")

    put(ip, "A36", "Less favorable case", BOLD)
    inp(37, "lfSpy", "SPY return in a weak year", -0.05, PCT)
    inp(38, "lfShock", "Extra defense-specific shock to XAR", -0.05, PCT, "e.g. ceasefire or budget cut")
    inp(39, "lfVol", "Volatility multiplier", 1.25, '0.00"x"')
    inp(40, "lfBasis", "Limit test in this case", "Expected", None, "Expected = test the weak year's expected value; Bad-market = test its 1-in-20 value")
    dv = DataValidation(type="list", formula1='"Expected,Bad-market"', allow_blank=False)
    ip.add_data_validation(dv)
    dv.add("B40")
    inp(41, "crash", "Stress test: SPY crash", -0.20, PCT)

    put(ip, "A43", "Additional questions", BOLD)
    inp(44, "extraFee", "Higher fees: extra annual fee on the whole portfolio", 0.01, PCT2)
    inp(45, "flip", "Index flips negative: index level", -50, "0")
    widths(ip, {"A": 58, "B": 14, "C": 20, "D": 70})
    ip.freeze_panes = "A4"

    R = {k: f"Inputs!$B${v}" for k, v in rows.items()}

    # ------------------------------------------------------------------ Drivers
    dr = wb.create_sheet("Drivers", 2)
    put(dr, "A1", "Historical statistics for the data window", TITLE)
    put(dr, "A2", "Months in Data", BLACK)
    put(dr, "B2", "=COUNT(Data!$B:$B)", BLACK, "0")
    put(dr, "A3", "Window (months)", BLACK)
    put(dr, "B3", f"=MIN({R['window']},B2)", GREEN, "0")
    put(dr, "A4", "Window", BLACK)
    put(dr, "B4", "=INDEX(Data!$A:$A,B2+2-B3)&\" to \"&INDEX(Data!$A:$A,B2+1)", BLACK)
    header(dr, 6, ["Statistic", "XAR", "SPY", "ITA"])

    def rng(col):
        return f"OFFSET(Data!${col}$2,$B$2-$B$3,0,$B$3,1)"

    stats = [
        (7, "Average monthly return", "=AVERAGE({})", PCT2),
        (8, "Expected annual return = (1 + avg)^12 − 1", "=(1+AVERAGE({}))^12-1", PCT2),
        (9, "Annual volatility = monthly st. dev. × √12", "=STDEV({})*SQRT(12)", PCT2),
    ]
    for r, label, f, fmt in stats:
        put(dr, f"A{r}", label)
        for col, dcol in (("B", "B"), ("C", "C"), ("D", "D")):
            put(dr, f"{col}{r}", f.format(rng(dcol)), BLACK, fmt)
    put(dr, "A11", "Correlation with SPY")
    put(dr, "B11", f"=CORREL({rng('B')},{rng('C')})", BLACK, NUM)
    put(dr, "D11", f"=CORREL({rng('D')},{rng('C')})", BLACK, NUM)
    put(dr, "A12", "Beta to SPY = SLOPE")
    put(dr, "B12", f"=SLOPE({rng('B')},{rng('C')})", BLACK, NUM)
    put(dr, "D12", f"=SLOPE({rng('D')},{rng('C')})", BLACK, NUM)
    put(dr, "A13", "R² = RSQ")
    put(dr, "B13", f"=RSQ({rng('B')},{rng('C')})", BLACK, NUM)
    put(dr, "A16", "Intercept (monthly) = INTERCEPT")
    put(dr, "B16", f"=INTERCEPT({rng('B')},{rng('C')})", BLACK, PCT2)
    put(dr, "A14", "Strength Index, window average")
    put(dr, "B14", f"=AVERAGE({rng('E')})", BLACK, "0.0")
    put(dr, "A15", "Strength Index, latest month end")
    put(dr, "B15", "=INDEX(Data!$E:$E,$B$2+1)", BLACK, "0.0")
    widths(dr, {"A": 46, "B": 14, "C": 14, "D": 14})

    # ------------------------------------------------------------------ Scenarios
    sc = wb.create_sheet("Scenarios", 3)
    put(sc, "A1", "Scenarios", TITLE)
    put(sc, "A2", "Parameters per scenario (annual, as fractions). Fund fee changes: XAR, SPY, ITA = input minus published value.", NOTE)
    put(sc, "A3", "Fee change XAR / SPY / ITA")
    put(sc, "B3", "=Inputs!$B$27-Inputs!$C$27", GREEN, '0.000%')
    put(sc, "C3", "=Inputs!$B$28-Inputs!$C$28", GREEN, '0.000%')
    put(sc, "D3", "=Inputs!$B$29-Inputs!$C$29", GREEN, '0.000%')
    put(sc, "E3", "Strength Index adj.")
    put(sc, "F3", f"={R['tilt']}/100*({R['siNow']}-{R['siMean']})/10", GREEN, PCT2)
    header(sc, 4, ["Scenario", "Risky fund", "Risky return", "Risky volatility", "SPY return", "SPY volatility", "Correlation", "Portfolio fee", "Limit test", "Description"])
    T = R["T"]
    scen = [
        ("Baseline", "XAR", f"={R['mx']}+$F$3-$B$3", f"={R['vx']}", f"={R['ms']}-$C$3", f"={R['vs']}", f"={R['rho']}", 0, "Bad-market",
         "Historical returns and volatility"),
        ("Less favorable", "XAR", f"={R['beta']}*{R['lfSpy']}+{R['lfShock']}-$B$3", f"={R['vx']}*{R['lfVol']}", f"={R['lfSpy']}-$C$3",
         f"={R['vs']}*{R['lfVol']}", f"={R['rho']}", 0, f"={R['lfBasis']}", "Weak year: XAR = beta × SPY weak-year return + defense shock; volatility × multiplier"),
        ("ITA instead of XAR", "ITA", f"={R['mi']}-$D$3", f"={R['vi']}", f"={R['ms']}-$C$3", f"={R['vs']}", f"={R['rhoI']}", 0, "Bad-market",
         "Additional question: cap-weighted ITA instead of equal-weight XAR"),
        ("Higher fees", "XAR", "=C5", "=D5", "=E5", "=F5", "=G5", f"={R['extraFee']}", "Bad-market", "Additional question: baseline plus an extra fee on the whole portfolio"),
        ("Index flips negative", "XAR", f"={R['mx']}+{R['btYear']}*({R['flip']}-{R['siMean']})-$B$3", "=D5", "=E5", "=F5", "=G5", 0, "Bad-market",
         "Additional question: baseline with XAR's return moved by the backtest slope × (flipped level − average)"),
    ]
    for i, row in enumerate(scen):
        r = 5 + i
        for j, v in enumerate(row):
            col = "ABCDEFGHIJ"[j]
            fmt = PCT2 if col in "CDEFH" else (NUM if col == "G" else None)
            font = BLACK if not (isinstance(v, str) and "Inputs!" in v) else GREEN
            put(sc, f"{col}{r}", v, font, fmt)
    header(sc, 11, ["Scenario", "Allocation", "Portfolio return μp", "Portfolio volatility σp", "Log mean", "Log st. dev.",
                    "Expected value", "Bad-market value", "Chance of losing > limit", "Meets limit?"])
    r = 12
    for i in range(len(scen)):
        p = 5 + i
        for j in range(4):
            a = f"Inputs!${'BCDE'[j]}$13"
            put(sc, f"A{r}", f"=$A${p}")
            put(sc, f"B{r}", f"={a}", GREEN, "0%")
            put(sc, f"C{r}", f"=B{r}*$C${p}+(1-B{r})*$E${p}", BLACK, PCT2)
            put(sc, f"D{r}", f"=SQRT(B{r}^2*$D${p}^2+(1-B{r})^2*$F${p}^2+2*B{r}*(1-B{r})*$G${p}*$D${p}*$F${p})", BLACK, PCT2)
            put(sc, f"E{r}", f"={T}*LN((1+C{r})*(1-$H${p}))-0.5*D{r}^2*{T}", BLACK, "0.0000")
            put(sc, f"F{r}", f"=D{r}*SQRT({T})", BLACK, "0.0000")
            put(sc, f"G{r}", f"={R['amount']}*((1+C{r})*(1-$H${p}))^{T}", BLACK, USD)
            put(sc, f"H{r}", f"={R['amount']}*EXP(E{r}+{R['z']}*F{r})", BLACK, USD)
            put(sc, f"I{r}", f"=NORMSDIST((LN(1-{R['limit']})-E{r})/F{r})", BLACK, PCT)
            put(sc, f"J{r}", f"=IF(IF($I${p}=\"Expected\",G{r},H{r})>={R['floor']},\"Yes\",\"No\")", BLACK)
            r += 1
    put(sc, f"A{r + 1}", "Allocation means the share in the risky fund (XAR, or ITA in that scenario); the rest stays in SPY.", NOTE)
    widths(sc, {"A": 22, "B": 11, "C": 14, "D": 15, "E": 12, "F": 12, "G": 14, "H": 15, "I": 14, "J": 60})
    sc.freeze_panes = "B12"

    # ------------------------------------------------------------------ Recommendation
    rc = wb.create_sheet("Recommendation", 1)
    put(rc, "A1", "Recommendation", TITLE)
    put(rc, "A2", "Largest allocation that meets the client's loss limit. Everything here is a formula on the Scenarios sheet.", NOTE)
    header(rc, 4, ["Scenario", "Largest allocation meeting the limit", "Any allocation meets?"])

    def block(i):
        s = 12 + 4 * i
        return f"Scenarios!$B${s}:$B${s + 3}", f"Scenarios!$J${s}:$J${s + 3}"

    for i, name in enumerate([s[0] for s in scen]):
        r = 5 + i
        b, m = block(i)
        put(rc, f"A{r}", f"=Scenarios!$A${5 + i}", GREEN)
        put(rc, f"C{r}", f"=IF(COUNTIF({m},\"Yes\")>0,\"Yes\",\"No\")")
        put(rc, f"B{r}", f"=IF(C{r}=\"Yes\",SUMPRODUCT(MAX(({m}=\"Yes\")*{b})),\"None\")", BLACK, "0%")
    bb, bm = block(0)
    _, lm = block(1)
    put(rc, "A11", "Recommended XAR allocation (meets the limit in BOTH baseline and less favorable)", BOLD)
    put(rc, "B11", f"=IF(SUMPRODUCT(({bm}=\"Yes\")*({lm}=\"Yes\"))>0,SUMPRODUCT(MAX(({bm}=\"Yes\")*({lm}=\"Yes\")*{bb})),\"None\")", BOLD, "0%", GOOD)
    put(rc, "A12", "In words")
    put(rc, "B12", "=IF(B11=\"None\",\"Keep 0% in XAR: no allocation meets the limit in both cases.\",\"Up to \"&TEXT(B11,\"0%\")&\" in XAR.\")")
    put(rc, "A13", "Does the advice change between baseline and less favorable?")
    put(rc, "B13", "=IF(B5=B6,\"No: both cases allow the same allocation.\",IF(OR(B6=\"None\",AND(B5<>\"None\",N(B6)<N(B5))),\"Yes: the less favorable case allows less XAR than the baseline.\",\"No: the less favorable case allows more, so the baseline's bad-year test sets the limit.\"))")
    put(rc, "A15", "Additional question: ITA instead of XAR, at the recommended allocation", BOLD)
    put(rc, "A16", "XAR bad-market value / ITA bad-market value")
    put(rc, "B16", "=IF(B11=\"None\",\"n/a\",INDEX(Scenarios!$H$12:$H$15,MATCH(B11,Scenarios!$B$12:$B$15,0)))", BLACK, USD)
    put(rc, "C16", "=IF(B11=\"None\",\"n/a\",INDEX(Scenarios!$H$20:$H$23,MATCH(B11,Scenarios!$B$20:$B$23,0)))", BLACK, USD)
    put(rc, "A17", "XAR expected value / ITA expected value")
    put(rc, "B17", "=IF(B11=\"None\",\"n/a\",INDEX(Scenarios!$G$12:$G$15,MATCH(B11,Scenarios!$B$12:$B$15,0)))", BLACK, USD)
    put(rc, "C17", "=IF(B11=\"None\",\"n/a\",INDEX(Scenarios!$G$20:$G$23,MATCH(B11,Scenarios!$B$20:$B$23,0)))", BLACK, USD)
    put(rc, "A19", "For research and education only. This is not investment advice.", NOTE)
    widths(rc, {"A": 70, "B": 34, "C": 22})

    # ------------------------------------------------------------------ Stress
    st = wb.create_sheet("Stress", 4)
    put(st, "A1", "Stress test: a market crash (fixed what-if, not a probability)", TITLE)
    put(st, "A3", "XAR move = beta × SPY crash + defense shock")
    put(st, "B3", f"={R['beta']}*{R['crash']}+{R['lfShock']}", GREEN, PCT)
    header(st, 5, ["XAR allocation", "Ending value", "Loss", "Within limit?"])
    for j in range(4):
        r = 6 + j
        put(st, f"A{r}", f"=Inputs!${'BCDE'[j]}$13", GREEN, "0%")
        put(st, f"B{r}", f"={R['amount']}*(1+A{r}*$B$3+(1-A{r})*{R['crash']})", BLACK, USD)
        put(st, f"C{r}", f"=B{r}/{R['amount']}-1", BLACK, PCT)
        put(st, f"D{r}", f"=IF(B{r}>={R['floor']},\"Yes\",\"No\")")
    widths(st, {"A": 46, "B": 14, "C": 12, "D": 14})

    # ------------------------------------------------------------------ MonteCarlo
    mc = wb.create_sheet("MonteCarlo")
    put(mc, "A1", "Monte Carlo cross-check (baseline, 1,000 simulated years; press F9 to redraw)", TITLE)
    put(mc, "A2", "Each fund's growth is simulated separately and correlated; the portfolio is a buy-and-hold mix, so it isn't exactly lognormal. Compare with the formula on Scenarios.", NOTE)
    put(mc, "A3", "XAR log mean / sd")
    put(mc, "B3", f"={T}*LN(1+Scenarios!$C$5)-0.5*Scenarios!$D$5^2*{T}", GREEN, "0.0000")
    put(mc, "C3", f"=Scenarios!$D$5*SQRT({T})", GREEN, "0.0000")
    put(mc, "A4", "SPY log mean / sd")
    put(mc, "B4", f"={T}*LN(1+Scenarios!$E$5)-0.5*Scenarios!$F$5^2*{T}", GREEN, "0.0000")
    put(mc, "C4", f"=Scenarios!$F$5*SQRT({T})", GREEN, "0.0000")
    put(mc, "A5", "Correlation")
    put(mc, "B5", "=Scenarios!$G$5", GREEN, NUM)
    header(mc, 7, ["Summary", "Alloc 1", "Alloc 2", "Alloc 3", "Alloc 4"], col=1)
    header(mc, 13, ["Path", "Z1", "Z2", "Z SPY", "XAR growth", "SPY growth"] + [f"Value, alloc {k}" for k in range(1, 5)])
    first, last = 14, 14 + 999
    for i in range(1000):
        r = first + i
        mc.cell(row=r, column=1, value=i + 1)
        mc.cell(row=r, column=2, value="=NORMSINV(RAND())")
        mc.cell(row=r, column=3, value="=NORMSINV(RAND())")
        mc.cell(row=r, column=4, value=f"=$B$5*B{r}+SQRT(1-$B$5^2)*C{r}")
        mc.cell(row=r, column=5, value=f"=EXP($B$3+$C$3*B{r})")
        mc.cell(row=r, column=6, value=f"=EXP($B$4+$C$4*D{r})")
        for k in range(4):
            a = f"Inputs!${'BCDE'[k]}$13"
            c = mc.cell(row=r, column=7 + k, value=f"={R['amount']}*({a}*E{r}+(1-{a})*F{r})")
            c.number_format = USD
    labels = [("Allocation", None), ("Average ending value", USD), ("Bad-market value (percentile)", USD), ("Chance of losing > limit", PCT)]
    for k in range(4):
        col = "BCDE"[k]
        vcol = "GHIJ"[k]
        rngv = f"${vcol}${first}:${vcol}${last}"
        put(mc, f"{col}8", f"=Inputs!${'BCDE'[k]}$13", GREEN, "0%")
        put(mc, f"{col}9", f"=AVERAGE({rngv})", BLACK, USD)
        put(mc, f"{col}10", f"=PERCENTILE({rngv},{R['conf']})", BLACK, USD)
        put(mc, f"{col}11", f"=COUNTIF({rngv},\"<\"&{R['floor']})/1000", BLACK, PCT)
    for j, (t, _) in enumerate(labels):
        put(mc, f"A{8 + j}", t)
    widths(mc, {"A": 30, "B": 12, "C": 12, "D": 12, "E": 12, "F": 12, "G": 15, "H": 15, "I": 15, "J": 15})
    mc.freeze_panes = "A14"

    # ------------------------------------------------------------------ Checks
    ck = wb.create_sheet("Checks")
    put(ck, "A1", "Checks", TITLE)
    put(ck, "A2", "Independent calculations that should agree with the model. Status turns to CHECK if one doesn't.", NOTE)
    header(ck, 4, ["Check", "Expected (independent)", "Actual (this workbook)", "Difference", "Tolerance", "Status", "How the expected value was found"])
    beta_py = drv["coef"]["beta"]["est"]
    checks = [
        ("Beta of XAR to SPY (60 months)", beta_py, "=Drivers!B12", 0.0005, NUM,
         f"Python statsmodels OLS on the site's Drivers tab ({drv['period']}); data/drivers_results.js. Applies when the data window is 60."),
        ("R² of XAR on SPY (60 months)", drv["r2"], "=Drivers!B13", 0.0005, NUM, "Same regression, R²"),
        ("Expected value at 0% XAR = amount × (1 + SPY return)^T", f"={R['amount']}*(1+Scenarios!E5)^{T}", "=Scenarios!G12", 0.5, USD,
         "Hand formula: with no XAR the portfolio is just SPY"),
        ("Bad-market value at 0% XAR, by hand", f"={R['amount']}*EXP({T}*LN(1+Scenarios!E5)-0.5*Scenarios!F5^2*{T}+{R['z']}*Scenarios!F5*SQRT({T}))",
         "=Scenarios!H12", 0.5, USD, "Lognormal formula written out with SPY's numbers only"),
        ("Portfolio volatility at 25% XAR, by hand", "=SQRT(0.25^2*Scenarios!D5^2+0.75^2*Scenarios!F5^2+2*0.25*0.75*Scenarios!G5*Scenarios!D5*Scenarios!F5)",
         "=INDEX(Scenarios!D12:D15,MATCH(0.25,Scenarios!B12:B15,0))", 0.00001, PCT2, "Two-asset volatility formula with w = 25% (needs 25% in the allocation list)"),
        ("Monte Carlo vs formula: bad-market value, allocation 4", "=MonteCarlo!E10", "=Scenarios!H15", "=0.03*Scenarios!H15", USD,
         "1,000 random paths; expect within about 3% (changes with F9)"),
        ("Monte Carlo vs formula: chance of losing > limit, allocation 4", "=MonteCarlo!E11", "=Scenarios!I15", 0.03, PCT,
         "Within 3 percentage points"),
        ("Higher volatility lowers the bad-market value (25% XAR)", "=Checks!C20", "=Checks!G20", 0, USD,
         "Expected column = value at 15% XAR volatility; actual = value at 35%. Status OK when actual is lower."),
    ]
    for i, (label, exp, act, tol, fmt, how) in enumerate(checks):
        r = 5 + i
        put(ck, f"A{r}", label)
        put(ck, f"B{r}", exp, BLUE if not isinstance(exp, str) else BLACK, fmt)
        put(ck, f"C{r}", act, GREEN, fmt)
        put(ck, f"D{r}", f"=C{r}-B{r}", BLACK, fmt)
        put(ck, f"E{r}", tol, BLUE if not isinstance(tol, str) else BLACK, fmt)
        if i == len(checks) - 1:
            put(ck, f"F{r}", f"=IF(C{r}<B{r},\"OK\",\"CHECK\")")
        else:
            put(ck, f"F{r}", f"=IF(ABS(D{r})<=E{r},\"OK\",\"CHECK\")")
        put(ck, f"G{r}", how, NOTE)
    put(ck, "A15", "Strength Index backtest (from the site, data/strength.js)", BOLD)
    put(ck, "A16", "Slope: next-month XAR return (%) per index point")
    put(ck, "B16", bt["coef"], BLUE, "0.0000")
    put(ck, "A17", "p-value (needs < 0.05 to be significant)")
    put(ck, "B17", bt["p"], BLUE, "0.000")
    put(ck, "C17", "=IF(B17<0.05,\"Significant\",\"Not significant: keep the adjustment at 0\")")

    put(ck, "A19", "Sensitivity: bad-market value (baseline) as XAR volatility changes", BOLD)
    vols = [0.15, 0.20, 0.25, 0.30, 0.35]
    put(ck, "B19", "")
    for j, v in enumerate(vols):
        put(ck, f"{'CDEFG'[j]}19", v, BLUE, "0%")
    for k in range(4):
        r = 20 + k
        a = f"Inputs!${'BCDE'[k]}$13"
        if k == 0:
            a = "0.25"
            put(ck, f"A{r}", 0.25, BLUE, "0%")
        else:
            put(ck, f"A{r}", f"={a}", GREEN, "0%")
        w = f"$A{r}"
        for j in range(5):
            v = f"{'CDEFG'[j]}$19"
            sg = f"SQRT({w}^2*{v}^2+(1-{w})^2*Scenarios!$F$5^2+2*{w}*(1-{w})*Scenarios!$G$5*{v}*Scenarios!$F$5)"
            mu = f"({w}*Scenarios!$C$5+(1-{w})*Scenarios!$E$5)"
            put(ck, f"{'CDEFG'[j]}{r}", f"={R['amount']}*EXP({T}*LN(1+{mu})-0.5*{sg}^2*{T}+{R['z']}*{sg}*SQRT({T}))", BLACK, USD)
    put(ck, "A24", "Row 20 is fixed at 25% XAR for the check above; rows 21–23 follow allocations 2–4.", NOTE)
    widths(ck, {"A": 60, "B": 20, "C": 20, "D": 14, "E": 12, "F": 10, "G": 80})

    wb.properties.creator = "XAR Defense Analysis (scripts/build_workbook.py)"
    for ws in wb.worksheets:
        ws.sheet_view.showGridLines = ws.title not in ("README",)
    return wb


def main():
    force = "--force" in sys.argv
    data = load_js(ROOT / "data" / "advice_data.js")
    if not data or not data.get("months"):
        print("No advice data yet; skipping workbook")
        return
    drv = load_js(ROOT / "data" / "drivers_results.js")["drivers"]["S&P 500 returns"]
    S = load_js(ROOT / "data" / "strength.js")
    bt = next(b for b in S["backtest"] if b["kind"] == "Predict next month" and b["y"] == "Next month XAR return")
    # Rebuild only when a month of returns completes (or this script changes). The Strength Index
    # values are rescored for a few weeks after each month ends; they refresh with the next
    # monthly rebuild.
    # Yahoo's dividend-adjusted prices also wobble in the 4th decimal between downloads, so the
    # check is on which months exist, not on their exact values.
    src = json.dumps([[m[0] for m in data["months"]], Path(__file__).read_text(encoding="utf-8")], sort_keys=True)
    digest = hashlib.sha256(src.encode()).hexdigest()
    if not force and OUT.exists() and STAMP.exists() and STAMP.read_text().strip() == digest:
        print("Workbook up to date; no rebuild needed")
        return
    OUT.parent.mkdir(parents=True, exist_ok=True)
    build(data, drv, bt).save(OUT)
    STAMP.write_text(digest + "\n")
    print(f"Workbook built: {OUT.relative_to(ROOT)} ({len(data['months'])} months)")


if __name__ == "__main__":
    main()

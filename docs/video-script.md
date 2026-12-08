# Video script (target: 6 minutes, limit 5–7)

Show the real site and the Excel file the whole time. Don't read slides. Numbers are the defaults as of December 7, 2026, so check them on screen before recording. Do one practice run with a timer; most first takes run long.

Recording setup: share the browser and Excel in Zoom or OBS, record at 1080p, and export to MP4.

---

## 0:00–0:45 · Will · The question and the answer

*[Advice tab, recommendation box visible]*

"Our client has $100,000 in an S&P 500 fund and asked whether to move part of it into XAR, the equal-weight aerospace and defense ETF, for the next year: 0, 10, 25 or 50 percent. Their rule: don't lose more than 15% in a bad market, which we define as a 1-in-20 bad year.

Our answer: up to 25% in XAR. At 50%, a 1-in-20 bad year takes them below the $85,000 floor. We'll also show why ITA might be the better way to own defense."

## 0:45–2:15 · Nathaniel · Where the numbers come from

*[XAR Watch → Drivers → Strength Index]*

- **XAR Watch:** "This site updates itself every couple of hours on weekdays. A GitHub workflow pulls prices from Yahoo Finance and defense headlines."
- **Drivers, click S&P 500 returns:** "First we measured the market factor. XAR's beta is about 1.06, and the market explains about half its monthly movement. So most of what XAR does is just the market."
- **Strength Index:** "This was our original idea: score every defense headline +1, 0 or −1, like card counting. We collected 26,568 headlines going back to 2021."
- **'Does it work?' table:** "We tested it honestly, using only what was known at the time. It doesn't predict next month's return: the p-value is 0.91. So our model gives it zero weight. That was a hard call, because it was our idea, but the data didn't support it."

## 2:15–4:15 · Will · Live demo: change the inputs

*[Advice tab, scenario tables]*

- "Three scenarios: the baseline from history, a weak year where SPY is down 5% and defense takes an extra 5-point hit, and our additional question: ITA instead of XAR."
- **Live change 1, the allocation:** "Watch 50%: its bad-market value is $84,589, below the floor." Then type **35** into the allocations list: `0, 10, 25, 35, 50`. "35% passes at $85,711, so the recommendation moves up to 35%. The table, chart and recommendation all update immediately." Reset.
- **Live change 2, the weak year:** set *SPY return in a weak year* from −5 to **−15**. "Now even a 10% XAR position pushes the weak year's expected value below $85,000, so the recommendation drops to keep 0% in XAR." Press **Reset to defaults** afterwards.
- **Live change 3, volatility:** raise *XAR annual volatility* from 23.42 to **30**. "More risk lowers the bad-year value: 25% now fails ($83,975), and the recommendation drops to 10%." Reset.
- *[Switch to Excel]* "Same model in Excel. Every cell's a formula. Change the weak-year return on the Inputs sheet, and the Recommendation sheet updates."
- **ITA:** "Our additional question changed the advice. Over five years ITA returned more with less volatility. At 25%, its bad-year value is $88,332 vs. $86,191 for XAR."

## 4:15–5:15 · Nathaniel · Checking the AI's work

*[Advice tab, Checks section; then Excel, Checks sheet]*

- "We had an AI agent build the Advice tab and the Excel model, so we checked it three ways:
  1. **Beta:** Excel's SLOPE gives 1.0563, exactly the same as the Python regression on the Drivers tab.
  2. **Simulation:** the shortcut formula vs. a 10,000-path simulation agree within half a percent.
  3. **By hand:** [describe the calculator check you did, e.g. the 0% bad-market value]."
- "The agent also made mistakes we caught in its output. One sentence said the weak-year case allowed 'only' 50%, when 50 is *more* than 25. It fixed the logic."

## 5:15–6:15 · Both · A decision we made differently from the AI

- **Will:** "The AI recommended reusing my partner's archive of headlines so the index would fill in right away. We chose to collect our own instead, so every number on our site comes from our own pipeline and the backtest has no hindsight. It took 44 minutes, and the results are ours."
- **Nathaniel:** "And when we gave the AI a −20% crash as our less favorable case, it showed us that our own brief didn't work: the client's current portfolio already fails at −20%, so every option failed. We redesigned it as a weak year and kept the crash as a stress test. The lesson for the client: if they can't accept a 20% loss in a crash, the answer is cash or bonds, not a different defense allocation."
- **Will:** "So: up to 25% in XAR, consider ITA, and know the crash risk. Thanks."

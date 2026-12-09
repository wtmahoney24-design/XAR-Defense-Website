# Should you add XAR to your portfolio? Draft report

**Prepared for:** Jordan Ellis (fictional client)
**Prepared by:** Will Mahoney and Nathaniel Hughes
**Date:** December 9, 2026
**Data:** monthly total returns through November 2026; model run December 9, 2026

> For research and education only. This is not investment advice.

Every number in this draft comes from the Advice tab (https://wtmahoney24-design.github.io/XAR-Defense-Website/#advice) or the Excel model (`analysis/XAR_Advice_Model.xlsx`) with default inputs. The source sheet is given in brackets. The numbers update as new months of data come in, so re-check them before submitting.

---

## 1. Recommendation

**Move up to 25% of the portfolio ($25,000) into XAR, and no more.**

- At 25% in XAR, a 1-in-20 bad year still leaves an estimated **$86,191**, above the **$85,000** floor your 15% loss limit sets. Expected value after 12 months: **$114,223**, vs. **$112,780** for staying 100% in SPY. [Scenarios, Baseline]
- At 50%, a 1-in-20 bad year leaves **$84,589**, below the floor, so 50% doesn't meet your limit. [Scenarios, Baseline]
- **Consider ITA instead of XAR.** Over the last five years, ITA (cap-weighted aerospace and defense) had a higher return and lower volatility than XAR (equal-weight). At 25%, ITA's bad-market value is **$88,332** vs. **$86,191** for XAR. [Scenarios, ITA instead of XAR] We present this as an alternative for you to consider, not as part of the main recommendation, because you asked specifically about XAR.
- **One caution:** in a severe crash (S&P 500 −20%), no stock-only portfolio stays within a 15% loss, with or without XAR. [Stress]

## 2. Your situation and question

You hold $100,000 in an S&P 500 fund (SPY) and asked whether to move part of it into XAR, the SPDR S&P Aerospace & Defense ETF, for the next 12 months. The choices are 0%, 10%, 25% or 50%. You don't want to lose more than 15% in a bad market. We treat a "bad market" as a 1-in-20 bad year (the 5th-percentile outcome).

## 3. Analysis

**What we measured** (last 60 months, Dec 2021 to Nov 2026, total returns with dividends) [Drivers]:

| | Expected annual return | Annual volatility | Correlation with SPY |
|---|---|---|---|
| XAR | 18.55% | 23.42% | 0.701 |
| SPY | 12.78% | 15.55% | — |
| ITA | 19.89% | 19.35% | 0.611 |

- **XAR moves with the market.** Its beta to the S&P 500 is **1.056**, and the market explains **49%** of its monthly movement (R² 0.49). [Drivers; matches the site's Drivers tab]
- **Our News Strength Index doesn't predict returns.** We collected 26,688 defense headlines since May 2021 and scored the 9,569 that were on topic (+1, 0 or −1 each). A backtest using only information available at the time found that the index level at month end doesn't predict next month's XAR return (p = 0.91) or XAR's return above the S&P 500 (p = 0.70). The model therefore gives it no weight. [Advice tab, Strength Index section]
- **Method:** each portfolio's expected return and volatility come from the two funds' returns, volatilities and correlation. The 1-in-20 bad-year value assumes 12-month growth is lognormal. A 10,000-path simulation of each fund separately agrees with this shortcut within 0.5%. [Advice tab, Checks; Excel, MonteCarlo]

## 4. Alternatives and scenarios

Ending value of $100,000 after 12 months. "Bad market" = 1-in-20 bad year. Floor = $85,000.

| XAR share | Baseline: expected | Baseline: bad market | Less favorable: expected | Crash (SPY −20%) | ITA instead: bad market |
|---|---|---|---|---|---|
| 0% | $112,780 | $86,278 ✓ | $95,000 ✓ | $80,000 ✗ | $86,278 ✓ |
| 10% | $113,357 | $86,445 ✓ | $94,472 ✓ | $79,388 ✗ | $87,285 ✓ |
| 25% | $114,223 | $86,191 ✓ | $93,680 ✓ | $78,470 ✗ | $88,332 ✓ |
| 50% | $115,665 | $84,589 ✗ | $92,360 ✓ | $76,940 ✗ | $88,784 ✓ |

[Scenarios; Stress]

- **Baseline:** historical returns and volatility. Up to 25% XAR meets the limit.
- **Less favorable (a weak year):**
  - **Assumptions:** the S&P 500 returns −5%, and XAR falls by its beta times that plus an extra 5 points for defense-specific bad news, such as a ceasefire or budget cut, for −10.3% in total. Volatility is 25% higher.
  - **Result:** expected losses run from 5.0% (0% XAR) to 7.6% (50% XAR). All are within 15%, so this case doesn't tighten the advice. The baseline's bad-year test is what limits XAR to 25%.
  - **For scale:** in a quarter of all rolling 12-month periods since 2011, XAR trailed its beta-implied return by at least 3.7 points.
- **Crash stress test:** a −20% S&P 500 year breaks the 15% limit at every allocation. Adding XAR makes the loss slightly larger (−20.0% at 0% to −23.1% at 50%).
- **Additional question: ITA instead of XAR.** Every ITA allocation up to 50% meets the limit, and ITA's bad-market values are higher than XAR's at every allocation. **The advice changes:** if the goal is defense exposure, ITA did the job with less risk over this period.
- **How sensitive is the advice?** [Advice tab, inputs changed one at a time]
  - **10 years of data instead of 5:** up to 50% meets the limit.
  - **XAR volatility of 30% instead of 23.42%:** up to 10% meets the limit.
  - **Weak year with SPY at −15%:** only 0% meets the limit.
  - **Loss limit of 10%:** no allocation meets it, not even staying 100% in SPY.

  The 25% answer depends on the last five years being a fair guide.
- **Other questions in the model:**
  - **Higher fees** (an extra 1% a year on the whole portfolio): the advice stays at 25%, and the bad-market value at 25% falls to $85,329.
  - **Strength Index flips negative:** the advice stays at 25%.

## 5. Assumptions, limitations and sources

**Assumptions:** the next 12 months behave like the last 60 months. Growth is lognormal. The portfolio is bought and held with no rebalancing. There are no taxes or trading costs. Fund returns are already net of each fund's expense ratio (XAR 0.35%, SPY 0.0945%, ITA 0.38%).

**Limitations:**
- **History:** five years is a short history, and it includes an unusual period for defense spending. The SPY return of 12.78% a year is high by long-run standards.
- **Model:** real returns have fatter tails than a lognormal model, and correlations rise in crises.
- **Not yet included:** analyst consensus price targets, geopolitical risk data and NDAA event studies. These are next steps.

**Sources:**
- **Prices:** Yahoo Finance via yfinance (dividend-adjusted daily closes, converted to monthly returns).
- **Expense ratios:** fund websites (ssga.com, ishares.com), December 2026.
- **Headlines:** Google News, Defense News and Breaking Defense, scored by our own rules.
- **Our tools:** our site and Excel model.

## 6. How we used AI

[Summarize from `docs/ai-log.md` and `docs/decisions.md`. Keep it to about half a page.]

- **Delegating to an agent:** Claude Code built and redesigned the website, the Advice tab and the Excel model. It stopped for our approval at each plan.
- **Where we overruled or changed the AI:** we collected our own headlines instead of reusing an archive (AI recommended reuse). We also redesigned the less favorable case after the AI showed our −20% brief made every option fail.
- **How we checked it:**
  - The beta in Excel (SLOPE) matches Python's regression (1.0563).
  - The Excel model and the site agree within $5.
  - The formula matches a 10,000-path simulation within 0.5%.
  - [ADD: the checks you did yourselves with a calculator.]
- **What we had to fix:** the wrong repo name; GitHub cancelling a queued data job; a recommendation sentence that said "only" when it meant "more"; Excel functions that needed changing.

## Appendix

- A. Selected prompts: [paste from the project: build prompt, redesign prompt, class-project prompt]
- B. Screenshots: [from ai-log.md]
- C. Excel model: Checks sheet (all OK)
- D. Strength Index backtest table from the site

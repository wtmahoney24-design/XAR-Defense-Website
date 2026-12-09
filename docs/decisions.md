# Important decisions made while working with AI

The assignment asks for at least two important decisions, why we made them, and how they affected the analysis. Pick the two strongest for the report and video. 

---

## 1. Collecting our own headlines instead of reusing an archive (our choice, against the AI's recommendation)

- **What the AI suggested:** reuse the reference site's archive of public Google News headlines (2021–2026) so the News Strength Index would fill in immediately. It marked that option "Recommended."
- **What we decided:** collect our own headlines with a one-time job that the AI said could take up to about 4.5 hours.
- **Why:** Every number on our site should come from our own pipeline, so we can stand behind it, and the backtest should only use data we collected, with no hindsight.
- **Effect on the analysis:** the job ran in 44 minutes and collected 26,568 headlines from May 2021 on. The Strength Index and its backtest are built entirely from our own collection. This is the strongest example of "a choice we made that was different from what AI produced."

## 2. Redesigning the less favorable case after finding our brief couldn't work

- **What our brief said:** test a −20% S&P 500 drop against the client's 15% loss limit.
- **What the AI found:** the client's current portfolio (100% SPY) already loses 20% in that case, so every allocation would fail and the comparison would tell the client nothing.
- **What we decided:** use a weak year instead: SPY −5%, XAR = beta × SPY + a −5 point defense-specific shock, volatility × 1.25. Keep the −20% crash as a separate stress-test row that shows no stock-only portfolio meets the limit in a crash.
- **Why:** a scenario should help the client decide. The crash row still tells them something true: if they can't accept a 20% loss, the answer is cash or bonds, not a different XAR allocation.
- **Effect:** the recommendation now comes from the baseline's 1-in-20 test: **up to 25% in XAR**. 50% fails the limit, with a bad-market value of $84,589 against a floor of $85,000.
- **Follow-up decision the agent made, for you to confirm:** testing the weak year on its *own* 1-in-20 outcome also made every allocation fail, because it counts bad luck twice. The default test for that case is now the weak year's *expected* outcome, with a switch to change it back. We agreed with this change, because a 1-in-20 outcome inside an already-bad year counts bad luck twice.

## 3. Letting the backtest overrule the Strength Index

- **Data:** the backtest shows the month-end index doesn't predict next month's XAR return (slope 0.0029% per point, p = 0.91, R² = 0.0002, 66 months). It doesn't predict XAR's return above the S&P 500 either (p = 0.70).
- **What we decided:** set the index's adjustment to XAR's expected return to 0 by default, and replace "What if the index flips negative?" with "ITA instead of XAR" as the main additional question. The index scenario is still available on the Advice tab and is labelled as indistinguishable from zero.
- **Why:** building a recommendation on an effect our own test can't find would be misleading, even though the index was the original idea behind the project.
- **Effect:** the ITA question produced a useful finding. Over the last 60 months, ITA had a higher return (19.89% vs. 18.55% a year) *and* lower volatility (19.35% vs. 23.42%) than XAR. At 25%, ITA's bad-market value is $88,332 vs. $86,191 for XAR, and every ITA allocation up to 50% meets the limit.

## 4. Measuring the market factor before any defense driver

- **What it is:** the Drivers tab regresses XAR on the S&P 500 first (beta 1.06, R² 0.49), before testing defense-specific drivers.
- **Why:** without it, a "driver" might just be picking up the whole market moving. About half of XAR's monthly movement is the market.
- **Effect:** the less favorable case and the crash test derive XAR's move from this beta, and the alpha (p = 0.57) is left out because it isn't significant.
- **Who decided:** we built this order into the reference site together before this project. The AI kept it when porting the site, and we kept it because the Advice tab depends on the measured beta.

## 5. Keeping a partner's results off our site

- **What happened:** when copying the reference site's design, the AI was told not to copy Nathaniel's projections, findings or scores, and to generate our own data with the same pipeline.
- **Why:** each site should only show numbers produced by its own runs.
- **Effect:** the Projections and Findings tabs started empty, and every analysis number comes from our own data. On Dec 9 we filled them with our own findings and a first projection logged before its outcome.

# AI log

How we (Will Mahoney and Nathaniel Hughes) used generative AI on the XAR Defense Analysis project. Times are US Eastern. Tools: Claude (chat) and Claude Code (agent working in the GitHub repo).

Add your own entries as you go, and replace each [SCREENSHOT: …] with the image.

---

## 2026-12-02: First website build (agent task)

- **What we asked:** Claude helped write a build prompt (saved in the project as `claude-code-build-prompt.md`): a five-page static site (Home, Methodology, Roadmap, Projection Log, About), navy-and-white, no frameworks, no invented results, deployed to GitHub Pages.
- **What the agent did:** proposed an outline and file structure and waited for approval, installed Git and the GitHub CLI, created the repo, committed, pushed and turned on GitHub Pages.
- **What we had to do ourselves:** sign in to GitHub with `gh auth login`. The agent correctly refused to handle a password or token.
- **What didn't match:** the prompt asked for a repo named `xar-defense-analysis`, but the repo ended up as `XAR-Defense-Website`. That caused a problem later (see Dec 7).
- [SCREENSHOT: the build prompt and the agent's proposed outline]

## 2026-12-07 2:28 pm: Matching the partner site

- **Goal:** make Will's site look and work like the site Nathaniel and Will built at nathanielh34.github.io/xar-defense-analysis.
- **AI's first attempt:** Claude tried to read the live page but couldn't see its CSS or scripts. Instead of guessing colors and fonts, it wrote a prompt that told the agent to clone the reference repo and copy the design from the actual code.
- [SCREENSHOT: the "match the reference" prompt]

## 2026-12-07 2:38 pm: Redesign (multi-step agent task)

The agent completed this in steps, stopping for our approval:

1. Cloned the reference repo and read its HTML, CSS, JavaScript, data files and GitHub Actions workflows.
2. Wrote a report on its colors, fonts, layout, tabs, components, chart library and data pipeline, then proposed a plan and **stopped for approval**.
3. **Found a problem we hadn't noticed:** our repo name didn't match the prompt (`XAR-Defense-Website` vs. `xar-defense-analysis`), so the live URL in the prompt was wrong. It also found it couldn't push until the Claude GitHub App had access to the repo, and told us how to fix that.
4. Asked us two decisions:
   - **Headline archive:** reuse the reference site's archive of public headlines (AI's recommendation), or collect our own? **We chose to collect our own** (see decisions.md).
   - **Data format:** we didn't answer, so the agent took the reference's format (`data/*.js`) and said so.
5. Ported the code, styles, data scripts and workflows. It pointed every link at our repo and left out Nathaniel's results, projections and findings so they wouldn't appear as ours.
6. **Ran into a problem with GitHub Actions:** both workflows share one queue, and GitHub cancelled the waiting backfill runs when newer runs joined. The agent noticed the "cancelled" status, waited for the market update to finish and restarted the backfill. The backfill then completed in 44 minutes.
7. Compared our site with the reference at desktop and phone widths and listed the remaining differences.

- [SCREENSHOT: the agent's report and plan, before approval]
- [SCREENSHOT: the decision questions and our answers]
- [SCREENSHOT: GitHub Actions showing the cancelled backfill, then the successful rerun]

## 2026-12-07 3:04 pm: Content edit

- We had the agent remove the "Why it's tricky" and "About" sections from the Overview. Their content was background we'd rather explain ourselves in the report and video, and the About section still held placeholder text ("[Author bio coming soon]"). We wanted the Overview to lead with the project itself.

## 2026-12-07 3:08 pm: Planning the class project with AI

- We uploaded the assignment and asked Claude for a plan. It mapped each requirement to our project. It recommended an Excel model so the grader can change inputs without setup, proposed a client framing ($100,000 in SPY, 0/10/25/50% XAR, 15% loss limit, 12 months) and suggested cutting analyst targets, geopolitical risk data and NDAA event studies to fit the deadline.
- We then had Claude write a single prompt for the agent to carry out the plan (saved in the project as `claude-code-class-project-prompt.md`).
- [SCREENSHOT: the plan and the prompt]

## 2026-12-07 9:29 pm: Advice tab, Excel model and docs (multi-step agent task)

**Before building, the agent checked the data and found three problems in our own brief:**

1. **The −20% less-favorable case couldn't work.** If SPY falls 20%, the client's current 100%-SPY portfolio already loses more than the 15% limit, so every allocation would fail and the recommendation would have nothing to choose between.
2. **The Strength Index has no predictive power.** Our own backtest found that the month-end index level doesn't predict next month's XAR return (slope 0.0029, p = 0.91, R² = 0.0002, 66 months). An "index flips negative" question would have rested on an effect the data doesn't show.
3. **The data couldn't support two of the checks we asked for.** `market.js` has price-only data, while the Drivers tab's beta uses total returns, so a recalculated beta wouldn't match. There was also no ITA price history.

**We chose:** a weak-year less favorable case (SPY −5%, a −5 point defense shock, 1.25× volatility) with the −20% crash kept as a separate stress row; "ITA instead of XAR" as the additional question; and a new data step (`scripts/advice_data.py`) for monthly total returns. All three were the agent's recommended options. We accepted them because we agreed: each one fixed a problem the data showed (every option failing at −20%, an index with p = 0.91, and no ITA or total-return data). We checked the key numbers ourselves afterward rather than taking them on trust.

**What the agent built:**
- The Advice tab on the site.
- `analysis/XAR_Advice_Model.xlsx`, with 9,390 live formulas.
- These docs.

**What it checked:**
- The beta recalculated in the browser matches the Python regression exactly (1.0563, R² 0.4919).
- The Excel numbers match the site within $5.
- The formula matches a 10,000-path simulation within 0.5%.
- The workbook recalculates in LibreOffice with zero errors.

**Mistakes the agent made and fixed:**
- **Wrong wording in the recommendation:** it said "the less favorable case allows *only* 50%" when 50% is *more* than the baseline's 25%. It caught this in its own test output and rewrote the logic.
- **Unsourced number:** a statistic about defense-specific shortfalls was typed into the page text. It changed it to be calculated live from the data.
- **Formula problem:** the first workbook used `NORM.S.INV` and `NORM.S.DIST`, which need a special prefix in files written by its Excel library. It switched to `NORMSINV` and `NORMSDIST`, which give identical results.
- **Layout:** scenario tables were too narrow and the chart axes showed odd values, so it fixed the layout.

**A decision the agent made on its own, which we need to review:** even the weak-year case failed for every allocation (including 0%) when tested on its own 1-in-20 bad outcome, because that counts bad luck twice. The agent changed the default test for that case to the weak year's *expected* outcome and added a switch to change it back. We agree: the less favorable case is already a bad year, so testing a 1-in-20 outcome inside it counts bad luck twice. We kept the switch so a grader can test it the stricter way.

- [SCREENSHOT: the agent's three-problem report and our answers]
- [SCREENSHOT: Advice tab recommendation box]
- [SCREENSHOT: Checks section: beta match and Monte Carlo comparison]
- [SCREENSHOT: Excel Checks sheet, all OK]

## 2026-12-09: Independent verification and final site fixes (Claude chat with repo access)

- **Independent check:** we asked Claude for a spreadsheet proving the website's analysis. It ran the site's own unchanged `assets/advice.js` on the same data to capture every displayed number, then built `XAR_Advice_Verification.xlsx`, which recalculates everything in Excel from the raw monthly returns (AVERAGE, STDEV.S, CORREL, SLOPE, NORM.S.INV, NORM.S.DIST) and runs its own 10,000-path Monte Carlo with different random numbers. Result: 73 of 73 checks pass, including six calculator-style hand checks with typed numbers.
- **Site fixes we asked for after reviewing the site:**
  - Filled the empty Findings and Projections tabs with six findings and one 12-month projection logged before its outcome.
  - Rewrote the Overview, which still described work we hadn't done (geopolitical risk data, four models, analyst consensus). It now matches the finished project and lists those items as next steps.
  - Made the Advice tab's intro update with the inputs, and changed the edited-input note from "default X" to "changed from X (default)."
  - Fixed wording that read "up to none of the choices" when no allocation met the limit.
- **AI mistake we caught:** Claude first told us the Drivers table showed five tested drivers as "Not tested." After checking the live page it found the table pulls its status from the analysis results and already shows them as Significant, and it corrected itself. We declined the change it had proposed.
- **Decision we made differently from the AI:** Claude offered to relabel the five untested drivers as "next steps." We kept the table as it was and covered those drivers in the Overview and the report's limitations instead.
- **Sensitivity results re-verified on the live site** (one input changed at a time): 120-month window → up to 50%; XAR volatility 30% or 35% → up to 10%; weak year at SPY −15% or −20% → 0%; loss limit 10% → 0%; loss limit 25% → up to 50%.

## Next entries (to add)

- Our own manual checks (calculator or a separate sheet) and what we found.
- Anything we change in the Advice tab, the workbook or the report after reviewing it.

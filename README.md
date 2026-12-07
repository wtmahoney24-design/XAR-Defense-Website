# XAR Defense Analysis

The XAR Defense Analysis studies what drives the price of the SPDR S&P Aerospace & Defense ETF (XAR) and tests whether projections built from those drivers can beat simple benchmarks.

**Live site:** https://wtmahoney24-design.github.io/XAR-Defense-Website/

> For research and education only. Nothing here is investment advice.

The site's design and data pipeline are adapted from [nathanielh34/xar-defense-analysis](https://github.com/nathanielh34/xar-defense-analysis), built with Nathaniel Hughes. All data on this site is produced by this repo's own workflow runs.

## The project

- **Why it's tricky:** XAR is a basket, so market-wide moves have to be separated from defense-specific drivers. It is equal-weighted, so smaller firms matter as much as Lockheed Martin or RTX. Its commercial aerospace holdings make air-travel demand a factor too.
- **Data:** XAR and S&P 500 price history (Yahoo Finance), geopolitical risk data, defense news headlines, and analyst consensus targets for the top holdings.
- **News Strength Index:** a card-counting style index. Each headline scores +1 (conflict escalation, budget increases, major contract wins), 0 (neutral), or −1 (ceasefires, budget cuts, program cancellations).
- **Models:** baseline Monte Carlo, Monte Carlo adjusted by the News Strength Index, factor regression, and event studies (conflict outbreaks, NDAA signings), all compared against analyst consensus.
- **Phases:** Setup → Drivers → Index → Projections → Track → Evaluate.
- **Ground rules:** no hindsight in backtests; every projection is logged when it's made and checked later against the actual outcome.

## Viewing it

- **Locally:** double-click `index.html`. It works without a server. (Or run `python -m http.server 8000`, or `serve.ps1` on Windows, and open http://localhost:8000/.)
- **Online:** GitHub Pages serves the `main` branch root.

The site is one page with six tabs: Overview, XAR Watch, Drivers, Strength Index, Projections and Findings. The old page addresses (`methodology.html`, `roadmap.html`, `projections.html`, `about.html`) redirect to the matching tab.

## Structure

```
index.html            page layout and project text
assets/style.css      the one shared stylesheet
assets/app.js         tabs, tables, filters, projection stats, findings
assets/watch.js       XAR Watch tab (charts, RSI, stats, headlines)
assets/drivers.js     driver table and regression panels
assets/strength.js    News Strength Index tab
assets/vendor/        TradingView Lightweight Charts (Apache 2.0)
data/                 site data (see below)
scripts/              Python data scripts run by GitHub Actions
.github/workflows/    scheduled data jobs
```

## Updating content by hand

Edit a file in `data/`, save, refresh. Each is a JavaScript list: copy the example entry, uncomment it, fill in values, and keep the commas between entries.

| File | What it holds |
|---|---|
| `data/projections.js` | One entry per projection, added the day it's made. Fill in `actual` after the target date; error, direction hit rate and range hit rate are calculated for you. |
| `data/findings.js` | Findings journal (`Confirmed`, `Testing`, `Rejected`, `Idea`). |
| `data/drivers.js` | Candidate drivers and their test status. |
| `data/scoring_rules.json` | Keyword rules for the Strength Index. Everything is rescored on the next run. |
| `data/score_overrides.json` | Manual score overrides (the Strength Index tab generates the line to paste). |

## Automatic data

These files are generated. Don't edit them by hand: `data/market.js`, `data/strength.js`, `data/strength_daily.csv`, `data/drivers_results.js`, `data/news/`.

- **`update-market.yml`** runs on weekdays about every 2 hours during market hours, plus after the close. It pulls XAR and benchmark prices with yfinance, defense headlines from Google News, Defense News and Breaking Defense, rescores the last 3 weeks of headlines, reruns the driver regressions, commits the data, and asks GitHub Pages to rebuild. To run it now: **Actions** tab → **Update XAR market data** → **Run workflow**.
- **`strength-backfill.yml`** is a one-time job that collects headlines back to mid-2021, week by week. It can run for up to about 4.5 hours per run and resumes where it stopped, so run it again if it doesn't finish.

Because these jobs commit to the repo, run `git pull` before you start editing.

## Running the analysis yourself

```
pip install -r requirements.txt
python scripts/fetch_market.py
python scripts/strength_index.py
python scripts/drivers_analysis.py
python scripts/projections.py --made 2027-01-04 --target 2027-02-01
```

`projections.py` runs the Monte Carlo (baseline and news-adjusted) and factor-regression projections from the data in `data/`, backtests each method, saves a report to `analysis/output/`, and prints entries to paste into `data/projections.js`.

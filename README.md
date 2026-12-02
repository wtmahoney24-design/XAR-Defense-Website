# XAR Defense Analysis

The XAR Defense Analysis studies what drives the price of the SPDR S&P Aerospace & Defense ETF (XAR) and tests whether projections built from those drivers can beat simple benchmarks.

**Live site:** https://wtmahoney24-design.github.io/XAR-Defense-Website/

> For research and education only. Nothing here is investment advice.

## The project

- **Why it's tricky:** XAR is a basket, so market-wide moves have to be separated from defense-specific drivers. It is equal-weighted, so smaller firms matter as much as Lockheed Martin or RTX. Its commercial aerospace holdings make air-travel demand a factor too.
- **Data:** XAR and S&P 500 price history (Yahoo Finance), geopolitical risk data, defense news headlines, and analyst consensus targets for the top holdings.
- **News Strength Index:** a card-counting style index. Each article scores +1 (conflict escalation, budget increases, major contract wins), 0 (neutral), or −1 (ceasefires, budget cuts, program cancellations).
- **Models:** baseline Monte Carlo, Monte Carlo adjusted by the News Strength Index, factor regression, and event studies (conflict outbreaks, NDAA signings), all compared against analyst consensus.
- **Phases:** Setup → Drivers → Index → Projections → Track → Evaluate.
- **Ground rules:** no hindsight in backtests; every projection is logged when it's made and checked later against the actual outcome.

## Site structure

Plain HTML and CSS with no framework and no build step.

```
index.html            Home
methodology.html      Data sources, News Strength Index, models
roadmap.html          Six project phases with status labels
projections.html      Projection Log (table filled from data/projections.json)
about.html            About, author, disclaimer
css/style.css         The one shared stylesheet
js/projections.js     Loads the Projection Log data (the only JavaScript)
data/projections.json Projection Log rows
serve.ps1             Local preview server for Windows
.nojekyll             Tells GitHub Pages to serve files as-is
```

All links are relative, so the site works locally and under the GitHub Pages subpath.

## Preview locally

The Projection Log loads its data with `fetch()`, which browsers block for pages opened straight from disk. Use a local server instead.

**Windows (no install needed):**

```powershell
powershell -ExecutionPolicy Bypass -File .\serve.ps1
```

**Or, if Python is installed:**

```
python -m http.server 8000
```

Then open http://localhost:8000/.

## Adding a projection

Edit `data/projections.json` and add an object to the `projections` array. Add it the day the projection is made, leaving `actual_price` as `null`:

```json
{
  "projections": [
    {
      "date_logged": "2027-01-15",
      "model": "Baseline Monte Carlo",
      "horizon": "3 months",
      "projected_price": 0.00,
      "actual_price": null
    }
  ]
}
```

(`0.00` is a format example, not a real projection.)

When the horizon has passed, fill in `actual_price`. The site computes the Error column automatically (actual minus projected, in dollars and percent). Don't change any other field after the fact: the log-before-outcome rule depends on it.

Commit and push, and GitHub Pages updates within a minute or two.

// Advice tab: should a client move part of a $100,000 S&P 500 (SPY) portfolio into XAR?
// Everything is recalculated in the browser from data/advice_data.js whenever an input changes.
// The same formulas are used in analysis/XAR_Advice_Model.xlsx (built by scripts/build_workbook.py).
(function () {
  const root = document.getElementById("advice");
  if (!root) return;
  const DATA = window.ADVICE_DATA;
  const DRV = window.DRIVER_ANALYSIS && window.DRIVER_ANALYSIS.drivers && window.DRIVER_ANALYSIS.drivers["S&P 500 returns"];
  const SI = window.STRENGTH;

  if (!DATA || !DATA.months || DATA.months.length < 24) {
    root.innerHTML = `<div class="empty-card"><h3>Advice data is on its way</h3><p class="muted">The scheduled job on GitHub builds <code>data/advice_data.js</code>. Once it has run, this tab fills in automatically.</p></div>`;
    return;
  }

  // ---------- Helpers ----------
  const $ = (s) => root.querySelector(s);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const usd = (v) => (v === null || !isFinite(v) ? "—" : (v < 0 ? "−$" : "$") + Math.round(Math.abs(v)).toLocaleString("en-US"));
  const pct = (v, d = 1) => (v === null || !isFinite(v) ? "—" : (v < 0 ? "−" : "") + Math.abs(v * 100).toFixed(d) + "%");
  const num = (v, d = 2) => (v === null || !isFinite(v) ? "—" : (v < 0 ? "−" : "") + Math.abs(v).toFixed(d));
  const mean = (a) => a.reduce((s, x) => s + x, 0) / a.length;
  const sd = (a) => { const m = mean(a); return Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / (a.length - 1)); };
  const cov = (a, b) => { const ma = mean(a), mb = mean(b); return a.reduce((s, x, i) => s + (x - ma) * (b[i] - mb), 0) / (a.length - 1); };

  // Standard normal CDF (Abramowitz & Stegun 7.1.26 via erf) and inverse (Acklam), accurate to ~1e-7 / 1e-9.
  function normCdf(x) {
    const t = 1 / (1 + 0.3275911 * Math.abs(x) / Math.SQRT2);
    const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x / 2);
    return x >= 0 ? (1 + y) / 2 : (1 - y) / 2;
  }
  function normInv(p) {
    const a = [-39.69683028665376, 220.9460984245205, -275.9285104469687, 138.357751867269, -30.66479806614716, 2.506628277459239];
    const b = [-54.47609879822406, 161.5858368580409, -155.6989798598866, 66.80131188771972, -13.28068155288572];
    const c = [-0.007784894002430293, -0.3223964580411365, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783];
    const d = [0.007784695709041462, 0.3224671290700398, 2.445134137142996, 3.754408661907416];
    const pl = 0.02425;
    if (p < pl) { const q = Math.sqrt(-2 * Math.log(p)); return (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1); }
    if (p > 1 - pl) return -normInv(1 - p);
    const q = p - 0.5, r = q * q;
    return (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
  }

  // ---------- Historical statistics from the data window ----------
  function history(windowMonths) {
    const m = DATA.months.filter((r) => r[1] !== null && r[2] !== null).slice(-windowMonths);
    const x = m.map((r) => r[1] / 100), s = m.map((r) => r[2] / 100);
    const it = m.filter((r) => r[3] !== null);
    const i = it.map((r) => r[3] / 100), si2 = it.map((r) => r[2] / 100);
    const siLevels = m.map((r) => r[4]).filter((v) => v !== null);
    const ann = (a) => (1 + mean(a)) ** 12 - 1;
    return {
      n: m.length, from: m[0][0], to: m[m.length - 1][0],
      mx: ann(x), ms: ann(s), mi: i.length ? ann(i) : null,
      vx: sd(x) * Math.sqrt(12), vs: sd(s) * Math.sqrt(12), vi: i.length ? sd(i) * Math.sqrt(12) : null,
      rho: cov(x, s) / (sd(x) * sd(s)), rhoI: i.length ? cov(i, si2) / (sd(i) * sd(si2)) : null,
      beta: cov(x, s) / cov(s, s), r2: (cov(x, s) / (sd(x) * sd(s))) ** 2,
      siMean: siLevels.length ? mean(siLevels) : null,
      siNow: DATA.months[DATA.months.length - 1][4],
    };
  }

  // Strength Index backtest: does the month-end index level predict next month's XAR return?
  const BT = SI && SI.backtest ? SI.backtest.find((b) => b.kind === "Predict next month" && b.y === "Next month XAR return") : null;
  const BT_REL = SI && SI.backtest ? SI.backtest.find((b) => b.kind === "Predict next month" && b.y === "Next month XAR minus S&P 500" && /Index level/.test(b.x)) : null;
  const btCoefYear = BT ? (BT.coef / 100) * 12 : 0;   // XAR annual return change per 1 index point (from the backtest)

  // Defense-specific 12-month shortfall: XAR's 12-month return minus beta x SPY's, over all rolling windows.
  const RESID = (function () {
    const m = DATA.months.filter((r) => r[1] !== null && r[2] !== null);
    if (m.length < 24 || !DRV) return null;
    const b = DRV.coef.beta.est, out = [];
    for (let i = 0; i + 12 <= m.length; i++) {
      let gx = 1, gs = 1;
      for (let k = i; k < i + 12; k++) { gx *= 1 + m[k][1] / 100; gs *= 1 + m[k][2] / 100; }
      out.push(gx - 1 - b * (gs - 1));
    }
    out.sort((a, c) => a - c);
    const q = (p) => out[Math.floor(p * (out.length - 1))];
    return { q10: q(0.10), q25: q(0.25), n: out.length };
  })();

  // ---------- Inputs ----------
  // Published gross expense ratios (fund pages, Dec 2026). Historical total returns are already net of these,
  // so the model only subtracts the difference if you change them.
  const PUBLISHED_FEES = { xar: 0.35, spy: 0.0945, ita: 0.38 };

  const FIELDS = [
    { g: "Client", id: "amount", label: "Amount invested", unit: "$", step: 1000 },
    { g: "Client", id: "allocs", label: "XAR allocations to compare", unit: "% list", type: "text" },
    { g: "Client", id: "horizon", label: "Horizon", unit: "months", step: 1 },
    { g: "Client", id: "limit", label: "Maximum acceptable loss", unit: "%", step: 1 },
    { g: "Client", id: "conf", label: "\"Bad market\" = worse than this share of outcomes", unit: "%", step: 1 },
    { g: "History", id: "window", label: "Data window for defaults", unit: "months", type: "select", options: [36, 60, 120] },
    { g: "History", id: "mx", label: "XAR expected annual return", unit: "%", step: 0.1 },
    { g: "History", id: "vx", label: "XAR annual volatility", unit: "%", step: 0.1 },
    { g: "History", id: "ms", label: "SPY expected annual return", unit: "%", step: 0.1 },
    { g: "History", id: "vs", label: "SPY annual volatility", unit: "%", step: 0.1 },
    { g: "History", id: "rho", label: "XAR–SPY correlation", unit: "", step: 0.01 },
    { g: "History", id: "beta", label: "XAR beta to SPY", unit: "", step: 0.01 },
    { g: "History", id: "mi", label: "ITA expected annual return", unit: "%", step: 0.1 },
    { g: "History", id: "vi", label: "ITA annual volatility", unit: "%", step: 0.1 },
    { g: "History", id: "rhoI", label: "ITA–SPY correlation", unit: "", step: 0.01 },
    { g: "Fees and news", id: "feeX", label: "XAR expense ratio", unit: "%/yr", step: 0.01 },
    { g: "Fees and news", id: "feeS", label: "SPY expense ratio", unit: "%/yr", step: 0.01 },
    { g: "Fees and news", id: "feeI", label: "ITA expense ratio", unit: "%/yr", step: 0.01 },
    { g: "Fees and news", id: "tilt", label: "Strength Index adjustment to XAR return", unit: "pp per 10 pts", step: 0.05 },
    { g: "Less favorable case", id: "lfSpy", label: "SPY return in a weak year", unit: "%", step: 1 },
    { g: "Less favorable case", id: "lfShock", label: "Extra defense-specific shock to XAR", unit: "pts", step: 1 },
    { g: "Less favorable case", id: "lfVol", label: "Volatility multiplier", unit: "×", step: 0.05 },
    { g: "Less favorable case", id: "lfBasis", label: "Limit test in this case", unit: "", type: "select", options: ["Expected outcome", "Bad-market outcome"] },
    { g: "Less favorable case", id: "crash", label: "Stress test: SPY crash", unit: "%", step: 1 },
    { g: "Additional question", id: "extraFee", label: "Higher fees: extra fee on whole portfolio", unit: "%/yr", step: 0.05 },
    { g: "Additional question", id: "flipLevel", label: "Index flips negative: index level", unit: "pts", step: 5 },
  ];

  const r1 = (v, d) => Math.round(v * 10 ** d) / 10 ** d;
  function defaults(windowMonths) {
    const h = history(windowMonths);
    return {
      amount: 100000, allocs: "0, 10, 25, 50", horizon: 12, limit: 15, conf: 5, window: windowMonths,
      mx: r1(h.mx * 100, 2), vx: r1(h.vx * 100, 2), ms: r1(h.ms * 100, 2), vs: r1(h.vs * 100, 2),
      rho: r1(h.rho, 3), beta: r1(h.beta, 3),
      mi: h.mi === null ? 0 : r1(h.mi * 100, 2), vi: h.vi === null ? 0 : r1(h.vi * 100, 2), rhoI: h.rhoI === null ? 0 : r1(h.rhoI, 3),
      feeX: PUBLISHED_FEES.xar, feeS: PUBLISHED_FEES.spy, feeI: PUBLISHED_FEES.ita,
      tilt: 0, lfSpy: -5, lfShock: -5, lfVol: 1.25, lfBasis: "Expected outcome", crash: -20,
      extraFee: 1, flipLevel: -50,
    };
  }

  let extra = "ita"; // additional question shown: ita | fees | flip

  // ---------- Model ----------
  // Closed form: the portfolio's growth factor G over T years is treated as lognormal with
  //   E[G] = (1 + mu_p)^T,  sd(ln G) = sigma_p * sqrt(T)
  //   mu_p = w*mu_risky + (1-w)*mu_spy,  sigma_p^2 = w^2 s_r^2 + (1-w)^2 s_s^2 + 2 w (1-w) rho s_r s_s
  // so ln G ~ Normal(T*ln(1+mu_p) - sigma_p^2*T/2, sigma_p^2*T).
  function closed(w, sc, I) {
    const T = I.horizon / 12;
    const mu = w * sc.mr + (1 - w) * sc.ms;
    const sg = Math.sqrt(w * w * sc.vr * sc.vr + (1 - w) ** 2 * sc.vs * sc.vs + 2 * w * (1 - w) * sc.rho * sc.vr * sc.vs);
    const g = (1 + mu) * (1 - sc.pf); // portfolio-level fee, if any
    const m = T * Math.log(g) - 0.5 * sg * sg * T, s = sg * Math.sqrt(T);
    const z = normInv(I.conf / 100);
    return {
      mu: g - 1, sigma: sg,
      exp: I.amount * g ** T,
      bad: I.amount * Math.exp(m + z * s),
      pLoss: normCdf((Math.log(1 - I.limit / 100) - m) / s),
    };
  }

  // Monte Carlo cross-check: each fund's growth is lognormal on its own and the two are correlated;
  // the portfolio is a buy-and-hold mix of the two (no rebalancing), so it is NOT exactly lognormal.
  function mulberry32(a) { return function () { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function monteCarlo(w, sc, I, paths = 10000, seed = 20261213) {
    const rnd = mulberry32(seed), T = I.horizon / 12;
    const mR = T * Math.log(1 + sc.mr) - 0.5 * sc.vr * sc.vr * T, sR = sc.vr * Math.sqrt(T);
    const mS = T * Math.log(1 + sc.ms) - 0.5 * sc.vs * sc.vs * T, sS = sc.vs * Math.sqrt(T);
    const feeF = (1 - sc.pf) ** T, floor = I.amount * (1 - I.limit / 100);
    const vals = new Float64Array(paths); let sum = 0, losses = 0;
    for (let k = 0; k < paths; k++) {
      const u1 = Math.max(rnd(), 1e-12), u2 = rnd();
      const z1 = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2), z2 = Math.sqrt(-2 * Math.log(u1)) * Math.sin(2 * Math.PI * u2);
      const zr = z1, zs = sc.rho * z1 + Math.sqrt(1 - sc.rho * sc.rho) * z2;
      const v = I.amount * (w * Math.exp(mR + sR * zr) + (1 - w) * Math.exp(mS + sS * zs)) * feeF;
      vals[k] = v; sum += v; if (v < floor) losses++;
    }
    vals.sort();
    return { exp: sum / paths, bad: vals[Math.floor(paths * I.conf / 100)], pLoss: losses / paths };
  }

  // Scenario parameters (annual rates as decimals). Fund returns are historical total returns, which are
  // already net of each fund's published expense ratio, so only the change from the published fee is subtracted.
  function scenarios(I, H) {
    const dX = (I.feeX - PUBLISHED_FEES.xar) / 100, dS = (I.feeS - PUBLISHED_FEES.spy) / 100, dI = (I.feeI - PUBLISHED_FEES.ita) / 100;
    const siAdj = H.siNow !== null && H.siMean !== null ? (I.tilt / 100) * (H.siNow - H.siMean) / 10 : 0;
    const mx = I.mx / 100 + siAdj - dX, ms = I.ms / 100 - dS;
    const base = { key: "base", name: "Baseline", risky: "XAR", mr: mx, vr: I.vx / 100, ms, vs: I.vs / 100, rho: I.rho, pf: 0, basis: "bad",
      note: `Historical returns and volatility (${H.from} to ${H.to}).` };
    const lfX = I.beta * (I.lfSpy / 100) + I.lfShock / 100 - dX;
    const less = { key: "less", name: "Less favorable", risky: "XAR", mr: lfX, vr: (I.vx / 100) * I.lfVol, ms: I.lfSpy / 100 - dS, vs: (I.vs / 100) * I.lfVol, rho: I.rho, pf: 0,
      basis: I.lfBasis === "Expected outcome" ? "exp" : "bad",
      note: `A weak year: SPY ${pct(I.lfSpy / 100, 0)}; XAR = beta ${num(I.beta)} × (${pct(I.lfSpy / 100, 0)}) ${I.lfShock < 0 ? "−" : "+"} ${Math.abs(I.lfShock)} pts defense shock = ${pct(lfX + dX)}; volatility × ${num(I.lfVol)}.` };
    let ex;
    if (extra === "ita") ex = { key: "extra", name: "Additional question: ITA instead of XAR", risky: "ITA", mr: I.mi / 100 - dI, vr: I.vi / 100, ms, vs: I.vs / 100, rho: I.rhoI, pf: 0, basis: "bad",
      note: "Same as baseline, but the defense money goes into ITA (cap-weighted) instead of XAR (equal-weight)." };
    else if (extra === "fees") ex = { ...base, key: "extra", name: "Additional question: higher fees", pf: I.extraFee / 100,
      note: `Baseline plus an extra ${num(I.extraFee)}% a year charged on the whole portfolio (for example an advisory fee).` };
    else {
      const flipAdj = H.siMean !== null ? btCoefYear * (I.flipLevel - H.siMean) : 0;
      ex = { ...base, key: "extra", name: "Additional question: Strength Index flips negative", mr: I.mx / 100 + flipAdj - dX,
        note: `Index falls to ${I.flipLevel} (average ${num(H.siMean, 0)}). Using the backtest slope (${BT ? BT.coef : "—"}% a month per point, p = ${BT ? BT.p : "—"}), XAR's expected return changes by ${pct(flipAdj)}. The backtest can't tell this from zero.` };
    }
    return [base, less, ex];
  }

  function parseAllocs(s) {
    const a = String(s).split(/[ ,;]+/).map(Number).filter((v) => isFinite(v) && v >= 0 && v <= 100);
    return [...new Set(a)].sort((x, y) => x - y);
  }

  // ---------- Layout ----------
  const groups = [...new Set(FIELDS.map((f) => f.g))];
  root.innerHTML = `
    <h2>Advice: should the client add XAR?</h2>
    <p class="muted" id="advIntro"></p>
    <div class="adv-rec" id="advRec" aria-live="polite"></div>
    <p class="small"><a class="btn small" href="analysis/XAR_Advice_Model.xlsx" download>Download the Excel model (.xlsx)</a> <span class="muted">Same formulas, with every input editable in Excel. Rebuilt automatically when a new month of data completes.</span></p>

    <details class="adv-inputs" open>
      <summary>Inputs <span class="muted small">(defaults come from the data; edited values are highlighted)</span></summary>
      <div class="adv-form">${groups.map((g) => `<fieldset><legend>${g}</legend>${FIELDS.filter((f) => f.g === g).map(field).join("")}</fieldset>`).join("")}</div>
      <p><button class="btn" id="advReset" type="button">Reset to defaults</button> <span class="muted small" id="advWindowNote"></span></p>
      <p class="muted small">Expense ratios: XAR 0.35%, SPY 0.0945%, ITA 0.38% (fund websites, Dec 2026). The historical returns are total returns after these fees, so the model only subtracts the difference if you change them.</p>
    </details>

    <h3 class="sec">Scenarios</h3>
    <div class="seg" id="advExtra" role="group" aria-label="Additional question">
      <button type="button" data-x="ita" class="on">Additional question: ITA instead of XAR</button>
      <button type="button" data-x="fees">Higher fees</button>
      <button type="button" data-x="flip">Index flips negative</button>
    </div>
    <div class="adv-scen" id="advScen"></div>

    <h3 class="sec">Stress test: a market crash</h3>
    <div id="advStress"></div>

    <h3 class="sec">Range of outcomes</h3>
    <div id="advChart"></div>

    <h3 class="sec">Does the News Strength Index help?</h3>
    <div id="advBacktest"></div>

    <h3 class="sec">Checks</h3>
    <div id="advChecks"></div>

    <h3 class="sec">How this works</h3>
    <div class="adv-how">
      <ol>
        <li><b>Historical inputs.</b> From monthly total returns (dividends included) over the data window, the expected annual return is the average monthly return compounded for 12 months: (1 + average)<sup>12</sup> − 1. Annual volatility is the monthly standard deviation × √12. Beta and correlation come from the same months. The source is <code>data/advice_data.js</code>, built from Yahoo Finance by the site's scheduled job.</li>
        <li><b>Mixing the two funds.</b> With w in XAR and 1 − w in SPY: expected return μ<sub>p</sub> = w·μ<sub>XAR</sub> + (1 − w)·μ<sub>SPY</sub>, and volatility σ<sub>p</sub> = √(w²σ<sub>XAR</sub>² + (1 − w)²σ<sub>SPY</sub>² + 2w(1 − w)ρσ<sub>XAR</sub>σ<sub>SPY</sub>).</li>
        <li><b>Expected ending value</b> = amount × (1 + μ<sub>p</sub>)<sup>T</sup>, with T = horizon ÷ 12.</li>
        <li><b>Bad-market ending value.</b> The portfolio's growth is treated as lognormal: ln(growth) has mean T·ln(1 + μ<sub>p</sub>) − σ<sub>p</sub>²T/2 and standard deviation σ<sub>p</sub>√T. The 5% bad-market value is amount × exp(mean + z × sd), where z = NORM.S.INV(0.05) ≈ −1.645. That's a 1-in-20 bad year.</li>
        <li><b>Chance of losing more than the limit</b> = NORM.S.DIST((ln(1 − limit) − mean) ÷ sd).</li>
        <li><b>Meets the limit?</b> In the baseline and the additional question, the bad-market value must stay above amount × (1 − limit), so the chance of a bigger loss is 5% or less. The less favorable case already <i>is</i> a bad year, so by default its <i>expected</i> outcome is tested. Testing a 1-in-20 year inside a weak year would count bad luck twice. You can switch this with the "Limit test in this case" input.</li>
        <li><b>Less favorable case.</b> XAR's return = beta × SPY's weak-year return + a defense-specific shock. The beta-implied part uses the measured beta. The alpha (XAR's average return beyond what beta explains) is left out because it isn't statistically different from zero (p = ${DRV ? DRV.coef.alpha.p.toFixed(2) : "—"}). For context, in the rolling 12-month periods since ${DATA.months[0][0]}, XAR trailed its beta-implied return by ${RESID ? num(-RESID.q25 * 100, 1) : "—"} points or more in a quarter of them, and by ${RESID ? num(-RESID.q10 * 100, 1) : "—"} points or more in a tenth.</li>
        <li><b>Recommendation</b> = the largest allocation that meets the limit in <i>both</i> the baseline and the less favorable case, so the advice holds up in a weak year.</li>
        <li><b>Approximation.</b> A mix of two lognormal funds is not exactly lognormal. The Monte Carlo check simulates each fund separately (10,000 paths, fixed seed) and shows how close the shortcut is.</li>
      </ol>
      <p class="muted small">Limits: five years of history is short and includes unusual defense-spending conditions; returns aren't exactly normal; correlations change in crises; the model has no taxes or trading costs. Analyst consensus targets, geopolitical risk data and NDAA event studies are not included yet. For research and education only. This is not investment advice.</p>
    </div>
  `;

  function field(f) {
    const inp = f.type === "select"
      ? `<select id="in_${f.id}">${f.options.map((o) => `<option value="${o}">${o}</option>`).join("")}</select>`
      : f.type === "text" ? `<input id="in_${f.id}" type="text" inputmode="decimal">`
      : `<input id="in_${f.id}" type="number" step="${f.step}">`;
    return `<label class="adv-field"><span>${f.label}${f.unit ? ` <i>${esc(f.unit)}</i>` : ""}</span>${inp}<small class="adv-def" id="def_${f.id}"></small></label>`;
  }

  let DEF = defaults(60);
  function setInputs(vals) {
    FIELDS.forEach((f) => { const el = $("#in_" + f.id); el.value = vals[f.id]; });
    markEdited();
  }
  function readInputs() {
    const I = {};
    FIELDS.forEach((f) => {
      const el = $("#in_" + f.id);
      I[f.id] = f.type === "select" ? (f.id === "window" ? Number(el.value) : el.value) : f.type === "text" ? el.value : Number(el.value);
      if (f.type !== "select" && f.type !== "text" && !isFinite(I[f.id])) I[f.id] = DEF[f.id];
    });
    I.conf = Math.min(Math.max(I.conf, 0.1), 50);
    I.limit = Math.min(Math.max(I.limit, 0.1), 99);
    I.horizon = Math.max(I.horizon, 1);
    return I;
  }
  function markEdited() {
    FIELDS.forEach((f) => {
      const el = $("#in_" + f.id), d = DEF[f.id];
      const edited = String(el.value).trim() !== String(d);
      el.classList.toggle("edited", edited);
      $("#def_" + f.id).textContent = edited ? `changed from ${d} (default)` : "";
    });
  }

  // ---------- Render ----------
  let timer = null;
  function schedule() { clearTimeout(timer); timer = setTimeout(render, 120); }

  function render() {
    markEdited();
    const I = readInputs();
    const H = history(I.window);
    $("#advWindowNote").textContent = `Data: ${H.n} months, ${H.from} to ${H.to}. Changing the window resets the historical inputs to that window.`;
    const allocs = parseAllocs(I.allocs);
    const allocText = allocs.length > 1 ? allocs.slice(0, -1).map((a) => a + "%").join(", ") + " or " + allocs[allocs.length - 1] + "%" : allocs.map((a) => a + "%").join("");
    $("#advIntro").innerHTML = `A client has <b>${usd(I.amount)}</b> in an S&amp;P 500 fund (SPY) and asks whether to move part of it into XAR for the next <b>${I.horizon} month${I.horizon === 1 ? "" : "s"}</b>, and if so how much: <b>${allocText || "—"}</b>. They don't want to lose more than <b>${num(I.limit, 0)}%</b> in a bad market. Change any input below and every result, chart and scenario check updates. Results marked <i>from the data</i> (the beta check and the Strength Index backtest) test the raw data itself, so they don't change with the inputs.`;
    const S = scenarios(I, H);
    const floor = I.amount * (1 - I.limit / 100);

    const results = S.map((sc) => ({ sc, rows: allocs.map((a) => {
      const c = closed(a / 100, sc, I);
      const meets = sc.basis === "exp" ? c.exp >= floor : c.bad >= floor;
      return { a, c, meets };
    }) }));
    const best = (r) => { const ok = r.rows.filter((x) => x.meets); return ok.length ? ok[ok.length - 1].a : null; };
    const bBase = best(results[0]), bLess = best(results[1]), bExtra = best(results[2]);

    // Recommendation
    const both = allocs.filter((a) => results[0].rows.find((x) => x.a === a).meets && results[1].rows.find((x) => x.a === a).meets);
    const rec = both.length ? both[both.length - 1] : null;
    const lbl = (b, risky = "XAR") => (b === null ? "none of the choices" : `${b}% ${risky}`);
    const rank = (b) => (b === null ? -1 : b);
    const upto = (b, risky = "XAR") => (b === null ? "none of the choices" : `up to ${b}% ${risky}`);
    const changes = bBase === bLess
      ? "The advice doesn't change between the baseline and the less favorable case."
      : rank(bLess) > rank(bBase)
        ? `The less favorable case doesn't tighten the advice: it allows ${upto(bLess)}, so the baseline's bad-year test (${lbl(bBase)}) is what sets the limit.`
        : `The advice changes: the baseline allows ${upto(bBase)}, but the less favorable case allows ${bLess === null ? "none of the choices" : "only " + upto(bLess)}.`;
    let extraLine = "";
    const r2 = results[2];
    if (extra === "ita") {
      const at = rec !== null ? rec : allocs[0];
      const x = results[0].rows.find((r) => r.a === at), y = r2.rows.find((r) => r.a === at);
      extraLine = `Holding ITA instead: ${upto(bExtra, "ITA")} meets the limit. At ${at}%, ITA's bad-market value is ${usd(y.c.bad)} vs ${usd(x.c.bad)} for XAR, and its expected value is ${usd(y.c.exp)} vs ${usd(x.c.exp)}.`;
    } else if (extra === "fees") extraLine = `With an extra ${num(I.extraFee)}% fee: ${upto(bExtra)} meets the limit${bExtra === bBase ? " (no change)" : ""}.`;
    else extraLine = `If the index flips negative: ${upto(bExtra)} meets the limit${bExtra === bBase ? " (no change, because the index has almost no measured effect)" : ""}.`;
    $("#advRec").innerHTML = `
      <div class="adv-rec-main"><span class="l">Recommendation</span><span class="v">${rec === null || rec === 0 ? "Keep 0% in XAR" : `Up to ${rec}% in XAR`}</span>
      <span class="s">${rec === null ? "No allocation meets the loss limit in both cases." : rec === 0 ? "Only staying fully in SPY meets the loss limit in both cases." : `The largest allocation that keeps the loss within ${I.limit}% in both the baseline and the less favorable case.`}</span></div>
      <ul>
        <li><b>Baseline:</b> ${upto(bBase)} keeps a 1-in-${Math.round(100 / I.conf)} bad year within the ${I.limit}% limit.</li>
        <li><b>Less favorable:</b> ${upto(bLess)} meets the limit (${results[1].sc.basis === "exp" ? "expected outcome of a weak year" : "bad-market outcome of a weak year"}).</li>
        <li>${changes}</li>
        <li><b>${esc(r2.sc.name.replace("Additional question: ", "Additional question, "))}:</b> ${extraLine}</li>
      </ul>
      <p class="small muted">For research and education only. This is not investment advice.</p>`;

    // Scenario tables
    $("#advScen").innerHTML = results.map(({ sc, rows }) => `
      <div class="adv-card">
        <h4>${esc(sc.name)}</h4>
        <p class="small muted">${esc(sc.note)}</p>
        <div class="tablewrap"><table>
          <thead><tr><th>${sc.risky} %</th><th class="num">Expected value</th><th class="num">Bad-market value</th><th class="num">Chance of losing &gt;${I.limit}%</th><th>Meets limit?</th></tr></thead>
          <tbody>${rows.map((r) => `<tr><td>${r.a}%</td><td class="num">${usd(r.c.exp)}</td><td class="num">${usd(r.c.bad)}</td><td class="num">${pct(r.c.pLoss)}</td>
            <td><span class="pill ${r.meets ? "good" : "bad"}">${r.meets ? "Yes" : "No"}</span></td></tr>`).join("")}</tbody>
        </table></div>
        <p class="small muted">Tested on: ${sc.basis === "exp" ? "expected value" : "bad-market value"} ≥ ${usd(floor)}.</p>
      </div>`).join("");

    // Stress test
    const crashX = I.beta * (I.crash / 100) + I.lfShock / 100;
    $("#advStress").innerHTML = `
      <p class="small muted">If SPY falls ${pct(-I.crash / 100, 0)}, XAR falls about beta ${num(I.beta)} × ${pct(I.crash / 100, 0)} ${I.lfShock < 0 ? "−" : "+"} ${Math.abs(I.lfShock)} pts = ${pct(crashX)}. A fixed what-if, not a probability.</p>
      <div class="tablewrap"><table><thead><tr><th>XAR %</th><th class="num">Ending value</th><th class="num">Loss</th><th>Within ${I.limit}%?</th></tr></thead><tbody>
      ${allocs.map((a) => { const w = a / 100, g = 1 + w * crashX + (1 - w) * I.crash / 100; const v = I.amount * g;
        return `<tr><td>${a}%</td><td class="num">${usd(v)}</td><td class="num neg">${pct(g - 1)}</td><td><span class="pill ${v >= floor ? "good" : "bad"}">${v >= floor ? "Yes" : "No"}</span></td></tr>`; }).join("")}
      </tbody></table></div>
      <p class="small">In a crash this size, no stock-only portfolio stays within a ${I.limit}% loss, with or without XAR. Adding XAR makes the loss slightly larger. If the client truly can't accept that, the answer is holding some cash or bonds, which is outside this question.</p>`;

    drawChart(results, I, floor);
    drawBacktest(H);
    drawChecks(results, allocs, I, H, S);
  }

  function drawChart(results, I, floor) {
    // Range bars: from the bad-market value (low) to the mirror-image good-market value (high), dot = expected value.
    const z = normInv(I.conf / 100), T = I.horizon / 12;
    const items = [];
    results.forEach(({ sc, rows }) => rows.forEach((r) => {
      const m = T * Math.log(1 + r.c.mu) - 0.5 * r.c.sigma ** 2 * T, s = r.c.sigma * Math.sqrt(T);
      items.push({ g: sc.name.replace("Additional question: ", ""), a: r.a, risky: sc.risky, lo: r.c.bad, hi: I.amount * Math.exp(m - z * s), mid: r.c.exp, ok: r.meets });
    }));
    const W = 760, Hh = 300, L = 70, R = 10, Tp = 20, B = 58;
    const vals = items.flatMap((i) => [i.lo, i.hi]).concat([floor, I.amount]);
    let lo = Math.min(...vals), hi = Math.max(...vals);
    const raw = (hi - lo) / 4, mag = 10 ** Math.floor(Math.log10(raw)), step = [1, 2, 2.5, 5, 10].map((k) => k * mag).find((k) => k >= raw);
    lo = Math.floor(lo / step) * step; hi = Math.ceil(hi / step) * step;
    const y = (v) => Tp + (Hh - Tp - B) * (1 - (v - lo) / (hi - lo));
    const groups = [...new Set(items.map((i) => i.g))];
    const per = (W - L - R) / items.length;
    let s = "";
    for (let v = lo; v <= hi + step / 2; v += step) { s += `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" stroke="#e4e7ec"/><text class="ax" x="${L - 6}" y="${y(v) + 4}" text-anchor="end">${usd(v)}</text>`; }
    s += `<line x1="${L}" x2="${W - R}" y1="${y(floor)}" y2="${y(floor)}" stroke="#c0392b" stroke-dasharray="5 4"/><text class="ax" x="${W - R}" y="${y(floor) - 5}" text-anchor="end" fill="#c0392b">Loss limit ${usd(floor)}</text>`;
    items.forEach((it, i) => {
      const cx = L + per * (i + 0.5);
      s += `<line x1="${cx}" x2="${cx}" y1="${y(it.hi)}" y2="${y(it.lo)}" stroke="${it.ok ? "#2e5597" : "#c0392b"}" stroke-width="${Math.max(4, Math.min(14, per * 0.45))}" stroke-linecap="round" opacity=".35"/>`;
      s += `<circle cx="${cx}" cy="${y(it.mid)}" r="4.5" fill="${it.ok ? "#1f3864" : "#c0392b"}"><title>${it.g}, ${it.a}% ${it.risky}: expected ${usd(it.mid)}, range ${usd(it.lo)} to ${usd(it.hi)}</title></circle>`;
      s += `<text class="ax" x="${cx}" y="${Hh - B + 16}" text-anchor="middle">${it.a}%</text>`;
    });
    groups.forEach((g, gi) => {
      const idx = items.map((it, i) => (it.g === g ? i : -1)).filter((i) => i >= 0);
      const x0 = L + per * idx[0], x1 = L + per * (idx[idx.length - 1] + 1);
      s += `<text class="axl" x="${(x0 + x1) / 2}" y="${Hh - B + 36}" text-anchor="middle">${esc(g)}</text>`;
      if (gi > 0) s += `<line x1="${x0}" x2="${x0}" y1="${Tp}" y2="${Hh - B + 40}" stroke="#d0d5dd"/>`;
    });
    $("#advChart").innerHTML = `<figure class="plot"><figcaption>Ending value after ${I.horizon} months: dot = expected, bar = 1-in-${Math.round(100 / I.conf)} bad year to 1-in-${Math.round(100 / I.conf)} good year. Red = fails the limit.</figcaption>
      <svg viewBox="0 0 ${W} ${Hh}" role="img" aria-label="Range of ending values by allocation and scenario">${s}</svg></figure>`;
  }

  function drawBacktest(H) {
    if (!BT) { $("#advBacktest").innerHTML = `<p class="muted">Strength Index backtest results aren't available yet.</p>`; return; }
    const sig = BT.p < 0.05;
    $("#advBacktest").innerHTML = `
      <p><span class="pill blue">from the data</span> The site's backtest (Strength Index tab, "Does it work?") asks whether the index level at the end of one month predicts XAR's return the next month, using only information available at the time.</p>
      <div class="dstats">
        <div class="dstat"><div class="l">Slope</div><div class="v">${num(BT.coef, 4)}</div><div class="s">% next-month XAR return per index point</div></div>
        <div class="dstat"><div class="l">p-value</div><div class="v">${num(BT.p, 2)}</div><div class="s">${sig ? "statistically significant" : "not significant (needs < 0.05)"}</div></div>
        <div class="dstat"><div class="l">R²</div><div class="v">${num(BT.r2, 4)}</div><div class="s">${BT.n} months</div></div>
        ${BT_REL ? `<div class="dstat"><div class="l">vs. S&amp;P 500</div><div class="v">p ${num(BT_REL.p, 2)}</div><div class="s">predicting XAR minus SPY</div></div>` : ""}
      </div>
      <p><b>${sig ? "The index has some predictive power." : "No: the index did not predict next month's XAR return, or XAR's return above the S&P 500."}</b>
      ${sig ? "" : `That's why the Strength Index adjustment defaults to 0. If you used the backtest slope anyway, the current reading (${num(H.siNow, 0)} vs. an average of ${num(H.siMean, 0)}) would add ${pct(btCoefYear * (H.siNow - H.siMean))} a year to XAR's expected return, an estimate the data can't tell apart from zero.`}</p>`;
  }

  function drawChecks(results, allocs, I, H, S) {
    // 1. Beta / R² vs. the Drivers tab
    let betaRow = `<p class="muted">The Drivers tab result isn't available yet.</p>`;
    const h60 = history(60);
    if (DRV) {
      const ok = Math.abs(DRV.coef.beta.est - h60.beta) < 0.0005 && Math.abs(DRV.r2 - h60.r2) < 0.0005;
      betaRow = `<div class="tablewrap"><table><thead><tr><th></th><th class="num">Drivers tab (Python, statsmodels)</th><th class="num">Recalculated here (JavaScript)</th><th>Match?</th></tr></thead><tbody>
        <tr><td>Beta of XAR to SPY</td><td class="num">${num(DRV.coef.beta.est, 4)}</td><td class="num">${num(h60.beta, 4)}</td><td><span class="pill ${ok ? "good" : "bad"}">${ok ? "Yes" : "No"}</span></td></tr>
        <tr><td>R²</td><td class="num">${num(DRV.r2, 4)}</td><td class="num">${num(h60.r2, 4)}</td><td><span class="pill ${ok ? "good" : "bad"}">${ok ? "Yes" : "No"}</span></td></tr>
        <tr><td>Months</td><td class="num">${DRV.n} (${esc(DRV.period)})</td><td class="num">${h60.n} (${h60.from} to ${h60.to})</td><td></td></tr>
      </tbody></table></div>`;
    }
    // 2. Closed form vs Monte Carlo
    const mcRows = results.map(({ sc, rows }) => rows.map((r) => {
      const mc = monteCarlo(r.a / 100, sc, I);
      return `<tr><td>${esc(sc.name.replace("Additional question: ", ""))}</td><td>${r.a}% ${sc.risky}</td><td class="num">${usd(r.c.bad)}</td><td class="num">${usd(mc.bad)}</td><td class="num">${pct((mc.bad - r.c.bad) / r.c.bad, 2)}</td><td class="num">${pct(r.c.pLoss)}</td><td class="num">${pct(mc.pLoss)}</td></tr>`;
    }).join("")).join("");
    // 3. Sensitivity: bad-market value as XAR volatility changes (baseline)
    const vols = [15, 20, 25, 30, 35];
    const sens = allocs.map((a) => `<tr><td>${a}% XAR</td>${vols.map((v) => { const sc = { ...S[0], vr: v / 100 }; const c = closed(a / 100, sc, I); return `<td class="num ${c.bad < I.amount * (1 - I.limit / 100) ? "neg" : ""}">${usd(c.bad)}</td>`; }).join("")}</tr>`).join("");
    $("#advChecks").innerHTML = `
      <h4>1. Beta matches the Drivers tab <span class="pill blue">from the data</span></h4>
      <p class="small muted">Recalculated from the raw monthly returns in <code>data/advice_data.js</code> (last 60 months), separately from the Python regression.</p>
      ${betaRow}
      <h4>2. Shortcut formula vs. 10,000-path Monte Carlo</h4>
      <p class="small muted">The Monte Carlo simulates each fund separately (seed 20261213), so it shows how much the lognormal shortcut is off. Small differences are expected.</p>
      <div class="tablewrap"><table><thead><tr><th>Scenario</th><th>Allocation</th><th class="num">Bad-market (formula)</th><th class="num">Bad-market (simulation)</th><th class="num">Difference</th><th class="num">P(loss &gt; limit), formula</th><th class="num">simulation</th></tr></thead><tbody>${mcRows}</tbody></table></div>
      <h4>3. Sensitivity: bad-market value as XAR volatility changes (baseline)</h4>
      <p class="small muted">Higher volatility should lower the bad-market value, and more so at larger XAR allocations. Red = below the loss limit.</p>
      <div class="tablewrap"><table><thead><tr><th>Allocation</th>${vols.map((v) => `<th class="num">XAR vol ${v}%</th>`).join("")}</tr></thead><tbody>${sens}</tbody></table></div>`;
  }

  // ---------- Events ----------
  setInputs(DEF);
  root.addEventListener("input", (e) => { if (e.target.id === "in_window") return; schedule(); });
  root.addEventListener("change", (e) => {
    if (e.target.id === "in_window") {
      const keep = readInputs(); DEF = defaults(Number(e.target.value));
      ["mx", "vx", "ms", "vs", "rho", "beta", "mi", "vi", "rhoI"].forEach((k) => { keep[k] = DEF[k]; });
      keep.window = DEF.window; setInputs(keep);
    }
    schedule();
  });
  $("#advReset").addEventListener("click", () => { DEF = defaults(60); setInputs(DEF); render(); });
  $("#advExtra").addEventListener("click", (e) => {
    const b = e.target.closest("button[data-x]"); if (!b) return;
    extra = b.dataset.x;
    $("#advExtra").querySelectorAll("button").forEach((x) => x.classList.toggle("on", x === b));
    render();
  });

  function maybe() { if ((location.hash || "#overview") === "#advice") render(); }
  window.addEventListener("hashchange", maybe); maybe();
  // Exposed for the automated check in scripts (and for curious readers in the console).
  window.ADVICE_MODEL = { history, defaults, closed, monteCarlo, scenarios, normCdf, normInv, readInputs, render };
})();

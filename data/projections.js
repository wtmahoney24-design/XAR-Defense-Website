// Projection log. Add one entry each time you make a projection, on the day you make it.
// Leave actual as null until the target date passes, then fill it in.
// The site computes the error, direction hit rate and range hit rate automatically.
// Example entry (copy, uncomment, and fill in):
// { made: "2027-01-04", target: "2027-02-01", method: "Monte Carlo (baseline)", priceAtMade: 0, projected: 0, low: 0, high: 0, indexValue: null, actual: null, note: "" },
window.PROJECTIONS = [
  { made: "2026-12-09", target: "2027-12-09", method: "Lognormal, baseline (60-month history)", priceAtMade: 228.90, projected: 271.36, low: 179.61, high: 388.10, indexValue: 146.13, actual: null, note: "12-month horizon to match the client question. Low/high = 5th/95th percentile. Based on the Dec 8, 2026 close." },
];

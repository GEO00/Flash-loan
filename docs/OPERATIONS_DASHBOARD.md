# Operations dashboard restoration: product scope, not trading authorization

Founder correction on December 30, 2026: the new research monitor was not
the original program's dashboard. The original repository main branch
`7859a81b1e81b18239e140a1e1ae0c0f68d904dd` has three parallel UI concepts,
not just a manual quote form:

| Original path | Original responsibility |
|---|---|
| `web/dashboard/index.html` and `js/dashboard.js` | Full Flash Loan Arbitrage Monitor: dashboard selected by the original package's `dashboard` script, with overview, analytics, filters, drilldown, parameter and pattern settings. |
| `dashboard/index.html` | Compact dark operations monitor: opportunity statistics, profit/volume charts, recent opportunity table, confidence/gas/MEV. |
| `web/src/App.tsx` | React bot monitor: running state, profitable paths, trades, total profit, history and start/stop controls. |
| `frontend/src/App.tsx` | Wallet frontend and arbitrage panel targeting legacy Base Goerli; not a suitable current execution surface. |

The original UI and server code remain unmodified. Verified original/current
SHA-256 hashes for the full and compact HTML respectively:
`8cffdc6c84411b3d7ae7199ee2cb5f3c1848b1c0e68d8ecd4501b6cba800271d`
and `8127d6d02f588add619214bce5be3433d1861cf94c4f4d8520e4e28db21e667c`. The historical read-only
market monitor at `/research` (and compatibility root `/`) is the
engineering evidence layer, not the operations experience.

The restored console at `/operations` uses the original operations
hierarchy and the exact current read-only evidence projection. It is
not the untested legacy JavaScript running with simulated return values.

| Original capability | Restored console |
|---|---|
| Total profit, ROI, success rate, average confidence | Realized metrics intentionally unavailable: no recorded executed trades or validated model confidence. Observed quote counts and gross-positive counts are independent. |
| Bot status, start/stop, execution history | Research-only operational state visible. Live trading and signing remain unavailable; no start/stop transaction APIs are introduced. |
| Profit history, profit distribution, performance | Historical exact quote economics by declared sample/path/size; not a realized P&L curve. Test results separate from market success. |
| Volume, liquidity distribution, slippage, depth, token correlation | Visible evidence coverage and scope; actual trading volume, reserves/depth, slippage measurement and correlation unavailable without validated data. |
| Gas costs and MEV protection | Observed Aave reference and assumed gas reserve labeled; actual gas, MEV savings/success and execution are not measured. |
| Active trading pairs, opportunity table and drilldown | Exact archived observations, amounts, returned quote/gross/net, source and coverage, unavailable rows; no live profitability labels. |
| Technical analysis, trend prediction, anomaly, pattern, ML model/training, feature importance, market conditions | Preserved feature intent; no model accuracy, technical indicator, confidence or prediction is invented without validated continuous data. |
| Risk statistics, alerts/configuration, parameters, tax/Telegram integration | Status and limits of current research shown. No external alert, tax filing, message or parameter write; operational integrations remain preserved in legacy source and blocked pending validation. |
| Filters, export, historical drilldown | Local archive interaction and exact source-bound JSON download, no wallet or arbitrary requests. |

Use `npm start` and open **http://127.0.0.1:3000/operations** for the
operator view. The evidence monitor remains at **/research**. Both are
loopback only. Any owner-private phone preview is a static archive
projection, not a deployed trading bot; the public market scan is disabled
there. The full legacy visual/control surface cannot be treated as working
production behavior merely because the HTML and scripts exist.

The next profitability work remains the fixed holdout and actual event
acquisition from a suitable authorized reader. The dashboard must never
turn historical quote estimates into a real signal, return or permission
to trade.

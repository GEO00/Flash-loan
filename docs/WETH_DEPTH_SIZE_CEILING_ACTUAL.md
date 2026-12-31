# Conditional same-head depth saturation: actual input observations, offline screen

The fixed 93-origin-read trial at Base 77512003 (parent) and 77512004 (selected Uni500 +13,035.927552 USDC signed event) independently rechecked the exact historical headers, all declared identity/configuration context, token holdings, and V3 active liquidity. It made **no quote or effective-fee observation**. See `WETH_DEPTH_SHOCK_ACTUAL.md`.

Both observed Basic reserve/balance vectors matched: 1,593.011130878944466313 WETH and 2,617,385.252424 native USDC. At both heads the Uni500 reported active liquidity was 3017483508766168607 raw. The earlier marginal-only screen retained all 8 predeclared route/size rows (two orders, 1,000 and 5,000 principal at each head), four gross-excluded and four inconclusive.

The stronger **conditional** screen uses the model in `WETH_MIXED_DEPTH_RUBRIC.md`: zero Basic fee, constant-product Basic saturation, monotone same-hash fixed-fee V3 marginal output, exact raw integer units. Six of eight rows are excluded even before historical lender costs under these assumptions, and only two remain inconclusive. Both 5,000-USDC nominal cases are excluded even with zero Basic fee. The 1,000-USDC rows below are the only two surviving *predeclared* amounts, not profitable opportunities.

| Head | Order | 1,000 USDC conditional gross upper | Upper after 5 bps reference & assumed 0.05 reserve |
|---|---|---:|---:|
| 77512003 | Aero → Uni500 | +1.121114 USDC | +0.571114 USDC |
| 77512004 | Aero → Uni500 | +1.334203 USDC | +0.784203 USDC |

All values are upper envelopes, not attainable outputs. Actual effective Basic fee is unresolved; the historical 30 bps observations in other contexts cannot be transferred to these sizes/heads. Current price, funding, consumption, actual gas, atomicity and realized return remain unverified.

Over a fixed illustrative 10–5,000 USDC nominal domain, the exact integer sign of the continuous saturation upper minus the linear historical 5 bps reference and assumed 0.05 reserve produces necessary continuous-positive intervals of [50.804527, 2,574.649739] and [41.637576, 3,141.485981] USDC for Aero→Uni500, respectively. The inverse order is conditionally excluded throughout both domains. Inside an interval, there is **no sufficient return, optimization, or positive-profit claim**. An amount-specific Basic fee must be observed independently, for the exact 1,000 input and each head; no new query or current trade is authorized by this document.

Replay compressed actual evidence and independent interval tests:

```sh
node monitor/weth-depth-size-replay.mjs
node --test monitor/test/weth-depth-size-ceiling.test.mjs monitor/test/weth-depth-size-replay.test.mjs
```

The exact replay is archived as `base-2026-12-31-weth-depth-size-ceiling-result.json` (SHA-256 31e72e1d0aa7cf70dba1c4780f0d81091b8688dcda5bb92ee48a50495d91626d). Source-bound depth archive replay precedes calculation. The integer interval search uses exact polynomial signs, not approximate floating-point roots; exhaustive small-domain regression checks validate it. Pure arithmetic tests do not prove deployed bytecode or token transfer behavior.

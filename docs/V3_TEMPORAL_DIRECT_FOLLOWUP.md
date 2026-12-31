# Fixed temporal direct-quote follow-up — research only

The reviewed candidate policy (SHA `3ef82a16de798abd3ef50f7eec326823c90847b49bef9ac014caf42fdbc80366`) was frozen before temporal spot observation. This separate direct research lane did not select routes by observed economics: the independently replayed aggregate-only spot receipts at two additional historical anchors yielded 33 + 20 gross-positive **inconclusive conditional ceilings**. All 53 were declared and ordered chronologically, numerical USDC principal, then lexicographic ordered pool IDs before any direct quote request. The independently matched middle block's 304 prior planned direct rows were retained, not re-quoted (288 quoted, 16 unavailable).

The approved manifest SHA `c7e596bf40a271e372971d70993dab923f9252073c295a5b85720bad00e900c7` binds the entire 912-row denominator and exact temporal spot archive/bounds source bytes, 36 pool-head spot receipt metadata, independent provenance labels, prior direct evidence, expected quoter runtime hashes and all routes. The new outer heads have verified aggregate receipt bindings but **not** independent raw getter parity; middle has the existing 88/88 independent comparisons. No fabricated direct slot receipt, new live source or execution eligibility.

151 maximum quote-leg occurrences plus nine fixed identity/header reads yields the 160 origin cap. Actual input amounts are chained exactly in raw token units, duplicate exact `(head,pool,tokenIn,amount)` keys cached per head. Quote-level explicit EVM reverts or clamp outputs are unavailable, never numeric zero. Provider/transport/identity/ABI integrity failures stop; a missing final canonical recheck clears the affected head's usable quote lane. No retry, replacement, scope expansion or public fallback.

## Actual strictly bounded result

Authorized exactly once. Collection from `2026-12-31T04:31:03.429Z` to `04:32:03.583Z`, wall 60.154 s, minimum recorded gap 526 ms (required ≥520 ms, requested sleep 525 ms). Both new heads' canonical header reconstruction before/after and both exact-hash quoter runtime code checks succeeded. No retries, transport/provider failure, current result or transaction. 87 origin reads total, 9 fixed +78 new direct quote keys, 67 exact-head cache hits. Middle block generated zero new quote reads.

| Historical block | Planned rows retained | Conditional exclusions, no actual quote | New planned follow-up | New complete quotes | New unavailable |
|---|---:|---:|---:|---:|---:|
| 77457375 | 304 | 271 | 33 | 27 | 6 |
| 77474371 | 304 | — (existing 304 direct evidence) | 0 | 0 | 0 |
| 77486951 | 304 | 284 | 20 | 20 | 0 |
| Total | 912 | 555 | 53 | 47 | 6 |

All 53 new follow-up rows accounted, no unattempted, incomplete or canonical-withheld row. Three unique raw exact direct quote keys on Uni100 WETH/cbBTC reached price limit (journal IDs 29, 36, 52), propagating to six unavailable rows; no zero substitution. All 47 completed direct quotes were gross negative, no fee-only or assumed-reserve scenario positive and **zero conditional gross bound violations**. A positive ceiling does not establish attainable output or profit. The 555 conditional exclusions were not actually quoted; do not count them as losses or realized savings. The earlier middle direct evidence remains 288 quoted, 16 quote unavailable, and is not new evidence.

The exact historical Aave premium getter reference is 5 bps at both new heads. This is not independent lender runtime/availability/reserve verification or transaction fee measurement. Conservative fee-only estimate $0.005/$0.50; separate explicit assumed gas reserve $0.05, no measured execution cost. Best gross among **completed selected follow-up rows**, not a best-of-market claim:

| New block | Principal | Best direct path | Gross USDC | After reference fee | After fee + assumed reserve |
|---|---:|---|---:|---:|---:|
| 77457375 aggregate-only spot | $10 | USDC→cbBTC→USDC, P500→P100 | −0.000109 | −0.005109 | −0.055109 |
| 77457375 aggregate-only spot | $1000 | USDC→cbBTC→WETH→USDC, P500→P100→U100 | −8.897370 | −9.397370 | −9.447370 |
| 77486951 aggregate-only spot | $10 | USDC→cbBTC→USDC, U100→P100 | −2.389554 | −2.394554 | −2.444554 |
| 77486951 aggregate-only spot | $1000 | USDC→cbBTC→WETH→USDC, U100→P100→P100 | −905.981027 | −906.481027 | −906.531027 |

No local amount model, actual trade, fork execution, signer, wallet, spending, new provider work, source bytecode equivalence or current eligibility claimed.

## Integrity / offline replay

Engine source frozen SHA `7d02d760d6aa6349341a402dfc5ce2036bdfdf3402bb630d7d0b51c0b9e2f6e4`, unchanged after approved execution. Separate reader pins compressed exact raw evidence and regenerates the complete manifest before replay. Manifest is 718,181 bytes, original raw digest above; result gzip 90,414 bytes SHA `1135ecf6a99604a6aa23124e3a81270cd0c560f9b984ec990992893e3b50cfb1`, decoded 2,155,782 bytes SHA `6a6a7d163e22dee0397ada4b2dd9d4bb6b811d0268da8c0cf2c53d4807255b9a`. Journal gzip 33,138 bytes SHA `2c4d11fded235a7af717efd48aa736110b3a060a19335fa4d94afd0ae6e9c00e`, decoded 169,406 bytes SHA `0c6ffd3261b177a2ee5945fae137589e8ae62eb30494a721931b41714376de9d`. Deterministic gzip, bounded decoded lengths, no duplicate raw result/journal files.

Reproduce offline: `node monitor/v3-temporal-direct-followup-replay.mjs`. Tests: `node --test monitor/test/v3-temporal-direct-followup.test.mjs monitor/test/v3-temporal-direct-followup-replay.test.mjs` (8/8 passed). Actual compressed evidence replay distinct from clearly labeled synthetic scope/cache/revert/canonical failure/mutation tests. No provider use from replay/tests. The original CLI refuses rerun when any evidence path exists.

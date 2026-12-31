# Actual flow-stratified historical aggregate spot/liquidity evidence

The frozen cohort in BASE_FLOW_STRATIFIED_SPOT_PLAN.md ran once on the dedicated free Base Alchemy endpoint. No orders or execution. Actual 78/78 requests, 61.358 s, min observed pacing 525 ms. Six exact historical heads, seven pair/head combinations, 28 pool-heads, 243 aggregate child getters; all endpoint rechecks, exact 14-address log identity rechecks, matching pool/factory/multicall runtime fingerprints and child ABI/registration/precision checks passed. No failure or partial blocks. Aave premium getter 5 bps at each head, not lender reserves/availability.

| Conditional route disposition | Count |
|---|---:|
| Gross ceiling nonpositive | 138 |
| Additional reference-fee ceiling nonpositive | 6 |
| Additional assumed-reserve ceiling nonpositive | 10 |
| Inconclusive ceiling | 14 |
| Withheld | 0 |
| Total | 168 |

All 14 inconclusives use cbBTC Uni100 first leg (0xe9e25e35aa99a2a60155010802b81a25c45ba185): 3 at 77512032, 3 at 77512096, 4 at 77512322 and 4 at 77512366. WETH yielded no inconclusive ceiling. The maximum illustrative post-reference-fee-and-$0.05-reserve upper bound is 5.303974 USDC (77512322, $1,000 principal). It is a **conditional mathematical ceiling, not a price quote or positive profit evidence**. The first pool has only 2,384,795 in-range active liquidity units at the common and later sample heads, not a tradable reserve/depth measure. Do not infer full input execution from this. No actual quote in this experiment.

Actual source gzip result SHA 85f6d6f1fb95a473c2a2faf58a458dc370b891afa3b09c2fa67bee03790107ba raw 76a3f647bd8574dfc6e458507dfcc7a138e5b2929ad7c3a37683998d0adca7a3; journal gzip a46769e651baf9d9e9da3e32f48ad9666b070368cbecac5f3370341a1a29caa5 raw 41e6c2417d981883128cd61454cffa07fb33ed13183fe522a344c0c568b22528. Files base-2026-12-31-v3-flow-stratified-spot-result.json.gz and -journal.jsonl.gz. Independent replay of both compressed artifacts checks the exact 78 calls/168 rows. No bytecode-source equivalence, new-head direct getter parity, receipt-root proof, actual gas, current state, candidate or execution approval. Reproduce offline with node --test monitor/test/v3-flow-stratified-spot-actual.test.mjs.

A separate frozen all-14 historical direct-view followup is prepared (no new provider authorization here). It will compare every inconclusive path and retain all 154 conditional declines as unquoted. Full fixed 201 read cap: chain1 + four heads each 45 fixed (endpoint pair, 4 pool/2 factory/2 quoter runtime checks, 35 direct byte matches to aggregate children including liquidity and slot0) + max20 amount-specific view calls, six first-leg and 14 second-leg. No price-dependent selection, no observed funding or actual execution cost, no guarantee the quote consumed full input.

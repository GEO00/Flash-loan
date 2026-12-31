# Actual depth-aware WETH parent/event study

The frozen positive-flow parent/event study ran once on the approved free dedicated Base endpoint. 93/93 bounded read-only requests, 75.069 seconds, minimum observed pacing527 ms. Both historical exact block hashes reconstructed/rechecked, expected scoped log identities (0 and 6), all required runtime fingerprints, known static configuration and registry identities match. Dynamic reserves and token balances separately observed. No query for an effective Aero amount fee, no quote, no execution.

| Historical block | Aero WETH stored reserve/balance raw | Aero native USDC stored reserve/balance raw | Uni500 sqrtPriceX96 | tick | active liquidity |
|---|---:|---:|---:|---:|---:|
| 77512003 |1593011130878944466313|2617385252424|3214688251168228629454310|-202258|3017483508766168607|
| 77512004 |1593011130878944466313|2617385252424|3215030356163104004209675|-202256|3017483508766168607|

Both Aero reserve timestamps1798690631, no depth blockers; both reference premium getters 5bps. Stored reserves/balances 1593.011130878944466313 WETH and 2,617,385.252424 native USDC, historical only. Active concentrated liquidity is not reserve depth. Zero-Aero-fee optimistic conditional gross ceiling (native USDC):

| Block | Principal | Uni→Aero | Aero→Uni |
|---|---:|---:|---:|
|77512003|1000|−2.499596|+1.503603 (inconclusive)|
|77512003|5000|−12.497976|+7.518017 (inconclusive)|
|77512004|1000|−2.711868|+1.716773 (inconclusive)|
|77512004|5000|−13.559340|+8.583867 (inconclusive)|

Four conditional gross exclusions and four not excluded, no actual quote. The latter are optimistic ceilings only. The earlier reviewed 30bps Aero fee context, if applicable to new amounts/heads, would exceed these 15–17bps gross marginal ceilings; it is not safe to transplant that prior context. Only fixed amount-specific contextual fee checks could determine applicability. No lender reserve or availability, actual execution gas, consumed input, source equivalence, receipt root, complete market or current state evidence. No positive realized/quoted value or eligibility.

Pins: result gzip e3c78574bff1618ea96e2e005db3ae862faa4bf1707bf4731f70900d58c4ec6a raw1866d4cd5dac1e71cac988f0cb8e49fc9366ce53e184a4674513a2176c45ed31; journal gzip a10e39400f8033e88d4ee806bb115fd3ac3859ed9e3656ec0830e55c045add32 raw5ff5e813b803e06dce2f72c79def597af77d7f9b693be722dc15b8223c0be496. Prefix base-2026-12-31-weth-depth-shock-. Independent gzip + separate journal replay passed. Offline reproduction: node --test monitor/test/weth-depth-shock-actual.test.mjs. No further provider.

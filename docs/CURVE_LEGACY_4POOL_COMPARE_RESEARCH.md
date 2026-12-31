# Historical legacy Curve 4pool conditional view comparison (prepared; no provider run)

The 39-read identity/reserve archive already established four ordered token identities and balances at Base 77486951. This separate immutable 8-row sample evaluates Curve→Pancake100, Pancake100→Curve, Curve→Uni100, Uni100→Curve, for 10 and 1000 native USDC units (six-decimal scaling), not an assumed USD valuation. All legs return to the exact native USDC address; intermediate only the separately identified USDbC token. The other two coins remain part of the four-coin Curve invariant, not substitute route assets. Legacy Aero Slipstream is withheld: no same-head pair-specific registration/quoter runtime proof. No route selected by economics.

Source evidence: public Sourcify verified implementation metadata address 0x1621e58d36eb5ef26f9768ebe9db77181b1f5a02, match 31253529, Vyper 0.3.9 and source SHA256 `1e8712dad90661d13064691e92bc977c9bff8e457380343653a44c5d02c687c6`; exact stored and recompiled bytes matched actual historical implementation in preceding identity study. Source URL is in that study and the metadata reference JSON. In verified `StableSwap.vy`, line 301 interpolates precise A using the local block timestamp, lines 329/335 expose coarse and precise A, and lines 583–603 define the view `get_dy(int128,int128,uint256)` using all four stored reserve balances and internal stored rate multipliers, and a fee denominator 10^10 with output integer rounding. Ramp fields, A, A_precise, and fee are exact explicit getters in verified ABI, not presumed defaults. Private rate multipliers are not independently acquired in this comparison: no claim of exact local invariant reproduction. Exact pool proxy, factory/implementation runtime, all four precisions and balance vector rechecked. The two selected V3 pool runtime hashes are from earlier exact-hash registration/state archive and rechecked at the new anchor, while both factory and quoter runtime hashes were recorded on this exact anchor by completed temporal studies. Factory getPool, pool factory/token0/token1/100 fee/1 spacing are all rechecked before any view quote. V3 clipping and unavailable quote cases do not become zero amounts.

Fixed maximum is 53 origin reads: 36 preflight, at most 16 quote legs, a mandatory independent canonical number/hash recheck. Exact chained inputs use preceding decoded output, cache only identical call data + target + block hash, never external caller-provided amount. Aave reference getter, if observed, is a separate fee-only reference; assumed 0.05 USDC reserve is not actual gas. No loan liquidity, ability to consume full input, token transfer behavior or atomic transaction verified. No wallet, signer, deployment, trading, retry, fallback or paid provider. Provider transport exclusively frozen scope, >=520ms observed after prior response completion (525ms requested wait). If provider/identity failure, preserve all rows and canonical-withheld values. Synthetic test data never evidence of actual economics.

Offline test command: `node --test monitor/test/curve-legacy-4pool-compare.test.mjs`. Six tests include all fixed rows, source-bound manifest regeneration, direction/precise amounts, V3 clip/zero/invalid ABI, ramp up/down and temporal boundaries, immediate wrong-chain stop, private transport arbitrary target denial, full synthetic direct-view chain with actual historical identity/code preimages, canonical withholding, and archive replay/tampering. Actual run still requires separately explicit authorization for exact frozen digest and exclusive provider slot.

## Actual historical observation

Authorized one-shot sample completed 2026-12-31 06:05:44.951–06:06:22.405 UTC, 37.454 seconds, minimum observed post-completion wait 525 ms. 51/53 maximum origin reads (36 identity/parameters, 14 distinct quote views, one canonical recheck). All eight conditional nominal historical view chains returned outputs; no unavailable rows; none had a positive gross return. A_precise=37500 (A=375), initial/future A=75000/37500 and completed timestamp ramp; fee=100000/10^10 (0.001%, 0.1 basis points). This is the actual Curve pool fee getter, not default or estimate. The Aave reference getter returned 5 bps; no loan availability. Amounts below are nominal native USDC, not fiat dollars.

| Principal | Path | Returned | Gross | After reference fee | After assumed reserve |
|---:|---|---:|---:|---:|---:|
|10|Curve→Pancake100|9.998294|−0.001706|−0.006706|−0.056706|
|10|Pancake100→Curve|9.999475|−0.000525|−0.005525|−0.055525|
|10|Curve→Uni100|9.998992|−0.001008|−0.006008|−0.056008|
|10|Uni100→Curve|9.998775|−0.001225|−0.006225|−0.056225|
|1000|Curve→Pancake100|999.678918|−0.321082|−0.821082|−0.871082|
|1000|Pancake100→Curve|999.797511|−0.202489|−0.702489|−0.752489|
|1000|Curve→Uni100|999.746217|−0.253783|−0.753783|−0.803783|
|1000|Uni100→Curve|999.683716|−0.316284|−0.816284|−0.866284|

The four raw Curve normalized rates remain unknown; no exact independent local quote arithmetic or full input consumption is asserted. No actual transaction or fork occurred; no trading admission. Independent compressed-only replay with the original frozen manifest succeeded and the combined seven tests passed.

- Result gzip 67,336 B / raw 297,634 B. Gzip SHA256 `aa1dd0972aa24e12c8b95d21c37e977f68f16b0c76cffefd283cb6955fea06b2`; raw SHA256 `55ea9e59156ecad7dd2109104ca6ce361de3d9740e3fa749918bb34e254879b7`.
- Journal gzip 65,578 B / raw 278,195 B. Gzip SHA256 `6860d1772432587c275a770ac461025f740ca45a8a8a086a78883bb53ee220b9`; raw SHA256 `9e7d7fda5e90ce6c86c0db4f08737fbfd546a040e9beec4dd97bd9dbe7db9027`.

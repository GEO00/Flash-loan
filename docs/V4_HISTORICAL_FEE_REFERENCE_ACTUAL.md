# Historical fee scenario: actual oracle getters, no actual new-route total

22/22 fixed historical reads completed 2026-12-31 11:35:14.289–11:35:31.919 UTC, minimum inter-request spacing 549 ms. Independent archived replay matched both historical reconstructed headers before and after the reads, identical 2055-byte GasPriceOracle proxy across heads, exact EIP1967 slot pointing to the documented Isthmus implementation, exact 7228-byte implementation runtime Keccak 0x4d195a9d7caf9fb6d4beaf80de252c626c853afd5868c4f4f8d19c9d301c2679, and true Fjord/Isthmus flags. Proxy source equivalence is not independently established. Evidence archives and manifest: docs/evidence/base-2026-12-31-v4-historical-fee-reference-*; reproduce: node --test monitor/test/v4-historical-fee-reference-actual.test.mjs.

- 128 **assumed unsigned bytes**, not measured transaction bytes: exact historical getL1FeeUpperBound reference 21889136672 wei (parent), 21422271629 wei (event end).
- All five distinct observed local gas sizes queried with getOperatorFee returned zero at their associated anchors. This is a getter reference, not an attribution of the observed local ETH-debit excess or proof of actual operator fee paid on a future route.
- Base gas measured locally and priced at each historical anchor, plus these modeled fee components, gives ceil 2418 micro-USDC parent, 2403 event for each measured size. Observed local Morpho premium was zero. A hypothetical 30000 wei priority sensitivity (derived from the published event transaction) gives 2447/2432 micro-USDC. No live submission fee or builder cost observed.

| Principal USDC | Parent modeled gross minus base+fee | Event-end modeled gross minus base+fee |
|---:|---:|---:|
| 0.025 | -0.002229 | -0.002348 |
| 0.050 | -0.002066 | -0.002318 |
| 0.122875 | -0.001745 | -0.002384 |
| 0.250 | -0.001738 | Not measured on local fork |

All seven measured routes failed even the simpler historical base-fee-only cost model; therefore the L1/priority model does not change candidate admission. Local measured gas/debit and repayment are real in the disposable fork, not actual public transaction cost. Actual unsigned size, charged L1/operator amount, external submission cost, all-in live cost, and realizable profit are unverified; null rather than zero. No live transactions or funds.

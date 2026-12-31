# Second fixed broad-census candidate: actual historical fee-subset arithmetic

Transaction `0x84574edf88403492badaffbd6ae8f426baa30f93dd610d251ae053b608673e86` at Base block 77,428,677, index39, is the second member of the fixed seven-pattern cohort. It was selected for detailed cost review because its previously frozen raw transfer observation reconciles 700000000000 USDC-address units funded and repaid, equal aggregate intermediary WETH-address flow, and emitted residual 17446 USDC-address units forwarded to a different recipient. Selection was based on this actual raw event pattern before its oracle outcome, not a new positive-result search or independent balance proof.

The independently reviewed nine-origin archive acquisition completed 2026-12-31 **23:37:04.408–23:37:17.363 UTC**. All six exact-hash Aave binding/price getters, chain, pre/post reconstructed block header and 58-entry frozen provider transaction order matched. Actual fixture flag false. Independent exact arithmetic:

| Observation / conditional calculation | Value |
|---|---:|
| WETH USD oracle raw at historical block end (1e8) | 159616006408 |
| USDC USD oracle raw at historical block end (1e8) | 99975478 |
| Receipt execution product | 6087666900000 wei |
| Observed L1 fee | 5012206681 wei |
| Known fee subset | 6092679106681 wei |
| Fee subset rounded upward assuming native18/USDC6 decimals | 9728 raw USDC |
| Observed forwarded residual | 17446 raw USDC-address units |
| Residual minus fee subset reference | **7718 raw units ($0.007718 nominal)** |

The operator fee field is absent, private costs unknown, ownership/payer association, token behavior/decimals and settlement are not verified. No all-in profit, live candidate or inclusion probability follows. The [separate static source review](BASE_SECOND_CANDIDATE_STATIC_SOURCE_REVIEW.md) identifies both custom returning emitters as possible ALTBCPool contracts with a documented public exact-input `simSwap` view; historical runtime, linked Ln library identity/source, pause/expiry state, token semantics and actual applicable quotes have not yet been measured. This is a distinct research direction requiring those gates before independent historical quote comparison or any new local-only execution hypothesis. No third-party signed transaction, trade, or user's funds were used.

```
node monitor/candidate-second-cycle-fee-reference-runner.mjs --replay 2ec1013cfdd68445dca250d9d051aae17b3e63ad3ee8271227d1fe3e1d569434 fe98d6b0a93ad93e8b7aff6c0c82261108e8dfd196396834e5de54de2a76fdaa 9b640c120ae0e2c2e384020032337313a619879e51a7c5f2f7ebf827b39e0ac1 80c71dc13aec6e7b74ffc433d028a3c7f4f9492580d83222fc766f39075ea6b6
node --test monitor/test/candidate-second-cycle-fee-reference.test.mjs monitor/test/base-second-candidate-actual-fee.test.mjs
```

Nine focused validation tests and the actual independent replay passed. The actual archive regression does not fetch network data and refuses fixture evidence. This second fee subset comparison, like the first, is a separate positive arithmetic observation, not a profitable-opportunity denominator.

# First broad-census candidate: actual historical fee-subset comparison

Transaction `0x7e4ecb1d12a18d85e61112207e07d7a03c2ad08851ea9397180875f434c19891`, Base block 77,428,676, index47, was selected for detailed cost review because the [fixed seven-candidate transfer observation](BASE_SEVEN_CANDIDATE_TRANSFER_OBSERVATIONS.md) matches two exact swap-layout magnitudes and a closed intermediary address raw flow **before** observing oracle or net results. It emits a 2,529 raw USDC-address residual from returns of 1,501,646 and payments of 1,499,117. This is not an independently verified owner/recipient balance or profitable opportunity.

The actual fixed nine-origin archive acquisition ran 2026-12-31 **23:32:04.555–23:32:18.981 UTC**. All nine reads completed: chain ID, pre/post exact reconstructed header and frozen provider transaction ordering, historical Aave addresses provider, bound oracle base currency/USD unit, positive WETH and USDC price observations at exact block hash. Independent raw replay and integer calculation matched.

| Historical observation / arithmetic | Value |
|---|---:|
| WETH raw oracle USD price (1e8) | 159616006408 |
| USDC raw oracle USD price (1e8) | 99975478 |
| Recorded execution gas product | 1049594763096 wei |
| Recorded L1 fee | 5646702386 wei |
| Recorded fee subset | 1055241465482 wei |
| Fee subset converted upward, **assumed WETH18/USDC6 decimals** | 1685 raw USDC |
| Emitted residual | 2529 raw USDC-address units |
| Arithmetic difference, conditional decimals | **844 raw USDC units** |

This is the first positive fee-subset arithmetic comparison from the newly broadened existing complete receipt-content cohort, not a verified all-in profit, executable route or real transaction by the project. The difference is $0.000844 nominal with the explicit six-decimal assumption and unknown operator/private costs, fee payer, feed freshness and token behavior. The [static source review](BASE_FIRST_CANDIDATE_STATIC_SOURCE_REVIEW.md) identifies a nonzero V4 hook and upgradeable AXIS proxy; historical runtime/implementation binding, state, source applicability and actual settlement are still unverified. The block-end historical oracle is not immediate transaction prestate. Fee metadata and outer recipient are provider observations not committed by the receipt trie. No market-wide profitable denominator, inclusion estimate or current trade admission follows.

Frozen actual archive replay:

```
node monitor/candidate-first-cycle-fee-reference-runner.mjs --replay 230ac0abef1f7f590b1e7aeaf6418e6263b9738bb96f5499b282298b02242cb3 543d353469ca943c5779d81797d8b025e3e1bf53c0a928d3c76b96b86bff5c8a 4bfa9621f8e1d3ba4f664e73218b9051692284a1ef90f99b18de88e27c3e8766 2506bf17407b7d9fc4d56d9da320ea5a7905142139d83b0d100e7d731f7b54f9
node --test monitor/test/candidate-first-cycle-fee-reference.test.mjs monitor/test/base-first-candidate-actual-fee.test.mjs
```

Nine focused transport/validation tests passed separately; the additional actual archive test verifies the retained result, independent exact integer fee computation and all withholding flags. No credential or external transaction was submitted; the provider was used for the predeclared read-only historical requests only.

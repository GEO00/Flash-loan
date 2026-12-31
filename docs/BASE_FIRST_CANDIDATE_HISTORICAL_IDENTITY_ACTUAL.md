# First broad-census candidate: actual historical identity and hook-state reference

The candidate transaction `0x7e4ecb1d12a18d85e61112207e07d7a03c2ad08851ea9397180875f434c19891` at Base block 77,428,676/index47 was previously identified in an actual fixed receipt-layout cohort and observed emitted residual comparison. The [static source review](BASE_FIRST_CANDIDATE_STATIC_SOURCE_REVIEW.md) independently reconstructed public matching source runtime templates; this new separately reviewed 25-read archive study checks actual historical **block-end** runtime and source bindings. It does not verify exact before-index47 transaction state.

Actual acquisition 2026-12-31 **23:42:05.552–23:42:41.001 UTC**, all 25 origins, exact chain 8453 and both reconstructed historical headers plus frozen provider 49-transaction list/order. Independent archive replay verified all calls.

| Actual exact-block recorded verification | Result |
|---|---|
| V3 pool runtime | 22,142 bytes, exact SHA/Keccak to reviewed source witness |
| V3 factory runtime | 24,535 bytes, exact prior factory runtime witness |
| V4 manager runtime | 24,009 bytes, exact source witness |
| V4 hook runtime | 10,966 bytes, exact source witness |
| AXIS proxy runtime | 170 bytes, exact source witness |
| Historical EIP1967 implementation slot | `0x24eb5084f83bea9f0eda8d53130bad9b62e08788` |
| Bound AXIS implementation runtime | 7,064 bytes, exact reviewed current-source implementation bytes at historical target |
| USDC-address code | 1,852 bytes nonempty, recorded hash only; historical proxy behavior not verified |
| V3 registration/config | Exact factory and pool binding, AXIS token0, USDC-address token1, fee500, spacing10 |
| V4 manager/hook key | Exact manager and fixed nonzero-hook key hash |
| Hook block-end state | Start timestamp1792580400, enabled true, started true |
| AXIS / USDC decimals | 18 / 6 historical getter output |

These actual data strengthen source-specific nominal quote research for the original route. The nonzero hook is not replaced with a hookless key; its block-end start state is observed, not exact intra-block state. AXIS historical implementation matches the static source, but transfer behavior, token balances, USDC proxy configuration and settlement are not independently verified. Decimals confirm these two token getters at the end block; native/WETH assumptions for cost conversions, fee payer, private/operator costs, all-in profitability and any executable opportunity remain unproven. No raw third-party transaction replay or public transaction.

The earlier positive conditional 844 micro-USDC fee-subset arithmetic remains unchanged. This identity check does not recreate that transaction; it opens a separate source-reviewed read-only nominal quote experiment at parent and end anchors, using the exact nonzero hook rather than spoofing the hookless admission gate. Endpoints cannot certify true prestate or our opportunity inclusion.

Offline actual archive replay:

```
node monitor/candidate-first-historical-identity-runner.mjs --replay 3446ce96e34b88c22ef0b7ff0ed566494b33b361c894e4d49f26ca7ac75691eb 75adda0cde4363a37e0668fe7f3b237a8032d500c30934916adfdad6782deb20 71ec0775d16f3c0dc9e5a7d9d19e6338b22cf75191e52091cafbb5883e3d501c 3703f0d4bdeaea6cc9e2dedb4fc1fc2f402e1a5abdb40f1178bb831d4d0589bc
node --test monitor/test/candidate-first-historical-identity.test.mjs monitor/test/base-first-candidate-actual-identity.test.mjs
```

Seven focused validation tests (including a local static-preimage fixture) previously passed; the new actual retained archive regression is independent of those synthetic transport tests. No network in offline replay. Source hashes and read schedule remain frozen; all settlement/profit/current/eligibility flags remain false.

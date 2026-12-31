# Published flash-loan case 08: actual historical fee-subset reference

The fixed published Base case `0x05d5aeccc0ecc11013b62481ea92f47213c200e9ec6bad0c72598d306be40526`, transaction index 249 in block `0x25fd214` (`0x428dd4b135e59dd3b662c821d5aff22a6d05bf828deb03700300ac793a317f40`), emitted nine matching token-transfer layouts among 14 logs. The previously verified receipt observation records 500 USDC funding and equal repayment, a returned amount of 500.063932 USDC, and a forwarded residual of 0.063932 USDC. These are emitted events, not independently proven account balances or ownership.

The new narrowly fixed nine-read archive acquisition ran 2026-12-31 22:52:01.928–22:52:14.918 UTC. All nine completed; exact chain, reconstructed historical header before/after, Aave pool→addresses provider→oracle binding, base currency and unit, and positive WETH/USDC price responses reconciled. An archived receipt's observed execution gas product plus its L1 fee are converted using **block-end** historical USD oracle prices, not at-transaction prestate. The operator fee field was absent; private submission costs and fee payer association are unverified.

| Value | Observed or calculated reference |
|---|---:|
| WETH price raw (1e8 USD) | 299490674100 |
| USDC price raw (1e8 USD) | 99978564 |
| Receipt execution gas product | 297522561728 wei |
| Receipt L1 fee | 980699811 wei |
| Receipt fee subset | 298503261539 wei |
| Converted subset, rounded up | 895 micro-USDC ($0.000895) |
| Recorded emitted residual | 63932 micro-USDC ($0.063932) |
| Residual minus fee subset reference | 63037 micro-USDC ($0.063037) |

Independent integer arithmetic reproduced 895 and 63037. This is an encouraging **other-trader historical receipt fee-subset comparison**, not a new route, proof of all-in net profit, or executable opportunity for our engine. The Clipper exchange leg requires authorized signed/expiring quote data; we do not bypass it or reuse signed quotes. Historical runtime/token behavior/ownership, actual fee payer, residual settlement, feed freshness, private costs and transaction boundary state remain unverified. The original case is not recreated.

Reproduce exact evidence without requests:

```
node monitor/published-flash-fee-reference-runner.mjs --replay 41b849fc9776e5d643d3252ff2068a84e1e6e6138d35698bcc3287461f9299d6 8878abffd17fb3726f066725f9981d3854f3276f2b99c7e1c2a1bb1946946fc6 1ecba40890c9d3cd47d27f11db1851d13ced586763756dd63e521812e19118e7 c86e0246363a5f3f0b4f1113a37dc8e3a9552de4e8e49f6d37347049fcd522e0
node --test monitor/test/published-flash-fee-reference.test.mjs
```

The 7/7 focused tests validate the immutable schedule, gating, negative/malformed cases, fixture-only marking and actual archive-reader refusal of fixtures. Tests do not establish realized profitability. Actual source and journal are independently replayable. No new transaction, wallet, fund movement or paid service.

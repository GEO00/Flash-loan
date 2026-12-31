# Actual Curve NG Stage B2 reserve/configuration observation

Authorized one-shot historical Base cohort at block 77486951 completed all 74 fixed reads in 57.100 seconds first request start to final response finish, minimum 530ms. Both reconstructed canonical headers matched, no failed calls, retry or fallback. Dedicated provider process exited 0 and stopped. Independent offline readback of exact compressed result and journal, including uncompressed digests, passed. Four standard rows scheduled, all eight original registry slots retained including four EURC exclusions.

All four scheduled rows report raw pool balances, rate and fee configuration, factory balance/admin/fee views, and raw token holdings. All direct/factory balance and fee tuples matched, all eight raw accounting comparisons matched reported balance+admin, standard rate observations match 10^30. This equality is accounting evidence only: no usable reserve inference, no source equivalence, no token proxy/transfer semantics verification, no actual received input.

| USDC/USDbC indexed row | Ordered coins | Raw pool balances (6 decimals) | Raw admin balances | A_precise |
|---|---|---|---|---|
| 0 | USDbC, USDC | 1015296, 985245 | 0, 1 | 10000 |
| 1 | USDC, USDbC | 0, 0 | 0, 0 | 10000 |
| 2 | USDbC, USDC | 103032, 97007 | 0, 0 | 20000 |
| 3 | USDC, USDbC | 99965, 108045 | 0, 0 | 20000 |

All four raw fee getters 4000000, admin_fee 5000000000, offpeg multiplier 20000000000. One observed zero-balance pool is not unknown; no adequacy or A decision. Four EURC rows remain withheld for factory-reported nonstandard asset type. No quote, execution, current, candidate or profitability claim. Observed values indicate these particular historical pools have very small reported balances, not general Curve liquidity or actual consumed input.

Evidence prefix: docs/evidence/base-2026-12-31-curve-ng-stage-b2-

| Artifact | SHA-256 |
|---|---|
| result.json.gz | a77a98f0d48e710433829d7630fece864bb120d50aaeb883962dc0c4ac77859a |
| Decompressed result | 8365a41e814be989fdb2df1b31c3840f1b5aa4800f9bba32fbed4d3f45a4513a |
| journal.jsonl.gz | 007bea07eecf8f17822a6165be70537e1f3e5630e968b73f942ebcffaa7ed9d3 |
| Decompressed journal and local raw origin-journal.jsonl | a94f0d03e34d611b2014f2abc48432e1a560abac219047362882c1a610d46c17 |

Reproduce offline: node --test monitor/test/curve-ng-stage-b2-actual.test.mjs. No further provider calls authorized. The exclusive origin lock and output files forbid replaying this origin run; any new scope would require separate review/authorization.

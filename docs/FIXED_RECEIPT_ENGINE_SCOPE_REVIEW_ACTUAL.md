# Actual fixed-receipt engine scope coverage

This is a cross-classification of the **same** independently retained ten-block receipt census, pinned before the original scan, not a second market sample. It replays both receipt roots and both existing classification rules and reconciles every one of 389 receipt identities, block hashes, indices, status, and emitted log counts. Match requires exact emitter, event topic, and (for a V4 manager) pool ID, not merely the manager address. No new RPC.

| Observed quantity in same ten blocks | Count |
| --- | ---: |
| Successful nondeposit receipts | 311 |
| Broad recognized directional swap layouts | 74 |
| Exact original frozen scope directional layouts | 8 |
| Broad multi-key layout patterns | 7 |
| Directional layouts within those seven | 16 |
| Those 16 matching the original frozen scope | 2 (12.5%) |
| Broad pattern receipts with exactly one matching layout | 2 |
| Broad pattern receipts with no matching layout | 5 |
| Broad pattern receipts matching all their layouts or satisfying original multi-key rule | 0 |
| Broad pattern receipts selected as any original control | 0 |

The original 24-key observation's zero multi-key patterns is therefore a **scope result**. Even if every original matching directional swap were decoded perfectly, none of these seven exploratory broad patterns could satisfy the original rule. This explains one measurable coverage bottleneck, not seven missed profitable trades: layout patterns lack complete asset/venue identity, same-transaction state, settlement, fee completeness and economically admissible ground truth. Scope intersection is not detector recall of viable opportunities.

Every candidate retains exact transaction hash, index, layout/key, matched original key if any, and original scope disposition/control label. No unknown, omitted or withheld item is counted as an economic negative. Separate prior [published reference corpus](PUBLISHED_BASE_CASES_ACTUAL.md) has 11 source-selected receipts; seven show recognized swap layouts, four none, four multiple, zero independently verified exact original economic reproductions. Those examples are neither the ten-block population nor economic ground truth. Denominators must not be added.

For an actual missed-opportunity rate we need a predeclared market cohort with independently established executable route ownership/permission, complete observed prestate and token transfer settlement, after-cost profitability, and engine discovery at the **same available-information cutoff**. No such denominator exists yet; recall, false-positive rate, missed-opportunity rate, eligible profitable count and all-in profitability remain null/unverified. Report this structural coverage measurement transparently, with no execution admission or live ranking.

```sh
npm run --silent historical:scope-coverage
node --test monitor/test/fixed-receipt-engine-scope-review-actual.test.mjs
```

Two actual archive-backed integration checks pass, with independent raw scope arithmetic corroborating the same 2/16 and 0/7. No network, trade or synthetic profitability result.

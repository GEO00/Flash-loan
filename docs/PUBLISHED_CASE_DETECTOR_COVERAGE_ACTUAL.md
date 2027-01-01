# Actual retrospective detector-scope coverage of published cases

This is a new exact emitter + event topic + manager PoolId crosswalk of the **previously frozen 24-key registry** onto the eleven separately archived, source-selected published examples. The publication selection predates our analysis, but the registry was selected later than the transactions; the comparison is hindsight structural coverage, **not** a prospective scanner's discovery or detection recall. No new RPC or synthetic outcome. The full archived publication and census replayers are invoked and source/receipt identities retained.

| Stratum (not additive) | Cases | Plausible directional logs | Exact registry matches | Broad multi-key patterns | Frozen multi-key patterns |
|---|---:|---:|---:|---:|---:|
| All 11 publication cases | 11 | 13 | 1 (7.69%) | 4 | 0 |
| Two author-labeled controls | 2 | 1 | 0 | 0 | 0 |
| Three separately calibrated positive emission arithmetic examples | 3 | 6 | 1 (16.67%) | 2 | 0 |

The one exact registry match is the PancakeV3-layout emitter 0x72ab388e2e2f6facef59e3c3fa2c4e29011c2d38 in `aft2026-08` (transaction 0x05d5aeccc0ecc11013b62481ea92f47213c200e9ec6bad0c72598d306be40526). It is also the case with a statically documented signed-quote exchange as the other leg: a registry match does not mean the original route was permissionless or discovered. The four broad patterns are `aft2026-02`, `aft2026-03`, `aft2026-09`, `aft2025-02`; none met the old 24-key multi-key rule. The source-labeled controls are not independently established economic negatives and are not used for a false-positive rate. The positive emitted residuals are not verified net profits. A case with all *recognized* directional layouts matched can still have other unrecognized swaps (as this single-match case does).

The separate ten-block actual root-verified receipt census still reports 311 successful nondeposit receipts, seven broad multi-key patterns, 16 directional candidate layouts, two exact old-scope matches (12.5%), and zero old-rule patterns. Do not combine the two populations.

Of the seven broad patterns, two had actual selected historical endpoint follow-ups; five remain unmeasured. For all four fixed-original-input leg comparisons in those follow-ups, one parent endpoint exactly matched the corresponding emitted output numerically, and zero event-end endpoints matched. The first V3 parent parity is included, not cherry-picked out. These are differences against emitted quantities, not full settled-input parity or transaction-local state.

| Actual selected candidate | Leg (fixed original input) | Parent less receipt | Event-end less receipt |
|---|---|---:|---:|
| 0x7e4ecb…9891 | V3 | 0 raw AXIS | −65777786318678859 raw AXIS |
| 0x7e4ecb…9891 | V4 | +873 raw USDC | −41 raw USDC |
| 0x84574e…3e86 | ALTBC1 | −5295 raw USDC | +384 raw USDC |
| 0x84574e…3e86 | ALTBC2 | −25210 raw USDC | −20618 raw USDC |

This quantifies two distinct limitations: fixed-registry coverage (one of 13 observed published directional layouts) and historical endpoint-state substitution (one of four exact parent output matches, zero event-end). Neither establishes missed profitable trade counts. **Economic detection recall, missed-opportunity rate and false-positive rate remain null:** an independently qualified all-in economic denominator and same-available-information-time engine detection record do not exist. Original transaction identities and source control labels are not a substitute. The publication cohort is provider-observed, not independently receipt-trie committed; the ten-block cohort verifies receipt contents but not transaction-body inclusion.

Reproduce entirely offline:
```sh
node monitor/published-case-detector-coverage.mjs
node --test monitor/test/published-case-detector-coverage-actual.test.mjs
```
Three actual archive-backed checks pass (10.97 seconds), no skips. Exact hashes and per-log registry matches retained in the evaluator projection. No synthetic result counted, no sign/broadcast, no funding or deployment.

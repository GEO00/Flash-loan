# Historical conditional cost-ceiling experiment

This experiment preserves the archived fixed Base block 77,474,371, all 304
predeclared two- and three-leg route-size rows, and both sampled USDC principal
sizes. It is a retrospective cost-scenario sensitivity study; it is not a
holdout, fresh scan, measured gas cost, attainable return, or executable trade.

The original standard V3 conditional marginal upper bound is a ceiling on gross
output under its specified unchanged-distinct-pool price and fee assumptions.
Subtracting **specified** costs preserves the inequality for that scenario. It
does not establish a lower bound on actual costs. The independently verified
direct archive includes the same-block historical Aave V3 five-basis-point fee
reference and explicit 0.05 USDC assumed gas reserve. Both sampled principal
sizes give equal half-up and ceil fee rounding. The fee-only estimate is
$0.005/$0.50 respectively. Zero-loan-fee cases are counterfactuals, not assertions
of an available alternative lender.

| Fixed scenario | Nonpositive conditional ceiling | Positive, inconclusive ceiling | Direct unavailable |
|---|---:|---:|---:|
| No loan fee or gas | 266 | 38 | 16 |
| Historical Aave reference fee only | 266 | 38 | 16 |
| Aave fee + assumed $0.05 budget | 285 | 19 | 16 |
| Zero loan fee + assumed $0.05 budget | 285 | 19 | 16 |

No direct quote exceeded its corresponding scenario ceiling. All 288 direct
quotes remained negative; all 16 unavailable routes were retained. The assumed
budget screens a further 19 $10 rows but no extra $1,000 rows. The remaining 19
inconclusive rows are all $1,000, of which 15 were directly negative and four
were unavailable. Positive ceilings are not orders or evidence of opportunity.
The 19 extra screens apply **only** if the assumed scenario costs hold; gas
could be lower, so the 266 gross screens remain the generic comparison.

Plan frozen before numeric scenario replay:
`docs/evidence/base-2026-12-31-v3-cost-ceiling-plan.json`
(SHA-256 `72b3e5c1f28d3db24874d9c4c41093ca5e47dc465a777c0297c3b1ad1ef97311`).
Replay pins original spot-bound raw and gzip digests and direct result digest,
checks exact head and historical loan reference, and joins all route keys
one-to-one with the independently replayed quote archive. It recomputes fee
arithmetic with exact integer rounding and checks both stored direct net columns.

Run:
`node monitor/v3-cost-ceiling-replay.mjs` and
`node --test monitor/test/v3-cost-ceiling-replay.test.mjs`.
The compressed result has SHA-256
`ab4e7aef6cfcc5148f82c91fa2f9450c10f06a012ef105de662ccf69bdfdef39`,
raw SHA-256
`b64fcae837c134906c00989f82f7389a04dcd6c8359af93144e395b92a3f9af3`.
No network, wallet, provider request, signing, deployed runtime, transaction,
or actual execution has been performed by this experiment.

Independent source critique identified that digest-only verification of the
original spot archive would not recreate its underlying state observations.
The final cost replay also executes the original independently pinned
spot-bound replay and compares the entire object to its sealed archive before
joining the direct rows. This strengthens reproducibility of the historical
comparison without implying source-bytecode equivalence or live authority.

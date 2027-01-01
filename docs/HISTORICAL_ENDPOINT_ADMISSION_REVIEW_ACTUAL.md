# Actual historical endpoint admission review

Two previously selected broad-census cases are now joined to their **own** original
receipt-fee reference and exact historical endpoint observations in a dedicated offline
admission review. Four actual archive readers independently replay 40 + 57 nominal
study origins and 9 + 9 original receipt-fee reference origins. No new RPC requests,
transaction, signed submission or fees were incurred.

| Actual study | Distinct evidence lane | Parent | Event end | Admission |
|---|---|---:|---:|---|
| Nonzero-hook USDC → AXIS → USDC | Same-endpoint nominal chained output less requested input | +3,402 | −2,523 | Blocked |
| Two ALTBC WETH return legs | Emitted residual with just two endpoint output substitutions, all other terms held fixed | −13,059 | −2,788 | Blocked |

Values are raw six-decimal USDC-address units; **the two rows have different
meaning**. The first nominal difference changes by −5,925 between endpoints.
Its receipt's +2,529 emitted residual less conditional known fee subset 1,685
is +844. Applying that *original receipt* fee reference to the parent/end
nominal differences is merely arithmetic (+1,717 / −4,208), not the hypothetical
route's fee estimate. V3 complete requested input and nonzero-hook permissionless
settlement are not proven.

The second candidate's original emitted residual is +17,446; its known
conditional fee subset is 9,728 (arithmetic difference +7,718). The nominal
ALTBC endpoint return-leg differences total −30,505 / −20,234 raw respectively.
Substituting just those two outputs changes the residual to −13,059 / −2,788;
subtracting the same original receipt fee reference gives −22,787 / −12,516.
This is **not** a full quote or a simulation. Exact linked Ln runtime/source
matching, token/LP behavior and permissionless execution are withheld.

Both studies refer to exact block endpoints, not transaction-boundary state.
The first event-end block is the second parent block; no causality, continuous
persistence or inclusion probability is inferred. Original historical fees omit
unknown operator/private costs and lack payer attribution. No current
quote, complete execution cost, estimated net, realized profit, replay candidate
or economic opportunity population follows.

## Integration and verification

`monitor/historical-endpoint-admission-review.mjs` is a distinct research-only
projection, not an input adapter for the canonical event-state cache, two/three-leg
candidate gate or local execution. It validates all 12 retained direct archive
files (four manifests, four compressed results, four compressed journals) against
fixed SHA-256 pins before invoking the existing independent replay readers. Those
verify both decompressed and compressed hashes, source bindings, original request
order and predecessor evidence. Cross-lane checks link exact block hashes,
manifest transaction/amount references and per-leg units; the fee subset and
sensitivity arithmetic is recomputed using integers. Both admission dispositions
are explicitly blocked. All-in costs, net, realized profits and a profitable
opportunity denominator remain null; the two study lanes are not additions to
triangle, route-evidence or published-case benchmark denominators.

Run from repository root, entirely offline:

```sh
node monitor/historical-endpoint-admission-review.mjs
node --test monitor/test/historical-endpoint-admission-review-actual.test.mjs
```

The actual-archive regression asserts both arithmetic differences, sign reversal,
cross-study block identity, withheld status, and absence of current/executable
claims. A temporary copied directory corrupts and removes every one of the 12
direct manifest/result/journal files in turn, confirming the review fails closed
rather than producing fabricated zero economics. It never modifies a sealed source
archive or invokes a transport. See the [hooked endpoint report](BASE_FIRST_CANDIDATE_HOOKED_NOMINAL_QUOTE_ACTUAL.md)
and the [ALTBC endpoint report](BASE_SECOND_CANDIDATE_ALTBC_NOMINAL_HISTORICAL_QUOTES_ACTUAL.md)
for the original scopes, hashes, receipt details, and remaining source limitations.

An alternate local evidence root is limited to the 12 direct manifest/result/journal files. Source-specific replay readers still verify predecessor archives retained in the repository; this is not a portable isolated archive bundle. The provenance counts measure historical RPC request/response origins, not 115 transaction receipts.

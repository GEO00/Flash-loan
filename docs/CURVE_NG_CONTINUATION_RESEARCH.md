# Curve NG: observed holdings triage, fixed registry continuation

## Why no quote for the first eight slots

The three old USDC/USDbC holdouts at blocks 77194266, 77198766 and 77207766
each returned 24/24 original nominal round-trip paths ($10, $100, $1,000,
$10,000; all six ordered different-pool pairs of Pancake V3 100,
Uniswap V3 100, legacy Aero Slipstream tick spacing 1). All 72 were
gross-negative and remained negative under the observed fee-reference
and assumed $0.05 gas-reserve scenario. The best gross raw USDC results
by size across those separate historical blocks were:

| Principal | 77194266 | 77198766 | 77207766 |
|---|---:|---:|---:|
| $10 | -855 | -851 | -665 |
| $100 | -8994 | -8954 | -7811 |
| $1000 | -124692 | -124266 | -118066 |
| $10000 | -1924343917 | -1924344162 | -1924600224 |

These are different historical heads from the actual Curve A/B1/B2
read-only cohort at 77486951; they cannot be combined with new Curve views.
The four standard six-decimal USDC/USDbC B2 rows now have observed raw
holdings, independently cross-checked against reported pool+admin balances:

| Indexed row | Raw USDC holdings | Raw USDbC holdings | Holding triage |
|---|---:|---:|---|
| 0 | 985246 | 1015296 | Both below 10,000,000 raw units |
| 1 | 0 | 0 | Both observed zero |
| 2 | 97007 | 103032 | Both below 10,000,000 raw units |
| 3 | 99965 | 108045 | Both below 10,000,000 raw units |

This is observed token holdings at a historical committed header, not
proof that reserves are independently verified, tokens transfer normally,
or that nominal output is actually available. One micro-unit admin
balance is included in row 0 USDC holdings. No nominal or executable
quote was acquired. The four EURC slots retain their nonstandard-type
withheld status and are not silently dropped.

Resource triage: of a proposed 48 new cross-family ordered two-leg
rows (4 Curve × 3 controls × both orderings × $10/$1000), all are
excluded from this expensive quote cohort based on the actual low
holdings. 24 where Curve is the final leg would have a conditional
isolated-pool USDC output upper bound below the principal under standard
pool-only transfer semantics, but the deployed execution interpretation
has not been established. The 24 Curve-first rows are **policy
exclusions**, not mathematically proven round-trip losses, because no
same-head comparator view was obtained for the intermediate output.
Twelve proposed prior-only control rows are deferred and 24 Curve-to-
different-Curve rows remain unsearched. Zero new quoted rows. Do not
replace the 48 exclusions with zero output, negative net returns or
market-wide no-opportunity claims.

Source-derived distinction: pinned official [plain pool source](https://github.com/curvefi/stableswap-ng/blob/3332cd44656ec64b3c048885e1dd71955254b262/contracts/main/CurveStableSwapNG.vy#L1702)
delegates the nominal get_dy view to the factory configured Views contract.
The [Views source](https://github.com/curvefi/stableswap-ng/blob/3332cd44656ec64b3c048885e1dd71955254b262/contracts/main/CurveStableSwapNGViews.vy#L59)
uses coarse A() multiplied by amplification precision, normalized rate
and balance getters, invariant calculation, dynamic fee and integer
rounding. Matching the two views is shared-callee consistency, not
independent math parity. Actual received-input accounting is not a
nominal quote. Fee getter is not the execution fee. A future separately
authorized direct-view cohort must use sealed qualified identities,
explicit token indices, amount-in binding, canonical same-head direct
views only, and retain independently unavailable/conflicting outputs.
No combined execution, transfer, funding, gas, source equivalence or
current-profit claim. Historical Aave 5 bps reference and $0.05 assumed
reserve are distinct from measured execution costs.

## Fixed continuation: eight new lookup slots

Same archived Base head 77486951 and exact hash as A/B1/B2. Retain 8 previous
A/B rows unchanged and **8 new USDC/USDbC indices 4–11 inclusive**.
No new EURC indices, no early stop on zero, no dynamic address from
a discovered lookup is queried by this plan. Factory source pinned at
[revision 3332cd4](https://github.com/curvefi/stableswap-ng/blob/3332cd44656ec64b3c048885e1dd71955254b262/contracts/main/CurveStableSwapFactoryNG.vy#L124)
uses a symmetric XOR pair key and indexed registry. A nonzero lookup or
duplicate may be an underlying/meta market or different pair collision;
it is not pool identity or exhaustive registry enumeration.

| Fixed scope | Reads |
|---|---:|
| Chain and pre/post exact block header | 3 |
| Exact previously observed raw bytecode for all five published Curve roles | 5 |
| Factory exact Views and Math pointer rechecks | 2 |
| Fixed indices 4–11 for USDC/USDbC | 8 |
| Total cap | 18 |

Exactly pinned A and B2 actual result/journal are read, both compressed
and decoded SHA checked and replayed before construction. The previous
B1 identity replay is transitive through B2. Runtime checks require
exact previously returned bytes, not a new runtime fingerprint silently
accepted; header must reconstruct independently. Fixed request target,
ABI, block hash, pace (520 ms minimum, 525 ms planned), 600,000 byte
response limit, 8 MiB journal cap, 12-second proposed timeout, no retry.
Any failed mandatory read stops the cohort. Distinguish returned zero,
unknown, not attempted, duplicate old slot, duplicate new slot, new
unique nonzero, and withheld on missing canonical recheck. No quote,
network or current/executable eligibility in offline projector.
A separate authorized collector must implement a one-shot fixed
transport and recheck the exact declaration digest. Plan/source
do not provide any provider transport.

### Next controlled measurement, only if authorized later

Separate sealed holdings census on new unique nonzero lookup addresses,
using the two fixed ERC-20 token addresses only; no calls to the
new target pools themselves before an individual manifest. At most
23 origin reads for eight new addresses: chain+two headers=3,
code+decimals of two known tokens=4, two balanceOf calls per newly
observed address at most 16. A prior duplicate or zero stays represented
but does not spend new holding calls. Require source role/hash/reference
review and exact frozen token identities; raw holdings must not be
mistaken for pool membership or usable liquidity. Only candidates with
both observed holdings at least 10,000,000 raw units pass the provisional
$10 research-resource minimum (not a price, fee or capacity gate).
If none passes, stop. Otherwise a new B1 identity study of only those
predeclared addresses and then B2 configuration before any direct view.

A distinct public older 4pool on Base was named by [Curve's 2023 DAO
proposal](https://www.curve.finance/dao/ethereum/proposals/428-OWNERSHIP)
and [2025 week 46 market report](https://news.curve.finance/curve-best-yields-key-metrics-week-46-2025/)
as native USDC, USDbC, axlUSDC and crvUSD. The proposal identifies a gauge,
not an exact underlying pool. The public pool list did not expose the
exact address in this review. These are historical references, not
same-head membership, reserves, price or useful volume evidence. Do not
invent a pool address or reuse NG two-coin arithmetic; older four-coin
invariant and exact factory/implementation would need separate review.

## Reproduction

`node --test monitor/test/curve-ng-registry-continuation.test.mjs`

Three focused tests passed, including prior actual replay, frozen
declaration/schedule, synthetic continuation past zero, duplicate
classifications, scope/pacing/runtime/pointer/ABI failures and absent
canonical recheck. Synthetic lookup results are not actual observations.
No provider use, quote, spending, wallet, deployment or transaction in
this subagent work.

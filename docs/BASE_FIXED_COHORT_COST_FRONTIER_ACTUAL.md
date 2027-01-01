# Fixed seven-receipt cohort: actual archive-backed conditional fee frontier

**Offline only; not traded, executable, or profit ground truth.** The original
ten-block receipt-root-verified census, its seven frozen broad layout candidates,
and the first/second historical oracle fee-subset observations are unchanged.
This report derives exact conditional *fee headroom*, not new quotes, forecasts,
capacity estimates, estimated current net returns or trading instructions.

The [seven emitted transfer observations](BASE_SEVEN_CANDIDATE_TRANSFER_OBSERVATIONS.md)
include two positive residual USDC-address patterns with separately acquired
block-end USD oracle references, two positive wrapped-address patterns compared
under a conditional 1:1 native/wrapped assumption, and three unresolved cases.
The first and second oracle acquisitions are individually replayed with pinned
manifest and compressed/raw archive digests, canonical final headers, exact
block hashes and nine actual reads each. The cohort remains seven cases, four
conditional arithmetic comparisons, three withheld, zero economically verified,
and **no economic denominator**. Four positive *fee-subset arithmetic*
comparisons are not four profitable trades.

| Fixed candidate | Conditional quantity (raw) | Observed execution + L1 fee subset (wei) | Conditional fee converted into residual units (raw, rounded up) | Arithmetic difference (raw) | Maximum additional native wei for strictly positive raw arithmetic* |
|---|---:|---:|---:|---:|---:|
| 1, 0x7e4ecb1d…9891 | 2,529 USDC-address | 1,055,241,465,482 | 1,685 | 844 | 528,171,213,932 |
| 2, 0x84574edf…3e86 | 17,446 USDC-address forwarded to another address | 6,092,679,106,681 | 9,728 | 7,718 | 4,833,995,811,196 |
| 3, 0x978bd04b…a763 | negative WETH-address emitted flow; incomplete balance accounting | 5,117,639,845,461 | withheld | withheld | withheld |
| 4, 0xc28b82c0…3a96 | 9,128,921,607,836 WETH-address | 6,600,405,041,970 | 6,600,405,041,970 (assumed 1:1) | 2,528,516,565,866 | 2,528,516,565,865 |
| 5, 0xa938c35d…a7fe | no qualifying transfer touching outer recipient; not a zero balance | 1,874,266,544,430 | withheld | withheld | withheld |
| 6, 0x00bcdb59…f20b | zero emitted USDC-address net; not verified settlement | 1,973,321,061,665 | withheld | withheld | withheld |
| 7, 0x99b8446b…9856 | 5,580,332,309,614 WETH-address | 4,629,539,507,148 | 4,629,539,507,148 (assumed 1:1) | 950,792,802,466 | 950,792,802,465 |

*Conditional on the residual representing the unit under comparison and
the fee being paid from it, with additional hypothetical cost exclusively
denominated in native wei and aggregated **before one conversion/rounding**.
This is an exact ceiling at the original historical comparison, not an estimate
of missing costs, live gas target, bid, or an execution signal. In particular,
operator and private submission costs, fee payer association, financing cost
and actual settlement remain unverified. The oracle price references are at each
archived block end, not transaction prestate; token behavior, decimals and feed
freshness remain unverified. The wrapped-address rows have no oracle conversion;
their 1:1 comparison is not verified historical wrapping/redemption. Do not
aggregate these rows as USD, infer unrelated private costs, or select a route
from this table.

## Exact integer frontier

Let the emitted residual magnitude be `g > 0` raw units; the observed
native execution plus L1 fee subset is `w` wei. At the two exact historical
oracle ratios, conversion is

```
n = 159616006408
d = 99975478 * 10^12
converted(w) = ceil(w * n / d)
W_nonnegative = floor(g * d / n)
W_positive_raw = floor((g - 1) * d / n)
additional_positive_raw_headroom = W_positive_raw - w
```

The 18/6 decimal convention is conditional. For the wrapped/native assumption
use `n = d = 1`, with no USD oracle or inferred redemption. Reproduce both
adjacent-wei boundaries for every comparable row: `W_nonnegative` retains a
nonnegative arithmetic difference and `W_nonnegative + 1` exceeds the residual;
`W_positive_raw` retains at least one raw unit and its immediate successor
does not. The exact total fee ceilings are:

| Candidate | Maximum total fee wei for nonnegative arithmetic | Maximum total fee wei for strictly positive raw arithmetic | Known converted fee subset / residual |
|---|---:|---:|---:|
| 1 | 1,584,039,029,367 | 1,583,412,679,414 | 66.6271% |
| 2 | 10,927,301,267,829 | 10,926,674,917,877 | 55.7606% |
| 4 | 9,128,921,607,836 | 9,128,921,607,835 | 72.3021% |
| 7 | 5,580,332,309,614 | 5,580,332,309,613 | 82.9617% |

Even the positive arithmetic comparisons are highly sensitive to unobserved
costs; the observed fee subset consumes between ~55.76% and ~82.96% of the
conditional emitted residual in these four selected cases. This is merely
a statement about these exact four rows, not the whole market or the engine's
detection rate.

## Capacity context: denominator matters

The first historical case shows 1,499,117 raw USDC-address units repaid for
1,501,646 returned. The second shows two emitted swaps spending
182,190,850 + 276,566,445 = **458,757,295 raw** USDC-address units and returning
458,774,741; a separate 700,000,000,000 raw financing transfer is emitted in
both directions, and the 17,446 residual is forwarded to a different
address. The outer-recipient emitted USDC net is zero for that second case.
Multiplying raw residual by 10,000 and dividing by the relevant observed raw
denominator gives the following arithmetic ratios (display rounded, exact
rational numerator and denominator exported):

| Fixed case | Observed denominator (raw) | Emitted residual / denominator (bps) | Fee-subset difference / denominator (bps) |
|---|---:|---:|---:|
| 1: repaid first-leg magnitude | 1,499,117 | 16.869931 | 5.629981 |
| 2: sum of emitted swap spends | 458,757,295 | 0.380288 | 0.168237 |
| 2: emitted financing magnitude | 700,000,000,000 | 0.000249229 | 0.000110257 |

Under the *conditional* six-decimal convention, the second case's swap spends
represent 458.757295 USDC-address units vs 700,000 units of emitted financing.
The fee-subset arithmetic difference is only 0.007718 assumed USDC; for case
1 it is 0.000844. Neither the financing magnitude nor these observed transfer
ratios certify that the same spread could scale, that a loan was needed for
the full amount, that all units are correctly attributed, or that anyone could
capture the difference. There is no observed profit-size curve in these
receipt records. Other cases have no comparable denominator; none is invented.
Identifying why an actual candidate had limited usable depth still requires
qualified historical state, accessible exact-in path quotes, full input and
token behavior, costs and relevant transaction-level ordering.

Full transaction hashes, exact row identities, historical block hashes,
archive pins, integer ceilings, and rational denominators are retained in the
JSON output. Reproduce from the existing checkout and installed dependencies,
without any new provider read:

```sh
node monitor/actual-fixed-cohort-cost-frontier.mjs
node --test monitor/test/actual-fixed-cohort-cost-frontier.test.mjs
```

The test checks all seven transaction hashes and preserves the unresolved rows,
independently computes all adjacent-wei integer boundaries, and distinguishes
funding from spend denominator. No changes to any existing archive or
admission logic. No third-party contact, loan, transaction, or fork.

# V3 conditional historical gross upper bound — research only

## Purpose and evidence boundary

This module answers a narrower question than the existing event-route evidence/admission envelope or exact local V3 amount estimator: *under the reviewed fixed initial state and standard exact-input V3 mathematics, could a particular distinct-pool cycle return more units of its starting asset even in the most favorable no-price-deterioration upper bound?*

It does not produce an attainable output quote, infer liquidity outside the observed bitmap words, admit a route, prove provider completeness, establish deployed bytecode equivalence, or evaluate a current market. It never estimates executed gas, borrowing availability, net returns, or success. Positive results are inconclusive. This independent candidate is not wired into live scanning, execution, the existing admission envelope, or the immutable amount model.

Fixed source scope: Base block **77,474,371**, hash `0x5ba3eda65d650e85b9ed583aa0afa25197d7b9ce46252034ce55227ee3d05723`, the twelve independently observed common 100/500-pip WETH/cbBTC/native-USDC pools and predeclared 152 ordered paths at two sizes ($10 and $1,000). Every path has distinct pool IDs, starts and ends in native USDC, and contains two or three legs. Same venue at different pool IDs is allowed. The model identifies direction by the raw token addresses and uses **raw token units** (USDC 6, WETH 18, cbBTC 8 decimals). No rescaling occurs inside the inequalities or chained amounts. Only the route endpoints share USDC units.

## Mathematical condition and proof

Let:

- `Q = 2^96`, so stored sqrt price `S` represents `sqrt(token1_raw/token0_raw) * Q`.
- `F = 1,000,000`, and `f` be the fixed pool fee in pips (100 or 500).
- `I >= 0` be the exact-input raw integer amount presented to the swap.
- `S0` be that distinct pool's initial sqrt price at the one fixed block.
- `N` be the aggregate raw input actually applied to price changes, excluding swap fees.

The conditional proof uses only the ordinary V3 swap-step rules, in which the fee is charged against the input and price moves monotonically in the unfavorable direction. It does **not** assume a constant liquidity or a fully captured tick range.

### 1. Fee bound

At each completed target-price step, the integer input `n_i` is rounded up and the fee is charged as `ceil(n_i*f/(F-f))`. Thus `n_i * F <= (n_i + fee_i) * (F-f)`. At a terminal non-target step, available fee-exclusive input is first floored to `floor(remaining*(F-f)/F)`; the step uses no more than that amount and the rest is its fee. The same inequality holds. A zero-amount tick crossing contributes neither input nor output. Summing over all steps and using total consumed input no greater than `I` yields:

    N = sum(n_i) <= floor(I*(F-f)/F).

Partial/unavailable swaps do not create additional input budget. This ceiling is a statement about standard fee mathematics, not an assertion of actual executable fee behavior for arbitrary tokens or hooks.

### 2. Directional output bound

For any positive-liquidity price-changing step with active liquidity `L`, let `S` and `T` denote its starting and ending sqrt prices.

**Downward, token0 in → token1 out:** `T <= S <= S0`. Before directed integer rounding, the exact deltas are

    n* = L Q (S-T)/(S T)
    o* = L (S-T)/Q
    o*/n* = S T / Q^2 <= S0^2 / Q^2.

**Upward, token1 in → token0 out:** `T >= S >= S0`. The exact deltas are

    n* = L (T-S)/Q
    o* = L Q (T-S)/(S T)
    o*/n* = Q^2/(S T) <= Q^2/S0^2.

V3 rounds required input up and output down, preserving both inequalities for actual integer deltas. Zero movement or zero-liquidity crossing produces no positive output in the formula. Summing over steps and taking the integer floor of the resulting bound gives

    netUpper = floor(I*(F-f)/F)
    outUpperDown = floor(netUpper * S0^2 / Q^2)
    outUpperUp   = floor(netUpper * Q^2 / S0^2)

This uses the initial marginal price as an *upper* (optimistic) conversion rate; it does not assert the entire swap can occur there. Changing liquidity changes the attainable path and price movement, not this favorable ratio bound. The implementation uses exact BigInt; it withholds if its result exceeds its supported int255 input domain.

### 3. Composition over distinct pools

Each leg's bound function is nondecreasing in its nonnegative input. Suppose actual output of a previous leg is at most its integer ceiling. Applying the next distinct pool's fixed initial bound to the ceiling therefore bounds the actual next-leg output. Induction proves that the final composed integer bound is an upper bound on the route's actual gross return under these conditions.

Critical limitations: the statement assumes each subsequent pool starts from its independently observed fixed-block state, no repeated pool, no intervening competition, no cross-pool callback/hook effects that change another pool's state, no token behavior or fee rebate that changes the modeled inputs/outputs, and the fixed reviewed ordinary V3 mathematical semantics. Reusing a pool, changing a starting price or fee, changing block, or deploying an unverified implementation can invalidate it. The model does not establish source/runtime equivalence or consensus validity. Source-verified ABI and observed runtime identities alone are not proof of those assumptions.

A ceiling `returnedUpperUnits <= principalUnits` means **no positive gross return under the conditional model at that historical state**. A greater ceiling is inconclusive: the actual return may still be negative, unavailable, or unexecutable. Nonpositive gross is not a claim about arbitrary external incentives, rebates, or nonstandard negative costs. No current route can be admitted based on this result.

## How to use before amount simulation

For an independently replayed exact-head profile, the bound can be evaluated for every predeclared route **before** attempting its tick-by-tick exact amount simulation. It requires starting `slot0` sqrt-price/tick and exact identity/fee/spacing/precision/runtime metadata with independent snapshot receipts, but not complete future bitmap coverage or the amount simulator's successful traversal. Therefore it can produce a conditional nonpositive ceiling for a route whose exact local simulation would withhold because a later bitmap word is unknown. A lack of current or complete liquidity evidence is never converted into a simulated amount or proof the route can trade. The current fixed-profile assessor also requires a known active bitmap word as an input admission condition; the mathematical inequality itself does not use it. A slot0-only or unverified feed is not an admissible input to this implementation.

A future explicitly reviewed scheduling experiment could use the conditional exclusion to prioritize the remaining paths for detailed research at the *same* exact head. It must retain the 304-row planned denominator, keep excluded vs inconclusive vs unavailable separate, re-evaluate if the state changes, and independently verify any positive quote and costs. This offline experiment ran the full comparison against every retained direct quote, so **no RPC requests or amount-simulation CPU work were actually saved or measured by this experiment**. Do not report 266 conditional exclusions as saved requests, latency, profit, or a deployment speedup; pool-state acquisition, shared cache hits, request scheduling and head churn all matter. No optimization or runtime integration followed examination of this corpus.

## Actual fixed archive comparison

The source quote archive was independently replayed using its frozen reader, raw SHA-256 `ba5ad17787147ade9d86b7a183c503d8d233d939ff0de9f440ba214c03c21ab5`. Directly recounting the archive rows/legs (rather than summing route occurrences as unique requests) produced:

- 304/304 planned rows, all with distinct pool IDs.
- 288 complete `quoted_historical_only` routes; 16 quote-unavailable routes.
- 832 quoted leg occurrences, but only **341 unique quoted leg keys** (pool ID, token-in address, raw input amount) and 4 unique unavailable keys. The 345 unique keys also equal 32 reused independently retained seed legs + 313 new direct quote reads, not 345 newly requested observations.
- No actual historical route with positive gross return in the direct archive.

The independent pinned local parity archive (raw SHA `644400164c793132e0495c96c0a7b101d768f2cf82c9d614d15bdd9339c6a56c`) was reverified before comparison. The twelve source states were independently replayed against the same block and exact observed runtime/spacing metadata. Outputs remain historical only.

| Scope | Denominator | Nonpositive gross ceiling | Positive ceiling (inconclusive) | Bound withheld |
|---|---:|---:|---:|---:|
| All planned routes | 304 | 266 | 38 | 0 |
| Direct complete routes | 288 | 254 | 34 | 0 |
| Direct quote-unavailable routes | 16 | 12 | 4 | 0 |
| Direct complete, exact local withheld | 84 | 50 | 34 | 0 |

All 38 independently quoted legs with local amount abstention receive conditional single-leg ceilings, not exact quotes or route-level clearance. No bound violation occurred across 341 unique quoted legs, 288 complete direct routes, or any numerically completed local route. The four unavailable independent legs remain separately labeled unavailable. Even where the gross ceiling is positive, the direct historical result is not positive; where a direct quote is unavailable, no amount was invented. One block is not time-diverse validation and finite coverage cannot prove the model applies to future deployed code.

## Reproducibility

From the repository root with the existing Node.js dependencies installed:

    node --test monitor/test/v3-spot-bound.test.mjs monitor/test/v3-spot-bound-replay.test.mjs
    node monitor/v3-spot-bound-replay.mjs > /tmp/spot-bound.json

The synthetic cases cover exact fee floors, inverse raw-unit price ratios, both directions, crossing with changing liquidity, missing adjacent bitmap and zero-liquidity amount abstention, positive ceiling with actual gross loss, metadata/scope rejection, and full planned denominator. Six combined tests passed (five synthetic, one independently replayed actual archive). The experimental bound code and its synthetic test were frozen before reading actual results; the actual replay validates those exact source hashes and compares the result byte-for-byte against sealed JSON.

| File | SHA-256 |
|---|---|
| `monitor/v3-spot-bound.mjs` | `5cf79e382295ce3d5745254daa8acd0b1051ac621cd35a49c027689a0e898058` |
| `monitor/test/v3-spot-bound.test.mjs` | `57d765a26812fe156e5385899b509e0b97e7ccf066aad37f014e42b117eaedc6` |
| `monitor/v3-spot-bound-replay.mjs` | `cae7b56775e7743af2c9f399cd87349f45f99ff2e0bb371f44d14cc95b9b8270` |
| `monitor/test/v3-spot-bound-replay.test.mjs` | `47486e17a6d6ed7c4d3d27a6ab319c16f6710ec1e5bdbe41c7116da41ef35972` |
| `docs/evidence/base-2026-12-31-v3-12pool-spot-bound.json.gz` | `08fd6971dc2a3de5c4a130c16fa8eaaf1108d4c860dbe914fddecd4795e0ec5c` |
| decompressed JSON (1,514,346 bytes) | `f390520b8612b640d00d2ab90bddb2c25b7a338efc9a4c13641f887b458be892` |

No network, wallet, signing, transaction, deployment, state override, or canonical write took place during this independently isolated study.

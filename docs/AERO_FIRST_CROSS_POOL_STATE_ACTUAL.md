# First cross-pool event: actual historical endpoint measurements

**Completed one founder-approved read-only Alchemy Base scope on 2027-01-01.** No live transaction, fork, wallet, simulation, payment, retry, or executable opportunity. Scope was frozen before acquisition, selected chronologically rather than for positive pricing ([scope](AERO_FIRST_CROSS_POOL_EVENT_STATE_SCOPE.md)). The result is historical stored block-end data, not transaction-local state.

## Acquisition and independent verification

- Fixed scope SHA-256 `dd0f06ad3e331af4d1b47a857333085c29ac8c65fff3329b89bb40583cd41ec0`. Authorized window 06:16:06.229–06:19:06.229 UTC; the sole holder invocation was 06:16:06.430 UTC.
- 63/63 reservations, dispatches and validated responses; exactly 126 origin ledger rows, 63 journal rows; no retry or mismatch. Child elapsed 47.140 s, min 560 ms between completed request and next reservation, max 2.260 s per request. Both pre/post P/E canonical header rechecks matched. All eight runtime pins, factory membership, ABI, token precisions, Basic metadata/reserve consistency and CL hook address resolution matched at both anchors. No hook execution.
- Reviewed holder and launcher invoked once under the same managed capability context; launcher status 0, holder status 0, independent replay matched all request/response digests and historical pinned state. All six tool source pins restored to their exact original hard-disabled bytes; shared lock absent. The permanent attempt remains consumed; **do not repeat** on this authorization. Private capability values and owner approval receipt remain private; no endpoint, key, route, certificate path or private file is published.
- The stored runner flags intentionally remain false for origin/quote/execution eligibility. Actual origin is established by the observed authorized process and independently checked exact retained archive; the offline replay test alone does not certify origin. No transaction-root or independent provider consensus claim.

## Measured coordinates

| | P: 77,556,266 | E: 77,556,267 |
|---|---:|---:|
| Header timestamp (Unix seconds) | 1798701628 | 1798701629 |
| Basic AERO reserve (raw, 18 decimals) | 21582903183477951735188388 | 21583912460615289109757695 |
| Basic USDC reserve (raw, 6 decimals) | 9400547511077 | 9400107935644 |
| CL100 sqrtPriceX96 | 52216638911250180309634 | 52212721024805382867935 |
| CL100 tick | −284664 | −284665 |
| CL100 active liquidity (raw, not depth) | 4573756864503623000 | 4573756864503623000 |
| Basic-over-CL raw coordinate gap | +27.3142647310 bps | +27.8812748600 bps |

Gap widened **0.5670101290 bps**, from 0.2731426473% to 0.2788127486%; the numerator is Basic reserve ratio divided by the CL stored sqrt-price-squared coordinate, not a quote. Both stored block-end observations are actual, at distinct block heights. The CL endpoint sqrt price, tick and active liquidity exactly match the last returned CL log in E, transaction `0x37fc585bdc62b3143bb5a79820511f60f829ac2f3ff673b43cd30791fe24fcb0`, log 48. This endpoint reconciliation is not continuous opportunity persistence or immediate transaction prestate.

P hash `0x223512034299c6acc43b3e60cc29e7f06c56d8464bfa3d20a0cd507ce8fffa7b`; E hash `0x76e7022a9b50050eea1384b01bdf4528797a29fee93ad3701bf86fa1613a9f44`.

## Evidence and reproducibility

Published archive files in `docs/evidence/` with prefix `base-2027-01-01-aero-first-cross-pool-state`:

| Suffix | SHA-256 |
|---|---|
| `-actual-origins.jsonl` | `9fcaf8dbea96e6482aa49cc4b0544ea8900b7babb7148a5536f82e6af5689fd1` |
| `-actual-journal.jsonl` | `3228e4fc5ea6b798d794eaba89cf8095f9927eeda002eb378f8ba9823a60cecd` |
| `-actual-platform-review.json` | `2a197a20f6985c8f21cc972522097e249c689c0e1e4eb31cb3b2a96959ebbb57` |
| `-actual-result.json` | `11bea1eeed78651d0069878fb8abe3096c2e0b86d57a8a762e996f83e29dd53d` |

The permanent lock is retained privately because it contains process and authorization-binding metadata; the published result retains its immutable attempt digest. The lock is not included in the repository archive. Its actual provenance was checked independently in the authorized environment.

Offline regression: `node --test monitor/test/aero-first-cross-pool-state-actual-archive.test.mjs` — 1 passed, 0 failed, verified actual archived observations and no new reads, no fixture profitability. Full suite not rerun for this evidence-only addition.

## Remaining economics gate

The gap is an observed relative raw price coordinate, **not** a trade-size-specific return. Exact effective fee (including caller/origin-dependent discounts and hook behavior), available CL tick-range liquidity and token transfer/settlement semantics remain unverified at these anchors. No exact swap quote, financing, gas, L1 cost or inclusion result is established. Next, independently scope the economic input dependencies, then obtain any missing genuine state only with separate approval; retain exact-block verification and the existing no-trade guardrail. Do not estimate net profit from the raw gap.

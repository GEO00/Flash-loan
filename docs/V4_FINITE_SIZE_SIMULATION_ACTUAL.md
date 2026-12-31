# Actual historical V4 finite-size model: all 16 tested route/size pairs gross-negative
31 December 2026, 08:30 UTC. This study tests the previously observed conditional 45.253 bps marginal discrepancy on *real historical chain state*. It is **not** a live opportunity, atomic route, execution receipt or settled trade. The earlier [conditional infinitesimal arithmetic](V4_CONDITIONAL_MARGINAL_TRIAGE.md) did not account for finite-size price movement and rounding.

## Observed model and provenance

- [Predeclared plan](V4_FINITE_SIZE_SIMULATION_PLAN.md): two fixed key orders, eight sizes, only native USDC/cbBTC, hookless static-fee, no market/result-based selection. Same historical block 77557043, hash `0x8801b211284942d2ee062b248a0f1716bf39afa4d5279b0d5f75a69829e13fc1`, as [actual identity](V4_HOOKLESS_IDENTITY_ACTUAL.md). This is not a new-time holdout.
- Separate [Quoter identity](V4_QUOTER_IDENTITY_ACTUAL.md) 6/6 exact runtime/pointer/header reads passed. Study independently rechecked chain, Manager/Quoter full runtime, pointer and pre/post reconstructed header. 38/38 origins (6 gate origins, 32 exact-hash Quoter calls), 08:30:02.085–08:30:37.594 UTC, 35.509 s, min gap 537 ms, final response 08:30:37.590. No retries, zero unavailable, 16/16 complete **nominal** two-leg observations, no wallet/broadcast or provider calls beyond declared scope.
- Quoter source-reviewed full specified-token **simulated signed delta** check with exact runtime match. This is not a returned consumed-input amount, independent compiler source proof, actual transfer, or settled output. Every second leg used exact raw first output. Each call independently reverts simulated Manager unlock at same exact hash, so these are not atomic routes. No gas execution, transaction fee, pool registration event, token behavior, funding availability, current-state or eligibility proof.
- No complete row was gross-positive. None positive with earlier illustrative 5 bps loan (ceil to raw USDC) and $0.05 USDC reserve; none positive with zero loan fee and same reserve. These costs are illustrative, not verified at this block. All quote returns were nominal, not actual trade returns.

| USDC nominal input | B→A returned USDC | A→B returned USDC | Best gross loss (USDC) |
|---:|---:|---:|---:|
| 0.01 | 0.009211 | 0.009169 | 0.000789 |
| 0.10 | 0.099125 | 0.097806 | 0.000875 |
| 1 | 0.930625 | 0.923051 | 0.069375 |
| 10 | 5.746091 | 5.909651 | 4.090349 |
| 12.50 | 6.491943 | 6.676308 | 5.823692 |
| 20 | 8.060808 | 8.278900 | 11.721100 |
| 50 | 10.627298 | 10.870243 | 39.129757 |
| 100 | 11.887870 | 12.128980 | 87.871020 |

A = USDC/cbBTC 100/1, B = 500/10; first buys cbBTC, second sells cbBTC back to USDC. At the best observed **relative gross** result ($0.10, B→A), loss 0.875%; with illustrative loan fee/reserve net delta −0.050925 USDC. Best absolute gross loss 0.000789 USDC at $0.01 (B→A); after illustrative costs −0.050794 USDC. The $12.50 modeled flat-price break-even region gave at best 6.676308 returned, far short of principal. The smaller raw active liquidity in the prior state made marginal ratio unreliable for finite size. These data support rejecting these tested sizes at this one historical state, not proof of no possible positive size, no other pool/window, or no future discrepancy. Model gas estimates range 37,113–1,004,646 per leg; these are not measured transaction gas or fees. No local atomic fork or live transaction is warranted by this negative cohort.

## Exact replay

`node --test monitor/test/v4-quote-study{,-observation,-actual}.test.mjs`, and `node --test monitor/test/v4-quoter-identity{,-actual}.test.mjs`. Strict pinned archive and separate journal; offline tests include synthetic malformed/partial cases distinctly labeled, no provider calls for verification. Runtime runners excluded from server dependency closure.

Exact prefix `docs/evidence/base-2026-12-31-v4-fixed-quote-study-`, raw result 222,026 bytes and separate journal raw 137,452 bytes.

| Artifact | SHA-256 |
|---|---|
| Manifest | `5b36e4735c57ebe415949203228502e000089f715c53fe140b52960dfb0826b2` |
| Result gzip / raw | `714576533eafeca839be4e83c4ae60e95fb3d122572ff6ee98ba276d86ab3592` / `1031ed1329c5e3bad83cade16cfbfe9ba7964332e77d60727f95e361ac777885` |
| Journal gzip / raw | `64e4d0003795eb8c26b0752e77a191bd0a2b864a8c737d127f2765bd96443096` / `d74413cd0c72e247fccf9f490d3bd24d691913b0948b30365fd39712a48ca665` |

Next hypothesis: [fixed V4 event census](V4_HISTORICAL_EVENT_CENSUS_PLAN.md) to establish whether actual activity or shocks justify further evidence; no broad singleton log query or repeat static losing-size grid. Explore other venue/pair/depth contexts only after appropriately scoped identity/source evidence. Keep zero/unavailable separate and use conditional bounds as screening, never profit claims.

# Temporal 12-pool exact-hash spot observations (research only)

Actual dedicated read-only historical Base evidence, 2026-12-31 UTC.
Source baseline 7d3ad1945ab0bd4b9891b27209abfce4c477c30f.

## Frozen selection and acquisition

Three pre-existing independently anchored chronological blocks, selected
without inspecting new spot values or economics:

| Block | Exact hash | Anchor |
|---|---|---|
| 77457375 | 0xfc7e5a747a8fbe2d31c2c284ec929c32451c40a0a996a4e699427256339c7b5b | first prior WETH state archive |
| 77474371 | 0x5ba3eda65d650e85b9ed583aa0afa25197d7b9ce46252034ce55227ee3d05723 | existing 12-pool direct/state cohort |
| 77486951 | 0x77586c69cf37d4e95f057d96f39354bafd11830acc39d180f2d3a4a1441130fb | first nonempty prior immutable five-pool stream anchor |

The existing 12 registered Uni/Pancake V3 100/500-pip pools span native
USDC/WETH, USDC/cbBTC and WETH/cbBTC. Their identities and exact prior
pool runtime digests came from the actual 304-row direct-view archive;
two factory fingerprints from the same middle hash prior actual
cross-family direct-view sample. Prior multicall runtime:
`0xaa2f42ac8eed7b6fce9828f68d29f3734387c3508e9a71fa83068cdff475cee8`,
84/84 prior independent raw aggregate matches in the original fixed
stable-pair scope. That old proof does not establish arbitrary
new-scope equivalence.

New frozen invariant: 64 origin requests cap (one chain ID, each head
2 headers, 15 runtime reads for 12 pools + 2 factories + multicall, then
4 exact-hash aggregates). 88 subcalls per head: 12 registrations, 3
decimal getters and 1 Aave premium reference; then 12 × 6 pool getters
(factory, token0/1, fee, tickSpacing, slot0). Four chunks with 16,24,24,24
subcalls, each 500k gas cap (nominal maximum 12M per chunk) and outer
15M gas cap. No liquidity, bitmap, TickLens, local quotes, Aave reserve,
actual swap/gas or loan availability reads. Exact same hash in each
aggregate and code read, full raw header reconstructed pre/post,
minimum requested delay 525ms, minimum allowed observed 520ms.
One bounded capture; stop on any failure, no retry, fallback, replacement
or speculative token/pool selection. No signer, state override or transaction.

## Actual observation

All 64 origin requests completed, 264/264 subcalls validated, 36/36
pool-head spots, 45/45 expected runtime fingerprint checks, six exact
full header hash reconstructions. No partial blocks, retries, errors,
or missing fields. Exact middle 88/88 direct raw getter byte comparisons
matched four previously verified source archives
(12-pool direct, dual100 state, fee500 state, additional multipool state).
The other two anchors have **no independent direct getter comparisons**;
their spot entries are aggregate-only actual observations, not direct
quotes or independently validated full state.

Total serial elapsed: 51.786 s, minimum post-completion interval 525ms.
Aggregate receipt durations (local request/response timing, not real-time
trading latency):

| Head | Head acquisition ms | Four aggregate durations ms |
|---|---:|---|
| 77457375 | 15025 | 149, 169, 185, 133 |
| 77474371 | 14667 | 207, 161, 133, 128 |
| 77486951 | 14386 | 125, 163, 143, 128 |

Per-subcall reported gas ranged 800–12703; not total execution gas.
The separate historical Aave premium getter returned 5 bps at each
block. Lender runtime/reserve/availability was not observed here; actual
gas is unknown. Runtime identity matches do not establish source/bytecode
equivalence or independent consensus. A spot-only observation is not a
swap quote, complete liquidity curve, current cache, profit, or executable
candidate. Any downstream conditional marginal bound requires its own
explicit new profile and must remain history-only, not widen the frozen
middle-only V3 profile.

## Reproduction offline

```sh
node --test monitor/test/v3-temporal-spot-aggregate.test.mjs
```

Five regression tests pass, including fixed request inventory, synthetic
complete capture, middle mismatch fail-stop, code mismatch and provider
429 fail-stop, receipt tampering rejection, and actual SHA-pinned gzip
result plus independent raw journal replay. The full raw result/journal
and exact aggregate child target/calldata/index are retained as bounded
gzip archives. Source and declaration frozen before wire. No provider
needed to reproduce.

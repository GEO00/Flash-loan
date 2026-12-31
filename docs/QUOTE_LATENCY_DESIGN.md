# Quote latency design choice — read-only research

The verified event stream produced a median 200 ms head interval. The
three measured event-triggered fixed-path observations took 484–535 ms
and were already superseded. Don't relax the canonical-head decision
to make the timings look better. The following alternatives are distinct
experiments, not approved trading integrations.

## Option A: a fixed read-only aggregate quote lens

A locally compiled lens could call the two factory registrations, token
precisions, fee reference and sequential exact-input quoters inside one
outer `eth_call`. The quoters internally simulate swap/revert; a non-view
quoter requires ordinary CALL under the read-only outer context, not
STATICCALL. The caller and gas context change, so exact amount/price/tick
parity cannot be assumed; quote gas estimates are not execution gas.

Alchemy's [Base eth_call](https://www.alchemy.com/docs/chains/base/base-api-endpoints/eth-call)
documents the call plus a number/tag/hash selector and 26 CUs, but not a
third state-override parameter for Base. [Geth documents ephemeral call
overrides](https://geth.ethereum.org/docs/interacting-with-geth/rpc/ns-eth),
not Alchemy-specific support. Base `eth_callMany` has separately documented
simulation semantics, not a proven equivalent exact canonical-hash read.
Do not use a provider state override on assumption or as a workaround.
Even if supported later, an empty non-system address and exact-block
identity verification before the override, plus final canonical recheck,
would still require multiple sequential reads. No lens was compiled,
deployed, called or tested remotely. This option remains blocked.

## Option B: exact local pool-state computation (preferred research next)

The official deployments already include read-only TickLens contracts.
[Uniswap Base deployments](https://developers.uniswap.org/docs/protocols/v3/deployments/v3-base-deployments)
and [PancakeSwap V3 deployments](https://developer.pancakeswap.finance/contracts/v3/addresses)
list TickLens addresses. These provide an opportunity to acquire initialized
tick liquidity data without a custom deployment/override. Still require
exact pinned state acquisition, independent evidence of contract identity,
and parity against actual quoters, before treating local arithmetic as
a valid quote. A known address or nonempty runtime bytecode does not
establish deployed-source equivalence.

Minimum state: exact pool/token/factory/fee/tick-spacing identities;
current square-root price, current signed tick, active liquidity; all
encountered initialized bitmap words and signed liquidityNet/gross values.
Use integer math from official [Uniswap SwapMath](https://github.com/Uniswap/v3-core/blob/main/contracts/libraries/SwapMath.sol),
[TickLens](https://github.com/Uniswap/v3-periphery/blob/main/contracts/lens/TickLens.sol),
[PancakeSwap SwapMath](https://github.com/pancakeswap/pancake-v3-contracts/blob/main/projects/v3-core/contracts/libraries/SwapMath.sol)
and [PancakeSwap pool implementation](https://github.com/pancakeswap/pancake-v3-contracts/blob/main/projects/v3-core/contracts/PancakeV3Pool.sol).
Liquidity transitions, tick-word boundary steps, input/output/fee rounding,
price clamps, complete input consumption, token direction, and integer
bounds must match. Pancake's optional lmPool external hooks and the
different feeProtocol representation deserve explicit runtime checks;
amount parity is not success or gas parity.

The recorded QuoterV2 tick count of 1 does not prove a single interval
or even one genuine crossed boundary: [PoolTicksCounter](https://github.com/Uniswap/v3-periphery/blob/main/contracts/libraries/PoolTicksCounter.sol)
can count an initialized endpoint with equal start/end tick. Both
archived final prices imply tick -1 by exact TickMath bounds; the actual
start state and initialized ticks are unknown. The next read-only
acquisition predeclares the three exact historical event hashes, fixed
USDC/USDbC pool identities, bitmap words -1 and 0, and matching complete
TickLens words. Reconstruct the bitmap from returned populated ticks;
reject duplicates, unexpected spacing, incompatible gross/net liquidity,
incomplete words, out-of-window or malformed reads. Don't expand the
window after inspecting results under the same declaration.

Acceptance: match all six independently archived chained intermediate/output
amounts, final sqrtPriceX96 values, source-specific initialized tick count
and exact pool metadata, not gas. If the data does not cover the simulated
path, withhold, never extrapolate. Historical three-block parity (identical
quotes) does not establish generalization. Separate predeclared held-out
size/direction and bounded live freshness experiments remain necessary.
If exact local computation succeeds, use the already defined versioned
route evidence and canonical generation invalidation; do not bypass the
shared gate. No external override or transaction is needed.

## Operational architecture criterion

Avoid merging raw read counts, route/size rows, unique market paths or
quote attempts into one performance measure. Measure provider acquisition
latency separately from local arithmetic latency, stale-result suppression,
coverage and per-route consistency. The target is an end-to-end observation
with complete source provenance and the latest observed head, or an explicit
withheld decision. Time savings alone do not establish profitability, atomic
settlement, cost or execution eligibility.

## Actual outcome — 2026-12-31 01:22–01:25 UTC

A predeclared acquisition of the three *existing* event hashes, not a
new profitable-route search, completed via the dedicated Base provider.
103 serial read-only requests, all successful, all three exact canonical
rechecks matched; six pool snapshots and twelve complete watched bitmap
words were independently reconstructed from actual request/response
receipts. Measured acquisition took 67.874 seconds at minimum 500 ms
post-completion pacing. No retries/fallback. The three snapshots had
identical observed price/liquidity state. Both pools began at tick -1;
both finished at interior tick -1. The initialized bit at -1 was set,
so Quoter counted 1 without crossing a boundary. Pancake has nonzero
LM pool: 0x47C62146ddF2F4DA688367631Ce690609871c473. Its runtime hooks
were not executed by the amount model.

The bounded exact-integer `quoteLocalV3` implementation matched **6/6**
actual historical leg output amounts, final sqrt prices and exact
endpoint initialized tick counts. Complete raw input consumption:
first 10,000,000 -> 9,998,951 units; chained second 9,998,951 -> 9,998,874,
each of the three target blocks. Amount arithmetic only. These are not
independent diverse quote scenarios; crossing vectors tested separately
are synthetic. No verified actual execution gas or current freshness.
The original event assessments stay withheld by newer observed heads.

For 90 fixed two-leg local-path measurements on already verified,
loaded historical snapshots, measured CPU arithmetic/comparison
min 135 μs, median 234 μs, p95 655 μs, max 2447 μs. This is **not**
end-to-end latency or a working live state cache. The costly, serial
state reads were excluded. The result justifies investigating state
acquisition/synchronization, rather than repeated optimization of
local swap arithmetic that is already fast on the narrow case.

Next gate: verify the ABI/runtime and exact-hash semantics of a
documented, already-deployed read-only interface multicall for the
same fixed state getter scope, compare its results exactly against
the three archived individual state snapshots, then separately predeclare
a small live event-triggered state acquisition trial if parity passes.
No state override, arbitrary target, public deployment or transaction.
A failure in any getter/bitmap word invalidates the entire snapshot.
If aggregation cannot finish within the observed current head window,
evaluate incremental verified logs/state and independent snapshot
reconciliation; never infer current pool state merely from missing logs.

Artifacts:
- Frozen state declaration SHA256 `29db6a0dc050f1e204fed220638353cc3fac6eb8a61c51bd56ea82f5c54c06fe`.
- Raw state result SHA256 `a7517f2e2277513bb5c51da663a6864dcd0072d6edf497e3805c9218e27fa886`
  (exact gzip archive SHA256 `81c6c2cda5d7e8f309ded73d00cbd0d77d026bee0b673b27cd875bd0f4e182c1`).
- Raw JSONL journal SHA256 `9fec388b350b0ce03a7ee089a96846f939b93520b91e152ece8063690458fd16`
  (gzip SHA256 `335878a7e3691a797cc23884f034f92000c2fe2fee031032b958c25772fff538`).
- Normalized state SHA256 `68b3f8e059a6bc4029d553a1511b146d6190b447fb89259075c5f124c0f238a4`.
- Frozen parity declaration SHA256 `b31a9909ec76c8c9c72c32141515759777335227a43d657dce27e981aaf1ebac`.
- Actual local timing and parity output SHA256 `ac2e8414d3ee1752ec40d4690f3bc08c816341b98b77f18823407efa69f0087f`.

All in `docs/evidence/base-2026-12-31-v3-local-*`. Fixed state
collector refuses repeat when the compressed archive is present; source
receipts can be replayed and the saved normalization verified offline.
`npm run --silent v3:parity` rechecks deterministic parity; adding
`-- --benchmark` runs a new local CPU-only timing, not a new RPC capture.

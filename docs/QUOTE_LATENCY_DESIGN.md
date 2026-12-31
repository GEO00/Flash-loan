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

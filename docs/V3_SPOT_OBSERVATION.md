# Scoped terminal spot observations (historical research only)

A spot observation is the pool's terminal observed `sqrtPriceX96` and tick, not a swap quote, amount estimate, liquidity/volume proof or executable price. The pure projection accepts one immediately consecutive canonical-header pair, independently attested exact anchor slot0 sources for the **two reviewed WETH/native-USDC 100-pip pools**, and an exact address-only `eth_getLogs` receipt. The caller must independently establish and replay archive provenance; a digest binds bytes, not completeness.

- Validate address, block hash/number, parent continuity, transaction/log ordering and identity, duplicate/removed/pending status and canonical event ABI bytes.
- On Swap, validate tick/sqrt consistency and signed movement direction, retain last terminal slot fields and originating event identity. No bitmap, amounts, liquidity, fee transfer or LM hooks are evaluated.
- Mint/Burn do not update the spot fields. No observed Swap (including empty or only Mint/Burn receipts) is still withheld, **not** unchanged-price proof. Unsupported/malformed pool event withholds that pool. Receipt scope/reorg/gap failures withhold both.
- Independently observed exact-head slot0 may reconcile a terminal event; mismatched or missing fields remain withheld. Nothing here proves provider completeness, current state or execution eligibility.

## Actual retained evidence

Independent exact-hash stream/log replay and state archive for anchor 77474370 and selected block 77474371. All three ordered Swap logs consumed; two pools' terminal slot0 values matched separate exact post getters.

| Pool | Anchor tick | Post tick | Terminal sqrtPriceX96 | Observed swaps |
|---|---:|---:|---|---:|
| PancakeSwap V3 100-pip | -202254 | -202252 | 3215611406573909263773139 | 1 |
| Uniswap V3 100-pip | -202255 | -202252 | 3215601453593852970835479 | 2 |

Block 77474372 has a retained exact empty scoped log response but **no independently acquired slot0 snapshot at that head** in this archive. Both prices remain withheld for that block; the prior spot is not silently carried forward. No claim for the other ten pools or later heads.

## Spot-only exact getter inventory

Derive the subschedule from the **actual** retained 77-read independent before/after state journal, not speculative RPC calls. Retain chain check once, header number/hash checks before/after each head, exact factory registration, pool runtime code hashes, token decimals, and per-pool factory/token0/token1/fee/spacing/slot0. This gives 21 reads per head (shared chain check once gives 41 total for two heads), omitting 36 full-state reads. No lens code, bitmap/TickLens, active liquidity, Pancake LM pointer or Aave premium is included. At 520ms post-completion pacing the 21-read per-head path costs at least 10.4s pacing alone; it is not suitable for refreshing every 200ms block.

A future event-driven screening architecture can maintain spot hints from canonical events and defer expensive amount state until an independently scoped refresh, while requiring exact final spot evidence and not inventing unchanged state. This is research evidence only; no new acquisition, current-state validation, trading, profitability or production throughput verified.

Run `node --test monitor/test/v3-spot-observation.test.mjs` for exact replay and synthetic faults.

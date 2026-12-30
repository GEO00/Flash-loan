# SushiSwap V3 — Base mainnet adapter source verification

Reviewed December 30, 2026. This is a read-only direct-pool quote adapter
for Base chain 8453, called only through the monitor's pinned eth_call
transport. It does not create an RPC connection, submit transactions, sign,
deploy contracts or choose arbitrary route targets.

Primary contract/config sources:

- [Official Sushi clAMM deployments](https://docs.sushi.com/contracts/clamm)
  references its EVM factory/quoter/init-hash configuration.
- [Official Sushi SDK V3 configuration](https://github.com/sushi-labs/sushi/blob/master/src/evm/config/features/sushiswap-v3.ts)
  explicit `EvmChainId.BASE` entries:
  - Factory: `0xc35dadb65012ec5796536bd9864ed8773abc74c4`.
  - Quoter: `0xb1e835dc2785b52265711e17fccb0fd018226a6e`.
  - Pool init code hash:
    `0xe34f199b19b2b4f47f68442619d555527d244f78a3297ea89325f843f87b8b54`.
  - Standard finite fee tiers 100, 500, 3000 and 10000; higher 20000/40000
    entries are identified by that source as Katana only.
- [Sushi V3 factory interface](https://github.com/sushiswap/v3-core/blob/master/contracts/interfaces/IUniswapV3Factory.sol):
  exact fee units are 1e-6, so 500 = 0.05% (not 0.1%, despite an SDK comment);
  `getPool` returns the zero address for a nonexistent pool.
- [Sushi V3 QuoterV2 interface](https://github.com/sushiswap/v3-periphery/blob/master/contracts/interfaces/IQuoterV2.sol):
  exact-input tuple types, and four static result fields.
- [Sushi V3 QuoterV2 implementation](https://github.com/sushiswap/v3-periphery/blob/master/contracts/lens/QuoterV2.sol)
  derives the pool internally from factory, token pair and fee, and simulates a
  swap via a revert-based callback. This adapter supplies limit zero but rejects
  results at either effective default limit to avoid assuming a partial fill
  represents the whole requested input. It never uses this function in a
  transaction.
- [Sushi immutable periphery state](https://github.com/sushiswap/v3-periphery/blob/master/contracts/base/PeripheryImmutableState.sol)
  supplies the public immutable factory reference used in discovery.
- [Sushi TickMath bounds](https://github.com/sushiswap/v3-core/blob/master/contracts/libraries/TickMath.sol)
  provide the effective default sqrt-price limits checked during decoding.

Discovery confirms the documented quoter factory in the selected block and
looks up exactly four tiers from that factory, at most five eth_call
requests. A nonzero address is accepted only if the canonical ABI encoding
and deterministic CREATE2 address both agree. Lookup failure, malformed
response, zero address or mismatch is marked unavailable. The adapter does
not claim that a pool has useful liquidity until a valid quote succeeds.
A caller receives no quote if the returned static ABI words, output, gas
field, or price bounds are invalid. Quote requests use precisely one
eth_call and no retry/fallback.

Local tests (`node --test monitor/test/venue-sushi.test.mjs`): 9/9 passed.
All fixture pool existence and quotes are synthetic; this source note and
fixture run do not establish present chain code, pool existence, liquidity,
profitability, or trade execution. Root integration independently performs
pinned-block public read-only verification.

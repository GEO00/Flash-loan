# Spot-only conditional gross bounds — historical V3 contract

## Scope

Experimental spot-only entry point for the existing conditional gross upper bound. The fixed scope is the reviewed twelve-pool WETH/cbBTC/native-USDC 100/500-pip graph, 152 distinct paths at two sizes (304 rows), Base chain 8453, block 77,474,371 and hash `0x5ba3eda65d650e85b9ed583aa0afa25197d7b9ce46252034ce55227ee3d05723`. See `V3_SPOT_BOUND_RESEARCH.md` for the mathematical proof, assumptions and negative/positive ceiling meanings.

Unlike the former amount-profile assessor, this contract does **not** require an active bitmap word, liquidity or a tick-lens response. Such fields are rejected, not faked. It does need an exact raw slot0 receipt and independently reviewed identity/precision/fee/spacing/runtime evidence. The prior actual acquisitions were full-state archives; this adapter projects a narrower record from them. It does not establish that the separate spot-only acquisition plan has run, or that any RPC was saved.

## Interface and trust boundary

- `prepareSpotOnlyV3(spot)` accepts only the reviewed fixed historical identity and explicit source fields. Required fields: chainId, poolId, venue, token0, token1, feePips (integer), tickSpacing, sqrtPriceX96 (raw decimal string), tick, block (number/hash/parentHash/timestampSeconds), precision [token0 decimals, token1 decimals], registeredPool, factory, metadataRuntimeHash, stateRuntimeHash, metadataReceiptSHA256, stateReceiptSHA256, slot0ReceiptSHA256, raw slot0Receipt {id, method, params, result}, factoryTickSpacing (explicit null if not separately observed), sourceType (`independent_historical_spot_projection`), callerAttested (true).
- The raw slot0 receipt requires eth_call, exact block hash, exact pool address, exact slot0 calldata, expected Uniswap or PancakeSwap ABI, canonical re-encoding, unlocked state, matching observed sqrt price and signed tick, and the inverse TickMath consistency check with downward boundary convention. `spotSlot0ReceiptSHA256` includes receipt journal ID plus method, params and result. Source archive digest is separate from this row digest.
- Runtime code hash agreement, observed fee/precision/spacing and metadata scope are checked. No tier-to-spacing assumption is used for additional pools. When independently observed factory spacing is present it must agree; null never means it was observed.
- Prepared return object captures immutable primitive identity, block, price/ratio and three digest values; `bound({poolId,block,metadataReceiptSHA256,stateReceiptSHA256,slot0ReceiptSHA256,tokenIn,amountInUnits})` explicitly binds each request to that source. It rejects rebinding and unknown input. No prepared state survives another graph search.
- `boundSpotOnlyV3Routes({spots})` retains all 304 planned rows, preserving V1/prepared V2 result shape, conditional upper bound math and explicit withholding. A missing/invalid spot is not zero.
- `loadPinnedSpotOnlyV3()` is the actual historical trust boundary. It invokes existing exact archived direct quote, dual100, fee500 and additional8 state readers/replays, matches each source and per-pool runtime metadata, then locates one exact raw slot0 receipt for each of 12 pool IDs. It projects only the spot record into the bound contract. The pure contract cannot prove network origin from caller-attested digest strings; do not treat an arbitrary caller-created record as independently observed evidence.

Raw-unit integer math is unchanged from the frozen prepared V2: post-fee cap `floor(I*(1e6-f)/1e6)`, output cap multiplied by the initial marginal ratio or inverse ratio (floored). Assumed standard V3 math, fixed start state/distinct pools, no cross-pool side effects, no current-price proof. No execution/candidate/fee/gas/loan-state inference. Positive ceiling is inconclusive; the gross upper bound is distinct from external assumed-cost scenarios.

## Verified example

The independently replayed 12 full-state observations produced 12 exact raw spot receipts. The new contract consumed **zero bitmap fields, zero liquidity fields** and made zero new RPC requests. All 304 route bound rows are deep-equal to the frozen V1 output artifact and the prepared V2 graph of ceilings: 266 conditional nonpositive gross ceilings, 38 inconclusive positive ceilings, 0 withheld. The independent replay retains source/archive digest and each slot0 journal ID/digest. No actual new read savings, quote execution, temporal performance, or profit was demonstrated.

Synthetic negative tests reject wrong chain/block/pool/factory/registration, precision, fee, contradictory runtime, missing/zero digest, fake bitmap/liquidity, bad slot0 price/tick, tampered journal ID or target, false unlocked state, caller attestation failure and prepared mutation/rebinding. Three tests passed including the sealed actual replay.

## Reproduce

    node --test monitor/test/v3-spot-only-bound-v3.test.mjs
    node monitor/v3-spot-only-bound-replay-v3.mjs > /tmp/spot-only-v3.json

| Artifact | SHA-256 |
|---|---|
| monitor/v3-spot-only-bound-v3.mjs | 0a3620cffa6cfb2e3b4182a32c6290d69ddeea125eae865425464f4e60cad8fa |
| monitor/v3-spot-only-bound-replay-v3.mjs | 0fbb0f5124509be3ffd7d943fc9c79085b86fe728768314c936de8b9194c1c3e |
| monitor/test/v3-spot-only-bound-v3.test.mjs | 30fc8894762073e29ccc9dd0e9d6f2974c32bc12aff38c5283a015ddd2e9ea3c |
| docs/evidence/base-2026-12-31-v3-spot-only-bound-v3.json.gz | a2d153d8c4e0c78fd7ea4d89f51f903f98138a8343ebfc957d3037857be0d31e |
| decompressed JSON (874,011 bytes) | 16fdb1ddb1c933a86b6a77e1c1ef881b416ab1f7282aab6d4809732ff9745135 |

## Unresolved temporal/aggregate interface

This version intentionally pins the one independently verified historical head. A future temporal scope should be a separate versioned, frozen profile/declaration with exactly identified additional heads, chain, registry and independently replayed spot receipts; not a public caller-supplied block or arbitrary pool list. A new adapter must establish exact runtime/registration/fee/precision/spacing and raw slot0 provenance at each selected head. Aggregate slot0 subcall outputs must retain their aggregate origin and exact child target/calldata/result/order/receipt binding, and be independently reconciled against direct exact-hash reads; they must not be represented as direct eth_call receipts merely to satisfy this ABI contract. A separate profile adapter can reuse the verified integer equations and pure prepared binding while retaining the original fixed-head V3 source unchanged. No temporal price/current eligibility is inferred from a prior spot record, head-only notification or event-stream silence.

No network, canonical repository edits, wallet, signing, transaction, or trade occurred during this experiment.

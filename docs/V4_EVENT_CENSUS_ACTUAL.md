# Actual historical V4 event census — one returned swap in the fixed window
31 December 2026, 08:58 UTC. After the prior [finite-size study](V4_FINITE_SIZE_SIMULATION_ACTUAL.md) rejected the tested marginal discrepancy, the [predeclared 109-read base-only census](V4_EVENT_CENSUS_SCOPE.md) examined activity at four fixed V4 keys. No quote, receipt or selected-anchor follow-up, transaction or wallet call was made in this acquisition.

## Coverage and provenance
- Base chain 8453, blocks 77556034–77557033 inclusive (1,000 blocks), prior exact historical anchor 77557043 hash `0x8801b211284942d2ee062b248a0f1716bf39afa4d5279b0d5f75a69829e13fc1`. Reuses the earlier stable time cohort; different venue/pairs, not a fresh independent holdout. Four pool IDs, 4,000 pool/block cells from 100 disjoint ten-block range responses.
- 109/109 exact origins, including chain, six reconstructed first/last/anchor pre/post headers, two exact Manager runtime checks at endpoints and 100 fixed Manager + topic0 OR + topic1 OR log ranges. All endpoints reconciled against prior pinned headers and runtime fingerprints. Same-provider header/code observations are not independent consensus, source compiler equivalence, completeness or transaction-state proof.
- Acquired 08:57:02.656–08:58:16.064 UTC (73.408 s), min observed pace 535 ms, final response 08:58:16.061. No retry, no widening or fallback. 99 empty returned ranges; one range returned one scoped Swap. All 100 range responses retained/validated and final endpoints matched.

| Fixed pool | Initialize | Swap | ModifyLiquidity | Donate | ProtocolFeeUpdated | Classified opposite-sign | Unclassified |
|---|---:|---:|---:|---:|---:|---:|---:|
| WETH/USDC 100/1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| WETH/USDC 500/10 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| USDC/cbBTC 100/1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| USDC/cbBTC 500/10 | 0 | 1 | 0 | 0 | 0 | 1 | 0 |

Zero means no returned event of that scoped type in the acquired ranges, not proof of absent liquidity, no other market activity or provider completeness. No returned Initialize during this interval does not establish non-registration.

## Single selected candidate, not verified receipt or economic outcome

USDC/cbBTC 500/10, deterministic rank selected from the **one** classified Swap. Block 77556461, returned hash `0x79772703f3adabdbccfa6251c195d5822f80eb3b689c71edc445029b7934a365`, transaction index 20, hash `0xcc4a27bd259528f2903c26b786986b71779ce58a298341ae2c12c9d3bca2e190`, log index 109. Returned caller accounting deltas amount0 +38,364,024 raw native USDC and amount1 −75,357 raw cbBTC (V4 opposite signs: positive output, negative input). Raw native USDC movement +38.364024 USDC; this is not a dollar profit, actual token settlement, verified fill, price impact or input amount requested. Event state fields sqrtPriceX96 3510311390828223577446800288, tick −62336, liquidity 78517965831, fee 625 pips, matching later archived terminal key state fields except fee is emitted context, not a direct terminal effective-fee observation. No parent state or independent selected block/receipt reconfirmation was attempted. Do not infer exact change, trade or settlement from event content alone.

This fixed V4 cohort is quiet in returned events; one small caller movement does not justify forcing an economic candidate. The previous 16 simulated rows remain distinct and gross-negative. Favor active/deeper markets for later bounded source-qualified observations instead of repeatedly pricing quiet fixed pools. [New primary-source review](DEPTH_SOURCE_REVIEW.md) identifies a new official AERO token address distinct from legacy, a historical Aero indexer endpoint (current access/coverage unverified), and Hydrex separate AMM source/staging stats (availability/runtime not established). Those are potential discovery leads, not market evidence. A separate bounded exact-block event check can be performed later if useful; no optional follow-up is part of this result.

## Offline replay

`node --test monitor/test/v4-event-{decoder,census,census-runner,census-actual}.test.mjs`. Independent mock-only tests enforce the immutable scope, five canonical event ABIs, signed-delta ranking, endpoint consistency, credentials, timing, duplicates and missing final-header withholding. Actual data replay separate from fixtures.

| Artifact | SHA-256 |
|---|---|
| Fixed base-only manifest | `966ee6c13a785ea827d0bbbed1fddbdf18a105ef8981f32503518caa25f1e2c8` |
| Result gzip / raw | `ac9937aace4a465d1d03eb61a616bb542aea6b935565328145f1bc191575e073` / `e8b854f6a3204d2a7ebbee1f3f21df7cf2e6ba543cd832d205c10d436aaeca83` |
| Journal gzip / raw | `87f7f7f2c1524121ab19d75949a9f6ec0281bd9d69df4245d1a7cf2181cafec8` / `6151ad2108e467254d0c536396015286bd46bef64e87c81a3073dd46e0f521ba` |

Exact prefix `docs/evidence/base-2026-12-31-v4-event-census-`; raw result 247,305 B and journal 205,393 B. No credential retained. No wallet, broadcast, attached signer, executable candidate, local fork, current trade, or profit verified.

### Published method-cost proxy
The [Alchemy published method table](https://www.alchemy.com/docs/reference/compute-unit-costs)
checked on 31 December 2026 lists 0 CU for chain ID, 20 CU for each
block/header or code method used, and 60 CU for a log-range method. This
fixed 109-read census therefore models `0 + 8×20 + 100×60 = 6,160 CU`.
This is not a measured bill, account usage or confirmed remaining quota;
no provider account billing records were accessed.

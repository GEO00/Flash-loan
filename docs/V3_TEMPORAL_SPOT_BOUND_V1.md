# Temporal historical spot-only gross ceilings — experiment

This separate temporal adapter consumes exactly the frozen aggregate observation on three predeclared historical Base heads. It does not widen the fixed-head spot-only V3 contract; no caller-supplied arbitrary block, path, pool or archive is admitted by `screenPinnedTemporalSpotArchive()`. The earlier arithmetic proof and limitations in `V3_SPOT_BOUND_RESEARCH.md` apply unchanged. The new code uses the same fee floor and raw-unit initial marginal price ratio for each fixed distinct-pool cycle. It produces a conditional gross upper bound, never an actual quote, current state, fee/cost conclusion, or executable opportunity.

## Receipt identity and provenance

The exact aggregate collector retained 64 origin reads, 264 validated subcalls and 36 pool/head observations, with pre/post canonical header checks and 45 runtime hash matches. It independently matched **88/88 raw getters only at the middle head**. The other two heads are exact-hash aggregate observations, not independently direct-matched spot observations. No new RPC took place in this downstream adapter.

The adapter loads the frozen acquisition declaration and the collector source by SHA-256, reads only the exact pinned aggregate archive via the collector's independent replay function, and requires actual historical source type, three complete heads and all planned entries. Each slot0 child recheck binds exact head, parent aggregate receipt ID, parent target, exact aggregate calldata/chunk order, child target/index/calldata, parent response digest and ABI, child result ABI and raw price/tick/unlocked status. The adapter also rechecks scoped runtime receipt hashes and reconstructs metadata and state digest bindings. An aggregate child never masquerades as an independent direct eth_call. The separately observed middle-head raw direct correspondence is labeled only where it exists.

The helper `validateTemporalSlotChild` is a structural validator, not proof of caller origin. Only `screenPinnedTemporalSpotArchive()` admits the fixed actual archive to temporal screening. It does not access an external endpoint. The collector and frozen direct comparison establish the evidence used here; receipt digests by themselves do not prove origin or completeness.

## Exact observed-scope results

| Block | Historical spot observation provenance | Planned/retained | Conditional nonpositive gross ceiling | Positive ceiling, inconclusive |
|---|---|---:|---:|---:|
| 77,457,375 | Aggregate only, no independent direct match | 304/304 | 271 | 33 |
| 77,474,371 | Aggregate with all 88 independent raw getter matches | 304/304 | 266 | 38 |
| 77,486,951 | Aggregate only, no independent direct match | 304/304 | 284 | 20 |
| Total | Three fixed historical heads | 912/912 | 821 | 91 |

No rows were withheld at the conditional bound stage. All 304 middle-head row objects exactly match the independently frozen fixed-head spot-only result. The 53 outer-head positive ceilings are inconclusive only; they are not positive quotes, and no claim is made about attainable amounts at those heads. Differences between head-specific ceiling counts demonstrate historical spot changes, not forecast accuracy or profitable opportunities. No real borrowing/funding, execution cost, gas reserve, current timing or current quote is inferred. The aggregate collector's recorded historical premium getter alone does not establish available loan liquidity. Do not combine an assumed reserve with this gross ceiling as if it were a measured physical cost floor.

## Reproducibility

    node --test monitor/test/v3-temporal-spot-bound-v1.test.mjs

The tests include synthetic child-receipt cases across all three heads and both V3 ABI variants; altered target, index, header, parent calldata, digest, decoded price, raw result and parent journal ID are rejected. The actual sealed replay verifies all 912 row objects, the middle-only independent-match label, exact middle parity and the recorded output digests. Three tests passed.

| Artifact | SHA-256 |
|---|---|
| Temporal collector declaration | 7e361cc513c44e07875a2d3c8c2e9d5f721483a3a55a012676d84e404a220434 |
| Temporal collector source | efbd734287eac9208c468191265cda55a3fd47e50a2039d6e4fca0ef16d2c0a3 |
| Actual aggregate source gzip | 5c5ff87b01f28ece32cb8f65f0c5e32ff9afb70279e9af8245a418f6e7085e79 |
| Actual aggregate source raw | a7c28207d5ed4da3ae7efbeb8089467b4d312e5abc10a1d850aed8c96ee3266e |
| monitor/v3-temporal-spot-bound-v1.mjs | 02d5638b90bbcb04adcb888f0650eee792bec9f14196bc757550bc0c04041fc8 |
| monitor/test/v3-temporal-spot-bound-v1.test.mjs | 6b95c86085f4886d7d30d52ec4e1afbdf404a4866e540aac097829eaa0efdb7b |
| docs/evidence/base-2026-12-31-v3-temporal-spot-bound-v1.json.gz | 668f58a82a494b5d9f5dffa9591e224c2fa9c7b38a23f0d2b04ba858c8aaab6e |
| decompressed result (2,668,887 bytes) | eed24e2c2c789a32b7a6eff5c475c0ef592041a15c8d1a6dec714127d6ecdd61 |

No additional provider reads, artificial direct receipts, liquidity/bitmap inference, current-state assertion, wallet, signing, deployment or transaction occurred in this downstream bound experiment. No actual RPC savings are claimed. Archived fixed-head sources remain unchanged.

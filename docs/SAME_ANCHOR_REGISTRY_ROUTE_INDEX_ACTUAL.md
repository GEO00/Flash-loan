# Actual same-anchor identity graph expansion and event-scope index

The old frozen 24-key receipt benchmark is unchanged. This separate topology integration consumes only independently replayed, previously predeclared identity archives at Base block 77,557,033 (hash 0x473dda42980c98a908c96e799ff3a182ba4d08f74bb0fc786b75aa695418b55e), not identities selected from published successful examples or the seven broad candidate receipts. Archived observations were acquired 2026-12-31 UTC: Aero identity 09:48:03–09:48:58 (68 calls), Hydrex default registry 09:48:58–09:49:08 (13), Hydrex pool runtime/identity 10:00:04–10:00:28 (30). All archive digests, raw journals, replayers and source-specific ABI witnesses are bound. No new provider requests.

Aero's eight observations include exact clone runtime, factory lookup/isPool, factory, token bindings and spacing/type consistency. Hydrex's three nonzero default mappings independently match the observed runtime fingerprints, immutable factory and token bindings. This is source-anchored historical identity evidence for a topology registry only: it does not independently prove source bytecode equivalence, complete registry membership, current identities, ERC20 behavior, spendable liquidity, effective fees, hooks or plugins.

| Same-anchor scope | Pool identities | 2-leg unique ordered cycles | 3-leg | 4-leg | All retained |
|---|---:|---:|---:|---:|---:|
| Aero only | 8 | 12 | 0 | 0 | 12 |
| Aero + Hydrex | 11 | 12 | 26 | 24 | 62 |

All 8 Aero keys overlap the earlier exact old 24-key registry; the 3 Hydrex keys do not. This is **not** a claim that old 24 and new 11 are compatible at one state anchor. The graph compares only the 8 and 11 same-anchor identity sets; no reused stale snapshots or mixed state. USDC is the principal address, tokens are address-distinct (new/legacy AERO not conflated). No reused pool or repeated intermediate token. Exact deterministic bounded enumeration (maximum 128 paths, 4,096 steps, zero quote calls), all 62 paths retained in 350 traversal steps; every direction remains **unknown** for quotes. A placeholder one-unit graph dimension is suppressed from displayed paths, never a quote size.

The inverse index is keyed by **exact emitter and source-defined topic**, not signature-only event admission. It narrows a known historical Hydrex WETH/USDC key to 26 affected paths rather than all 62; the other Hydrex keys similarly affect 26. Legacy-AERO isolated one-pool branch remains present but touches zero closed routes. Unknown emitter, wrong topic, malformed identity and a different block hash fail closed. No provided event content is validated as actual swap evidence by this index. All outputs are historical dependency scope only.

With a once-built immutable lookup closure, a local test querying the eleven archived identity keys 10,000 times completed in 26.69ms (approximately 2.67 µs per lookup, one measurement); setup including authenticated archive replay was 425.94ms. This is in-memory dependency-index timing, not live state, network, event latency or execution speed.

The future proposal groups exact three Hydrex, three basic Aero and five CL Aero addresses by their own single source topic. No actual future block or network authorization exists. Before a prospective study freeze, obtain a separate predeclared canonical anchor and revalidate each factory/pool/runtime/token binding, qualified token semantics, effective fee/hook/plugin settings and state; assess executable input-consumption evidence separately. Do not silently treat activity or identity as market depth, or a topology path as a profitable opportunity. No new archive evaluation, market scan or trade is authorized by this module.

```sh
node monitor/same-anchor-registry-route-index.mjs
node --test monitor/test/same-anchor-registry-route-index-actual.test.mjs
```
Three actual archive-backed tests passed (2.29 seconds), no skips; scope lookup behavior includes wrong-family and stale-anchor refusals. The tests use archive-derived identity records; no synthetic economic outcome counted.

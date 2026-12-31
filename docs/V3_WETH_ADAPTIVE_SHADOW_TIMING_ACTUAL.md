# Actual prospective WETH/USDC state-only timing study

A single separately reviewed fixed 120-second-envelope read-only dedicated Base experiment ran on December 31, 2026. It dynamically watched only the two standard Uniswap V3 WETH/native-USDC fee100/500 pools. The goal was to observe whether state could be collected before the next observed head, not to find or execute a trade. The existing historical corrected interval proof did not become live-state proof. The transport binds exact reviewed source, ESM dependencies, immutable subscription and request intents, strict 5-second slot deadline and 29-origin cap, no reconnect/fallback, and replayable raw journal. No wallet, signing, external submission or funds.

Start 23:20:06.577 UTC, final unsubscribe acknowledgement at elapsed 116,912ms (23:22:03.489 UTC); clean acquisition deadline. Two subscriptions acknowledged, both unsubscribed. **573 heads and 59 logs** retained, with an observed median head cadence of 199.5ms (min12 / max469). Of 53 directional observations, the first three idle triggers selected, one busy observation skipped, 49 slot-limit observations skipped; nothing silently replaced. Origin count 23/29: five WSS controls (chain, two subscribe, two unsubscribe), 15 exact-hash code reads, three phase-A aggregate calls. All 18 HTTPS responses received and validated within individual slot budgets; zero phase B or final rechecks sent because every slot was stale before its second phase. No current verified state or amount rows.

| Slot / block | Head→log (ms) | Selection→next observed head (ms) | Selection→first-wave completion (ms) | Max HTTP RTT (ms) | Phase A RTT (ms) | Head advance at completion |
|---|---:|---:|---:|---:|---:|---:|
| 1 / 77844178 | 4 | 136 | 4620 | 4580 | 4483 | +23 |
| 2 / 77844206 | 6 | 200 | 246 | 224 | 173 | +1 |
| 3 / 77844227 | 8 | 172 | 1262 | 1236 | 1202 | +6 |

The median of the 18 HTTP response durations was 1,156.5ms. Even in slot 2, phase A completed 208ms after trigger, eight milliseconds after the next observed head. Every slot correctly withheld state as `stale_before_phase_b`. No price estimate, candidate, profit or execution resulted. Stream observation is not proof of provider completeness or canonical finality. Timing includes actual response transport and synchronous retained journaling; it is one small trial, not a universal latency distribution.

**Decision:** Reducing dense tick enumeration demonstrably reduced historical response workload, but this prospective experiment proves that remote state acquisition and runtime reads still routinely miss the new head. Next test source-specific incremental event projection anchored at a verified state, measuring provisional calculations and invalidating on reorg/gap/unmodeled changes. Reconcile to independently acquired state afterwards without using later data in earlier decisions. Provisional local computation is not verified current state, and no admission without demonstrated integrity. Defer live transactions and any inclusion probability estimate.

## Frozen replay evidence

- Source manifest `17667ea33f81f36c33a97fffcb7f8a153fd2e8d7e608e79554ddbf6d928e4474`.
- Result gzip `1765df53e6b406c033c994842b86f10dc5c1c70743275c1a4a85ce560efd23ab`, raw `8b688d5853b1d94d387445469a17699dc6a30ebf837f8d0a34fcbf66dd08c612`.
- Journal gzip `5175be7d8fc35ac8d19835c877dca2594407fa8a7730b7da65d6ce3e57193a6e`, raw `37d9090369a5069af3103828928a9a73917f61bc142dd1b20a67b93c8b466512`.
- Independently replayed actual archive, source exact, raw journal 1,810 rows, strict intent/dispatch, scope, deadlines and termination. Fixture tests are separate from actual proof.

`node --test monitor/test/v3-weth-adaptive-shadow-transport.test.mjs monitor/test/v3-weth-actual-adaptive-shadow-timing.test.mjs` — nine no-network transport checks plus one actual archived stream replay. Actual archive reader refuses synthetic transport fixtures. No further provider read, retry or trade.

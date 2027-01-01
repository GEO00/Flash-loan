# Actual state and quote-adapter qualification of the 62-path index

This separate offline report preserves the existing 62-path identity graph and all prior historical quote/archive scopes. It replays three actual source-bound observations (119 Aero Basic fee-context, 25 Aero active CL state, 30 Hydrex state reads) at the same exact Base anchor 77,557,033. The earlier identity archives are independently replayed by the original graph. No network, new quote, trade or synthetic result. No pool selected from published profitable examples or seven broad historical candidates.

| Pool state evidence | Pool count |
|---|---:|
| Basic volatile, conditional exact archived amount/direction context parity | 2 |
| Basic stable, reserve views only | 1 |
| Aero CL, raw state/configuration only | 2 |
| Hydrex, raw state and plugin pointer only | 3 |
| Identity only, no same-anchor state | 3 |

| Route lengths | Total topology paths | Every leg has some raw state | Exact full-input quote eligible |
|---|---:|---:|---:|
| 2 | 12 | 2 | 0 |
| 3 | 26 | 14 | 0 |
| 4 | 24 | 12 | 0 |
| Total | 62 | 28 | 0 |

The remaining 34 paths lack at least one same-anchor state observation. **All 62 are withheld**, including the 28 with raw state. Raw reserve, price, liquidity, last fee or plugin/hook pointers do not authorize a finite-size exact quote. The two Basic volatile graph pools have eight independently replayed fixed input/direction contexts total (six separate reads per context, two per direction). None of the 62 paths has every leg represented by even one such archived directional context. Those observations do not generalize to arbitrary amounts/callers, and full input consumption remains explicitly unverified.

The previous separate Basic triangular view study completed four nominal rows and 12 six-read context checks. Each row uses the separately observed control pool 0x800eb395b577b234c5065c8e0ccb0f3a1401b2c2, which is not in the 62-path graph. Do not count those rows as new graph quotes, expand the frozen graph opportunistically, or treat view parity as settlement. No all-in profit claim.

Exact blockers:
- Aero Basic volatile: new finite amount, direction, sender/origin fee context and complete input/token behavior; consistency at two historical sizes cannot authenticate arbitrary inputs.
- Aero Basic stable: exact source-qualified stable curve adapter and effective directional fee/consumption.
- Aero CL: hook dispatch, MEV/discount context, effective fees, tick bitmap/liquidityNet and oracle scope, full-consumption evidence. Three of five CL pools lack even raw same-anchor state.
- Hydrex: plugin runtime/source/configuration and dispatch, dynamic fee; last fee is not the applicable fee, and stored reserves are not literal spendable holdings. Exact tick-table/liquidityNet scope and consumption remain absent.

## Blocked future acquisition dependency plan

The new evaluator projects every exact source-known event key to dependent paths and the unique union of pool identities. Choose at most the **first** canonical, in-scope eligible event in a separately frozen chronological window, regardless of economics. If no valid event, acquire no state. Do not refresh an unrelated pool. The largest prospective dependency union is 10 pools. The known state field list is bounded at 43 reads: Basic four fields (metadata, reserves, two token balances), CL four (slot0, liquidity, two token balances), Hydrex five (globalState, liquidity, tickSpacing, plugin, stored reserves). The isolated legacy-AERO branch has zero routes and zero planned state fields. This count excludes identity revalidation, configuration/source closure, headers and unresolved bitmap/tick/oracle/fee context; it is **not** a total execution budget.

No future anchor, time window or transport is authorized. Before sending any origin: freeze exact chronological event/anchor, independently revalidate all relevant factory code and pool membership, exact runtime and both token bindings; qualify direction-specific token and fee/hook/plugin behavior and immutable tick/bitmap/oracle bounds; preserve explicit missing state; establish a total bounded request/absolute deadline manifest and independent review. Use exact canonical trigger hash with pre/post header checks and latest processed head freshness gating; discard superseded/disconnected results. No arbitrary pointer-following, retry, fallback or cross-anchor state reuse. Existing graph and benchmark remain frozen.

Reproduce offline:
```sh
node monitor/same-anchor-route-state-eligibility.mjs
node --test monitor/test/same-anchor-route-state-eligibility-actual.test.mjs
```
Three actual archive-backed tests pass (3.89 seconds), no skips. All actual archive manifests and compressed/raw digests are explicitly pinned. No new acquisition or quote adapter widened.

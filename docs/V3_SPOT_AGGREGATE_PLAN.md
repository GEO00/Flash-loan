# Exact-hash aggregate spot getter planning (historical research)

The immutable direct and aggregate state archives contain exact getter byte evidence for earlier stablecoin pools. A spot-only screen needs token decimals, factory registration and per-pool factory/token0/token1/fee/tickSpacing/slot0 getters. It does **not** need liquidity, bitmap/TickLens data, Pancake LM pointer or loan reference. This module plans and validates only those fixed scoped calls. It is not an executable quote, price freshness, source-equivalence, caller-independent provenance or live permission contract.

## Plans

| Profile | Spot subcalls/head | Chunks/head | Origin/head including one chain | Total fixed cohort origin |
|---|---:|---:|---:|---:|
| Old stable two-pool / 3 historical heads | 16 | 1 | 7 | 19 |
| WETH100 two-pool / 2 historical heads | 16 | 1 | 7 | 13 |
| Common-tier 12 pools / exact 77474371 | 87 | 4 | 20 | 20 |

Origin schedule retains a chain check, number/header checks before and after, exact pool runtime code reads and multicall runtime code hash at each head; exact aggregate params use the same pinned canonical hash. Plan order is immutable. 500k per subcall and 15M outer gas inherited from frozen reference. Chunks are capped at 24 subcalls (12M nominal cap total per chunk); the 87-call cohort uses 24/24/24/15. A single 87-call aggregate is not established safe merely because a 28-call example worked. Separate 12-pool temporal plan can add two factory runtime reads/head and an Aave reference, keeping 16/24/24/24 chunks (64 origins across three heads).

Read-only ABI decoder checks exact profile, head, chunk count/order, canonical response roundtrip, returned block number, bounded positive per-subcall gas and successful return, registry identity/precision/spacing, tick/sqrt consistency. It returns callerAttested:false / unverified aggregate spot fields. A real acquisition must also independently validate code and exact header sources; reconcile each chosen raw getter against separately retained direct raw observations or another independently established disjoint acquisition. No return value from this module is itself independent provenance or permission to price. Do not use a copied direct code hash as a second independent code observation.

## Actual archived proof (no new acquisition)

Existing old stable direct archive SHA a7517f2e2277513bb5c51da663a6864dcd0072d6edf497e3805c9218e27fa886, complete historical aggregate SHA 6362084717c789b57b009dc5d0b427ef1bf3370eb9d14c41dc06978ea523cca2, journal SHA 60c80848f15da190827c359dfc3118a0d176f69aba2e78c761c26731e2f18518. Replayed all 13 historical origin reads and all 84 full 28-call returns against exact direct raw bytes before selecting 16 spot getter subcalls at each of three heads. **48/48 selected getter bytes match**; both stable pools' exact tick/sqrt fields reconcile at all three heads (77438098, 77438101, 77438104). The historical aggregate run verified the multicall runtime, not a second set of independent pool runtime reads; retained direct runtime observations are explicitly labeled as such.

The old actual full aggregate RPC durations were 227.1/165.3/228.0 ms at those fixed heads, not the latency of the proposed smaller spot calls. The 16-subcall aggregate was **never sent**. With new scope codes/header checks and frozen pacing, even the seven-origin one-head plan costs at least 3.12 seconds of pacing alone. It does not justify a 200ms live refresh or new provider spending. Separate event-driven state projection, bounded scopes and fail-closed abstention remain necessary.

Run node --test monitor/test/v3-spot-aggregate.test.mjs for actual replay and synthetic subset-envelope validation. No network, no acquisition, no trading.

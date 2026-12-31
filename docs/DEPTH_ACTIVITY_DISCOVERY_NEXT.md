# Depth and activity discovery — separate source-only proposal

31 December 2026 UTC; no market reads or quotes in this proposal. The confirmed historical V4 finite-size negative result emphasizes that a raw marginal spread, a pool's virtual scale, reported dollar TVL, and spendable execution depth are not interchangeable. Do not reuse the losing sizes merely to generate activity. The next fixed event census is a time-aligned observation lane; following it, a different venue/pair should be selected with explicit, measured activity and depth criteria before any bounded quote cohort.

## Candidate discovery source
The protocol's [official indexer consumer documentation](https://github.com/velodrome-finance/indexer/blob/main/docs/querying.md) describes shared Pool and Token aggregates filtered by deployment and chain (8453 for Base), and hourly historical snapshots in ClickHouse. The merged Aero deployment differs from legacy Aerodrome. The API supports pool-level reported liquidity, volume, and fees; numbers use documented fixed-point units. Its example hosted URL is a placeholder, so an authorized free read-only endpoint is not established. Any indexer use must be separately bounded, provenance-labeled, and verified against real chain identity/state at a pinned block; aggregate totals are discovery hints, not price, spendable depth or trade signal.

The older [official Aerodrome contracts deployment](https://github.com/aerodrome-finance/contracts) identifies legacy AERO, but the [official MetaDEX protocol migration audit guide](https://github.com/dromos-labs/metadex-public/blob/main/audits/sherlock-contest-auditor-guide.md) distinguishes new AERO and legacy token migration. No new AERO contract address has been established from a reviewed exact source in this pass; do not treat identical symbols as the same ERC20. No token, new pool or quote adapter is admitted on the basis of these documents. This matters when broadening beyond WETH, cbBTC and stable-control routes.

## Future bounded study design
1. Specify asset address and deployment/source-qualified pool identity (never token symbol matching), a fixed recent time cohort and denominator before reading any economic result. Assess distinct token pair coverage and retain every unavailable row.
2. Rank **activity** on an explicitly dated cohort (returned classified swap counts and absolute native USDC caller deltas, not cumulative volume alone); rank **depth** using source-specific bounded input/output model observations across small fixed size brackets, not raw CL liquidity or TVL alone. Avoid treating a dormant pool's spot ratio as actionable.
3. Require source/context identity, ERC20 behavior and explicit fee assumptions, reject routes with inadequate evidence. Use conditional upper bounds solely to reduce work; actual same-hash finite-size observations are necessary to report a nominal output.
4. If actual after-cost observation becomes positive, additional independent settlement/loan/cost review and isolated local atomic simulation are still required. No live trade or actual profit is inferred; no external expense or indexer account creation.

No evidence of greater current liquidity or profitability is asserted here. This document preserves a concrete alternative to static spot sweeps if the next V4 event observation is quiet; it is not an executed research run.

Follow-up [primary-source review](DEPTH_SOURCE_REVIEW.md) identifies a new
AERO address from the official Dromos Base deployment file, a historically
published (not currently verified) Aero indexer endpoint and a Hydrex
staging statistics endpoint. These are source-discovery leads only, with
the runtime/access/aggregation caveats there. No actual market query or
admission was made.

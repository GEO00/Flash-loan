# Address-qualified Aero token registry census — prospective scope

Frozen research intent for December 31, 2026 UTC. The preceding V4 historical
event census returned only one scoped swap in 1,000 blocks; it does not
establish inactivity outside those four keys. To broaden coverage without
choosing after seeing a favorable price, this study qualifies **new
Aero-token identities and registry lookups**, not prices, activity, liquidity,
depth, or trade opportunities.

## Fixed assets and modern venues

Use native Base USDC (`0x833589fcd6edb6e08f4c7c32d4f71b54bda02913`) and
WETH (`0x4200000000000000000000000000000000000006`), each paired separately
with source-identified new Aero
(`0x3f5bF3EdAc59d650D8fDf9657a71F2f904A3a4Ee`) and legacy Aero
(`0x940181a94A35A4569E4529A3CDfB74e38FD98631`). See
[primary-source review](DEPTH_SOURCE_REVIEW.md), the [official root deployment
JSON](https://github.com/dromos-labs/metadex-public/blob/main/deployment-addresses/root-base.json),
and [prior modern factory observation](AERO_NEW_REGISTRY_DISCOVERY_RESEARCH.md).
These are four separate address-qualified pairs, not interchangeable symbols.
Legacy-token controls query the **same modern factories**, not the old
Aerodrome deployment. The 1:1 migration mechanism does not imply equivalent
token behavior, market liquidity, or a transferable price.

The three exact modern factory addresses are fixed from the archived
deployment reference: Basic stable `0x78589e876edcebdce72ee3436ab3c9ad3a7cef2d`,
Basic volatile `0x8e6a9fcd1d638cc760ffba397605fe3355de76d2`, and CL
`0x9cb220581b91b0c83223012fe69688b92ad07a76`. Basic uses
`getPool(address,address)`, CL uses `getPool(address,address,int24)`.
Predeclare the seven previously returned enabled CL spacings
1, 10, 50, 100, 150, 200, 250, subject to an exact same-header recheck.
A change is a failed scope check, not permission to adapt the sample.

Each of four token pairs has nine lookup slots (two Basic and seven CL).
Expected 36 lookups, 51 overall origins including one chain ID, two header
reads, three factory runtime reads, four token code reads, four decimals
reads and one spacing read. Require historical canonical hash, exact
header reconstruction, compare factory runtime to frozen prior evidence,
and validate address and ABI word shapes. Code presence and decimals alone
do not establish token behavior, token implementation equivalence, or
current runtime. CL runtime matching alone is not source-bytecode
equivalence. Zero factory response is a scoped observation, not proof of
unavailable markets outside this registry.

## Safety and interpretation

One dedicated, already authorized free Base RPC route, read-only,
09:25:00–09:33:00 UTC, at least 535 ms between previous completion and next
request start; no retries, alternate provider, wallet, arbitrary target,
transaction, paid resources or signing. Stop immediately on any failure;
retain full journal and explicitly withhold reconciled outcomes if the
terminal header is unavailable or mismatched. Manifest pins the exact
historical header and requests prior to acquisition. Distinct nonzero
addresses are factory-reported identities, not independently qualified
pools, verified liquidity, event counts, executable trades, or candidate
eligibility. No source code or licensed implementation is admitted solely
from public interface observation.

Future activity and finite-size work requires a new prospective scope
chosen from verified source/runtime/fee-context and identity evidence,
without ranking by a price result. For more active/deeper markets,
reported aggregate volume or TVL may aid discovery only after current
source/access/schema qualification; compare exact returned events and
bounded depth separately. No positive return or real-world execution
claimed.

The maximum modeled query cost is 1,246 CU, using the documented
[method-cost reference](PAPER_MONITOR_BUDGET_RESEARCH.md): one chain ID (0),
two headers and seven code reads (9 × 20), and 41 call reads (41 × 26).
This is a method-level budget model, not actual billing or proof of
remaining free allowance. Stop on first provider limit; no paid fallback.

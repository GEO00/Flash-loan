# Source follow-up: newer Aero and independent AMM discovery

Source-only review on December 31, 2026 UTC. This document is independent
of any actual historical lookup results; no stats API, GraphQL pool
query, quote or market measurement was made in this review.

## Aero source identity

[MetaDEX revision 2ce1816](https://github.com/dromos-labs/metadex-public/tree/2ce1816b20948c26a2eec52419c9eccac3857136)
has these exact Git blobs:

| Path | Blob SHA-1 |
|---|---|
| deployment-addresses/root-base.json | 70b4ce598b33312286d320812cea9bf96e6f2faa |
| deployment-addresses/leaf-base.json | 0876baff0a48eb75652e5624bdf88db5513fa132 |
| deployment-addresses/migration-base.json | 78234528c77e6a61d100fd3bf391f81c064cfbb1 |
| deployment-addresses/pools-base.json | 44f6d50673cce343ee31f96252dfd8b374dfa67d |
| V3/src/interfaces/factories/IPoolFactory.sol | 25841b37c3d42aa66df35105d617d189551b2778 |
| V3/src/interfaces/tokenRegistry/ITokenRegistry.sol | e0ff588fbbfe5f7a3fdca1570f9c292a16725469 |

The root identifies the new token separately from the legacy token.
The two current Basic factories are independent stable/volatile factory
addresses and the documented lookup uses two address arguments. The leaf
identifies FactoryRegistry 0x7b2A2c12dC5Ea2a31455952a05031C3E4BB28F3E and
TokenRegistry 0x564665E023390097f46EA9662a6061a5d700A7E1. The migration
deployment lists 0x22a2F7340a3fB4C7C389D91eE954766B12476721. Membership
methods and token listing flags are confirmation targets, not proof of
token safety, fee context or pool liquidity.

[MetaDEX Slipstream revision f99f209](https://github.com/dromos-labs/metadex-slipstream-public/tree/f99f2095918cab69eafeffa2c3d0a8762de737b7):
`deployment-addresses/cl-base.json` e05f2ef388c4f740b4d0eed4a9cf17217d1eb85d;
`contracts/core/interfaces/ICLFactory.sol` e3a1c991447fcde16576588eed17c25fa826777c;
`contracts/periphery/interfaces/IV3FactoryRegistry.sol` 95f11a9b607eafddb1bcd6aad1146c54b4914db0.
CL interface documents the int24/uint24 getPool overloads and
tickSpacings(), membership and swap-hook views; the int24 overload is
the intentionally selected observation. V3 registry methods distinguish
target-factory approval and mapping from legacy registry semantics.
Keep these source facts separate from runtime and behavior.

## Aero aggregate discovery: current schema, unavailable endpoint

[Indexer revision b1a3042](https://github.com/velodrome-finance/indexer/tree/b1a30425614ddc34661900fe6035fcac1aceac47):
`schema.graphql` ca5bee01c12236a206d77254768962e2894ea246,
`docs/querying.md` b97b6e620ea4bfb8acf64736941a2b63e98daade,
`config.yaml` de027593e5afc87c6feb0939ea478b43168bd034.
Source supports Pool's chainId and deployment (AERO vs AERODROME), both
token addresses, id, isCL/isStable/tickSpacing, reserve0/reserve1,
totalLiquidityUSD, totalVolume0/1/USD, numberOfSwaps, lastUpdatedTimestamp,
currentFee and numberOfSwapFeeFallbacks. A future schema-consistent
bounded GraphQL POST could filter chainId 8453, deployment AERO, exact
lowercase new-AERO with either USDC or WETH in either address order,
limit 30, order descending cumulative totalVolumeUSD, descending
totalLiquidityUSD, finally ascending id. This is a proposal, not a
tested endpoint: current documentation does not publish a current hosted
URL; the historically cited pre-launch endpoint is not assumed equivalent
or supported. Do not call it as a production data source.

Cumulative volume and reported TVL are not recent block activity or
spendable depth. Historical snapshots/events are documented separately
in ClickHouse, not the ordinary Pool GraphQL query. Latest reported fee
may include fallback; it is not execution-fee evidence. Any future
source admission requires valid current version/access/limits and actual
canonical chain checks on the chosen addresses. Source-only findings
do not justify a new trade adapter.

## Hydrex: qualify a distinct Algebra venue instead of the staging stats API

The [official Hydrex Base MCP source, bf270201](https://github.com/hydrexfi/hydrex-base-mcp/tree/bf270201d0912d69bf82b98e7ecd4b2435452288)
uses `HYDREX_STATS_API_BASE` (staging default) and its wrapper accepts
days 1–30 and limit 1–1000. Those are wrapper limits, not upstream quotas;
the direct request lacks authentication headers but public free production
support is not documented. The router API's public/no-auth claim is
separate and may route through aggregators. No stats request was made. The local MCP prepare server declares auth:none,
not direct stats service; Base's hosted wrapper may perform extra RPC for
metadata. The production API appears in Hydrex source for other routes,
not the direct top-pairs path. Do not substitute the production hostname.

[Hydrex official contract and audit references](https://hydrex.gitbook.io/home/resources/security-and-audits) list the Algebra factory
0x36077D39cdC65E1e3FB65810430E5b2c4D5fA29E and deployer
0x1595A5D101d69D2a2bAB2976839cC8eeEb13Ab94 are distinct. Source-only
[Sourcify factory archive](https://sourcify.dev/server/v2/contract/8453/0x36077D39cdC65E1e3FB65810430E5b2c4D5fA29E?fields=abi,compilation,sources,runtimeBytecode):
classification match (not exact), 10,699 bytes runtime SHA-256
b974b6292db06d29efc3aa3a9c453ca69c499e91daacf740c1a2986f37e7f05f,
four immutable transformations, source SHA-256
ee6d187a2e23ae4bd0f5dac5337226a95dcb66c533406544cc8c90dba9b4b06c,
compiler 0.8.20 optimizer 1,000,000, Paris, metadata hash none.
[Deployer source archive](https://sourcify.dev/server/v2/contract/8453/0x1595A5D101d69D2a2bAB2976839cC8eeEb13Ab94?fields=sources,runtimeBytecode):
match, 24,137 bytes runtime SHA-256
697b2dbcec0789daf5a824ac118a422581002d0b9260504344526bcb0315793a,
two immutable transformations. These are static verifier observations,
not actual historical Base runtime parity or independent compilation.

Source mapping `poolByPair(address,address)` has no fee-tier parameter.
Custom namespace `customPoolByPair(address,address,address)` is separate;
`computePoolAddress` alone predicts an address even if absent. Getter
`poolDeployer()` and `POOL_INIT_CODE_HASH()` bind normal-pool CREATE2
prediction. Official [Algebra data guide](https://docs.algebra.finance/algebra-integral-documentation/algebra-integral-technical-reference/integration-process/interaction-with-pools/getting-data-from-pools)
and [Hydrex SDK compute source](https://github.com/hydrexfi/hydrex-sdk/blob/d8f2f80127a367cc8995dbc14fc78818ed5249cb/src/utils/computePoolAddress.ts)
identify these semantics.

**Proposed next no-economic study:** freeze three exact sorted address
pairs WETH/native-USDC, native-USDC/cbBTC, WETH/cbBTC and one predeclared
canonical historical header (time-aligned 77557033 acceptable).
Max 13 reads: chainId, preheader, factory and deployer exact code, two
factory getters, six mapping reads (both token orders for each pair),
postheader. Match exact archived code and immutable binding and require
symmetric mapping; require a nonzero mapping's address equals the
sorted CREATE2 prediction, with the official SDK expected init hash
0xa18736c3ee97fe3c96c9428c0cc2a9116facec18e84f95f9da30543f8238a782.
No custom pool calls, unknown dynamic targets, quotes or economic
results. A zero response means no default registration returned at the
fixed block, not absence of other markets. Withhold all conclusions
on failed final header or source/runtime mismatch. Separately freeze
any pool-specific follow-up after source/ABI/runtime qualification.

The deployed-interface event source `IAlgebraPoolEvents` SHA-256
53ce9bba525ac1363a14e683eeea4ba646eca2d59304819326eb6f09ebd3a962
specifies Swap with indexed sender and recipient, then signed amount0/1,
uint160 price, uint128 liquidity, int24 tick, uint24 overrideFee and
uint24 pluginFee (pool deltas, not V4 caller deltas). It also has Mint,
Burn, Fee, Plugin, PluginConfig, TickSpacing, CommunityFee and Initialize.
Do not decode as generic V3. Exact source globalState returns price,
tick, lastFee, pluginConfig, communityFee and unlocked, not the stale
MCP timepointIndex template. The before-swap hook receives caller,
recipient, direction, amount, price limit, pay-in-advance flag and
context bytes; nonzero overrideFee/pluginFee with dynamic fee disabled
reverts, and the plugin itself can bypass hooks. Total swap fee is
nonzero overrideFee plus pluginFee, otherwise lastFee plus pluginFee,
in units of 1e-6; community share 1e-3. Mutable fee/plug-in context
means fee() or a single old event cannot establish next-swap costs.

[Quoter archive](https://sourcify.dev/server/v2/contract/8453/0x08b46265643a5389529D6f6616FA4a0d66F13Fdb?fields=abi,sources,runtimeBytecode)
is match, 9,262 bytes SHA-256
6450ce90381d62b49866fbbcab8da11cbcde2d6f23660cb888136cf201cca4d8.
Input tuple tokenIn/tokenOut/deployer/amountIn/limitSqrtPrice returns
nominal amountOut AND consumed amountIn, post sqrt, crossed ticks,
simulated gas and fee. Context and partial consumption make raw output
insufficient for settlement or profitability. Keep the execution
candidate gate closed. No source code, runtime or market admission
from this document alone.

Independent static [factory/deployer verifier witness](evidence/HYDREX_FACTORY_SOURCE_REFERENCE.json)
SHA-256 14013be3f0f067545b5dd2721f26dd2f07a0570433d38b8d95d9d1f3acf0466d
records selected ABI signatures, source and metadata hashes, archive
match IDs (factory 39174972, deployer 36316543) and exact archived
runtime Keccak-256 values:
- Factory: `0x6f54720c3eb4326e8cf846308b98ab0c0d070a441ca11ba8cd00be0256af7084`.
- Deployer: `0x9f665cc715ae27ee5b54fb1801a9fa70b6ee209da364dd9caa155d4b63ee4331`.

All 31 factory and 38 deployer archived source files matched their
compiler metadata Keccak digests; all three pinned SDK source blobs
matched their Git identities. Applying each recorded 32-byte immutable
substitution to the verifier-supplied recompiled archive reproduces
the verifier-supplied deployed bytes exactly in both cases. Factory
word offsets 1133, 1951, 3859, 6118 bind the deployer; deployer offsets
276 and 332 bind the factory. This is a reciprocal static archive
binding and reconstruction, not independent compilation or historical
runtime proof. No original implementation source copied into the repo.
The official security table was inspected through web source viewer;
direct GET returned 403, so no direct page-byte hash is available.

## Source-qualified follow-up for the eight actual Aero lookup addresses

After the 51-read registry study completed, the
[static token/pool source witness](evidence/AERO_TOKEN_POOL_SOURCE_REFERENCE.json)
(SHA-256 811c0bbbd1a4a3568b3dbfdc8f45948357cef812e7327a57114a486dd1f59953)
was assembled from official source and public verifier archives. All
eight returned pool addresses had no directly available Sourcify source
archive (HTTP 404 from the verifier, not absence of on-chain code).
The source-identified new Aero token's verifier-supplied archived
runtime matches exactly the actual journal ID 6 at 77557033; the archive
classification is match, not exact_match, and the selected Token.sol
source SHA-256 e9c7276fc6d18d27ad138744fa930315b93d4ee2525835c35b38899b4c83a16d
also matches the pinned official source. No token behavior or privilege
state was tested. The three modern factory archived runtime bytes
also matched their actual journal IDs 3–5. Factory immutable words
bind expected Basic stable/volatile and CL implementation addresses:
0xf525988f88b7d8b64631d86070fec5bfdc50c174,
0x0526cf035c1156b5c598b0d3c2445e38af2e8bde and
0x1642634c8cb1c9f1b84c9a1a08534f8c3f4e89f8 respectively.
Their static verifier fingerprints match actual prior historical
implementation reads at block 77486951, not the future same-header read.

The next separately frozen **68-read prospective** identity-only scope
can replay the already verified same-header factory/mapping archive,
check chain and reconstructed pre/post headers, three fixed implementation
code reads, eight pool code reads, three implementation getter bindings
and one CL default hook view, then exact fixed identity fields for
every pool (three Basic × five, five CL × seven). Require exact expected
minimal-proxy runtime for all pools before calling getters; Basic
has `POOL_TYPE()` (V2_STABLE/V2_VOLATILE), not `stable()`; CL has
`tickSpacing()`, raw and resolved factory hook views. Membership via
`isPool(address)`, factory identity and sorted tokens must match the
frozen address scope. A zero override is distinguished from resolved
default hook; do not query unknown hook addresses. No pool-specific
runtime, actual getter, activity, depth, fee, source-bytecode equivalence
or quote proof is claimed yet. Stop or withhold on mismatch or missing
final header. This scope is a source-based proposal, not a second
acquisition run or admission into the executable graph.

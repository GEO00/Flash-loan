# Aero upgrade and market-coverage research
Date: 2026-12-30. The initial sections are primary-source desk research.
The later dated observations are bounded read-only historical Base checks.
Neither desk research nor those checks establishes a trade, contract deployment,
current liquidity, independent security audit or execution approval.

## Migration and legacy pools
- Official [Aero overview](https://app.aero.xyz/docs/) and
  [upgrade/launch hub](https://aero.xyz/aero-upgrade/) establish the migration
  from Aerodrome and Velodrome at 2026-10-22 00:00 UTC (October 21 8 PM EDT).
  Legacy pools stayed operational but lost emissions; the integration section
  says aggregators continue to service Aerodrome liquidity. This establishes
  legacy support, **not** present depth, execution or coverage.
- The [legacy Aerodrome website](https://aerodrome.finance/) directs users to
  Aero for current operations and retains the old app for migration.
- The upgrade introduces new pools and contract identities; migration is not
  a rename or automatic transfer of all liquidity. Preserve the existing
  five-family archive declaration and legacy routes. Introduce any additional
  graph profile/version separately with explicit discovery coverage and limits.

### Legacy Slipstream generations (documented Base deployments)
Source: [official legacy deployment tables](https://github.com/aerodrome-finance/slipstream#deployments).

| Generation | Factory | Quoter |
|---|---|---|
| Initial (existing adapter) | 0x5e7BB104d84c7CB9B682AaC2F3d509f5F406809A | 0x254cF9E1E6e233aa1AC962CB9B05b2cfeAaE15b0 |
| Gauge Caps (omitted) | 0xaDe65c38CD4849aDBA595a4323a8C7DdfE89716a | 0x3d4C22254F86f64B7eC90ab8F7aeC1FBFD271c6C |
| Gauges V3 (omitted) | 0xf8f2eB4940CFE7d13603DDDD87f123820Fc061Ef | 0x514c8B5f54112481E28028F1166Bd78501089259 |

The legacy documentation also identifies mixed-route V3 quoter
0xCd2A7D98e82D6107eac1828ce8DeAA6acB65b555 for three CL factories.
No ABI or quote equivalence established for these additional deployments.
The older README's historical gauge-status wording is superseded by the
official migration announcement; do not infer active rewards.

## Aero MetaDEX (new) Base
Source: [official Aero security overview and addresses](https://app.aero.xyz/docs/security/).
All listed as Base-specific or all-chain contracts by the official table;
verify Base chain 8453 and exact identities at a future pinned block.

| Contract | Published address |
|---|---|
| AERO token (new, not legacy AERO) | 0x3f5bF3EdAc59d650D8fDf9657a71F2f904A3a4Ee |
| FactoryRegistry (Base) | 0x7b2A2c12dC5Ea2a31455952a05031C3E4BB28F3E |
| StablePoolFactory | 0x78589E876edcEbdce72ee3436ab3c9AD3a7cEF2D |
| VolatilePoolFactory | 0x8E6a9FCd1d638CC760Ffba397605Fe3355dE76D2 |
| StablePool implementation | 0xf525988f88B7D8b64631D86070FEC5BFDc50C174 |
| VolatilePool implementation | 0x0526cF035C1156b5C598b0d3c2445e38af2e8bDE |
| Metarouter | 0x0fEf9e88A7b76BCDBF451780C6774FE32965Ee98 |
| PoolTape | 0x34bdD64B19D8631F936c2D07F19AAa6B83515992 |
| CustomFeeModule (stable) | 0x0195fC76Da986D66B2A468133a1be41E90893Da6 |
| CustomFeeModule (volatile) | 0x7949DE8d67E4F6b8509Bdbb43FF0503aF1247a7A |
| DiscountRegistry | 0xaA48AAef655FB7CD7Acc04717f66022a4771a345 |
| TokenRegistry | 0x564665E023390097f46EA9662a6061a5d700A7E1 |
| CLFactory (Base) | 0x9CB220581b91b0C83223012FE69688b92aD07a76 |
| CLPool implementation | 0x1642634C8CB1C9f1B84c9a1a08534F8c3F4E89f8 |
| Metaquoter | 0x1dDfeC5058180C207F55BB77D95AcDd0d8227868 |
| SwapRouter (CL) | 0x9Ee35Bf1bd69a03c6F0393582030fCe8Bb93D418 |
| DynamicSwapFeeHook | 0xC0ed888AfE87ed1AcF01D9f19bB850159e3ce434 |
| CLPoolTape | 0x27D5EB73e7406675F6B0CbD037490ec3dba935a4 |

### Verified source interface, not deployed code verification
Official [ICLFactory interface](https://github.com/dromos-labs/metadex-slipstream-public/blob/main/contracts/core/interfaces/ICLFactory.sol)
documents signed and unsigned overloads for lookup and a variable enabled-tick list:

- `tickSpacings()` returns `int24[]`, unordered, enabled ticks cannot be removed.
- `getPool(address,address,int24)` and `getPool(address,address,uint24)`
  resolve a pair and spacing, returning zero for absence. Explicitly select
  the signature; do not confuse the legacy fixed five ticks with a current
  exhaustive pool inventory.
- `isPool(address)` returns bool; `getPoolSwapHook(address)` resolves the
  hook (dynamic/default override). Verify pool membership, pair, spacing,
  hook, fee/caller context, factory registry, pinned chain/header and exact
  input/output. Bound array decoding, maximum ticks and discovery RPC budget;
  overflow or unavailable response is incomplete coverage, not zero pools.

The root-linked public source repositories are
[MetaDEX core](https://github.com/dromos-labs/metadex-public) and
[MetaDEX Slipstream](https://github.com/dromos-labs/metadex-slipstream-public).
The published security overview reports audit commit ranges; those reports
were not independently audited here and are not a safety certification.
The linked BaseScan code pages for Metaquoter and stable factory were
inaccessible through the search tool. The guessed source paths
`contracts/periphery/lens/MetaQuoter.sol`,
`contracts/periphery/interfaces/IMetaQuoter.sol`,
`V3/src/interfaces/pool/IPoolFactory.sol`,
and `V3/src/interfaces/IPoolFactory.sol` were also inaccessible.
Exact new Basic pool discovery and Metaquoter quotation signatures, quote
return values, exact input consumption and fee/caller context remain unresolved.
Do not reuse the old V1 QuoterV2 or classic lookup ABI by analogy.

**License boundary:** New implementation files in both Dromos repositories
use Dromos Restricted Use License 1.0, with non-production-use restrictions;
per-file interfaces/inherited sources have different license headers.
Review permitted use before integrating, use only necessary factual ABI
information, and do not copy restricted protocol implementation code.
No protocol code was copied or added by this research.

## Other official deployments not in the frozen five-family graph
- Uniswap V2:
  [Base factory/router table](https://developers.uniswap.org/docs/protocols/v2/deployments),
  [pair discovery](https://developers.uniswap.org/docs/protocols/v2/guides/getting-pair-addresses),
  [factory ABI](https://github.com/Uniswap/v2-core/blob/master/contracts/interfaces/IUniswapV2Factory.sol),
  [Router01 ABI](https://github.com/Uniswap/v2-periphery/blob/master/contracts/interfaces/IUniswapV2Router01.sol),
  [Router02 inherited interface](https://github.com/Uniswap/v2-periphery/blob/master/contracts/interfaces/IUniswapV2Router02.sol).
  Base factory 0x8909Dc15e40173Ff4699343b6eB8132c65e18eC6 and Router02
  0x4752ba5dbc23f44d87826276bf6fd6b1c372ad24. One registered pair per two
  tokens; narrow separate read-only adapter implemented and fixture-tested.
  No actual availability or quote confirmed. Root should verify Router02
  factory identity once at pinned block before using a new graph profile.
- Uniswap V4:
  [Base deployment table](https://developers.uniswap.org/docs/protocols/v4/deployments#base-8453)
  PoolManager 0x498581ff718922c3f8e6a244956af099b2652b2b, Quoter
  0xE1A6C5803e3c44368b171BD680c7D32dfc92CA47 and StateView
  0xa3c0c9b65bad0b08107aa264b0f3db444b867a71. A V4 pool is a bytes32
  PoolId derived from PoolKey, not an address as in the current graph.
  [Official identity documentation](https://developers.uniswap.org/docs/ecosystem/subgraphs/concepts/v4/queries)
  and [quote guide](https://developers.uniswap.org/docs/sdks/v4/guides/swapping/quoting).
  No arbitrary hook access. Requires separate graph identity version,
  trusted initialization/key evidence and bounded hook policy. Unimplemented.
- Curve:
  [official Base deployment table](https://docs.curve.finance/developer/deployments/crosschain/)
  lists MetaRegistry 0x87DD13Dd25a1DBde0E1EdcF5B8Fa6cfff7eABCaD.
  [Registry API](https://docs.curve.finance/developer/registry/meta-registry-api/)
  exposes pair discovery and coin indices. Direct versus underlying tokens,
  pool-specific signed/unsigned indices, multiple tokens sharing same pool
  identity, and bounded indexed enumeration require explicit handling.
  Unimplemented.

Prioritize independently validated Aero Basic/Slipstream or V2 in a separate
opt-in profile; do not alter frozen research denominators, treat route prices
as atomic execution, infer liquidity from listed deployments, or assert
profitability. Physical on-chain evidence and qualified local execution
verification are distinct future milestones.

## Follow-up: public verifier ABI metadata recovered

The earlier exact ABI access gap was partially resolved using bounded public
Sourcify v2 metadata reads (`fields=abi,compilation`) for the official Base
Metaquoter and stable/volatile factories. See
[recorded ABI metadata and source hashes](evidence/base-2026-12-30-aero-sourcify-abi-reference.json).
All three runtime verification records are classified `match`, not
`exact_match`; no observed on-chain runtime hash comparison or independent
compiler rebuild was made. Both Basic factories document
`getPool(address,address)` (no classic boolean), `isPool(address)`, and
`factoryRegistry()`. Metaquoter documents positional
`quoteExactInputSingleV2(address pool,address tokenIn,uint256 amountIn)`
returning uint256 amountOut, and
`quoteExactInputSingleV3(address pool,address tokenIn,uint256 amountIn,uint160 sqrtPriceLimitX96)`
returning amountOut, sqrtPriceX96After, initializedTicksCrossed. Neither
returns a distinct consumed-input field. Factories expose caller-sensitive
fee methods, including sender, MEV fee and toxic result; caller context,
exact consumed input and price-limit behavior remain unestablished. This
does not justify pretending the old V1 router ABI is interchangeable,
or enabling a new execution path. Require independently verified pinned
runtime identity, scope/registration/pair binding, fee context and local
simulation before widening the actual market registry.

## Follow-up: actual public verifier runtime records (not Base RPC)

On December 30, three bounded HTTPS reads to Sourcify returned HTTP 200
for `runtimeBytecode,compilation` for the same official Base identities.
The exact response fingerprints, match IDs, compiled lengths, immutable
words and stored-runtime Keccak-256 hashes are frozen in the
[8-read historical comparison declaration](evidence/base-2026-12-30-aero-runtime-reference-declaration.json).
The recorded compiled runtime plus the verifier's listed replacements
reproduced every stored runtime byte offline: Metaquoter 15,299 bytes
(3 replacements), StablePoolFactory and VolatilePoolFactory 11,002 bytes
(each 5). The common embedded registry word matches the published
FactoryRegistry; the factories' embedded implementation words match
the documented stable and volatile implementations respectively.
Runtime match remains `match`, not `exact_match`; stable factory
creation match is unavailable (null). These are actual public metadata
responses, not separately observed on-chain bytecode, a compiler rebuild,
or an audit. No implementation code was vendored.

Reproduce the metadata comparison without contacting Base:
`npm run aero:runtime-reference -- verify-metadata metaquoter /path/to/metaquoter.json`
(and the fixed roles `stable`, `volatile`). Download source URLs in the
declaration and compare the frozen SHA-256; changed metadata is rejected.
The separate fixed `npm run aero:runtime-reference` command needs actual
read-only Base access. It makes no more than eight sequential reads at
500 ms post-completion pacing, checks the previously observed historical
block hash, exact code hashes, and fresh start/end head consistency.
All mismatches remain explicit and no quote or execution eligibility is
produced. This command was **not run against Base** during the 429
cooldown; a successful replay with saved metadata and constructed
headers tested the software path only. Continue the earlier fixed V2
quote observation first, after the cooldown; no automatic retry of
either probe after a provider limit.

An identity comparison is only the next prerequisite for a new Aero
quote profile. Pair membership, exact consumed input, caller-dependent
fees, and deployed quote semantics are still unverified.

## Actual Uniswap V2 reference after cooldown

The predeclared fixed 10-read comparison returned a successful historical
native USDC → WETH quote on December 30 at 13:47:30 UTC. The official
Router02/factory binding, both token precisions and exact pinned historical
Base block 77,189,766 were checked; all ten actual HTTP responses were 200.
The selected factory registered pair was
`0x88A43bbDF9D098eEC7bCEda4e2494615dfD9bB9C`.
Exact input 1,000,000,000 raw USDC (1,000 USDC), exact output
631,967,451,769,279,721 raw WETH (0.631967451769279721 WETH).
The [actual reference result](evidence/base-2026-12-30-uniswap-v2-reference-result.json)
retains request counts, timestamps, block hash and canonical end observation.
SHA-256 dc2e033ace7e8c0517920b57f3b10de3daf08ed5e262b16083a743f046febb71.
No return leg, current quote, guaranteed liquidity, execution or
profitability is verified; this is an additional venue compatibility
observation, not part of the prior five-family campaign denominator.

Offline comparison against the exact same-block, same-input matrix
archive found two distinct retained 1,000-USDC WETH buy-leg pool quotes:
Pancake V3 0.633245812242847853 WETH and Aerodrome Slipstream V1
0.633178652513366486 WETH. V2's output was 0.001278360473568132
WETH less than the best retained leg (20.1874 basis points less);
the archive retained only shortlisted buy legs, not every venue quote.
This arithmetic cannot establish reverse direction or an atomic route.

### Opt-in six-family historical graph candidate

The separate `npm run triangle:six-family -- WETH cbBTC 100 77189766 0.05 1`
entry combines the established five venue adapters with the fixed V2
adapter. The named `base-historical-six-family-v1` profile is strictly
historical and serial. Every invocation checks Router02's factory at its
own pinned block; no independent V2 identity proof is inherited from the
single earlier reference. The profile has 20 pool slots per edge (60
total), maximum 200 quote attempts and the unchanged 280 logical read
cap. The default five-family route, old archive reader and previous
coverage denominator remain unchanged (19/57/190). The new profile and
pinned factory binding accompany candidate evidence, and the classifier
rejects it under a default or live profile. No execution registry or
contract was expanded.

The originally predeclared comparison is frozen in
[the six-family declaration](evidence/base-2026-12-30-six-family-declaration.json),
SHA-256 319c18db3e737188d54e3e0a500936e0db7ace4defa907340e02c677dc418a0c.
It repeats the first original WETH/cbBTC 100 USDC graph, same historical
block and width, reporting genuinely new V2 routes separately from
repeated paths. The observation followed below. Until a separately authorized dedicated
provider is available, respect the bounded public observation schedule
and stop on a limit without retry. Existing archive analysis is scoped
to the original profile; a separate validated analysis will be needed
for actual six-family reports.

The six-family sample is now observed at the exact declared Base block:
186 successful public HTTP reads, 32 completed quotes including 30 exact
previous raw-flow repeats and two additional negative V2 paths. The
new named offline analyzer checks scope/coverage and never merges the
prior archive denominator. See REVIEW.md for exact counts, costs and
limitations. No further public RPC in this research pass. Modern Aero
runtime identity and precise quote semantics remain separate; see the subsequent identity observation below.

### Actual modern Aero runtime identity observation (2026-12-30 15:49 UTC)

The fixed eight-read declaration was exercised once against the same
public Base endpoint, after the historical graph cooldown, with 500 ms
serial post-completion intervals. The actual [reference result](evidence/base-2026-12-30-aero-runtime-reference-result.json)
contains eight HTTP 200 read receipts, from 15:49:12.541Z to
15:49:22.084Z (9.543 seconds), no retry. File SHA-256
2e992e769c083e73fa2da69c8517b9b6d0183956dcad8a845f82b2522448c3cb.
Pinned block 77189766, previous fixed exact hash, observed ending
canonical head 77276932. All three observed runtime byte lengths and
Keccak-256 hashes matched the predeclared verifier records: Metaquoter
15299 bytes, Basic stable and volatile factories 11002 bytes each.
Both the pinned block and current-head consistency checks passed.

This is a direct historical chain identity observation, not independent
compiler verification, pool discovery, quote or execution. It does not
establish modern Aero fee context, caller-dependent behavior, exact
input consumption, pair eligibility, profitability, security or
compatibility with the existing execution registry. No graph expansion
or quote allowed on the strength of identity alone. No transaction.

### Verified Metaquoter source context (2026-12-30, offline chain research)

One bounded public verifier **metadata-only** request succeeded, match ID
56641937 (same observed runtime reference; runtime classification remains
`match`, not `exact_match`). The recorded 31,231-byte response SHA-256 is
`3b22591086609654984b614fe2456f46359833aeb95d6a5bdeea80591a03153f`.
Using the official [Slipstream repository revision f99f209](https://github.com/dromos-labs/metadex-slipstream-public/tree/f99f2095918cab69eafeffa2c3d0a8762de737b7),
we computed Keccak-256 of four exact files and matched each to that
compiler-metadata source entry: Metaquoter, IMetaquoter, IV2Pool and
IV3FactoryRegistry. [Source fingerprint record](evidence/base-2026-12-30-aero-metaquoter-source-reference.json).
This establishes four file-content matches, not every dependency (29
other entries unexamined), an independent compiler rebuild, an exact
runtime metadata match or an audit. No protocol source was copied into
Flash-loan.

The [matched Metaquoter source](https://github.com/dromos-labs/metadex-slipstream-public/blob/f99f2095918cab69eafeffa2c3d0a8762de737b7/contracts/periphery/lens/Metaquoter.sol)
documents the following concrete barriers to numerical admission:

- Basic quote calls resolve their fee in the quoter's caller context;
  execution through a different router may obtain a different fee. The
  official Basic [factory interface](https://github.com/dromos-labs/metadex-public/blob/2ce1816b20948c26a2eec52419c9eccac3857136/V3/src/interfaces/factories/IPoolFactory.sol)
  documents caller, direction, input amounts, reserves, MEV fee and toxic-flow
  result. The configuration is mutable. No default fee can stand in for the
  fee actually charged.
- CL quoting uses a revert-based callback and returns output for exact
  input, without checking or returning the actual consumed input. Even the
  zero price-limit convention selects a directional extreme; it does not
  establish full input consumption. The actual execution sender, origin,
  priority fee, discount and hook context require independent validation.
- The quoter authenticates recorded registry membership and factory
  membership, reads pool type and tokens, rejects unsupported pool types,
  and excludes paused Basic swaps. None of that establishes executable
  amounts, liquidity or profit.

Therefore no modern Aero quote is added to a candidate graph. The next
fixed observation is the volatile native USDC/WETH **registration and
configuration only**. The [declaration](evidence/base-2026-12-30-aero-volatile-config-declaration.json)
is frozen before observing anything, uses the same previously observed
historical block/hash, checks the already identified factory runtime,
registry and pool membership/pair/type, fingerprints registry/pool
runtime as observations (not independent matches), and reads only default
and maximum fee plus configured modules/gas limits/pause. It never invokes
the Metaquoter or a swap, asserts no effective fee, and is not connected to
the execution registry, candidate gate, or default graph. At most 24
sequential calls (17 if pair absent), 500 ms post-completion pacing,
strict canonical word decoding, no retries. Use `npm run aero:volatile-config-reference`
only after the public provider cooldown or with an appropriately authorized
dedicated read-only endpoint. No actual config observation was performed
in this research pass.

Actual archived volatile factory verifier bytes were restored from the
previous hash-checked QA archive; synthetic block/provider responses
around those bytes exercised both presence and absence plus mutation
rejections. The positive test is deliberately enabled only by passing
`FLASH_AERO_VOLATILE_METADATA_JSON` pointing to that exact saved metadata
file. No new pool registration, fee configuration or quote is inferred
from the tests.

### Actual fixed-pair configuration observation (2026-12-30 17:20 UTC)

The frozen declaration was executed once via the public Base RPC after its
cooldown. All 24 serial reads completed HTTP 200 without retry, with at least
500 ms between the previous completion and the next start (15.606 seconds
overall). Historical block 77189766 and its declared hash were reconfirmed;
the prevalidated factory runtime matched. The actual archived
[result and transport receipts](evidence/base-2026-12-30-aero-volatile-config-result.json)
have SHA-256 `b4bed41490d8613ae7e81b2499caf0cabf228cc5ca2fb9a234cad60bb49d0816`.

- Registered native WETH/USDC volatile pool
  `0x800EB395B577B234C5065c8E0cCb0F3A1401B2c2`: factory/registry membership,
  pool type, ordered tokens and factory binding observed.
- Factory not paused at that block; default fee 30 bps (0.30%), configured
  maximum 2000 bps (20%). Neither is the effective fee for a swap.
- Nonzero fee module `0x7949DE8d67E4F6b8509Bdbb43FF0503aF1247a7A`
  (configured gas limit 60000); nonzero discount registry
  `0xaA48AAef655FB7CD7Acc04717f66022a4771a345`. MEV tax module address
  zero, with configured gas limit 15000. A zero module address does not by
  itself verify all fee paths or discounts.
- Registry runtime 8285 bytes; pool runtime 45 bytes. These are observed
  fingerprints, not independently verified implementations or proof of
  proxy/clone semantics.

This is meaningful registration and configuration evidence, not evidence of
liquidity, quoting semantics, available profit or implementation safety.
The pool remains outside the executable graph. Next obtain independently
verified implementation and fee-module/discount-registry source identities,
then examine actual caller-dependent fee semantics before considering a
separately declared local simulation. No live quote or swap was attempted.

Archive verification: the new test checks the exact bytes, 24 ordered
transport receipts, pacing, configuration values and all no-admission flags.
All 260 monitor tests passed with the prior verified archived factory
metadata and triangle-review fixture enabled. No execution code changed;
the prior 69 local EVM and 16 legacy checks were not repeated in this
evidence-only pass.

### Source-specific fee path and clone identity (2026-12-30 17:49 UTC)

No Base RPC reads were made in this pass. Two independent reviewers and the
integration pass retrieved bounded public Sourcify records. The exact
[fingerprints and matched official file identifiers](evidence/base-2026-12-30-aero-volatile-fee-source-reference.json)
(SHA-256 `40b3a3988b9103dc9b425edcfd4250323a91c6779cfb9ccd13278225bc5e8130`)
are tied to Dromos Labs [immutable source revision](https://github.com/dromos-labs/metadex-public/tree/2ce1816b20948c26a2eec52419c9eccac3857136).
No protocol source files were copied into this repository.

| Public verifier record | Match ID | Selected source files exact Keccak match | Classification |
|---|---:|---:|---|
| Volatile factory | 56639460 | 6/25 | match |
| Pool implementation | 56639390 | 8/23 | match |
| Custom fee module | 56639419 | 5/5 | match |
| Discount registry | 56639418 | 1/13 | match |

All four classifications are `match`, not `exact_match`. These are
selected exact source-content comparisons, not a full independent compiler
rebuild or audit. The single pool-address metadata lookup returned HTTP 404
with null match fields. That is not evidence of malicious code. Instead,
the already verified volatile factory's immutable implementation address
and standard 45-byte minimal proxy preimage give exactly the previously
observed pool runtime hash. The implementation candidate is
`0x0526cF035C1156b5C598b0d3c2445e38af2e8bDE`. The historical implementation
runtime itself has not yet been read. The public verifier's transformed
runtime records for that implementation and the configured custom fee
module independently reproduced their recorded bytes and Keccak
fingerprints (20,148 and 1,503 bytes respectively). These are verifier
references, **not historical Base observations** of those two addresses.

The [matched factory source](https://github.com/dromos-labs/metadex-public/blob/2ce1816b20948c26a2eec52419c9eccac3857136/V3/src/factories/PoolFactory.sol)
and [custom fee module](https://github.com/dromos-labs/metadex-public/blob/2ce1816b20948c26a2eec52419c9eccac3857136/V3/src/fees/CustomFeeModule.sol)
narrow the previous generic caller-dependent-fee concern. This particular
module reads a pool-keyed override, ignores caller, direction and amounts
in the matched source, and uses a raw 420 sentinel for explicit zero fee.
Raw zero indicates no override and reverts to the factory's fallback;
1–300 are permitted override bps. The matched factory validates module
response shape and upper bound, otherwise uses default fee; its ordinary
fee path adds no MEV fee when the module address is zero. Gas sufficiency
and exact state still matter. The matched
[pool implementation](https://github.com/dromos-labs/metadex-public/blob/2ce1816b20948c26a2eec52419c9eccac3857136/V3/src/pools/Pool.sol)
uses the factory fee in swap and exposes distinct base/total/exact-out
quote paths. The separately matched
[discount registry](https://github.com/dromos-labs/metadex-public/blob/2ce1816b20948c26a2eec52419c9eccac3857136/V3/src/fees/DiscountRegistry.sol)
does depend on caller, origin, pool and configured state, but its presence
alone does not prove its use in this particular Basic fee path: the reviewed
factory `getBaseFee/getFee` and custom module do not call the registry.
Other execution paths may differ; discount state and exact route semantics
remain unverified. Do not infer an effective fee from a stored default,
nonzero module address or the zero sentinel before actual code and state
validation.

Next fixed [historical declaration](evidence/base-2026-12-30-aero-volatile-fee-reference-declaration.json)
uses 19 serial reads, 500 ms after completion, with no retries. The
`npm run aero:volatile-fee-reference` command is eligible only after public
provider cooldown or on an appropriately authorized archival provider.
It rechecks exact historical factory and pool runtime, matches the two
verifier runtime references, checks the pool clone bytes and immutable
bindings, rechecks the same-block fee configuration, reads raw override
and module constants, revalidates the pinned block, and terminates on
any discrepancy. It does not invoke a fee function, inspect reserves or
request quotes. Every result keeps effective fee, quote semantics and
execution eligibility unverified. No historical observation from this
command was made in this pass.

Offline tests exercise the actual archived verifier reference bytes with
simulated pinned transport, zero/no override, explicit override and
sentinel, identity/config mutations and provider-limit aborts. This
does not prove liquidity, gas, execution, or profitability.

Verification: build passed; 264 distinct monitor tests, 69 isolated local
EVM tests and 16 legacy characterization tests passed (349 total), with all
optional archived metadata and triangle-review fixtures enabled and no
monitor skips or failures. This still does not validate an actual swap.

Independent static review confirmed exactly 19 serial read operations,
canonical ABI/bytecode guards, abort behavior and no graph or quote
admission. Its default offline invocation passed two tests; integration
separately enabled and passed both archived-reference tests. No
independent security-audit or execution clearance claim.

### Source-derived offline volatile arithmetic (2026-12-30)

The matched VolatilePool and Pool source establish a non-interchangeable
rounding rule for exact input. In raw token units, fee is first floored
against 10,000 basis points; the remaining input is then used in the
constant-product output division. The usual fractional-scaled V2
calculation is not identical when the deducted fee has a remainder.
For an **illustrative small integer** reserve ratio 1,000:1,000,000,
gross input 1 and assumed fee 30 bps, the whole-unit fee is 0 and the
formula output is 999 raw units, versus 996 from a fractional-fee
mathematical comparator. No dollar/profit significance is implied.

The isolated `monitor/aero-volatile-arithmetic.mjs` helper checks uint256
input types, orientation, positive reserves/input, assumed total-fee
ceiling, checked fee and output multiplications, gross balance and
post-fee denominator, and both checked invariant products. For an
assumed one-sided exact received input, the floor result is the maximum
integer output preserving the product invariant. A zero output is
identified, not admitted. The test enumerates 28,800 constructed raw-unit
cases in both orientations, compares the result to an independently
computed brute-force invariant frontier, and verifies fractional
rounding, domain rejection and overflow. These are four offline tests,
not 28,800 live observations.

Important semantic limits from independent source review: the overload
with explicit supplied reserves can differ from the actual stored
reserve view. The base-fee function uses a zero caller and the total-fee
view uses the caller of that view; an unrelated token address can fall
into the token1 branch and must be rejected by any future adapter. Actual
swap execution requires unpaused factory, positive output strictly below
reserves, valid recipient, actual received balances (including any
donation or token behavior), fee transfers, callbacks when present,
post-fee invariant check, pool-tape and oracle processing, and sufficient
gas. Checked cumulative/index arithmetic, transfer behavior, uint128
tape casts, changing state and gas can create additional execution
differences despite arithmetic parity. A configured discount registry's
existence does not establish its use in the matched Basic fee path.

The helper is not connected to discovery or execution. It supplies
neither a reserve state nor a fee assumption, no output is an actual
quote, and every result explicitly withholds fee/balance/reserve
verification, execution eligibility and profit determination. No Base
RPC calls, quote requests or transactions were made in this pass.

Observed offline enumeration: 2,602 of the 28,800 deliberately small
constructed cases had a nonzero integer rounding delta, and 3,998 had
zero formula output; these counts are not a market opportunity rate.
The next fixed real-chain step remains the previously frozen 19-read
identity/override observation. Only if that succeeds may a separate
historical comparison read stored reserves and direct exact-input views.
For the subsequent comparison, predeclare both directions using
100,000,000 raw USDC units and 50,000,000,000,000,000 raw WETH units,
same pinned block, not best-after-the-fact sizes. Compare base and total
view behavior to the integer arithmetic with separately observed
same-context fee values; reject any identity/state/maths discrepancy and
never equate a read-only view with a successful atomic swap. No automatic
query or candidate admission is wired to these research instructions.

Verification: build passed; 268 monitor tests, 69 local EVM tests and
16 legacy characterization tests passed (353 distinct tests, all optional
archive fixtures enabled, no monitor skip or failure). Independent source
review corroborated the rounding, checked math and execution limitations.

### Actual historical implementation and raw override observation (2026-12-30)

The frozen 19-call observation ran once at 18:47:02–18:47:16 UTC
against the public Base endpoint. All 19 requests returned HTTP 200,
with at least 500 ms after each completed request; no retry or
alternative provider was used. Archived receipts and exact result:
[historical fee reference](evidence/base-2026-12-30-aero-volatile-fee-reference-result.json),
SHA-256 `da999e74e8ba0c7ef9a0a6fb518e0d01f8ae4dc546d83c14bb87a156477e8e13`.
Observed historical block 77,189,766 and its fixed hash match the
preregistered declaration. Factory, minimal proxy, implementation
(20,148 bytes) and fee module (1,503 bytes) all matched the previously
frozen Keccak fingerprints. The module's factory binding and factory
implementation/module references matched. The pinned pool's raw custom
fee override was 0, meaning **no override**, not zero fee. Historical
factory default remained 30 bps, fee module gas limit 60,000, and MEV
module zero address; factory unpaused as declared. These are on-chain
historical configuration observations, not an observed effective fee,
quote, reserve, liquidity, arbitrage profit, or present configuration.
No trade, funds, signing or transaction was involved.

A separate bounded historical parity declaration is the next step.
Use the previously specified fixed 100 USDC and 0.05 WETH directions at
that same block. Read only after the public-provider cooldown with
no retries. Compare direct fee and quote views in their exact caller
contexts with stored reserves and the reviewed integer arithmetic,
without admitting a graph edge or claiming a successful atomic swap.

Verification: build passed; 269 monitor, 69 local EVM and 16 legacy
characterization tests passed (354 total, no monitor failures or skips).

### Frozen direct quote and integer parity campaign (2026-12-30)

The next campaign is a distinct research-only program, not a venue
adapter. [Fixed declaration](evidence/base-2026-12-30-aero-volatile-parity-declaration.json),
SHA-256 `67d0d72bfb4a93e618f4fee9a75cc2aa015b0f4b0745f51722d7558a08106ce6`.
It binds the five earlier evidence archives by exact SHA-256 before any
RPC. At the same historical block, re-read five runtime fingerprints
(factory, clone, implementation, fee module, Metaquoter), recheck pool
registration/type/factory and the registry binding. Registry runtime
fingerprint is reused only from its exact same-block evidence archive,
not represented as newly read. Check metadata token addresses and
stored decimal scales against ERC-20 decimals; compare reserve fields
to the independent stored-reserves getter and require positive values
and a valid last-update time. Verify pause, implementation/module
bindings, raw override and configuration. A pool reserve getter is not
a reading of actual token balances.

Two amounts are fixed before observing prices: 100,000,000 raw USDC
(token1) and 50,000,000,000,000,000 raw WETH (token0). For each,
directly observe base-fee return (explicit zero sender argument),
total-fee return with explicit zero sender argument, and total-fee
return with the Metaquoter's address as the sender **argument**. Those
factory reads do not impersonate a pool and cannot reproduce nested
execution context. Require the three measured fees to agree with the
historically expected default, zero MEV fee and false toxic flags.
Then compare three view outputs: two-argument base-only stored-reserve
pool quote, direct total-fee pool quote with explicit zero-address
`eth_call` context, and the Metaquoter's pool-specific exact-input
view. Zero-address caller is a literal read-only context, not an
execution account or a spoofed wallet. Compare each output exactly to
its own observed fee using checked integer arithmetic. Never accept
zero, inconsistent, noncanonical or malformed results. No overload
with caller-supplied reserves is used. Fee agreement is not proof of
fee under actual transaction sender, origin, gas or balance conditions.

The immutable campaign budget is 38 serial RPC reads with minimum
500 ms post-completion pacing, including start/end pinned and current
head checks, and no retry. It accepts no arguments. Run only after the
public provider cooldown or an owner-authorized dedicated endpoint.
No actual parity campaign was performed in this offline pass.
All output continues to explicitly withhold actual received balance,
execution fee, graph admission, execution eligibility and profit.
No code in the route graph or executor imports this research module.

Verification can optionally use the exact retained verifier runtime
archives (four JSON files and the locally reconstructed 45-byte clone)
to exercise the whole read sequence with **constructed** reserves and
test transport. Set `FLASH_AERO_VOLATILE_METADATA_JSON`,
`FLASH_AERO_IMPL_RUNTIME_JSON`, `FLASH_AERO_FEE_MODULE_RUNTIME_JSON`
and `FLASH_AERO_METAQUOTER_RUNTIME_JSON` to their verified files.
This is not an actual RPC observation. It checks fixed direction,
caller context, 38 requests/pacing, maths and provider/identity/
fee/quote/reorg mutations, independently of the subsequent actual run.

Verification: build passed; 273 monitor, 69 local EVM, and 16 legacy
characterization tests passed (358 distinct; no monitor skips or failures).
Independent reviewer reran all four parity tests with exact verifier bytes
and found no material fail-closed defect; no actual chain reads.

### Actual fixed historical quote parity result (2026-12-30)

Actual Base read-only run completed at 20:14:21–20:14:51 UTC against
the public endpoint. All **38 requests returned HTTP 200**, at least
503 ms between prior completion and next start; no retry or alternate
provider. The unchanged predeclared probe and exact pinned block
77,189,766 matched. [Actual archive with calldata and raw responses](evidence/base-2026-12-30-aero-volatile-parity-result.json),
SHA-256 `516332b4a98e4fa81c246b1365b319f60a52193d56233b198f4746c0f25219eb`.
The separate append-only journal (38 request/receipt pairs plus start/end)
agreed exactly with the JSON archive. The five direct runtime
fingerprints matched; registry runtime stayed explicitly sourced from
the earlier same-block observation and current binding matched.

Stored reserve getters agreed: token0 WETH raw 1627236099964689881407,
token1 USDC raw 2562334667827, last reserve update 1798628078 Unix
seconds (250 seconds before the pinned block timestamp). This is
historical stored reserve data, not current liquidity or actual
balance validation. All six direct fee-view calls agreed at 30 bps with
zero MEV and false toxic flags in the tested contexts.

| Fixed historical input | Base-only pool view | Direct total-fee pool view | Metaquoter view | Integer formula |
|---|---:|---:|---:|---:|
| 100 USDC | 0.063313012502270939 WETH | same | same | exact |
| 0.05 WETH | 78.494122 USDC | same | same | exact |

The archived response values are raw integers 63313012502270939
and 78494122, respectively. Each value matches the checked whole-unit
fee-floor arithmetic exactly. Each input is an independently fixed
quote, not a round trip, trade result or profit. The observation checks
sender-argument versus literal zero-address quote context, not the
actual sender, origin, fee transfer behavior, receiver, gas, balances or
atomic execution. No loan, transfer, signing, purchase, transaction or
deployment was attempted. No graph edge or execution candidate was
admitted by this probe. Modern Basic route discovery can now be
considered as a separate scoped **read-only research** integration,
subject to configuration/quote identity at each sampled block,
explicit execution inadmissibility until router-context validation,
and the existing candidate/economic/security gates.

Two additional archive tests validate exact receipt order, timing,
method/calldata, decoded direct fees, raw outputs, independent
arithmetic, and an offline deterministic replay of all 38 receipts
through the unchanged production research probe with exact verifier
code preimages; this replay is not a second actual observation.

Verification: build passed; 275 monitor, 69 local EVM and 16 legacy
characterization tests passed (360 total, no monitor skips or failures).

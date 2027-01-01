# Flash Loan — Base arbitrage research

A working **read-only** Base market monitor and isolated local flash-loan settlement experiment. The original multi-protocol bot, dashboards, contracts and deployment scripts are retained for review. They are **not** a production-ready trading system. See [the system design and integration gates](docs/SYSTEM_DESIGN.md) for the active architecture and next milestones. Inspect the fixed normalized route evidence with `npm run --silent routes:evidence`, or local `GET /api/route-evidence-review`; this replays archived evidence only and never initiates RPC or trading. For the two actual transaction-endpoint studies, run `npm run --silent historical:endpoint-admission`. This separate offline projection retains nominal and partial-leg sensitivity evidence, with no route or execution admission. Run `npm run --silent historical:prefix-observations` to replay committed receipt logs and compare earlier emitted pool-state tuples against the independently checked endpoints without claiming full transaction prestate. The `historical:v3-forward-parity` script independently computes both V3 modes from actual pinned endpoint price/liquidity/bitmap values; it never emits an executable quote. The `historical:scope-coverage` script quantifies fixed historical receipt coverage without confusing it with profitable-opportunity recall.

## Start the working application

Requires Node.js 22+ and npm. No wallet, private key, paid API or deployment needed to open the dashboard and review the archived research. Public RPC availability is best effort. Start with the isolated monitor package: it installs only the active read-only runtime dependencies, not the legacy trading/GUI toolchain.

```bash
git clone --branch review/read-only-base-monitor https://github.com/GEO00/Flash-loan.git
cd Flash-loan
npm ci --prefix monitor --omit=dev --ignore-scripts
npm start
```

Open **http://127.0.0.1:3000/operations** for the restored original operations console. It presents the observed quote economics, coverage, risk and analysis readiness; unsupported realized P&L, live trading, ROI or model metrics stay unavailable. See [the original dashboard mapping](docs/OPERATIONS_DASHBOARD.md).

Open **http://127.0.0.1:3000/research** (or the compatibility root) for the underlying evidence monitor. The browser asks for a USDC input amount and optionally lender fee (basis points) and total gas reserve (USDC). Select **Scan Base** for a bounded read-only market snapshot. The separate **Dynamic paths** section displays actual archived triangle quotes, exact best quoted tokens and venues, coverage and unavailable results. It does not initiate new RPC reads.

For an ongoing **read-only** watcher with locally recorded observations, use an explicitly configured authorized read provider whose limits permit polling. Do not keep restarting the watcher against a throttled public endpoint:

```bash
npm run bot -- 1000 5 1 30
```

The final argument is a polling delay in seconds (30–3600). A rate/service limit or transport failure stops the watcher without an automatic restart. Stop with Ctrl+C; an in-flight read can finish first. Watch history is saved in the ignored local `monitor-data/scans.jsonl` file and displayed by the dashboard on refresh. It is historical gross-spread evidence, not current price or profit. Recording stops at a 2 MiB limit; archive the file before recording more. Only one watcher may write to the history. If a forced termination leaves a stale .lock file, verify no watcher is running before removing it.

For one terminal scan:

```bash
npm run scan -- 1000
# Optional assumptions: principal, lender fee bps, USDC gas reserve
npm run scan -- 1000 5 1
```

The second example's costs are inputs, not asserted current lender/gas fees. The monitor checks Base chain ID, anchors both quote legs at one recent block, validates token precision, compares Uniswap V3's 0.05% pool and Aerodrome volatile route in both directions, and rechecks the pinned identity and latest observed head at completion. A newer head preserves gross quotes only as superseded observations; even same-head scanner cost arithmetic is a what-if estimate, not candidate admission. Calculations use integer token units. An unavailable quote is not zero or a profitable opportunity. Net results remain unknown unless both cost inputs are supplied.

The interface also displays the current Aave V3 protocol fee from the same block as a reference; it is not automatically applied and does not establish loan availability.

Default public RPC: `https://mainnet.base.org`. Override with a trusted HTTPS read-only `BASE_RPC_URL` in your shell if necessary. Rate/service limit stops the process-lifetime client; repeated click does not reset it. Do not restart to bypass a provider limit. The public endpoint is rate-limited; it is not a production service. The app binds only to loopback and exposes no transaction or signing endpoint.

### Dedicated Alchemy RPC (optional)

Use the free API-key route, not wallet-based payment. Set `BASE_RPC_URL`
to your dedicated Base Mainnet HTTPS endpoint in a **local, ignored** `.env`
file (mode 0600). Never commit, paste, print, or include keys in evidence.
Run the existing monitor with the environment explicitly loaded:

```bash
node --env-file=.env monitor/server.mjs
node --env-file=.env monitor/cli.mjs 1000 5 0.05
```

These commands only read chain data. Verify the plan and rate limits before
ongoing polling. The official Alchemy API skill is useful for provider
integration, but its gateway/wallet and payment instructions are not part
of this research build. Dedicated HTTPS and bounded WebSocket new-head
subscription were verified on Base Mainnet; continuous monitoring and
actual profitable execution remain unverified.


## Explore more routes and measure cost evidence

The read-only research CLI is separate from the dashboard's fixed pair comparison. It verifies the four supported Uniswap V3 fee tiers against the Base factory, reuses identical quote legs, compares eight cross-venue directions, and retains the exact block identity. It never interprets a pool registration as proof of liquidity.

```bash
npm run explore -- 1000
npm run replay -- 1000 77174000 77174500 77175000
# Proposed gas usage, priority fee (wei/gas), unsigned tx bytes:
npm run cost -- estimate 77174809 350000 1000000 512
# Omit assumptions to get an explicitly incomplete cost reference:
npm run cost -- estimate 77174809
```

A broader, bounded shortlist checks native USDC against WETH, cbBTC, EURC
or USDbC using five fixed venue families (Uniswap V3, Aerodrome classic,
Aerodrome Slipstream V1, PancakeSwap V3 and Sushi V3). Pool registration and
both exact-input legs share one pinned block. Every pool has one buy quote
per amount; each distinct sell pool takes the best observed buy from another
pool. This is deliberately not an exhaustive route, liquidity or MEV search.

```bash
npm run matrix -- WETH 100,1000 latest 0.05
npm run matrix -- cbBTC 100,1000 77189766 0.05
npm run campaign -- docs/evidence/base-2026-12-30-matrix-declaration.json
```

The final optional number is an explicit USDC gas reserve assumption,
not a gas measurement. The matrix verifies Aave USDC reserve flags,
asset identity and a conservative liquidity cap (same-block minimum of
reserve virtual balance, actual USDC held by aUSDC, and aUSDC total supply).
Live matrix rows are classified only after rechecking both the pinned block and the final observed latest head. A newer same-second head withholds the live classification; raw pinned quote amounts remain research evidence. Even a positive historical estimate is not executable. The frozen
campaign obtained 99 real round-trip quotes from four pairs and two sizes;
all gross spreads were negative. See the actual evidence archive in
[docs/evidence](docs/evidence/README.md).

### Dynamic three-leg paths

The triangular graph checks all three edges of an approved three-token
subgraph, discovers registered pools at one block, explores both token
orders and keeps only a bounded number of exact-input prefixes. It chains
each actual returned raw token amount into the next call, with no repeated
or aliased pool. Coverage distinguishes pruned combinations from quote
failures. This is not a shortest-path heuristic based on nominal spot
prices, nor an exhaustive search.

```bash
npm run triangle -- WETH cbBTC 100 77189766 0.05 1
npm run triangle -- EURC USDbC 1000 77189766 0.05 1
```

Arguments are two distinct approved intermediate symbols, USDC principal,
historical block or latest, optional explicit gas reserve, and beam width
1 or 2, and optional parallelism 1 or 2 (defaults to serial). The Base
public read-only endpoint uses one in-flight request and a self-imposed
500 ms delay after completion; 2-worker mode requires an explicitly
configured separate endpoint whose documented limits the operator has
verified. It spaces request starts globally and does not increase the
280-request budget. Rate-limit/service errors stop the scan, with no
automatic retry. Historical scans can take longer than live freshness
allows; no change to the 120-second freshness check. The three-leg candidate gate requires the exact registered pool
graph and full raw-unit continuity on the same block. Historical and
live positives are separately labelled, never executable. The triangle research registry also accepts cbETH, wstETH, rETH,
bridgedDAI, and bridgedUSDT; these are documented identities, not verified
liquidity or execution approvals. Actual cross-intermediate router execution still requires fixed, independently
verified local adapters and exact atomic replay; no public execution
path is enabled.

A separate lower-fee lender research command reads the documented Morpho Blue
Base singleton runtime-code hash and native USDC token balance at a verified
block: `npm run morpho:reference -- 0x499d286`. The zero-fee policy is
source-documented, not a verified deployed fee getter; the balance is not a
loan-availability guarantee. It never substitutes Morpho into the Aave gate
nor enables execution.

Replay reads caller-selected historical block state, not a historical execution or performance backtest. Cost estimates include Base execution, L1 data and operator fee references; the WETH/USDC oracle ratio is observed at that exact block, not an executable conversion. The estimate input measures no candidate gas. A separate read-only receipt command accepts a known public transaction hash: `npm run cost -- receipt <public-transaction-hash>`. That transaction is never evidence that a candidate arbitrage was executed.

## Verify

For the full development and historical Solidity toolchain, install root dependencies separately. Legacy dependencies still have reported advisories; they are not needed for the read-only monitor. See [dependency audit](docs/DEPENDENCY_AUDIT.md).

```bash
npm ci --ignore-scripts
npm test                   # monitor + isolated local execution + truthful legacy characterization
npm run build              # syntax checks and local research contract compilation
npm run compile            # compile the retained Solidity tree
npm run test:legacy        # current local-only legacy characterization
npm run test:legacy:baseline # original obsolete suite, expected 16 failures; never trading
```

The local settlement experiment runs on Hardhat chain ID 31337 against explicitly labeled mock tokens, lender and swap adapters. It exercises actual EVM execution, repayment and rollback, not a live trade. No testnet or mainnet deployment is performed. The contract constructor intentionally refuses nonlocal chain IDs.

If developing in a constrained environment, Hardhat/npm caches must be writable; for example set XDG_CACHE_HOME, XDG_CONFIG_HOME, XDG_DATA_HOME and npm's cache location to a writable directory.

## What is not ready

- A profitable real-lender/real-router atomic execution path: the separate pinned Base fork proof below verifies actual lender repayment and losing-route rejection only; the independent read-only quotes are not an atomic transaction simulation.
- Real profitable execution costs: the read-only cost tool exposes block-specific fee and oracle observations, but candidate gas/size, slippage, transaction inclusion, state changes and MEV remain unverified. An on-chain revert can still consume gas.
- Legacy bot/deployment entry points: multiple incompatible interfaces, config and constructor/test mismatches, and repayment and callback security concerns need independent review. The npm deploy and integration commands are deliberately blocked. The historical source is preserved, not a supported executable workflow. Do not run it with a funded wallet.
- No claim of profitability or financial performance. Do not deploy or fund any contract without current protocol verification, local/fork testing and independent security review.

See [REVIEW.md](REVIEW.md) for measured verification and next milestones.

### Primary references

- [Base RPC and chain IDs](https://docs.base.org/get-started/connect-to-base)
- [Base WETH](https://docs.base.org/specifications/reference/base-contracts) and [Circle USDC](https://developers.circle.com/wallets/tokens)
- [Uniswap V3 Base deployments](https://developers.uniswap.org/docs/protocols/v3/deployments/v3-base-deployments) and [QuoterV2 interface](https://github.com/Uniswap/v3-periphery/blob/main/contracts/interfaces/IQuoterV2.sol)
- [Aerodrome official contracts/deployments](https://github.com/aerodrome-finance/contracts/blob/main/README.md) and [Router interface](https://github.com/aerodrome-finance/contracts/blob/main/contracts/interfaces/IRouter.sol)
- [Aave V3 simple loan receiver interface](https://github.com/aave/aave-v3-core/blob/master/contracts/flashloan/interfaces/IFlashLoanSimpleReceiver.sol) (callback shape used by the local experiment, not a live integration)

- [Aave V3 Base address book](https://github.com/aave-dao/aave-address-book/blob/main/src/AaveV3Base.sol) and [pool interface](https://github.com/aave-dao/aave-v3-origin/blob/main/src/contracts/interfaces/IPool.sol) (read-only premium reference)

## Actual protocol integration on an isolated Base fork

The research adapters and lender probe remain **local-chain-only**. This
workflow uses Foundry **v1.9.0 or later** with Base Denim, not the older
Hardhat fork engine. It forks the public Base state into a disposable
Anvil node bound to loopback; all deploys and transactions are local to
chain 31337. It uses only locally funded development accounts, never a
wallet/private key supplied by the user.

Install an official [Foundry release](https://github.com/foundry-rs/foundry/releases)
and verify its publisher checksum. Set a specific known block and the
local binary path, then run:

```bash
ANVIL_PATH=anvil FORK_BLOCK=77174809 npm run test:fork
```

Optional `FORK_RPC_URL` must be a trusted HTTPS archival/read RPC. The
public provider may be rate-limited or stop retaining the chosen block.
This test is intentionally a **negative arbitrage** check at the documented
block. It rejects both real swap routes, then proves a lender-only flash
loan is borrowed and repaid using locally funded fee tokens. That is
actual protocol interaction on forked state, not evidence of a profitable
route. The test refuses a nonlocal chain or mismatched block. Do not
remove the local chain guards or deploy these experiments publicly.

[Base's current Foundry guidance](https://docs.base.org/sdks/base-anvil)
documents hardfork support. See REVIEW.md for observed results.

For bounded same-block two-size research, use
`npm run triangle:campaign -- WETH cbBTC 100,1000 77189766 0.05 1`.
Only the two declared distinct sizes run, sequentially. An in-memory exact
historical response cache reuses successful ABI response bytes only after
real block identity checks and never caches failed calls or chain metadata.
The whole campaign is limited to 280 origin reads, which may stop a sample
before completion; an unverified result is withheld. No cache survives an
invocation or applies to live quotes. This is a provider-load optimization,
not measured network speed.

A separate offline evidence verifier can inspect previously downloaded
Sourcify runtime metadata against a pinned observed bytecode hash:
`npm run morpho:verify-source -- <metadata.json> <observed-runtime-keccak256>`.
The actual stored runtime was matched to the historical observed hash,
including reported immutable/metadata transformations. This is not
an independent compiler rebuild, security audit, or successful loan.

Inspect the recorded historical triangle archive offline with
`npm run triangle:analyze -- docs/evidence/base-2026-12-30-triangle-result.json`.
It verifies exact quote continuity, coverage denominators, and archived
versus current diagnostic classification. A mismatch is surfaced, not
silently rewritten or ranked. The zero-fee column is counterfactual,
not a Morpho loan-availability assertion.

**Live triangle safety:** recent timestamps alone no longer qualify an
assessment. The final observed canonical block must match the entire
pinned block identity, including number and hash. If a later Base block
arrives (even within the same second), the live assessment is withheld.
Raw quote legs remain a historical investigation artifact. This does not
make the public endpoint suitable for real-time execution.

Base's official Denim migration retired Flashblocks and the prior WS
endpoints. The new pure canonical invalidation component handles ordered
block/log observations, sequence gaps, reorgs, transport loss and bounded
coalescing. Dirty pool hints only prioritize work; **every new head
invalidates all old quote amounts**, even with no events. No WS feed
or real-time throughput is established. The fixed historical test
`npm run canonical:observe` was predeclared and stopped at HTTP 429;
do not retry it automatically. A documented dedicated read provider
or owned node is needed for production-oriented low-latency validation.

The fixed-address **local-only** Morpho repayment probe exercises the
documented callback shape, exact fee-free principal repayment, retained
balances and zero remaining allowance in synthetic local EVM fixtures.
It does not execute a swap or prove an actual Morpho loan; any future
real-state disposable fork must independently recheck source/runtime
identity and use a local development account only.

### Modern venue research (separate compatibility track)

The Aerodrome/Velodrome migration launched Aero on October 22, 2026.
Official documentation states legacy liquidity pools remain accessible,
but emissions ended; the older five venue families are not comprehensive
current coverage. [Aero upgrade research](docs/AERO_UPGRADE_RESEARCH.md)
lists the new published Base deployments and explicitly unresolved quote
and factory interfaces. Do not copy restrictively licensed implementations
or assume compatibility of different Quoter generations.

Official Uniswap V2 Base factory and Router02 now have a strictly bounded
read-only adapter; its fixed historical compatibility experiment
`npm run v2:reference` is predeclared (native USDC 1,000 → WETH at block
77189766). It checks exact block, token precisions, router/factory identity,
factory pair discovery and one exact-input quote. It has not yet been run
against public chain data and is **not** added to the previous five-venue
campaign or executor registry. Do not run it to bypass the prior HTTP
429 cooldown or substitute any alternate public endpoint.

The optional fixed **local Morpho repayment fork harness** is intentionally
blocked without a dedicated archival read-only endpoint. It does not use
the default Base public endpoint, wallet, production signer, or arbitrary
transaction target. After a separately authorized provider is available
and its limits confirmed, the local operator may configure
`MORPHO_FORK_RPC_URL` privately in their shell,
`MORPHO_FORK_PROVIDER_CONFIRMATION=dedicated-archival-read-only`, and the
absolute pinned Anvil binary `ANVIL_PATH`. Do not paste provider credentials
in chat or commit them. Use `npm run morpho:fork-proof` with no arguments.
This would start an isolated loopback chain 31337, independently recheck
fixed archived block/chain/runtime/USDC facts, deploy only the pinned
probe compilation, perform one static no-op repayment check then one
local-only repayment transaction. It cannot trade or broadcast to Base.
No actual provider or fork repayment has yet been validated by this
specific harness; the default denial and offline evidence guards passed.

For the Aero venue-identity milestone see
[modern Aero runtime research](docs/AERO_UPGRADE_RESEARCH.md). Actual public
verifier runtime records were checked offline, and the separate eight-read
[historical Base identity comparison](docs/evidence/base-2026-12-30-aero-runtime-reference-result.json) matched all three declared runtimes. Quote semantics, exact input consumption, fee context and execution remain unverified. Provider limits in a matching JSON-RPC
error response now stop queued scanning, even when HTTP returned 200.

A **separate historical research profile** is available as
`npm run triangle:six-family -- WETH cbBTC 100 77189766 0.05 1`:
it adds documented Uniswap V2 discovery after a successful single actual
same-block compatibility quote. The expanded graph itself remains
fixture-tested only; the default five-family graph and execution
boundaries are unchanged. See [the pinned sample declaration](docs/evidence/base-2026-12-30-six-family-declaration.json).

The first six-family historical graph actually ran on Base. The offline
audit verified 32 completed paths (30 exact repeats of prior observations;
two additional V2 paths). All were gross-negative; no profit or
execution evidence. [Recorded sample](docs/evidence/base-2026-12-30-six-family-result.json).

The local dashboard's **Dynamic paths** section now presents the expanded
six-family sample separately from the original 81 quoted cycles. Expand the
comparison to inspect both newly observed Uniswap V2 paths, pool identifiers,
estimated costs, coverage and source hashes. The 30 exact repeats are not
counted as new paths. Reloading the archive does not request Base.

Run `npm run triangle:archive-benchmark` to validate and time the exact
recorded expanded and baseline archives offline, with no RPC. The
historical 123.214-second acquisition included at least 92.5 seconds
of configured serial pacing; the rest is not isolated network or
search latency. The offline replay measures completed evidence
validation only, not real-time path discovery or execution.

The next predeclared expanded-asset sample, WETH / wstETH at 1,000 USDC,
completed 21 distinct historical return paths. All were gross-negative;
the least-negative quote returned 696.676776 USDC. The full 152-read
receipt archive, coverage limits, and offline replay test are described
in [the evidence notes](docs/evidence/README.md#predeclared-weth--wsteth-historical-sample).
This is not an execution or a trading return.
The local dashboard shows this new sample separately under **Additional asset research**,
including all 21 exact ordered paths; the original 81-quote archive and the six-family
repeat-comparison denominators remain unchanged.

## Profitability research foundations

`npm run events:replay` replays the recorded canonical-event capture
attempt offline. That actual attempt returned HTTP 429 with no usable
logs: unavailable is not zero activity. The new bounded event cache
invalidates stale receipts and pending reads on every accepted head,
including empty event lists. No live event subscription is verified.

`npm run triangle:sizes -- 50000 docs/evidence/base-2026-12-30-triangle-result.json`
compares observed exact ordered paths at the two historical sizes with
a separate assumed 0.05 USDC margin. All ten comparable paths had worse
gross loss ratios at 1,000 versus 100 USDC; none had positive net.
39 other paths lacked a second successful size. No price interpolation
or executable candidate is created.

See [profitability research and evidence gates](docs/PROFITABILITY_RESEARCH.md).

### New venue identity studies

The fixed four-key Uniswap V4 historical read-only study and strict
storage/view replay are described in [actual identity evidence](docs/V4_HOOKLESS_IDENTITY_ACTUAL.md).
Four nonzero state observations are not quotes or active tradable depth.
The [Maverick V2 identity draft](docs/MAVERICK_V2_IDENTITY_DRAFT.md) has no
acquisition transport, and factory implementation remains unverified.
Neither is a live route or execution adapter.

The [actual V4 finite-size study](docs/V4_FINITE_SIZE_SIMULATION_ACTUAL.md)
reconciled 32 historical single-hop simulation replies in 16 fixed ordered
round trips, all gross-negative. See [Quoter identity](docs/V4_QUOTER_IDENTITY_ACTUAL.md)
and [frozen plan](docs/V4_FINITE_SIZE_SIMULATION_PLAN.md).
These are separate reverted model calls, not atomic settlement or live
profit opportunities.

A later [fixed historical V4 event census](docs/V4_EVENT_CENSUS_ACTUAL.md)
reconciled 100 ten-block ranges and returned one classified Swap across
four fixed keys. The event is caller accounting, not a verified fill
or profit signal; no quote or follow-up receipt was acquired.

### Address-qualified market discovery (historical research only)

The next selected Aero research scope is the
[fixed new/legacy token registry census](docs/AERO_TOKEN_REGISTRY_SCOPE.md)
and [independent source follow-up](docs/DEPTH_DISCOVERY_SOURCE_FOLLOWUP.md).
The two token addresses are never merged by symbol, even though migration
exists. Historical registration responses do not establish a pool's
liquidity, effective fee, swap behavior, executable quote or profit.
The narrow acquisition runner is not reachable from scan, watch, server
or candidate/execution entry points. Source-qualified Hydrex factory and
deployer identities remain a separate prospective venue; the documented
staging stats endpoint has not been assumed to be a free production API.

### Consolidated historical market and route research

See [batched Aero/Hydrex actual evidence and fee-aware quotes](docs/FAST_VENUE_BATCH_ACTUAL.md).
The combined study preserves fixed identity, returned activity,
raw state, semantic rejection and later variable-fee quote scopes.
The active CL/Hydrex and low-fee-control marginal comparisons are offline:
`node monitor/active-cl-hydrex-marginal.mjs --compare-lowfee`.
All new collectors are standalone reviewed research entry points, not
part of scanner, watch, server or execution/candidate admission. Do not
rerun recorded acquisition manifests or remove failed-attempt locks.
Conditional historical quotes, raw balances and marginal rate products
are not executable profit or proof of a fee, fill or security outcome.

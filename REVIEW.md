# Review checkpoint — 2026-12-30

Original reviewed commit: `7859a81b1e81b18239e140a1e1ae0c0f68d904dd`.

## What now works

- A dependency-installed, local read-only web app. Actual Base mainnet JSON-RPC queries pin the two independent swap quotes to the same block and validate the chain, block age/hash and token decimals. Both route directions use the first leg's actual output amount. The separate Aave V3 premium reference is read at the same block, but does not imply permission, liquidity or successful borrowing. Costs are not invented; estimates require explicit fee and gas assumptions.
- The new local-only settlement experiment is actual Solidity/EVM execution. It uses a mocked lender and adapters, an owner-only initiation, one expected callback, fixed assets/adapters, min-return and min-profit bounds, bounded deadline and premium, exact balance accounting, repayment before profit, and reset allowances. The constructor rejects nonlocal chain IDs. This is not a live Aave or DEX adapter.
- Root npm start and scan no longer start a wallet-enabled legacy bot. Root deployment/integration scripts deliberately fail closed. Existing legacy source is untouched except for the root configuration and documentation. The local deployment tooling has no live networks or private-key configuration.

## Evidence

| Check | Actual result |
|---|---|
| Lockfile install | `npm ci --ignore-scripts` succeeded with a writable npm cache; earlier default cache failed because the environment was read-only. |
| Monitor tests | 7 passed: historical log persistence/reopen and invalid-row rejection, precision, route input and same-block correctness, wrong-chain/stale/reorg refusal, unavailable quote, RPC method/response rejection, loopback HTTP. |
| Local EVM tests | 8 passed: exact repayment/profit and retained balances, loss rollback, authorization, fee/deadline/pause, slippage/mismatch/missing repayment, reverse direction, duplicate callback rejection, recovery permissions. |
| Build | Syntax checks and local Solidity compile passed. |
| Retained Solidity | Original 53 files compiled successfully; full tree also compiles with local research additions. |
| Historical test suite | 0 passed, 16 failed in the old FlashLoanArbitrage suite. Its test fixture calls the current eight-argument constructor with three arguments. Not silently counted as green. |
| Real browser | Chromium at 390×844 and 1440×900, both actually rendered live read-only quotes with correct unknown-cost state and no horizontal overflow/page exception. Initial consecutive public-RPC request failed; subsequent spaced scans worked. |
| Mainnet sample | At Base block 77,173,331, 1,000 USDC independently quoted round-trips returned 994.027784 and 988.321750 USDC respectively (gross −5.972216 and −11.678250). Observed Aave V3 fee reference 5 bps. Gas not assessed, net withheld. Sample only, not current advice. |
| Deployment, live trading, audited profitability | Not performed or established. |

Tests use deterministic local fixtures where appropriate; public market quotes and browser interactions above are actual execution with real read-only market inputs. No private key, wallet, funds, transaction broadcast or production deployment used.

## Why the historical executor stays disabled

The repository contains two divergent flash-loan contracts, legacy and newer bot paths, inconsistent ABI and constructor/deployment configuration, and separate dashboards. The original deployment path includes placeholder protocol addresses. Callback trust, exact same-asset repayment, slippage, accounting and live adapter compatibility need independent review. Merely compiling is not proof that money-handling code is correct. No production fix is claimed for the historical executor.

## Next implementation gates

1. Extend the verified public ABI/chain adapter registry with more *independently validated* routes, improved health/rate-limit controls, and a real fee/gas pipeline. The read-only watcher now persists bounded timestamped public observations. Avoid unsupported claims from stale/off-chain price estimates.
2. Build a single conservative executor using real, documented venue adapter interfaces; verify protocol/asset/liquidity and fee at the selected state. Exercise exact fork-state atomic simulation before testnet.
3. Independent smart-contract security review, paid/unpaid cost measurements, slippage/MEV/latency analysis, and a separately approved isolated testnet pilot.
4. Only after those gates consider a live signer and real funds. The present dashboard does not request them.

The original frontend and ancillary AI/monitoring modules remain in source as historical prototypes; they are not part of the supported review entry point.

## Follow-up: actual watcher and history

The local watcher recorded two actual successful Base snapshots on distinct
blocks 77,174,424 and 77,174,612, then stopped cleanly (exit 0). No transaction
or signer was used. Historical records are bounded, local, ignored by Git,
and contain only public quote observations, not credentials or wallet data.
An additional history test passes, for seven monitor tests plus eight EVM
tests (15 passing). Historical performance is not an execution backtest.

A subsequent actual scan recorded block 77,174,809 and released the exclusive
writer lock on graceful termination. The local history endpoint and mobile
browser retained the first two recorded snapshots after a page reload;
the fresh scan queried block 77,174,696. History is kept distinct from
current quotes. No recorded data was committed.

## Actual pinned Base fork protocol proof

An attempted older Hardhat fork failed on the current Base hardfork
activation history rather than a contract assertion. The current official
[Base tooling guidance](https://docs.base.org/sdks/base-anvil) recommends
Foundry v1.9.0+ for Denim. The official Foundry v1.9.0 Linux archive was
downloaded and matched the publisher release SHA-256
`8d17599b42e3139f1a9c171be3798c4ed8e743ae17b84cc3435e57bf2a51ae99`.
No external tool binary is committed.

The disposable Anvil fork was pinned at actual Base block **77,174,809**,
with local chain ID 31337. Actual Aave V3 data-provider calls confirmed
USDC flash loans enabled, reserve not paused, fee 5 bps. The real
Uniswap and Aerodrome router adapters were deployed exclusively to the
local fork, fixed to the verified pair and addresses. Both real swap
directions were rejected at the second router's minimum-output guard:
gross quoted returns 994.037773 and 988.318419 USDC against 1,000 USDC
principal and 0.5 USDC lender premium. No retained balances or lender
allowance changed after the failed calls.

A separate real Aave lender repayment probe used local development ETH
to acquire the USDC premium through the real Uniswap router on forked
state. It borrowed **1,000 USDC**, repaid **1,000.5 USDC**, local receipt
status 1, zero remaining probe balance/allowance, and only 0.5 USDC
deducted from the local development account. This proves actual callback
and lender repayment on that pinned state, not a profitable arbitrage.
All deploys and transactions were local to the disposable fork. The local
guard refuses any nonlocal chain. No live wallet, funding, broadcast,
mainnet gas cost or signed public release verified. Real profitable-path
simulation, current liquidity/gas, additional venues, independent
security review and any external deployment remain separate gates.

## Modernization checkpoint — December 30 follow-up

The original objective is unchanged: identify real cross-venue opportunities,
account for cost and execution uncertainty, and reject unprofitable paths.
No new live execution path was enabled. This pass is a further review
checkpoint, not a release for trading.

### Concrete fixes and verification

- **Dependency hygiene.** Pin maintained Ethers 6.18.0, Axios 1.23.0,
  ws 8.23.4, and OpenZeppelin 4.9.6. Root registry audit findings fell
  from 137 to 78 (critical 22 to 8); residual historical toolchain and
  alternative frontends are not production-safe. The new separate monitor
  lock installs nine packages and had zero reported npm advisories at
  the recorded audit time. This is not a security certification.
  A fresh root install first hit corrupted network tarball responses, then
  succeeded offline using the separately verified dependency cache; no
  integrity bypass. See docs/DEPENDENCY_AUDIT.md.
- **Legacy reconciliation.** The unmodified old test still calls a
  three-argument constructor with an eight-argument ABI. All 16 fail at
  that boundary; the original is intentionally retained behind
  test:legacy:baseline. A new 16-test local characterization verifies
  current actual behavior, including documented adverse behavior
  (unsupported path map, risk limits, untrusted recorder). It does not
  assert legacy flash-loan execution or repair the unsafe historical
  callbacks. See docs/LEGACY_CONTRACT_CHARACTERIZATION.md.
- **Settlement correctness.** Four actual EVM regressions showed that
  successful token-return values alone could underpay profit, debit retained
  funds, or leave swap or router allowances intact. Added exact recipient
  balance, retained balance and allowance postconditions. All eight original
  local cases plus five new local cases pass; the four adverse RED cases
  now revert. Trusted fixed token and adapter contracts remain assumptions.
- **Data integrity.** Reproduced history allowing inconsistent gross
  amounts, then required fixed directions, exact integer arithmetic,
  canonical source/time/availability and output precision. The three
  prior real watcher records remain readable; malformed retained entries
  are withheld. Bounded actual response streaming and declared-size checks
  fix unbounded buffering, and negative/malformed direct cost inputs are
  rejected. No unsupported RPC send/sign method exposed.
- **Owner interface.** Redesigned the existing dashboard with explicit
  source/block and frozen scan assumptions, distinct history, input validation,
  single in-flight scan, loading/partial/error recovery, keyboard focus
  and responsive controls. Actual Chromium interactions at 320, 390,
  768 and 1440 pixels passed (deterministic scanner fixtures using
  actual local server assets and history endpoint); separate actual prior
  watcher records were inspected at 390 and 1440. No simulated quote
  is shown in ordinary operation.

### Actual market and fee observations

Machine-readable public evidence: docs/evidence/README.md and the four
corresponding small JSON observations. The preselected historical blocks
77,174,000 / 77,174,500 / 77,175,000 provided six quotes at 1,000 USDC,
all negative before gas or lender premium. The bounded route explorer
at block 77,188,583 verified all four fee-tier pool registrations;
all eight directions returned usable independent quotes with 23 total RPC
requests and 13 distinct quote legs. Gross spreads at 1,000 USDC:

| Uniswap fee tier | Uniswap → Aerodrome | Aerodrome → Uniswap |
|---|---:|---:|
| 0.01% | −7.867835 | −9.891541 |
| 0.05% | −7.542692 | −10.094735 |
| 0.30% | −7.536764 | −15.008411 |
| 1.00% | −10.487805 | −27.683480 |

Observed Aave premium reference 5 bps; conservative estimated fee 0.50 USDC.
The independent hardened live scanner then succeeded at block 77,189,219:
gross −7.352172 / −10.283566 USDC. An earlier public RPC request failed
under contention, which is surfaced as unavailable. No positive result
or actual profitable route was found in these selected samples.

The separate cost command read the historical Base fee oracle and Aave
WETH/USDC oracle ratio at block 77,174,809. For explicitly assumed
350,000 gas, 1,000,000 wei/gas priority and 512 unsigned bytes, the
indicative fee is 2,108,852,568,598 wei (0.003321 USDC reference value).
This is an example assumption, not measured candidate gas or executable
price. The separate public receipt observer was exercised on an ordinary
historical transaction; its gas is not a strategy cost. Unknown components
withhold aggregate and net estimates. See docs/ECONOMICS.md.

### Final integrated checks

| Verification | Result |
|---|---|
| Root fresh install from verified cache | Pass |
| Standalone monitor install, 9 dependencies | Pass |
| Root automated suite | 33 Node + 13 local EVM + 16 truthful legacy characterization = 62 |
| Independently installed standalone monitor tests | 33/33, same tests, not counted twice |
| Build, full forced Solidity compilation | Pass; 59 Solidity files and 80 artifact types |
| Four actual browser viewports | Pass, scanner fixtures explicitly labeled |
| Current read-only Base quote | Pass, both routes negative; separate actual 390px browser scan returned HTTP 200 and withheld net cost |
| Historical replay, route explorer, cost evidence | Actual public protocol queries, not trades |
| Integrated pinned Base fork | Actual Aave lender repayment and both loss-route rejections repeated with updated dependencies/guards |
| Public trade, security audit, real profitability | Not established; no wallet, funds or public deployment |

The current fork used the checksummed official Foundry 1.9.0 binary on
local 31337 at block 77,174,809: actual Aave principal 1,000 USDC plus
0.50 USDC repaid (separate lender-only probe), both real router loss
routes rejected at their output guards, no retained balances or lender
allowances altered by rejected calls. No positive real-state atomic
arbitrage is yet demonstrated. A local fork and the new arithmetic
guards do not guarantee that a public failed transaction would be free;
gas, changing state, slippage and MEV can still cause loss.

The next high-value milestone is evidence-led opportunity discovery
across more documented venues/pairs and trade sizes, then exact fork
atomic simulation of preselected *positive* historical candidates with
measured execution gas/serialization, independent contract/security
review, and only then a separately authorized limited test environment.
Blood remains an experimental language candidate for isolated off-chain
pure calculations, not financial execution or a rewrite.

## Expanded venue and historical campaign checkpoint (December 30, 11:23 UTC)

The discovery layer now supports native USDC principal against WETH, cbBTC,
EURC and USDbC, using five documented fixed venue families. Uniswap V3
(4 standard fees), Aerodrome classic (stable and volatile), initial Aerodrome
Slipstream V1 (5 tick spacings), PancakeSwap V3 (4 Pancake-specific fees) and
Sushi V3 (4 bounded fees) discover actual factory pool records at the same
block. Venue-specific official factory/quoter ABIs and primary source links
are in monitor/venues. Unknown pools or malformed/partial-clamp quotes
are unavailable, not zero. Same-pool alias records are withheld.

The matrix is a bounded **shortlist**, not exhaustive path optimization:
it attempts every registered pool's buy leg, ranks actual raw output, then
for each selling pool quotes exactly the highest observed first-leg amount
from a distinct pool. It preserves returned-asset units, both quote-leg
identities, source, and block, refuses drift and reserves the final block
identity read within its 130 RPC call budget. Each pair accepts at most two
distinct amounts; a historical campaign retains all predeclared samples,
including failed or partially unavailable samples, and has no automatic
retry. Explicit costs do not become measured execution costs.

Actual historical campaign: four pairs, 100 and 1,000 USDC each, on exactly
Base block 77,189,766 (hash recorded), with 0.05 USDC **assumed** gas reserve.
The declaration was frozen before any query; canonical ordered declaration
SHA-256 2cab567eea70754e465fb2dd147c762e800a51c3bbaf34d7d6754d974eda14cc.
400 read-only RPC requests, 11:19:48–11:22:46 UTC. All eight pair/amount states
had some quote coverage.

| Intermediate | Complete/partial sample | Quote rows | Unavailable rows |
|---|---|---:|---:|
| WETH | complete | 38 | 0 |
| cbBTC | partial | 21 | 9 |
| EURC | partial | 18 | 12 |
| USDbC | partial | 22 | 8 |
| Total | one complete / three partial | 99 | 29 |

All 99 quoted gross spreads were negative (not merely negative after
fees). No estimated positive candidate was detected. Aave V3 USDC was
observed active, unpaused and flash-enabled at the block; premium reference
5 bps and conservative same-block liquidity cap 20,776,327.746619 USDC
(minimum of virtual reserve, actual underlying at aUSDC, and aUSDC supply).
This is not approval of a future loan or execution. Full actual report in
docs/evidence/base-2026-12-30-matrix-result.json, SHA and input evidence
in docs/evidence/README.md. Independent offline replay of the saved result
through the final campaign validator produced the same coverage.

Candidate gate: pure exact-integer classification checks native USDC
principal, fixed intermediate, distinct registered pool IDs, exact
two-leg amount and block continuity, premium ceiling, explicit positive
gas reserve and known adequate active lender cap. Historical estimates
are a separate status, never executable. For an actual archived negative
row, the new positive candidate fork CLI was exercised without any public
network or subprocess action and correctly refused to accept that row.

New local-only fixed-pair variants support the five venue families'
documented router ABIs, distinct expected factory pool registration,
immutable asset/fee/tick parameters, local-chain guard, exact consumed and
received token deltas, retained balances and approval cleanup. The original
fixed adapters and executor remain intact. The local positive candidate
harness requires explicit sample/route, independently checked historical
public block identity, pinned Anvil, exact local pool registrations, real
Aave preflight, static execution, realized USDC settlement and local receipt.
It was NOT used for a positive real-state trade because no such candidate
was found. It only permits disposable chain 31337 and is not production
trading software.

Verification of integrated code: 104 Node tests, 49 local EVM tests
(including the synthetic cbBTC adapter composition), 16 honest legacy
characterizations, total 169; all passed. Build and compile checks pass.
Local adapter fixtures use synthetic bytecode on explicitly empty
non-fork chain 31337; they are not real pool execution proof. Existing
review branch remains the only supported research workflow. Main and
public deployments untouched. Actual atomic positive profitability,
measured candidate gas/fees, an independent security audit and any
separate authorization for a funded deployment remain unverified.

An additional experimental negative-matrix fork trace was attempted
for four WETH loss routes on the pinned campaign block. It was interrupted
after approximately four minutes without a diagnostic or trace result,
so expanded real router execution/rejection was **not verified** in this
run. The unverified trace harness is not included in the supported
repository workflow. This does not change the earlier independently
verified Aave/Uniswap/Aerodrome fork proof; it also does not substitute
for real integration testing on the three newly documented venue families.

## Dynamic three-leg graph research — founder follow-up

The founder asked explicitly for dynamic trading paths. The new triangle
engine discovers actual registered pools on all three edges of a selected
three-asset subgraph (native USDC and any two distinct approved
intermediates: WETH, cbBTC, EURC or USDbC), across the existing five fixed
venue families. It searches both oriented cycles, measures each exact
first-leg output, retains a bounded beam of best raw amounts at each
intermediate, and quotes full return paths to the principal asset.
Venue sequence is dynamic, and distinct pool identity is enforced; no
arbitrary token, target, repeated pool, or transaction calldata comes
from the user. The search is amount-dependent, so neither spot-price
multiplication nor a hardcoded nominal exchange rate establishes profit.

The bounded graph records possible registered combinations, beam-pruned
unsearched paths, paths blocked by failed quote legs, actual attempted
closures, completed exact-input quotes, and unavailable routes. Default
beam width 1, optional width 2 with max 190 quote attempts and 280 total
public read calls. Exact block and real fresh-head checks have reserved
read budgets and are repeated after the search. The three-leg gate binds
all pool records to the same block/hash/time, exact ordered token and
raw-unit flow, Aave premium rounding and sufficient observed reserve,
explicit gas reserve and non-executability. Historical positive estimates
are distinct from current opportunities.

### Actual predeclared triangular measurements

Declaration was frozen before RPC with file SHA-256
b3efa7f35b7812cbd3eb268008af2dd33bd218354b6e924c89ddca0dfd992683.
Same historical Base block 77,189,766 as the two-leg campaign, assumed
0.05 USDC gas reserve, width 1. All three requested samples are retained
in docs/evidence/base-2026-12-30-triangle-result.json even when unavailable.

| Intermediates | Principal | Registered simple cycles | Attempted closures | Actual completed quotes | Best gross / estimated net (USDC) |
|---|---:|---:|---:|---:|---:|
| WETH, cbBTC | 100 | 8,550 | 34 | 30 | -0.025354 / -0.125354 |
| WETH, cbBTC | 1,000 | 8,550 | 34 | 29 | -0.669552 / -1.219552 |
| EURC, USDbC | 1,000 | unknown | unavailable | 0 | unavailable |

Each of the two completed public reads used 176 requests and took about
78 seconds; 49 pools registered on the chosen subgraph. All 59 completed
three-leg gross spreads were negative. The other predeclared sample
failed with public RPC unreachable/timeout and was NOT retried or
fabricated. These are actual public independent quotes, not an exhaustive
engine, atomic transaction simulation, trading performance or strategy
returns. All 59 archived candidate rows were separately reclassified
offline from exact recorded quote flows and same-block evidence. The
public endpoint and current serial quote latency do not establish a
usable real-time trading system.

### Local-only variable path settlement research

The new LocalMultiHopArbitrage contract selects three linked registry
entries at runtime from a sealed local-only approved registry, rather
than accepting arbitrary call targets or runtime calldata. Only USDC
principal and two distinct fixed intermediate tokens; three distinct
adapter/pool bindings, lender/code/request checks, exact each-leg
balance and raw amount conservation, retained balances, premium/deadline,
payout and cleared allowance checks; all failures atomically revert.
This new contract is exercised using **synthetic non-fork local EVM**
fixtures, including alternate/reverse approved paths. Actual
cross-intermediate router adapters, production signer, profitable actual
atomic simulation, execution-specific gas and independent security
review are not established. Existing verified fixed two-leg research
contracts and historical records unchanged.

Verification: 131 Node tests (previous 104 + 27 dynamic graph/gate/integration
tests), 60 local EVM tests (previous 49 + 11 new multihop tests), 16 legacy
characterizations = 207 distinct passing automated tests. Build and
local compile passed. No public transaction, funds, or deployment.
The next valuable work is narrower faster exact quote acquisition,
broader token-subgraph/amount/time sampling without silently dropping
failed samples, and actual positive candidate execution in a disposable
fork only if supported by the gate and fixed compatible adapters.

## Bounded triangle read scheduling (incremental research)

A single scheduler reserves RPC calls synchronously, protects the two final
canonical-block/head checks, admits only fixed read methods and exact-block
eth_call parameters, and caps concurrent reads. Discovery and exact quote
stages retain deterministic registry order; neither starts the next hop
before all candidate outputs in the previous hop resolve. Repeated exact
quote requests share an in-flight promise. An HTTP 429 or 503, or two
transport failures, stops the scan (including final verification) instead
of retrying or publishing partially unverified evidence.

The public endpoint remains serial, with a conservative self-imposed
500 ms post-completion delay. Base describes the endpoint as rate limited
and unsuitable for production, without publishing a numeric allowance:
[connection docs](https://docs.base.org/get-started/connect-to-base),
[rate-limit notice](https://status.base.org/incidents/jrs0dpj60tqz).
Optional two-worker mode for a separately configured provider preserves
the 280-request budget and a global start delay. It is not authorized by
that documentation and is not an actual public-provider throughput
benchmark. Offline tests establish ordering, exact amount parity,
concurrency and budget limits, and circuit behavior; the same
historical sample is separately replayed with the public safe serial pace.

Reproduced the first previously declared historical triangle sample on
the actual Base public endpoint, 176 reads, 30 completed and 14 failed
quote attempts. All 44 route rows (including failures), pool identifiers,
exact raw amounts, coverage, loan reference and block metadata matched
the archived baseline. The new observed head correctly differs. Baseline
78.320 seconds (300 ms post-completion) vs replay 109.349 seconds (500 ms):
this is a reproducibility proof and **not** a speedup. It adds zero
independent market observations to the earlier 59 completed quotes.
See docs/evidence/base-2026-12-30-scheduler-{declaration,result}.json.

### Separately sourced lower-fee lender and broader triangle candidates

Actual Morpho reference read: the documented Base singleton had nonempty
runtime bytecode (recorded keccak256) and 145,905,358.684755 native USDC
token balance at the same historical block 77189766. The seven fixed
reads completed with final block identity and current head rechecks.
Official Morpho contract documentation and source specify a zero flash
fee, but no audited identification of the deployed bytecode, callable
loan amount, local callback implementation, swap, or payout is established.
It is intentionally a distinct, non-executable balance reference,
not an Aave candidate or an availability guarantee. See
docs/evidence/base-2026-12-30-morpho-reference.json and the official sources
included. All prior studied gross losses remain losses even with a
hypothetical zero fee.

Triangle-only research expands the fixed candidate token registry by
five documented identities: cbETH, wstETH, rETH, bridged DAI and bridged
USDT (not USDT0 or a claim of Tether-native issuance). Their sources are
encoded beside the expected contract precisions in monitor/triangle-assets.mjs.
Every scan checks actual decimals at the target block; no claim of
liquidity or profitable path is made. The prior fixed two-leg registry
and local settlement approvals remain unchanged. Additional assets
and venue migration (including legacy Aerodrome pools) require actual
block-pinned observations before any advancement.

An independent offline comparison of the actual pinned Morpho runtime
hash against Sourcify's stored verification metadata found an exact hash
and transformed-byte equality. The source verification classification is
**match**, not exact_match; two immutable transformations and the CBOR
metadata difference were applied to stored recompilation bytes. The
verified source flashLoan body transfers principal and pulls exactly
principal after the callback, without a premium calculation. This
corroborates the documented fee policy for the matched code; not an
independent compilation, audit, available-loan guarantee or proof of
successful execution. The live read-only command intentionally keeps
its identityVerified flag false, since it does not retrieve or verify
Sourcify metadata itself. Separate offline verification evidence:
docs/evidence/MORPHO_SOURCIFY_RUNTIME.json and
monitor/verify-morpho-source.mjs.

### Two-size historical cache (software proof only)

Invocation-local cache keyed by pinned block hash, exact target and calldata;
bounded entries, bytes, scopes, and logical reads. The cache promotes
successful response bytes across samples only after the initial and final
canonical checks and caller acceptance. Chain/head/target metadata always
reaches the original endpoint; malformed/failing responses are never cached.
A block or response conflict poisons the cache and withholds any earlier
result in the same campaign. The two-size CLI has a global 280-origin-read
cap, serial public pacing, no retries or live cache. An integrated
synthetic market fixture preserved the exact routes, coverage and discovery
while reducing origin reads. Actual provider savings and speed remain
unmeasured; the prior live historical replay was serial and uncached.
The new token research set is predeclared in
docs/evidence/base-2026-12-30-expanded-triangle-declaration.json, with
one graph per nonoverlapping pass, not yet sampled.

A full-suite run initially caught a timing issue under load: the scheduler
recorded a start before a separate scheduled microtask could execute.
It now records immediately before actual RPC invocation; the unchanged
post-completion serial pacing was used in the recorded actual replay.
The timing regression and full-suite tests were rerun without weakening
expectations. The first build/test attempt also encountered read-only
Hardhat XDG directories; redirecting XDG config, cache, data and state to
an isolated writable directory recovered the existing checks.

Integrated verification for this checkpoint: 179 Node tests (48 new),
60 local EVM tests and 16 legacy characterizations, 255 distinct passing
checks. Build/local compile passed. No public transaction, funds, signer,
deployment, actual new asset liquidity claim, or positive atomic settlement.

## Expanded graph, canonical head correction and Morpho repayment research

First predeclared expanded sample, WETH/cbETH, 1,000 native USDC,
block 77189766 with same block hash and explicit 0.05 USDC gas reserve,
beam width one. Actual public Base reads: 156 requests, 101.535 seconds,
39 registered pools, 3,648 possible registered cycles. 2,682 pruned,
939 blocked before closure, 27 closure attempts (22 completed, 5 failed).
There were 11 failed quote attempts across all three hop stages.

**Reproduced defect:** the expanded market registry accepted the five
new documented assets, but the triangle arithmetic gate still had
only the original four addresses. All 22 actual complete quote rows
were correctly non-executable but incorrectly withheld with
invalid_triangle_intermediates. The original raw report is kept unchanged,
including the erroneous classifications, in the separate recorded
evidence. The fixed gate now uses the same triangle-only registry; no
two-leg or settlement allowlist widening. The new explicit historical
fixture failed on the old gate and passed after correction, plus actual
market-to-gate fixture with cbETH.

Offline exact reclassification of the original 22 completed quotes,
using the recorded final observation time and same-block factory
registration, found all 22 non-positive after-cost estimates. Best
gross −167.222091 USDC, best after observed Aave fee and supplied reserve
−167.772091 USDC; counterfactual zero fee but same reserve −167.272091
USDC. No positive result; no quote amounts or original classifications
were overwritten or repeated over RPC. Combined with earlier 59,
81 distinct completed historical triangle quotes across three completed
samples at this fixed block are gross negative; one previously declared
different graph failed, and three new expanded subgraphs remain unobserved.
This is not an exhaustive search or a conclusion that arbitrage never exists.

The offline archive analyzer independently checked the 59 original
quotes, 17,100 possible cycles, 14,529 pruned, 2,503 blocked before closing,
9 failed closures, and one unavailable report. It preserves the new
sample's 22 original/current gate mismatches separately, refuses to rank
those rows as original outputs, and detects malformed evidence and
coverage. The root explicitly preserved and verified the offline
correction in docs/evidence/base-2026-12-30-expanded-triangle-0-result.json.

### Canonical 200 ms blocks, not retired Flashblocks

Official [Base Denim migration guide](https://docs.base.org/upgrades/denim/migrate-from-flashblocks)
describes canonical 200 ms blocks replacing Flashblocks from November 5,
2026 and former Flashblocks WS endpoints shutting down November 19.
[Subscriptions](https://docs.base.org/base-chain/api-reference/ethereum-json-rpc-api/eth_subscribe)
require a WebSocket-capable provider or own node; public Base HTTP-only
does not provide that connection. [Log query docs](https://docs.base.org/base-chain/api-reference/ethereum-json-rpc-api/eth_getLogs)
support address filters and exact block hash. No pending/preconfirmation
RPC or transaction subscription is introduced.

Red/green test proved a live triangle previously accepted an estimate
with no observed final head; now the observed head is mandatory and any
head advancement withholds live assessment even if timestamp is the same
whole second. Number/hash/time are compared, not timestamps alone.
Report explicitly exposes head lag and withheld status. The legacy
two-leg read-only gate remains unchanged, and neither gate is execution.

Pure bounded canonical event invalidation tracks contiguous headers and
ordered filtered logs, detects reorg, conflicting duplicate, gap,
transport loss, removed/malformed log and capacity limits, and requires
explicit re-anchor. A new head invalidates every quote key even when
there are no observed events; dirty addresses can prioritize but not
authorize reused prices. Same-block reanchor changes generation, so
pre-disconnect keys remain invalid. No current WS stream or actual
fast quote acquisition established.

A predeclared small nine-read maximum historical canonical log
observation (prior fixed graph 39 watched pools; two contiguous blocks)
was attempted on the public Base endpoint after the actual expanded
sample. It returned HTTP 429; the command stopped on the first error,
no retry, no result or inferred absence of events. No further public
RPC was attempted on this engineering pass. Source-only and local
fixture coverage passes; actual log-event pipeline is unverified.
See docs/evidence/base-2026-12-30-canonical-log-{declaration,result}.json.
A dedicated read provider or own node with verified limits is a real
prerequisite for production-latency experiments; do not evade rate limits.

### Morpho principal-only local prototype

Fixed documented Base addresses, contract and runtime chain 31337
guards, exact callback lender/active request/nonce, exact incoming and
outgoing principal, preserved probe/lender/owner token balances,
exact approval consumed to zero, atomic failure on wrong or missing
callback, replay, altered terms, short or excess delivery, fee attempt
or remaining allowance. Dedicated mock at fixed local addresses verifies
repayment without a swap or owner funds. Code-hash capture is an
additional within-run boundary, not proof of deployed source identity.
Actual Morpho fork repayment, actual route-specific settlement, measured
Base fee and real profitable execution are not demonstrated.

Integrated checkpoint verification: 204 Node tests (25 new), 69 local EVM
tests (9 new), 16 legacy characterizations = **289 distinct passed tests**.
Build compiled two newly integrated Solidity source files and syntax
validation passed. The contributor also ran a separate synthetic non-fork
wrong-chain deployment rejection; not double counted. No funds, external
signer, real loan, public/testnet transaction or deployment.

## Historical dynamic-path review and modern venue compatibility

The local dashboard now reads a fixed SHA-256-bound archive summary via
GET /api/triangle-review. No new market reads are initiated by this
section. It independently validates archive closure counts and actual
raw amounts; the 22 expanded-sample original/current gate mismatches
are shown as offline reclassification, not treated as original output.
Four recorded samples remain visible (three observed partial searches,
one unavailable report), 81 complete exact gross quotes and zero
gross-positive. Each observed sample shows the best quoted token order,
venue order and optional exact pool identifiers, best gross/net and
explicit hypothetical zero-fee after supplied gas reserve. Unavailable
sample fields remain unavailable. Actual local HTTP test served the
archive with no market calls, and Chromium 390×844 and 1440×900 verified
the 81/0 rollup, actual best route details, corrected negative net,
unavailable report, expandable coverage, reload, no overflow, no
external calls and no scan invocation. Existing fixed-pair scanner and
watch history remain. This is an actual archived evidence dashboard,
not dynamic live trading or a synthetic price fixture.

Public provider HTTP 429 motivated a RED/GREEN regression: the generic
read-only RPC transport previously made additional calls after a 429.
Now one process-lifetime transport stops on 429/503 (or two transport
failures), dashboard scan clicks do not reset that circuit, and ongoing
watcher stops on rate/service/transport failure instead of looping.
The offline review remains available. No public read, retry or quota
evasion in this pass.

Verified official primary-source research on Aero migration October 22,
2026 found old Aerodrome liquidity pools remain live but emissions
ended; the original five-family registry is therefore incomplete,
not evidence that every legacy pool is invalid. New Aero factory and
Metaquoter addresses and documented signatures retained in
docs/AERO_UPGRADE_RESEARCH.md and public Sourcify ABI metadata reference.
The three public verification records are runtime `match`, not
`exact_match`. Exact new Basic getPool and direct quote ABIs established,
but separate consumed-input proof, caller-sensitive fee semantics,
exact runtime identity and applicable license remain unresolved.
No Aero implementation source copied, no execution approval.

Added Uniswap V2 read-only factory/router compatibility adapter from
official Base deployments (distinct from existing V3), strict fixed
approved-address registry, exact ABI result and caller-pinned descriptor
binding. New fixed-reference CLI checks router factory identity, token
precision, exact predeclared block and one USDC→WETH quote if registered.
This small future observation has not been remotely run; no claimed
liquidity or profit and no changes to the original five-venue triangular
campaign or execution allowlist. Predeclared research:
docs/evidence/base-2026-12-30-uniswap-v2-reference-declaration.json.

### Fixed dedicated-provider-only Morpho fork harness

A separate opt-in CLI ties the archived Morpho read and Sourcify match to
exact fixed file hashes, block/hash/time, token balance, published source
runtime hash and pinned previously compiled local repayment-probe artifact.
It refuses shared public/default endpoint, unsupported URL/credential
options or missing explicit dedicated archival read-only attestation.
The URL/attestation alone cannot prove service limits or provider quality.
It revalidates exact independent archival header/code/USDC reads before
any local deployment, checks copied pinned Anvil binary, spawns only
fixed loopback port 38548 chain 31337 with isolated environment, verifies
Linux listener ownership and canonical pinned local state. The fixed
creation/runtime template and four immutable codehash words are checked;
local transport permits only intended transaction destinations,
one deployment and one exact 1,000 USDC no-op repayment send after static
check. No external signer/key, arbitrary calldata target, swaps or public
broadcast. Receipt validation checks exact event, transfers, balances,
nonce, allowance, gas and local chain. Offline validator tests and actual
CLI missing-provider refusal passed; no public RPC, fork, deployment,
loan or locally executed transaction on this pass. Actual Morpho fork
validation remains pending separate authorized dedicated read access.

Integrated verification: **313 distinct tests passed** (228 Node, including
24 new, 69 local EVM and 16 legacy characterizations); build and local
compile passed, no new Solidity changes. Actual archive-only browser
interaction checked 390px and 1440px widths, no public requests.
Public RPC cooldown preserved; no new chain queries on this pass.

### 2026-12-30 — current Aero runtime research and provider-limit regression

- Recovered the previously verified private tree `294a5fefc9fb401e8f08d60e4716f940aad3e3ce`
  from its exact GitHub blob changes following workspace recovery; local
  reconstructed tree matches. Main and the frozen previous quote archives
  were unchanged.
- Actual three HTTP 200 responses from the documented public Sourcify
  verifier endpoints, not Base RPC, provide runtime bytes and compilation
  metadata for the new Aero Metaquoter and Basic factories. All three
  verifier transformations reproduced the recorded stored runtime bytes;
  embedded official registry/implementation words agree with published
  deployment identities. Each runtime is classified match (not exact
  match); stable creation match missing. No independent compile or
  historical Base observed code hash yet.
- Added fixed 8-read historical runtime comparison and exact source-byte
  verification with declaration SHA-256
  `08f95f70f0c59abc5f429f6d40c03f6f1ff8f6912e4f80ce8a4031332056ebb0`.
  Actual metadata replay using a constructed transport/header passed
  3/3 matches; no external chain observation or quote was claimed.
- Independent RED regression of the EIP-1474 proposed limit code -32005
  (HTTP 200, matching JSON-RPC response ID) reproduced four failures
  and one pass in the old transport. See
  https://eips.ethereum.org/EIPS/eip-1474 (non-standard error code
  classification). GREEN actual local triangle entry with controlled
  response stops after six total requests (one limit); historical
  campaign stops at four origin reads and retains failed/not-attempted.
  Ordinary quote reverts and mismatched-ID errors remain distinct.
  Serial test verifies precisely one limit call; parallel controlled
  test confirms only two already-started requests can finish, with no
  new requests or final verification after the limit. The first whole
  suite exposed an invalid assumption that a parallel request could
  never start before a slow error response arrived (2 started vs 1);
  replaced the timing-dependent expectation with deterministic barriers
  exercising both serial and parallel guarantees. The product invariant
  was not weakened. Watcher and V2 reference recognize the typed stop.
- Final integrated `npm test`: 237 Node + 69 local EVM + 16 legacy
  characterization = 322 passing tests; build passed. No Base RPC,
  actual loan, public/testnet deployment, wallet or trade this pass.
  Previous rate-limited public campaign remains cooling down, first
  eligible routine observation after 13:20:01 UTC is the next scheduled
  13:45 UTC window. V2 fixed historical quote remains first; if the
  service limits again, stop further public queries until an authorized
  dedicated provider. No automatic alternative endpoint or retry.
  No positive observed trading path or independent security clearance.

### 2026-12-30 13:47 UTC — actual fixed V2 quote
After the provider cooldown, the single predeclared 10-read public
historical probe ran once against its fixed scope; no retries or alternative
endpoints. All 10 reads returned HTTP 200. Exact block and router binding
verified, and 1,000 USDC returned 0.631967451769279721 WETH in the
registered V2 pool. Observation source commit
7b7c1c01c52c915946845b56f0f36f4f964bb350 and original declaration hash
retained in docs/evidence/base-2026-12-30-uniswap-v2-reference-result.json
(SHA-256 dc2e033ace7e8c0517920b57f3b10de3daf08ed5e262b16083a743f046febb71).
Runtime 8.165 seconds for the bounded historical compatibility check,
not a real-time scan. Same-block archived best shortlisted WETH buy leg
(Pancake V3) returned 0.633245812242847853 WETH; new V2 quote was
20.1874 bps lower on this direction and size. No new triangle quote,
return leg, profitable or atomic route established. Earlier 81 triangle
observations and original five-family denominators unchanged.

Integrated the separate named historical-only `base-historical-six-family-v1`
profile with fixed router-factory binding per pinned block, explicit
registry and coverage, 20 slots per edge/60 total/200 quote attempt
limit, unchanged 280 logical read cap, exact chained amounts, and
historical-only candidate gate. Initial independent RED was missing
entry; GREEN 50/50 focused and compatibility tests. The new local
entry was independently exercised through a fixture transport using
all six real adapter modules, including all 60 slots, both V2 cycles,
malformed/wrong router binding, reorg/stale/regressed heads and default
profile rejection. These are not actual expanded market observations.
Original default graph and archive denominator untouched. The
predeclared next actual graph comparison is
docs/evidence/base-2026-12-30-six-family-declaration.json (SHA-256
319c18db3e737188d54e3e0a500936e0db7ace4defa907340e02c677dc418a0c).
Final integrated 243 Node +69 local EVM +16 legacy =328 distinct
passing checks; build passed. No contract/settlement or wallet changes,
no new public requests beyond the 10 actual V2 reference reads. No
profitable route or production execution.

### 2026-12-30 14:19 UTC — actual first six-family historical graph

Ran the frozen 100 USDC WETH/cbBTC sample exactly once at block 77,189,766
and declared hash, width 1, 500 ms serial pacing, 0.05 USDC gas reserve
assumption. 186 actual HTTP 200 reads in 123.214 seconds, no retries.
The [compact actual result](docs/evidence/base-2026-12-30-six-family-result.json)
SHA-256 cf800fc31ab9735fe125bfc387e40511794628bdff726ea3cbfe36d997cd0701
is numerically and structurally identical to raw recorded JSON SHA-256
ee90e0bda7953c1bbbc42694b372bdb90e4136267f2e4e9f109bc1b46924735f.
The offline analyzer's normalized output independently matches across raw
and compact serialization (only input source hash differs).

52 registered pools, 8 unavailable, zero discovery failures; 10,240
possible simple cycles, 8,816 pruned, 1,388 blocked before closure,
36 attempted closures, 32 completed, 4 failed closures; 104 logical
quote attempts and 14 failed quote attempts. Overall partial, not
exhaustive. Of the 32 completed quotes, 30 exactly repeat the original
same-block/size ordered pool paths and raw flows, zero same-path flow
differences, two previously unobserved paths include V2. These are
additional observed paths relative to an incomplete old beam search, not
new market opportunities or a new sample time.

All 32 lose value before fees; best gross −0.025354 USDC,
after observed Aave fee and assumed gas reserve −0.125354 USDC;
zero-loan-fee counterfactual still −0.075354 USDC. Two additional V2
closures gross −7.022567 and −0.614146 USDC, respectively. Old 81
completed triangle quotes remain preserved; only two additional path
observations, not 32 new market observations.

New separate `npm run triangle:six-family:analyze -- docs/evidence/base-2026-12-30-six-family-result.json docs/evidence/base-2026-12-30-triangle-result.json`
validates named registry/factory binding, exact flow and per-permutation
coverage, historical provenance and categorical repeated vs previously
unobserved path counts. Old default archive analysis explicitly rejects
named profile evidence (old data/denominator unchanged). Conflict
suspends rankings. Independent 12/12 focused/legacy tests passed;
integrated 248 Node +69 local EVM +16 legacy characterization =333
passing distinct tests; build passed. No actual atomic settlement
candidate, public transaction, wallet or real funds. Real-time search
is still not established: 123 seconds far exceeds canonical Base
head cadence. Continue offline until sufficient provider cooldown;
no more broad public queries within this window.

### 2026-12-30 — historical expanded graph dashboard

`GET /api/triangle-review` retains the original 81-cycle denominator and
adds an independently hash-checked, optional `sixFamily` projection.
It recomputes the validated named-profile comparison against the fixed prior
archive; a missing or invalid optional archive does not hide the prior summary.
The dashboard distinguishes 30 exact repeats and two additional negative V2
paths, the original 81 quotes, and the 186 actual historical RPC reads in
123.214 seconds. It exposes original pool order, exact USDC gross/net/zero-fee
sensitivity, separate search coverage and both source hashes. This is not a
new observation, live speed measurement, or executable opportunity.
No public RPC calls, live trades, deployment or new market data in this change.

Verification: the two API regression checks bind the exact named sample and
reject a changed block, request status or timing. Actual archived JSON DOM
tests cover the old/new denominator and optional comparison failure/recovery.
The localhost Chromium interaction checks at 390 and 1440 CSS pixels expand
both additional paths, inspect exact values and source hashes, reload the
record, and assert no horizontal overflow or external or scan requests.

### 2026-12-30 15:49 UTC — actual Aero identity-only reference

The exact frozen declaration (SHA-256
08f95f70f0c59abc5f429f6d40c03f6f1ff8f6912e4f80ce8a4031332056ebb0)
ran once after the public endpoint cooldown: 8/8 HTTP 200 reads,
9.543 seconds, same historical block 77189766 and canonical hash,
ending observed head 77276932. All three actual returned runtime
hashes and sizes matched the separately recorded public verifier
metadata (Metaquoter and modern stable/volatile factories). See
[the actual result](docs/evidence/base-2026-12-30-aero-runtime-reference-result.json)
and [venue research](docs/AERO_UPGRADE_RESEARCH.md). No code in the
graph, execution contract or admission gate was changed; no quotes,
trades, funds, signing, deployment, fee semantics or security claims.
The original 81 quotes + 2 additional V2 paths remain unchanged.

### 2026-12-30 16:17 UTC — separate local replay cost from historical acquisition

The fixed six-family archive and exact baseline/declaration SHA-256
were checked by `npm run triangle:archive-benchmark`. It validates the
same 32 quotes, 30 exact repeats, two additional paths, zero conflicts
and zero gross-positive outcomes on every run. Five alternating
pairs with untimed validation in both lanes; Node v24.24.0, shared
cloud host during separate software verification (not a dedicated
latency lab). The measured wall-time medians: 40.639 ms for
in-memory completed-archive analysis + result hash (36.156–44.730 ms);
78.353 ms including archive read/parse/hash and analysis + result hash
(52.936–126.710 ms). The exact result digest was invariant
9a63d3b23639df06cbf23111415e37ed837f7e7eb4160f47b062f581f49c6d56.
[Recorded benchmark](docs/evidence/base-2026-12-30-six-family-offline-benchmark.json)
retains individual times; do not subtract separate wall-time samples
to infer I/O or production compute.

The actual earlier acquisition lasted 123.214 seconds for 186
requests, serial post-completion delay of 500 ms. The 185 intervals
imply at least 92.5 seconds configured pacing (75.07% of elapsed).
The remaining at most 30.714 seconds includes actual RPC transport,
response handling, graph search, scheduling and timer overshoot,
not an isolated network/CPU measurement. This supports optimizing
authorized acquisition architecture rather than archive rendering;
does not establish paid provider improvement, graph search latency,
real-time execution or profit. No public RPC in this benchmark,
no live trading or execution. Two focused actual-archive tests pass;
prior full suite unchanged.

### Modern Aero source-context and inventory readiness, December 30 (16:45 UTC pass)

Four exact selected official Metaquoter source files matched the single
public verifier compiler-metadata response; the prior historical runtime
identity comparison remains distinct. The matched quoter establishes
that caller-context fees and full CL input consumption cannot be assumed.
See [Aero research](docs/AERO_UPGRADE_RESEARCH.md). New fixed historical
volatile USDC/WETH registration/configuration probe is predeclared and
tested offline, not yet run on Base. No quote, effective fee, route
admission, trade, execution approval or security audit.

Full isolated source suite: 259 Node tests (including the two enabled
actual archive rendering checks and two enabled exact archived factory
bytecode/simulated transport checks), 69 local EVM and 16 legacy
characterizations, 344 distinct passes, no failures or skips. Build
passed. The two extra bytecode fixture checks do not prove actual pool
registration or fee configuration. Prior public requests remain the
last Base observations; no public Base RPC in this pass.

## First frozen four-size holdout — actual historical Base reads

The first predeclared sample (block 77,194,266, hash
`0xb3ad11069cba1e844f57fee676b07b8ce3508866c5897124d1128e5cd3c3a8d3`,
2026-12-30 11:13:48 UTC) completed on 2026-12-30 at 22:47:24 UTC.
All 116 read-only RPC receipts returned HTTP 200. The runner used the exact
frozen source tree `616fd03d514c69de128d9081033269405a58858b`, with no retries,
at least 500 ms between calls. Independent receipt-level replay matched the
complete report. The 48 predeclared ordered routes/sizes (both WETH and USDbC,
10/100/1000/10000 USDC) were all quoted; **zero** were gross positive, and zero
were positive after the observed Aave premium, assumed 0.05 USDC gas reserve,
and additional illustrative 0.05 USDC margin. The least-negative estimated net
was -0.055855 USDC (-0.105855 with the extra margin) for a 10 USDC USDbC route.
Actual execution gas is unknown; no execution or trading occurred. This is
bounded historical research, not exhaustive market coverage or a live signal.

Exact receipt archive: [base-2026-12-30-size-holdout-0-result.json](docs/evidence/base-2026-12-30-size-holdout-0-result.json)
(SHA-256 `b843771ad0553f7705d01fe451749b568b337b07edac841ee196527a335fad7c`).
Regression: `node --test monitor/test/size-holdout-actual.test.mjs`.
At this first checkpoint, the next two blocks were unobserved; see the later second holdout below.

## Dedicated Alchemy connection — real Base evidence

Alchemy's API-key route was provisioned and tested on 2026-12-30. The
read-only HTTPS connection returned chain ID 8453 and exactly matched the
previously recorded block 77,194,266 hash. The configured network proxy
supported a bounded WebSocket `newHeads` subscription; it received consecutive
blocks 77,411,674, 77,411,675 and 77,411,676; unsubscription succeeded.
Neither operation used a wallet, signing or transaction broadcast.
A one-off existing scanner run on dedicated HTTPS returned both quotes at
block 77,411,824 (2026-12-30 23:19:00 UTC), both gross-negative
(-6.273180 and -11.339158 USDC on 1,000 USDC), with illustrative costs
(5 bps and 0.05 USDC) net -6.823180 and -11.889158 USDC. The exact archived
scanner report is [base-2026-12-30-alchemy-first-scan.json](docs/evidence/base-2026-12-30-alchemy-first-scan.json)
(SHA-256 `46e68273ec8aca151e4026dd59bbf685ec96ae5bc9afd7cea7e4dee404a191ef`).
This is one provider capability and market observation, not sustained
stream reliability, actual gas cost, validated execution or profit.
Credentials were excluded from the archive.

### Dedicated RPC: fixed canonical-log acquisition (2026-12-30 23:46 UTC)

Following the existing SHA-256-pinned second declaration, the authorized dedicated
Alchemy Base HTTPS endpoint completed all nine ordered reads, 500 ms minimum
post-completion pacing, no retries. Blocks 77189767 and 77189768 were contiguous
with the recorded registry parent, stable on recheck, and the exact 39-address
filters returned zero logs in both blocks. Offline journal replay reproduced the
result and rejected altered scope/pacing. All preceding quotes became stale even
with zero watched events. The earlier public HTTP 429 remains an unavailable
observation, not a zero-log batch. The registry is historical and not reverified
at either new block, so this establishes only scheduling evidence, not current
prices or usable cached receipts. The observation ran 23:46:51.082–23:46:58.400Z.
Artifact: `docs/evidence/base-2026-12-30-canonical-log-alchemy-result.json` (SHA256
`f4a3408751c943ff3acbbd15bea770c07cb88538180f5f942281f51256ba0912`).
No provider secrets, signing, transactions, or trades are recorded. This is
a bounded historical event sample, not sustained live operation or profitability.

### Second frozen four-size holdout — dedicated Alchemy

The second predeclared block, 77,198,766 (11:28:48 UTC, hash
`0x51667060a167e10a1db35bb80833a31d92b8f51cd1e2233b57155edb7db78847`),
was observed from 23:46:57.285 to 23:48:12.793 UTC using the dedicated
provider, with the same frozen declaration and probe. All 116 requests returned
HTTP 200, no retries, minimum measured pacing 502 ms. All 48 path/size rows
were quoted and none were gross-positive or positive after assumed costs.
The best $10 USDbC route was gross -0.000851 USDC, net -0.055851 under the
observed 5 bps fee and assumed $0.05 gas, or -0.105851 with the extra
illustrative margin. Actual gas and execution remain unknown. Combined
with the first holdout, 96/96 predeclared rows were observed, all negative.
At the second checkpoint, the third original fixed block remained unobserved; see the final sample below. These samples are not
exhaustive market coverage and the serial runtime is not actionable at
200 ms blocks.

Exact archive: `docs/evidence/base-2026-12-30-size-holdout-1-alchemy-result.json.gz`.
Decompressed SHA-256 `e85234310ad9dc0c2b1241164f49dc2294c24dfaf514fd609abed492846ec4fd`.
The original dedicated runner, independent audit, and compressed raw journal
are in `docs/evidence/size-holdout-1-alchemy/`. For standalone offline audit,
use the frozen source tree from the declaration and restore these files to
its sibling directory named `flash-holdout1-alchemy-evidence`, decompress the
archive to `actual.json` and the journal to `actual.jsonl`, then run the
auditor with `--audit-recorded` from that checkout. The integrated regression
test replays all 116 requests without network access on the current tree.

### Dedicated Base live canonical-head timing sample (2026-12-31 00:15 UTC)

A fixed read-only WebSocket experiment predeclared 40 notifications, 30-second
deadline, no retries, and explicit unsubscription. Chain ID 8453 was confirmed
on the socket. The actual observation ran 00:15:08.047–00:15:18.665 UTC,
received 40 notifications (77,428,676–77,428,715), 39 contiguous transitions,
zero duplicate/gap/conflict/reordered notifications and no stale/future
timestamps outside the conservative acceptance window. Unsubscription succeeded.
Measured local inter-arrival time: min 56 ms, p50 200 ms, p95 234 ms,
max 304 ms. This supports actual 200 ms-scale dispatch, not end-to-end
opportunity capture. The local wall clock minus integer-second block timestamp
range was -93 to 754 ms (p50 319 ms); it is **not** a one-way network latency
measurement. Header-only observations cannot prove finality or complete event
logs, and do not authorize cached quotes. The preceding 9-read fixed event
sample took 7.318s, and the 116-read holdout took 75.508s; the existing serial
acquisition is not suitable for same-head opportunities. Next measure the
freshness window for a bounded, event-triggered exact path without trading.

Archive `docs/evidence/base-2026-12-31-alchemy-head-sample.json`, SHA256
`b8386ae8fc8051d724384c54536699ff10172e6aea8ac531af3d4031b54f8075`.
Offline analysis reproduces the exact counts and statistics. No credential,
wallet, market quote, execution, or sustained reliability claim.

### Final frozen four-size holdout — dedicated Alchemy

The third and final predeclared block, 77,207,766 (11:58:48 UTC,
hash `0x369021c0eda00418de1b07330de02fec4d2273708ae786fc3f60684fda8893dd`),
was observed 2026-12-31 from 00:14:54.510–00:16:09.344 UTC.
The frozen probe/declaration was unchanged. All 116 reads returned HTTP 200,
minimum measured pace 502 ms, no reverts or retries. All 48 rows quoted;
none positive before or after assumed costs. Best $10 USDbC route
(PancakeSwap 100 to Uniswap 100) gross -0.000665, after observed 5 bps
and assumed $0.05 gas -0.055665, after extra illustrative margin -0.105665
USDC. Actual execution gas unmeasured. Independent exact receipt replay matched.

Across all three previously declared samples, 144/144 rows quoted with zero
gross-positive, net-positive, or zero-loan-fee-counterfactual-positive rows.
Best estimated net after fee and $0.05 gas by principal size
($10/$100/$1000/$10000): -0.055665/-0.107811/-0.668066/-31.598178 USDC.
These deliberately limited paths are not exhaustive coverage or proof that
profitable arbitrages never exist. Larger sizing did not rescue any observed
route. Focus next on event-driven selective freshness and additional
economically justified liquid venues rather than mining this frozen holdout.

Exact compressed archive `docs/evidence/base-2026-12-30-size-holdout-2-alchemy-result.json.gz`,
decompressed SHA256 `7a95a544fbcfa6acf3b7795c948207ccc5ef17b732fecf83ead0247c4af0ebb2`.
Runner, audit, compressed journal and combined exact-integer analysis are
in `docs/evidence/size-holdout-2-alchemy/`. For standalone audit of the final
sample, restore the files and decompressed archive/journal to the frozen
checkout's sibling directory `flash-holdout2-alchemy-evidence` and execute
the recorded auditor from the frozen checkout with `--audit-recorded`.
Current-tree tests replay all three raw request/response sets offline.

### Event-triggered exact path freshness (2026-12-31 00:46 UTC)

A fresh SHA-pinned declaration preselected the already declared $10 USDC → USDbC
PancakeSwap V3 100 → Uniswap V3 100 → USDC route for latency measurement,
not profitability selection. On one dedicated Alchemy Base WebSocket, sample
the first three heads while idle, no queued/replacement samples. Confirm chain,
both token decimals, both factory registrations and observed Aave premium at
the exact notified block hash, then quote two sequential legs using exact chained
units and recheck the canonical header by number. Read-only; no loan availability
or execution gas measured. Maximum 27 requests including subscription control,
30s deadline, no retries. Alchemy documents block-hash eth_call support:
https://www.alchemy.com/docs/chains/base/base-api-endpoints/eth-call.

Actual sample 00:46:32.639–00:46:36.955 UTC: 27 requests, 9 contiguous heads,
3/3 exact quotes completed, canonical rechecks matched, unsubscribe true.
Quote completion delays 535, 484, 484 ms; each completion had received two
newer heads, so **zero same-latest-observed-head results**. All three quotes
returned 9.998874 USDC on $10, gross -0.001126 USDC, observed fee 5bps and
assumed gas $0.05 yielded estimated -0.056126 USDC. This is a cost estimate
on superseded observations, not an opportunity, an execution quote, or
measured trade cost. Per-request response durations 105–163 ms on that socket;
the serial dependency of exact-output chaining plus recheck is the limiting
factor in this sample, even after parallelizing five prerequisites. A header
stream alone is not sufficient for actionable quote freshness. A bounded
same-block single-call aggregation or locally maintained exact pool state,
with independent parity verification and unchanged stale-result rejection,
is the next optimization to evaluate.

Declaration `docs/evidence/base-2026-12-31-event-quote-declaration.json`
SHA256 `ce682eb4e87b81a05bce3f448be7efeb95f35c7283a66a95363959a311b9894d`;
raw actual result `docs/evidence/base-2026-12-31-event-quote-result.json`
SHA256 `3769b5622edbe02592c3cbfae4e44ac5ff3227b6be7bed2cc10481b59d02936d`.
All 24 data-request receipts replayed exactly; transport fixture exercises
same-head observation and fail-closed provider errors. No paid plan, fallback,
credential disclosure, wallet, transaction, execution or profitability claim.

### Operations dashboard research lane

The operations read model now independently SHA-pins the fixed holdout,
head timing, filtered-event and event-triggered quote archives; it projects
exact counts and BigInt cost assumptions without exposing raw requests or
credentials. The original 104 distinct triangle observations, frozen
387-test checkpoint, other historical tabs and unsupported metrics remain
unchanged. New progress lane displays the three-block 144/144 sample,
200 ms median head cadence, two empty historical event filters, three stale
exact quote completions and the separate 408-test verified source checkpoint.
The progress snapshot is dated 00:47 UTC. This integrated tree passed
418 checks (333 monitor, 69 local EVM, 16 legacy), no failures/skips;
build passed. Actual private-site local preview rendered and the
"Inspect sampled blocks" disclosure expanded to all three verified rows.
No live RPC, execution or account credentials on the hosted static copy;
mobile responsive visual verification not completed in this pass.

## System coherence review (2026-12-31 00:54–01:01 UTC)

Founder-directed architecture audit, independent market and risk reviews.
P0 reproduced: the two-leg gate accepted a live positive estimate with no
completion head, whereas the three-leg gate withheld an advanced head even
when timestamps matched. Two-leg matrix and basic scanner also classified
without obtaining the final latest head. Three matrix and three scanner/API
regressions failed on the old implementation; direct gate RED returned
positive_estimate_only instead of withheld. A shared candidate-head policy
and final-head producer checks correct the mismatch. Actual prior quote
archive proves same-second head advance in two of three observations.
Basic scanner cost values are explicitly supplied-cost what-if estimates
with lender availability unknown; stale results stay archival through
history/HTTP/UI. The historical fixed holdout exact-receipt replay is
unchanged; all 144 rows remain negative.

A new actual dedicated scan pinned block 77,441,962, completion head
77,441,968. Both round trips were gross-negative; both superseded labels
survived isolated history persistence. No raw receipt journal for this
basic entry point; actual archived CLI output only. See
[System design](docs/SYSTEM_DESIGN.md) for the subsystem map, explicit
incomplete integrations and ordered architecture acceptance gates.

Verified a clean root install using the scoped ethers ws 8.23.4 override
and a clean standalone monitor install with direct dependencies, not relying
on the root toolchain. Root build passed; 344 monitor, 69 local EVM and
16 legacy checks passed (429 total; no skips), with 36 selected standalone
monitor tests also passed (not double-counted). Standalone registry audit
reported zero entries; root registry audit still reports 78 entries
including eight critical. No production security, profit, trade or public
deployment claim.

## Normalized route evidence v1 (2026-12-31 01:15–01:21 UTC)

Seven SHA-pinned historical archives and the exact event quote archive
now project through one read-only route evidence envelope. Keep all
archive-local denominators and 22 known historical assessment mismatch
flags; the original sources remain untouched. Three fixed size holdout
archives replay 348 raw receipts, 144/144 quotes all negative. The
separate triangle lanes contain 59, 22, 21 and 32 raw quoted rows,
including repeated paths. Three event attempts replay 24 raw receipts
and preserve original live mode, all withheld by `live_head_advanced`;
raw gross -1,126 micro-USDC each, no current estimated net; lender
availability and actual gas unknown. Both existing gates remain decision
authorities; all envelopes have explicit blocked local replay admission.
`npm run --silent routes:evidence` produces the fixed projection and
`GET /api/route-evidence-review` exposes the same summary, no arbitrary
paths, provider dispatch, execution or mutations. Failures return
unavailable, not zero. Offline local API and exact source replay passed.
Live event-to-dynamic-search integration remains incomplete. See
`docs/SYSTEM_DESIGN.md` and `docs/QUOTE_LATENCY_DESIGN.md` for decisions.
Build and 443 checks passed: 358 monitor, 69 local EVM, 16 legacy, no
failures/skips. No new market opportunity from this integration step.

## Fixed historical V3 state and local arithmetic experiment (2026-12-31 01:20–01:25 UTC)

103/103 dedicated Base read-only requests completed on three predeclared
already observed event block hashes, six pool snapshots and twelve bitmap
words validated, all canonical rechecks matched. No fallback or retries.
Acquisition 67.874s. The three snapshots share identical pricing state.
Exact local integer arithmetic reproduced six of six historical Quoter
leg amounts, final sqrt prices and initialized tick endpoint counts, both
pools start and end at tick -1. Correctly distinguish returned counter 1
from a real tick crossing. Nonzero Pancake LM hooks not validated;
amount-only model, no runtime success, actual gas, current liquidity, or
eligibility claim. Original quotes remain negative and superseded.

90 fixed local two-leg repetitions on already loaded historical state:
median 234 μs, p95 655 μs, min135 μs, max2447 μs. No network,
state acquisition, source decoding, or live freshness measured in this
CPU benchmark. Exact raw receipt replay, bounded word and state checks,
signed rounding/crossing fixtures and source tamper rejection tested.
No source bytecode equivalence or held-out real size/direction parity.
Next reduce the actual snapshot acquisition round trips using a verified
fixed read-only deployed interface multicall; prove historical same-block
parity first, not a custom override, transaction or deployment.
Details and SHA-bound artifacts in `docs/QUOTE_LATENCY_DESIGN.md`.
Build and 459 checks passed (374 monitor, 69 local EVM, 16 legacy),
no failures/skips. No profitability, trading or security guarantee.

## Actual V3 state aggregation, size/direction holdout and live timing (2026-12-31 01:47–01:51 UTC)

Fixed 3 historical blocks: 13/13 dedicated read-only origin requests,
84/84 aggregate getter return bytes exactly matched the earlier 103
individual reads, including complete watched tick words and all canonical
rechecks. Consistent observed multicall runtime hash, no source bytecode
equivalence assertion. Aggregate response duration 227.1/165.3/228.0 ms.

Separate predeclared size/direction holdout at the already captured
block 77,438,098: 19/19 read-only calls, 8/8 actual routes including
one repeated $10 control, 16/16 actual legs. Model matched 13/16 legs,
three explicit unknown-bitmap abstentions, zero mismatch. 5/7 new
paths exact, two larger size paths abstained. Actual tick crossing
parity observed. Both $10,000 paths outside covered bitmap;
all eight actual gross spreads negative. Model unchanged against
holdout. Common local graph search produces two distinct ordered
paths from two exact pools, six local amounts and two unavailable
of eight size/route rows, never current candidate net.

Actual new bounded live trial: 12 total read-only requests, seven
contiguous notifications, three completed state batches, six local
two-order route estimates (all superseded). Durations 296/414/297 ms;
acquisition ~286–293 ms; amount search ~1.2–1.9 ms. No same latest
observed-head result. All local estimates gross-negative and current
quoter/loan availability/gas/execution unknown. No candidate, real
transaction or simulated execution. Exact offline replay of nine
raw data receipts, state decoder and route arithmetic/assessment
passed, tampered source/state/decision rejected.

Build and 480 tests passed (395 monitor, 69 local EVM, 16 legacy),
zero failures/skips. System-next action: incremental verified
event delta and independent full-state reconciliation rather than
weakening head checks. See `docs/QUOTE_LATENCY_DESIGN.md` for precise
scope, measured stage timing and SHA-pinned evidence.

### Additional delta and dashboard integration checkpoint

A separate exact five-head, two-pool historical log cohort returned five
empty arrays in 16 origin requests. Four pool checkpoint covered-field
comparisons matched independent aggregate state. No actual nonempty
transition, live freshness or profitability established. See
`docs/QUOTE_LATENCY_DESIGN.md` for exact hashes, replay and limitations.

The operations dashboard now displays the four separate V3 research lanes
with explicit denominators and abstentions, not aggregated into market
coverage or profit. Projection SHA09a3558ef8258f3f7444437a831321f7d5e80577ae910efd075dfe210c37ba71;
as-of 01:51 UTC, includes the earlier frozen 408-test checkpoint, not
the newer integrated result. Actual desktop browser render checked; no
physical phone or mobile visual check claimed.

Build and 495 tests passed (410 monitor, 69 local EVM, 16 legacy); zero
failures or skips. All execution/admission controls remain closed.

### Header-log bloom and V3 transition robustness checkpoint

Sixteen additional fixed historical stablecoin blocks audited with
49 exact read-only requests, all empty scoped logs, no eligible
nonempty transition. Across that cohort and the previous five blocks,
all 42 retained pre/post headers rehashed to the expected observed
block hash; all 42 address checks were exclusionary. Counterfactual
21 scoped log reads could be omitted; no actual reads were skipped
or live time savings measured. The header digest does not prove
consensus, contract event completeness, or unchanged pool state.
See `docs/QUOTE_LATENCY_DESIGN.md` for exact evidence and limits.

An independent delta audit found four synthetic invalid transitions;
fixed ordered crossing bounds and tick endpoint validation. The
pinned historical empty delta replay still matches exactly.
Generic normalizeArchive is a transform, not an evidence admission
function; the hash-pinned reader remains mandatory.

Build and 514 checks passed (429 monitor, 69 local EVM, 16 legacy)
with zero failures/skips; no current or executable candidate.

### WETH/native USDC nonempty event and independent quote milestone

Predeclared 16 actual historical WETH blocks, 12 nonempty, 23 returned
pool logs. First chronological Swap event crossed an initialized
tick; the local state projection numerically matches all covered
fields in both independently observed before/after pools. One
strict preflight timing gap was 499 ms vs 500 ms declared; raw
getter replay agrees but strict qualification is withheld, no retry.
Separate direct quoter experiment paired two fixed blocks, both orders
and $10/$1,000: 33/33 actual requests, 16/16 exact local legs and
8/8 chained paths, no mismatch or abstention; all eight gross-negative.
The comparison retains the preflight exception; no net/candidate.
The 32 rehashed WETH headers contain conditional bloom negatives for
15 of 32 address checks, with 17 possible checks corresponding to
returned logs; 4 possible skipped scoped requests counterfactual,
0 actual. No independent consensus or event completeness proof.
Full compressed/raw digest replay, source and method details in
`docs/QUOTE_LATENCY_DESIGN.md`.

Separate dashboard evidence lane as of 02:24 UTC, projection
SHA a41b3dd21f92dbaad148e4b2abea80032c5f864cc7278e111861ffb755afaccb;
actual desktop browser rendering inspected, final unqualified-state
badge uses warning tint. No mobile physical/visual verification.
Previously frozen counters and date retain their denominators.

Integrated build and 528 automated checks passed (443 monitor,
69 local EVM, 16 legacy; zero failures/skips). These tests preserve
the observed strict acquisition exception rather than count it as
a qualifying trial. Current profitability, real-time admission and
independent security audit remain outstanding.

### Actual dual-stream event and independent strict state milestone

One bounded simultaneous WETH pool-log and Base head subscription:
six contiguous heads, 12 returned pool logs, all six reconstructed
header hashes, both subscriptions unsubscribed, five controls,
3.979 s (including connection/teardown). First matching events were
2–5 ms after header receipt; all matched events 2–8 ms; four arrived
during teardown. Historical exact-hash verification (19 actual
origin reads, min 520 ms recorded) agrees on all 12 log payloads in
all six blocks, same provider and no independent completeness proof.
The bounded sequence coordinator replays the genuine notifications,
keeps stream silence distinct from a receipt, consumes separately
observed receipts and resyncs after disconnect.

First nonempty selected block 77,474,371, all three actual ordered
Swap logs projected against independently acquired before/after
state; both pools match covered fields, zero differing fields,
104 state reads, strict pacing passed. The prior separate WETH
499 ms pacing exception remains unqualified.
Loaded-state projection + four local amounts matches four local
amounts derived from independently observed post-state; CPU-only
median 5.337ms, p95 15.471ms, all four gross-negative local estimates.
No actual direct quoter on this benchmark, no live freshness,
consensus proof or execution. The pure profile contract reconstructs
311 actual state reads across five immutable historical profiles.

Build and 549 automated checks passed (464 monitor, 69 local EVM,
16 legacy; zero failures/skips). No live quote admission, borrower
availability, profitability or security audit.

### Expanded four-pool market and versioned V2 parity

Predeclared both common 100/500 tiers on WETH/USDC across both venues:
four pools, twelve ordered distinct-pool round trips at $10 and
$1,000, all 24 direct historical quote rows completed with 32 unique
quoter calls and 77 origin reads at the first nonempty dual head.
0 gross-positive, 0 positive after observed fee reference and
0 after estimated fee/assumed gas reserve. Observed Aave reference
5 bps and same-block capacity 21,766,013.520072 USDC; not a guarantee.
Best $1,000 route gross −0.626362, estimated fee/reserve result
−1.176362 USDC. No measured actual gas or settled loss. The separate
earlier comparison retained 4/4 exact local100 rows and 8/8 legs.

Independent strict same-block fee500 state 66 origin reads, both
reviewed pool identities, spacing 10 and frozen bitmap windows
replayed; versioned V2 source and synthetic tests frozen before
holdout evaluation. It matches all 24/24 direct route rows and
32/32 independent unique quote legs (16 at each fee tier), zero
abstentions/mismatches, 32 computations plus 16 local cache hits.
Archived V1 source remains unchanged, V2 isolated to one reviewed
historical scope; no current eligibility or price guarantee. Profile
contract now reconstructs 377 historical direct state reads across
seven scoped declarations, preserving upstream pacing exceptions.
See `docs/V3_MULTITIER_SCOPE_REVIEW.md` and
`docs/QUOTE_LATENCY_DESIGN.md` for exact reproducibility and scope.

Two separately dated dashboard checkpoints (02:54 and 03:00 UTC)
preserve the earlier local100-only comparison and newer 24/24 local
parity. Projection SHA907e3b056145d2c556e54ed0b1d61127801052adf331d90c6880bc7fc5a7116e.
Actual desktop browser render inspected; no mobile visual claim.

Final integrated build and 576 automated checks passed (491 monitor,
69 local EVM, 16 legacy; no failures/skips).
No current profitable candidate, execution, measured costs, or
independent security audit. Next widen beyond this pair and
measure bounded speculative-state updates without compromising the
separate exact verification and current-head admission gates.

### Three-token topology and architecture guard

An immutable registry-derived three-token candidate expands the
research graph to twelve reviewed historical registrations in the
common 100/500-pip tiers, 152 ordered distinct routes (24 two-hop,
128 three-hop), and 304 retained path-size rows across $10/$1000.
The independently frozen candidate currently has synthetic/red-green
and V1/V2 equivalent-state checks only; missing reviewed exact-block
metadata or state withholds rather than zeroes route rows. The
old V1/V2 source fingerprints and prior actual parity remain
unchanged. No actual twelve-pool state or quote parity yet.

New offline multipool state plan is exact block 77,474,371 and
eight additional pools involving cbBTC; 89 preflight and at most
137 state reads (226 total cap, no retries, strict 500 ms minimum).
Per-pool bitmap scope frozen only from observed preflight. This plan
is not a provider acquisition or independent state proof.

Cross-family offline scope retains all 20 ordered distinct $10
routes among five reviewed WETH/native USDC identities (including
legacy Aero, new Aero and Uni V2). Prior new-Aero arithmetic parity
replayed separately; no fee or local pricing inference for other
pools. New cross-family network evidence pending.

The build now dynamically checks all monitor JS files; 208 checked
and five reviewed runtime dependency closures verified. No new
model or acquisition path introduced in runtime. Guard deliberately
not a security audit. See RUNTIME_BOUNDARIES.md, V3_MULTIPOOL_STATE_PLAN.md
and CROSS_FAMILY_SCOPE_RESEARCH.md. Corrected synthetic guard test
expected entrypoint vs offending module diagnostic after reproducing
the mismatch; all intended mutations now rejected.

Build and 590 automated checks passed (505 monitor, 69 local EVM,
16 legacy; no failures/skips). No profitable candidate or execution.

### Actual twelve-pool and cross-family historical evaluation

At the preselected canonical block 77,474,371, direct view reads
accounted for all 304 planned rows across 152 ordered three-token
and two-token paths at $10 and $1,000. 288 quoted, all gross-negative;
16 unavailable because of four distinct price-limit-clipped quote keys,
0 unsearched. 405 origin reads, 32 exact same-hash reused quote seeds,
535 cache hits; minimum observed pacing 520 ms. Best gross at $10:
−0.001744 USDC; at $1,000: −0.626362, or −1.126362 after the historical
5 bps Aave premium and −1.176362 with the assumed $0.05 gas reserve.
Historical Aave reference capacity 21,766,013.520072 USDC is not a
current borrowing commitment.

Separately, all eight additional pool-state identities were acquired
(226 origin reads, 89 preflight/137 state; strict pacing passed).
The local candidate matched 204/304 retained routes exactly; 84
withheld due to incomplete local bitmap coverage and 16 directly
unavailable; 303/341 actual distinct quoted legs exactly matched,
38 unknown-bitmap abstentions, and zero mismatches. The four unique
directly unavailable legs were also withheld locally. This is a
comparison of the same historical cohort, not new quotes or a proven
complete liquidity curve. See V3_12POOL_DIRECT_REVIEW.md and
QUOTE_LATENCY_DESIGN.md for source hashes, commands and limitations.

A separate actual five-family scope at that same block covered all
20 ordered $10 WETH/native-USDC paths, including 18 involving non-V3
pools (Uni V3, Pancake V3, legacy Aero, Uni V2, new Aero).
79/79 reads including 25 direct views; 20/20 quoted and all gross
negative; best gross −0.002046 USDC overall, −0.005336 among routes
using non-V3. Five unique effective 30-bps new-Aero context-specific
fee/output observations matched exact local formula; this does not
establish local mixed-route parity, legacy/V2 source equivalence,
present borrow liquidity, actual gas cost or execution.

The owner-only archived operations dashboard shows these distinct
cohorts at 03:23, 03:27 and 03:28 UTC on 31 December; desktop browser
render inspected, no mobile visual claim. Projection SHA256
242f86dbc312c0dd5e14e20038860dc7c8e7ab4288e988cc8562e5bf66011bfa.
Private Site version 7 succeeded; dashboard is not a live monitor.

Integrated build checked 223 JS source/test files and five existing
runtime dependency boundaries. 616 automated checks passed (531
monitor, 69 local EVM, 16 legacy, no failures/skips). No real trade,
current profitable candidate, execution or realized profit.

### Event-selected cross-family temporal sample

A distinct 5-pool read-only WSS observation returned ten consecutive
canonical headers (ten hashes reconstructed), six matching pool log
notifications in 5.681 seconds, and both unsubscribe acknowledgements.
The chronologically first two nonempty heads after subscription setup
were frozen before quote discovery: 77,486,951 and 77,486,952.
No quotes influenced their selection. At those exact historical
hashes, all 80 planned route-size rows (20 ordered paths × 2 sizes
× 2 heads) returned gross-negative results. 218/218 RPC reads,
100/100 direct views, both final canonical checks, and 36/36 prior
observed runtime fingerprints matched; min pacing 520 ms,
141.930 sec acquisition. Twenty unique contextual new Aero fee/amount
comparisons matched direct observations. Best gross at $10:
−0.001918 and −0.001633 USDC; at $1,000: −1.062826 and −1.040164
USDC, respectively. After the observed historical 5 bps reference
premium and assumed $0.05 reserve all remain negative. This cannot
establish actual gas, current borrowing or profitability. The two
freshly selected event-bearing blocks were historical by quote
completion, not current execution signals.

Offline independent receipt replay and synthetic negative-path tests
passed (19/19 combined cross-family checks, included in total below).
See CROSS_FAMILY_TEMPORAL_RESEARCH.md for frozen block/hash scope,
actual read counts, source limits and replay command. The archive
dashboard version 7 shows the earlier fixed-block cohort, not these
subsequent observations.

Final integrated temporal checkpoint: build passed, 229 monitor
source/test syntax files and five runtime boundaries checked;
628 automated checks passed (543 monitor including the 19 cross-family,
69 local EVM, 16 legacy, zero failures/skips). These counts replace no
earlier evidence denominator. Main and real-execution gates unchanged.

### Prepared route screening and diverse EURC observations

The next historical CPU experiment prevalidates each pool once per
search instead of once per distinct amount quote. Frozen arithmetic
and input validator bodies remain unchanged; all 304 local graph rows,
204 exact estimates, 100 withheld, and coverage fields match V3.
40 paired loaded CPU runs (5 warmups per arm), 80 matched graphs:
median 77.605→20.935 ms; p95 140.217→29.228 ms. Independent review
reproduced stale extra-context acceptance and reason-array aliasing in
the frozen V4 experimental API. The subsequent scoped wrapper rejects
unexpected context and requires exact source identity, detaches
reason arrays, and preserves numeric graph equality; no runtime
promotion. See V3_SCREENING_PIPELINE.md.

A conditional gross marginal-price upper bound over the 304 planned
historical routes retained 266 nonpositive ceilings and 38 positive
but inconclusive. 0 of 341 unique direct leg or 288 direct complete
route bounds violated (distinct unavailable legs remain unavailable).
No requirement to invent absent bitmap liquidity; no claim of
attainable output. Prepared marginal bound V2 exactly matched all
V1 results, median 51.178→2.887 ms in a separate 32-round balanced
loaded CPU-only timing. The combined, separately predeclared screened
research experiment retains all 304 rows: 266 conditional declines
with null returns and 38 inconclusive, all locally withheld. The
full safe prepared graph ran 287 unique local exact amount calculations,
the screened pipeline two. At this one fixed loaded state median
24.436→4.133 ms, p95 70.962→19.048 ms across 40 paired comparisons,
80 individually checked outputs of different work. Not a measured
origin RPC saving or live latency, not 266 observed quotes, no current
or execution eligibility. A separate frozen optional ±8 bitmap scope
would have cost up to 94 reads while reaching at most 4/38 withheld keys
and 12/84 affected route endpoints; not acquired. Another separate
three-Swap spot-only replay matched both independently observed
terminal slot0 values; the next empty block withheld both prices.
The candidate spot-only pre/post inventory of 41/77 previous read
rows is a subset, not newly measured network savings or a working
event-driven strategy. No fabricated active bitmap for bound intake.

A new predeclared USD/EUR stablecoin cross-venue study used EURC/native
USDC (six prior-registered pools) at exact historical Base block
77,474,371. 60 planned ordered path-size rows, 24 successfully
quoted and 36 unavailable because of 20 direct contract reverts
(4 first-leg, 16 second-leg; 20 dependent views never emitted).
102/122 capped origin requests, 52/72 attempted direct views,
six identities and both canonical header checks succeeded,
min pacing 520 ms, 69.898 sec. No replacements, retry or inferred
return. All 24 observed routes were gross-negative; best −0.003100
USDC at $10 and −0.496257 at $1,000 before the observed historical
5 bps Aave fee reference and assumed $0.05 gas reserve; neither
current borrowing nor execution cost established. See
EURC_STABLE_CROSS_VENUE_RESEARCH.md for exact declaration, journal,
fees and independent actual replay. No conclusion about 36 unknown
routes or present portfolio opportunities.

Owner-only historical operations dashboard version 8 updated, actual
desktop render inspected at 03:55 UTC; separate 03:51 and 03:54
checkpoints with conditional and unavailable states, no live controls.
Projection SHA256 eb4e8e6ba1a8b7e481407ac707ea0a46750494ff9e0dd9e8f868511a5581dcd2.
Earlier 408-test historical dashboard count explicitly scoped, not this
engineering verification. Integrated build 256 source/test JS syntax
files, five runtime boundaries, existing Hardhat compile. **671
automated checks passed** (586 monitor, 69 local EVM, 16 legacy; zero
failures/skips). No runtime promotion, profitable candidate, funds,
wallet, signing, broadcast, trade or actual realized return.

### Spot-only temporal validation checkpoint

A versioned exact historical slot0-only contract reproduced all 304 prior
conditional bound rows from 12 independently replayed raw slot0 records, with
zero bitmap/liquidity inputs. Direct receipt exact head binding was mutation
tested. As independently demonstrated, a pure caller-attested record can
contain self-consistent fabricated price and receipt digests; it provides
conditional arithmetic only, never actual provenance. Pinned archive readers
reconcile exact sources, and no research API enters the active runtime.

A separate replay of the older actual stable-pool aggregate identified 48/48
independently matching spot getter results at three historical heads, without
claiming newly performed smaller calls or independently refreshed pool code.
The predeclared three-head 12-pool temporal acquisition then completed all
64 origin reads, including 12 bounded exact-hash aggregate calls, 45 runtime
code observations, six reconstructed canonical header checks, and one chain
check. All 264 selected getters and 36 pool-head spot observations validated.
At block 77,474,371, 88/88 raw aggregate child responses exactly matched
independent earlier direct getter bytes. At blocks 77,457,375 and 77,486,951
the observations are aggregate-only, not independently corroborated state.
Total 51.786 seconds with 525 ms minimum observed post-response pacing;
this is actual historical acquisition time, not live-head readiness.

The sealed temporal proof retains all 912 conditional route-size ceilings:
821 nonpositive gross, 91 positive/inconclusive, zero withheld. By head:
271/33, 266/38, 284/20. Middle 304-row results match the original frozen
bounds exactly. No direct quotes were performed by this spot cohort;
the 53 inconclusive rows at the two new heads are not profitable candidates.
The original fixed 304-row cost study retains 266 nonpositive ceilings
both gross and with the historical 5 bps fee-only scenario, and 285 under
the explicitly assumed additional $0.05 gas reserve (19 still inconclusive).
This assumption is not a measured gas cost floor. See the independently
replayable V3_COST_CEILING_RESEARCH.md, V3_SPOT_ONLY_BOUND_V3.md,
V3_SPOT_AGGREGATE_PLAN.md, V3_TEMPORAL_SPOT_AGGREGATE_RESEARCH.md,
V3_TEMPORAL_SPOT_BOUND_V1.md and predeclared V3_TEMPORAL_CANDIDATE_POLICY.md.
No current observation, confirmed profit, emitted transaction, or live
runtime promotion is asserted.

Integrated verification caught a pre-existing parallel scheduler timing defect:
the first complete run had 605/606 monitor tests passing, with the existing
global pacing assertion failing under concurrent CPU load. A deterministic
synthetic transport stalled synchronously for 35 ms after the scheduler's
pre-entry timestamp; it reproduced approximately 0.69 ms actual observed
invocation separation versus the configured 20 ms. The narrow correction
anchors the parallel delay conservatively after synchronous transport entry
returns, guarding synchronous reentrant reservations as well. No request cap,
circuit behavior, authorized method, transport retry behavior, or serial
post-completion pacing was relaxed. The two new deterministic regressions and
all 13 bounded-read/provider-limit tests passed after the fix. This verifies
software scheduling only, not a fresh provider latency improvement.

The rerun after pacing correction and temporal/cost dashboard projection:
269 monitor source/test syntax files, five reviewed runtime dependency
closures, existing Hardhat compile; **697 checks passed** (612 monitor,
69 isolated EVM, 16 legacy; zero failures or skips). The dashboard
projection verifies the sealed archive scope and per-head source distinctions
and independently recalculates all 912 ceilings. The 49 focused data/API/UI
checks passed. No change to the archival 408-test label.

### Exact direct follow-up of all new inconclusive ceilings

The policy was frozen before observing new temporal spot values. A separate
approved manifest enumerated every positive-inconclusive gross bound at
the two new historical heads in chronological/principal/path order, 33 +20
rows; no economics-selected subset, no re-quotation of the middle head.
Actual 87/160 origin requests (9 fixed identity/header, 78 exact distinct
quote keys; 67 cache hits), strict minimum observed 526 ms, 60.154 seconds.
Both heads passed reconstructed canonical before/after and exact quoter
runtime hash checks. 53 planned rows retained: 47 actual direct quotes,
six unavailable from three unique clipped-price-limit leg keys; zero
unattempted/incomplete/canonical-withheld. All 47 were gross negative
and negative under the historical 5 bps fee and assumed $0.05 reserve
scenario; zero conditional bound violations. The other 555 new-head
rows are conditional exclusions, not actual quoted losses.

The closest $10 direct return was a gross shortfall of $0.000109 at
77,457,375, or $0.055109 estimated loss after the historical fee
reference and assumed budget. The best $1,000 observed route at that
head lost $8.897370 gross. At 77,486,951 the best $10 and $1,000 actual
follow-ups lost $2.389554 and $905.981027 gross respectively. No fresh
loan availability, measured gas, current quote or actual trade.
The middle prior archive remains 288 quoted /16 unavailable, not new
observations. See V3_TEMPORAL_DIRECT_FOLLOWUP.md and pinned offline
replay (eight focused tests passed).

Final integrated verification: 273 JS source/test syntax checks and five
reviewed runtime boundaries, existing Hardhat compilation. **708 checks
passed** (623 monitor, 69 local EVM, 16 legacy, zero fails/skips). The
actual direct-follow-up data projection validates 59 pinned archives,
independent raw journal, exact calldata and raw quote fields, same-route
net assumptions and the full denominator. Owner-only research dashboard
version 9, source 79bb0d066411c99ec40a1454c631b0b4af8fad26, actual desktop
render checked; projection SHA
3cb94736b21264667d726b5c7bed29e4b49b9acf10d9b8e321020922480e2b59.
No live trading, funds or security release approval.

### Historical evidence overlap and newer Aero registry

A retrospective ledger independently replays six pinned direct research
archives and normalizes structural route-head-size identity without
asserting adapter or caller-context equivalence. 1,400 source occurrences
resolve to 1,066 structural keys across four historical hashes: 457
direct numeric keys (none gross-positive), 58 direct unavailable only,
551 conditional exclusion only, zero conflicting keys. 334 repeated
occurrences include 304 explicitly carried middle-head records; the
other repeated numeric rows can reuse exact leg receipts and must not be
called independently observed new trades. Four conditional exclusions
at 77,486,951 also have separately archived historical direct views,
all below the conditional gross ceiling. These are selected historical
archives, not a market-wide opportunity count or probability; unknown
outcomes do not equal losses. See DIRECT_EVIDENCE_LEDGER.md.

A predeclared NEW Aero Stage A registry-only study (exact historical
77,486,951) expanded discovery across five pairs and both newer Basic
factories plus the new CLFactory signed lookup. All enabled CL spacings
were acquired without truncation: [1,10,50,100,150,200,250].
59/59 origin reads, 45/45 lookup slots, strict observed minimum 526 ms,
41.758 seconds, reconstructed canonical pre/post matched. Four known
factory/registry/metaquoter fingerprints matched; a fifth new CLFactory
fingerprint was observed but not approved. 14 distinct nonzero factory
lookup addresses (one already known, 13 new to this research scope),
four Basic and ten CL, 31 zero returns, zero unknown. Per-pair nonzero
counts native USDC/EURC 4, USDC/USDbC 1, EURC/USDbC 0, USDC/WETH 5,
USDC/cbBTC 4. The zero EURC/USDbC pair across these newer factory
slots does not establish a market-wide liquidity absence. Discovery
does not establish pool runtime, membership, liquidity, pricing or
effective fees/hook/consumed-input. No CL reuse of standard V3 math.
See AERO_NEW_REGISTRY_DISCOVERY_RESEARCH.md and the actual pinned
compressed archive + independent journal (six focused tests passed).

A separate fixed 14-pool large-swap stream captured actual native-USDC
signed swap pressure, selecting the first two distinct chronological
qualifying blocks by predeclared $1,000 absolute single or cumulative
per-pool threshold, without quote results or threshold adjustments.
570 heads, 551 logs, 117.080 seconds, five control messages, both
subscriptions acknowledged and unsubscribed, no recorded integrity
issue, no missing selected anchor. The two provisional triggers at
77,511,951 and 77,511,964 had recorded native USDC deltas
+1,223.692500 and +3,055.040000 respectively. They require independent
exact parent/event-hash reconciling headers and scoped logs before
any direct before/after quote plan can be authorized. See
V3_SHOCK_STREAM_RESEARCH.md; no profit claim from observed activity.

The separate fixed Stage B Basic identity/state qualification re-observed
all four nonzero Basic lookup addresses (six zero slots retained):
89/89 actual historical requests in 68.221 seconds, min observed 525 ms,
canonical reconstructed pre/post anchors matched. Exact factory/registry
membership, clone target, token/scale and reserve/metadata/balance
checks passed for four pools, all labeled identity-only. Registered
does not mean useful liquidity: USDC/EURC volatile stored reserve views
were only 996 USDC base units (0.000996 USDC) and 1,006 EURC base
units (0.001006 EURC), and WETH/USDC stable was empty (both zero).
WETH/USDC volatile held historical raw balances 1593156355605670463243
WETH and 2617146663074 USDC units; USDC/cbBTC volatile held
638322731327 USDC and 1254489234 cbBTC units. Both factory max fee
config 2000, default values 5/30 bps stable/volatile, unpaused,
configured published fee modules, zero MEV module observed. All
three volatile raw overrides zero (not an effective zero fee).
Stable implementation/module have new observed fingerprints only,
not equivalent verified source. No effective caller-specific fee,
full input consumption, quote or eligibility established. See
AERO_BASIC_IDENTITY_STAGE_B.md; nine focused tests passed including
independent actual compressed receipt replay.

The independently authorized 11-read exact header/log follow-up
reconciled both original provisional shock anchors, no substitution:
all 3 and 5 scoped raw log keys, triggering signed amounts, and four
parent/event exact header pairs with full pre/post reconstruction
matched. 11.679 seconds, min observed 528 ms, no failures. Four focused
tests including independent original stream/exact source/journal replay
passed. No provider completeness or independent consensus proof, pricing
or profitable outcome. See V3_SHOCK_STREAM_RESEARCH.md.

Intermediate integrated verification of the registry, deduplicated
evidence, Basic identity and exact shock research checkpoints:
289 monitor JS source/test syntax checks, five static runtime
boundary closures, existing Hardhat compile; **745 passed**
(660 monitor, 69 local EVM, 16 legacy; zero failures/skips).
The registry/ledger dashboard projection (56 focused data/API/UI checks)
is separately verified; the broader actual shock/identity presentation
and the direct quote follow-up are subsequent increments, not included
in this checkpoint's release label. No trading or production eligibility.

The actual shock direct before/after lane completed every fixed row:
197 origin reads (208 including independent trigger reconciliation),
80 unique quote views and 16 in-head cache hits, all four canonical
rechecks, 48/48 direct historical quotes, 24/24 paired comparisons.
141.273 seconds, min observed 525 ms, no failure or unavailable row.
11 matched gross outcomes improved and 13 worsened, none unchanged;
all 48 were nonpositive gross and after observed fee-reference and
assumed-reserve scenarios. Best $1,000 event-head gross results
−0.612633 and −0.414687 USDC; the maximum matched-route improvements
+0.304698 and +0.139780 did not produce profit. Both exact trigger
blocks also show later same-direction swaps across other watched
pools within the block; end-block observations cannot establish
intermediate state or causal response. See V3_SHOCK_DIRECT_RESEARCH.md
and V3_SHOCK_TRANSACTION_BOUNDARIES_RESEARCH.md.

The fixed same-hash newer Basic volatile cbBTC/USDC mixed cohort
evaluated all 16 declared V3-to-Aero and Aero-to-V3 paths with
$10/$1,000 native USDC principal, independently revalidating prior
Basic identity, V3 direct identity/runtime/precision and canonical
head. 143/143 actual origin reads (66 fixed prechecks + 1 final
header, 16 V3 exact direct views, ten distinct Aero amount contexts
each with six fee/output views), 6 cache hits, 101.938 s, minimum
observed 525 ms. All 16 conditional non-atomic chained view rows
returned, no unavailable or withheld, and zero positive gross,
fee-only or after-assumed-reserve estimates. All 10 Aero contexts
observed 30 bps under the exact tested base/total/metaquoter
sender-argument settings, zero MEV fee/toxic false, and all three
output views matched whole-raw-unit fee-floor arithmetic. This does
not establish actual token consumption, arbitrary caller fee,
atomic swap, real costs or execution. Best $10 gross −0.021476
(reference-fee-only −0.026476; assumed-reserve −0.076476);
best $1,000 gross −4.276344 (−4.776344 and −4.826344).
Separate published source/actual identity, no CL hook or stable
pricing assumptions, no new profitable candidate. See
AERO_CBBTC_CROSS_VENUE_PLAN.md (seven focused tests, independent
compressed actual result/journal replay).

Final integrated verification of all completed registry, Basic identity,
shock before/after and newer Aero/cbBTC evidence lanes: 298 JS source/test
syntax files and five reviewed runtime boundaries, existing Hardhat
compile; **772 checks passed** (687 monitor, 69 isolated EVM, 16 legacy;
zero failures/skips). Owner-only dashboard version 10, source
1c867f77aaf65253d63a2a944151ab9d7ed198f0, actual desktop rendered
reserve/identity, shock and conditional cbBTC panels inspected with
correct exact decimal values and no verified positive result.
Projection SHA-256
9e4daed7f79aefe335861ac33c67bc0688ebf22e402177b25147ac5a0995ac33.
Dashboard validates 80 immutable archives and preserves the archival
408-test label. No trading, deployment of financial contracts,
fund movements, measured execution costs or security approval.

### Historical transaction-receipt identity and event parity

The predeclared follow-up to the two actual shock blocks completed 17/17
read-only calls, all eight original transaction receipts matched one scoped
Swap each. Across 24 returned logs, 16 token Transfer event claims reproduce
the signed pool-side Swap deltas exactly. Independent replays matched 8/8
reported transaction index/hash entries and bloom subsets, across 377
reported transaction hashes in the two blocks. This does not establish
receipt-root or transaction-root inclusion, provider completeness,
intermediate transaction state, pricing, or positive returns.
See [V3_SHOCK_TRANSACTION_RECEIPTS_RESEARCH.md](docs/V3_SHOCK_TRANSACTION_RECEIPTS_RESEARCH.md).

### Compute budget and monitoring cadence

Actual archived WebSocket raw-notification bytes, measured separately
from local quote arithmetic: 1,666,313 bytes in a 117.080-second
14-pool capture (570 heads, 551 logs). At the documented default
0.04 CU/byte, the sampled delivery rate is about 569 CU/s; if sustained
for 30 days, approximately 1.476 billion CU, far above the published
30 million CU/month free allowance. This is a short rate proxy, not
provider billing, account status or a market-wide rate. Three distinct
archived sessions total 1,716,280 bytes; no inferred missing-session usage.
The offline planner explicitly rejects unknown or insufficient confirmed
quota, protects a reserve, and does not enable monitoring even when the
hypothetical budget fits. No provider request or paid plan is triggered.
See [PAPER_MONITOR_BUDGET_RESEARCH.md](docs/PAPER_MONITOR_BUDGET_RESEARCH.md).

### Bounded additional venue identity and receipt-commitment evidence

At the same fixed registry anchor, 188/188 dedicated read-only CL identity
calls verified ten returned clone/registry/configuration rows, including three
zero in-range-liquidity observations (not full depth) and one unknown
resolved hook explicitly not queried or invoked. Spacing defaults and
fee ceiling are configuration, not effective swap fees. Source
equivalence and input consumption remain unverified; no CL quote.
Separately, 21/21 Curve StableSwap-NG registry reads yielded eight distinct
nonzero indexed lookup addresses (four each for native USDC/USDbC and
USDC/EURC); these are not yet qualified pools or an exhaustive registry.
See [AERO_NEW_CL_QUALIFICATION_COLLECTOR.md](docs/AERO_NEW_CL_QUALIFICATION_COLLECTOR.md)
and [CURVE_NG_REGISTRY_DISCOVERY_RESEARCH.md](docs/CURVE_NG_REGISTRY_DISCOVERY_RESEARCH.md).

An independent receipt-trie implementation matched official Ethereum
trie fixtures and official Base typed deposit/receipt-root vectors.
The fixed follow-up used 7/7 historical calls and validated 377 receipts
and 964 logs against the two original reconstructed header receipt roots,
including all eight earlier scoped event logs. All eight independently
sampled full receipt records agree exactly; transaction-body root, full
and intermediate state, current state, and price/profit are not proven.
See [V3_TRANSACTION_BOUNDARY_FEASIBILITY.md](docs/V3_TRANSACTION_BOUNDARY_FEASIBILITY.md).

The revised budget planner incorporates the documented Base free-tier
ten-block maximum per eth_getLogs request: at nominal 200 ms block cadence
the illustrative continuously chunked history plan exceeds the free
quota even before actual market verification. Its sampled alternative
remains explicitly hypothetical. The new local SQLite reservation/debit
ledger (Node 22.13+ with node:sqlite required for that optional module,
Node 24 tested) commits conservatively reserved quota, rejects conflicting
IDs/overlapping windows, survives process exit and retains unknown or
overrun budgets; no real capture, scheduling, provider billing claim,
auto-refund or paid upgrade is enabled.

### Actual range-vs-stream historical comparison

The same complete recorded chronology (570 consecutive archived headers,
14 fixed addresses, 7,980 pool-block cells) was recollected through the
documented free-tier ten-block range limit: 57 fixed eth_getLogs calls,
four endpoint header rechecks and one chain check, no retries. In 51.506
seconds, all 62 requests completed; all 551 WSS scoped events matched
returned normalized identities, zero missing/additional/conflicting
observations, 341 both-returned-empty blocks (not no state change).
Method-weighted documented estimate 3,500 CU vs 66,692.52 CU for the
prior observed WSS payload and controls: about 19× lower for this exact
historical sample, not provider billing, realtime monitoring, provider
completeness, market-wide coverage, state or execution proof.
See [BASE_SHOCK_RANGE_PARITY_RESEARCH.md](docs/BASE_SHOCK_RANGE_PARITY_RESEARCH.md).

The subsequent published CL verifier reference study independently
matched actual archived runtime bytes for three dependencies using
documented library/immutable/auxdata replacements. Fourteen selected
source-file metadata comparisons (13 unique files) matched, but no full
independent compiler rebuild or dependency closure exists. The new
linked library and mutable hook dependency state remain unobserved.
No effective-fee or consumed-input confidence inferred. See
[AERO_NEW_CL_SOURCE_REFERENCE.md](docs/AERO_NEW_CL_SOURCE_REFERENCE.md).

Integrated corrected verification: 327 JavaScript source/test syntax checks
and five reviewed runtime dependency boundaries; **846 automated tests
passed** (761 monitor, 69 isolated EVM, 16 legacy; no failures or skips).
The optional exact local public-verifier metadata test used retained temporary
reference bytes, not a production dependency. The initial integration
reproduced a real archive-to-UI boundary regression: the concatenated
notice length 5,537 exceeded the existing 5,000-character contract; the
browser correctly withheld the archive. Condensed the notice without
widening validation, added an actual serialized API-to-browser-contract
regression, and explicitly reviewed the single pure budget-projection
dependency added to server (29 modules; collectors and persistent ledger
remain unreachable). All four initial failing checks passed on the full
corrected rerun. Owner-only dashboard version 11, actual desktop rendering
and cadence disclosure inspected; projection SHA-256
d6e5aec23470b5ebbb4cfe353347252eb11e3b35ef17ca6b7ffcc48bd0aadab9.
Its 92 pinned research archives preserve the 408 historical test-count
label, earlier denominators, and separate sampled vs actual result lanes.
No measured bill, live coverage, real positive candidate, trade or funds
movement; no mobile or independent security-review claim.

### Curve identity follow-up (same fixed prior head)

101/101 calls (77.338 seconds, minimum 537 ms spacing) were collected
for all eight original indexed StableSwap-NG lookup rows. Both header
checks passed; all eight are observed plain registrations with two
six-decimal tokens, expected published blueprint, correct reciprocal
indices and zero base pool. Four native USDC/USDbC rows have standard
asset types [0,0], identity-only candidates for a later frozen reserve
review. Four native USDC/EURC rows have asset type 1 in the EURC slot
and are withheld by the predeclared standard-asset scope. No missing
rows, substitution, or effective price/fee/input consumption evidence.
Separate public metadata comparison reproduced previously observed
factory, views and math runtime bytes but did not independently compile
the whole dependency closure or obtain verified plain/meta implementation
source. Factory/math official pinned source uses a different compiler
EVM target from the verifier content. No executable or quote admission.
See [CURVE_NG_STAGE_B1_ACTUAL.md](docs/CURVE_NG_STAGE_B1_ACTUAL.md)
and [CURVE_NG_VERIFIED_SOURCE_REFERENCE.md](docs/CURVE_NG_VERIFIED_SOURCE_REFERENCE.md).

For the four fixed historical WETH V3 pool deployments, a separate
public verified-compiler artifact comparison applied exact declared
immutable transformations and matched the stored runtime to all 16
independently archived code reads (four pools × four anchors).
The audited official main-source content hashes also match, while the
public verifier labels all four match (not exact_match), not an
independent full compiler rebuild/dependency/call-path proof. The
writer-invariant flag remains false; no common transaction-boundary
state, price, or trade reconstructed. A separately predeclared 41-read
parent/event spot/tick getter proposal is offline only and must remain
conditional pending proof. See
[V3_SHOCK_SOURCE_PROVENANCE.md](docs/V3_SHOCK_SOURCE_PROVENANCE.md)
and [V3_SHOCK_SPOT_BOUNDARY_FEASIBILITY.md](docs/V3_SHOCK_SPOT_BOUNDARY_FEASIBILITY.md).

Integrated Curve/source-provenance follow-up: **859 tests passed**
(774 monitor, 69 isolated EVM, 16 legacy; no failures/skips), 338 JS
source/test syntax files and five runtime boundaries. Optional real public
metadata reference tests used retained temporary reference bytes. No
further dashboard publication was needed for this follow-up; the private
historical dashboard remains version 11. A separate four-pool Curve
reserve-only plan is the next evidence gate, not a quote authorization.

### Curve standard-pool historical observations and resource triage

B2 completed all 74 authorized read-only calls (57.100 seconds, minimum
530 ms observed spacing), same header recheck and all eight original
rows retained. Four USDC/USDbC standard registrations report tiny or
zero balances, respectively in their recorded token order:
[1015296,985245], [0,0], [103032,97007], [99965,108045] native
six-decimal units. Pool/factory balances, fee parameters and all eight
raw token holdings reconcile numerically with reported pool plus admin
balances. Rates 10^30 for both tokens; raw configured fee 4,000,000,
admin 5,000,000,000 and offpeg multiplier 20,000,000,000; A_precise
10,000/10,000/20,000/20,000. These are observed raw configuration,
not usable reserves or effective prices/fees. Four USDC/EURC rows
remain withheld for nonstandard asset type.

All 32 fixed historical direction/size/pool rows retained (16 numeric
conditional raw-output holding bounds, 16 EURC withheld). Each numeric
bound is below the nominal 10 or 1,000 input-token numerical quantity;
this is not a cross-token valuation or a roundtrip loss proof. It
supports deferring resource-intensive nominal quote requests for these
dust/empty pools. No quote, actual consumed input, actual execution
liquidity, or trading admission inferred. See
[CURVE_NG_STAGE_B2_ACTUAL.md](docs/CURVE_NG_STAGE_B2_ACTUAL.md)
and [CURVE_NG_HOLDING_CAP.md](docs/CURVE_NG_HOLDING_CAP.md).

Public exact-address verifier data independently reconstructed all four
installed standard Curve runtime bytes from their common 21,905-byte
compiled prefix and 2,144-byte immutable suffix; prefix additionally
matches the observed plain blueprint code at an explicit location.
Ordered factory/token identities, rates and asset types align with B1.
Verified source differs from the pinned official compiler target
(Paris vs Shanghai) and final LF. No independent whole compiler build,
source equivalence, actual consumed input or quote eligibility.
The isolated two-coin Views arithmetic experiment is synthetic only:
eight positive synthetic cases checked against independent rational
root approximation and 17 unsupported inputs withheld. Pool get_dy
delegates to Views; agreement between the two calls is shared-callee
consistency, not independent deployed parity. No actual dust pool
quote and no runtime gate integration.
See [CURVE_NG_STANDARD_POOL_SOURCE_REFERENCE.md](docs/CURVE_NG_STANDARD_POOL_SOURCE_REFERENCE.md)
and [CURVE_NG_TWO_COIN_VIEW_EXPERIMENT.md](docs/CURVE_NG_TWO_COIN_VIEW_EXPERIMENT.md).

The bounded 41-read V3 historical endpoint cohort completed all calls
(29.234 seconds, min 525 ms), including 32 getters, 16 pool/head values
and four complete header rechecks. All four terminal Swap event
triplets match independent end-state observations, and four silent
pool parent/end triplets agree. These establish 24 field agreements,
not an absence of unlogged interim changes, exact common transaction
boundary state, carry-forward, quotes or eligibility; comparative
common boundary rows remain zero.
See [V3_SHOCK_SPOT_ENDPOINT_RESEARCH.md](docs/V3_SHOCK_SPOT_ENDPOINT_RESEARCH.md).

The offline retrospective range cursor and quota reservation ledger adds
durable single-writer reservation, no automatic retry/refund, explicit
gap/reorg outcomes, exact <=10-block adjacent ranges, and separate
caller-attested quota allocation after shared reserves. The actual
570-block archive replay is tested offline with synthetic quota input.
The account's actual quota remains unknown; the dashboard session
redirected to sign-in, and no login attempt or account change was made.
Neither ledger is wired to live provider capture or autonomous scheduling.
See [RETROSPECTIVE_RANGE_LEDGER.md](docs/RETROSPECTIVE_RANGE_LEDGER.md).

Integrated B2/endpoint/budget-ledger verification: **889 automated
checks passed** (804 monitor, 69 isolated EVM, 16 legacy; zero
failures/skips), 354 JS syntax source/test files and five runtime
boundaries. Optional retained public verifier references reproduced
actual metadata comparisons. The local quota ledgers, experimental
nominal arithmetic and historical origin collectors remain unreachable
from active runtime closures. No trade, quote through dust pools,
source-equivalence or interim-state promotion.

### Resource-first Curve continuation and flow-stratified direct views

The exact same-head Curve-NG USDC/USDbC indexed continuation 4–11
completed 18/18 historical reads (16.412 s, min 538 ms); eight distinct
nonzero lookup addresses, no duplicate/zero/unknown/withheld in the
fixed continuation, not exhaustive membership. A separately constrained
23/23 token-only holding census (20.976 s, min 530 ms) used only the
two known token contracts as call targets, all eight lookup addresses
as fixed balanceOf arguments. Six pairs were literal zero; index4
5951/5595 and index11 92840/99151 raw six-decimal USDC/USDbC.
All eight fell below the nominal 10-million-unit-per-side resource
threshold, not assumed usable liquidity or a proven loss.
No quote requests made through these addresses. See
[CURVE_NG_CONTINUATION_ACTUAL.md](docs/CURVE_NG_CONTINUATION_ACTUAL.md)
and [CURVE_NG_CONTINUATION_HOLDINGS_ACTUAL.md](docs/CURVE_NG_CONTINUATION_HOLDINGS_ACTUAL.md).

In contrast the independently identified older Base Curve plain
4pool completed 39/39 historical identity and reserve getter reads
(34.925 s, min 525 ms). Exact factory and implementation fingerprints
match separately obtained public compiler runtime; canonical proxy,
factory index and reciprocal direct coin indices, four ordered
precisions, four individual/vector/factory balance observations and
all four raw holding/admin residual relationships agree. Stored
token balances: USDC 26538.926972, USDbC 25983.929003, axlUSDC
26351.222125, crvUSD 42320.410023193646525074. These are token
units, not assumed USD or executable depth. No quote/fee-effective
pricing, actual consumed input or funding claim.
See [CURVE_BASE_LEGACY_4POOL_RESEARCH.md](docs/CURVE_BASE_LEGACY_4POOL_RESEARCH.md).

Separately selected 8 flow strata from the earlier fixed 570-block
archive (504 Swap claims, 9 excluded prior evaluated head
observations, 495 eligible claims; 8 empty stable strata retained),
by signed direction/pair/chronology and largest observed absolute
USDC flow, not price outcomes. A 78/78 origin aggregate observation
(61.358 s, min 525 ms) rechecked six historical heads, 28 pool/head
observations and 243 child results. All 168 route/size ceilings:
138 conditional gross nonpositive, 6 further against the historical
reference premium, 10 further assuming a gas reserve and 14
inconclusive; zero withheld. These are conditional marginal ceilings,
not prices or profitable candidates. An independent Python audit
(`python monitor/test/audit_flow_spot.py`) manually decoded all 243
aggregate children and recalculated all 168 bounds and exact 14/154
selection; maximum after assumed costs 5.303974 USDC upper, not
a return quote.

All 14 predeclared inconclusive cbBTC rows were compared using
201/201 read-only historical requests (143.037 s, min 525 ms).
140 direct same-hash getter bytes match prior aggregate child results,
20 unique quote views/8 reuse hits, all 14 conditional non-atomic
chained views returned numeric observations: none gross-positive
or positive after the historical reference fee or assumed reserve.
154 prior conditional exclusions stay unquoted, not proven losses.
The highest observed nominal $10 chain returned 7.654659 USDC
(loss 2.345341 before modeled costs); highest $1000 nominal chain
returned 94.882564 USDC (loss 905.117436 before modeled costs).
The maximum positive upper bound was misleading because marginal
price does not establish available execution depth. No actual input
consumption, loss realized, gas measured, funding or execution;
no candidate eligible, no trade.
See [BASE_FLOW_STRATIFIED_SPOT_ACTUAL.md](docs/BASE_FLOW_STRATIFIED_SPOT_ACTUAL.md).

A further independent, purely offline resource-triage replay retains
all original 168 rows and actual second-view receipts. Under explicit
fixed-fee, marginal-price and distinct-pool same-hash assumptions for
the nominal view amount only, the six unique observed first-leg views
would have made all 14 second-leg quote calls conditional exclusions,
with maximum nominal refined return ceiling 94.895383 USDC for 1000
nominal units, 7.654742 for 10. Counterfactual 6 vs 20 unique quote
origins and 187 vs observed 201 total, actual calls/CU saved zero.
No measured performance gain or actual transaction P&L claim.
Four separate Python unit/replay tests passed. See
[V3_FIRST_VIEW_RESOURCE_TRIAGE.md](docs/V3_FIRST_VIEW_RESOURCE_TRIAGE.md).

The legacy four-coin Curve pool was then compared directly with
historical Pancake100 and Uni100 control views at Base block 77486951.
51/53 maximum requests, canonical recheck matched, 8/8 chained
nominal USDC view comparisons numeric; all gross-negative. Best
10 USDC returned 9.999475; best 1000 returned 999.797511, both
Pancake100→Curve. With historical 5 bps reference and assumed
0.05 USDC reserve the differences are −0.055525 and −0.752489 USDC.
No actual consumed input, liquidity funding, transaction gas,
atomic execution or current price verified, no actual financial return.
See [CURVE_LEGACY_4POOL_COMPARE_RESEARCH.md](docs/CURVE_LEGACY_4POOL_COMPARE_RESEARCH.md).

## Deeper historical WETH cross-family candidate triage

Fixed event selection from archived 570 heads/551 returned logs, excluding
previously sampled parent/event heads. A new Uni500 positive signed event
of 13,035.927552 native USDC at 77512004 and its exact parent were selected
before analysis. Exactly 93 read-only observations checked both canonical
heads, Basic stored reserves and token holdings, V3 identity/active
liquidity/spot, and historical Aave reference 5 bps. Basic reserves and
balances were identical across the two heads, 1593.011130878944466313 WETH
and 2,617,385.252424 native USDC. No quote was made. Four of eight linear
zero-Basic-fee optimistic marginal rows were conditionally excluded.

Integer constant-product saturation plus fixed-fee monotone V3 marginal
ceiling reduced the eight fixed $1000/$5000 scenarios to six conditional
exclusions and two $1000 Aero→Uni500 gross-inconclusive upper bounds
(+0.571114/+0.784203 USDC after historical 5 bps reference and assumed
0.05 reserve). These were upper envelopes, never quote results. See
[WETH_DEPTH_SIZE_CEILING_ACTUAL.md](docs/WETH_DEPTH_SIZE_CEILING_ACTUAL.md).

A subsequent frozen 39-read fee-only historical study observed both exact
remaining $1000 first-leg sender-argument contexts, six getters all 30 bps,
zero MEV and false toxic in direct and metaquoter fee observations. Under
the reviewed fee-first CP saturation/marginal scenario, both conditional
gross upper bounds are now negative (−1.881106 and −1.668656 USDC), or
−2.431106 and −2.218656 after historical lender reference and assumed
reserve. No actual amount-out quote, transferable fee context, deployed
execution fee, consumed input, loan availability, measured gas, atomic
trade or realized profit. Keep six earlier exclusions and two observed
contextual conditional exclusions distinct. No more quote reads justified
for this exact amount/head scope. See
[WETH_DEPTH_FEE_CONTEXT_ACTUAL.md](docs/WETH_DEPTH_FEE_CONTEXT_ACTUAL.md).
The additional independent replay file
`base-2026-12-31-weth-depth-context-ceiling-result.json` preserves the exact
contextual upper scenario with both pinned source families.

Additional offline verification independently groups 30 actual nominal
rows into 18 same-path groups and retains unresolved size intervals,
rather than extrapolating sampled returns or average return ratios.
Four unsupported Curve paths explicitly abstain. Twelve flow groups
retain possible midpoint research probes only; two older V3 paths
conditionally need no additional samples in the fixed domain. See
[SIZE_INTERVAL_SCREEN.md](docs/SIZE_INTERVAL_SCREEN.md).

An independent cost-accounting audit joins 16 exact separately sealed
complete historical result/journal pairs: 1,069 observed requests,
28,116 modeled method CU under published rates. Among 916 exact
hash-pinned view/code observations, 804 distinct structural keys, 112
cross-run repeated observations, zero conflicts. No actual savings,
safe cache equivalence, account billing or remaining quota proven.
See [ADDITIONAL_ARCHIVE_BUDGET.md](docs/ADDITIONAL_ARCHIVE_BUDGET.md).

## Fresh selected flow, first-boundary ceilings and lower-fee venue prerequisites

A distinctly frozen 06:53–07:00 UTC prospective declaration was executed once
at 06:53:01.397 UTC; the earlier 06:45–06:50 proposal remained unexecuted.
One reconstructed latest header established a disjoint 300-block historical
window, 77547743–77548042, with 1,200 exact scoped pool/block cells. 42/47
maximum origin reads, 75 returned pool logs / 69 Swap events. Predeclared
non-economic selection found one positive signed native-USDC event
(+1068.295668 USDC, Pancake100, block77547770); no qualifying negative
stratum, no replacement. Exact parent/event 77547769/70 reconciled with
returned scoped log identity, not independent completeness or price proof.
See [WETH_PROSPECTIVE_RANGE_ACTUAL.md](docs/WETH_PROSPECTIVE_RANGE_ACTUAL.md).

Separate spot-only followup 23/23 exact read requests, eight pool-head
observations and 70 aggregate getter results, retained 48 conditional
route-size rows: 46 gross nonpositive, two additional nonpositive after
historical 5 bps reference, no inconclusive or withheld rows. Event best
$1000 linear gross upper +0.033797 USDC, after reference fee −0.466203,
after assumed 0.05 reserve −0.516203. The two tiny positive gross upper
rows are not quotes; exact rational fee-only necessary bound excludes all
sizes in this standard fixed-fee model. No actual available funding,
measured gas, consumed input or current price. See
[WETH_PROSPECTIVE_SPOT_SCOPE.md](docs/WETH_PROSPECTIVE_SPOT_SCOPE.md).

A new conditional first-possible-tick directional ceiling incorporates
known active liquidity and conservative continuous integration until the
first possible tick boundary, then optimistically unlimited liquidity at
that boundary marginal price. It never assumes unknown bitmap or ticks.
Independent exact-rational peer review and pinned replay: 288/288 actually
quoted historical routes and 341/341 unique historical quote legs with no
observed violations (retain 16 unavailable original paths); actual nominal
output/consumed input and independent deployed equivalence not established.
Fresh $1000 event U100→P100 gross upper tightens from +0.033797 to
−0.091575 USDC; $10 upper +0.000244. All 48 fresh fixed rows have a
conditional affine closed-native-USDC all-size zero-funding-fee + assumed
0.05 reserve exclusion witness, with no quote, actual lender fee or gas
claim. See [V3_FIRST_BOUNDARY_CEILING.md](docs/V3_FIRST_BOUNDARY_CEILING.md).
This clarifies why repeated size sampling in the same markets is unlikely
to produce a useful edge, not that future markets are always unprofitable.

Separately, fixed same-head new Aero CL spacing-1 stable asset coverage
qualified meaningful literal token holdings: 14/14 reads, two selected pools
and four balances at 77486951, EURC 135038.173235 / USDC30694.718856 and
USDC4931.148997 / USDbC2995.037218 (not usable reserve or depth). Preserve
35 prior registry slots and excluded WETH zero in-range liquidity.
Four actual runtime roles match public verifier transformed byte strings,
including linked library; no independent compiler or complete source closure.
17/17 later storage-only config observations on exact pools retain raw
pips tuples (60,500,1900000,false,0) and (53,200,1400000,false,0), both
stored blockFee zero, *not* zero or applied effective fee. Known config
pointers are observed, never invoked. Separate public source witness confirms
standard CL Swap event ABI, and subsequent five exact read-only code
identity observations match the public transformed MEV and tape pointer
runtime expectations at historical 77486951. No module calls, new quote,
oracle/discount context, actual fee, input consumption or execution.
See [Stage C holdings](docs/AERO_CL_SPACING1_HOLDINGS_ACTUAL.md),
[linked source reference](docs/AERO_CL_LINKED_LIBRARY_HOOK_SOURCE_REFERENCE.md),
[raw configuration](docs/AERO_CL_SPACING1_HOOK_CONFIG_COLLECTOR.md),
[MEV/tape identity](docs/AERO_CL_MEV_TAPE_CODE_IDENTITY_ACTUAL.md).
The source-backed next research direction is a separately scoped fresh
stable-asset event count/cohort with same-head eligible controls; no
dynamic-hook pathway promoted to ordinary V3 arithmetic or execution.

## Fresh stable-asset activity census

Independent comparison of ten pinned actual archives confirms the ordinary
EURC subset quoted 4/24 planned rows (20 unavailable) at fixed historical
block 77474371, all observed rows gross-negative; all eight USDbC ordinary
holdout and eight Curve mixed nominal observations were also gross-negative
at their separately identified historical heads. Earlier six ordinary stable
controls returned no logs in a separate 570-block cohort.
See [STABLE_CONTROLS_RESEARCH.md](docs/STABLE_CONTROLS_RESEARCH.md).

A new prospective eight-pool event-only census was frozen before provider
acquisition. Alchemy's documented free-tier ten-block range limit excluded
a 100-block-batch proposal before any call. Actual 107/117 maximum reads,
1,000 disjoint blocks (77556034–77557033), 8,000 pool/block cells and 100
exact ten-block log responses, all empty. Both newly observed Aero CL
spacing1 pools and all six ordinary controls returned zero events. Neither
CL pool selected an eligible anchor; only the base schedule ran. The 67.557s
elapsed and 527ms minimum request separation are observed. Endpoint
rechecks are not provider completeness proof, zero returned logs are not
proof of inactivity elsewhere or no pricing discrepancy. No quote,
receipt follow-up, price, effective fee, input, depth, execution or profit.
See [STABLE_CL_PROSPECTIVE_RANGE_ACTUAL.md](docs/STABLE_CL_PROSPECTIVE_RANGE_ACTUAL.md)
and [AERO_CL_EVENT_CONTEXT_AND_FEE_EVIDENCE.md](docs/AERO_CL_EVENT_CONTEXT_AND_FEE_EVIDENCE.md).
The independent audit explains why event-accounting deltas cannot establish
a charged fee, requested input, or executable route; no fresh event means
no separate receipt-context collector is warranted in this cohort.
The prior verified 1,039-check checkpoint remains a distinct archive;
the current candidate and earlier checkpoints are not additive tests.

## Distinct liquidity architecture: Uniswap V4
Four static-fee hookless ERC20 keys were predeclared at block 77557043.
All 28 historical origin reads completed in 20.799 s. Full manager and
StateView runtime bytes matched the public verifier archive; both official
gitlink differences and lack of independently compiled source equivalence
remain explicit. All four returned nonzero state and exact storage/view
parity, three had positive raw active liquidity and one zero. Raw liquidity
has no spendable-depth or profitability meaning. No initialization-event
proof, quote, live scan or candidate admission. See [actual evidence](docs/V4_HOOKLESS_IDENTITY_ACTUAL.md)
and [source review](docs/V4_HOOKLESS_SOURCE_REFERENCE.md).
The read-only [Maverick V2 identity draft](docs/MAVERICK_V2_IDENTITY_DRAFT.md)
has strict count/page decoding but no transport; factory source and
pagination unresolved. This is a separate research path, not added
market coverage. No transaction, wallet or funds.

The actual two nonzero-active-liquidity cbBTC keys provide a conditional
infinitesimal fee-adjusted marginal ratio of about 1.0045253 in one
direction. This is not a finite-size quote or executable profit. The
smaller key's illustrative virtual local scale is tiny; fixed-liquidity
sensitivity shows why costs and tick boundaries matter. Both directions,
exact rational arithmetic and explicit limitations are in
[conditional marginal triage](docs/V4_CONDITIONAL_MARGINAL_TRIAGE.md).
The next independently reviewable event/depth evidence draft is
[the fixed V4 cohort plan](docs/V4_HISTORICAL_EVENT_CENSUS_PLAN.md).

Verification for this engineering pass: 986 registered monitor tests,
982 passed, 4 optional public-source/preimage checks skipped, no failures;
69 local EVM tests, 16 legacy characterization tests, and 9 independent
Python research checks passed (1,076 combined passing, not additive to prior
checkpoints). Build checked 437 monitor source/test files and 5 runtime
dependency boundaries. Browser preview loaded real archive and expanded all
four states with exact active-liquidity raw strings and explicit limits.
No app-console error was observed; browser extension metadata logging is
unrelated. Source archive audit, 4 exact rational arithmetic cross-checks,
and syntax/boundary checks are separate from the 1,076 count. Not a security
audit, real trading operation, profitable execution or deployment clearance.

Separate [V4 Quoter source reference](docs/V4_QUOTER_SOURCE_REFERENCE.md)
reviewed all 34 verifier compilation source checksums and exact archived
immutable substitutions. The archived quoter explicitly checks full
simulated specified-token delta equality, but no historical Quoter runtime
or model invocation was observed. Its six-read identity-only prerequisite
is pending; even a supported simulated return would not establish settled
input, actual transaction fees or profitable execution.

## Real finite-size V4 negative test
The separate [six-read Quoter identity archive](docs/V4_QUOTER_IDENTITY_ACTUAL.md)
matched both full runtime fingerprints, historical manager binding and
reconstructed header. We then ran the [predeclared finite-size study](docs/V4_FINITE_SIZE_SIMULATION_PLAN.md):
38/38 actual origins including 32 individual single-hop historical simulations,
16/16 exact chained nominal two-leg observations, both ordered paths and eight
fixed sizes. **All 16 gross-negative**, also negative under prior illustrative
loan/reserve and zero-loan-fee with reserve. Best relative gross −0.875% at
$0.10 nominal input, returning 0.099125 USDC. $12.50 best return 6.676308
USDC, a far worse finite result than the infinitesimal discrepancy suggested.
See [actual evidence](docs/V4_FINITE_SIZE_SIMULATION_ACTUAL.md).
The tests use exact provider-returned raw integer amounts and same-block
source-backed simulated full-delta guard; no settled input, atomic route,
actual fees, current liquidity, lender availability, executable trade, or
real profit. No wallet, transactions, or local fork; negative cohort is
not an exhaustive bound for all future markets.

Verification of this pass: 1,024 registered monitor tests, 1,020 passed,
4 optional public-source/preimage tests skipped, zero failures. 69 local
EVM, 16 legacy characterization and 9 independent Python research checks
passed. Total **1,114 combined passing**, not added to previous checkpoints.
Build checked 447 monitor source/test files and 5 runtime dependency
boundaries. The 72 browser-UI unit tests are a subset of monitor, not counted
again. Actual private dashboard preview expanded all 16 rows, correct raw
amount/gas-derived displays and 0 positive count, no section horizontal
overflow at observed 325px content width; no app-console error observed
(browser extension logged unrelated metadata warning). Independent mock
adversarial reviews are not extra counts or security audit. No successful
trade or profit, and no production release.

## Actual four-key V4 event census
The [base-only fixed historical census](docs/V4_EVENT_CENSUS_ACTUAL.md)
completed 109/109 read-only origins over 1,000 time-aligned earlier blocks,
100 ten-block ranges, four fixed keys/4,000 scope cells. All before/after
endpoints and endpoint Manager runtime rechecks matched. The provider
returned one classified Swap on the USDC/cbBTC 500/10 key and no other
scoped events (99 ranges empty); selected raw signed native USDC caller
movement +38.364024 USDC, not a verified fill, shock, or profit. Exact event
block/receipt not reconfirmed; no independent completeness, depth,
transaction state, registration or settlement. Quiet returned activity
motivates broader source-qualified depth and volume discovery rather than
repeating the prior negative sizes. [Source review](docs/DEPTH_SOURCE_REVIEW.md)
documents potential Aero/Hydrex leads, explicit migration/runtime/API
limits and a bounded non-economic selection rule; no market read or
new venue admission. No quote, local fork, or funds risked.

Integrated verification at this checkpoint: build/compile passed, with 454
monitor source/test syntax files and five dependency boundaries checked.
Monitor suite: 1,050 passed, zero failed, four optional source-preimage
checks skipped (269.495 s); isolated local EVM: 69 passed; legacy
characterization: 16 passed; three offline Python research suites: 9
passed (4 + 4 + 1). Total: 1,144 distinct passing checks, not counting
targeted subsets twice. Archived actual event-replay tests are included
in the monitor total; mocks and local EVM do not prove live execution.
The private dashboard preview was inspected with all four scope rows
expanded at 325 px content width: no horizontal overflow or application
console error observed. No positive net candidate and no live trading.

## Actual address-qualified Aero token registry
The [fixed historical lookup study](docs/AERO_TOKEN_REGISTRY_ACTUAL.md)
completed 51/51 origins at Base block 77557033, with 36/36 reconciled
lookup slots, prior exact runtime fingerprints for all three modern
factories, four observed token precision getters, and matching before/after
reconstructed header. New Aero and legacy Aero are separate token
addresses with different code but each returned 18 decimals. Eight
distinct nonzero factory addresses (7 new-Aero, 1 legacy control) and
28 scoped zero responses are archived. These are not proof of pool code,
membership, liquidity, depth, fee context or positive opportunity.
Independent offline replay checked actual exact schedule, raw ABI,
fingerprints and timing; no additional RPC. The historical dashboard
preview showed 8/36, separate identities, all 36 slots grouped into
14 visible expanded groups, no horizontal overflow at 325 px content
width, no application-console error (extension-only metadata warning).

[Separate source follow-up](docs/DEPTH_DISCOVERY_SOURCE_FOLLOWUP.md)
pins current Aero source interfaces and the official indexer schema but
not a confirmed current hosted endpoint. Hydrex factory/deployer static
verifier witness reconstructs archive bytes from metadata/reciprocal
immutables, not an independent compile or historical runtime check;
13 prospective identity reads would be a distinct venue investigation.
The staging statistics endpoint remains unsupported for this purpose.
No quote, economic result, live trade or funds risked in this milestone.

Final integrated verification: build/compile passed, 458 source/test
syntax files and five runtime dependency boundaries. The first full
monitor run exposed one genuine integration regression: exact raw-length
overrides were added for small Aero archives, while the existing invariant
reserves that exception solely for the earlier oversized shock archive.
Removed the unnecessary overrides (digest pins and default 4 MiB cap
unchanged); no test expectation was weakened. Both focused regression
tests passed. Fresh full rerun: 1,075 monitor passed, 0 failures,
4 optional source-preimage checks skipped (285.802 s); 69 local EVM,
16 legacy characterization, 9 offline Python (4+4+1) passed:
**1,169 distinct passing checks**. Targeted subsets and static review
are not added to these totals. No deployed transaction or security
clearance. Static Aero follow-up and Hydrex source witnesses remain
prospective identity-only research, not live routes.

## Consolidated faster actual venue and economics cohort

The founder requested faster, safe iteration. Rather than separate UI
updates and repeated whole-suite checks for each small increment, this
[combined measurement and quote study](docs/FAST_VENUE_BATCH_ACTUAL.md)
retains 535 actual read-only origins across independent fixed historical
scopes. It includes eight Aero exact pool identities, three Hydrex
default identities and raw state rows, 153 classified Aero returned swaps
(141 concentrated in two new Aero pools), Hydrex same-cohort zero returns,
two active CL raw configuration/holding observations, and the successful
119-read variable-fee Basic conditional quote study. Prior Basic
44/119 semantic custom-fee mismatch (raw31 vs expected0) is explicitly
withheld and was not retried or altered: a new source-backed independent
scope established raw override31/105/0 and all 12 exact nominal
fee/output contexts. Four conditional chained historical quote rows
(10/1000 USDC both orientations) all negative gross and under illustrative
costs. No verified profit, transaction, actual execution fee, loan
availability, or gas. No actual execution or funds used.

Actual same-header raw marginal cycle comparisons for Aero CL and
Hydrex, plus two predeclared 100-pip WETH/USDC controls, are reproducible
offline. Forward fee-free +0.13545893% Hydrex, +0.09992728% Uniswap,
+0.10290839% Pancake; the raw configurations' illustrative fee
multipliers make these small margins negative before size, gas, and
financing. Dynamic fees and plugin/LM contexts remain unverified, so no
execution eligibility established. No additional dashboard deployment
was made for this batch. Next prioritize fixed highest-flow event
parent/end-event state and cheaper qualified venue combinations rather
than repeat losing historical sizes or quiet pool ranges.

Frozen acquisition plans had independent, focused preflight and actual
offline replay, including raw integer arithmetic and exact failure
preservation. Integrated verification from the combined source: build
and compile passed, 494 monitor syntax files and 5 dependency boundaries
checked. Monitor discovery 1,207 passed, 0 failed, 4 optional
source-preimage checks skipped (267.365 s); five separate Active CL
observer tests outside monitor discovery passed; 69 local EVM,
16 legacy and 9 offline Python passed. **1,306 distinct passing
checks**, no duplicate targeted counts. Public verifier static byte
fixtures were available for the explicitly gated Hydrex tests; no
real network calls were used by this suite. No independent security
clearance, production trading or actual return claim.

## Follow-up event-centered historical raw state

[Actual 85-read parent/event study](docs/ACTIVE_CL_EVENT_SCREEN_ACTUAL.md)
completed one fixed historical scope at the two previously selected
active CL accounting anchors, with exact parent linkage, both selected
successful transaction receipts/logs, and 76 two-head code/state views
reconciled. Raw fee-free forward marginal rose from +0.09601541936% at
parent end to +0.11030058588% at event end; raw fee config bases unchanged,
blockFee cache values changed from 0/0 to 239/1079. Independent exact
arithmetic and actual archive replay agree. This is not intra-block
synchronization, proof of selected transaction causation, effective fee
or finite-size profitable quote. The largest selected returned swap
events did not exhibit a large enough raw margin to demonstrate an
after-cost opportunity. No live trade.

Four new source/test syntax checks, 17/17 root and independent focused
offline tests, and existing 4/4 architecture-boundary regression passed.
This standalone research collector is not reachable from runtime
scanner/watch/server/candidate gates. The earlier combined full 1,306
check milestone is unchanged; no new full-suite total claimed for
this standalone additive follow-up. Future predeclared historical
observed arbitrage exemplars may provide a more useful market/path
selection baseline than repeatedly sampling small marginal spreads.

### Published-case calibration (2026-12-31)
See [actual receipt calibration](docs/PUBLISHED_BASE_CASES_ACTUAL.md): 45/45 actual historical reads, 11 published receipts, 18 focused tests; a matched example contains positive raw WETH transfer difference, not verified net profit. Ordinary quote admission remains blocked by historical identity/token behavior; live execution disabled.

### Historical positive gross research (2026-12-31)
See [published cases, fixed hookless V4 alternative and cost reference](docs/PUBLISHED_BASE_CASES_ACTUAL.md). Actual state43 + quote45 + oracle17 read cohorts, 36 nominal legs in 12 predeclared rows, 7 gross positive; best 680 micro-USDC below original receipt's 977 micro-USDC reference (not this route's cost), no actual all-in profit or executable candidate. Founder subsequently authorized independent isolated historical fork benchmark; no live execution.

Combined staged-batch verification: 1,273 monitor tests passed, 4 optional skipped, 0 failed; 5 separate monitor checks, 69 local EVM tests, 16 legacy characterization checks, 9 Python checks passed (1,372 distinct passing checks). Source checker covered 518 monitor source/test files and 5 runtime dependency boundaries. The new founder-directed fork work is a separate next change set; these results do not verify that fork or production readiness.

### Founder-directed root-cause investigation (2026-12-31)
See [founder handoff and evidence matrix](docs/FOUNDER_ROOT_CAUSE_HANDOFF.md). Verified actual local historical execution 7/7 (21/21 nominal leg output matches, zero measured loan premium), all negative under modeled historical base fee. Exact model matches 36/36 actual nominal quote legs and 21/21 local swap observations, 110 bounded model sizes, no positive cost-adjusted candidate. Hypothetical 128-byte L1 fee and operator getter references separately observed; actual all-in live cost unknown. Fixed 11-case source controls, topology 2–4 legs and latency/competition limits kept separate.

Initial integrated run for this batch: 1,371 monitor passes, 1 failure, 4 optional skips (1,376 total), 335 seconds. Failed existing transport-only fixture generated a different timestamp each time for the same synthetic hash; controlled delayed replay independently reproduced the correct production rejection. Fixed only deterministic fixture sequencing/timestamp and added explicit same-hash timestamp mismatch regression. Isolated suite 3/3 before and after; integrated rerun pending. Other checks: 71 local EVM including 2 new boundary tests, 16 legacy, 5 standalone monitor, 9 Python, 4 latency-focused passed. Do not count isolated reruns twice or claim full integrated success until the rerun is recorded. Actual fork/quote/oracle evidence is independent of this mock fixture.

Final staged-batch rerun after deterministic fixture repair: 1,376 monitor tests passed, zero failed, four optional skipped (1,380 total), plus 5 separate monitor, 71 local EVM, 16 legacy and 9 Python checks, **1,477 distinct passing checks**. Four latency tests were included in the rerun; not counted twice. Latest workspace source checker passed 555 monitor sources/tests and 5 runtime dependency boundaries (includes subsequent fixed census source). Production event freshness/safety validation unchanged.

Fixed non-profit-selected historical census: first 10 original WSS heads, exact 31 read-only requests, full receipt-root/bloom/gas/order validation. 389 receipts (20 deposits; 369 nondeposits, 311 success/58 revert), 1303 logs; eight recognized directional swap shapes each in a distinct successful receipt. Zero receipts met the predeclared multi-distinct-pool pattern criterion in the 24 selected key scope. 50 successful canonical-zero controls and 42 reverted controls hash-ranked before economic evaluation; independent actual review. This is not a whole-market profitable denominator or evidence of no market opportunities. See docs/BASE_FIXED_RECEIPT_CENSUS_CONTROLS_ACTUAL.md. Separate census observer/runner/controls 15/15 focused tests passed; prior rootcause full monitor rerun 1376 pass/0 fail/4 skip, 1477 distinct checks, recorded above.

### Jan 1 historical endpoint and source-projection verification

Fresh recovered-checkout full monitor run: 1,538/1,547 pass, 0 fail, 9 optional skips, 449.721 seconds. The nine skipped checks require external local static source/compiler preimages, unavailable after recovery; actual pinned RPC archives are retained and replayed separately. The independently reviewed endpoint admission and chronological receipt-prefix modules added six distinct focused passing checks after the full suite started. The frozen first V3 state scope added thirteen distinct offline fixture tests (all passed), not RPC evidence. No duplicate test counts: the three actual endpoint/archive tests were included in the 1,538. No new real execution or profitability conclusion. See docs/FOUNDER_ROOT_CAUSE_HANDOFF.md and docs/BASE_FIRST_V3_PREFIX_STATE_PROTOCOL.md.

### Jan 1 integrated research/local-control software verification

The complete monitor test discovery begun at the committed disabled supervisor-bootstrap checkpoint returned **1,637 passes, zero failures, ten optional skips (1,647 tests)** in 501.252 seconds. Skips concern optional external local static/compiler/runtime preimages; no synthetic or omitted check counted as actual historical or economic evidence. The run includes actual pinned USDC/V4 archive replays and amended 35-origin fixture checks; the later system-bound disabled proxy's 20/20 focused independent/root tests and forthcoming supervisor wiring remain separate, not added to this aggregate. No local fork settlement has occurred and no profitable execution has been established.

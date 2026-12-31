# Quote latency design choice — read-only research

The verified event stream produced a median 200 ms head interval. The
three measured event-triggered fixed-path observations took 484–535 ms
and were already superseded. Don't relax the canonical-head decision
to make the timings look better. The following alternatives are distinct
experiments, not approved trading integrations.

## Option A: a fixed read-only aggregate quote lens

A locally compiled lens could call the two factory registrations, token
precisions, fee reference and sequential exact-input quoters inside one
outer `eth_call`. The quoters internally simulate swap/revert; a non-view
quoter requires ordinary CALL under the read-only outer context, not
STATICCALL. The caller and gas context change, so exact amount/price/tick
parity cannot be assumed; quote gas estimates are not execution gas.

Alchemy's [Base eth_call](https://www.alchemy.com/docs/chains/base/base-api-endpoints/eth-call)
documents the call plus a number/tag/hash selector and 26 CUs, but not a
third state-override parameter for Base. [Geth documents ephemeral call
overrides](https://geth.ethereum.org/docs/interacting-with-geth/rpc/ns-eth),
not Alchemy-specific support. Base `eth_callMany` has separately documented
simulation semantics, not a proven equivalent exact canonical-hash read.
Do not use a provider state override on assumption or as a workaround.
Even if supported later, an empty non-system address and exact-block
identity verification before the override, plus final canonical recheck,
would still require multiple sequential reads. No lens was compiled,
deployed, called or tested remotely. This option remains blocked.

## Option B: exact local pool-state computation (preferred research next)

The official deployments already include read-only TickLens contracts.
[Uniswap Base deployments](https://developers.uniswap.org/docs/protocols/v3/deployments/v3-base-deployments)
and [PancakeSwap V3 deployments](https://developer.pancakeswap.finance/contracts/v3/addresses)
list TickLens addresses. These provide an opportunity to acquire initialized
tick liquidity data without a custom deployment/override. Still require
exact pinned state acquisition, independent evidence of contract identity,
and parity against actual quoters, before treating local arithmetic as
a valid quote. A known address or nonempty runtime bytecode does not
establish deployed-source equivalence.

Minimum state: exact pool/token/factory/fee/tick-spacing identities;
current square-root price, current signed tick, active liquidity; all
encountered initialized bitmap words and signed liquidityNet/gross values.
Use integer math from official [Uniswap SwapMath](https://github.com/Uniswap/v3-core/blob/main/contracts/libraries/SwapMath.sol),
[TickLens](https://github.com/Uniswap/v3-periphery/blob/main/contracts/lens/TickLens.sol),
[PancakeSwap SwapMath](https://github.com/pancakeswap/pancake-v3-contracts/blob/main/projects/v3-core/contracts/libraries/SwapMath.sol)
and [PancakeSwap pool implementation](https://github.com/pancakeswap/pancake-v3-contracts/blob/main/projects/v3-core/contracts/PancakeV3Pool.sol).
Liquidity transitions, tick-word boundary steps, input/output/fee rounding,
price clamps, complete input consumption, token direction, and integer
bounds must match. Pancake's optional lmPool external hooks and the
different feeProtocol representation deserve explicit runtime checks;
amount parity is not success or gas parity.

The recorded QuoterV2 tick count of 1 does not prove a single interval
or even one genuine crossed boundary: [PoolTicksCounter](https://github.com/Uniswap/v3-periphery/blob/main/contracts/libraries/PoolTicksCounter.sol)
can count an initialized endpoint with equal start/end tick. Both
archived final prices imply tick -1 by exact TickMath bounds; the actual
start state and initialized ticks are unknown. The next read-only
acquisition predeclares the three exact historical event hashes, fixed
USDC/USDbC pool identities, bitmap words -1 and 0, and matching complete
TickLens words. Reconstruct the bitmap from returned populated ticks;
reject duplicates, unexpected spacing, incompatible gross/net liquidity,
incomplete words, out-of-window or malformed reads. Don't expand the
window after inspecting results under the same declaration.

Acceptance: match all six independently archived chained intermediate/output
amounts, final sqrtPriceX96 values, source-specific initialized tick count
and exact pool metadata, not gas. If the data does not cover the simulated
path, withhold, never extrapolate. Historical three-block parity (identical
quotes) does not establish generalization. Separate predeclared held-out
size/direction and bounded live freshness experiments remain necessary.
If exact local computation succeeds, use the already defined versioned
route evidence and canonical generation invalidation; do not bypass the
shared gate. No external override or transaction is needed.

## Operational architecture criterion

Avoid merging raw read counts, route/size rows, unique market paths or
quote attempts into one performance measure. Measure provider acquisition
latency separately from local arithmetic latency, stale-result suppression,
coverage and per-route consistency. The target is an end-to-end observation
with complete source provenance and the latest observed head, or an explicit
withheld decision. Time savings alone do not establish profitability, atomic
settlement, cost or execution eligibility.

## Actual outcome — 2026-12-31 01:22–01:25 UTC

A predeclared acquisition of the three *existing* event hashes, not a
new profitable-route search, completed via the dedicated Base provider.
103 serial read-only requests, all successful, all three exact canonical
rechecks matched; six pool snapshots and twelve complete watched bitmap
words were independently reconstructed from actual request/response
receipts. Measured acquisition took 67.874 seconds at minimum 500 ms
post-completion pacing. No retries/fallback. The three snapshots had
identical observed price/liquidity state. Both pools began at tick -1;
both finished at interior tick -1. The initialized bit at -1 was set,
so Quoter counted 1 without crossing a boundary. Pancake has nonzero
LM pool: 0x47C62146ddF2F4DA688367631Ce690609871c473. Its runtime hooks
were not executed by the amount model.

The bounded exact-integer `quoteLocalV3` implementation matched **6/6**
actual historical leg output amounts, final sqrt prices and exact
endpoint initialized tick counts. Complete raw input consumption:
first 10,000,000 -> 9,998,951 units; chained second 9,998,951 -> 9,998,874,
each of the three target blocks. Amount arithmetic only. These are not
independent diverse quote scenarios; crossing vectors tested separately
are synthetic. No verified actual execution gas or current freshness.
The original event assessments stay withheld by newer observed heads.

For 90 fixed two-leg local-path measurements on already verified,
loaded historical snapshots, measured CPU arithmetic/comparison
min 135 μs, median 234 μs, p95 655 μs, max 2447 μs. This is **not**
end-to-end latency or a working live state cache. The costly, serial
state reads were excluded. The result justifies investigating state
acquisition/synchronization, rather than repeated optimization of
local swap arithmetic that is already fast on the narrow case.

Next gate: verify the ABI/runtime and exact-hash semantics of a
documented, already-deployed read-only interface multicall for the
same fixed state getter scope, compare its results exactly against
the three archived individual state snapshots, then separately predeclare
a small live event-triggered state acquisition trial if parity passes.
No state override, arbitrary target, public deployment or transaction.
A failure in any getter/bitmap word invalidates the entire snapshot.
If aggregation cannot finish within the observed current head window,
evaluate incremental verified logs/state and independent snapshot
reconciliation; never infer current pool state merely from missing logs.

Artifacts:
- Frozen state declaration SHA256 `29db6a0dc050f1e204fed220638353cc3fac6eb8a61c51bd56ea82f5c54c06fe`.
- Raw state result SHA256 `a7517f2e2277513bb5c51da663a6864dcd0072d6edf497e3805c9218e27fa886`
  (exact gzip archive SHA256 `81c6c2cda5d7e8f309ded73d00cbd0d77d026bee0b673b27cd875bd0f4e182c1`).
- Raw JSONL journal SHA256 `9fec388b350b0ce03a7ee089a96846f939b93520b91e152ece8063690458fd16`
  (gzip SHA256 `335878a7e3691a797cc23884f034f92000c2fe2fee031032b958c25772fff538`).
- Normalized state SHA256 `68b3f8e059a6bc4029d553a1511b146d6190b447fb89259075c5f124c0f238a4`.
- Frozen parity declaration SHA256 `b31a9909ec76c8c9c72c32141515759777335227a43d657dce27e981aaf1ebac`.
- Actual local timing and parity output SHA256 `ac2e8414d3ee1752ec40d4690f3bc08c816341b98b77f18823407efa69f0087f`.

All in `docs/evidence/base-2026-12-31-v3-local-*`. Fixed state
collector refuses repeat when the compressed archive is present; source
receipts can be replayed and the saved normalization verified offline.
`npm run --silent v3:parity` rechecks deterministic parity; adding
`-- --benchmark` runs a new local CPU-only timing, not a new RPC capture.

## Aggregated state and independent size/direction checks — 01:47 UTC

The documented Base Uniswap Interface Multicall at
0x091e99cb1C49331a94dD62755D168E941AbD0693 exposes the fixed
[official interface](https://github.com/Uniswap/v3-periphery/blob/main/contracts/lens/UniswapInterfaceMulticall.sol).
It uses CALL, not STATICCALL, so the collector is deliberately limited
to an already-deployed contract, fixed read-only getters and exact
historical hash-pinned `eth_call`, with no value, signer, arbitrary
target/selector or state override.

A predeclared bounded historical aggregate sample of the same three
prior state blocks completed 13/13 origin reads (1 chain + 3 × 4:
pinned header, multicall code, aggregate, recheck). All 84/84 raw
subcall result bytes, including populated tick words, agreed with
the earlier 103 individual state reads. Normalized state equality,
all canonical rechecks, runtime hash stability and strict call scope
were verified. Multicall runtime Keccak
`0xaa2f42ac8eed7b6fce9828f68d29f3734387c3508e9a71fa83068cdff475cee8`.
No claim of exact deployed-source bytecode equivalence. Aggregate
request JSON sizes 12,245/12,245/12,246 bytes, each result JSON 37,316
bytes, measured per-call duration 227.1/165.3/228.0 ms. Total
11.171s includes 500 ms pacing, header and code reads. Two aggregate
calls already exceeded the median 200 ms observed block interval
before canonical recheck. This is real state acquisition reduction,
not proof of live freshness.

In a separately predeclared same-block size/direction holdout,
all 19/19 dedicated read-only requests completed, with 8/8 actual
two-leg paths (16/16 actual quoter legs). This covers both distinct
pool orders at 10/100/1000/10000 USDC. The first $10 forward path
is a repeated control; **5/7 new paths matched completely**, two
abstained because the known bitmap window did not cover the
$10,000 inputs, with zero arithmetic mismatches. Including the
control, 6/8 chained paths and 13/16 individual legs matched exact
amount, price and counter. Independent second-leg input was the
actual first-leg output, so an individually matched second leg after
a first-leg abstention is not a complete local path. Actual initialized
tick crossing was observed and matched, including the $1000 reverse
first leg (counter 4, final tick -5 from -1). No model changes after
declaration; same historical time only, not a new time holdout.
All eight actual round trips were gross-negative. No measured cost
or execution proof; do not increase size on the basis of this cohort.

The common bounded local graph search discovers both orders from
actual same-block pool snapshots, then chains each exact model output
through each distinct path. It retains 6 complete amount estimates,
2 unavailable paths, zero unsearched of 8 at this scope. Mixed blocks,
duplicate pools, arbitrary assets, unknown bitmap and budget failures
are withheld; unsearched rows distinct from missing. Three-leg graph
enumeration is covered by synthetic tests only. Actual quoter, current
lender, freshness and execution costs remain unverified in the model
output, with no candidate or executable decision.

Evidence:
- Aggregate declaration SHA e2dd66ce72d22df54a95950837635c042c93fc94c26f8a41fa57d270a3763c6c.
- Raw aggregate result SHA 6362084717c789b57b009dc5d0b427ef1bf3370eb9d14c41dc06978ea523cca2;
  gzip a5a453f0334d740a5101bb308910785126293850b731e4f0969ec4238b45a73d.
- Raw aggregate journal SHA 60c80848f15da190827c359dfc3118a0d176f69aba2e78c761c26731e2f18518;
  gzip 6e2f0ef760ac3ba873c6d1cfb5a250e9bfe34225718cc0e03e36c622009503e8.
- Holdout declaration f6ec2d476a0cf7e62f743a518565a153ae2c81219a96fec4daed9cafef479baa;
  raw result 72fcaf7df74f73bdae37c70b34a6e537b926e370322f79c1b844a525be0aacaa;
  raw journal f9a612ffbc43bdf9746bb768fb9baceb94e6eb778899d0d21e4f45a3d25247e4.

Exact archived sources and offline replays retained in
`docs/evidence/base-2026-12-31-v3-state-aggregate-*` and
`docs/evidence/base-2026-12-31-v3-local-holdout-*`. Fixed collectors
refuse re-acquisition once results are retained. No retry, fallback,
external trading or expenditure.

### Actual live aggregate state timing — 01:50 UTC

After exact historical byte parity was verified, the separate immutable
live trial predeclared the first three eligible new heads while idle,
one in-flight attempt, no queue or retries, 12 origin-request cap
including chain/subscription controls. Each selected head uses two
parallel exact-hash reads (multicall code hash and aggregate state),
then a pinned-by-number canonical identity recheck, then local exact
two-order graph search for $10. The multicall runtime matched its
historical observed hash; individual pool/lens current runtime hashes
were not rechecked. Pool registrations, precision, fee, state and both
complete monitored bitmap words were validated. No live direct-quoter
comparison or current loan availability, actual gas, source bytecode
equivalence, or candidate admission.

Actual sample 01:50:47.039–01:50:50.972 UTC; 12 requests, seven
contiguous head notifications, three completed attempts, unsubscribe
true. First pinned/last observed heads 77,457,370/371,
77,457,372/374, 77,457,375/376. Durations from notification to
completion **296, 414, 297 ms**, respectively. Acquisition portions
286.237/292.831/290.234 ms; local two-path arithmetic/search portions
1.923/1.437/1.210 ms; dispatch and other overhead account for remaining
time. This was not a controlled latency comparison and two actual
paths are computed rather than one remote-quoted path. All six local
amount estimates were superseded by newer observed heads, no
same-head candidate. Each $10 forward order returned 9.998713 USDC
and reverse 9.997275 USDC, both raw gross negative (-0.001287 and
-0.002725 USDC) at each sampled head; local estimated net deliberately
not computed and no direct live quoter comparison. No claim of
execution or profitability.

State acquisition remains larger than the 200 ms median head interval;
reducing local math time further is not the priority. Evaluate exact
scoped canonical log deltas and periodic independent full-state
reconciliation: provider event receipts can produce a **predicted**
amount-state projection, but missing/unverified events, malformed or
unsupported updates, incomplete bitmap scope and reorgs invalidate it.
Logs alone are not independent proof of a current valid state. A
projected state must be tested against an independently captured
same-hash snapshot before describing parity. Empty logs are not
a live unchanged-state assertion. Use fixed scopes and bounded
actual samples; no relaxed final-head guard.

Frozen declaration SHA43e749c01bc14723ae922c2d85474fe76388a98fb3c90e427830fe122aee177a;
raw live result SHA9584db3ab2da19a609576d12efc469e84d9e8c4bae3618c2372ae1d6292077ea,
gzip SHAfb19b30f36f2998c425dbf38b54e5ff992603fde7d2872f636fee9c25e8dcf97.
Nine actual data receipts replay through the fixed state decoder and
local graph, preserving each exact decision; tamper cases rejected.
The fixed live acquisition CLI refuses re-acquisition once the archive
is retained. `npm run --silent v3:live-review` is offline.

### Exact historical reconciliation of the first live-state cohort

Predeclared exact block-hash log queries for five intervening canonical
heads 77,457,371–375 scoped to the same two pool addresses. All five
provider receipts contained empty arrays; 16/16 requests (chain check
and three per block), 11.963 s conservatively paced, no retries. Header
identity agreed before and after each read. Absence of returned logs
does not prove complete logs or unchanged state.

The pure amount-state delta projector supports the distinct V3 Swap
layouts and bounded Mint/Burn effects, rejects uncovered or inconsistent
state and unknown event types, and remains a prediction until
independent same-hash reconciliation. Across five contiguous steps,
the two available independently acquired checkpoints (77,457,372 and
77,457,375) matched covered fields for both pools (4/4). At each
checkpoint reset the anchor to actual state; intervening steps are
unverified predictions. No nonempty event was observed; the changing
state transition tests are synthetic, not actual market validation.
Exact offline replay: `npm run --silent v3:delta-review`.

Declaration SHA650ab2cc92a4bb9f2330ae1244464a89742979f3500b407e650a3ee441f249f1;
result SHA8150854b3a0e1a3097a1df031d974d87adf6b71b7441350a1a81661f13404aaf;
journal SHA11a72e9dd34ffdb7a05fe098032ffcb9e67072448cffe8fbcbcc52f3445e844d;
reconciliation SHAb8325eed13580831cd72b8b38e5630a9f943b54545281d973f5f069b58452f9e.
Next: predeclare a bounded actual nonempty event cohort with independent
before/after pinned state, preserving reorg, source and freshness gates.
Neither a faster predicted quote nor this empty-event cohort admits a
candidate.

### Hash-bound negative log filtering and extended fixed cohort

The next predeclared stablecoin sample used the same two pools for
16 consecutive canonical historical blocks 77,457,376–391, with
49 origin requests, 500 ms minimum pace, 31.724 seconds, and no
retries. Every scoped provider receipt was empty with matching
before/after headers. No nonempty event was eligible for independent
state acquisition. Do not treat this as a passed changed-state trial.
Declaration SHA98e0380b689a000fe9cd5017adb44f7dbb8fadb3ee67e3733e07f1fc7712ff93,
result SHA7d3a0b1e319bccfabc23bebb9a0486ed983844c7ff122b8eb874ed99e3062f85,
journal SHA1ef7f058c8da6501a386de81ea87628992f4efee84019a860d680dbac956def9.

A promising independent latency reduction is the execution header's
log bloom. For the observed 21-field version of the Base header, hash
the exact RLP field sequence and require its Keccak-256 digest to
match the expected observed block identity before inspecting the bloom.
A pool address uses three 11-bit positions from its Keccak-256 hash;
any missing bit excludes logs from that address **conditional on a
valid header**. All bits present mean possible membership, not a
positive event or proof of completeness. Sources: [execution-specs
bloom algorithm](https://ethereum.github.io/execution-specs/src/ethereum/forks/bpo2/bloom.py.html),
[header field layout](https://ethereum.github.io/execution-specs/src/ethereum/forks/bpo2/blocks.py.html),
[EIP-7685](https://eips.ethereum.org/EIPS/eip-7685).

Offline replay reconstructed 10/10 retained header responses from the
first five blocks and 32/32 from the additional 16 blocks. In each
cohort both addresses were excluded by reconstructed header blooms:
10/10 and 32/32 respective address checks. All 21 actual exact-scope
log receipts independently returned empty (same provider, not an
independent consensus source). A counterfactual bloom-first scheduler
could have avoided 21 scoped log lookups over these fixed cohorts;
actual avoided calls = 0, no live speed measurement. This is evidence
that the filter works on the observed header layout, not evidence
that all market blocks are inactive. The result never authorizes a
quote, projection, trading, or skipping a canonical identity check;
does not demonstrate chain consensus validity, absence of state
changes without logs, or event completeness of contract semantics.
Unknown header format and possible bloom matches withhold exclusion.
Use `npm run --silent v3:bloom-review` and
`npm run --silent v3:bloom-extended-review` for retained cohorts.
Derived summary SHAs 22fdcbd0bebd223e45322e136b6b1eb89d7818f9d680e96a1adb12a6b597e430
and ce1bed33b01f1863f2a7a9de7200161fdb3dbc5d69bf3f2ded683f3ea954ebd1.

A detached review also reproduced four synthetic impossible swap state
transitions accepted by the initial delta model: intermediate active
liquidity underflow hidden by a later crossing, downwards exact boundary
without required crossing, invalid one-below tick on an arbitrary
uninitialized boundary, and upward movement with the one-below
convention. Corrected traversal-ordered bounds and exact tick endpoint
checks; old empty actual replay remains identical. No actual nonempty
transition was verified. The generic historical normalizer's replay
function accepts forged sourceArchiveSHA256, requests, and input
executable metadata; its public pinned reader still verifies retained
gzip/raw and normalized archive hashes. Do not use the generic
transform to authorize evidence.

Independent AI code review found no high-severity issues in the bounded
header filter and passed 100 additional randomized byte-index/bit
membership checks, plus its five targeted tests. The counterfactual
count is skipped log RPCs, not net RPC or latency savings: header
reads might still be necessary. No external security audit.

### First actual moving-state WETH/native USDC validation

The new profile selects the same two 100-pip venue families on WETH
(token0, 18 decimals) and native USDC (token1, 6 decimals) because the
pair was registered and all four size rows existed at each of three
prior predeclared holdout blocks; not selected for profitability.
Addresses: Pancake 0x72ab388e2e2f6facef59e3c3fa2c4e29011c2d38,
Uni 0xb4cb800910b228ed3d0834cf79d697127bbb00e5.
Predeclared same sixteen blocks as the extended stable pair comparison,
all address-scoped logs retained, first nonempty chronological block
only selected. 49 actual reads, 23 logs in twelve of sixteen blocks,
15 Pancake and 8 Uni observations. No claim of future activity or
comparative liquidity. Reconstructed all 32 pre/post provider headers
and tested 32 pool address memberships: 17 may-have and each had
returned logs; 15 excluded and none had returned logs. Four complete
block scopes excluded. Counterfactual skipped scoped reads = 4,
actual skipped = 0; no provider completeness or current validity
claim. Derived bloom report SHA
0586d50b31155b38546526500f3cead0b30943321afa072233466eea42eb5845.

First nonempty block 77,457,376, predecessor 77,457,375. Preflight
27 independent fixed getter reads established 18/6 decimals, tier
100, spacing 1, initial tick −202305, registered pool identities and
observed loan premium 5 bps. Freeze each pool's active word ±1:
[-792,-791,-790], then 77 independently acquired pre/post reads
(including exact canonical checks and code hashes). First actual
Pancake Swap crosses tick −202305→−202304; raw amount0
−418161491179515364, amount1 +685293479; active liquidity
193437746128660058→193438527497956757, sqrtPriceX96
3207045688871118856358016→3207326342478038262603977.
Projection reproduced all covered fields of both independently
observed snapshots (2/2, zero differing fields). Uni's covered
fields also matched. This is historical numerical reconciliation.

**Strict pacing exception:** request 20 in the anchor preflight
recorded 499 ms after previous completion, one millisecond below
the predeclared 500 ms. Preserve the raw bytes; strict replay of
that phase correctly fails, separate raw getter replay agrees.
Event and state acquisition strict replay pass (minimum 500 ms).
153 actual requests across stages, elapsed 30.884 / 18.705 /
48.876 s. The result records coveredAmountStateMatched=true,
coveredFieldsVerified=false, preflightStrictReplayPassed=false
and the exact violating request. No rerun or label change to
suppress the discrepancy. Future paced reads add measured margin.
Neither live freshness, provider completeness, source equivalence,
execution, nor strict cohort qualification is demonstrated.

Exact retained per-stage result raw SHA values:
event 5b48bc93e3425c51c22ecff49ca8f86192d0777c55634f36b4806ebef718675b,
preflight c567b25b6f073ef2d5e07e1b9a92f4b6a05f39d53af93c98abc4ce578f5136e9,
state 6543d6ad87d359f37d0174a670f1a812983618dbe78692adfbf94dd2a1b5c07f,
reconciliation 3ac84ca0210e654239fbd39135e1c797ecf97bf3becfb37ce9a19beed82e2abb.
Seven large JSON/journal originals stored as deterministic gzip
(412 KiB vs 2.1 MiB; verify compressed and exact decoded SHA and length).
No raw duplicate committed. `npm run --silent v3:bloom-weth-review`
replays the exact header/log cohort without network.

### Independent quote checkpoint for the WETH profile

Before any quoter read, declare both exact WETH state blocks, both
ordered venue routes and principal $10 and $1,000 (6→18→6 raw units
across each route); no outcome-dependent selection. In total 33/33
actual origin reads, 2/2 header rechecks, factory registrations and
decimals reverified and quoter runtime hashes consistent across
the blocks. No code/source equivalence claim. The run took 22.232 s
with min 520 ms post-completion gap. Exact local arithmetic matched
16/16 observed legs (raw out amount, final sqrt price and initialized
tick count; consumed full input), 8/8 chained paths, 0 abstentions
or mismatches. The separate state preflight's 499 ms exception is
carried through; `unqualifiedAcquisitionParity=false`.

All eight actual paths were gross negative. In USDC, Pancake→Uni
and Uni→Pancake respectively:
- 77,457,375: $10 −0.001453 / −0.002725; $1,000 −1.025446 / −1.152547.
- 77,457,376: $10 −0.003203 / −0.000976; $1,000 −1.200121 / −0.977733.

Historical 5 bps observed Aave premium implies an additional
counterfactual $0.005/$0.50 at these principal sizes before unmeasured
gas; current lender availability, net return and execution remain
unverified. Fee reference not a borrow promise. No candidate or trade.
These are distinct actual quote rows, not additions to earlier
triangle/holdout denominators.

Declaration SHA6c807db95cd426bf36d1a9b31748df4aef7bd78d0b554d10dfffc3a97060c006,
result raw SHA8fde49dbb0d751c7e55538158b03f7c1043dc68dddb14bbdfd2b9c18f8b1a5b8,
journal raw SHA6eb174bf6a17e3dc4cf80bda079c241ba31e0e422960aa75e90dff081ba720a2;
comparison SHAdfdb0805be3d3d76413b4cec26843fc04b37a2b9887847ee403c6380f5a530f3.
Bounded gzip checked raw and compressed bytes, no duplicate large archive.
Offline `npm run --silent v3:weth-review` reconstructs direct quotes and
independent state, including the explicit pace exception.

### Actual dual subscription vs exact-hash log reads

Predeclared one bounded dedicated Base connection to subscribe to
both canonical newHeads and the two exact WETH/native USDC 100-pip
pool addresses. No retry or fallback, six contiguous selected heads
after both acknowledgments, retain notifications during teardown.
Actual: observed six heads 77,474,370–375, 12 scoped logs, both
subscriptions acknowledged and unsubscribed, five control requests,
3,979 ms total including connection startup. All six header hashes
reconstructed; two scoped negative bloom blocks. No duplicates,
removed logs, gaps or conflicts observed. Logs arrived 2–8 ms after
their corresponding header *receipt* (same machine monotonic clock),
not chain-to-client latency; four final-block logs arrived during
unsubscribe teardown. A header or silence is not a complete log set.

Separately froze all six selected hashes before reading historical
logs, 19/19 actual origin reads, 13.799 s conservative pacing, minimum
520 ms recorded. Exact header/hash rechecks and full address filters.
All 12 returned logs agreed with the corresponding retained stream
log identity and payload (address, block hash/number, tx hash/index,
log index, removed, topics and data); all six blocks agreed, 0
missing/extras/duplicates/mismatches. No independent provider
completeness or consensus proof, no state parity or live quote
claim. The observed first and last matching log receipts by block:
371 +2/+3 ms, 373 +2/+3 ms, 374 +5/+6 ms, 375 +5/+8 ms.
Two blocks had no actual returned logs. This result is meaningful
for quickly waking a local state processor; neither last arrival
nor bloom can authorize live trading.

Dual stream declaration SHA c57f3baf2cd3b5df9d6c1e4eb88df26a4cd456fadafa98f72bc7c75998e9fd53,
result SHA 8b41b35a0565fa413fdb64c4eee6e9f3079a5939e8c3f42253812994fac4b778.
Exact log declaration SHA abb322ac3adb80107c9b12e28b9f8c835af49753d1de24448b651c7ca900f1f1,
result raw SHA c43acfc8b2c63f01338ba47098314438cd9f8581d7ab72f27cca95b60b5318c6,
journal raw SHA d519f0fa373719086ea3e08f91a994b3c7b03bca2e40528708a2f184bd07c168,
comparison SHA baa2596c8b6da7932a291107479975e5393046cbba60fe1849cf733c35da4e19.
Exact log raw archives compressed, exact raw/gzip SHA and size checked.
Use `npm run --silent v3:dual-review` offline.

The bounded head/log coordinator also replayed the genuine original
five following heads and all twelve notifications using the first
independently rechecked head as anchor: 5 pending observation rows,
stream-only receipt counts remain null, then exact receipt reads
recorded for all five, state comparison still pending. Disconnect
clears observations and requires resync. No candidate/current state.
Existing fixed historical WETH 16-block logs replayed under synthetic
pre-/post-head ordering plus actual selected snapshot comparison.
Further tested late/conflicting/duplicate/removed notifications, gap,
unsupported bloom and caps. Conditional bloom exclusion is not a
provider receipt or a claim of unchanged state.

### Strict first nonempty dual-stream state replay and loaded CPU

For the first nonempty selected dual-stream block 77,474,371, use
its independently rechecked predecessor 77,474,370. Three actual
ordered Swap events (one Pancake; two Uniswap) move the ticks from
−202254→−202252 and −202255→−202253→−202252, respectively.
The independent state cohort had 27 preflight plus 77 before/after
origin reads, exact fixed profiles and all canonical rechecks. Freeze
each pool's bitmap words −792,−791,−790 from the observed predecessor
before the new state reads. Both phases strict min recorded 520 ms,
no violations. Raw decoded getters and reviewed profile replay
agree. Project all three ordered logs, match both independent covered
pool snapshots (2/2, zero fields differ); coveredFieldsVerified true
for this bounded *historical* cohort. Do not treat this as a live
or consensus proof, provider completeness, or source equivalence.
Preflight raw result SHA85d31bcdf74824bfb9a8cb44fc4481950a7fa4eedf81740173deb97652ffb578,
state raw SHAe634727e3a5b96318e08f93e508e972f55f5deb79c2e72167aa670e1c5d59c97,
reconciliation raw SHAdb40eabd44ee1e81f0c8d036444ddb0ea005f40dda490ae4490b88548bf48a29.
The earlier separate WETH cohort's 499 ms exception stays retained.

A new predeclared loaded-state CPU experiment uses the three exact
historic logs and known pre-state, then calculates both orders at each
of $10/$1,000 across the existing two 100-pip pools. Four local route
rows from projection exactly equal four local route rows from the
independent observed post-state. All four local estimates gross
negative. Ten warmups, 60 timed repetitions, deterministic outputs
each run; durations in µs min 3294, median 5337, p95 15471,
max 66437. Source declaration SHA9b409ba7b7067e3ebbc17dd019e767ee38c05b1ea34a2ed3ca6ca15e7c02c41a,
result SHAa82fc31d37312587a3c8f506fe1ccf2dc72101f4461ddf1cd7b2614aadb534a6
(case-insensitive display). Offline replay
`npm run --silent v3:dual-projection-review`. This measures local
wall time with data already loaded, excludes network acquisition,
context readiness, and all costs. Do not add 2–8 ms notification
offset to the timing and claim a current candidate: stream logs
can arrive late and have no independent completion signal. Direct
quoter comparison is separate; no automatic inference of true prices
from local post-state estimates.

### Broader predeclared four-pool direct market search

Following immutable V3 registry evidence (24 registrations across
USDC/WETH/cbBTC, eight per pair, no claim of comprehensive quoted
coverage), extend WETH/native USDC to both common 100 and 500 fee-pip
tiers across PancakeSwap and Uniswap. Four pools, all twelve ordered
distinct-pool routes, both $10/$1,000 principal: 24 planned rows,
not selected by returns. Separate fixed block 77,474,371, chosen
as first nonempty dual-stream head before seeing quote outcomes.
77/77 origin requests including identity, factory, fee, decimal,
runtime, loan reference and canonical checks; 32 unique quote calls,
24/24 completed rows, recorded min 519 ms ≥ 500 requirement,
52.696 s. Both 100-tier pools spacing 1, both 500-tier spacing 10
from actual getters; no guessed tier mapping.

All 24 gross negative; also 0 positive after estimated Aave premium
or assumed 0.05 USDC gas reserve. Historical Aave premium 5 bps,
observed same-block cap 21,766,013.520072 USDC, not future or actual
borrow guarantee. No measured execution costs. Best $10: −0.002046
USDC gross Uni100→Pancake100. Best $1,000: −0.626362 USDC gross
Pancake100→Uni500, −1.126362 estimated after fee, −1.176362 after
assumed reserve. These are hypothetical historical quotes, no loss
realized. Direct quote subset independently validates the earlier
loaded projection/post-state model at the exact event block:
4/4 100-only routes, 8/8 legs exact raw amounts, sqrt price and
initialized crossing count; prior state cohort strict pacing passes.
20 mixed/non100 rows not locally compared in this V1 checkpoint.
No local 500 authorization, trading or current/future net.

Fixed declaration SHA1c9aa6894c35e2effbb47284b7ab10dbcf8e89caa5b745bc927af8dc57c52346;
result raw SHAb3a782874471a14fb2b2f375027eac18cdd8512dd24f338e84374aaa96f664a6;
journal raw SHAcda3e66899d0f385c73170da82f5af2474670757a9242e1369c4d6350bf0847f;
local100-only parity SHAebc6810f4ab421ecb4bc9b8b636519fc0cb76da161d91fec768a0f3a82a73734.
Compressed raw bytes pinned; offline `npm run --silent v3:four-pool-review`.
See `V3_MULTITIER_SCOPE_REVIEW.md` for next immutable 8-pool/12-pool
planning denominators (112/304 rows) and the migration boundary.

### Later fee500 state and four-pool local V2 parity

A separate predefined 500-pip same-block state scope captured 66
actual reads (27 preflight, 39 state) at 77,474,371. Strict min
521/520 ms vs recorded requirement >=500, both registered identities,
runtime hashes and spacing 10 rechecked. Freeze [-81,-80,-79]
before independent getters; exact raw replay and V2 profile contract
pass. Reconciliation raw SHA
23436c84d80e2f13b5ce54eba35a82aaaaa4a79c7ef6779ed4193a09dc4fb675.

Freeze candidate source and six synthetic scope/rounding/fee/tick
crossing/graph tests before actual 500 evidence evaluation. The new
experimental four-pool math reuses V1 tick helpers and its identical
amount-loop body with reviewed identity/fee/spacing validation,
without altering frozen V1. Actual V2 graph matches all 24/24
direct routing rows and 32/32 unique independently observed quote
legs (100 and 500 fee-pip 16 each); zero mismatches or abstentions.
32 unique local quotes, 16 cache hits, no unsearched path in the
declared denominator; all direct gross-negative. Exact parity SHA
dabddc056d0622f5cc814ecb7ff1f10ba830392ed791c14b989168bb6ebb1f66.
No live feed, current candidate, source equivalence, or execution
inference. Prior 02:54 dashboard local100-only subset remains
historical evidence, later V2 validation is separate. See
`V3_MULTITIER_SCOPE_REVIEW.md` for architecture limits.

### Complete bounded twelve-pool three-token direct quote cohort

Fixed WETH/native USDC/cbBTC common 100/500-pip tier registry
(12 pools) and exact earlier event-selected historical block
77,474,371, both principal sizes $10/$1,000. No economic selection.
All 304 planned ordered route rows retained (24 two-hop and 128
three-hop per size). 405 actual origin requests, 92 identity/header
and 313 new quote requests; all 32 exact same-hash prior verified
quote keys reused after binding factory, decimal, fee/spacing,
runtime and exact source receipts; 535 cache hits (176 prior,
359 newly read keys). Final exact canonical header recheck matched.
Actual elapsed 261.505 s, minimum post-completion gap 520 ms.
No transport failures or retries. 288/304 quoted; 16 unavailable
because four distinct raw Uni100 WETH/cbBTC quote keys reached
price-limit boundary, blocking 16 subsequent route legs; none
incomplete/unsearched, no zero substitution. $10 all 152/152;
$1000 136/152 (24/24 two-hop and 112/128 three-hop). All completed
288 quotes gross negative, none after fee or fee+assumed reserve.
Historical same-hash Aave reference 5bps and cap as prior, not
current availability; $0.05 gas reserve assumption only. Best $10
gross −0.001744, estimated fee-only −0.006744, after assumed gas
−0.056744 (USDC→cbBTC→WETH→USDC P100/P500/P100). Best $1000 gross
−0.626362, fee-only −1.126362, reserve −1.176362 (two-hop).
No realized returns or actual execution cost or candidate proof.

Declaration SHA af83636d8109e799770436468ea322ee1c1668eff31e47dba8fd5669212c423b;
result raw SHA ba5ad17787147ade9d86b7a183c503d8d233d939ff0de9f440ba214c03c21ab5;
journal raw SHA 66d883c75c7219a89d50bbb8a464a5dea767d480e0452ef9056c0015031538c6.
Exact raw and compressed length/SHA pinned, no raw duplicates;
npm run --silent v3:twelve-pool-direct-review. See
V3_12POOL_DIRECT_REVIEW.md. Local V3 reviewed candidate remains
separate; actual state and quote comparisons must not be inferred
from direct route outcomes or synthetic tests.

### Independent twelve-pool state and bounded local V3 comparison

At the same fixed historical event-selected block, independently
observe eight additional cbBTC pair states: 89 preflight and 137
direct state reads, 226 total. Strict minimum recorded gap 520 ms
both phases, canonical header checks, token precision 18/8 or 6/8,
verified registered identity/runtime/spacing, all eight snapshots
available with known frozen ±1 bitmap word scope. Two thin Uni100
cbBTC scope pairs have extremely sparse initialized ticks (1/0/1).
Do not infer full curve coverage or quote success from state presence.
Exact reconciliation raw SHA
10bd8e4d9c6a69a0519b1992cb0b49fc492a40d7ac0fd8f35c6661b4a01ecbbb;
compressed SHA b0b6bf5ff3d7f66a41ee46c8eb760cf88dc8b1930cf3ae28cfc5889d203e037a.
Previously reviewed four WETH state entries at same hash complete
the twelve-pool exact snapshot inputs. No source equivalence or
provider completeness claim. See V3_MULTIPOOL_STATE_PLAN.md.

V3 reviewed-profile candidate frozen before newly acquired eight
pool state. Same integer amount loop as V2 outside profile plumbing,
immutable V1 TickMath, requires independent exact metadata and
state receipt source wrappers. Explicit 304 path-size denominator,
not a hidden 64 row cap; no arbitrary pool or caller scope.
Synthetic RED/GREEN and archived V1/V2-equivalent checks preserved.
Exact historical actual quote comparison: all 304 rows retained,
204 exact, 84 locally withheld due bounded coverage, 16 directly
unavailable, zero arithmetic mismatch. Of 341 actual independent
quoted leg keys, 303 exact, 38 withheld with unknown_bitmap_word
(34 at Uni100 USDC/cbBTC 0xe9e25e35… and four at Uni100 WETH/cbBTC
0x4c1e404a…), zero mismatch; all four distinct directly clipped keys
also locally withheld. Do not count abstentions as parity. Two
thin pools motivate a new, separately fixed wider bitmap study on
independent holdout rather than changing the frozen current profile.
Graph 287 unique local computations, 479 cache hits, 204 complete,
100 withheld, zero unsearched. At $10 114 exact/38 withheld;
$1000 90 exact/46 withheld/16 direct unavailable. All direct quoted
economics negative; no new direct quote or execution.
Parity raw SHA 644400164c793132e0495c96c0a7b101d768f2cf82c9d614d15bdd9339c6a56c,
gzip SHA fe629839e678adf61220d2c752f288c4a3a0df39236fcfce4654b0c2baaf0c7c.
Offline npm run --silent v3:twelve-pool-local-review verifies the
frozen candidate source SHA, direct and both state origins, and
byte-exact numeric comparison. No current eligibility or candidate.

### Cross-family direct-view comparison (five WETH/USDC pools)

Separate fixed same event-selected historical block 77,474,371,
five pools: Uniswap V3, Pancake V3, legacy Aero volatile, new Aero
volatile and Uniswap V2. All 20 ordered distinct $10 routes (18
involving non-V3), no outcome-selected paths, 79/79 origin reads,
25 direct-view quote calls, 20/20 complete, no failures, strict min
520ms, 52.501s. Canonical rechecks match. All 20 gross, estimated
Aave 5 bps fee-only and after $0.05 assumed reserve negative.
Best overall UniswapV3→PancakeV3 −0.002046 gross, fee-only
−0.007046, reserve −0.057046 USDC. Best involving non-V3 new Aero→
Pancake V3 −0.005336 gross, fee-only −0.010336, reserve −0.060336.
No actual execution or measured gas; separate Aave premium
reference only, loan availability not established for this lane.

All five distinct new-Aero exact-input/context fee reads showed
30 bps; local formula matched each respective direct metaquoter
view, five independent contexts over eight leg usages, not eight
independent reads. Six new-Aero historical runtime fingerprints
and four V3 runtime fingerprints match known references; legacy
Aero/V2 nonempty runtime but no prior equivalence proof, local
arithmetic not promoted. No mixed-family local parity claim.
Declaration SHA39bf23ce255f65d33b6094e7a8111f2d9b57f6288450b864c767f56fc3215029,
result raw SHA1c9f5c6bae5b6ef710b12e6eaf08151ed583028d46df5ae1c76534b1203e4116,
journal raw SHAeec60c6ccf5e102c250b39ad0d94cbdd7515905fe02b4e8dae911ebb64749258.
Result and independent journal gzip/raw byte digests checked.
npm run --silent cross-family:review; see CROSS_FAMILY_SCOPE_RESEARCH.md.

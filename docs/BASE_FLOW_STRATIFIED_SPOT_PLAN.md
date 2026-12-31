# Historical flow-stratified cohort proposal, no acquisition

**Decision:** replace repeated first-trigger WETH final-head quote scans with a bounded spot+liquidity evaluation of materially different *observed flow* strata, followed by limited direct views only when conservative evidence cannot exclude the route. This is historical research, not a strategy for transaction timing/insertion or execution.

## Source and full denominator

Actual archive: original base-2026-12-31-v3-shock-stream-result.json.gz SHA 9b1645f4d579440614d7c0fc5f64c198ccd9f660b61e718bd8c590a92ff0191c; exact historical range parity result gzip SHA f4124055f5820f9e10d36e3c7f4f313c0fbf1e15ac5f904959505409f39204c7. All 570 WSS archived heads 77511925–77512494 rehashed, 551 matching returned logs in 7,980 pool-block cells; 504 Swap claims and 47 other logs, 399 nonempty cells, no returned logs in the scoped four EURC/two USDbC V3 pools. Both acquisition modes same provider, not completeness proof.

Prior shock direct cohort includes parent/event pairs 77511950/51 and 77511963/64 (48 WETH routes, all gross-negative), exclude these four heads from NEW selection irrespective of pair/direction, while retaining them in counts. Nine Swap claims excluded (6 WETH positive, 3 cbBTC positive); 495 eligible events remain. No other known direct quote declarations found within this chronology; verify this again before freeze. Earlier historical 12-pool and cross-family quote samples are outside this interval.

## Frozen selection algorithm and all strata

Split exactly halfway by head position: early 77511925–77512209 and later 77512210–77512494 (285 blocks each). For each of WETH and cbBTC and each sign of **native USDC pool delta**, pick the maximum absolute single decoded amount among eligible logs within the half; tie break ascending block number, log index and pool address. No prices, profitability, reserve or fee outcomes used. Other events and zero/absent deltas cannot rank. Both stablecoin pairs have zero returned swaps in each half and therefore unfilled strata; no replacement or scope widening. Later half is a chronological evaluation partition, NOT a statistically independent blinded holdout; its flow inputs were inspected, but new quote/spot outcomes have not been measured. Do not tune threshold after inspecting early outcomes. Caps and screen rule identical in both halves.

| Pair, USDC sign, partition | All swaps | Eligible swaps | Eligible distinct heads | Winner block: log | Signed raw native USDC units |
|---|---:|---:|---:|---|---:|
| WETH + early |154|148|70|77512032:8|33355328565|
| WETH - early |142|142|81|77512032:221|-1182635594|
| cbBTC + early |50|47|29|77512032:11|5209306234|
| cbBTC - early |45|45|35|77512096:2|-693740891|
| WETH + later |37|37|27|77512349:5|1530080000|
| WETH - later |65|65|44|77512431:92|-401026591|
| cbBTC + later |5|5|4|77512322:86|119601072|
| cbBTC - later |6|6|5|77512366:55|-98419713|

Eight winner strata collapse to seven unique pair/heads at six exact block hashes; no duplicate query of WETH for the common early head. Retain all 495 eligible event records/derived rank, all non-winner records (not evidence of no opportunity), original 9 prior-quote exclusions, 47 other events, and eight stablecoin empty strata (2 pair×2 direction×2 partition). Report all unselected heads explicitly as not spot/quote evaluated.

Exact selected blocks, ascending chronology:
- 77512032 / 0x05a2a0929dcbd953199939d35183b4a9faeb12a15b45a5a444846be201237895: WETH Uni500 +$33,355.328565 (log8); WETH Pancake100 −$1,182.635594 (log221); cbBTC Uni500 +$5,209.306234 (log11). All three from same archived head, not a simultaneous or causal price claim.
- 77512096 / 0x54ff9f7aca0e51535fc396189e0b26ca946d168a0ca5ad505117a9b4a44218cb: cbBTC Uni500 −$693.740891 (log2).
- 77512322 / 0x012e8fef97796a67e50bdecf3f54313912a986663f24bb88dd7c397d4f35efc8: cbBTC Pancake100 +$119.601072 (log86).
- 77512349 / 0x9f46b9d0e427480fd2cf5c7e915a7e53b514e21be741dd12cdd888e41cf4c960: WETH Uni500 +$1,530.080000 (log5).
- 77512366 / 0x8dc59954d5dd8d2e324b3a57b8f47754416dd0ad74892a259b0bb7d9c3c73042: cbBTC Pancake100 −$98.419713 (log55).
- 77512431 / 0x16e42f60d976d3edf4bd8c369be055fb75bfadceccbd747fd5d5fc5308a4b894: WETH Pancake100 −$401.026591 (log92).

Dollar-formatted amounts are six-decimal native-USDC units, not verified USD conversion. Actual archived pool-side event flow; no independent balance/causal/reactive trading claim.

## Stage A — fixed 78-origin cap, spot + active liquidity only

Each pair uses the same four archived Uni/Pancake V3 100/500-pip pools with exact addresses, token order and known precision from sealed prior profile, independent code/runtime comparison at selected historical hash. Inspect all four per pair, not just event pool. WETH addresses b4cb8009…, d0b53d92…, 72ab388e…, b775272e…; cbBTC e9e25e35…, fbb6eed8…, b94b2233…, 26e263ef…. Full IDs and prior expected source/runtime pins from the archived v3-temporal-spot-aggregate declaration. One common head eight pools and three decimals, five remaining heads four pools/two decimals =28 pool-head snapshots. Freeze exact new hash inventory, each factory registration, six pool identity/slot0 getters, active liquidity getter and each token precision; include Aave premium getter only. 35 subcalls per 4-pool head (4 reg+24 getters+4 liquidity+2 decimals+1 reference), 68 common eight-pool head (8+48+8+3+1). 243 total getter subcalls; 13 aggregate origin (five×2 chunks, one×3) at <=24×500k subcall ceiling /15M outer. Existing deployed multicall runtime and canonical ABI checks; prior parity applies to exact prior implementation/fixture, not independent raw getter parity of these new heads. Active liquidity is not token reserves, tick bitmap depth or proof of executable amount.

Origin inventory: chain1 + 12 canonical pre/post headers (all six) +28 pool code +12 factory code +6 multicall code +13 aggregate +6 exact hash address-filter log reconciliation = **78 max**. Scope same 14 addresses for reconciliation; exact returned logs compare to archived range/stream with source identity, no completeness. 525ms wait/min520, bounded body/total catches, no retry/fallback/deployment. If any identity, receipt, canonical recheck, ABI or aggregate runtime mismatch, withhold and preserve missing. Validate source-specific tick/slot, signed/direction/precision and registration; no standard V3 assumption for other protocols. Aave loan availability and actual fees unknown. New provider authorization only after the frozen declaration is independently reviewed. No network has occurred in this prepared cohort.

For each pair/head all 12 directed distinct-pool paths ×2 fixed principal sizes $10/$1000 = **168 planned rows**. Apply existing reviewed conservative spot-only ceiling where admissible; if ceiling cannot safely exclude gross/fee/assumed-reserve result, record inconclusive, never assert positive return from spot. Separate historical reference premium and $0.05 illustrative reserve from gross. If missing identity/liq/decimal/price or math applicability, label unknown, do not count as unprofitable. No prediction, current opportunity, or candidate gate promotion.

## Stage B — compact independently authorized direct-view followup

Do not automatically query every inconclusive route. If useful, predeclare one earliest chronologically selected pair/head in each half whose eligible rows are not conservatively excluded (tie pair symbol lexical); retain other pair/heads not attempted by cap. Never replace selected after unavailable or negative. At most two pair/heads, all 24 fixed ordered path/size rows each; previously excluded rows remain explicit; do not preferentially sample largest estimated positive. Frozen Stage B repeats exact registration/identity/runtime/precision and canonical controls. 37 fixed per pair/head (two headers,4 registration,4 pool code,2 factory code,2 quoter code,2 decimals,4×5 pool identity getters,1 historical Aave premium); maximum 32 unique quote views (8 first legs +24 second). Cap **139** origins (1 chain+2×69). Combined Stage A+B max217. Full chain of amount-specific direct views remains conditional, non-atomic, consumed input unknown, no actual execution cost. Keep invalid/clipped/explicit-revert view unavailable, no zero assumption. Report stage coverage with every planned 168 row, Stage A excluded/withheld/inconclusive, Stage B observed/failed/not selected. If both partitions absent/fully bounded out, no direct quote. No actual acquisition, provider query, signing or trade authorized by this proposal.

Stop after this fixed cohort if outcome remains negative/unavailable, rather than mining additional flows from same archive. If purpose is profitability instead of evidence, this is still an isolated 114-second market period; future independent wider venue/source and cost observations are necessary. No general opportunity frequency, actual bill or market coverage inference.

## Frozen implementation

Source monitor/v3-flow-stratified-spot.mjs SHA e5122d442cdc86e3dfd2a3422fc5852b0ea4ffae9daa2dc790ed570cc5826825; declaration docs/evidence/base-2026-12-31-v3-flow-stratified-spot-declaration.json SHA 0ae70371df46e3b90f82e1b65b4c154a16484fa2c53d20c7f840f7571810c3a3. The source retains full origin aggregate requests/bytes and decoded subcall ID/digest/index; never promotes an aggregate child to an independent call. All 78 requests fixed; historical complete blocks project all rows, incomplete blocks preserve missing status. Active liquidity is not tradable reserve or local depth. Standard fixed fee/marginal spot conditional ceiling arithmetic mirrors prior reviewed formula, but this new projection/aggregate cohort does not claim independent raw getter parity or source equivalence. Stage B not implemented or authorized here. Run offline fixture and retained source replay: `node --test monitor/test/v3-flow-stratified-spot.test.mjs`.

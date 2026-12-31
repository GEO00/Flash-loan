# Twelve-pool direct historical quote cohort

This is one finite read-only research observation, not an execution, live-signal backtest, or pricing-model promotion. Baseline `df02ab47d974aa4a1d5d5498cb12c177a99f6ba5`; prior four-pool direct quote archive remains immutable. The twelve-pool ledger is the full existing `buildV3MarketScope('weth-cbbtc-usdc-common-low-fees-v2')`, not pools selected by returns. Four 100/500-pip Uniswap/Pancake pools per pair, across native USDC/WETH/cbBTC; 24 two-hop and 128 three-hop ordered pool paths, two fixed principal amounts $10 and $1,000, **304 path-size rows**. The event-selected exact historical block is 77474371 (`0x5ba3eda65d650e85b9ed583aa0afa25197d7b9ce46252034ce55227ee3d05723`), not a new economic selection. The earlier pure planner's target block metadata is not used as authorization for this separate declaration.

The declaration was frozen before network work (SHA-256 `af83636d8109e799770436468ea322ee1c1668eff31e47dba8fd5669212c423b`). Its denominator follows exact graph identities, not observed success. At each principal size the maximum unique quote keys are 8 first legs, 56 second legs, 128 third legs: 192 per size / 384 total. The 32 earlier same-hash WETH/USDC direct receipts are reused only after offline digest-bound replay and exact receipt-to-pool/token/amount/ABI validation, and fresh same-block code/registration/precision checks. Identical numeric outputs can further reduce unique keys. The origin cap is 444: 92 fixed chain, identity, precision, code and before/after header reads plus no more than 352 new quote keys. Exact keys are `(poolAddress,tokenIn,amountInUnits)`; pool identity implies venue, other token and fee. No amount rounding occurs between legs. Decimal flows include 6→18→8→6 and 6→8→18→6, as well as 6→18→6 and 6→8→6.

Each RPC wait requests 520 ms after completion; measured minimum must be at least 500 ms, checked at collection and replay. There is no retry or fallback. Fixed identity/header/data changes and transport/provider errors stop the run. An explicit canonical EVM `execution reverted` quote-level response is retained as a failure class, code, and bounded hex revert data (not arbitrary provider text), and is cached as unavailable. A zero output, clipped price-limit or unusable gas reference is unavailable, not a numeric zero leg. ABI/schema integrity failures stop rather than guessing. Every planned row survives, including early-stop unattempted and dependency-blocked rows. The final canonical recheck is necessary even for complete numerical quotes; a partial result does not carry a fresh canonical assertion.

The Aave reserve/fee and availability are reused from the exact same block's independently replayed prior four-pool observation, explicitly labeled with its archive hash. Fee-only estimates use conservative integer ceiling of the observed reference premium. The 0.05 USDC gas reserve is explicitly assumed and not reconstructed transaction cost. These estimates establish neither actual costs nor executable/guaranteed funding. Positive gross or assumed net would only be a later research candidate, not approval or evidence of realized profit. No local V3 model, wallet, signing, spending, deployment, override or transaction is performed in this collection.

## Actual result (completed, no additional network work)

Collection started `2026-12-31T03:18:12.064Z` and finished `2026-12-31T03:22:33.569Z`, 261.505 seconds total including provider waits. All 12 pool registrations, pool runtime/factory/token/fee/spacing checks, both quoter runtime hashes and 6/18/8 decimal reads passed. Both venues' 100-pip pools reported spacing 1, 500-pip pools spacing 10. The saved prior direct same-hash four-pool runtime and precision identities matched and all 32 exact prior receipt keys were used. No source bytecode equivalence claimed. Final number/hash/parent/time recheck matched, all 405 origin requests completed, and the smallest recorded post-completion gap was 520 ms. No retries, no transport/provider failures, no explicit Quoter revert.

| Coverage | Actual |
|---|---:|
| Declared and accounted path-size rows | 304/304 |
| Successfully quoted rows | 288 |
| Quote-unavailable rows | 16 |
| Incomplete / unsearched rows | 0 / 0 |
| Distinct new origin quote keys read | 313 |
| Prior same-hash unique seeds used | 32/32 |
| Prior seed uses / new cached reuses | 176 / 359 |
| Unique unavailable quote keys | 4 |
| Gross / reference fee-only / assumed-reserve positive rows | 0 / 0 / 0 |

All 152 $10 rows were quoted (24 two-hop,128 three-hop). At $1,000, 136/152 were quoted (24/24 two-hop,112/128 three-hop). All 16 unavailable rows follow four distinct exact quote keys on Uni V3 100-pip WETH/cbBTC `0x4c1e404a013bf1917faf2dbf5e5cef3e9bafb5aa`: receipts 246, 327, 367, 387 reached the price clamp. Each blocked four downstream closure paths and 16 later legs total. Their gross is `null`; the raw receipt is retained, and no zero output substitution or retry is used.

| Size and scope | Best observed historical gross | After observed reference fee | After fee plus assumed $0.05 reserve |
|---|---:|---:|---:|
| $10, all 152 paths | −0.001744 USDC | −0.006744 | −0.056744 |
| $1,000, all 136 complete paths | −0.626362 USDC | −1.126362 | −1.176362 |

The $10 best row is USDC→cbBTC→WETH→USDC, Pancake 100→Pancake 500→Pancake 100. The $1,000 best complete row is USDC→WETH→USDC, Pancake 100→Uniswap 500. All quoted rows are gross negative. Previous verified same-hash Aave reference: 5 bps, reserve supported screening, cap 21,766,013.520072 USDC. This is historical fee/availability context, no guarantee of a loan, actual gas measurement, execution or profitability. Negative results on this single block do not prove market-wide unprofitability.

## Reproduction and evidence integrity

- Direct collection source SHA before network: `e2eb7d157ea12423d4cbde30bf778bcd2de5af98142781ce56af8477a9260666`. Final module appends only compressed archive reader/proof exports.
- Declaration `base-2026-12-31-v3-12pool-direct-declaration.json`: 197,845 bytes, raw SHA `af83636d8109e799770436468ea322ee1c1668eff31e47dba8fd5669212c423b`.
- Result `.json.gz`: 199,494 bytes, gzip SHA `c9eb0fe73571e44efafb952ca6e26ff5ccb4ced19b81c5f1908609889f5f0d69`; underlying exact 1,842,755 bytes, raw SHA `ba5ad17787147ade9d86b7a183c503d8d233d939ff0de9f440ba214c03c21ab5`.
- Journal `.jsonl.gz`: 166,283 bytes, gzip SHA `1ff625e47d578e67fbcfe3842b2f35f84bd81b14bb184710d2f20cb1488d2799`; underlying exact 889,479 bytes, raw SHA `66d883c75c7219a89d50bbb8a464a5dea767d480e0452ef9056c0015031538c6`.
- Deterministic gzip (`gzip -n -9`); duplicate uncompressed result/journal files removed. Exact raw bytes validated after bounded decompression; immutable prior32 seed proof and source archive IDs also validated. Earliest actor may not use a mutable snapshot in place of replay.
- `node --test monitor/test/v3-12pool-direct.test.mjs`: six focused tests passed, including compressed actual replay, all 304 rows, exact chained units, seed/cache origin identity, malformed/clip quote checks, tampering rejection, first-failure stop and clearly labeled synthetic explicit-revert dependency exercise. The replay and fixture tests made no provider calls.
- To inspect authoritative result offline: `node --input-type=module -e 'import {readVerifiedEvidence} from "./monitor/v3-12pool-direct.mjs"; const a=await readVerifiedEvidence(); console.log(a.coverage)'`.

The actual collection module refuses rerun when any raw or compressed evidence path already exists. Do not remove evidence to repeat an authorized historical sample silently. No local arithmetic claim, live availability, transaction, signer, spending or execution was produced.

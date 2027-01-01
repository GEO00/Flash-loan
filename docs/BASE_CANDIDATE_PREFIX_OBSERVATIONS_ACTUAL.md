# Actual chronological candidate-prefix emitted-state observations

**No new RPC.** This is a receipt-content projection over two already archived and root-verified Base blocks, not a trace, execution replay, storage snapshot, or strategy admission. It fixes the exact first candidate (77428676/index47) and second (77428677/index39) from the earlier [all-emitter layout study](BASE_BROAD_RECEIPT_LAYOUT_CENSUS_ACTUAL.md), with 49 and 58 receipts (100 and 151 logs). All 10 original census blocks are replayed to verify roots, blooms, chronology, archive hashes and provider-reported transaction-list associations; only these two blocks enter the projection. The transaction body trie is not independently reconstructed. Neither endpoint study is reacquired.

## First candidate: actual preceding V4 event is an independent emitted tuple

| Exact event scope in block 77428676 | Before index47 | At index47 | After |
|---|---:|---:|---:|
| V3 pool address 0xe1bfc5ad…6070f | 0 | 1 | 0 |
| V4 manager 0x498581ff…2b2b, exact PoolId 0xc19d91d9…627fa | 1 | 1 | 0 |
| Hook emitter 0xb0b24b89…92880 | 0 | 0 | 0 |

The entire manager emits exactly these two Swap logs in this block. The preceding V4 Swap (index17/log34) emitted terminal `sqrtPriceX96=21870293596210261576270`, active liquidity `394797514500911613`, tick `-302070`, combined fee `100`. These **4/4** values match the conditional singleton starting tuple in the prior [independent integer inverse study](BASE_FIRST_CANDIDATE_CONDITIONAL_PREPRICE_ACTUAL.md). The target event index47/log80 emits terminal price `21869992244963716443903`, input `19709117344370735360` raw AXIS and output `1501646` raw USDC. This materially strengthens the ordinary one-step **conditional** event-derived comparison. The parent fixed-input nominal V4 quote differs from target by +873 raw USDC; block end differs by −41. The intervening same-key event is directly observed rather than presumed absent.

The V3 pool emits only target log84; no earlier emitted swap or other log at this emitter. This is not proof that the conditional V3 two-step bitmap assumptions hold. A later endpoint quote output match is not proof of full input/mode. No exact transaction-local storage, unlogged changes, hook storage, protocol fee, external token state, balances, invocation mode or settlement is verified. Absence of a hook-emitted log is not absence of a hook invocation or state write.

## Second candidate: opaque curve words and chronological checkpoint pairs

The two fixed ALTBC emitters are source-identified at both endpoints. For each, the full retained emitted FeesGenerated / Swap / ALTBCCurveState triplets are checked in block and log order, not selected by profit, and decoded canonically. Zero recipient addresses are preserved as recorded (e.g. pool1 prior parent event), not interpreted as identity or ownership.

| ALTBC emitter | Parent final curve (tx/log) | Last prior curve in event block (tx/log) | Target curve (tx/log) | Event final curve (tx/log) | Before / target / after swaps |
|---|---|---|---|---|---|
| 0x8f905f09…a177 (1) | 7/18 | 35/54 | 39/73 | 40/85 | 1 / 1 / 1 |
| 0x423a5755…dcf7 (2) | 3/8 | 15/34 | 39/78 | 39/78 | 2 / 1 / 0 |

Both parent-final emitted curves match independently retained parent `tbc()` and `x()` byte words 8/8 per pool; both event-final emitted curves match independently retained event-end getters 8/8 per pool: **32/32 opaque uint256 words** in four endpoint checks. The prior and target curve observations differ; the target pool1 event is not the last pool1 state emission. All seven packed-float fields and x remain **raw opaque words**, not numerically interpreted. This yields quantitative emitted before/after checkpoints to investigate, not exact transaction-state roots or independent quote simulation. Linked Ln complete runtime identity remains unresolved and no packed-curve arithmetic is substituted. The historical nominal endpoint deltas (pool1 −5295/+384, pool2 −25210/−20618 raw USDC) remain what the [actual endpoint archive](BASE_SECOND_CANDIDATE_ALTBC_NOMINAL_HISTORICAL_QUOTES_ACTUAL.md) recorded; no new quote or economic claim results from comparing event fields.

## Reproduce, gates, and next narrow measurement

```sh
node monitor/base-candidate-prefix-observations.mjs
node --test monitor/test/base-candidate-prefix-observations-actual.test.mjs
```

The new module invokes the existing frozen archive replayers, binds all three result/journal raw and gzip SHA-256 hashes and manifests, then validates exact block, transaction index, log order, manager+pool key, scoped addresses and canonical ABI. Unknown/malformed scoped events, incomplete triplets, invalid chronological order, changed endpoint words, or inconsistent conditional tuple withhold the projection. The separately labeled fixture seam never marks receipt content as root-verified. All transaction-prestate, full-state, invocation, settlement, profit, current and execution flags remain false. Do not substitute these emitted checkpoints for verified full state.

An independently actionable future read-only gate for the first V3 leg would retain exact block-hash parent/event slot0, liquidity and bitmap words covering the predeclared inverse interval's traversed ticks −302100, −302090, −302080 (spacing 10; signed compressed words −119 and −118; mandatory word boundary −302090). No current archive contains those state getters for this exact AXIS pool. Reuse existing source/runtime/receipt pins; verify both endpoint hashes before/after, cap and freeze each exact call, evaluate whether observed bitmap, active liquidity and price support the prior conditional two-step branch. A mismatch is useful evidence, not a reason to change assumptions; do not infer the full transaction-local state or duplicate existing code/quote/receipt acquisitions. The separate ALTBC source-metadata identity dependency would also need completion before any independent arithmetic comparison. No extra acquisition is authorized by this offline projection.

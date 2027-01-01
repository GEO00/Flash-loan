# Smallest same-anchor two-pool bundle: actual returned-event chronology

The [qualification frontier](SAME_ANCHOR_QUALIFICATION_FRONTIER.md) identifies
one two-address bundle with historical raw state and two complete ordered
topology paths. This separate study replays that bundle's existing observed
activity in the **original fixed eight-address** historical census:

- Aero Basic volatile `0xf634058dc94e6bf8e828e27621320c423bc8b18e`
- Aero CL100 `0x422df9aa896e883c9cdcbad309c0785b7364a1cf`

Both are AERO/USDC-address pairs. The original activity archive already
retains 105 read-only origins across 100 disjoint ten-block ranges (Base block
77,556,034–77,557,033 inclusive) and exact reconstructed first/last headers
before and after. It binds pool identity at the last endpoint only, not runtime
throughout. The new chronology uses the fixed manifest, both gzip/raw hashes
and original journal, and independently checks direction, exact block/tx/log
order, group and prior-event links. It does not call a provider or change the
original event selection.

## Observed activity and historical scope

| Returned log metric | Basic volatile | CL100 | Combined |
|---|---:|---:|---:|
| Classified swaps | 9 | 94 | 103 |
| USDC accounting input | 0 | 25 | 25 |
| USDC accounting output | 9 | 69 | 78 |
| Unique event blocks | 9 | 77 | 82 |
| Largest difference between adjacent observed event blocks | 292 | 105 | 101 |

No actual token transfer, reserve change or settlement is inferred from the
signed accounting fields. All 103 logs were in 103 distinct transactions.
Sixteen event blocks had multiple logs; four blocks had events in both pool
addresses, each in distinct transactions:

| Block | Exact reported block hash | Selected logs |
|---:|---|---:|
| 77556267 | `0x76e7022a9b50050eea1384b01bdf4528797a29fee93ad3701bf86fa1613a9f44` | 3 |
| 77556554 | `0x7c22ecc75d8d7d3187ffe8f8e31935ff63a5c354b6fb168d2971879c8449716c` | 4 |
| 77556555 | `0x66e94548d9f3b2174d2c9492f3d3a4a94150c61bb12c1b63f2f73afbaa3eeafe` | 2 |
| 77556999 | `0xee9fbd28604fddb7752ae24372bef2d4276131fd167ecf8b69201caba01435e7` | 2 |

Zero same-transaction cross-pool groups means only that no such groups were
returned for these two addresses/topics in this retained window; it is not a
claim about completeness, inclusion chances or lack of realized arbitrage.

The ordered chronicle retains exact origin IDs, block and transaction hashes,
transaction and log indices and accounting direction. Of the 103 logs, two
are each pool's first observation and 101 replace the immediately previous
same-pool **observed event pointer** (17 in another transaction of the same
block, 84 in an earlier block, none in the same transaction).
This is supersession of a retained event tuple, not evidence of a stale quote
or a complete storage-state transition. The 82 exact block/hash groups retain
the last observed event of each selected pool and the 103 transaction/hash
groups; earlier same-block events are not silently discarded.

The first union event block is 77,556,067 and last is 77,556,999.
The 81 successive observed-block differences range 1–101 blocks (28
adjacent); 33 leading, 851 intervening and 34 trailing window blocks did
not have a returned event for either selected pool. These are block-ordinal
distances only, not durations in seconds or evidence of unchanged state.
Archive timing and endpoint timestamps are provider-observed metadata;
the elapsed lifetime of any spread between the events is unknown.

## Grouping implications, not real RPC savings

| Planning workload unit | Pool/block or pool/event sample cells |
|---|---:|
| Every pool, every block in this 1,000-block window | 2,000 |
| Distinct returned-event pool/block identities | 86 |
| Both pools sampled on every individually returned event | 206 |
| Both pools sampled once per unique returned-event block/hash group | 164 |

One route-level refresh at each of the 82 observed block groups, if it ever
clears the source and state gates, would require both pools at that same
hash: 164 pool/block sample cells, **91.8% fewer** than the 2,000-cell
regular polling comparison and 42 fewer than two-pool-per-event grouping.
The 86 changed-pool **event-presence** cells alone (95.7% fewer) cannot
supply a same-anchor route check; an unchanged counterpart cannot be assumed.
These are workload cardinalities against a fixed historical event schedule,
not a measured bandwidth, cost, number of RPC calls, speed improvement or
adequacy of monitoring. Grouping by block-end discards the availability of
transaction-local state, even though the individual earlier log identities
remain recorded. Intermediate hashes and log entries are consistent provider
observations under the original archive validation, not individually
receipt-root certified by this projection. No unlogged change is excluded.
No timeline, fee, inclusion, trade admission or profitability claim. A new
acquisition still requires independently frozen chronological event scope,
fresh source/state/identity, exact request/deadline bounds, and safety review.

## Reproduce

```sh
node monitor/aero-smallest-bundle-event-chronology.mjs
node --test monitor/test/aero-smallest-bundle-event-chronology-actual.test.mjs
```

The focused tests independently decode signed USDC fields directly from
the retained raw journal, compare ordered hashes and prior-event pointers,
validate group counts, per-pool gaps and whole-route planning cell
denominators. No synthetic log evidence, new RPC requests, quotes or
transactions. All execution, freshness, completeness, profit and source
qualification flags stay false.

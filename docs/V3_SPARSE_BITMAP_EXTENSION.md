# Sparse V3 bitmap scope: bounded experiment, not an acquisition

At the fixed block 77474371 the reviewed local quote comparison retained all 304 route-size rows: 204 exact, 84 local withheld, 16 direct unavailable. Among 341 independently quoted unique direct legs, 303 were exact and 38 withheld for `unknown_bitmap_word`. These are **38 leg keys**, not 38 distinct missing bitmap words. Four additional direct-unavailable keys remain withheld; they have no direct numeric reference.

## Topology-only selection, frozen before endpoint audit

In the eight independently acquired additional cbBTC pool snapshots, two active words have zero initialized ticks with at most one initialized tick in each adjacent captured word. The rule is to select *all* such pools and freeze a symmetric radius of eight words around the active word (17 words total, existing 3 overlap witnesses, 14 genuinely new words). No direct quote endpoint, outcome or profitability is used in selection.

| Pool | Existing words | Proposed words inclusive | New words |
|---|---|---|---:|
| Uni100 WETH/cbBTC `0x4c1e404a013bf1917faf2dbf5e5cef3e9bafb5aa` | -1035..-1033 | -1042..-1026 | 14 |
| Uni100 USDC/cbBTC `0xe9e25e35aa99a2a60155010802b81a25c45ba185` | -245..-243 | -252..-236 | 14 |

Budget: chain plus two header reads (3), token decimals (3), lens and two pool code hashes (3), factory spacing (1), two registrations (2), fourteen individual pool-state getters (14), 34 bitmap/lens word pairs (68): **94** exact planned reads. 520ms post-completion pacing, minimum observed 500ms, bounded 600kB/response and timeout 12s, no retries. The six overlap word pairs are independent equality checks, not replacements. No transports or provider calls were made. The exact plan SHA is retained and the pool coverage never expands automatically. If authorized in the future, source/runtime/fee/spacing, slot and liquidity must exactly agree; overlapping words must match retained bytes; each new word must match its TickLens and bitmap. Missing, conflicting or out-of-window state remains unavailable, without fabricated zero. A successful extension would preserve every original route and unique leg denominator and repeat the existing comparator against frozen direct receipts, not infer prices or count a holdout.

## Post-freeze endpoint audit: why not acquire this scope now

After freezing the rule, inspect only already retained direct endpoint sqrt prices via frozen TickMath. A reachable endpoint must lie in captured words, but an endpoint inside the proposed range is only an optimistic necessary condition, not a sufficient quote-parity guarantee (path coverage, tick-counter behavior and bounds also matter).

| Withheld keys | Potentially inside | Outside proposed scope |
|---|---:|---:|
| Uni100 WETH/cbBTC: 4 | 4 | 0 |
| Uni100 USDC/cbBTC: 34 | 0 | 34 |
| **Total legs: 38** | **4** | **34** |
| **Total routes: 84** | **12** | **72** |

The four WETH/cbBTC endpoints are three words below anchor; USDC/cbBTC direct endpoints are around -12, -740, +294..+296, and +773..+777 words relative to anchor. General widening to those distances is incompatible with the existing 64-word model cap; even a 16-word radius would add at most one further endpoint. This large displacement on sparse pools is not a measured execution opportunity or reserve guarantee.

The 94 extra origin reads cost at least 48.36 seconds of pacing alone before response latency. This is excessive for at most four additional independent leg comparisons / twelve dependent route rows against the already seen corpus and does not remedy synchronous broad scanning latency. Prioritize the event-driven state pipeline, exact hash coherence, bounded state coverage and abstention. A separately authorized same-block sparse diagnostic might answer a narrow numerical question, but should not be conflated with fresh holdout validation, speed-up or profitable trading. No acquisition was performed; the project intentionally retains the existing withheld cases.

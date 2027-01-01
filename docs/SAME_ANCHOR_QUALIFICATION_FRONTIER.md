# Actual same-anchor qualification frontier — no acquisition or quote

The [state eligibility replay](SAME_ANCHOR_ROUTE_STATE_ELIGIBILITY_ACTUAL.md)
withholds all 62 topology paths. An event-driven dependency union tells us
which pools an event touches; it does not tell us the smallest bundle of
pool-local qualification work that could encompass a substantial number of
whole routes. Rather than keep adding identities, this offline planner
measures that trade-off on the **already archived** Base block 77,557,033,
hash `0x473dda42980c98a908c96e799ff3a182ba4d08f74bb0fc786b75aa695418b55e`.

`monitor/route-qualification-frontier.mjs` replays that existing identity
and state matrix plus the independently retained
[Aero stable curve source reference](AERO_STABLE_CURVE_SOURCE_ARITHMETIC_ACTUAL.md).
All source/archive pins remain intact. No new origin requests, quotes,
hypothetical trade arithmetic or execution.

## Exact finite search

Of the 11 retained identities, 10 occur in the 62 frozen paths.
`0x8633de99c8905812921a1dc3c308715bb3dae2e1` is isolated at this principal-token
and hop boundary, so allocating a pool-local slot to it cannot cover a path.
Its missing historical state is still recorded; it is not a removed pool.
Only two of the three identity-only rows are active.

Enumerate all 1,024 subsets of those 10 active pool addresses. For every
pair of **at-most** limits (pool count, historical missing-raw-state count),
count a path only if every one of its pool addresses belongs to the subset.
Find the exact maximum path coverage, count all maximizers (including
unused-budget ties), and choose a deterministic representative: fewest pool
addresses, then fewest missing-raw-state identities, then lexical address
order. No fee, price, residual, trade size or economic ranking participates.

| Maximum pool addresses | Allow 0 missing raw-state pools | Allow 1 | Allow 2 |
|---:|---:|---:|---:|
| 0 | 0 | 0 | 0 |
| 1 | 0 | 0 | 0 |
| 2 | 2 | 2 | 2 |
| 3 | 2 | 6 | 6 |
| 4 | 6 | 6 | 12 |
| 5 | 10 | 12 | 12 |
| 6 | 14 | 18 | 20 |
| 7 | 20 | 24 | 28 |
| 8 | 28 | 32 | 36 |
| 9 | 28 | 44 | 46 |
| 10 | 28 | 44 | 62 |

Each table value is the maximum number of **complete topology paths contained
in a hypothetical pool-address bundle**, not actually qualified, executable,
profitable or newly quoted paths. All actually eligible paths remain zero.

A useful narrow first scope for planning (not acquisition) is the sole
two-address bundle with both raw-state archives that covers two ordered
paths: CL pool `0x422df9aa896e883c9cdcbad309c0785b7364a1cf` and Basic volatile
pool `0xf634058dc94e6bf8e828e27621320c423bc8b18e`. There are four directed
templates. The CL hook, fee, exact bitmap/tick/oracle scope and amount
consumption remain unqualified; the Basic fee context at one amount and
caller/origin cannot transfer to another. Even this small scope has zero
qualified routes.

For topology breadth, the four-address bundle formed by adding CL
`0xb27460d0e2b4ec0fd2b2c29f0c2b29d4c045f863` and
`0xd0acf293547457fb4fe9ee32ca93e89497626816` covers all 12 ordered two-leg
paths with eight directed templates. Both added identities lack historical raw
state. A six-pool bundle can contain 20 topological paths (12 two-leg, eight
three-leg in the representative), whereas seven pools are needed to permit
20 without those missing state identities (two two-leg, ten three-leg, eight
four-leg in the representative). Across the full eight historically
state-observed active pools the ceiling is 28; adding either missing active
identity increases the ceiling to 44, and adding both to 62. The full 62
contain 198 leg occurrences but just 20 distinct directed pool templates.
The module emits exact representative pool addresses, direction templates,
per-hop counts and each pool's unmodified outstanding qualification categories
and archive references. Distinct directed templates **do not** imply reusable
quotes or 20 total calls: route leg inputs differ, and fee context can vary.

## Dependencies still outstanding

- Basic volatile: amount/direction/caller/origin fee context and actual
  full-input/token behavior.
- Basic stable: exact adapter qualification, measured effective directional
  fee and actual full input. The stable AERO/WETH clone
  `0x39033ae7ed1e4f38c579f5e0691c0bfb3f915431` has a source-qualified
  arithmetic *reference*, replayed on its actual archived reserve views; the
  planner preserves the stronger exact-adapter blocker and actual fee and
  quote remain null.
- Aero CL: hook dispatch and MEV/discount context, exact tick bitmap,
  liquidityNet/oracle scope, observed effective fee and actual consumption.
  Two active CL identities also lack raw same-anchor observations.
- Hydrex: plugin source/runtime/configuration and dispatch, effective
  directional fee (not last fee), tick/liquidityNet/holdings and full input.
- **Every pool/direction and path:** fresh identity/state at a new anchor,
  explicit input amount and token transfer behavior, operational and economic
  admission. A path count is not a unit cost; an archived state observation
  avoids duplicate reads only at the same historical hash and within its
  exact retained scope.

The frontier guides allocation of future **qualification effort**, not a
state-fetch authorization, future event scope, RPC cap, source of current
quotes, or opportunity/recall estimate. A future read-only acquisition still
requires the existing earliest-event, fresh identity/state, exact source,
deadline and independently reviewed bounded transport gates. No shift in
the frozen path graph, quote/settlement/admission gates or prior cohorts.
No local fork or bootstrap. No new RPC or quote.

## Reproducibility

```sh
node monitor/route-qualification-frontier.mjs
node --test monitor/test/route-qualification-frontier-actual.test.mjs
```

Three actual archive-backed tests pass, including an independent recursive
set enumeration across all 33 budget cells, the isolated identity and full
per-hop count, directed template identities, and unchanged blockers and
withholding flags. No fixture data substitutes for archive observations.

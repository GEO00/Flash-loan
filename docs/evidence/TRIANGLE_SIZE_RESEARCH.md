# Exact observed principal-size research

`monitor/triangle-size-research.mjs` compares exact successful closures in
historical five-family triangle archives. It does not query Base, construct
transactions or interpolate a price curve. Its CLI requires an explicit
additional assumed safety margin, in native USDC base units:

```sh
node monitor/triangle-size-research.mjs 50000 docs/evidence/base-2026-12-30-triangle-result.json
node --test monitor/test/triangle-size-research.test.mjs
```

The 50,000 base units are an illustrative $0.05 margin in addition to the
archive's $0.05 gas reserve. They are not measured costs or a recommendation.
The offline reader bounds each archive to 4 MiB, at most eight files and
24 declarations overall, using the existing strict historical report analyzer.
Named six-family reports intentionally remain separate; this module does not
merge graph profile denominators or silently convert legacy schema mismatches.

## Method

- A comparison scope is one chain, exact canonical target block number,
  hash, timestamp and tag, and selected intermediate asset pair. The ordered
  token cycle, exact pool addresses, venue and venue pool identifiers bind paths.
  Different hashes at the same height and opposite directions cannot merge.
- The declared principal grid is the union of principal sizes in validated
  reports for that scope. Repeated identical quotes at the same size preserve
  source indices, not extra observations or additional sizes. Conflicting
  observations of the same size and path withhold that path's ranking.
- Each recorded quote preserves exact return, gross, Aave premium ceiling,
  gas reserve, gas basis, net, margin and chained leg amounts. Missing
  paths are explicitly not observed/pruned or unavailable at a matched failed
  prefix. Unavailable or rejected entire samples remain visible separately;
  they cannot establish a block hash or comparable size grid.
- Ranking is by absolute net after the observed premium, recorded gas reserve
  and the extra margin, only across at least two known sizes with matching
  fee-bps and gas-reserve assumptions. Different cost assumptions withhold
  ranking; unknown amounts are not silently made zero. Ties favor the smaller
  observed principal. A positive research size additionally requires a
  positive after-margin value and the current gate's positive historical
  estimate (including liquidity evidence). It is never an executable candidate.
- Missing grid points or pruned routes are not tested and may conceal a
  different outcome. There is no claim of a globally optimal principal or
  path, no chain authentication from an archive, no atomic repayment proof,
  no measured gas, no transaction. The evaluator itself cannot decide whether
  a future market opportunity exists.

## Actual historical result, not a constructed profitable fixture

From `base-2026-12-30-triangle-result.json`, the two completed reports at
block 77189766 (hash
`0x2dc52ed7d37dc820ef69f7b2cf5bf65bced2ab52a5e02f39ce05476bf7e183b0`)
contained 30 successful $100 closures and 29 successful $1,000 closures.
Exactly 10 ordered paths were observed at both sizes; 39 distinct paths had
only one successful size. All ten matched paths preferred the $100 size
under the recorded 5 bps Aave premium, $0.05 assumed gas and extra $0.05
assumed margin. All ten also had worse gross spread as a fraction of principal
at $1,000 than at $100 (exact cross-multiplication, not floating point).
Zero matched paths qualified as positive. The separate
EURC/USDbC sample was unavailable and contributes no quote.

The least-negative matched path was native USDC -> WETH -> cbBTC -> USDC
through PancakeSwap V3's 0.01% pool slots, exact pool IDs in the result.
The observed rows (USDC base unit precision 6) are:

| Principal | Returned quote | Gross | Aave fee ceiling | Assumed gas | Assumed margin | After margin |
|---:|---:|---:|---:|---:|---:|---:|
| 100.000000 | 99.974646 | -0.025354 | 0.050000 | 0.050000 | 0.050000 | -0.175354 |
| 1000.000000 | 999.195629 | -0.804371 | 0.500000 | 0.050000 | 0.050000 | -1.404371 |

These historical comparisons support amount-sensitive quote research,
not borrowing less or executing either route. Every genuine observed outcome
in this sample was negative before financing and gas. A follow-up exact
re-quote campaign should predeclare a fixed pool path, block/hash, principal
grid, bounded RPC reads and explicit gas assumptions before reading, stop on
provider limits or block mismatch, and report failed quotes. No extra Base reads
were made for this archive-only comparison.

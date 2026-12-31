# Cross-family temporal research: 2026-12-31 UTC

Private review, actual read-only dedicated Base observations. No wallet,
signer, transaction, state override, production deployment or executable
opportunity. Frozen historical scopes remain unchanged.

## Reproducible sequence

1. `monitor/cross-family-scope.mjs` pins four prior registries/quote archives,
   selects WETH/native USDC 5 pools by scope, not return.
2. `monitor/cross-family-quote.mjs` observes exact historical block 77474371:
   79 reads, 25 views, 20 ordered $10 closures. All negative gross, after
   Aave premium reference, and after assumed $0.05 gas reserve. Five distinct
   new-Aero fee contexts matched arithmetic. Raw receipts SHA-pinned.
3. `monitor/cross-family-temporal-scope.mjs` freezes the five actual pool
   identities and runtime observations. `monitor/cross-family-temporal-stream.mjs`
   performs one 30-second-max newHeads + exact five-address logs subscription,
   selected first ten contiguous headers after both acknowledgements, then
   first two chronological nonempty heads, without price knowledge or
   replacement. The raw stream contains exact notification JSON and monotonic
   timings, both unsubscribe acknowledgements and header reconstruction.
4. `monitor/cross-family-temporal-quote.mjs` reads those fixed two historical
   hashes, both $10 and $1000, all 20 ordered distinct paths each. No
   fallback, new selection, or retry. Identity, 18 runtime fingerprints,
   same-block precision, quote context, Aave premium reference and canonical
   pre/post header checks repeated separately at each exact head. Every
   new-Aero exact amount is independently queried under matching literal
   metaquoter sender argument/zero-address read-only caller and stored
   reserve context. Direct views and local formula comparisons are separate.

## Actual results

Stream: 5 control calls, 10 contiguous headers, 6 scoped logs, 5.681 seconds.
All ten header hashes reconstructed. No observed duplicate/removal/gap.
Six headers excluded all five addresses using their hash-bound bloom.
The six observed events were confined to two V3 pools (5 Pancake, 1 Uni);
this is not a completeness or unchanged-state proof for the other pools.

Earliest anchors:
- 77486951: 0x77586c69cf37d4e95f057d96f39354bafd11830acc39d180f2d3a4a1441130fb (1 scoped log)
- 77486952: 0xcc62126f3ae0305655a30e5d2b670f7b5127925692cc96c2a02a492f8d424c3b (3 scoped logs)

Quote cohort: 218/218 RPC reads, 100/100 direct quote views, all 80/80
planned routes, both canonical rechecks. 141.930 s serial acquisition;
minimum observed post-completion pacing 520 ms. All 36 runtime fingerprint
checks matched prior observed identities, not source equivalence. Twenty
distinct new-Aero contextual fee calls returned 30 bps; all twenty existing
integer arithmetic outputs matched corresponding direct metaquoter views.
No legacy Aero or Uniswap V2 local reserve arithmetic parity promoted.
All four groups produced zero positive gross, zero positive after Aave
reference fee, zero positive after reference fee plus $0.05 reserve.

| Head/size | Best observed ordered route | Gross raw native USDC | After Aave reference | After reference + assumed reserve |
|---|---|---:|---:|---:|
| 77486951 / $10 | Pancake V3 → Uni V3 | -1918 | -6918 | -56918 |
| 77486951 / $1000 | Pancake V3 → Uni V3 | -1062826 | -1562826 | -1612826 |
| 77486952 / $10 | Uni V3 → Pancake V3 | -1633 | -6633 | -56633 |
| 77486952 / $1000 | Uni V3 → Pancake V3 | -1040164 | -1540164 | -1590164 |

Best non-V3 gross respectively -7700 (Pancake V3→legacy Aero), -1672278
(Pancake V3→new Aero), -7934 (Uni V3→legacy Aero), -1734829 (Pancake
V3→new Aero). A $1 raw conversion requires division by 1e6. The observed
Aave fee reference was 5 bps at each block; loan availability unknown.
The actual execution fee, received balances, fee-on-transfer behavior,
source/bytecode equivalence and competition/inclusion behavior remain
unverified. Neither stream nor historical quotes establish freshness or
positive execution readiness. This is time-varied evidence at two
consecutive event-bearing blocks, not broad market coverage or a statistical
profitability study. No post-hoc replacement.

## Offline replay

From repository root, existing dependencies installed:

```sh
node --test monitor/test/cross-family-scope.test.mjs \
  monitor/test/cross-family-quote.test.mjs \
  monitor/test/cross-family-temporal-scope.test.mjs \
  monitor/test/cross-family-temporal-stream.test.mjs \
  monitor/test/cross-family-temporal-quote.test.mjs
```

These tests verify declaration scopes, synthetic transport faults and
actual SHA-pinned raw/gzip receipts independently from saved projections.
No provider call is made. Replay rejects wrong quote/path/head scope,
duplicate/mutated receipts, timing violations, stale fingerprints, wrong
selected anchors and changed raw hashes. The actual evidence source archives
are retained as bounded gzip; quote journal gzip is separately matched
against the embedded journal.

No runtime candidate or live promotion is allowed by these modules.

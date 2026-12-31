# New Aero Basic identity qualification (historical research only)

At the event-selected canonical Base block 77486951, Stage A observed 45
factory slots (10 Basic, 35 CL). This follow-up freezes every nonzero Basic
slot independently of price. It is not a route, quote, or execution adapter.
The stable-triangle subset has one nonzero Basic pool, hence this evidence
cannot close a Basic-only triangle. CL is explicitly outside this stage.

| Fixed slot | Address |
|---|---|
| USDC/EURC volatile | 0x563d3e4fb22dd1f5aeaa2283c184743a2593bc12 |
| USDC/WETH stable | 0x4b0fa5253e7c75c3ef798ef250780c996360287a |
| USDC/WETH volatile | 0x800eb395b577b234c5065c8e0ccb0f3a1401b2c2 |
| USDC/cbBTC volatile | 0x4ae90afd2d94b029e82daf36194dacf980e12269 |

Six zero-address Basic slots are retained in the manifest. A zero address
means the particular factory returned zero at that historical block, not
absence from other factories or current markets.

Stage A raw archive is independently replayed by its source-pinned reader;
its gzip SHA is 8a919f487dc6021e474d449011286cf03232308dd6cd288de5104af37ea11a62.
The Stage B manifest binds exact sources, immutable prior evidence hashes,
fixed ordered 89-request schedule (hard maximum across all possible
10 Basic slots is 163), canonical header/hash, 525ms requested / 520ms
minimum measured post-response pacing, and exact addresses/ABI.
Every failure stops all new reads; no successful canonical recheck means
no canonical-qualified identity claim.

## Read-only observation and limits

Factory/registry/metaquoter runtime fingerprints are compared to prior
actual/archive code fingerprints, not independently compiled source.
Factory declared implementation binding, registry binding, pause state,
default/maximum fee, module addresses and gas limits are read. The exact
published stable and volatile implementation and fee-module references
are fingerprinted. Unknown *configured* module addresses are never
queried; if they differ from published references, that is a blocker and
the published module observation must not be interpreted as the active
fee path.

Pool-specific factory lookup and membership, registry membership,
canonical 45-byte proxy runtime to the published implementation, pool
factory, token identities, common Basic interface metadata/reserve/scale,
stored timestamp and token balance views are checked. A balance view is
not proof of transfer behavior. A reserve/balance mismatch is retained
as a blocker, not substituted or repaired.

The stable control uses the common archived IPool getter ABI as an
observation, **not** source-specific stable implementation verification.
The stable implementation and fee-module runtime have no independently
verified source/runtime reference in the inherited archive; their code
is observation only. Stable type bytes are retained, not assumed to
establish invariant or exact-input behavior. No stable arithmetic or quote
is admitted. Any malformed or noncanonical response stops the cohort.

The volatile implementation/module expected hashes come from the
prior source and historical records, including actual comparison
(docs/AERO_UPGRADE_RESEARCH.md). The raw override getter is called only
at the fixed previously verified published volatile module address.
Its raw 0 means no override, not fee zero, and only applies to active
configuration if the observed factory references that exact module.
An observed raw override is not observed effective fee; no fee-context
or consumed-input proof is produced. The published discount registry
runtime is observed but source equivalence and actual path involvement
are not established by that call. Nonzero MEV module configuration is
explicitly unreviewed. No direct view, arithmetic, actual quote, trade,
loan, return or profit is produced. No new execution permission.

## Reproduction

Offline manifest and focused test commands:

```sh
node monitor/aero-basic-identity-stage-b-runner.mjs --manifest
node --test monitor/test/aero-basic-identity-stage-b.test.mjs
```

The private dedicated Alchemy transport is disabled unless explicitly
authorized through the frozen manifest SHA. It only accepts exact methods
and parameters from the fixed request schedule, no redirect/retry/fallback,
no signer or wallet, and writes a journal before observations. A run may
retain incomplete evidence, which is never silently retried.

Tests use archived actual headers/runtime preimages with constructed
other responses, separately verify actual Stage A replay, check source
and scope mutations, stable source blockers, fee-module drift, canonical
withholding and mock transport error behavior. They are software checks,
not new chain observations.

## Actual result — 2026-12-31

One approved run completed 89/89 origin reads, 04:55:04.520–04:56:12.741
UTC, 68.221 seconds, minimum 525ms observed pacing. No retry or fallback.
The exact historical final header matched; all four selected pool identities
and all four reserve-versus-token-balance observations agreed. No quote.

| Fixed Basic slot | Stored reserve and coincident balance views (raw units in token0/token1 order) | Last update (Unix seconds) | Status |
|---|---|---:|---|
| EURC/USDC volatile | 1006 / 996 | 1795208731 | Identity only, extremely small historical reserves |
| WETH/USDC stable | 0 / 0 | 0 | Identity only, empty/uninitialized reserve state, stable semantics unverified |
| WETH/USDC volatile | 1593156355605670463243 / 2617146663074 | 1798687306 | Identity only |
| USDC/cbBTC volatile | 638322731327 / 1254489234 | 1798687721 | Identity only |

Both factories are unpaused in the sampled block, have MAX_FEE=2000 bps,
fee-module gas limit 60000, the published discount registry, zero MEV
module and MEV-module gas limit 15000. Stored default fee references are
5 bps stable / 30 bps volatile. All three volatile raw custom module
overrides are zero (no override, **not** zero fee) and that module was
the observed active configuration. No effective fee or consumed-input
observation. Stable implementation fingerprint 21479 bytes
0x9d1476a920eac769acf23251d79fd656f5566538080c06fc05573e5946b64a91;
stable fee module fingerprint 1503 bytes
0xe0c19912c35391d5bd218fc0903c3116d9915dc36b4f0b93eb75cf19932c12ac.
These two stable fingerprints have no source-runtime equivalence proof.
Stable observed type bytes spell V2_STABLE, not evidence of invariant math.

The newly registered EURC/USDC volatile pool held only 0.001006 EURC and
0.000996 USDC in its historical stored reserve and balance views, with
a last reserve update roughly 40 days earlier. No Basic-only triangle
exists in the fixed three-pair inventory. Registration is not usable
liquidity; no arithmetic bound or quote should be inferred from this
result alone.

Artifact fingerprints:

- Result gzip 56,354 bytes SHA
  c11ce25f0d60acb4c668affe3b451f1cdb9618e0dabee78d1beac546bca59cf4;
  raw 259,004 bytes SHA
  e84fa4e8fdfd3a7042462971da096eefca68e8bd09a91bc33d93a598a7247f6f.
- Journal gzip 53,717 bytes SHA
  0f34e69164c4eea9120e97a1991f6fab7c43974b1fab012ed5c0ec88f3d39996;
  raw 236,066 bytes SHA
  5216c4fe181f870975be902af9ea4cf035fa1f25d00510bea222b408473f8d34.
- Approved manifest 43,273 bytes SHA
  2dd1c9045f9e6629c61f4ac5433ef26c7566572b38e77594db8ee9ec5bcc6e38.

Nine focused tests (eight constructed/guard tests and one actual
compressed-only receipt replay) pass; no second network observation.
No quote, executable path, transaction, or profitability claim.

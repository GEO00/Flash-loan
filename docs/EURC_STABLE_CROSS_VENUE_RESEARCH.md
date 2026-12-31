# EURC/native USDC distinct-asset market research

Actual dedicated read-only Base cohort, 2026-12-31 UTC. Source baseline
103cae6dfde1c2ab4496eee42d8ca15974f23a00. No trading or execution.

## Scope and source

Circle EURC (0x60a3e35cc302bfa44cb288bc5a4f316fdb1adb42)
and native USDC (0x833589fcd6edb6e08f4c7c32d4f71b54bda02913), both 6
decimals, token0 EURC, token1 native USDC. Token identities follow the
existing issuer-linked registry in `monitor/market-matrix.mjs` ([Circle
asset source](https://developers.circle.com/wallets/tokens)); no fresh
issuer website lookup, no token-source equivalence or peg assurance.
This is materially different EUR/USD token exposure, not another WETH
or cbBTC scope. Both direct-view first and second legs are explicitly
chained in raw integer units, no cross-token unit equivalence assumption.

The immutable actual EURC matrix at 77189766 had 19 historical discovery
slots (15 registered, 4 unavailable), 30 shortlisted rows (18 quoted,
12 unavailable, zero positive among observed). This was not exhaustive.
The new scope fixes six historical registered pools by venue and settings
before pricing, not by spread:

| Venue / setting | Pool address |
|---|---|
| Uni V3 100 pip | 0x6a1c74e023fe2619516f89408e9d8c541e4e3eef |
| Uni V3 500 pip | 0x7279c08a36333e12c3fc81747963264c100d66fb |
| Pancake V3 100 pip | 0x1ca42c7219f0cb1b67927e26502320cb98f725bd |
| Pancake V3 500 pip | 0xbcc009c3ae38374944b73bb00334f50aa7bfd29a |
| Legacy Aero stable | 0xef0d374fe41fc6da7f8ed7c56c10a8f2a4f75313 |
| Initial Slipstream V1 tickSpacing 1 | 0xc5e51044eb7318950b1afb044fccfb25782c48c1 |

Official deployment/interface source references are already held in
`monitor/venues/core.mjs`, `monitor/venues/pancake.mjs`,
`monitor/venues/slipstream.mjs`: Uniswap and Pancake V3 factory
getPool(...,uint24 fee) and corresponding exact-input view; initial
Slipstream factory getPool(...,int24 tickSpacing), signed spacing
exact-input quoter; legacy Aero factory getPool(...,bool stable) and
router getAmountsOut with explicit stable=true and legacy factory.
Slipstream spacing 1 is **not** a fee-pip tier. For stable Aero and
Slipstream, effective fees are unknown; only the returned direct view
is recorded, no new local arithmetic or fee-default transplantation.
None of the source references constitutes independently matched deployed
bytecode. Historical same-head six factory/quoter runtime fingerprints
for Uni/Pancake/legacy Aero were re-read and matched; all six EURC pools
and the two Slipstream dependencies were observed as nonempty runtime,
without prior fingerprint equivalence.

Frozen target 77474371 hash
0x5ba3eda65d650e85b9ed583aa0afa25197d7b9ce46252034ce55227ee3d05723
was selected because the exact previous provider-observed full header
exists, with no prior EURC quote values at that head. Not a fresh market
observation, no current candidate status.

## Predeclared bounds and actual outcome

30 ordered distinct two-leg paths × two principal sizes ($10/$1000)
=60 rows. Maximum 122 reads; chain, pre/post exact headers, token
precision, fee reference and registration, pool/factory/quoter runtime,
pool token order/factory identity, fee-tier/stable/tick-spacing getter,
up to 72 direct views. Shared contract runtime reads reused only within
same block and same context. Exact 520ms requested delay, minimum observed
520ms, no retry/fallback/replacement. A contract-reverted input leaves
dependent rows unavailable. Provider rate/transport failures stop further
reads, not merely mark a venue unavailable.

Actual 102 reads = 50 fixed checks + 52 attempted direct quote views. The planned 72 views were 12 first legs and 60 closures; the 20 dependent second legs of the four reverted first-leg views (two pools × two principal sizes × five other pools) were never emitted. Of the 52 attempted views, 20 actually reverted (four first legs and sixteen second legs); 32 views returned positive token amounts, including eight first and twenty-four second legs. No read budget was silently reused. 69.898 s wall time, both
canonical headers reconstructed/matched. All six pool identities verified
against the fixed historical registration and current pinned getters.
Both sizes had exact contract reversion for Uni 100 and Pancake 500
(first and second legs, 20 total quote-view reverts). 20 rows lacked
first leg and 16 lacked second leg. The 36 unavailable rows are not
negative observations. Reverts establish unavailable view returns, not a
diagnosis of absent liquidity, unsupported tokens or an exploitable fault.

| Principal | Quoted / planned | Best observed route | Gross raw USDC | Aave fee reference only | Aave reference + assumed reserve |
|---|---:|---|---:|---:|---:|
| $10 | 12/30 | Slipstream 1 → Pancake V3 100 | -3100 | -8100 | -58100 |
| $1000 | 12/30 | Uni V3 500 → Slipstream 1 | -496257 | -996257 | -1046257 |

Zero positive gross or after-cost estimate among the 24 actually quoted
closures. Aave fee reference observed at 5 bps, actual lender balances and
availability not evaluated in this acquisition. Gas reserve $0.05 is an
illustration, not measured execution gas. No source equivalence, combined
arithmetic, actual swap receipt, fee-on-transfer, profit, execution or
current eligibility claim. Do not interpret missing quotes as zero or as
proof of lack of profitable opportunities.

The old matrix has 18/30 observed rows at different (and in part
overlapping) sizes/block/shortlist; do not combine denominators without
scope labeling. This direct-view cohort provides a wider explicit route
denominator at this exact block but partial price coverage.

## Offline reproduction

```sh
node --test monitor/test/eurc-stable-cross-venue.test.mjs
```

Five tests pass, including actual SHA-pinned gzip result and independent
gzip journal replay, 122-read complete synthetic fixture, shared-runtime
mismatch no reread, clipped quoter rejection, immediate provider 429
fail-stop, and tampered receipt rejection. Module/declaration frozen before
wire. No provider access is needed for replay.

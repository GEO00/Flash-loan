# Modern Aero bounded registry discovery (Stage A)

Private review, source baseline eb0575db7f8c83b00f25e3fa946ce233652a2097,
tree 981e19d0a313cb06832c4a681229ebf5a5cab058. Discovery only. No quotes,
transactions, fee/hook execution, liquidity, current market, candidate or
runtime approval.

## Identity and source reconciliation

The project's frozen official deployment table in
`docs/AERO_UPGRADE_RESEARCH.md` (SHA-256
4233b6fc8e626873f657992063649fc98991382557143012cd9a43cc4c163c91)
identifies **new** Base CLFactory
0x9CB220581b91b0C83223012FE69688b92aD07a76 and **Metaquoter**
0x1dDfeC5058180C207F55BB77D95AcDd0d8227868.
No earlier legacy Slipstream factory, alternative V3Metaquoter or
similarly named address is substituted. Stable/volatile factories
0x78589E876edcEbdce72ee3436ab3c9AD3a7cEF2D and
0x8E6a9FCd1d638CC760Ffba397605Fe3355dE76D2, with FactoryRegistry
0x7b2A2c12dC5Ea2a31455952a05031C3E4BB28F3E, are also fixed.

Exact archived Sourcify selected ABI reference
(`base-2026-12-30-aero-sourcify-abi-reference.json`, SHA-256
ea2852c2efb83d9e1f8dc75999de0bf63aef69d381363c06fd5a31aeb64481b3)
documents the modern Basic factory `getPool(address,address)`, not
legacy boolean lookup; Metaquoter selected positional ABI is independently
recorded but not invoked here. Older actual runtime reference (result SHA
2e992e769c083e73fa2da69c8517b9b6d0183956dcad8a845f82b2522448c3cb)
matches stable/volatile/metaquoter stored runtime fingerprints.
Prior temporal actual same-head archive also observed registry, volatile
factory and Metaquoter code hashes. Registry runtime identity does not
establish pool membership or factory binding.

Archived official [ICLFactory interface](https://github.com/dromos-labs/metadex-slipstream-public/blob/main/contracts/core/interfaces/ICLFactory.sol)
documents `tickSpacings() returns(int24[])` (unordered enabled spacings)
and signed `getPool(address,address,int24)`; the lead independently
rechecked this public source page before freezing. The current official
security/deployment page was inaccessible in the current lookup; material
deployment evidence here is previously archived and pinned. No new
independent full CL ABI/runtime/source equivalence was established,
and no restricted implementation source is copied. New CL code is
observed nonempty at the exact hash only; no prior CL expected bytecode
fingerprint exists in this scope. Discovery uses factual signatures,
not the older V1 ABI or standard V3 pricing assumptions.

## Fixed historical scope

Exact Base anchor 77486951,
0x77586c69cf37d4e95f057d96f39354bafd11830acc39d180f2d3a4a1441130fb:
first chronological nonempty block already selected from the immutable
five-pool stream, independently pinned. Not selected by new Aero prices.

Pairs: USDC/EURC, USDC/USDbC, EURC/USDbC, USDC/WETH and USDC/cbBTC.
All token addresses and precisions fixed in declaration, rechecked.
Basic stable + volatile slots for each pair; complete returned CL enabled
spacing list bounded to ≤16. Strict signed int24 decode/canonical ABI,
original unordered list retained then sorted deterministically. Duplicates,
nonpositive, excessive/malformed arrays fail closed, no truncation.

Exact read schedule if n valid enabled spacings:
- one chain ID and pre/post full reconstructed header (3)
- five contract code reads (5)
- five token precision getters (5)
- one enabled spacing list (1)
- ten Basic getPool lookups and 5×n signed CL lookups

Total 24+5n, ≤104. Wait525ms/minimum observed520ms and fixed exact
block hash calls. One dedicated Alchemy read-only connection, no retries
or fallback. Zero-address factory return denotes that lookup slot only,
not absence of other pools. A nonzero address denotes factory lookup
response, not verified pool runtime, registry binding, fee/hook, quote
or liquidity. Duplicate nonzero identities across slots are withheld and
stop the acquisition. Partial or unrechecked header observations are not
admissible for later qualification.

A future independent qualification stage must check pool proxy/runtime,
implementation, factory and registry membership, token/precision/reserve
or slot metadata, exact fee/caller/MEV/discount and hook context, clipping
and consumed-input semantics. Standard V3 ceiling math is not applicable
without proof of new CL fee/hook/price monotonicity. No automatic quote
or execution follows from Stage A.

## Offline replay

```sh
node --test monitor/test/aero-new-registry-discovery.test.mjs
```

Tests cover exact fixed scope and cap, complete signed spacing list decoding,
selector distinction, deterministic discovery plan, excessive/duplicate/
invalid spacing rejection, synthetic provider fail-stop, runtime mismatch,
and tampered receipt replay. Actual acquisition (if any) is separate and
requires explicit authorization of frozen declaration.

## Actual bounded result (2026-12-31 UTC)

Completed 59 exact origin requests = 24+5×7, 45/45 lookup slots
(10 Basic, 35 CL), no errors/partial coverage/retries. The actual full
enabled list returned [1,10,50,100,150,200,250]; original and sorted lists
equal. Four prior runtime fingerprints matched. Newly observed CLFactory
runtime Keccak-256
0x6c09090837ace0aefe6bfa24a3bc772d13a9775b7e3109c9fece534a0ce053a6;
no prior match/independent code audit. Exact historical pre/post full
header hash reconstructed. Wall time 41.758 s, minimum observed
post-completion pace 526 ms. No further provider access performed.

| Pair | Stable | Volatile | CL slots with nonzero lookup | Nonzero / planned |
|---|---|---|---|---:|
| USDC/EURC | 0 | 0x563d3e4fb22dd1f5aeaa2283c184743a2593bc12 | 1: 0x6eaec4f69c92bd16a4b018ceb6fe7a446a113598; 10: 0x664395946fadc4e243fd3a83972bf2b015c72140; 50: 0xdc65a7a69e1d647b12e87de6c1c7a84db80c0703 | 4/9 |
| USDC/USDbC | 0 | 0 | 1: 0xf2ada40abcaa2f5054cef81f9e5be4e13f48344d | 1/9 |
| EURC/USDbC | 0 | 0 | none | 0/9 |
| USDC/WETH | 0x4b0fa5253e7c75c3ef798ef250780c996360287a | 0x800eb395b577b234c5065c8e0ccb0f3a1401b2c2 | 1: 0x20023ded8b82e1e7157734c730121a831ef08447; 50: 0x4a7af46bc8abc00048c6c7920a1488daf568366c; 100: 0x2a430bebd2082d8e05d56d64dede8944279bbc24 | 5/9 |
| USDC/cbBTC | 0 | 0x4ae90afd2d94b029e82daf36194dacf980e12269 | 50: 0x42609aa1e58c5dd7e5a012dc74118fff975f0eac; 100: 0x784e539f15ca2d19449a6311c5dab6cf37d8f1ba; 250: 0x70b7d1015c1c88abaa621d884fd5abdcb62f7c1a | 4/9 |

14 distinct nonzero factory lookup responses, 31 zero returns; all
45 slots accounted for, no duplicates. Of 14 nonzero addresses, 4 Basic
(1 stable, 3 volatile) and 10 CL. WETH/USDC volatile was previously
observed; the other 13 are new address-discovery observations relative
to earlier new-Aero scope. No other enabled spacing/pair evidence beyond
the exact frozen 5 pairs. Zero EURC/USDbC lookup returns means **no
registered pool returned for this exact factory scope at that head**,
not absence of all-market EURC/USDbC liquidity.

Stage B may independently qualify the four Basic returned addresses
subject to reviewed runtime, proxy, registry/bindings, token/reserve and
fee semantics, without assuming pricing. CL hook/fee/source qualification
remains a separate prerequisite. No pricing or executable candidate
exists in Stage A.

Six offline tests now pass, including actual compressed result +
independent compressed journal replay, as well as synthetic dynamic
over-cap/alias fail-stop and ordered complete zero-address cases
reusing only the actual runtime prefix in a clearly labeled fixture.
Module/declaration unchanged after network.

# Curve Base StableSwap-NG: bounded registry-only discovery

## Selection and semantics

A structurally distinct candidate for two previously explored pair identities (native USDC/USDbC and native USDC/EURC). StableSwap uses an amplified multi-asset invariant and a dynamic balance-sensitive fee. USD-denominated stablecoin pair discovery is the main interest; EURC is a registry probe only, not a claim that a USD/EUR pool is appropriate for this invariant. The historically documented Curve 4pool on Base contains native USDC, USDbC, axlUSDC and crvUSD (Curve DAO proposal 428 and Week 46 2025 metrics). It is an older pool, **not known to belong to StableSwap-NG**. No assumption or replacement is made if the NG registry returns nothing. No current liquidity is verified.

- Base deployment table: <https://docs.curve.finance/developer/deployments/index.html>; pinned official [deployment JSON](https://github.com/curvefi/docs/blob/80d8b21b9c097c86d214cbbe4b0f24d40dbfd410/static/deployments.json), git blob 747e28d51aee02072dcd62845db23ada468bf3b5.
- Pinned [Factory Vyper source](https://github.com/curvefi/stableswap-ng/blob/3332cd44656ec64b3c048885e1dd71955254b262/contracts/main/CurveStableSwapFactoryNG.vy), git blob 23c55dd549f6815dfd3aa5930397b470259a64a7. find_pool_for_coins(address,address,uint256) maps the symmetric pair key to indexed addresses, while views_implementation() and math_implementation() expose configured pointers. Source signatures reviewed; not a verified deployed ABI/runtime.
- [StableSwap-NG integration guide](https://docs.curve.finance/developer/integration/stableswap-ng/) describes get_coins, get_n_coins, is_meta, get_pool_asset_types, get_implementation_address, get_balances, get_decimals, pool get_dy(int128,int128,uint256) and independent views get_dy(int128,int128,uint256,address). Generic illustrative deployment addresses on that page are Ethereum, not Base.
- [Pool source](https://github.com/curvefi/stableswap-ng/blob/3332cd44656ec64b3c048885e1dd71955254b262/contracts/main/CurveStableSwapNG.vy) computes dynamic fee on average normalized balance state, subtracts it from output, and calculates actual received input by ERC-20 balance change. Nominal-amount quote views establish neither actual consumed input nor atomic exchange. Fee getter and amount-specific fees differ. No local parity or actual effective-fee claim.
- [Official Base 4pool gauge vote](https://www.curve.finance/dao/ethereum/proposals/428-OWNERSHIP), [historical Curve market metrics](https://news.curve.finance/curve-best-yields-key-metrics-week-46-2025/). The gauge address is not a pool identity. Current official REST pool list was not retrievable through web search; no external quote or provider request was attempted.

## Frozen first cohort

At exact prior head 77486951, hash 0x77586c69cf37d4e95f057d96f39354bafd11830acc39d180f2d3a4a1441130fb. Schedule is fixed at 21 origin requests, zero retries: chain ID, pre-header, five fixed official contract code reads, configured factory views/math pointers, three token decimals, eight indexed lookups (0–3, both pairs), post-header. All eight planned rows remain even upon failure; zero, unknown, and not-attempted are distinct. Repeated addresses within and across pair scopes are labeled separately, not merely counted as new pools. Cross-pair repetition can be consistent with a multi-asset pool and is not identity proof. No registry address returned controls a later destination in this cohort.

Runtime hashes are newly observed and unapproved. The collector requires nonempty runtime code at each published role address and exact configured views/math pointers but makes no source-bytecode-equivalence or pool membership claims. Both header hashes are compared to archived identity and reconstructed from the frozen header layout. This is single-provider historical consistency, not independent consensus. If code or pointer fails, stop. No quote, arbitrary address metadata call, wallet, signer, token approvals, execution or profitability.

Response bound 600,000 bytes per request; 12-second timeout; minimum 520ms observed pacing with 525ms requested. Strict endpoint host/path, secret echo refusal, no redirect, exact method/argument schedule. Archive replay rebuilds the result from raw journal entries and verifies projection equality. No production or actual acquisition proof: unit tests simulate responses with an actual retained historical header but synthetic runtime and lookup fixtures. Any real acquisition must receive independent root approval of the exact declaration SHA.

If nonzero slots appear, a separate new immutable identity-review stage would predeclare addresses, retain all selected identities, bind exact source/runtime and factory membership, asset types, token indices, balances, decimals, amplification, rate-oracle state, and dynamic fee semantics. Do not quote before it passes. No further calls in this stage.

## Separately authorized actual observation (2026-12-31)

The single frozen cohort completed 21/21 origin reads in 17.304 seconds,
minimum observed spacing 525 ms; canonical header and factory pointer
checks matched. All 8 indexed slots returned distinct nonzero addresses
(4 for USDC/USDbC, 4 for USDC/EURC). No zero, unknown, not-attempted, or
duplicate rows in that fixed 0–3 index scope. This does not establish
exhaustive registry enumeration or pool membership, configuration,
liquidity or pricing. All five published-role fingerprints are newly
observed, not approved source equivalence. No quote attempted.

Result gzip SHA256 585463739966a0e4aa3ca872f728174761bbad4cd6d4943a04bbf26ebd72eec8;
decoded fb32752b92267ab08b14e7fab7cfa20831c6f4bd0ab0ad22c389c4468b82987d.
Separate journal gzip f3a0d37aaebc163f0ceeb9e0eb0596b0420be20d67bc7668883295217c50c4ba;
decoded 30d74de03dfc1a172be0f76d2bf8886ba3302204a20adbd67225bc41f1bc304e.
The actual compressed-evidence regression tests both digests and replays
the fixed declaration and journal. No external write, quote, funding or
transaction.

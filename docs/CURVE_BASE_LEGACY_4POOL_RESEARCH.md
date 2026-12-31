# Legacy Base Curve 4pool identity and historical reserve plan

This is a separate protocol scope from StableSwap-NG. The official Curve public REST legacy factory endpoint https://api.curve.finance/api/getPools/base/factory returned HTTP200 (33,819B SHA c88f9c382396fedfe852fef6404158efa9564a78d94ad6e6345c14e5ca090c13). The matching record factory-v2-1 is Curve.fi Factory Plain Pool: 4pool, symbol 4poolUSD-f, LP token equals pool, implementation label plain4basic, non-meta, creation block 3,480,837. The API gauge exactly matches the official [Curve proposal 428](https://www.curve.finance/dao/ethereum/proposals/428-OWNERSHIP); the gauge is not the pool. API current snapshot price, TVL, balances and yield fields are excluded from the historical declaration and not reused as evidence. No current market claim.

| Role | Exact Base address |
|---|---|
| Pool / LP | 0xf6C5F01C7F3148891ad0e19DF78743D31E390D1f |
| Legacy factory | 0x3093f9B57A428F3EB6285a589cb35bEA6e78c336 |
| plain4basic implementation | 0x1621E58d36EB5Ef26F9768Ebe9DB77181b1f5a02 |
| Gauge (not queried) | 0x79edc58C471Acf2244B8f93d6f425fD06A439407 |

All four ordered token identities, retained as distinct assets:

| Index | Token | Address | Decimals |
|---:|---|---|---:|
| 0 | Native USDC | 0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913 | 6 |
| 1 | USDbC | 0xd9aAEc86B65D86f6A7B5B1b0c42FFA531710b6CA | 6 |
| 2 | axlUSDC | 0xEB466342C4d449BC9f53A865D5Cb90586f405215 | 6 |
| 3 | crvUSD | 0x417Ac0e078398C154EdFadD9Ef675d30Be60Af93 | 18 |

axlUSDC and crvUSD are not interchangeable with USDC and have no independently reviewed token behavior or valuation in this scope. No USD conversion or peg assumption, no source claim for ERC20 token contracts. The API rate-oracle flag is a public descriptive field only, not a historical verified oracle. No oracle calls under the proposal.

## Source provenance

Official Curve SDK aliases in pinned [curve-js commit 61605c3](https://github.com/curvefi/curve-js/blob/61605c379c7ed485ada327063fe9bb579f363970/src/constants/network_constants.ts) identify the legacy Base factory separately from StableSwap-NG. Public Sourcify records for implementation and legacy factory returned HTTP200 with ABI, source and stored/recompiled runtime, both Vyper0.3.9+66b96705 and match classification, not exact_match. Recompiled bytes exactly equal the verifier stored bytes with zero transformations, but these are not historical Base observations until separately acquired. Pool proxy itself returned 404/null from Sourcify, so no verified pool-specific compiler record obtained. The legacy factory's verified source creates a forwarder to its selected implementation and stores mapping/index. The pinned [ERC-1167](https://eips.ethereum.org/EIPS/eip-1167) standard and [Vyper minimal proxy documentation](https://docs.vyperlang.org/en/v0.3.10/built-in-functions.html) justify a strict candidate canonical 45-byte proxy check; observed code must exactly match the expected implementation target before any pool getter.

| Public verifier role | Match ID | Expected runtime bytes | Expected Keccak-256 |
|---|---:|---:|---|
| Legacy factory | 43841870 | 13,073 | 0xfc5a591ae0b574951be577b4c163b0152bd087fd56b3eb3e193c5ea08af07b04 |
| Plain4basic | 31253529 | 16,010 | 0x23849e89e82fc93108fa40e44ce983c3e17e1c9b5176a8a2e5df094414814790 |

The implementation's source/ABI supports a fixed four-coin get_balances vector and individual stored balances. Factory get_balances delegates to individual wrapped balances. Admin residue getter is actual token balanceOf(pool) minus stored balance; source admin fee constant 5,000,000,000 / 10,000,000,000. Reconciliation is NOT evidence that excess is all earned fee or presently withdrawable, because donations or other balance changes can also exist. For plain pool get_coin_indices returns false for the underlying Boolean (legacy-specific, not NG). No restricted implementation copied; source reference records raw public response/source hashes, factual ABI and source line references only. No independent compilation or historical source-equivalence claim.

## Frozen historical identity/reserve-only schedule

Fixed exact previously observed Base historical head 77486951, hash 0x77586c69cf37d4e95f057d96f39354bafd11830acc39d180f2d3a4a1441130fb. 39 sequential origin reads: chain and two full canonical headers (3); factory/implementation/pool exact code checks (3); factory pool index1, implementation, plain/base/count/coins/decimals/asset-type and reciprocal direct first-pair indices (10); four ERC20 precision, four direct pool coins (8); stored reserve vector, four individual reserves and factory reserve vector (6); four actual holdings, four admin residues and observed admin fee constant (9). No oracle/fee quote, no A value or pool exchange or price request. Fixed 525ms wait, minimum observed 520ms; strict Alchemy hostname and exact schedule, no redirects, arbitrary targets, retries or fallback. Missing code/binding/ABI, stored/holding/admin mismatch or missing final canonical header stops and withholds all reconciled state. Scope keeps all four rows even on failure. No wallet, signing, transfer or transactions.

The expected source facts do not confer actual transfer behavior, invariant math, full depth, quote, actual consumed input, source equivalence or candidate eligibility. The outcome is only historical raw identity and reconciled stored/holding/admin-residue values, or an explicit blocker. No market-wide inference.

## Offline evidence and tests

    node monitor/curve-base-legacy-4pool-runner.mjs --declaration
    node --test monitor/test/curve-base-legacy-4pool.test.mjs

Source reference JSON SHA 364e8173ef13656f0ec2f7659c183300f56c519781cd14115c8cc824d98a1dec; declaration SHA 8c2a6505745b7a1f2dababf153fa4680fd416ad2ac20d32e2693c5ee3e5d3c09. Six tests passed with optional actual local public metadata/source references and synthetic fixed transport. The private origin runner requires explicit separate approval of the exact declaration SHA. This document does not authorize an actual run.

## Actual approved historical identity/reserve observation — 2026-12-31

One approved origin run completed 39/39 requests, 05:56:29.824–05:57:04.749 UTC (34.925 seconds), min525ms measured pacing. Final full canonical header matched. No failure, retry, alternate provider or quote. Legacy factory and implementation actual raw historical runtime bytes independently match the public verifier exact stored/recompiled bytes, zero declared transformations. Pool actual 45-byte minimal proxy matched the expected implementation target, code hash 0xca87b5689cf421c7b6a160ea2b22bd23ef9267477918f39a2bbdf3cb838a987d. Factory index1, implementation, nonmeta/base zero, four distinct token order/precision, legacy asset type0, direct reciprocal indexes (underlying Boolean false) all matched. The API current snapshot values were not used.

All four vector, individual and factory stored balance getters agree and actual token holdings reconcile exactly to the observed admin residue (raw holding minus stored). Stored balances have markedly larger token units than the separately observed NG dust pools. This is historical reserve/holding evidence, not whole depth, USD valuation, peg assumption or execution.

| Coin | Stored raw units | Holding raw units | Admin residue raw units | Stored token units |
|---|---:|---:|---:|---:|
| USDC | 26538926972 | 26539201918 | 274946 | 26538.926972 |
| USDbC | 25983929003 | 25984028752 | 99749 | 25983.929003 |
| axlUSDC | 26351222125 | 26351288567 | 66442 | 26351.222125 |
| crvUSD | 42320410023193646525074 | 42320672435506817538033 | 262412313171012959 | 42320.410023193646525074 |

Admin fee constant observed 5000000000 / source denominator10000000000. Residue is not verified earned fee or withdrawable amount; no transfer occurred. axlUSDC and crvUSD remain distinct unreviewed assets. No quote, oracle, current price, health, market-wide claim, actual swap or consumed-input proof.

Artifact hashes:
- Result gzip22,138B SHA 360b112dece16fecbda5113e8a666c93dfa51bbc44a465ffe82c636cbf09bd1d; raw99,953B SHA f20b11abb757df8dca9310c19cb946c9d9f414000f92ab3760b3f319517cffea.
- Journal gzip20,508B SHA 393b24581d920c2f6bacff583e854bd8f411d5b794d162bb6aad82d7cb4f87da; raw88,000B SHA ae4a3450f1fcaafe46527a93b2b8fd0e5e576671ca8edd989077bcb2ccba65f3.
- Original approved declaration unchanged: 8c2a6505745b7a1f2dababf153fa4680fd416ad2ac20d32e2693c5ee3e5d3c09.

Eight focused tests pass with actual optional public reference files, including exact compressed-only result/journal replay and byte comparison between independently observed historical factory/implementation and public verifier stored code. No second acquisition or quote. No production/route admission.

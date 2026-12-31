# All-14 direct historical view followup

Actual one-shot authorized read-only cohort; all 14 prior inconclusive paths quoted by separate, chained exact-input views, no actual swaps. 154 conditional declines retained unquoted. Exact full scope 201/201 origin requests, 143.037 seconds, minimum recorded pacing 525 ms. Four fixed historical heads canonically rechecked before/after. 140 direct getter responses match byte-for-byte the previously archived aggregate children (35/head), including pool identity/precision, slot0, active liquidity and 5-bps Aave premium getter. All runtime source pins matched. 20 unique quote view calls, 8 cache hits. No provider failure, unavailable or withheld path. All 14 conditional returned amounts gross-negative and within the previous conditional bound; no positive after historical reference fee/illustrative $0.05 reserve. Full input consumption and actual execution cost/loan availability remain unknown.

All paths start USDC -> cbBTC through UniV3 100-pip pool 0xe9e25e35aa99a2a60155010802b81a25c45ba185. Second pool ordered below: P500=0x26e263efdc91f0d3279e2ec2bd58a7ca5c2fce62; P100=0xb94b22332abf5f89877a14cc88f2abc48c34b3df; U500=0xfbb6eed8e7aa03b138556eedaf5d271a5e1e43ef. Every $1000 first-leg output 184721 cbBTC base units; both $10 first legs 14901 base units. Return amounts are six-decimal native USDC, not independently priced dollars.

| Exact historical block | Principal USDC | P500 return USDC | P100 return USDC | U500 return USDC |
|---|---:|---:|---:|---:|
| 77512032 | 1000 | 94.590270 |94.831688 |94.776179 |
| 77512096 | 1000 |94.670448 |94.817418 |94.824198 |
| 77512322 |10 | unquoted |7.654659 |unquoted |
| 77512322 |1000 |94.715983 |94.882564 |94.844755 |
| 77512366 |10 |unquoted |7.653813 |unquoted |
| 77512366 |1000 |94.715983 |94.872076 |94.844755 |

Best $1000 conditional result gross −905.117436 USDC, after historical reference fee/assumed reserve −905.667436. Best $10 gross −2.345341 USDC, after reference fee/reserve −2.400341. This substantial divergence from marginal spot ceiling is consistent with severely constrained amount-specific liquidity/depth; no conclusion about actual consumed input, balances, transaction behavior, or missed profit. The active-liquidity getter is not reserve depth. No further sampling on this cohort without new evidence/authorization; no simulation or execution.

Source monitor/v3-flow-direct-followup.mjs SHA952d6984f2a0ee7f783c1602d39b28892ff42d33dfb9b7fd8d56676e9b1a6ca0; manifest SHA84dceb558877959c6df0d4aa899428c5b84ba68bd2ba0477634944cd87d39763. Actual result gzip SHA550d4e140dfb58308d81b7fb3fafe4d65164e2f790ee7820d314cf3fb12b4409 raweddb3057f7399efa6eacda425a89b8e9290d29d40b23fadc6df4374f7252ec41; journal gzip SHAf3339358588f1dc8bfbaa945b3a0c12b8896ad387863ea7b1e3c0452d8008ddf rawfa488794cc0224fe87e9ce5337013f1cb3c6ef7093bb9b455df33a515d8200c9. Prefix base-2026-12-31-v3-flow-direct-followup-. Independent gzip and separate journal replay passed; run offline node --test monitor/test/v3-flow-direct-followup-actual.test.mjs. No source equivalence, receipt-root proof, candidate eligibility, current state or transaction.

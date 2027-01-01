# Aero Basic stable curve — source-qualified offline arithmetic, actual archived state only

This adds an isolated integer arithmetic reference, **not** an admitted market quote adapter. Existing 62-path graph and prior quote/benchmark results remain unchanged. Actual stable fee, quote, full received input, settlement and profitability remain unknown.

## Exact curve source and actual evidence

The stable implementation `0xf525988f88b7d8b64631d86070fec5bfdc50c174` was actually observed in the 68-origin Aero identity archive (origin 3) at Base block 77,557,033 hash `0x473dda42980c98a908c96e799ff3a182ba4d08f74bb0fc786b75aa695418b55e`. Public [Sourcify record](https://sourcify.dev/server/v2/contract/8453/0xf525988f88b7d8b64631d86070fec5bfdc50c174?fields=runtimeBytecode.onchainBytecode,runtimeBytecode.recompiledBytecode,runtimeBytecode.transformations,runtimeBytecode.transformationValues,compilation,storageLayout,metadata) match 56639402 reports compiler 0.8.36+commit.8a079791, optimizer 10,000, Prague, match (not exact_match). Source record SHA-256 `c5c890b0d199d68c05be189e1ef0749abdc35a19c08c03a0a02ae20eb2e4f6f9`. Its two declared CBOR auxiliary-data replacements reproduce the exact indexed verifier runtime and actual archived implementation runtime, 21,479 bytes, SHA-256 `b6bba28a50d5c2829689dbaef3108068fb8c9516fd320bc785cb0e02d0f5e37c`, Keccak `0x9d1476a920eac769acf23251d79fd656f5566538080c06fc05573e5946b64a91`.

Exact relevant source contents matched all four compiler metadata hashes: Dromos [StablePool](https://github.com/dromos-labs/metadex-public/blob/2ce1816b20948c26a2eec52419c9eccac3857136/V3/src/pools/StablePool.sol), [IStablePool](https://github.com/dromos-labs/metadex-public/blob/2ce1816b20948c26a2eec52419c9eccac3857136/V3/src/interfaces/pools/IStablePool.sol), [Pool](https://github.com/dromos-labs/metadex-public/blob/2ce1816b20948c26a2eec52419c9eccac3857136/V3/src/pools/Pool.sol), and official OpenZeppelin [Math v5.6.1](https://github.com/OpenZeppelin/openzeppelin-contracts/blob/v5.6.1/contracts/utils/math/Math.sol). The verifier compiler layout confirms token bindings, decimals scale and reserves slots; this reference consumes archived getters only, not raw storage modifications. No complete independent Solidity rebuild, source equivalence beyond those relevant matches, or whole-protocol security claim is made.

The actual 119-origin Basic fee-aware archive at the same anchor includes the stable AERO/WETH clone `0x39033ae7ed1e4f38c579f5e0691c0bfb3f915431` as a control; state getter origins 40–43 plus registry membership 27. Identity and state archives replay with all original canonical checks. Observe:

| Field | Actual historical view |
|---|---:|
| token0 AERO raw reserve | 1157185219440635111406 |
| token1 WETH raw reserve | 102436941222045982 |
| token0 and token1 decimal scales | 1000000000000000000 each |
| Both token balance views | equal their respective reserve views |
| Reserve timestamp (seconds) | 1798701523 |
| Raw stable fee override / measured total fee | **unobserved** |
| Actual stable quote / consumed input | **unobserved** |

These are historical getter observations, not proof of literal spendable depth, token transfer behavior or any trade size. The previous four quoted volatile rows never included this stable pool.

## Bound arithmetic behavior

`monitor/aero-stable-source-arithmetic.mjs` independently expresses the source integer operation order without copying Solidity. Every raw numeric input is explicit unsigned BigInt. The checked raw-unit fee numerator is divided by 10,000 before decimal scaling; there is **no default fee**. The test fee is merely a hypothetical input in a conservative permitted range (0–2,000), not authorized stable factory fee behavior. Normalization uses multiply by 10^18 then integer division by each token's exact scale. The invariant is formed with the same individually floored products, not an algebraically reassociated polynomial. The Newton adjustment preserves the source's exact strict adjacent-value termination comparisons, checked add/subtract, and maximum 255 iterations; no solver fallback. Full-precision mulDiv allows a 512-bit intermediate and rejects a quotient outside uint256; normal Solidity products, additions and subtractions are checked separately. Explicit division-by-zero, invalid precision/fee, liquidity and overflow failures stop. The adapter additionally rejects empty/zero normalized invariant states conservatively.

Exact-input output is only a deterministic formula value given explicit assumed fee and balances; a separate conditional post-fee raw invariant comparison distinguishes an algebraic view from hypothetical swap arithmetic. Strict output reserve and gross-balance checks preserve that conditional boundary. Zero output is labeled would-not-swap. Exact-output support derives **net curve input only**, using the source ceil rounding and liquidity guard; dynamic fee inversion / exact-output fee quoter is intentionally absent. No path ranking, price/profit computation or actual quote is integrated.

`monitor/aero-stable-source-reference.mjs` replays both actual archives and verifies the compact pin, exact implementation code, same anchor, token and pool identity, metadata, balance views and the stable control's explicit lack of fee/quote. Its output contains actual fee=null, quote=null and all eligibility/execution/profit flags false.

Six focused offline checks passed (8.482 seconds, no skips), including two directions using actual historical reserve inputs with explicitly hypothetical fees, an independent bisection oracle (not the source Newton method), mixed decimal/fee floors, inverse net input ceilings, full-precision intermediate and uint256 error cases, exact/adjacent Newton exits and no fallback. Hypothetical arithmetic is not counted as an actual stable observation.

## Next bounded historical quote context, NOT authorized

The prior separate 89-origin Basic state archive at block 77,486,951 reported stable factory default fee 5 and stable custom fee module `0x0195fc76da986d66b2a468133a1be41e90893da6` distinct from the volatile module. **Do not carry these values forward as observations at block 77,557,033.** The current same-anchor registry archive does contain the historical stable factory code and token precision views; those can be independently bound as source/identity witnesses (no duplicate requests needed at the same historical hash). The stable fee module's own public source/runtime binding must first be separately qualified; no provider-returned pointer following.

A practical proposed finite historical source/nominal parity continuation after static module/factory fee semantics review can use the existing exact 77,557,033 anchor and retained current raw state/identity. Freeze chain/header/pre-post (3 origins), the stable factory's ten exact configuration getters (factoryRegistry, implementation, isPaused, defaultFee, MAX_FEE, feeModule, feeModuleGasLimit, discountRegistry, mevTaxModule, mevTaxModuleGasLimit), exact fixed module code and stable pool customFee (2 origins, only after their known source-bound addresses agree). Then predeclare two small direction-specific context inputs, one 1 AERO (10^18 raw) and one 0.001 WETH (10^15 raw), not selected by economic outcome. For each, use the same established six-context observation pattern: factory base fee with explicit zero caller, direct and metaquoter total fee with their own caller identities, pool base-quote and total-quote getters, and exact-input metaquoter getter. Compare each separately using its **observed contextual fee**, never borrow the volatile fee, assume zero MEV or equate direct/meta fees. Reject unexpected module/configuration, unfamiliar fee shape, arithmetic contradiction, missing terminal header or scope mismatch. The illustrative count is 27 origins (3+10+2+12), **not a frozen or authorized manifest**, and excludes any source-closure blockers; future prospective anchors also require fresh identity/state, exact timing and total cap independently reviewed. Token transport and exact consumed input require a separate controlled real-contract evidence gate. No automatic retry, transaction, provider traffic or route admission.

Compact exact static source/actual reserve witness record: `docs/evidence/base-2027-01-01-aero-stable-curve-source-pins.json`, SHA-256 `02c918103c2f121f9ef5b2dd2a95880f9cf3939234a9444210486f67cc463a38`. No protocol source copied into repository.

```sh
node monitor/aero-stable-source-reference.mjs
node --test monitor/test/aero-stable-source-arithmetic-actual.test.mjs
```

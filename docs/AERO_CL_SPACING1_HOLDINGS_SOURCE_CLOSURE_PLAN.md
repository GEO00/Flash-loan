# New Aero CL spacing-1 stable-asset prerequisite study (offline proposal)

Anchor: canonical Base 8453 historical block **77486951**, `0x77586c69cf37d4e95f057d96f39354bafd11830acc39d180f2d3a4a1441130fb`. Parent `0xfab50b9e1a842ed7b29076a6383be006940263448721ccdf64b231b56c3f5dcd`, timestamp 1798687765. No new provider/online call in preparing this plan; no authority to run it. Canonical baseline ae00114ccecf28a24af70105008a0e7ad37ee0b6, unchanged.

## Actual prior observations and prioritization

Stage A registry: 35 fixed CL slots, ten nonzero, 25 zero; Stage B: all ten identity qualified, none admitted for pricing. The raw override is zero and resolves to the matched published default hook in the two positive-in-range spacing-1 nonzero pools. Select all such pools deterministically from this complete observed fixed registry (not best economics). Preserve the third spacing-1 nonzero slot, WETH/USDC, as excluded from holdings sample due to zero in-range liquidity, **not proof of absence of holdings or directional depth**. Retain all 35 original registry slots in referenced prior denominator.

| Actual pool | Spacing | Active liquidity units | sqrtPriceX96 | Nominal token1/token0 human spot |
|---|---:|---:|---:|---:|
| EURC/USDC `0x6eaec4f69c92bd16a4b018ceb6fe7a446a113598` |1|198256029379652|81567067787597857289863640293|1.059913767 USDC/EURC|
| USDC/USDbC `0xf2ada40abcaa2f5054cef81f9e5be4e13f48344d` |1|40413477198134|79225862934551147339648636289|0.999941951 USDbC/USDC|
| WETH/USDC `0x20023ded8b82e1e7157734c730121a831ef08447` |1|0|3033426033946765954121727|1465.911162719 USDC/WETH (unusable as route opportunity)|

Spot calculation is exact rational `(sqrtPriceX96² / 2^192) × 10^(decimals0-decimals1)`; display above rounded to nine decimals. Token units observed, no peg or fiat value assumption. The factory spacing1 default100 pips is not an effective fee. Other actual Stage B rows: EURC spacing10 L=0; EURC50 L=8903383142675, spot1.059895685 USDC/EURC and default3000pips. WETH50 L=5161818212397287239 and spot1639.089558592 USDC/WETH, default3000; WETH100 L=2120646918640032930 spot1638.839124187, unknown override hook (strict exclusion). cbBTC50/100 L=6700174300381/1159799008494, spots50834.583093136/50843.587938810 USDC/cbBTC, defaults3000/10000; cbBTC250 L=0. Same-head Uni/Pancake WETH nominal marginal prices range1638.847875925–1639.588031217 and cbBTC 50804.569324319–50840.142004483, from separately replayable temporal aggregate. No evidence spacing50/100 new CL pools deliver lower effective fees; no economic extrapolation to positive-L neighbors from a zero-L slot.

### Same-head controls and zero-fee context

USDC/USDbC controls are exact same-head actual and rechecked in legacy Curve 4pool direct comparison: Pancake100 `0x29ed55b18af0add137952cb3e29fb77b32fce426`, Uni100 `0x06959273e9a65433de71f5a452d529544e07ddd0`. No original pre-swap slot0 for these pools at this exact head has been located. Their exact V3 direct-view post-sqrt results in both directions do conditionally bracket the initial spot from ordinary standard-V3 monotonic direction: square the maximum observed forward post-sqrt and the minimum reverse post-sqrt and divide by 2^192. This is not a direct pre-state reading. The tighter 10-unit post-sqrt values:

| Control | Raw lower post sqrt (USDC→USDbC) | Raw upper post sqrt (USDbC→USDC) | Conditional initial token1/token0 bracket |
|---|---:|---:|---|
| Pancake100 | 79227670212595448518560261865 | 79227707615847367044422360071 | 0.999987572597325–0.999988516782502 |
| Uni100 | 79224899144407287410611710858 | 79224940831880093261641477952 | 0.999917622659792–0.999918674956485 |

Aero spacing1 raw marginal price is 0.999941951289344. Conditional zero-fee marginal difference vs Pancake is at most ~0.466bps and vs Uni at most ~0.244bps, before input size impact. Even one verified standard V3 100pip tier is 1bp, larger than these conditional differences. This is **not a proven Aero profit bound**: it assumes ordinary monotonic pricing and no beneficial nonstandard hook/transfer behavior, which cannot yet be established for new Aero. The prior Curve comparison had all eight gross-negative, and Curve exact view prices are average amount-dependent outcomes, not interchangeable marginal prices.

EURC prior six-control archive is at **77474371**, not the anchor; there were 24/60 conditional quoted and 36 unavailable, all observed gross negative. No same-hash control EURC quote/spot or registration receipt located among existing archived result and declaration files. Therefore no cross-venue contemporaneous EURC discrepancy, not zero. The two positive-L new Aero EURC spots at the anchor differ only ~0.1706bps absent fees; unknown dynamic fees and all-direction depth prevent any economic result. Do not compare old EURC price to this anchor.

## One proposed fixed historical holdings/dependency fingerprint experiment (14 reads max)

No unknown hook, no quote, no fee function, no arbitrary selector, no wallet, no `eth_send*`, no state override, no paid access, retry, fallback or replacement. Predeclare exact source/result/runner hashes, all target addresses, exact ordinal requests and 525ms waits/520ms measured post-completion minimum. Reconstruct full canonical pre/post headers from historical number and verify expected hash, parent, timestamp. Verify and replay Stage A/B archives prior to wire; reuse the exact same historical pool registration, pool type/clone, token/precision, six-field slot0, active L and resolved hook state rather than repeating 188 reads. Stop first provider/transport/identity/malformed ABI/runtime failure; preserve raw result or error and complete stable denominator. Withhold cohort without final canonical header.

1. `eth_chainId` must return 0x2105; 2. `eth_getBlockByNumber(0x49e5b67,false)` using number derived mechanically from 77486951, verify full exact header (do not use hardcoded tag unless recomputed).
3–9. `eth_getCode(address, exact historical hash)`, six known runtime hashes and one named linked library fingerprint only:
   - EURC/USDC clone `0x6eaec4f69c92bd16a4b018ceb6fe7a446a113598`: `0x55e3735acd886d76160bfd959db31dd476e73e46e8a0d70ac36e4c53ef5a2a45`.
   - USDC/USDbC clone `0xf2ada40abcaa2f5054cef81f9e5be4e13f48344d`: `0x55e3735acd886d76160bfd959db31dd476e73e46e8a0d70ac36e4c53ef5a2a45`.
   - CLFactory `0x9cb220581b91b0c83223012fe69688b92ad07a76`: `0x6c09090837ace0aefe6bfa24a3bc772d13a9775b7e3109c9fece534a0ce053a6`.
   - CL implementation `0x1642634c8cb1c9f1b84c9a1a08534f8c3f4e89f8`: `0x041172c7cbffc45627f9dd52727a0124cd6eeb2b5830ab392df54f71a6948693`.
   - Published DynamicSwapFeeHook `0xc0ed888afe87ed1acf01d9f19bb850159e3ce434`: `0x198b45ce022f423a9852526890d236531333e97861078501357e1c72f0eeecbd`.
   - Published DiscountRegistry `0xaa48aaef655fb7cd7acc04717f66022a4771a345`: `0x0b972ebfbde67027f54fe4cef10c5c1ec2a2ada1b1f1c532a5b73fd6f0f3b1cf`.
   - Named linked CLPoolNonSwapPath `0x1ad7a8703ebff81c0d753190938f228672ec7e42`: only nonempty-bytecode fingerprint, no source equivalence assertion until separate verifier metadata/source comparison.
10–13. Exactly four `balanceOf(address)` read-only ERC20 calls at exact hash, independently known six-decimal token identity and pool recipient for each (ERC20 `balanceOf(address)` returns `uint256`, strict canonical one word). Ordered EURC `0x60a3e35cc302bfa44cb288bc5a4f316fdb1adb42` and USDC `0x833589fcd6edb6e08f4c7c32d4f71b54bda02913` holding in EURC/USDC; USDC and USDbC `0xd9aaec86b65d86f6a7b5b1b0c42ffa531710b6ca` holding in USDC/USDbC. No assumption actual token balance is swap-spendable reserve, can be priced, is LP-owned or establishes depth. Distinguish literal observed zero, unavailable and excluded WETH slot.
14. Independent final historical number/hash header recheck.

## Source closure and limitations (before any pricing proposal)

The previous exact verifier transformation matches independently observed historical bytes for CL implementation (16 linked library address replacements), published hook (31 factory immutables), registry (CBOR), and selected official source checks. These are not full independently compiled/source-closed implementations. See pinned [Slipstream sources](https://github.com/dromos-labs/metadex-slipstream-public/tree/f99f2095918cab69eafeffa2c3d0a8762de737b7) and [core sources](https://github.com/dromos-labs/metadex-public/tree/2ce1816b20948c26a2eec52419c9eccac3857136). The known linked library runtime fingerprint is still missing. Public verifier source preimages from prior temporary work did not survive scratch recovery; factual metadata hashes and selected-source comparisons survive. Therefore no new hook config ABI getter selectors should be inferred. Separate authorized primary source review must close linked library, exact hook config selectors and deployed code correspondence before designing a configuration-only read manifest. Check pool-specific oracle/window/fee caps, cache/first-in-block behavior, external MEV module, possible tape calls, discount sender/pool/tx.origin binding. If newly discovered dependency not already in approved scope, record as blocker and stop, not recurse. Unknown WETH100 override remains excluded. Published default hook's source reports no additional post-swap fee, but generic dispatch supports it and applicable full context remains unverified. Metaquoter V3 does not return consumed input; exact input request/positive output/price limit alone is insufficient. No chainable quote, candidate, fee-only bound or execution claim without actual input/fee evidence and separate review.

## Pinned archives

- Stage A registry gzip `8a919f487dc6021e474d449011286cf03232308dd6cd288de5104af37ea11a62`
- Stage B qualification gzip `230f189e248f6b090df42e7732bcdfb43d673e382217bcea5ee464bd2faf191f`
- CL source factual JSON `277185d59711840b5bca57ef53497f7bcd91052c1bae728f20dc114df1edd245`
- Curve same-head direct comparison gzip `aa1dd0972aa24e12c8b95d21c37e977f68f16b0c76cffefd283cb6955fea06b2`
- EURC older-head comparison gzip `2ad7c8ec67369f12217b780bd347da3e69ebe5b4797ebc4a2363c6257f305840`
- Temporal standard V3 spot aggregate gzip `5c5ff87b01f28ece32cb8f65f0c5e32ff9afb70279e9af8245a418f6e7085e79`

Next wake: this is a narrowly bounded prerequisite/coverage study, not an economic priority over new fresh flow events. If root authorizes a collector, freeze executable manifest before any wire. If source closure blocks or observed holdings are dust/zero, retain outcome and defer quotes. No expansion into higher-fee, zero-L or unknown-hook pool cases on this declaration.

After source/holdings checks and appropriate directional depth evidence, predeclare a **fresh event-selected** fixed sample across known eligible low-fee pool identities (same-head controls, explicit source verification, fixed principal sizes and full denominator). Do not spend another quote cohort repeating this historical anchor just because its topology is newly known. If effective fee/consumption still cannot be established, keep observations informational and prioritize validated core market flow sampling.

Offline verification in canonical read-only checkout: `node --test monitor/test/aero-new-cl-qualification-archive.test.mjs monitor/test/curve-legacy-4pool-compare-archive.test.mjs monitor/test/eurc-stable-cross-venue.test.mjs` **7/7**, 7.790 s, including all three actual archived results replayed. No network and no canonical edits.

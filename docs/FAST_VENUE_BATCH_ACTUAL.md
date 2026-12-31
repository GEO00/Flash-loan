# Batched actual Aero and Hydrex observations

Founder direction December 31, 2026: faster iteration while retaining the
read-only safety boundary. This combined research work groups exact historical
identity and returned activity evidence before further depth/fee/quote work.
No trades, wallet, funds, signing or paid services. No result is represented
as current execution or profit.

## Fixed venue identity batch — actual

Same historical Base block 77557033
`0x473dda42980c98a908c96e799ff3a182ba4d08f74bb0fc786b75aa695418b55e`.
One serial dedicated provider stream; both fixed manifests were built and
independently reviewed before acquisition. **81/81** read-only origins.
Aero 68/68, 09:48:03.634–09:48:58.253 UTC, min post-completion gap 555 ms.
Hydrex 13/13, 09:48:58.798–09:49:08.028 UTC, min 552 ms, cross-profile
journal gap 555 ms. Both pre/post headers reconstructed and matched.

Aero: all eight previously returned addresses had exactly the expected
45-byte minimal clone, all three fixed implementation code fingerprints
and getter bindings matched, all eight factory `isPool` returned true,
with correct factory, tokens and pool type/spacing. All 50 identity reads
reconciled. External registry approval, token behavior and effective fee
remain unverified. All five CL raw hook overrides returned zero; resolved
default pointer `0xc0ed888afe87ed1acf01d9f19bb850159e3ce434`. No hook
invocation, fee context, price, activity or liquidity read in this identity
lane. No assumption that zero override means zero fee.

Hydrex: factory and deployer runtime bytes matched static verifier
fingerprints and reciprocal immutable bindings, poolDeployer and
POOL_INIT_CODE_HASH matched source expectation. Both token orders returned
each exact predicted default registration, three distinct nonzero mappings:

| Pair | Address |
|---|---|
| WETH/native USDC | 0x82dbe18346a8656dbb5e76f74bf3ae279cc16b29 |
| native USDC/cbBTC | 0x0ba69825c4c033e72309f6ac0bde0023b15cc97c |
| WETH/cbBTC | 0x3f9b863ef4b295d6ba370215bcca3785fcc44f44 |

No actual Hydrex pool code/behavior, liquidity, plugin, custom namespace,
fee, quote or profit result from this registry stage.

Frozen source and archives, SHA-256:

| Artifact | SHA |
|---|---|
| Aero identity observer | 4f75ff99a0797b139c3231d6df72fab96811de942bfeff4da837b38fc1745c50 |
| Hydrex identity observer | fdd1cd60674cc2bd55249f515dda7392d350b6661e8e3aeb6a86412082564e78 |
| Identity batch runner | 3203f8bdc48dc56ad9f05736fd83c1ce6615e9d9791210d5dd00f953ffc87eac |
| Aero identity manifest | 335add63d25157b3d677dfa21832d6780c3bc9b2ee4b4b93f29eb5930f686860 |
| Aero result gzip / raw | 224fa9734922b2c1b438234517ffb71ce2a432d9430c43380972fc35f11d6d7a / 3d2b27bef0634c0d710314c80d0ddbc6e0fa28414fc8223fd2c98ec387e8995e |
| Aero journal gzip / raw | 513fb0f7ec9716628bf951be8a866fac69196f430cf2d711314467f4201a2882 / de9a652dedd9b538fcfa2d5ad783a0f4ad83498d997bb7d85786ee01a1f9c33a |
| Hydrex identity manifest | e9467eed19539e642a5424c90ee51a92f2fa79fb94820ed501307147c68b907a |
| Hydrex result gzip / raw | febf8141f8494f2f0e4334eaa0b1a8e253c3b4d695db16212b45e44aa697cceb / 39f6e510b60ea1f6e807301b3ac3f0b6d43ad9fb85299c76943a37f9845a1f27 |
| Hydrex journal gzip / raw | 743c17bb514711e0cb5c9b6d3172383a05db140e321a299992f4c8e98d75b6be / b7cbf4198c91457c05de038d81f4d76d5e9a3ef96fb2f49b8c89b3b6f232daba |

Independent offline replay checked the exact retained provider journals and
all 81 requests. Raw journals independently matched the archived decompressed
bytes. Frozen scope source and prospective details in
[previous source review](DEPTH_DISCOVERY_SOURCE_FOLLOWUP.md).

## Fixed Aero activity census — actual

After verified complete preceding identity batch, one additional fixed
105-origin capture reconciled 100 disjoint ten-block ranges over
77556034–77557033, same time-aligned previous cohort (not an independent
time holdout), 8 exact pool addresses, 8,000 scoped pool/block cells.
09:52:13.816–09:53:42.890 UTC, min gap 549 ms. All four endpoint headers
reconstructed and matched, 153 returned and classified swap logs,
zero unclassified. Source-backed per-address ABI and event-accounting sign
convention, not verified transfer, actual fee, reserve change or quote.
Basic input inference precedes fee segregation; CL deltas refer to pool
accounting. A zero is limited to returned logs in this scope.

| Pool | Returned classified swaps | Reference-token input / output counts |
|---|---:|---:|
| New Aero/USDC Basic volatile | 9 | 0 / 9 |
| New Aero/USDC CL1 | 0 | 0 / 0 |
| New Aero/USDC CL100 | 94 | 25 / 69 |
| New Aero/USDC CL200 | 3 | 0 / 3 |
| New Aero/WETH Basic stable | 0 | 0 / 0 |
| New Aero/WETH Basic volatile | 0 | 0 / 0 |
| New Aero/WETH CL200 | 47 | 3 / 44 |
| Legacy Aero/USDC CL1 | 0 | 0 / 0 |
| Total | 153 | 28 / 125 |

Two leading pools account for 141/153 returned swaps. The largest absolute
reference delta per pool is selected by magnitude then chronology; not
economic selection. The CL100 USDC (-1,603.415205 USDC) and CL200 WETH
(-3.831447635521324466 WETH) anchors occur at the same block 77556242,
hash `0xe892439d850f2a7aed242fe84fef5d157607c66ec44e1eea7cc59517d8aa90a0`,
but distinct transactions index 2/log2 and index3/log5. No synchronized
price, transaction-level causal or settlement claim. Different reference
assets remain in native units and are not summed as dollars. Full source
anchors and raw ABI fields remain in result/journal.

Frozen activity observer SHA d07cf6aa3cadf3626a4ff0134176b53beb1302b343efad454ffd3e98e52e33e8,
runner SHA 74aa7a239f6efeb267ab4c1206e7d1c96557654aa3c9589303b36247685d09ed,
[Basic source witness](evidence/AERO_BASIC_SWAP_SOURCE_REFERENCE.json)
SHA a1262418a3b188965b60cedff6e172a80186cdf3ceaaa2b9ad1c6712b2b079fc.
Approved manifest fc21e9118af48940d42cc6fe9daa8192370e91e61b47910a8aa0544b63d1748c,
result gzip 3abf2591baddb693bb05772206fb719e6720b53f674888fa337e141043e17fa8,
raw 8dd76f0dc30a824f618d155c7023f0ba7e209618fa6ad111e84c84d823b4d00f,
journal gzip be5fa5f22ee3d1c57fd84c40b11187a5e424e5ce3269b40db122a7159a88eea1,
raw 26782499c311cc9a8e2fba912d920309afde14b5799c6ba84b566d1ba67b4d39.
The superseded pre-acquisition manifest was not run; independent review added
batch gate exact Hydrex hashes and global pace, and Basic ABI provenance.
Final targeted activity 14/14 passed, identity batch 26/26 passed with static
verifier fixtures, independent actual offline replays of both captures.
No independently proven provider completeness or exact receipts/current
opportunity.

The useful result is measured returned activity to prioritize new-Aero
USDC CL100 and WETH CL200, not a profitability finding. No live trades.

## Actual Hydrex pool raw state, Basic quote abstention, and Active CL

All are separate fixed historical scopes, serialized and not retried,
at block 77557033. Source-reviewed preflight/actual archive replay
completed independently.

- Hydrex 30/30, 10:00:04.307–10:00:28.921, min gap 550 ms. Actual
  3/3 runtime fingerprints and 26 immutable words/pool matched, 24 raw
  state getters, all three sorted token/factory identities. Tick spacing
  60, pluginConfig 215, stored lastFee500 pips and communityFee1000 on all
  three. Distinct opaque plugin addresses were never queried. Stored
  reserves are internal pool fields, not ERC20 balances or spendable depth.
- Basic direct triangle proposal was stopped, **44/119** origins.
  Actual canonical raw ABI word `0x1f` (31) at origin44 from fee module
  customFee(new-Aero/USDC Basic volatile), contradicting frozen raw0
  assumption. 10:00:44.216–10:01:26.178, no provider error, no quote
  reads, no terminal header. All four planned rows withheld, no historical
  economics or quote outcome. This original manifest and negative result
  are preserved; do not retry or reinterpret. Any source-backed variable
  fee scope must be separately frozen.
- Active CL raw state was a separately frozen independent read-only scope,
  selected by highest classified returned swaps per new Aero pair (94/47),
  not price. After the Basic semantic stop, no provider outage, it completed
  25/25, 10:02:06.969–10:02:32.172, min gap 539 ms. Three exact known
  hook/library/discount runtime fingerprints and 19 raw state/configuration
  getters. Opaque MEV/tape pointers were not contacted. No actual fee or
  usable depth verified.

| Actual raw state | AERO/USDC CL100 | AERO/WETH CL200 | Hydrex WETH/USDC |
|---|---:|---:|---:|
| sqrtPriceX96 | 52184465154481817999485 | 1288723475296917079101276143 | 3210369546561049630847213 |
| tick | −284676 | −82378 | −202285 |
| active liquidity raw | 4575755671609526090 | 502811148599702228787316 | 35223990103614 |
| AERO literal holding | 1,181,582.241934091746055172 | 1,619,065.409854341464236908 | n/a |
| Reference literal holding | 499,870.176510 USDC | 586.190889437178375295 WETH | no holdings read |
| Hydrex stored reserves | n/a | n/a | 14.162510514317949192 WETH / 6,212.419205 USDC |

CL raw dynamic fee config fields (not effective fee) USDC pool
153/50000/10800000/false/0 and WETH pool 954/50000/25000000/false/0.
Both raw blockFee values zero (not free swaps). Hydrex WETH/USDC
plugin f5cbff5c671379836c431ee0941feb42b1d0e0dd has no qualified
plugin implementation or caller fee semantics.

### Exact same-header marginal screen (no fees, no finite quantity)

The offline `node monitor/active-cl-hydrex-marginal.mjs` independently
replays both exact archives and verifies the cycle token orientations.
Using raw Q96 square-price ratios, native scale factors cancel in a closed
USDC→AERO→WETH→USDC cycle:

`(1288723475296917079101276143² × 3210369546561049630847213²) / (52184465154481817999485² × 2^192)`

Exact rational gross marginal ratio **1.00135458930504594596878…**,
or +0.1354589305045945969% fee-free, reverse −0.1352756875050675%.
This is a historical infinitesimal rate product, not an executable
finite-size spread or after-cost candidate. Unknown dynamic fees, finite
liquidity and hook/context behavior can absorb or outweigh the small
margin. Do not infer realized return, price movement or fee-free trading.
Independent arithmetic replay agrees; candidate gate stays closed.

Archive SHA-256 (all `base-2026-12-31-` prefixes, raw journal equality
verified; exact source SHA in each frozen manifest):

| Study | Manifest | Result gzip / raw | Journal gzip / raw |
|---|---|---|---|
| Hydrex-pool-state | bf6e646959f412fcb4a137284ec310362ccf888f1ae54c32c649b7a9d696da2c | fee95f6f5c4319ebe118c2b3a1f66b49cd8e69085817b9ad61d491bed816899e / b0d58c7c8371b4d47f3ee6b0fabfa6b5d4dc9c089db5e3b973c5296d18841ecb | dae7a23538cc9df90e5f9a6f8a76f63bf77467b717150292dabae3839f1a53a3 / 420c1377b5f6a1c3e8aa01603e78d9e2f048c0f83cacab2979c3688c56a3fc55 |
| Aero-token-basic-triangle (partial) | beddbbcf77412eba544c31bc57c40660ce11fdb559d54920292ea1d467a25187 | 10deef16d2bfb0e9e857e2385cff6b4f7c0eef26077f55ba4b4353ef77524fee / c8bf23d3281a8c52b07ec4dc3af6d3e29e87b8671bbb3f9a8ce57fd74986490a | f8019aaa0f8297d02b2a585313c6e6dcd66ec83a94663b26ab664466a3115364 / 42cb540c8e7c2cb86f2e566c7f8b1b124ab94fa8d38d612c494ca058f69c58c5 |
| Aero-active-cl-state | 7bbc36f7d6193465b88c2ad97bb6a81c08a584e36ae5cccabebbaadca8da4f85 | 48435a7d404c581f1d74cdaf2ce3ed3f2266fe78edae0420dc5d6f79af2d2aa7 / f3d929b212822025a4e3e678cc3a8906951bfb47b6a754fef38018d7ab329447 | f253b22d7e46f0abba43599a13a89f524144e8d156fdd94c5ef9fbaaf6842b1f / 0b3b0829b44f7dc97e6f802ded2c50b99b9316d400a156403fac85ef351bbcd4 |

Independent targeted offline checks Hydrex 18/18, Basic16/16, ActiveCL14/14;
actual replays and independent raw arithmetic also matched. The passing
mock tests are not actual market observations. Actual RPC totals across
the 81+105+30+44+25 separate scopes = 285, not trade counts. No verified
profitable finite-size quote or actual trade.

For perspective only, multiplying the fee-free marginal ratio by the two
raw CL configuration base-rate factors (153 and 954 parts per million)
would leave +0.0246235%; adding the Hydrex stored lastFee 500 parts per
million would yield −0.0253887%; including a separate illustrative 5 bps
loan-cost factor would yield −0.0753760%, all before gas/size effects.
These are deliberately hypothetical multipliers, **not the applied fees**:
both protocols have context-sensitive hooks and the Hydrex plugin source
is not qualified. They demonstrate why even a positive raw marginal
difference is not enough. The actual candidate gate remains closed.

Hydrex plugin scope note: static verifier lookups for all three observed
plugin addresses returned HTTP404; alternative static source explorer
lookups returned 403, not chain absence. No plugin code was contacted
on-chain. Exact archived QuoterV2 source uses an intentional 224-byte
callback revert before reserve settlement and the active after-swap hook.
The returned stored fee does not prove the dynamic total; an unknown hook
may change fee/context or emit lookalike revert data. Consequently no
Hydrex quote is admitted; prioritize the independently qualified event
census and known-context alternatives. For future economic qualification
require exact plugin implementation and dependency provenance, caller
context, quoter/deployer/factory binding, understood revert protocol,
consumed vs requested input, and isolated transaction-level settlement
before any actual net assessment.

## Actual Hydrex same-cohort activity

One more fixed read-only census covered the three verified Hydrex pool
identities over the same 100 ten-block ranges (3,000 pool/block scope
cells), not a new independent time sample. 105/105 origins completed
10:10:05.349–10:11:28.495 UTC; before/after first and last headers
reconciled. **Zero returned swaps** across all three pools within this
narrow same-provider scope. Do not infer no trading elsewhere, zero
liquidity or provider completeness. No actual fee events, no quote or
profit; this quieter sample and unknown plugin source favor better
source-qualified and observed active alternatives for the third leg.

Manifest 9b6e7958f7a00300f42ebb7761b0c274be7e109da83434b5c6cce1eed33622d1;
result gzip 8ff0f1cfcc72429ee77c5ff1d4c56a12ee15266cdbd36987bc2dd66c5f81572e,
raw 3070024dacab820685ea43a0ce5de7e76a9797736c7e57f33eb1948b43a5101c;
journal gzip 9c29735b943f5bfee2f8c6179fc227b26ad2085aee3463717bc886a0be23400e,
raw 86b4b29385db83bd099b160329a73435179cf2d766c99a43c25268e408e18334.
Raw duplicate journal matches compressed archive. The exact seven-word
Swap ABI is validated against source-specific event fields, including
raw override/pluginFee; no inferred total effective fee. Prior semantic
Basic failure retained as failed assumption, not a successful quote.

## Actual variable-fee Basic quote study

The fixed raw0 attempt remains immutable and unavailable. A new
prospectively frozen study was justified by
[exact static CustomFeeModule source semantics](evidence/AERO_BASIC_VARIABLE_FEE_SOURCE_REFERENCE.json),
not a favorable quote outcome. The source permits raw 0 (no custom
fee/default), raw 420 (explicit zero sentinel), and literal 1–300 bps;
outside this exact source/configuration, don't assume the effective fee.
Verifier runtime/source metadata match archived module bytes; no
independent compilation. Require each observed context's direct/base/
Metaquoter fee and MEV/non-toxic checks, exact three output views,
fee-first integer rounding and pass a conservative 10% gross input/
reserve guard (not realized impact). Stable reserve comparison remains
non-economic. Only chained accepted raw outputs, no arbitrary targets.

**119/119 actual read-only origins completed** 10:12:48.078–10:14:23.184
UTC, minimum post-completion gap 544 ms. All 46 prequote state and
configuration gates, 72 exact fee/output views in 12 reconciled
quote contexts, and terminal canonical header passed. Raw overrides for
new Aero/USDC, new Aero/WETH, control WETH/USDC were 31,105,0 with
mapped 31,105,30 bps (actual historical context views matched; not
measured swap execution fee). All observed MEV components zero and
non-toxic flag as required. Independent integer rederive from the raw
receipt words verified exact fee-first arithmetic and chained raw
amounts. Actual total retained four rows; no unavailable row.

| USDC principal | Direction through new Aero | Chained nominal returned USDC | Gross delta | Illustrative after loan and reserve |
|---:|---|---:|---:|---:|
| 10 | USDC→AERO→WETH→USDC | 9.771854 | −0.228146 | −0.283146 |
| 10 | USDC→WETH→AERO→USDC | 9.897560 | −0.102440 | −0.157440 |
| 1000 | USDC→AERO→WETH→USDC | 974.976611 | −25.023389 | −25.573389 |
| 1000 | USDC→WETH→AERO→USDC | 987.500627 | −12.499373 | −13.049373 |

Counts: 4/4 historical **conditional non-atomic view chains**, 0
gross-positive, 0 positive after illustrative costs. The older 5 bps
loan reference and assumed 0.05 USDC reserve are sensitivity parameters
only, not verified same-header loan availability or measured execution
cost. The losses are directly observed nominal quote-view arithmetic,
not executed losses; no live trade or actual settlement.

Manifest 8e34b4820d803a1d18a029f12206298b15824b3f868cacf562b81057739d1272;
observer SHA7cfdcc5cc3aeafd80f1fc999bfd551a8d161d5fcbab9c4a84547f8239c5b5be9,
runner SHA358fd963b19872281b69ff6d918af1d702dbcff7432a83a23b30cc6572372ff8,
source witness SHA20048cb9df17f80312db25003da0f3c2d6b3e2c7ebb5a086fcae59c265936bb0.
Result gzip37ba3589a98732e380dad2efb2b96b4b08311372c5bccdb3b3ee61de265bb515,
raw9a1b254b5d952be3e2d916cfabb20ab0f2e376a3838f5b0e186ef73bd2a4058f;
journal gz aabba5dea22950bbdf33975df57cf9eac3c2e6ac642697b6433b223c4871d145,
raw59e3129e9e0f073c08ac6c3ae7b893bb446da68ca3a065955b17ca9aa4e1c14b.
Canonical raw journal byte equality and independent exact archive replay
passed. Final frozen19/19 targeted offline tests passed, including
mixed/default/custom-zero synthetic gates. This does not include old
failed assumption as a quote. No live transaction, funds or safety
clearance.

## Actual fixed low-fee WETH/USDC control state

To compare the active CL triangle against known cheaper third-leg venues,
select the two previously identified fixed 100-pip pools with older
exact parity, before seeing their current historical-state values.
**26/26** actual read-only requests at the same header, 10:16:56.100–
10:17:15.290 UTC, min gap 550 ms. Both factory and pool runtime fingerprints,
registrations, exact sorted tokens, native precisions, fee100 and
spacing1, venue-specific slot0 and active liquidity passed. No quote
attempt. Pancake's nonzero opaque LM pointer
0xbdf6fb38529abc97a9ac407f856e73769dacd597 was not followed.

| Field | Uniswap V3 | PancakeSwap V3 |
|---|---|---|
| Pool | 0xb4cb800910b228ed3d0834cf79d697127bbb00e5 | 0x72ab388e2e2f6facef59e3c3fa2c4e29011c2d38 |
| sqrtPriceX96 | 3209799918987618554327006 | 3209847714667325767224754 |
| Tick | −202288 | −202288 |
| Active liquidity raw | 32277190616973821 | 215645576607638590 |
| Historical raw fee-free forward marginal | +0.09992728390912016% | +0.10290839164460696% |
| Reverse marginal | −0.0998275289708260% | −0.1028025991432598% |
| Illustrative CL raw 153+954 and control100 pips | −0.02086763793610016% | −0.01789012763255654% |

These control ratios use the same two Aero slot0 observations, exact
same reconciled header and native orientation. The raw CL config fields
are **not applied effective fee**; hypothetical factors are a sensitivity
screen, not a finite quote or guaranteed outcome. No transaction-level
depth, settlement or profit is established. Independent exact archive
replay and 90-digit arithmetic agreed. To reproduce:
`node monitor/active-cl-hydrex-marginal.mjs --compare-lowfee`.
Both predeclared controls retained, no cherry-picking.

Final control frozen manifest 12ea2a64fa2265ac5d48775809dcce3c3a44fb2adcf339a234c47a7f91f8cdef,
observer dca416e98ad17257790dba4d1edf850cd86b4286c0bd18ac96d9d2a92f1531f0,
runner f2ff7bb26d298b44bc034afc2da7e264f379e727fd8b0ceb7a74761328ad1f63.
Result gz f0171704ebedce5bef15be56b7e51907c183ff0023cc3c53615292da7a76fb70 /
raw 10d408cb181d210d5c2ca7c4043690c7626e5837034dd72221d1ba3e724a43ad;
journal gz 1f7de5e01b21c7c06e654d78c2efc320a5c3cde37c465585a51b12039bf34e5a /
raw fb1774df37497d72810de34a1c78aaf1bc5aac260704de9e3b339a100e4ffced.
Pre-run optional predecessor fallback was rejected by independent review
and corrected; final17 targeted checks passed, three marginal comparison
tests independently passed; superseded manifests not acquired.

## Combined result and continuation

Nine distinct read-only actual stages in this combined pass:
81+105+30+44+25+105+119+26 = **535 origins**
(81 itself consists of two fixed venue identities).
No provider retries or overlapping acquisition. The 44 partial was a
semantic admission failure, not a provider error; a separate
source-qualified variable-fee scope was prospectively frozen and completed.
Four newly observed conditional quote chains were all gross-negative and
negative under illustrative costs. CL raw marginal discrepancies are
small, context fees/finite size/settlement unverified. No actual positive
after-cost candidate or trades.

Prioritize event-centered actual state comparisons on the two active CL
pools at parent/event end of fixed block77556242 (both largest returned
anchors, distinct tx), and a known low-fee control. Verify exact source
and headers/receipt context, bound state/fee/quote selection before
economic outcomes. Do not simply repeat the quiet Hydrex cohort or the
same losing Basic sizes. A raw event magnitude does not imply opportunity.

# New Aero CL: separate qualification path (offline source review)

No Alchemy/provider action, pricing, or execution was performed. Public
official source interfaces were read separately from the dedicated chain
provider; no restricted implementation copied, no deployments or source
equivalence claims. Stage A is immutable exact-hash discovery, not
qualification.

## Selected cohort and evidence

Stage A archive gzip SHA
8a919f487dc6021e474d449011286cf03232308dd6cd288de5104af37ea11a62,
77486951 exact historical hash
0x77586c69cf37d4e95f057d96f39354bafd11830acc39d180f2d3a4a1441130fb.
Full registry returned 7 enabled CL spacings, 35 CL lookup slots, 10
nonzero addresses, 25 zero responses. Keep all 10 (no spread/depth
selection); retain the original 35-slot denominator. The EURC/USDbC
new CL slots returned zero. Four Basic identities are another stage.

| Pair | Tick spacing | Exact looked-up address |
|---|---:|---|
| USDC/EURC |1|0x6eaec4f69c92bd16a4b018ceb6fe7a446a113598|
| USDC/EURC |10|0x664395946fadc4e243fd3a83972bf2b015c72140|
| USDC/EURC |50|0xdc65a7a69e1d647b12e87de6c1c7a84db80c0703|
| USDC/USDbC |1|0xf2ada40abcaa2f5054cef81f9e5be4e13f48344d|
| USDC/WETH |1|0x20023ded8b82e1e7157734c730121a831ef08447|
| USDC/WETH |50|0x4a7af46bc8abc00048c6c7920a1488daf568366c|
| USDC/WETH |100|0x2a430bebd2082d8e05d56d64dede8944279bbc24|
| USDC/cbBTC |50|0x42609aa1e58c5dd7e5a012dc74118fff975f0eac|
| USDC/cbBTC |100|0x784e539f15ca2d19449a6311c5dab6cf37d8f1ba|
| USDC/cbBTC |250|0x70b7d1015c1c88abaa621d884fd5abdcb62f7c1a|

Exact Stage A observed CLFactory runtime:
0x6c09090837ace0aefe6bfa24a3bc772d13a9775b7e3109c9fece534a0ce053a6
at 0x9cb220581b91b0c83223012fe69688b92ad07a76. Same-head Metaquoter
0x1ddfec5058180c207f55bb77d95acdd0d8227868 observed code
0x8f9a9051a4509af163d400db3221d612d37656bb07753d71dfe78bf2016259b0;
registry 0x7b2a2c12dc5ea2a31455952a05031c3e4bb28f3e observed code
0xcd0b88f96b36edf4d58c6b41119653e25d12bf52d1ea1cd7f636eab29cdb0bd1.
Published CL implementation 0x1642634c8cb1c9f1b84c9a1a08534f8c3f4e89f8,
published DynamicSwapFeeHook 0xc0ed888afe87ed1acf01d9f19bb850159e3ce434
and DiscountRegistry 0xaa48aaef655fb7cd7acc04717f66022a4771a345
remain unverified CL dependency identities until exact reads and
public-source review; no other hook target may be introduced automatically.

## Factual official source/ABI distinctions

Official public repository at pinned revision f99f2095918cab69eafeffa2c3d0a8762de737b7
(only four Metaquoter dependency files previously matched compiler metadata;
not independently compiled, CL implementation/hook source not matched):

- [ICLFactory](https://github.com/dromos-labs/metadex-slipstream-public/blob/f99f2095918cab69eafeffa2c3d0a8762de737b7/contracts/core/interfaces/ICLFactory.sol):
  factual signed lookup, factory membership, implementation/registry
  getters, spacing defaults, raw pool hook override, effective hook
  resolution, default hook, discount registry. Default spacing fee and
  enabled list are not live fee behavior.
- [CLFactory](https://github.com/dromos-labs/metadex-slipstream-public/blob/f99f2095918cab69eafeffa2c3d0a8762de737b7/contracts/core/CLFactory.sol):
  deterministic OpenZeppelin clone creation with sorted token pair and
  spacing-derived salt. Require actual proxy bytes to match reviewed
  clone format/implementation before claiming a pool identity; do not
  assume a legacy pool or infer source equivalence from a clone.
- [Constants](https://github.com/dromos-labs/metadex-slipstream-public/blob/f99f2095918cab69eafeffa2c3d0a8762de737b7/contracts/core/interfaces/pool/ICLPoolConstants.sol)
  and [CLPool](https://github.com/dromos-labs/metadex-slipstream-public/blob/f99f2095918cab69eafeffa2c3d0a8762de737b7/contracts/core/CLPool.sol):
  pool constants include factory/registry/tokens/spacing, pool type label
  CL, fee ceiling 100000 pips and denominator 1000000, no assumption these
  constants apply until exact observed values.
- [State](https://github.com/dromos-labs/metadex-slipstream-public/blob/f99f2095918cab69eafeffa2c3d0a8762de737b7/contracts/core/interfaces/pool/ICLPoolState.sol):
  slot0 is SIX fields, ABI (uint160,int24,uint16,uint16,uint16,bool),
  distinct from seven-field legacy Uni/Pancake decoders. Liquidity and
  staked liquidity are in-range, not market depth. The legacy convenience
  fee getter forwards a context containing only caller, not actual swap
  before/after fee. No conventional factory getFee assumption.
- [ISwapHook](https://github.com/dromos-labs/metadex-slipstream-public/blob/f99f2095918cab69eafeffa2c3d0a8762de737b7/contracts/core/interfaces/hook/ISwapHook.sol):
  before-swap context contains sender, recipient, direction, signed amount,
  price limit, callback data, pre-price and tick. After-swap adds actual
  post-swap price/tick, remaining amount, calculated amount, applied fee,
  fee-growth, staked/in-range liquidity and oracle state. A post-fee can
  apply separately after the swap loop; view getters are not evidence of
  actual mutation-context fee. Discount, origin and priority fee can also
  influence results.
- [Registry interface](https://github.com/dromos-labs/metadex-slipstream-public/blob/f99f2095918cab69eafeffa2c3d0a8762de737b7/contracts/periphery/interfaces/IV3FactoryRegistry.sol):
  target-to-factory mapping is independent of self-reported factory.
  Factory approval is pool-creation governance, not sufficient or necessary
  proof of current route economics. Metaquoter still authenticates pool's
  recorded factory membership.
- [Metaquoter](https://github.com/dromos-labs/metadex-slipstream-public/blob/f99f2095918cab69eafeffa2c3d0a8762de737b7/contracts/periphery/lens/Metaquoter.sol):
  actual selected archived ABI for
  quoteExactInputSingleV3(address,address,uint256,uint160) returns
  amountOut, sqrtPriceAfter and ticks crossed (no consumed input or gas).
  The callback computes paid and received token deltas but only output
  is returned for exact input, with no full-input assertion. Zero price
  limit uses a directional extreme, not a guarantee of full consumption.
  The aggregate multi-hop quoter inherits this blind spot. Do not treat
  exact-output path as proof of exact-input consumption. The additional
  position-manager identity check in liquidity methods is not part of
  swap-only quoter validation.

## Proposed bounded CL Stage B identity/config only (max 188 origin)

Same exact Stage A head/hash, no pricing, no fee simulation. Pre/post full
header reconstruction, chain 8453, exact-hash code/calls, wait≥525ms and
observed≥520ms, no retry, provider fallback, replacement, new hook target
or partial-state admission. Freeze declaration/source independently;
any selector/source gap must stop power-up before wire.

Shared 28 reads:
- chain and two number/header reads (3)
- six code checks: CLFactory, registry, Metaquoter (prior expected same
  hash), published CL implementation, published dynamic hook, published
  discount registry (new nonempty fingerprints only) (6)
- five token precisions (5)
- Metaquoter factoryRegistry (1)
- CLFactory poolImplementation, factoryRegistry, defaultSwapHook,
  discountRegistry, swapFeeManager (5)
- registry isTargetFactoryApproved(CLFactory), informational only (1)
- all 7 exact Stage A enabled spacings tickSpacingToFee(int24),
  informational only (7)

Per 10 fixed CL pool slots, 16 reads each (160):
1. signed getPool exact ordered tokens, spacing matches Stage A;
2. CLFactory isPool(pool);
3. registry targetToFactory(pool) matches CLFactory;
4. exact pool code, independently check clone target matches verified
   factory implementation and reviewed canonical clone format;
5. pool factory;
6. pool factoryRegistry;
7–8. token0, token1 exact order;
9. spacing exact;
10. POOL_TYPE equals bytes32 CL;
11. six-field slot0, valid bounds/price-tick relation/unlocked;
12. liquidity (in range only, zero not depth);
13. poolSwapHook raw override;
14. getPoolSwapHook resolved effective hook;
15. SWAP_FEE_CEIL;
16. DENOMINATOR.

Total 28+160=188. No pool fee() call for actual context because it is
legacy and underspecified. No reading arbitrary observed hook addresses:
if configured default, resolved hook or discount registry differs from
fixed published/dependency reference, retain unknown address as blocker,
do not follow it. Verify raw override/default/resolved consistency.
A zero override does not mean no hook; proven resolved zero plus reviewed
dispatch semantics still required. A zero code or mismatch, ABI failure,
runtime changes, pool alias, policy/source disagreement, missing canonical
recheck or provider error makes observations unavailable for pricing.
Unknown dependency fingerprints do not become equivalence claims. No
evidence of fee settings tied to direction/amount, consumed input,
full liquidity curve, or execution comes from this stage.

## Later direct-view and full-input separation

A separately predeclared Stage C isolated-view tranche can freeze 10
pool × two native-USDC amounts ($10/$1000 =20 views) once Stage B identity
and actual effective hook implementation and pricing semantics are
reviewed for the exact caller/origin/calldata context, literal read-only
caller chosen in advance. No wallet, state override or mutable hook
test. Do not read unsupported dynamic hook targets as a workaround.
Repeat fixed block pre/post and required code checks under that separate
budget. If source review cannot establish what the hook does, abstain.
The 20 views are individual outputs, never chained, even if amount rises.

Store fields separately: requestedInputUnits, returnedOutputUnits,
consumedInputUnits=null, amountRemaining=null, sqrtPriceAfter,
initializedTicksCrossed, amount fee context unknown, receipt ID/hash,
priceLimitReached or invalid-price flag, currentVerified=false,
candidateEligible=false, executable=false. Reject malformed ABI,
overflow, nonpositive output, invalid price, boundary clipping and
direction mismatch; never turn a clipped result into a full quote.
Price strictly inside the limit alone is not a complete full-input proof
for new hook behavior. An input quote's callback may see consumed input,
but the returned tuple discards it.

For chainable exact-input proof require independently verified evidence
of both actual net token deltas and amountSpecifiedRemaining=0 for
those exact input/context cases, including post-hook fees. Possible
future offline fork instrumentation or independently authorized trace
would need explicitly approved tooling and proof the trace pertains to
the actual same fixed read context; no availability assumed, no new
state override/deployment in this plan. Fee ceiling, default fee, legacy
fee getter, pre-fee-only check, a reverse quote, or a positive view output
cannot establish full consumption. Post-fee tuple fields cannot be
fabricated from spot. No standard V3 bound/local amount model until
independent hook/effective fee/price monotonicity and full tick crossing
semantics have been established. No quote nor pricing approval in this
document.

# Cross-family native-USDC/WETH scope (offline, df02ab4)

No new chain reads. `node monitor/cross-family-scope.mjs` reconstructs the
scope from four SHA-pinned archives, and recomputes the two already observed
new-Aero direct-view arithmetic cases. `node --test monitor/test/cross-family-scope.test.mjs`
checks the fixed denominator and non-admission. Historical anchor: Base 77189766,
0x2dc52ed7d37dc820ef69f7b2cf5bf65bced2ab52a5e02f39ce05476bf7e183b0.

## Scope and why
The full six-family discovery reported 60 slots, 52 registered, 8 unavailable
and zero discovery failures. Select the lowest pre-reviewed V3 fee tier on
each of the two venues plus one observed old volatile Aero, one new volatile
Aero and the V2 pair. This is not selected by spread or liquidity. It compares
mechanical families instead of just V3 pools. Both tokens have fixed WETH (18)
and native USDC (6) precision, historically reported, not current-confirmed.

| Pool | Family | Historical address | Fee evidence |
| --- | --- | --- | --- |
| Uniswap | V3 100 pips | 0xb4cb800910b228ed3d0834cf79d697127bbb00e5 | Factory registration tier 100 |
| Pancake | V3 100 pips | 0x72ab388e2e2f6facef59e3c3fa2c4e29011c2d38 | Factory registration tier 100 |
| legacy Aero | volatile | 0xcdac0d6c6c59727a65f871236188350531885c43 | Current effective fee unknown |
| Uniswap | V2 | 0x88a43bbdf9d098eec7bceda4e2494615dfd9bb9c | 30 bps source arithmetic only |
| new Aero | volatile | 0x800eb395b577b234c5065c8e0ccb0f3a1401b2c2 | Historical 30 bps direct/metaquoter contexts for two fixed inputs; no general fee assumption |

All token0 WETH, token1 native USDC. Factories and views are enumerated by
the scope module. New Aero runtime fingerprint refers to exact historical
pool proxy, implementation, fee module, factory, registry and metaquoter
observations, not compilation equality. Prior legacy Aero quotes use its
legacy router, not new Aero fee math or deployment. No local Uniswap V2
AMM reserve parity module was found; the name v3-local-quote-v2 denotes
a version of the V3 arithmetic. Do not substitute Aero's whole-unit floored
fee for Uniswap V2's scaled numerator formula or infer old Aero fees from
the new factory default. All source/bytecode equivalence remains false.

Previous matrix evidence gives only four selected-scope closures (two paths
at $100 and $1000; not the proposed $10). New Aero arithmetic independently
reproduces two historical direct views: $100→63313012502270939 WETH
raw units and 0.05 WETH→78494122 native USDC raw units. Uni V2 router
observation at $1000 was 631967451769279721 WETH units, no reserve proof.
No old rows claim a new $10 candidate.

## Next gated read-only experiment (not authorized/run by this audit)
Choose the next fixed provider-observed Base canonical hash **before**
reading quotes. Archive declaration/source digests. Keep the historical
pinned head separate from latest head; no live eligibility. One serial
acquisition, no retries, 520ms minimum post-completion pacing, strict
provider and response size limits. Fail-stop on provider/transport failure,
record any partial coverage. Use exact hash tag for calls, number for
pre/post header and reconstruct header hash when complete. No state overrides.
Cap 72 reads total, as below; if API structure needs further calls, change
predeclaration before acquisition rather than silently exceeding it.

1. Chain ID (1), pre/post block-by-number (2), decimals (2), exact
   factory registrations (5): two V3 getPool(token0,token1,100),
   legacy Aero getPool(token0,token1,false), Uni V2 getPair(token0,token1),
   new Aero getPool(token0,token1). Require the expected fixed addresses.
2. Runtime reads (13): five fixed pool addresses, each factory/view
   pair where the factory and view are separate for only the two V3 pools,
   legacy Aero and Uni V2 (8 additional). New Aero factory and view code
   plus dependencies are counted separately below. Retain raw bytes and
   compare identity against prior pins wherever available. Unknown prior code
   stays unknown: nonempty bytes are not source verification.
3. New Aero extra identity/control reads (11): factory, metaquoter,
   implementation, fee module, registry code (5), factory implementation,
   feeModule, mevTaxModule, isPaused (4), registry targetToFactory (1),
   pool POOL_TYPE (1). Require exact historical fingerprints and bindings;
   reject old vs new address substitution. This is narrower than full
   fee-state parity and does not demonstrate execution semantics.
4. Identity/quote binding contract calls (13): token0 and token1 for first
   four pools (8), each V3 fee getter (2), legacy Aero stable getter (1),
   Uni V2 router factory getter (1), new Aero metadata (1). Validate raw
   ABI length, roundtrip canonical encoding and exact identities.
5. First-leg direct views (5) at 10000000 native USDC units, one per
   distinct pool. Second leg (20) using exactly the successful first-leg
   output as input into each *other* pool, fixed ordering. No interpolation
   or beam pruning. Missing first legs explicitly block four paths each.
   Existing V3 quoter methods, legacy Aero router getAmountsOut with
   explicit legacy factory and false stable flag, V2 Router02 getAmountsOut
   exact pair, new Aero metaquoter quoteExactInputSingleV2(pool,token,units)
   using literal zero-address direct-view caller (not a wallet). Retain
   both leg outputs, calldata, exact returned ABI bytes and caller context.
   A positive amount output is not proof of expected received tokens.
6. Budget arithmetic: 10 + 13 + 11 + 13 + 25 = 72. Scope is five first
   legs, twenty second-leg combinations, 20 ordered pool paths, including
   18 with at least one non-V3 venue. Do not call all 18 "different AMM
   families": old and new Aero are separate implementations but related
   volatile curve models. No quotes at other sizes. Current lender
   availability unknown; actual gas unknown; no after-cost candidate.
   Direct quote arithmetic research only; no current state/capability proof.

Only after that observation, a separately predeclared reserve and local
arithmetic parity cohort can compare all exact leg inputs, both directions:
- V3: use existing normalized same-block snapshot/tick bitmap and lens
  arithmetic, exact independently read quoter comparison, withheld outside
  covered tick words. Never fabricate same-block state.
- Legacy Aero: pin actual pool/implementation source runtime and exact fee
  call semantics first; measure reserve0/reserve1 plus balance distinction,
  stable flag, factory fee context and router output; compare with its own
  source-derived arithmetic rather than reuse new Aero.
- New Aero: reuse existing `volatileInputArithmetic` only when metadata,
  reserves, proxy/bindings, configuration and matching literal quote-context
  fee returned by documented getFee are freshly demonstrated **for each exact
  input**, and compare with independent direct and metaquoter views. Keep
  sender/origin distinctions and context-specific quote results separate.
- Uni V2: verify exact source and factory/pair/router runtime, reserve ordering
  and 997/1000 formula against both directions at exact inputs, avoiding
  Aero fee flooring. Implement new parity only after measuring prerequisites.
- Stop on source/runtime change, unsupported fee, absent reserve depth,
  malformed data or mismatch. No merged local quote engine until each
  independent leg's evidence contract admits local amount-only results.

Phase two is not acquired: same six-family registry includes four fixed
slots for both cbBTC pairs (V3 100 for each venue, legacy Aero volatile,
Uni V2), all exact addresses in module output. New Aero cbBTC registration
unknown. Expand after phase-one observed parity rather than assuming depth
or selecting based on profitable-looking historical legs.

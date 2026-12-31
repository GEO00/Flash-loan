# StableSwap-NG two-coin Views arithmetic experiment (synthetic only)

This isolated mathematical implementation is limited to synthetic, non-meta, standard two-coin fixtures with six decimals and fixed standard multipliers 10^30. No actual pool archive is loaded or quoted, including the dust/zero B2 cohort. No new provider calls; no trading, route search, candidate-gate integration or execution. The code does not establish deployed runtime/source equivalence; observed historical code fingerprints and published blueprint/Views addresses do not establish exact source correspondence.

## Official source semantics reviewed

Primary references, immutable official Curve repository commit 3332cd44656ec64b3c048885e1dd71955254b262:

- [CurveStableSwapNGViews.vy](https://github.com/curvefi/stableswap-ng/blob/3332cd44656ec64b3c048885e1dd71955254b262/contracts/main/CurveStableSwapNGViews.vy), reported version 1.2.0; public get_dy at lines 50–77, dynamic fee 345–355, invariant/quadratic root methods 472–583.
- [CurveStableSwapNG.vy](https://github.com/curvefi/stableswap-ng/blob/3332cd44656ec64b3c048885e1dd71955254b262/contracts/main/CurveStableSwapNG.vy), pool get_dy delegation 1564–1575, A/A_precise 1632–1641; actual exchange 839–907 and transfer-in measured-balance logic 328–363.

Published source is copyright Curve.Fi. This experiment is an original specialized two-coin mathematical implementation, not a copied general protocol contract or licensed deployment. The pool's get_dy delegates to the factory-selected Views contract, so comparing both external entry points is not independent mathematical validation. Views calls coarse A() then multiplies by 100. In contrast actual exchange reads precise current amplification and actual received input after token transfer; an active ramp may introduce differences even when nominal requested and received inputs happen to agree. Source review is not a guarantee of deployed version, real execution or received input.

## Mathematics and discretization

Let normalized balances X0,X1 be raw units times 10^12, S=X0+X1, N=2, effective Views amplification equal to floor(A_precise/100)*100. Let b=2*effectiveAmp. Invariant D is the positive root of

    100 D^3 + 4 X0 X1 (b-100) D - 4 X0 X1 b S = 0.

The specialized integer Newton update preserves source-specific sequential flooring of the product contribution: floor(floor(floor(D²/X0)*D/X1)/4). In particular it does not use legacy division by N within each coin step. With normalized updated input X such that X=X_i+dx*10^12, solve the positive quadratic output-balance root Y with fixed D. Integer constant C is formed by floor(D²/(2X)) then multiplying by D*100 and dividing by 2b. The integer linear term uses X+floor(100D/b)-D. Iteration starts at D, uses a one-unit absolute stopping condition and maximum 255 steps. Every multiplication/addition/subtraction is guarded as uint256, division by zero rejected, so some otherwise mathematically evaluable values abstain rather than emulate unsafe or wrapping paths. Gross normalized output uses a one-unit downward margin before the fee. Midpoint balance fee uses the dynamic off-peg ratio with integer floors, denominator 10^10; net normalized output is converted back to six-decimal raw units by floor. Admin fee is not applied a second time to nominal output. No transfer state, reserve update or token balance changes are simulated.

This is source-specific nominal Views arithmetic, not generic stableswap parity. Standard input scope requires consistent coarse A and A_precise, source-range fee and multiplier, positive balances/input, exact two indices and uint bounds. A coarse/precise remainder is explicitly displayed, not silently substituted as precise swap math. Invalid state, metadata, nonstandard assets, zero reserve, overflow or nonconvergence produce a withholding reason. Actual-input provenance is not accepted. The output is explicitly synthetic with actualQuoteAttempted=false, consumedInputUnits=null, candidateEligible=false and executable=false.

## Verification

Run node --test monitor/test/curve-ng-two-coin-view-experiment.test.mjs.

1. Eight synthetic positive cases, independently compare the continuous mathematical invariant polynomial and quadratic positive root using integer bisection (not the implementation's discretized Newton method). Bound normalized roots to two units and raw output to one unit; this is intentionally independent approximate mathematical agreement, not byte-exact deployed parity. Balanced invariant analytical equality.
2. Locked source-specific synthetic regression vector, balanced 1000/1000 nominal units, 10 nominal input, A=100, fee units 4000000, offpeg multiplier 20000000000: raw simulated output 9995010, dynamic fee units 4000049. Imbalanced 400/1600 same input: simulated output 10275189, dynamic fee units 4860241. Coarse A unchanged if A_precise changes 10000→10049, nominal output unchanged; no execution result or realized profit.
3. Seventeen invalid/unsupported synthetic probes: real provenance, meta/asset/precision, zero balance/input, indices, rate mismatch, negative/overflow values, inconsistent A, and excessive fee/multiplier. All withheld.

No measured on-chain parity, exact source/compiler deployment proof, actual received amount, token transfer behavior, outcome or usable liquidity established. Before any possible promotion: independently confirm actual executable Views/source correspondence and pool immutables, validate token behavior, and compare predeclared non-dust direct read-only view cohorts and transfer evidence under a separately authorized scope. No B2 dust quote request recommended.

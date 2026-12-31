# Historical direct evidence coverage reconciliation

Six existing individually SHA-bound and independently replayed direct
research archives are reconciled by chain, exact header hash, raw USDC
principal, ordered pool IDs and ordered token addresses. This is a
retrospective coverage reconciliation, not a new scan, holdout, trading
strategy hit rate, market-wide liquidity statement or execution. The
structural key deliberately does NOT assert caller, fee-context, adapter,
source-code or execution equivalence. All source occurrences and their
digest bases are retained, including the 304 older middle rows explicitly
carried forward into the later temporal study.

The declared 1,400 source occurrences resolve to 1,066 distinct structural
route-size-head keys across four exact historical hashes. No keys have
conflicting direct numerical observations, direct availability disagreement
or a directly observed return above its conditional gross ceiling. This
does not validate different execution contexts or prove consensus.

| Structural outcome | Count |
|---|---:|
| Direct numeric observations | 457 |
| Direct unavailable only | 58 |
| Conditional exclusion only (no direct quote) | 551 |
| Conflicting observations | 0 |
| Total | 1,066 |

All 457 distinct keys with direct numeric observations were nonpositive
gross (zero positive). The other 609 keys lack an actual numeric result.
Do not infer a probability of profitability. The count is limited to the
six archived cohorts, not every historical route examined by the project.

The 334 repeated structural occurrences include 304 explicitly carried
middle-head rows, and overlaps with other protocols/route cohorts. The
288 keys with matching repeated direct numerical amounts include those
carried observations. Only 24 keys have multiple non-carried numeric
occurrences; these can still reuse prior exact quote-leg receipts, so they
are not labeled independent new measurements. Four conditionally excluded
outer-head keys had separately archived direct quotes: both WETH/USDC
Uni100/Pancake100 orders, $10 and $1,000 at block 77,486,951. All four
observed gross returns were below their conditional ceilings. The actual
gross vs ceiling USDC were −0.001918 / −0.001830, −0.002260 / −0.002171,
−1.062826 / −0.182932, and −1.102735 / −0.217049. This check uses existing
historical observations, not a new request or realized return.

Each source reader verifies already retained archived receipts and scope.
The mapper checks the exact normalized header, closed ordered token and
pool chain, raw chained leg amounts, and returned-minus-principal gross
for complete quotes. Unknown outputs stay null. Structural collisions with
different actual amounts, unavailable versus quoted, or a bound violation
are explicitly conflicting, not resolved by choosing the best result.
The grouping helper is pure arithmetic and cannot authenticate arbitrary
caller input. Only the no-argument fixed actual replay reads the six
independently verified sources; no runtime imports or provider calls.

Reproduce: `node monitor/direct-evidence-ledger.mjs`; test:
`node --test monitor/test/direct-evidence-ledger.test.mjs`.
The fixed retrospective plan SHA-256 is
`3e166ab1a2ab5b210ee853f9181189aa496362cbff794121de42ca13a25165b8`;
result gzip `e1f825c0f4eed594cd6cb9f910aa3c65c27c024bc89f566c3e4dc476664abf25`,
decoded `d0dc2f0291cad0e8c4db410ed62e3a660c4b3de6ea4a2d77ea52b4710f267bf2`.
No current price, loan or gas cost, wallet, signing, transaction, execution,
or potential profitable trade is established from this reconciliation.

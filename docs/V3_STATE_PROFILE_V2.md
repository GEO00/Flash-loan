# Offline V3 state profile V2 (research contract)

This is a validation seam, not a transport or a new execution lane. Frozen V1 declarations, archives, collectors, arithmetic and ABI decoders remain unchanged. All profiles are historical and return `executable:false` and `currentVerified:false`.

## Minimum reviewed profile

- Version, immutable profile ID, chain/provider, origin type and exact-hash block rule.
- Ordered concrete header identities with parent hash and timestamp. Declare whether consecutive or fixed sparse.
- Two token identities in contract order and precision checked against the existing Base/market registry.
- Per-pool venue, pool/factory/lens address, fee, spacing, observed pool/lens runtime keccak, anchor tick and contiguous bitmap-word scope; identity-only preflight has no words.
- AAVE reference, fixed pace/read/response/time bounds and zero retries.
- SHA-256 of declaration, upstream evidence, raw result and independent journal; WETH state also binds its predecessor preflight artifact.

The catalog's rows are review-owned observations, not caller permissions. A new pair/venue/fee or cohort requires an independently inspected registry/catalog addition and new fixtures. The function generates an exact ordered direct-read plan with fixed ABI selectors and arguments including exact block hash, no arbitrary calls. A future transport should enforce *both* the plan position and a monotonic pacing deadline, and stop on first mismatch. Do not route current execution through this code.

## Validation and boundaries

`validateV3StateProfile` checks the reviewed declaration, precision, scope, bitmap and cap. `validateV3StateArchive` accepts exact **raw bytes**, checks digests, canonical headers, runtime receipts, journal order/identity/timing and snapshot scope. Existing collectors/replay retain responsibility for result ABI decode, bitmap integrity, arithmetic and actual quote/delta comparisons. This module does not infer source bytecode equivalence, provider completeness, current state, or admission. Historical evidence remains pinned; do not add a tolerance for recorded failures.

Actual archived profiles: stable state 103 reads (500ms minimum); WETH preflight 27 reads (499ms observed at request 20); WETH independent state 77 reads (500ms minimum). The WETH state's own pacing passed but its preflight dependency did not, so strict pacing stays false. This is a separate provenance/timing classification from numerically matching getter state. No new RPC calls.

Run `node --test monitor/test/v3-state-profile.test.mjs` for actual archived reconstruction, existing offline replay parity and explicitly experimental mutation tests for unknown profile, cross-pair scope, token precision, pool/venue/fee, runtime/source/pacing/time/bitmap changes, and malformed/cross-archive origin.

Additional reviewed entries `dual_weth_preflight_v2` (27) and
`dual_weth_historical_v2` (77) bind the first nonempty selected
dual-subscription exact-log cohort. Both strict 520 ms minimum
gaps passed, distinct from the previous WETH pace exception. Total
five reviewed direct-state profiles reconstruct 311 actual reads.
The profile still performs no network or quote execution.

The fixed event-selected WETH/native USDC fee500 state lane adds
`fee500_weth_preflight_v2` and `fee500_weth_historical_v2` (27+39
direct reads), scoped only to both reviewed 500-pip pools at
77,474,371. Strict pace and raw replay passed; observed spacing 10,
words [-81,-80,-79] frozen from preflight. Total seven reviewed
profiles reconstruct 377 historical reads. Local 500 fee arithmetic
is a separate versioned experimental test, not implicit scope approval.

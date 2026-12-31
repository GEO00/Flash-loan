# Shock-triggered exact parent/event quote design — offline preview

The fixed historical study tests whether an observed large native-USDC signed swap delta precedes a newly positive historical direct-view gross dislocation relative to its exact parent. Trigger selection precedes pricing and belongs to a separate stream and independent reconciliation workflow. This module cannot authorize acquisition, claim causal proof, infer current profitability, or create an executable candidate.

## Scope and denominator

The proposal freezes 14 native-USDC V3 pool identities in four groups: WETH (4), cbBTC (4), EURC (4), USDbC (2), including the previously reverted EURC view identities. The code cross-checks address/venue/tier/token/factory bindings against frozen prior V3 market scope, EURC direct declaration and USDbC state declaration. These are prior-scope references, not current registration/runtime guarantees. Actual metadata must be independently rechecked at each exact parent/event hash.

planShockQuotePreview({selection,sourceType}) accepts only synthetic_trigger_fixture or provisional_stream_preview; it never outputs a wire request or actual quote manifest. It requires at most two distinct chronological selected event heads, pool identity, method and qualifying native-USDC signed raw delta at least 1,000,000,000 in absolute magnitude, transaction/log identity, and exact normalized parent link if available. Stream order/removals/completeness and raw header/receipt validity remain upstream responsibilities. Previously selected but removed/withheld or missing-parent anchors keep their original group denominator; no replacement by a favorable later block. No trigger means zero planned rows and no quote reads.

A trigger pool in group size n has exactly 2(n−1) ordered distinct cycles touching it, first or second. Both fixed raw principal sizes ($10, $1,000) appear on both parent/event phases and every ordered route. At most two 4-pool anchors gives 48 observations and 24 paired paths.

For n=4, fixed identity and recheck cap per head is 33 (2 headers + 2 token decimals + 1 Aave premium reference + 4 registrations + 4 pool code reads + 4 factory/quoter runtime reads + 16 pool identity/fee getters); maximum direct quote views are 20 (4 first-leg and 6 second-leg per size ×2). For n=2, 21 fixed and 8 view reads/head. Maximum overall origin budget is 1 shared chain + 4×(33+20) + 2 exact event-log reads = **215**, requested delay 525ms, observed minimum 520ms. Count overlapping parent/event observations separately for the conservative cap; a future receipt cache may reuse only identical block hash/pool/direction/raw-input views. No arbitrary retry, substitute pool or economically selected truncation.

## Synthetic paired comparison

compareSyntheticShockQuotes({selection,quotes,feeReferences,sourceType:'synthetic_quote_fixture'}) rebuilds the planned denominator, validates exact row phase and head, ordered pool path/tier/venue/token directions, exact raw chained inputs and returned amount. Duplicate conflicting same-block exact leg keys are rejected. Missing or unavailable rows remain explicitly unobserved/unavailable, not zero.

For matched parent and event quotes it compares gross raw USDC, with optional per-head synthetic Aave premium reference and separate **illustrative** 0.05 USDC gas reserve. Fee arithmetic uses the conservative integer ceiling of principal × premium bps / 10,000. Before/after deltas or transition to positive are unknown (null) unless both values exist; no new-positive claim from a missing baseline. Actual loan availability and execution gas are always unknown. This module only accepts labeled synthetic quote fixtures, not actual quotes or provider/caller-attested receipts.

## Required future independently verified adapter

Actual quote manifests remain unavailable until a sealed, independently replayed stream source identifies the first two qualifying observed block hashes, with removal/conflict checks, plus independent exact parent/event canonical header and exact-hash address-filtered log receipt replay reconciling selected trigger identities and semantics. This must bind raw stream and independent reconciliation archive SHA-256, distinguish stream incompleteness/provider overlap from proof, and preserve all withheld anchors. Actual quote acquisition remains a separate approval-gated read-only workflow with fixed metadata/runtime/source and exact QuoterV2 ABI validation on every quote, exact consumed-input and output-price guard policy, no wallet/trade. A future adapter should reuse deterministic denominator and paired arithmetic only after independently validated receipt admission, rather than relabel synthetic inputs as observations.

## Reproduce

    node --test monitor/test/v3-shock-quote-scope-v1.test.mjs

Four synthetic tests passed: maximum and smaller group budgets, full path count, missing/removed anchor retention, exact parent link/threshold/identity/ordering restrictions, cost scenario separation, missing baseline, unavailable legs, chaining and duplicate receipt conflict. No provider, credentials, trading, or canonical edits.

| File | SHA-256 |
|---|---|
| monitor/v3-shock-quote-scope-v1.mjs | 2f1c16bdeda85a129f93deb1b7a23bc0412cefac487ccc14861599bd7eada0f0 |
| monitor/test/v3-shock-quote-scope-v1.test.mjs | 87810b2d8ef6dc6a35efba846ada96a94c24dfac810ac9ae1d9e05501a5a9f00 |

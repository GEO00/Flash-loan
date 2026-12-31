# Historical shock transaction receipt verification

## Predeclared scope and actual evidence

This follows the two exact reconciled shock blocks in
[V3_SHOCK_TRANSACTION_BOUNDARIES_RESEARCH.md](V3_SHOCK_TRANSACTION_BOUNDARIES_RESEARCH.md).
One bounded historical acquisition, not a live monitor or a trade:
chain ID, four parent/event headers before receipt reads and four after,
and the eight original transaction hashes. All requests were
predeclared; no fallback, retry, new transaction selection or new quote.

- Source: `monitor/v3-shock-transaction-receipts.mjs`
  SHA-256 `7fe45e2639e4c46974cd7191440993d2463102e235cc78aee52954f833794cf0`.
- Declaration: `docs/evidence/base-2026-12-31-v3-shock-transaction-receipts-declaration.json`
  SHA-256 `68a1f6d6bc027489be23d7975ac3806fc6f03081186ea5bb13799758cee70978`.
- Result gzip SHA-256 `3f0716ca1317ed9321f8ce379ea05d8192e571e7acaa93984b3468520111c147`;
  decoded SHA-256 `57a4d6c2aa6646750e6fe0e551145fb81311433570a8204355196906367678a6`.
- Separate journal gzip SHA-256 `1255e915bf0813e8795ea6195346a5597b48c73042c7a817778430f3cf31e2e1`;
  decoded SHA-256 `2b93fec0f6f6e58797f127fb03ba30dd3191fa1ab549c76e507456edd118acd4`.

The single authorized read-only collection completed all **17/17** requests
in **14.817 s** with minimum observed spacing **526 ms**. Both parent/event
canonical header pairs rechecked. All **8/8** receipt identities and
status were consistent with the original historically observed logs.
Each returned three full receipt logs and exactly one of the original
watched Swap logs: 24 returned logs total, 8 exact scoped matches. The
collector checks canonical header hash reconstruction, receipt identity and
contiguous log indexes, raw scoped log equality and internally recomputed
receipt bloom. These establish provider-reported receipt agreement only.

Replay locally (no network):

```sh
node --test monitor/test/v3-shock-transaction-receipts*.test.mjs
```

The fixture suite covers missing/malformed receipts, incorrect bloom,
duplicate indexes, scope changes, canonical recheck failure and
tampered journal timing. The additional actual-evidence test pins both
compressed and decoded evidence digests, checks the external denominator,
and replay-validates the archived journal separately.

## Limits and next proof

The scopes are selected eight transactions, not all block receipts.
A receipt bloom is not a cryptographic proof of inclusion or completeness.
No proof of either block's receipts root, both blocks' complete event set,
intermediate storage state, exact input pricing across pools, or a
profitable opportunity is established. The original historical direct
before/after data remains negative. This new evidence adds no positive
quote or ability to trade; no signing, funds, transaction submission,
state override, or order insertion.

Two independent supplementary replays strengthen internal consistency
without changing the frozen collector or its evidence. The bloom/index
verifier reproduces both header blooms, confirms the eight receipt blooms
are subsets, and matches each sampled transaction hash at its reported
index. Four archived header observations per block agree on the ordered
reported hash lists (210 and 167 total, 3 and 5 sampled). A header's
committed transaction root does not by itself prove that reported list;
no transaction trie was reconstructed. See
`monitor/v3-shock-receipt-supplement.mjs` and
`docs/evidence/base-2026-12-31-v3-shock-receipt-supplement.json`.

The transfer parity verifier checks canonical event ABI words and topics,
the expected two tokens and exact pool-side transfer directions.
All 16 non-Swap logs in the sampled receipts were Transfer events;
all eight two-token signed Swap deltas equal the corresponding emitted
pool-side transfer amounts. This is consistency of emitted claims,
not independently observed balance transitions, and the Swap sender,
transfer payer and recipient are not interchangeable identities.
See `monitor/v3-shock-receipt-transfer-parity.mjs`.

```sh
node --test monitor/test/v3-shock-receipt-{supplement,transfer-parity}.test.mjs
```

# Supplemental historical provider receipt consistency

This offline verification replays the original sealed eight-transaction receipt cohort and prior exact shock header/log reconciliation, then adds two consistency checks that the immutable original receipt collector did not perform:

1. Recompute each selected receipt's bloom from all receipt log addresses and topics; require equality to its reported receipt bloom and require every such set bit to occur in the exact event header's committed logsBloom.
2. Require the receipt's reported transaction index to point at its exact hash in the provider-returned ordered block transaction hash list. Compare the entire reported list across four retained canonical header observations (pre/post from exact trigger reconciliation and pre/post from receipt cohort), all reconstructing the same header hash.

All eight selected receipts passed both checks. The first block 77,511,951 reports 210 transaction hashes, of which the three selected receipt transactions are checked; the second block 77,511,964 reports 167 hashes, of which five selected receipts are checked. All four provider-reported ordered lists agree per block. No mismatches or withheld rows. This samples 8 of 377 reported transaction positions; it is neither full-block transaction/receipt evidence nor a complete coverage estimate.

## Why this is not a trie-root or complete event proof

The block header hash commits the transactionsRoot and receiptsRoot and the logsBloom; returning a transaction hash array alongside the header does not itself prove that array reconstructs the transactionsRoot. The bloom is a probabilistic membership structure: a missing bit disproves membership in a valid committed bloom, but a positive match or subset does not establish exact inclusion. A sampled receipt and its internally consistent bloom do not independently reconstruct the receiptsRoot. This experiment only establishes agreement across provider-observed fields, not consensus or complete receipt coverage. It does not establish that unselected transactions contain no watched logs, that transaction execution state is known, or that a trade was profitable.

A synthetic mutation deliberately changes an unrelated hash in the returned transaction list while keeping the header fields and selected index/hash unchanged; the selected-transaction helper still matches, demonstrating the absence of full transactionsRoot proof. The actual adapter additionally checks all four lists agree. Another synthetic mutation adds a log whose bloom requires a bit missing from the header; the internally recomputed receipt bloom is rejected by the subset check. Changed selected index/hash and changed header bloom are also rejected.

A future separately reviewed completeness experiment would need every exact-block receipt, the correct Base/OP Stack fork-specific canonical typed receipt encoding (including deposit receipt fields where applicable), a reconstructed Merkle-Patricia receipt trie keyed by RLP transaction index, and a match to the exact header receiptsRoot. A transaction membership proof additionally needs the canonical ordered raw transaction bytes and matching transactionsRoot or an independently verified transaction inclusion proof. Verify all receipt/log indices and block-level bloom against the committed header, and separately establish header/consensus provenance as required. Do not infer completeness from these sampled receipts, make state-execution claims, or substitute a provider's aggregate receipt enumeration for a verified trie root.

## Reproduce

    node --test monitor/test/v3-shock-receipt-supplement.test.mjs
    node monitor/v3-shock-receipt-supplement.mjs

Three tests passed, two synthetic mutation tests and one sealed actual replay. The sealed source transaction receipts, separate receipt journal and earlier header/log journal were digest-checked before input. No provider requests, canonical edits, quote, wallet, transaction or execution.

| File | SHA-256 |
|---|---|
| monitor/v3-shock-receipt-supplement.mjs | 361829904e28d8f182e7897ed0fb24c48525a5c277cdd26ed15cc0bd7e8d447c |
| monitor/test/v3-shock-receipt-supplement.test.mjs | fc588962f662e3b99f0a387653766de2784bfbe46c6fa36913f6718535b9c3d7 |
| docs/evidence/base-2026-12-31-v3-shock-receipt-supplement.json | 157190cbeffc0750ddb6608e5df96783a55a441075e00ad678ce65bb0a7523c4 |

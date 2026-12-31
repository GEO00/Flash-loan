# Curve NG published-role source/runtime audit

Five fixed published Curve NG roles observed during Stage A at historical Base block 77486951 were checked against public source-verification endpoints. No additional chain RPC, arbitrary discovered-pool read, quote, signing or transaction. No reference source files or large raw verifier artifacts vendored: the factual audit and optional local verifier retain hashes, source IDs, signatures and observed limitations.

## Exact runtime comparison

| Role | Stage A runtime bytes | Public verifier result | Comparison |
|---|---:|---|---|
| Factory | 14,084 | Sourcify match 58748181 | Verifier recompiled and stored runtime bytes both exactly equal actual Stage A raw runtime; 0 transforms. |
| Views | 12,469 | Sourcify match 37781447 | Same, 0 transforms. |
| Math | 2,920 | Sourcify match 34005458 | Same, 0 transforms. |
| Plain implementation | 24,540 | Sourcify HTTP404 null match; Blockscout HTTP403 | Deployed source/runtime verifier evidence unavailable. Historical code observation only. |
| Meta implementation | 23,716 | Sourcify HTTP404 null match; Blockscout HTTP403 | Same. No repeat or workaround for the access failure. |

The first three verifier records are Vyper 0.3.10+commit.91361694, classification match, not exact_match, and their metadata field is null. Public source-content responses for those three returned HTTP200 at identical match IDs. The independent raw historical bytes match the verifier's stored/recompiled bytes; this is not our own compiler rebuild, exact pinned source equivalence or proof that any discovered pool uses a published implementation.

## Pinned official source comparison

Official [Curve StableSwap-NG repository revision 3332cd4](https://github.com/curvefi/stableswap-ng/tree/3332cd44656ec64b3c048885e1dd71955254b262). The repo factory file git blob matches the already frozen Stage A source reference. All five corresponding official source files were available, but only three have corroborating public verifier source content. None of the three is byte-identical to its pinned official file:

- Factory and math: verifier source uses Paris EVM target pragma; official pinned source uses Shanghai. Verifier content also omits the final LF. All other text equals exactly. The compiler target difference matters; do not treat the official pinned file as the exact deployed compilation input.
- Views: only missing final LF, otherwise exact text equality. Preserve byte distinction.
- Plain and meta: official source facts only; no verifier source obtained and no match to observed runtime established.

Selected factory discovery/membership/asset-type/implementation/coin/balance/decimal signature facts agree between its verified content and official source. Views' get_dy and dynamic fee views/math helper signatures agree; math's invariant helper declarations agree. Plain/meta source-level output/underlying-coin/rates/fee signatures are recorded without deployed-source attribution. The audit records exact source-content SHA-256/Keccak, official source hashes and links, differences, compiler and match IDs, HTTP response hashes and exact Stage A raw code receipt identities.

Neither the positive verifier matches nor a registry lookup attests pool membership, actual implementation, asset type, rate oracle state, precision, balances, dynamic fee, transfer behavior or consumed input. Those must be separately verified. Stage B remains identity/configuration only; no pricing or quote admission from this evidence. No external target expansion.

## Reproducible audit

    node --test monitor/test/curve-ng-verified-source-reference.test.mjs
    node monitor/curve-ng-verified-source-reference.mjs /path/to/separately-obtained-reference-files

Sealed factual reference: docs/evidence/base-2026-12-31-curve-ng-verified-source-reference.json, SHA-256 069960b57eb1d5f00a4caa6dc54184b37c97bd1be1c34ffb0ed6ae3b22a46284. Optional actual local raw reference test via FLASH_CURVE_VERIFIER_REFERENCE_DIR reproduced the exact audit; three tests passed including source-delta guards and the actual public metadata/source checks. No new chain acquisition or production eligibility.

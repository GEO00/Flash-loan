# Curve NG four installed standard USDC/USDbC source/runtime audit

The prior Stage A plain blueprint address could not be tied to verified deployed source through its own Sourcify record (HTTP404). This separate audit checks only the four exact installed standard pair addresses already observed in B1 at historical Base block 77486951. All four exact-address public Sourcify metadata and source-content requests returned HTTP200. No discovered-pool chain query, new provider call, quote, execution or external target expansion. No reference source copied into the repository.

| Fixed B1 index | Pool | Sourcify match ID |
|---:|---|---:|
| 0 | 0xd4e59bfd7bce4a5bc1ee12ea930c7495831d6aef | 37476361 |
| 1 | 0x3a38e9b0b5cb034de01d5298fc2ed2d793c0c36f | 38375569 |
| 2 | 0x1ab35116c3fa0b2f507d8c8c3261d42683c1e31e | 40273980 |
| 3 | 0xbc3705b2bfd42d38e8fa2c8efdc3fdda645c3b2a | 36032905 |

## Exact runtime construction evidence

All four verifier records label runtime match, not exact_match, and Vyper 0.3.10+commit.91361694. All four have identical 21,905-byte recompiled prefix and one immutable insertion at the end, 2,144 bytes (67 words). Independently reconstructing the insertion reproduces the verifier stored and actual B1 historical raw runtime bytes for all four, each 24,049 bytes. This is not an independent compiler build.

The common prefix occurs exactly once in the actual archived Stage A plain blueprint runtime (24,540 bytes), at offset 2,600, prefix SHA ebf4d8210a85f8e75d802f64a764a33cd3be523866dfb9b7aa0767029e64b790. The blueprint starts EIP-5202 marker fe7100 and the separately verified factory source uses create_from_blueprint with code_offset=3. All 147 byte positions varying among the four installed runtimes are inside their immutable suffixes. The candidate source declaration ordering and actual suffix fields agree with B1 ordered tokens, factory, coin count 2, standard type flags 0, no rebasing flag, rate multipliers 1e30 for six-decimal tokens, zero rate-oracle words and cached chain ID 8453. These limited immutable fields are cross-checked, not a full constructor replay, complete immutable layout or dynamic-state proof.

## Source evidence and limits

All four verifier source content records are exactly identical (62,009 bytes SHA 6265b9f8838509153971c374e01955eb552c1e47b33302e2585da3efee7c4b10). The pinned official Curve repo revision 3332cd44656ec64b3c048885e1dd71955254b262 differs only in compiler target pragma (verifier Paris vs pinned Shanghai) and final LF. Selected transfer-in, stored-rate, dynamic-fee, exchange/get_dy and immutable declaration facts agree. The compiler pragma difference is material to build equivalence. These source/metadata/runtime matches are stronger than an assumed generic blueprint source, but do not establish independently compiled source equivalence, exact input consumption, effective fee, token transfer behavior, current liquidity, or execution eligibility. The source audit is not a justification to quote dust/zero reserve pools; B2 reserve evidence is separate.

The exact prior verified factory source uses a symmetric XOR of coin addresses as key into a fixed 2^32-entry address array; the count is private and inserts append at observed count. Plain pools register each unordered contained pair, while metapool registration includes the metacoin against underlying base coins or base LP. Distinct pairs can theoretically collide in an XOR key. Indexes 4–11 are in-range for a separately scoped next query, with every planned slot preserved; no early truncation or exhaustive market claim. New returned addresses need membership and wrapped-versus-underlying/asset-type qualification before any pricing. No authorization or new origin request implied.

## Offline replay

    node --test monitor/test/curve-ng-standard-pool-source-reference.test.mjs
    node monitor/curve-ng-standard-pool-source-reference.mjs /path/to/pool-reference-files /path/to/earlier-factory-reference-files

Factual reference SHA 55d079fdf0dc9fd5153142ca3b5ff187d40aa196cc5623f6d10a48b73abce0e0 (docs/evidence/base-2026-12-31-curve-ng-standard-pool-source-reference.json). Records raw public response hashes, exact receipt identities, source URLs/checks, compiled-prefix and immutable suffix hashes, and bounded pagination source facts. Three focused tests passed with actual local temporary public reference bytes, including sealed B1 prefix/suffix audit and rejection of malformed immutable insertions. Default tests require no raw public reference downloads. No source copying or actual provider activity from this audit.

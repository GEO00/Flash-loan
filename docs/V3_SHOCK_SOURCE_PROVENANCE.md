# Four-pool public compiler provenance audit (historical research)

No blockchain provider or transaction calls were made. Eight read-only public Sourcify repository lookups (`compilation,runtimeBytecode` and `metadata` per fixed address) and two official public Git source byte streams were inspected. Source files were streamed solely to compute Git blob SHA-1 and Keccak-256, not saved or copied. Web search could not open the JSON endpoints, but direct bounded HTTPS GET of public verification artifacts succeeded. The immutable compressed package contains exact per-response bytes (runtime/metadata, no source contents), not an executable project. No source recompilation was run; local installed compiler remains 0.8.26, not the documented 0.7.6 version.

## Result

All four public Sourcify records are `match`, not `exact_match`, for the exact Base chain/address. Compiler 0.7.6+commit.7338295f, Solidity, Istanbul, no link libraries, `metadata.bytecodeHash: none`; Uni optimizer enabled/800 runs, Pancake enabled/400. The compiler auxiliary trailer encodes solc 0.7.6 but contains **no metadata content hash**, so no original-source byte-for-byte commitment from deployed metadata. Each metadata contains 31 source hashes and URL/license references, no source content. The main audited source hash from official Git bytes exactly equals that listed in both tier metadata per venue:

- Uniswap Git blob `9e0982127248a69e3bf054049c7db966497793f9`, Keccak `0x9c9de173b1401976e47a62b4049a51ee97d4928b5d2fb571c7f40fc464276bcf`.
- Pancake Git blob `537d45654c76637941c37d12d3240ca23e2809c0`, Keccak `0x8a0b7429eb7b946c540a5984b9ed60c4b1d30ab740eefa131c1df471e2aef99e`.

For each of four pools independently, the Sourcify stored recompiled runtime was patched **only** at reported immutable references, verifying every identity/offset/length 1:1, bounds, nonoverlap, zero placeholders, factory/token/fee/tick spacing/max-liquidity immutable values, no linked libraries or metadata replacement, and exact auxiliary trailer. The resulting bytes match the stored public on-chain runtime and all four prior exact historical code receipts per pool, **16/16** full byte matches. Historical direct quote archive and separate journal are SHA-verified and replayed first; no canonical source was modified.

| Pool | Runtime bytes | Immutable locations | Exact historical code byte matches | Keccak |
|---|---:|---:|---:|---|
| Uni 100 | 22,142 | 27 | 4/4 | `0xc4cf5547246c44150ee6b531697f4b80171a18ce116dcffd894d91ad81d7ad1d` |
| Uni 500 | 22,142 | 27 | 4/4 | `0xcd06f61c6db6a1d8317548aaaa0aa83254624aec741534c51815810e977587ae` |
| Pancake 100 | 22,962 | 34 | 4/4 | `0xa7148c289366d3a41d1761f623df1fd29d317f03d0377023fd58d49942043e60` |
| Pancake 500 | 22,962 | 34 | 4/4 | `0x210d5c4061543ec6140d41c4a43f859840382fb0a8f9be34e710bfd55c13a73e` |

A linear disassembly of executable-byte portion only (skip PUSH data, exclude exact compiler auxiliary trailer) finds 58 SSTORE instructions in Uni runtime, 64 Pancake, no DELEGATECALL/CALLCODE/SELFDESTRUCT/CREATE/CREATE2 opcode in either. This is a useful absence check, not a formal control-flow, storage-slot, external call or reachability proof.

**Conclusion:** this is stronger than mere runtime fingerprint similarity: stored verified compilation output with known immutables matches exact historical bytecode, and the main hash of the audited official writer code matches its metadata. Nevertheless the compilation output is a third-party stored artifact, not independently locally reproduced. The absence of an embedded metadata hash means Sourcify's partial `match` cannot prove the precise original source text by itself; all 31 dependency source contents and exact compiler build/source-map/callpaths have not been independently audited. `sourceBytecodeEquivalence=false` and `writerInvariantVerified=false` remain conservative. A narrow independent getter endpoint comparison can proceed only if separately authorized and still labels event-derived inference conditional; do not assert exact transaction-boundary state, silent carry-forward or quote eligibility. Full-state/transaction-body proof remains unavailable. No price or economic decision is derived here.

## Artifacts and replay

- `docs/evidence/base-2026-12-31-v3-shock-sourcify-artifacts.json.gz`: gzip SHA `a65dd50e4af357dfc96dc45620aed0bbd5b73befc0549e718fe89b6c1f9b1dec`; decoded exact SHA `bb23aa1efd6f9d6cdea0ba632f86f5d57991af3a4254161fafded29452d5c39b` (990557 bytes). Includes eight bounded base64 exact raw public response records and per-response digests, official source hash observations without source contents. Public bytecode/metadata only.
- `monitor/v3-shock-source-provenance.mjs`: offline comparison, strict scope and digest checks. `node monitor/v3-shock-source-provenance.mjs --replay` regenerates `docs/evidence/base-2026-12-31-v3-shock-sourcify-provenance.json` after full sealed original direct replay.
- `node --test monitor/test/v3-shock-source-provenance.test.mjs`: two tests pass, including nine mutations (wrong main source hash, compiler settings, immutable offset/reason/value/count, historical receipt count/bytes, main-source blob) withheld. No network in replay or tests.

Primary sources: [Sourcify API lookup](https://docs.sourcify.dev/docs/api/), [exact vs partial matches and metadata](https://docs.sourcify.dev/docs/exact-match-vs-match/), [immutable transforms](https://docs.sourcify.dev/docs/immutables/), [official Uniswap pool blob](https://api.github.com/repos/Uniswap/v3-core/git/blobs/9e0982127248a69e3bf054049c7db966497793f9), [official Pancake pool blob](https://api.github.com/repos/pancakeswap/pancake-v3-contracts/git/blobs/537d45654c76637941c37d12d3240ca23e2809c0). Public lookup URLs for each exact address and field group are retained in the artifact. No source-code files copied or included.

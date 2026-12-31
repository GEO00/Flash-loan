# Second broad-census candidate: public ALTBC source review

**Scope:** existing ten-block receipt archive and three bounded public Sourcify HTTPS GETs only. No historical RPC, signing, transaction replay, trade, profit or execution claim. This is separate from the first candidate's AXIS/V4 investigation.

Candidate: Base 77428677/index 39, tx `0x84574edf88403492badaffbd6ae8f426baa30f93dd610d251ae053b608673e86`. Its original raw financing flow closes exactly; forwarded residual is 17,446 USDC-address raw units, not independently established profit.

## Independent source identity

Both previously unrecognized emitters have publicly matched `src/amm/ALTBCPool.sol:ALTBCPool` (Adjustable Linear TBC Pool), compiled with solc 0.8.24 + commit e11b9ed9. Both static reports classify them as non-proxy and have the same 33 source hashes. For each, every fetched source's Keccak matched metadata; applying 54 immutable, one library-link and one CBOR replacement to Sourcify's recompiled runtime produced byte-exact equality to its reported on-chain runtime. This verifies internal consistency of the **static current** source record, not historical code.

| Emitter | Sourcify match ID | Static runtime bytes | Keccak |
|---|---:|---:|---|
| [0x8f90…a177](https://sourcify.dev/server/v2/contract/8453/0x8f905f09c0c1982b7149f35e1d23bd649a65a177?fields=all) | 62660370 | 23,866 | `0xd7b687abaa19df885f936122a065134f4d1e8652ac07e12ab445fb3365050d0c` |
| [0x423a…dcf7](https://sourcify.dev/server/v2/contract/8453/0x423a5755a53055d414dee96a286df06215fadcf7?fields=all) | 62577000 | 23,866 | `0xea68b7d607a05e880c339a5ddcdb0205e13822c08b5be7fb3ffbfb3d9b609271` |

Static immutables: X = WETH (`0x4200000000000000000000000000000000000006`), Y = native USDC address (`0x833589fcd6edb6e08f4c7c32d4f71b54bda02913`), common LP-token contract `0x245d352067e2a06fcdc8f8b63a0c330b2a713c70`, Y decimal difference 12. First pool inactive/active LP IDs 599/600; second 611/612. These IDs are not fee tiers. No factory getter is exposed by this pool ABI; no factory membership claim is made. Static deployment metadata is included in the manifest and is not a historical deployment proof.

The common linked Ln library address is `0xa0e135f0ea5ca04b51926cce4d43ed82d2514260`. Its independent [Sourcify address lookup](https://sourcify.dev/server/v2/contract/8453/0xa0e135f0ea5ca04b51926cce4d43ed82d2514260?fields=all) returned HTTP 404; its source appears in both pool metadata bundles (hash in manifest), but actual linked runtime is not independently verified. LP-token behavior is also not verified. No source copying: core source is BUSL-1.1; consult license before reuse or derived implementation.

## Actual receipt layout, interpreted against static ABI

The fixed archived receipt contains the previously unknown topic `0xfcfa612587d1091cc6d8ce39878a7e6e8742c856865fc9d64db3e1a2f1ab52ef`, which is the independently hashed signature `Swap(address,uint256,uint256,uint256,address)`. Five non-indexed fields: tokenIn, amountIn, amountOut, minOut, recipient. The corresponding raw transfers corroborate the fields; still no historical runtime proof.

| Emitter | Log | WETH-address in (raw) | USDC-address out (raw) | Companion fee event (LP, protocol) |
|---|---|---:|---:|---|
| 0x8f90…a177 | 0x48 | 54,170,423,775,901,593 | 86,458,727 | 0, 0 |
| 0x423a…dcf7 | 0x4d | 233,271,273,367,671,523 | 372,316,014 | 0, 0 |

Returning amounts total 458,774,741 raw USDC units, from raw WETH total 287,441,697,143,573,116. Two preceding WETH-address transfer outputs 114,155,927,815,168,872 and 173,285,769,328,404,244 sum exactly to the two returning inputs. Corresponding USDC-address outflows 182,190,850 and 276,566,445 sum 458,757,295; difference 17,446. The minimum-out field is 1 for both observations; this is evidence of the actual event's parameter, not a recommended slippage policy. Neither zero fee events nor static configuration establish fees at other blocks. Curve-state event follows each swap and contains seven packed-float curve values plus updated X; it is **post-swap** observed data, never quote input for that same event.

## Direct view path and exact contract boundaries

- `simSwap(address,uint256)` selector `0x296fbd20`: public view, inputs tokenIn and exact raw amountIn, outputs (amountOut, lpFeeAmount, protocolFeeAmount), all uint256. Returned output already accounts for both fees. Both fee components are denominated in Y. `simSwapReversed(address,uint256)` selector `0x86b81d48` returns requested exact-out input plus fee components; do not assume algebraic reversal exactly rounds.
- Source computes each nonzero exact-in fee as integer floor(quantityY * fee / 10,000) + 1; even exact divisibility gets +1. Y-in charges fees before curve calculation and normalizes decimals. X-in calculates Y output, normalizes it, then deducts fees. Both directions use packed-floating curve arithmetic, X bounds, conversions and linked dependencies. Standard constant-product/V3 math is not applicable.
- Public `swap(address,uint256,uint256,address,uint256)` has no signature or caller allowlist in the reviewed source. It requires unpaused state, expiry at least current block timestamp, nonzero minimum out, sufficient ERC20 allowance/balance, valid token and feasible curve/liquidity; swap also uses actual LP-token state and transfers. Owner can pause and alter LP/protocol fee policy subject to source bounds. A public view path is not proof of permissionless settlement or independent token safety.
- `getFeeInfo()` returns LP fee, protocol fee, collector, proposed collector and collected protocol fees; `getPoolConstants()` returns native decimals, full native token, fee denominator, max protocol and LP fee. `paused()`, `xToken()`, `yToken()`, `lpToken()`, `tbc()` and `x()` expose configuration and curve state. No reuse of a third party's signed quote is needed to call this static view ABI.

## Proposed historical read-only study (not run)

Fixed independent stage, 57 reads maximum. Parent 77428676 / `0x262870fd925eddbf72fb91426f0260b807b37f4ad3bffd070bc330290888eaa1`; event-end 77428677 / `0xf2144506b01304fac79e4f82ac10c24dc3d124e41c2e18bff9cbbabacfc621dc`. These anchors are not equivalent to the exact before-index-39 transaction state.

1. One chain check (8453); pre and post full header identity at both exact block numbers, matching archived hashes, linkage and timestamp.
2. At both anchors, code for each fixed pool, fixed library, LP token, WETH and USDC addresses (12 reads). Pool code must match static hashes exactly; identify/archive library and LP runtime without treating a newly observed hash as audited. Withhold source-parity qualification if code mismatch or missing. Token runtime and proxy behavior remain separate tasks.
3. At both anchors, per pool, eight fixed getter calls from above (`xToken`, `yToken`, `lpToken`, `paused`, `getFeeInfo`, `getPoolConstants`, `tbc`, `x`), 32 reads. Require same tokens/LP address as immutable references, canonical ABI, sensible fee bounds and explicit pause state. Preserve raw packed values without invented conversion.
4. Both tokens' `decimals()` at both anchors (four reads) with explicit expected 18/6 and no inferred defaults if unavailable.
5. Four fixed `simSwap` calls (two pools, both anchors) with exactly the observed WETH raw inputs in the table. Require canonical three-uint256 ABI response, exact raw outputs and fees; no retries with different size, route or source and no block-latest fallback. If a verified historical state prevents view quoting, withhold comparison. Parent/event-end quote differences are endpoint comparisons only, and an exact observed-output match would not independently demonstrate exact intra-block prestate or executable route.

The 57-read plan is 1+4+12+32+4+4. Use a separately reviewed, bounded read-only transport and independently pin the manifest before collection. The unknown library runtime, LP-token behavior, actual historical funding/source identity, token transfer behavior, intermediate state, all-in costs and independent execution remain blocking for stronger eligibility. No transaction replay, broadcasts, actual fork execution or profit claim is part of this source-review assignment.

Reproduction: small manifest [base-2026-12-31-second-candidate-static-source-review.json](evidence/base-2026-12-31-second-candidate-static-source-review.json) records the exact source URLs, SHA-256 archive integrity, metadata Keccak values, runtime bytes/Keccak, ABI, transform counts, historical anchor and the original receipt's log data. Raw source bundles remain external to version control.

### Linked-library source reproducibility boundary

Both pool metadata bundles include `lib/liquidity-base/lib/float128/src/Ln.sol` (MIT; transitive dependencies have separate licenses), source Keccak `0xc2dc6aca7e6fe55b21745ba9e029d76dd7c57f98e51e2f3173e4f1349c461b84`. Their standard compiler outputs contain only the selected ALTBCPool contract, not a standalone deployed library artifact. The library-link location establishes an address, not the linked code's contents. At this static checkpoint the available local Solidity compiler is 0.8.26, not exact 0.8.24+commit.e11b9ed9. No approximate compilation was substituted. A separately verified official compiler may produce an independent candidate library runtime fingerprint from the public metadata under exact settings, but the separately deployed library may have been compiled with different settings and must be compared against actual historical code with its self-address relocation handled. A nominal historical view result remains distinct from independently verified source/runtime equivalence, and must not admit execution while that dependency is unresolved.

### Updated exact compiler hypothesis (23:40 UTC)

The official [Solidity Linux binary manifest](https://binaries.soliditylang.org/linux-amd64/list.json) provides 0.8.24+commit.e11b9ed9. The exact binary's SHA-256 and Keccak matched its official list when retrieved, and an independent reviewer confirmed the retained binary digests and version. Both primary pool metadata standard JSON inputs contain identical 33 source contents/settings; every source's Keccak was independently checked. Compiling only Ln with the exact original Cancun/optimizer200/viaIR=false/IPFS metadata settings (only outputSelection changed) produced byte-identical output in repeated runs and independent review. Solidity library deployment patches the library's self-address [in deployed bytecode](https://docs.soliditylang.org/en/v0.8.24/contracts.html#call-protection-for-libraries). The returned runtime has a fixed PUSH20 zero template; only bytes 1–20 were replaced with the statically linked Ln address.

The [local hypothesis manifest](evidence/base-2026-12-31-ln-compiler-hypothesis.json) records the full 12,398-byte candidate runtime SHA-256 `1fea7c9d652145072cdcf8e47887f38a4c97e32b3ad2a6c8b3590affb0917495`, Keccak `0x80d4eb6d6b3107a4bcc9d39c1a787073716511ec915bfcf69300e136fab44bb9`, and the separately delimited 53-byte metadata trailer. Neither repeated local compilation nor pool-source metadata establishes how the separately deployed library was actually compiled. Exact historical full-byte match remains required; a metadata-stripped comparison is explicitly weaker and may not be presented as complete equivalence. No raw source/bytecode distribution or network transaction. Historical nominal view observations remain distinct from execution eligibility even if the hypothesis later matches.

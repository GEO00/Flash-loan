# New Aero CL published dependency source/runtime reference

Offline comparison of three fixed published addresses using public Sourcify metadata and selected pinned Dromos source file bytes. No additional Base/provider RPC, pricing, hook or unknown-address invocation. No restricted source copied into Flash-loan; the local reproducibility audit accepts separately obtained public reference metadata/source bytes and saves factual hashes only.

## Runtime identity

The three public verifier HTTP200 responses returned match classifications, not exact_match. Applying all verifier-declared transformations to their compiled runtime bytes exactly reproduced the verifier's stored runtime. Each resulting byte string exactly matched the independent historical raw Stage B eth_getCode receipt, not just its hash. This is not independent compilation, full source closure, semantic verification or execution clearance.

| Published dependency | Sourcify match ID | Runtime bytes | Replacements | Selected exact source checks |
|---|---:|---:|---|---:|
| CLPool implementation | 56667219 | 24,315 | 16 linked library locations + 1 CBOR | 7/41 |
| DynamicSwapFeeHook | 56641930 | 15,623 | 31 immutable factory locations + 1 CBOR | 5/15 |
| DiscountRegistry | 56639418 | 4,225 | 1 CBOR | 2/13 |

The 31 hook immutable locations bind the already observed CLFactory 0x9cb220581b91b0c83223012fe69688b92ad07a76. The CLPool's 16 library references bind CLPoolNonSwapPath at 0x1ad7a8703ebff81c0d753190938f228672ec7e42. Its separate deployed runtime was not observed or verified; no new target read occurred. This is a remaining dependency closure gap, not a claim of source-bytecode equivalence.

Exact public metadata response SHA-256 (raw bytes, fields runtimeBytecode,compilation,metadata):
- implementation227,663B: 3d531af23b890e17bcc39921b6d83568d854351b30e69d99ebc06ca310e90d36;
- hook144,926B: 4f31e132ec97fbc69787724b9b5152bd279f17833f0a4563167f2040a6e98b96;
- discount44,177B: a1b2e9ef5522ffa2d29a1c2b2f7b8991643c1537365a2a1ec09adb099ba49567.

Runtime Keccak-256 (each independently observed Stage B match):
- implementation: 0x041172c7cbffc45627f9dd52727a0124cd6eeb2b5830ab392df54f71a6948693
- hook: 0x198b45ce022f423a9852526890d236531333e97861078501357e1c72f0eeecbd
- discount: 0x0b972ebfbde67027f54fe4cef10c5c1ec2a2ada1b1f1c532a5b73fd6f0f3b1cf

## Selected source-byte checks

All 13 unique official source downloads matched metadata Keccak; the shared discount interface is compared to both metadata records (14 selected comparisons). CL source repository pinned to [f99f209](https://github.com/dromos-labs/metadex-slipstream-public/tree/f99f2095918cab69eafeffa2c3d0a8762de737b7). Hook/discount source pinned to [2ce1816](https://github.com/dromos-labs/metadex-public/tree/2ce1816b20948c26a2eec52419c9eccac3857136). Exact source URLs, SHA-256, metadata Keccak, local Keccak, licenses and byte lengths are in the sealed [factual reference](evidence/base-2026-12-31-aero-new-cl-source-reference.json), SHA-256 277185d59711840b5bca57ef53497f7bcd91052c1bae728f20dc114df1edd245.

| Metadata target | Selected matching official files | Remaining unexamined |
|---|---|---:|
| CLPool | CLPool, CLPoolNonSwapPath, SwapHookLib, ISwapHook, ICLPoolState, SwapMath, TickMath | 34 |
| DynamicSwapFeeHook | DynamicSwapFeeHook, TransientMevTaxLib, IDiscountRegistry, ISwapHook, IDynamicSwapFeeHook | 10 |
| DiscountRegistry | DiscountRegistry, IDiscountRegistry | 11 |

## Material findings for future quote feasibility

- The published default hook's stateful pre-swap path computes a dynamic fee and may cache it by block and first-transaction context. It adds an external mutable MEV module result and records transient state. Its dynamic component depends on oracle observations and configured scaling/caps. Discounts use the caller, pool and transaction origin. The spacing defaults from Stage B are not the charged fee. The hook's actual configuration, fee cache, MEV module, tape and discount state were not observed here.
- The selected published hook source specifically returns no post-swap fee, but its after-swap path can call the configured CLPoolTape with a gas condition and clears transient accounting. The matched general CL hook dispatch supports a separately charged post-swap amount, so the published-hook behavior cannot be transferred to arbitrary hooks. The observed unknown WETH/USDC spacing100 override was never queried or invoked and remains wholly blocked.
- CLPool swap loop tracks signed amount remaining and amount calculated. Fee/state/transfer semantics and context are not established by the observed slot0/defaults. The existing Metaquoter output tuple discards actual consumed input; directional price limit and positive output alone do not provide independently observed token deltas or amountRemaining=0.
- Before later isolated direct views, review the exact published hook/mutable dependency identities and configuration, verify external linked library dependency where applicable, and separately freeze all allowed read contexts. No arbitrary unknown target expansion. No chainable exact-input or fee-only economic admission until actual consumed input and full fee-context evidence, no standard V3 bound transfer to CL.

## Offline audit commands

    node --test monitor/test/aero-new-cl-source-reference.test.mjs
    node monitor/aero-new-cl-source-reference.mjs /path/to/separately-obtained-reference-files

The local reference directory accepts fixed role metadata JSON files and source-byte files named by the verifier script's documented role/path conventions. The script validates raw metadata SHA before usage, exact replacement offsets/lengths/non-overlap, independent Stage B raw runtime bytes, then selected source hashes. Default tests verify sealed factual audit and synthetic transformation rejection without raw downloads. With FLASH_CL_VERIFIER_REFERENCE_DIR pointing to the actual retained temporary reference bytes, three tests pass, including the exact real metadata/source comparison. No raw reference code/metadata artifacts are added to the repository; no new chain read, pricing or execution admission.

# First-candidate V4 historical parent storage prerequisite

## Status: prepared offline, no acquisition or execution performed by this implementation

This bounded observation is a prerequisite for an independently reviewed local historical experiment, not a settlement test, a transaction-prefix reconstruction, a complete storage proof, a current trading opportunity, or evidence of profit. The parent is Base block 77,428,675 (0x49d77c3), exact hash `0x35b7981f2252d859831bcd44b0f58a16e8720250467d1b1d4a280bd7df93e980`. No repeat attempt, arbitrary new keys, dynamic widening, sign/send or live use is allowed.

The prior independently replayed 40-origin hooked nominal quote archive contains the actual exact parent PoolManager code (Keccak `0x83b2af6e9f3158defc2811cbcb0db71ecf8b2ba2abea39c39e370ac5c6f43eb6`), exact parent header and 1,502,519 raw USDC output for the fixed 19,709,117,344,370,735,360 raw AXIS input. This receipt-verified historical observation differs from a measurement of storage state. No duplicate bytecode read is necessary. Replay pins the existing compressed raw result/journal and manifest, header reconstruction, code hash and static source/layout witness.

## Scope

Exactly eight origins, in this order:

1. chain ID (8453)
2. exact parent header pre
3. manager pool slot0 (mapping slot 6, pool struct offset 0)
4. manager active liquidity (offset 3)
5. bitmap word -1180 (offset 5 mapping)
6. bitmap word -1181 (same mapping)
7. hook poolStartedTimestamp mapping slot 2 (separate address)
8. exact parent header post

All five storage reads use EIP-1898 canonical block-hash tag. The actual preceding V4 event tick -302070 (transaction index 17, log index 34) derives the two immutable words; it is not assumed to be the parent tick. Source and storage key details are in the pinned source-layout witness `docs/evidence/base-2027-01-01-first-candidate-storage-source-witness.json`. Exact source metadata/file digests and layout derivation are retained; raw third-party source is not added to the repository.

The conservative zero-fee gross-input price bound must remain in one active observed word, strictly above the nearest lower initialized boundary or that word edge. Even a potential uninitialized word crossing is withheld rather than request extra keys. Fee and hook checks, slot packing, valid price/tick relationship, active liquidity and exact independent nominal match are required. Unknown parent word, crossing, incompatible fee or hook start, mismatch, malformed replies, partial acquisition or overflow all withhold. Conditional math supplies no all-in return or permissionless settlement verdict. No fee-growth or protocol fee accumulator keys are needed for this narrowly defined storage observation; if later local execution requires them they are a distinct prerequisite governed by source-derived scope. All execution/profit claims remain false.

## Verification

No network was used by the tests. Six targeted tests passed (9.63 seconds): exact eight-origin manifest and mapping keys; synthetic one-word exact math but no admission; conservative rejection variants; malformed/scope rejection; fixture-versus-actual replay and tamper rejection; exact mocked transport and secret echo rejection. No actual parent slot, liquidity, bitmap, hook storage or successful crossing was measured here. In particular, a synthetic match is not chain evidence.

The manifest is immutable:
`f323612db0d552a56cab9ea7783b13dfca3a4b7562ad995adb96410a579f7bbb`
(file `docs/evidence/base-2027-01-01-first-v4-parent-state-manifest.json`).

Local offline verification:
```sh
node --test monitor/test/base-first-v4-parent-state.test.mjs
node monitor/base-first-v4-parent-state-runner.mjs --manifest | sha256sum
```

Only the root authorized operator may consider running the immutable manifest after the USDC historical prerequisite reaches terminal status and independent review clears. Start window 2027-01-01 01:50–02:20 UTC; deadline remains bounded by 240s and window end. Exact command using the already-authorized private environment (do not print credentials):
```sh
node monitor/base-first-v4-parent-state-runner.mjs --run f323612db0d552a56cab9ea7783b13dfca3a4b7562ad995adb96410a579f7bbb
```

Persistent attempt lock survives unsuccessful attempts. The raw sanitized fsynced journal and bounded gzip archives are retained; actual archive replay rejects fixtures and changed digests. A successful observation still must be withheld from later local execution unless `projection.localStoragePathCompatible` is true and all separate source, token, storage and permission gates are met. No local execution is authorized by this document.

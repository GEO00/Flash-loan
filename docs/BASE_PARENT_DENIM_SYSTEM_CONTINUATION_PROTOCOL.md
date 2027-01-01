# Parent Denim source-corrected continuation

**Prepared, fixture-tested, not acquired.** The original 35-origin acquisition remains immutable, with 9 actual origins and a terminal implementation-slot mismatch at origin9. It did not read the bound implementation runtime, remaining storage or native fee accounts, and did not establish readiness. No original archive, request scope, or source implementation has been modified.

The independent official static source witness `base-2027-01-01-l1block-denim-mainnet-source-pins.json` (SHA256 10b61999b66b9d05b03b290127b6470d85e2720ba8cad0a6f47eece1d9ebabae) binds the exact observed 1.8.0 implementation address to the official Base Denim deployment record. Its expected 1,813-byte runtime has SHA256 06059156ed7661b271c5a3c032251a415f070cfdba80dacccdf3a5ba6f02f2e8 and Keccak 0x3828c878b385799d77f7a600108743e04ec8f049bfc778ecd3941c86cf0164bb. The deployment record's 1,845-byte creation payload has a fixed 32-byte constructor; it is not broadcast or reused. This static expectation is **not** observed historical runtime. A separate fixed historical read must match byte count and both complete hashes.

## New immutable origins

The separately frozen 29-origin scope uses:

1. Chain ID 8453.
2. Exact parent block 77,428,675, transaction hashes only, using the original source's strict canonical header reconstruction.
3. Exact same parent L1Block EIP-1967 implementation slot, expecting the original observed word that points to 0x8bde8f549f56d405f07e1aa15df9e1fc69839881.
4. Code read at only that fixed, independently sourced implementation address, canonical parent hash parameter.
5–29. Only the original unrequested remaining origins 11–35: eight L1Block storage words, BaseTime phase word, exact depositor code/nonce/balance, three fee-vault and zero beneficiary code/nonce/balance, final exact parent header.

The 26 original unrequested roles include the replacement bound runtime read; the three preceding reads are explicit rechecks, not a repeat of the old failed acquisition. No dynamic address follows a provider result. Both old and new direct archive/manifest digests and old source hashes must match. The new validator delegates unchanged origin semantics to the original exported fixed validation helper. A complete new archive combines prior validated original roles 1–8, the exact corrected original role9 and the 26 new roles, with both new pre/post headers and explicit rechecks. It preserves the old failure and does not relabel the original 9/35 archive. Source-conditional system deposit arithmetic mirrors the frozen original source; no historical deposit execution, source state trie, actual fee accounting, settlement or trading is established.

Frozen tentative UTC window 2027-01-01 02:35–03:05, **only after independent approval of this new exact manifest and all preceding origins terminal**. 1,200ms delay, minimum 1,190ms from prior completed response, 12s/read, 240s total, 600,000-byte per response, 12MiB journal and 16MiB result. Exact dedicated read-only Alchemy endpoint, permanent attempt marker, shared exclusive market-read lock, no retry, fallback, raw sends, credentials in artifacts, public or local execution. All profit/current/admission flags remain false.

## Reproduce locally, no network

```sh
node --test monitor/test/base-parent-denim-system-continuation.test.mjs
node monitor/base-parent-denim-system-continuation-runner.mjs --manifest
sha256sum docs/evidence/base-2027-01-01-parent-denim-system-continuation-manifest.json
```

Exact manifest SHA256: cdc95426f8b7fb0126eff92d024c5da10b32eda3291f2697d4ee2f1d8b947a08. The six tests pass with original sealed archive, exact static official runtime preimage from separately retained public deployment record, explicitly synthetic newly proposed storage/native responses, rejection of old implementation and altered header/code, fixed transport scope, lock, credential refusal and actual-reader refusal of fixture archives. The external public record fixture may be provided in `DENIM_CONTINUATION_FIXTURE_RECORD` if not present in the adjacent source-review workspace; an absent fixture skips the complete positive fixture, never counts as actual acquisition. The old result remains the authoritative historical failure.

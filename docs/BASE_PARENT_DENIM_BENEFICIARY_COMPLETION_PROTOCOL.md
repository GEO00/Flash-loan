# Final fixed historical parent beneficiary completion

**Prepared and fixture-tested, not acquired.** Both prior actual acquisitions remain immutable and terminal: the original 9/35 stopped at L1Block implementation mismatch; the subsequent 27/29 stopped on the historical zero-address nonce `0x8`, contrary to an incorrect expected nonce-zero assumption. Neither result contained a combined positive projection. The second archive recorded zero-address code empty. No raw state override or account impersonation is permitted.

The new independent retained-source witness `docs/evidence/base-2027-01-01-denim-zero-beneficiary-source-pins.json` SHA256 e1eaf667d346ddb09a277c40e865f9989eef65c60d8e6febf2016bdbda9d3f95 distinguishes a local default beneficiary address from its historical account state. Foundry's source chooses address zero, not nonce zero. Official pinned OP unsigned upgrade-deposit source demonstrates that zero address can be a deposit sender and its nonce may increase; it does **not** reconstruct the history of all eight increments. Native fee credit/touch does not increment nonce under the reviewed local source. The observed historical nonce must be retained exactly at 8, never normalized to zero or accepted merely because it is nonzero.

## Final immutable five-origin read-only scope

1. Chain 8453 recheck.
2. Exact parent block 77,428,675 canonical header, transaction hashes only.
3. Exact zero-address parent nonce recheck, only literal canonical `0x8` accepted.
4. Only previously unrequested continuation origin28: zero-address native balance at the pinned canonical parent hash.
5. Only previously unrequested continuation origin29: exact canonical parent terminal header.

The first three are explicit rechecks; no duplicate old code, storage, other account metadata or alternate dependency. Original role IDs 1,2,33,34,35 correspond to previous continuation IDs 1,2,27,28,29. The new validator delegates unchanged chain/header and native balance semantics to the earlier frozen source. Only the corrected observed nonce is validated by the new narrower equality rule. Both earlier actual archives are replayed through their original readers; both terminal failures remain visible. The combined 35 original-role projection is withheld unless every new result and both exact headers pass. Its conditional system-deposit and fee-account descriptions retain the historical beneficiary nonce 8, not a claim of actual local accounting, deposit execution, full storage proof, historical transaction prestate, settlement, execution admission or profitability.

Tentative independently approved UTC window 2027-01-01 02:50–03:20 only after preceding scopes terminal and independent review; no early/late run, no retry. Exactly five origin requests maximum, 1,200ms pacing (minimum 1,190ms completion-to-next-start), 12s per read, 120s elapsed cap, 600,000-byte response, 4MiB journal, 8MiB archive. Exact dedicated historical read-only transport; shared exclusive market-read lock and permanent attempt marker, without credentials in evidence. No fallback or arbitrary provider output-based selection.

Reproduce offline:

```sh
node --test monitor/test/base-parent-denim-beneficiary-completion.test.mjs
node monitor/base-parent-denim-beneficiary-completion-runner.mjs --manifest
sha256sum docs/evidence/base-2027-01-01-parent-denim-beneficiary-completion-manifest.json
```

Manifest SHA256 `92b903190c6f70b4635c65517f315002e0676b3d1492d23a4f9d790d5c7adffc`. Five focused tests pass using the two historical terminal archives, prior actual parent header/nonce and explicitly synthetic newly unrequested balance only. No external source fixture required. Tests exercise exact nonce8 versus old zero and wrong/noncanonical other values, combined prior-role accounting, header/balance rejection, immutable transport, credential and retry refusal, lock exclusivity and actual-reader fixture rejection. No actual new RPC, local transaction or execution is established.

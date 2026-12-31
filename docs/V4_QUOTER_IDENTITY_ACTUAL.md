# Actual historical Uniswap V4 Quoter identity
31 December 2026 08:23 UTC. This read-only six-origin verification resolves the previously outstanding historical Quoter runtime/manager-binding prerequisite for a **separate unqualified simulation observation study**, not execution admission.

- Previous four-key state archive: [state identity](V4_HOOKLESS_IDENTITY_ACTUAL.md). Anchor Base 8453 block 77557043 hash `0x8801b211284942d2ee062b248a0f1716bf39afa4d5279b0d5f75a69829e13fc1`, reconstructed before/after exact header. Same provider, no independent consensus proof.
- 6/6 exact origins, 08:23:01.447–08:23:08.237 UTC, 6.790 seconds; minimum observed gap 535 ms, final response 08:23:08.230. Chain, before/after headers, Manager and Quoter code, Quoter manager getter only. No quote, other method, live feed, retry or transaction in this acquisition.
- Full Manager runtime 24,009 bytes exact SHA-256 and Keccak against prior historical and public verifier archive. Quoter runtime 6,118 bytes exact SHA-256 `b71b01a939b032fb6e96942e99842c0f219da9fef5d5d6f9098272d187341367` and Keccak `0x0db83a28f61d9261b79cefd2217ab6fa26fe355a066ff609c9f606edc4bcf4f5` match public verifier archive. Getter canonical address matches Manager. Public verifier archive `match`, not `exact_match`; no independent compiler source equivalence, initialization event, token behavior, real transfers, settlement or current-state eligibility proven.
- Reviewed [Quoter source](V4_QUOTER_SOURCE_REFERENCE.md) full simulated signed specified-token delta equality guard now has matching archived historical runtime. It is not a measured consumed-input field, actual transfer, or atomic borrow/repay result. The source reference's separate public archive validation is not a second chain observation.

Reproducible offline: `node --test monitor/test/v4-quoter-identity{,-actual}.test.mjs`. Exact artifacts prefix `docs/evidence/base-2026-12-31-v4-quoter-identity-`.

| Artifact | SHA-256 |
|---|---|
| Manifest | `6ea27621fadc6644186152891b8a82479dacac1e7aed07db8eed30ff3cbd2839` |
| Result gzip / raw | `097f218e1fabdeed3aa67bd5acb281c41637e34436744a1ecd544bca96592e19` / `470abbf176b8d1f8d590e4418fccad077c71125565899a88d8f6b2055793c335` |
| Journal gzip / raw | `f25be10aec1b544edc674902482f70dc5e62126d799b70eb3962a5992f21179d` / `59f25b039bbbc593bcdddd55b19a4bc8d06d803e2c30c82cb08204c69cd4af0b` |

Result raw 71,439 B and separate journal raw 68,119 B. No credential retained. This distinct six-read identity archive does not add quotes to any prior study.

# Actual final five historical reads complete the 35-role source witness

2027-01-01 UTC, first read started 02:50:07.771, last read finished 02:50:14.927 (7.156 seconds). All five fixed origins returned and validated. Exact manifest `92b903190c6f70b4635c65517f315002e0676b3d1492d23a4f9d790d5c7adffc`. Immutable historical Base parent 77,428,675, hash `0x35b7981f2252d859831bcd44b0f58a16e8720250467d1b1d4a280bd7df93e980`. Both preceding terminal archives (9/35 implementation mismatch and 27/29 historical beneficiary nonce mismatch) remain preserved; no retry or retroactive promotion.

| Final origin | Actual result |
|---|---|
| 1 | Base chain ID 8453 |
| 2 | Exact parent header, reconstructed hash |
| 3 | Historical zero-address nonce `0x8`, exact recheck |
| 4 | Historical zero-address native balance `0xf644ad175e2ee647` = 17,745,498,747,622,581,831 wei |
| 5 | Exact terminal parent header, reconstructed hash matched |

The canonical replay combines 35 original source-qualified roles across the three distinct acquisitions. Actual Base-specific implementation code matches the independently pinned 1,813-byte L1Block 1.8.0. BaseTime phase 600 ms, L1 sequence 33, system depositor nonce 101301228, native fee-account metadata observed. Zero-address beneficiary must preserve empty code, nonce 8 and exact balance; no ownership/signing inference or state override.

| Actual historical parent account | Nonce | Balance (wei) |
|---|---:|---:|
| Base fee vault | 0 | 49,137,012,544,978,117,146 |
| L1 fee vault | 0 | 1,623,524,360,991,560,264 |
| Operator fee vault | 0 | 0 |
| Zero beneficiary | 8 | 17,745,498,747,622,581,831 |

Source-derived conditional child system metadata: proposed block 77,428,676 phase800 ms sequence34 sender nonce after101301230; proposed block77,428,677 phase0 sequence35 nonce after101301232. These are **unexecuted descriptions**, not mined receipts, state transitions or actual gas costs. Actual beneficiary/vault fee credit is not observed. Full-state/storage proof, transaction-level prestate, local settlement, economic profit, current eligibility and execution admission all remain false. No local transaction, real funds, wallet, signing or live trade occurred. The permanent attempt lock is retained; the shared market-read lock released.

Immutable SHA-256 evidence prefix `docs/evidence/base-2027-01-01-parent-denim-beneficiary-completion-`: compressed result `7665e231f04f639726780367bc3ed5de5ad5dd61f4677d03a659804684e89693`, raw result `b65ca28d89a0cc81a4ba8eed19b4c450dfcbe6098f5cdc11ec5c6e7af78670d3`, compressed journal `ac3c9196937f3c3e93d98d67146c60f1cdf90bff386fdd42db09634284dae9d4`, raw journal `3882c6a07e77aa735a3c2b76a7b095d6746f29108e1506514360d8ccaa2d9acd`. Both decompressed archives were checked for credential echo without exposing credentials. Root and independent actual-only replay validated the combined projection.

```sh
node --test monitor/test/base-parent-denim-beneficiary-completion-actual.test.mjs
node monitor/base-parent-denim-beneficiary-completion-runner.mjs --replay 7665e231f04f639726780367bc3ed5de5ad5dd61f4677d03a659804684e89693 b65ca28d89a0cc81a4ba8eed19b4c450dfcbe6098f5cdc11ec5c6e7af78670d3 ac3c9196937f3c3e93d98d67146c60f1cdf90bff386fdd42db09634284dae9d4 3882c6a07e77aa735a3c2b76a7b095d6746f29108e1506514360d8ccaa2d9acd
```

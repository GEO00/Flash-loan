# Corrected Base Denim historical continuation: terminal partial 27/29

The separately reviewed fixed 29-origin continuation ran on 2027-01-01 UTC, first response phase 02:35:08.297 through 02:35:44.810 (36.513 s). Manifest `cdc95426f8b7fb0126eff92d024c5da10b32eda3291f2697d4ee2f1d8b947a08` preserves the previous terminal nine-origin history. Parent: Base block 77,428,675, hash `0x35b7981f2252d859831bcd44b0f58a16e8720250467d1b1d4a280bd7df93e980`. No retry, substituted request, local process, transaction, wallet use or expenditure. The shared market-read lock released; a distinct permanent attempt lock remains.

| Continuation origins | Actual observations | Outcome |
|---|---|---|
| 1–3 | Chain, exact historical header, corrected L1Block EIP-1967 slot | Matched |
| 4 | L1Block 1.8.0 runtime at `0x8bde8f549f56d405f07e1aa15df9e1fc69839881`, 1,813 bytes | Exact match to official Base deployment record: SHA-256 `06059156ed7661b271c5a3c032251a415f070cfdba80dacccdf3a5ba6f02f2e8`, Keccak `0x3828c878b385799d77f7a600108743e04ec8f049bfc778ecd3941c86cf0164bb` |
| 5–13 | Eight L1Block storage words and BaseTime phase 600 ms | Accepted by frozen source validation |
| 14–16 | System sender nonce `0x609bbec`, balance, empty code | Accepted |
| 17–25 | Base, L1, operator fee vault runtime, nonce, balance | Accepted; each nonce zero, operator balance zero |
| 26 | Historical zero-address default beneficiary code | Empty, accepted |
| 27 | Historical zero-address beneficiary nonce | **Observed `0x8`**, rejected by prior nonce-zero assumption |
| 28–29 | Beneficiary balance, terminal canonical header | Not requested |

The corrected historical implementation is verified, not merely a source hypothesis. The new mismatch is a separate historical account-state assumption, not evidence that the actual chain is unsafe. The prior terminal 9/35 and new terminal 27/29 remain immutable; neither can be retroactively promoted. The projection withheld all combined 35-role data and conditional generated deposit descriptions because the terminal canonical recheck did not occur. Local account behavior, actual fee credits, settlement, transaction-level prestate, and profitability remain unverified. Do not alter historical nonce or retry these scopes. A source-qualified future attempt would require separately scoped remaining evidence and independently reviewed preservation of the actual account state.

Immutable SHA-256 evidence under `docs/evidence/base-2027-01-01-parent-denim-system-continuation-`: compressed result `d13cdcd02567f8a7a9106c0a06a7c42ea39eadd4f2cbc440428cc4cdd58d8dde`, raw result `e34feffe4b7bdd45057bf3ba8171ee01271111cdb7bbea531ce135bce03a396d`, compressed journal `73a93991245b80cfddf4627209d9a91cc1578b52c3ec1073356494dc09a4bec7`, raw journal `6397ad5fbe0ed3bc7ebc709a3203c68dc73ea1ff4b3ea8d307c8c07cc2ec1b9d`. Both decompressed archives were checked for credential echoes without exposing credentials, and the exact immutable replay retained the failure.

```sh
node --test monitor/test/base-parent-denim-system-continuation-actual.test.mjs
node monitor/base-parent-denim-system-continuation-runner.mjs --replay d13cdcd02567f8a7a9106c0a06a7c42ea39eadd4f2cbc440428cc4cdd58d8dde e34feffe4b7bdd45057bf3ba8171ee01271111cdb7bbea531ce135bce03a396d 73a93991245b80cfddf4627209d9a91cc1578b52c3ec1073356494dc09a4bec7 6397ad5fbe0ed3bc7ebc709a3203c68dc73ea1ff4b3ea8d307c8c07cc2ec1b9d
```

# Historical parent Denim system identity: terminal partial

On 2027-01-01 UTC, the independently reviewed, fixed 35-origin read-only scope (`9482a009e5c4aef149207289b49ec9962eed6f2cac48adcad9f6457a8737a528`) began at 02:15:16.380. The pinned Base parent is block 77428675, hash `0x35b7981f2252d859831bcd44b0f58a16e8720250467d1b1d4a280bd7df93e980`. Exactly nine origin reads completed before the terminal mismatch. No retry, alternative address request, local process, wallet, transaction, gas expenditure or token movement occurred. The permanent attempt lock was retained and the shared market-read lock released.

| Origins | Actual observation | Result |
|---|---|---|
| 1–2 | Base chain and pinned historical parent header | Matched |
| 3–6 | BaseTime proxy runtime, admin slot, implementation slot and bound runtime | Matched |
| 7–8 | L1Block proxy runtime and admin slot | Matched |
| 9 | L1Block EIP-1967 implementation slot: `0x0000000000000000000000008bde8f549f56d405f07e1aa15df9e1fc69839881` | Rejected; expected source-derived `0x3ba4007f5c922fbb33c454b41ea7a1f11e83df2c` |
| 10–35 | Bound L1Block code, source system storage, native fee accounts, terminal canonical header | Not requested |

The slot value is an actual historical provider response, not proof of the observed implementation's source or execution semantics. The predicted Jovian deployment address is not applicable to this parent by itself. The source identity of the actual implementation remains unknown. No canonical terminal recheck, projected system deposits, native fee-account state, local settlement, or profitability was verified. The one approved local test and all execution gates remain closed. A separate source-first investigation must establish the exact version and independent expected runtime before any newly bounded evidence scope; do not rerun or alter this completed scope.

Retained immutable files under `docs/evidence/` share prefix `base-2027-01-01-parent-denim-system-identity-`. SHA-256: compressed result `77adefc2ef2e2dd23588e7387043939302f305dd94ace6906dd3c647f9e8f4a9`; raw result `d37f1737e6fb2f14e1b912be65b419b52d05939dd4cf192cbcc21af6f8e28079`; compressed journal `b1bfe97f0e6afad0dba06a02b93e1e360cb57d225692c8bfe8bfbdc2cd14c6a1`; raw journal `f2f4917e02119ed3517c891f464033fa044861e6660a5b90856852bd288139bb`. Both decompressed artifacts were checked for credential echoes without printing credentials. Root and independent reviewers replayed the original immutable evidence (9/35 terminal partial) offline.

Reproduce without network:

```sh
node --test monitor/test/base-parent-denim-system-identity-actual.test.mjs
node monitor/base-parent-denim-system-identity-runner.mjs --replay 77adefc2ef2e2dd23588e7387043939302f305dd94ace6906dd3c647f9e8f4a9 d37f1737e6fb2f14e1b912be65b419b52d05939dd4cf192cbcc21af6f8e28079 b1bfe97f0e6afad0dba06a02b93e1e360cb57d225692c8bfe8bfbdc2cd14c6a1 f2f4917e02119ed3517c891f464033fa044861e6660a5b90856852bd288139bb
```

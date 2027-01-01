# First-candidate settlement — original failure preserved, continuation-qualified reader, disabled

**No new RPC, fork, bootstrap, key handling, deployment, signing or transaction in this implementation lane.** This is the disabled runner revision following a genuine historical prerequisite failure. It is not a local execution result.

The independently replayed actual original 35-scope acquisition terminated at origin9, `l1_block_implementation_slot`, reason `implementation_slot_mismatch`. Actual retained word `0x0000000000000000000000008bde8f549f56d405f07e1aa15df9e1fc69839881`; observed implementation 0x8bde8f549f56d405f07e1aa15df9e1fc69839881. Result status `partial_or_unavailable`; incomplete conditional system state, no local readiness. This failure is preserved unchanged and surfaced in offline plan output, never treated as actual complete witness.

| Original terminal artifact | SHA256 |
|---|---|
| Manifest | 9482a009e5c4aef149207289b49ec9962eed6f2cac48adcad9f6457a8737a528 |
| Raw result | d37f1737e6fb2f14e1b912be65b419b52d05939dd4cf192cbcc21af6f8e28079 |
| Gzip result | 77adefc2ef2e2dd23588e7387043939302f305dd94ace6906dd3c647f9e8f4a9 |
| Raw journal | f2f4917e02119ed3517c891f464033fa044861e6660a5b90856852bd288139bb |
| Gzip journal | b1bfe97f0e6afad0dba06a02b93e1e360cb57d225692c8bfe8bfbdc2cd14c6a1 |

A separately reviewed official Base mainnet Denim upgrade source identified the exact observed L1Block implementation and 1,813-byte runtime SHA256 06059156ed7661b271c5a3c032251a415f070cfdba80dacccdf3a5ba6f02f2e8 (source pin file contains exact canonical digest; machine check is authoritative). A separately bounded 29-origin continuation has frozen manifest cdc95426f8b7fb0126eff92d024c5da10b32eda3291f2697d4ee2f1d8b947a08, source a19fec916b7dc01e48cc8b494a4fdc65e0635621f3df6a253f54f6370fddd31b, runner 11d374876cef4c1534225f51ad018ce5dc4258d30eb74b381e4ed8897fc71e3b and official source pins 10b61999b66b9d05b03b290127b6470d85e2720ba8cad0a6f47eece1d9ebabae. It rechecks exact chain/header/slot and acquires only the 26 previously unrequested roles. No actual continuation archive exists yet in this revision.

Only fixed continuation prefix and exact manifest/source/public pins are accepted; a future independently frozen approval must supply the four actual gzip/raw result/journal digests. Original partial (and superseded23/old35 manifests) cannot be passed as continuation. The source-specific reader independently replays both actual archives and refuses fixture/partial/mismatched evidence. Typed combined result must contain exactly 29 new origins, 9 prior terminal origins, 35 covered original roles, exact remembered mismatch, actual canonical recheck and the exact observed corrected implementation/1,813-byte runtime. Combined system witnesses are machine-bound to all exact slots, code/admin/implementation, native account values, conditional locally generated deposit envelope identities and fee account baseline. No arbitrary caller projection or source-scope widening.

USDC and V4 actual archive bindings, zero-beneficiary/four fee account native fee reconciliation, single pending user transaction and mandatory two Denim deposits, exact child header/receipt, snapshot restoration and independent admission boundaries remain unchanged. Seed bootstrap/local test time window remain separately blocked; no action or enabling is implied by source preparation.

## Reproduce

```sh
node monitor/first-candidate-denim-continuation-settlement-runner.mjs --plan
node --test monitor/test/first-candidate-denim-continuation-settlement-runner.test.mjs
```

Offline prior archives now include 116 retained origins across distinct earlier evidence scopes (107 earlier + actual terminal9); no new origin traffic. Tests include source-specific original failure replay, frozen continuation manifest regeneration, actual prior USDC/V4 binding and synthetic safeguards. Any actual continuation, local generated deposit, fee accounting, settlement, current market return or profitability remains unverified. `--run` remains compile-time disabled.

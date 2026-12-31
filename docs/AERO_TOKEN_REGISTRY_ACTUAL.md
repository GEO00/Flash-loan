# Actual historical address-qualified Aero registry observation

The predeclared [scope](AERO_TOKEN_REGISTRY_SCOPE.md), exact immutable
manifest and reviewed observer/transport completed one read-only study,
not a quote or transaction. The underlying source files and manifest
were frozen before acquisition (all SHA-256):

| Artifact | Digest |
|---|---|
| Scope | 89fff381df943a55d09e3be29de0abda11acaf6f28aedf8301be95b54452a817 |
| Observer | 391d711a609ca40549222fb821158e8b66a010e7dadeee1770cbdc210579f192 |
| Runner | e800a2ec07e10f359d5368d295d2ea397e8f895ea90afe2a7074b4ee33cc5733 |
| Manifest | 2a59a71d3b363e2aeab5682e31a6c2efe6bcbb72163698d66a43de208d0e86b7 |
| Result gzip | 747dfd237c47e22bf3c9e85abcab958f5c26dbcb7fef28b3ddd8763445388449 |
| Result raw (153,770 bytes) | 0c71b12c1204edc2da95b11f5f82e1718009daad3d26041ebaa88190f5193e3a |
| Journal gzip | 440aa11e7da8b7f0bf57831d16bdb5eb80896c4609633c425624cffaedeb3d1d |
| Journal raw (117,317 bytes) | 8a1d2bb956cf1d892b17b7504c2416e0cfc718a524046764c61b89a36af7a0e2 |

Under `docs/evidence/base-2026-12-31-aero-token-registry-` retain
manifest.json, result.json.gz, journal.jsonl.gz. The separately durable
raw journal matched the decompressed archived bytes. Reproduce offline
with the runner's --replay mode and the four result/journal hashes above.
All replay uses the exact frozen archives, not network access.

## Actual origin observations and coverage

Base 8453, fixed block 77557033 (0x49f6d29), hash
`0x473dda42980c98a908c96e799ff3a182ba4d08f74bb0fc786b75aa695418b55e`.
09:25:04.069–09:25:48.864 UTC (44.795 s), measured minimum post-completion
gap 560 ms. **51/51** origins completed, with 36/36 lookup rows reconciled.
All before/after headers reconstructed and matched; all three modern
factory runtime fingerprints matched the older archived exact bytes;
all four tokens returned nonempty runtime and canonical precision:
new Aero 18, legacy Aero 18, native USDC 6, WETH 18. This is code and
getter observation, not token behavior, verified token symbol or
implementation-source equivalence. New and old Aero code differ
(3,513 vs 4,736 bytes); distinct address identities remain distinct.
The seven observed enabled CL spacings exactly matched 1/10/50/100/150/200/250.

| Token pair (same modern factories) | Nonzero | Zero | Total |
|---|---:|---:|---:|
| New Aero / native USDC | 4 | 5 | 9 |
| New Aero / WETH | 3 | 6 | 9 |
| Legacy Aero / native USDC | 1 | 8 | 9 |
| Legacy Aero / WETH | 0 | 9 | 9 |
| Total | 8 | 28 | 36 |

All reported nonzero addresses distinct. Exact retained rows:

| Pair | Factory slot | Factory-returned address | Journal ID |
|---|---|---|---:|
| New Aero / USDC | Basic volatile | 0xf634058dc94e6bf8e828e27621320c423bc8b18e | 16 |
| New Aero / USDC | CL 1 | 0xb27460d0e2b4ec0fd2b2c29f0c2b29d4c045f863 | 17 |
| New Aero / USDC | CL 100 | 0x422df9aa896e883c9cdcbad309c0785b7364a1cf | 20 |
| New Aero / USDC | CL 200 | 0xd0acf293547457fb4fe9ee32ca93e89497626816 | 22 |
| New Aero / WETH | Basic stable | 0x39033ae7ed1e4f38c579f5e0691c0bfb3f915431 | 24 |
| New Aero / WETH | Basic volatile | 0xc04ba378e83ff61cdb542ee4da88e1241cc54e60 | 25 |
| New Aero / WETH | CL 200 | 0xc85d5cb72d1aad6f152a8decad228ae4a59ac9b3 | 31 |
| Legacy Aero / USDC | CL 1 | 0x8633de99c8905812921a1dc3c308715bb3dae2e1 | 35 |

No dynamic address lookups after the fixed study. All remaining 28
responses were zero addresses, not statements about all markets.
Planned scope 1 chain + 2 headers + 7 code + 41 call reads, 1,246 modeled
CU per prior documented method rates, not measured provider billing.
No quote, fee, reserve, amount, volume, activity, economic or live
data result; no pool code/membership/behavior, source bytecode equivalence,
independent consensus/completeness, loan or execution verification.
Legacy control observations are not old Aerodrome factory discovery.

## Next research action

The actual results identify seven new-Aero address leads across USDC
and WETH, distinct from one legacy control. They allow a broader
USDC–Aero–WETH cycle research graph only after a separately predeclared
pool-specific identity/source, fee/hook and token-behavior stage.
Prior source/reference gates remain closed. Prefer qualify every returned
nonzero slot within a new bounded budget rather than select by price;
retain the legacy comparison. Actual event activity must precede
depth/size/quote claims. In parallel, the independently source-reviewed
[Hydrex Algebra default-pool 13-read proposal](DEPTH_DISCOVERY_SOURCE_FOLLOWUP.md)
would test a distinct venue, avoiding unsupported staging stats endpoints
and dynamic plugin assumptions. No positive candidate, trade or funds
risked.

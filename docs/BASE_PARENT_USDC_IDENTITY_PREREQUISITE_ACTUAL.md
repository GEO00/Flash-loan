# Actual parent USDC implementation identity prerequisite

The previously reviewed fixed read-only scope completed 6/6 at 2027-01-01 01:40:10.788–01:40:19.173 UTC, 8.385 seconds first-to-last, minimum completion-to-next-start pace 1,211 ms. It first revalidated the exact Base parent block 77428675 (`0x35b7981f2252d859831bcd44b0f58a16e8720250467d1b1d4a280bd7df93e980`) and repeated the identical header at the end. All three state queries used EIP-1898 exact block hash with requireCanonical:true.

| Observation | Result |
| --- | --- |
| USDC legacy implementation slot | 0x0000000000000000000000002ce6311ddae708829bc0784c967b7d77d19fd779 |
| USDC legacy admin slot | 0x0000000000000000000000004fc7850364958d97b4d3f5a08f79db2493f8ca44 |
| Implementation address | 0x2ce6311ddae708829bc0784c967b7d77d19fd779 |
| Implementation runtime | 23,464 bytes |
| Runtime SHA-256 | dcb3b7ca28662970d0a7cdad420e529fb837d7bf8a246b1a680c20e153db79e8 |
| Runtime Keccak-256 | 0x11b75a237997ab8328f65b2d5a55c10f0346d0a175741ed42ddf4f2c66b9e873 |

The actual legacy slot exactly matches the previously fixed candidate; only then was its fixed implementation address queried. Its runtime byte length and both digests match the independently reviewed public Sourcify FiatTokenV2_2 static reconstruction; the archived parent proxy code already matched the event-end exact runtime, so no duplicate proxy code read. This ties the prior static storage-layout witness to the measured historical implementation address and runtime. The packed account balance/blacklist mapping at slot9 and nested allowances at slot10 are source-qualified for potential finite parent storage-key derivation, with global pauser/paused slot1 and decimals slot6. No arbitrary storage keys, caller identity, USDC transfer behavior, actual token balances, storage trie proof, permissionless settlement, execution admission or profit proven. A different or unknown dependency in later local lazy-state access remains a blocker.

Frozen [protocol](BASE_PARENT_USDC_IDENTITY_PREREQUISITE.md); exact raw gzip result/journal retained and credential absence checked. Journal decompression matches original bytes; independently replayed:
```sh
node monitor/base-parent-usdc-identity-runner.mjs --replay \
  bf8946a9c49d4bcdca9e7049cd012aea789a04df8acd294dc7c6c630724d3f41 \
  ee4ff1faea152c789383c3af0ca0f0352d0d138921b954fa8a807d1ea45d734a \
  6adea17b1af5235087455dd9c5713f200358236a5b9661c1574b8305a83eff51 \
  67ae7c875b7fa09deaccd55dedd61ad5131d03ebe4a906032afc5919919e7af3
node --test monitor/test/base-parent-usdc-identity-actual.test.mjs
```
Permanent attempt marker retained; no re-acquisition or local fork yet.

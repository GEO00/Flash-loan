# Parent-block USDC identity prerequisite (frozen read-only plan)

This distinct research gate covers **only** the native Base USDC-address implementation binding of the original fixed V3/nonzero-hook V4 historical local settlement control. It neither trades nor acquires live or transaction-level state. At planning time no new blockchain origin has been called. The static-source fixture and tests are not evidence of historical slot values, token movement, or profit.

## Existing historical and static witnesses

* Target parent block 77,428,675 (`0x49d77c3`), hash `0x35b7981f2252d859831bcd44b0f58a16e8720250467d1b1d4a280bd7df93e980`, state root `0x4196fea29ff05244c6cd198f626b0bf58c2876dd82256072133cc7e40184750b`. Previously archived parent pre/post headers are exactly equal and reconstructed to the fixed hash; the event header links to it.
* Prior actual hooked nominal archive row 11 (`parent_usdc_code`) and event identity row 10 (`usdc_code`) are exactly the same 1,852-byte proxy code, SHA256 `98d785fcb1bf847f287adc2310759fd94cc13e754b974bc72131382e8266f607`. Prior parent row 25 independently returned six decimals. Archived observations are not cryptographic storage proofs.
* Public Sourcify [proxy](https://repo.sourcify.dev/8453/0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913) and [candidate implementation](https://repo.sourcify.dev/8453/0x2Ce6311ddAE708829bc0784C967b7d77D19FD779) provide exact-match runtime/creation records. Local evaluation of public REST responses checked every metadata source hash against supplied source bytes (5/5 proxy, 23/23 implementation); recompiled bytecode after declared signature-library link transformations exactly matched the returned onchain runtime. This is static source verification, not a new historical RPC origin. Only hashes, normalized storage layout and source identity metadata are retained; no public source or runtime is copied into this static witness. See `docs/evidence/base-2027-01-01-parent-usdc-identity-public-source-pins.json`.
* The prior runtime contains PUSH32/SLOAD pairs at offsets `0x4fb` and `0x544` for the legacy ZeppelinOS implementation and admin slots. These are not EIP-1967 slots. Source and bytecode evidence agree; the values actually stored at the parent remain the new observation.
* Candidate implementation `0x2ce6311ddae708829bc0784c967b7d77d19fd779` is frozen, not asserted historical until the new slot and code reads match. Exact runtime SHA256 `dcb3b7ca28662970d0a7cdad420e529fb837d7bf8a246b1a680c20e153db79e8`; Keccak `0x11b75a237997ab8328f65b2d5a55c10f0346d0a175741ed42ddf4f2c66b9e873`, 23,464 bytes. Solidity 0.6.12, Istanbul, 10 million optimizer runs. Linked SignatureChecker is not part of the local transfer-only control and is not admitted by this lane.

## Frozen origins

Window 2027-01-01 01:40–02:10 UTC. One permanent attempt, shared exclusive acquisition lock, no retry, fallback or replacement. Minimum 1190ms completion-to-start gap with 1200ms pacing, 12s per origin, 120s absolute acquisition limit. Only chain ID, two block header reads and three EIP-1898 canonical fixed-parent reads are admitted:

| ID | Method | Exact object |
|---|---|---|
|1|eth_chainId|Base 8453|
|2|eth_getBlockByNumber|fixed parent, no full transactions|
|3|eth_getStorageAt|native USDC legacy implementation slot|
|4|eth_getStorageAt|native USDC legacy admin slot|
|5|eth_getCode|fixed candidate implementation only, after exact matching slot value|
|6|eth_getBlockByNumber|same fixed parent, no full transactions|

A different implementation word stops after observation 3, retains the raw word, and does not read that newly discovered address. Malformed/noncanonical admin or mismatched runtime also stop. All projection is withheld without the final header. The run must use the independently reviewed manifest pin; never use an alternate provider, raw transaction or live execution.

## Storage requirements for later local control review, not approved by this acquisition

The exact verified candidate implementation source defines a packed account mapping at slot 9: low 255 bits are balance, highest bit is blacklist. Its key is `keccak256(abi.encode(account,uint256(9)))`. The nested allowance mapping at slot 10 uses `keccak256(abi.encode(spender,keccak256(abi.encode(owner,uint256(10)))))`. Global pause bool occupies byte offset 20 of storage slot 1, decimals occupies byte offset zero of slot 6. The existing proxy admin/implementation slots remain necessary for fallback. Match these source-derived layouts to actual historical identity first; only fixed actor and owner/spender pairs should be included in any separately reviewed lazy-state scope. No arbitrary storage, substitution, approval, privileged operation, signature path, or balance setting is part of this plan.

## Offline verification

```sh
node --test monitor/test/base-parent-usdc-identity.test.mjs
node monitor/base-parent-usdc-identity-runner.mjs --manifest
```

Five focused checks passed including mismatch fail-closed, prior exact scope, fixed EIP-1898 identity, immutable projection replay, invalid/expired scope and independent transport guard. An additional local-only fixture using verified public static runtime (fabricated admin word, fixed archived header) reached 6/6 and exactly replayed, with fixture and executable-false flags; it is not historical acquisition evidence. No storage proof, transaction prestate, transfer behavior, actual local settlement, or all-in profit is certified here.

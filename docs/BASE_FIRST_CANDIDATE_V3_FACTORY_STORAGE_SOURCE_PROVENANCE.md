# Exact two-key V3 factory source qualification (historical preflight only)

**Source-only expected storage words.** No direct storage-slot read, call to target contract, blockchain RPC, fork or trade was initiated. The previous actual fixed parent/event archives remain unchanged.

At parent Base block 77,428,675 hash `0x35b7981f2252d859831bcd44b0f58a16e8720250467d1b1d4a280bd7df93e980`, the actual V3 factory `0x33128a8fc17869897dce68ed026d694621f6fdfd` runtime was observed in the 40-origin nominal quote archive. At event-end block 77,428,676 hash `0x262870fd925eddbf72fb91426f0260b807b37f4ad3bffd070bc330290888eaa1`, the same runtime was observed in the 25-origin first-candidate identity archive. Both full prior archives independently replayed to their original actual reference-only statuses; raw/compressed digests, headers and exact getter origins are pinned in the accompanying compact source record.

## Source and compiler qualification

The [public Sourcify metadata record](https://sourcify.dev/server/v2/contract/8453/0x33128a8fC17869897dcE68Ed026d694621f6FDfD?fields=runtimeBytecode.onchainBytecode,runtimeBytecode.recompiledBytecode,runtimeBytecode.transformations,runtimeBytecode.transformationValues,compilation,storageLayout,metadata) identifies verifier match 2718267, **match**, not exact_match, for UniswapV3Factory, compiler Solidity 0.7.6+commit.7338295f, optimizer 800 runs, Istanbul, bytecodeHash none. Its SHA-256 is `f5a2633a41d2a86d7ed166a2c503d0579eea8f3398b50b6fd213aab5bc043460`. Applying the one declared 32-byte immutable factory-address replacement at offset 1361 of verifier recompiled runtime yields the exact verifier runtime *and* exact independently archived parent and event runtime:

- 24,535 bytes
- SHA-256 `8545609892cc8d7d608dd4420ee110ab98448730570824fb029228e33846d28c`
- Keccak-256 `0x95707a4ac71f20181a63ef7d180e3c625be5d20fc8f6f980befa966bad568132`

Three directly relevant source texts ([UniswapV3Factory](https://github.com/Uniswap/v3-core/blob/e3589b192d0be27e100cd0daaf6c97204fdb1899/contracts/UniswapV3Factory.sol), [UniswapV3PoolDeployer](https://github.com/Uniswap/v3-core/blob/e3589b192d0be27e100cd0daaf6c97204fdb1899/contracts/UniswapV3PoolDeployer.sol), [NoDelegateCall](https://github.com/Uniswap/v3-core/blob/e3589b192d0be27e100cd0daaf6c97204fdb1899/contracts/NoDelegateCall.sol)) at official Uniswap v3-core annotated v1.0.0 tag commit `e3589b192d0be27e100cd0daaf6c97204fdb1899` exactly match the verifier metadata's respective Keccak source hashes. The complete 33-entry declared source hash inventory and compiler-qualified storage layout are retained; full verifier source bundle exceeded the bounded retrieval cap, and no independent compiler rerun or release-signature verification is claimed.

The compiled layout places inherited transient pool-deployer parameters in slots 0–2, owner in slot 3, `feeAmountTickSpacing mapping(uint24 => int24)` in slot **4**, and `getPool mapping(address => mapping(address => mapping(uint24 => address)))` in slot **5**. The immutable NoDelegateCall address is not storage. Layout compact JSON SHA-256 `f3b621b43023c795fb90cda4f93a0f59d99bba5b66c06c64baf25d8785cbf011`. This is a fixed getter qualification, not a general storage-access mandate.

## Only the two finite mapping keys

Use 32-byte canonical ABI encoding (not packed address encoding). Token0 AXIS `0x5be75e3b0aff5d1a042a5363ae36acb1d6d755ea`; token1 USDC `0x833589fcd6edb6e08f4c7c32d4f71b54bda02913`; fee tier 500. Derive registration's nested keys as Keccak(ABI(address AXIS, uint256 5)), then Keccak(ABI(address USDC, bytes32 previous)), then Keccak(ABI(uint24 500, bytes32 previous)). Fee spacing key is Keccak(ABI(uint24 500, uint256 4)). Independent review reproduced both derivations.

| Getter | Exact expected storage key | Expected raw 32-byte word |
|---|---|---|
| getPool(AXIS,USDC,500), selector 0x1698ee82 | `0xed324b35f62fdc77c78de53d91bcd4cfa30253fdc1a2199dc3fa055cb62342f9` | `0x000000000000000000000000e1bfc5ada1125718b53b2affc638ba9981f6070f` |
| feeAmountTickSpacing(500), selector 0x22afcccb | `0xfb8cf1d12598d1a039dd1d106665851a96aadf67d0d9ed76fceea282119208b7` | `0x000000000000000000000000000000000000000000000000000000000000000a` |

Parent origins 17/18 and event identity origins 16/17 actually returned the corresponding 32-byte getter words using these exact calldata arguments. They were **getter** observations, not raw storage observations: each expected raw word is compiler/source-derived and must be checked independently when a separately authorized, reviewed bounded transport performs its exact parent storage read. No assumed state, storage seeding, dynamic provider-derived key, reverse token-order mapping, other fee tier or other storage slot is admitted. No change to existing proxy/runner admission, account state or archive occurs in this review.

The evidence supports qualifying only these two keys for a finite exact getter preflight; a future candidate must again prove local getter results and immutable historical parent identity and fail closed on discrepancies. This does not qualify any other V3 pool/factory storage, actual swap execution, complete transaction prestate, settlement or all-in profit.

Compact exact source/compiler/layout/actual-archive pins: `docs/evidence/base-2027-01-01-first-candidate-v3-factory-storage-source-pins.json`, SHA-256 `5b352879a32d700395f8974ae1801bfaddba1aee94ccc099620424a067a95c00`. No raw source text, bytecode archives or signed transaction data added.

# Base Uniswap V4: fixed-key source and verifier provenance

Independent public source review, 2026-12-31 UTC. **No Base RPC, quote, transaction, wallet, deployment, or trade performed in this source review.** The archived verifier's reported deployment-runtime bytes are compared below; they are not a new historical block observation or an independent compilation. No third-party source or bytecode payload is vendored here. This reference is for the constrained hookless, static-fee identity check, not for quote math, fill, liquidity availability, or profitability.

## Public deployment and archive

- [Official Base deployment addresses](https://developers.uniswap.org/docs/protocols/v4/deployments#base-8453), chain 8453.
- [Official deployment records](https://github.com/Uniswap/contracts/blob/main/deployments/8453.md#pool-manager): January 21, 2025; official deployment commit [`a60641ec69d55ce93c44b4c77b32df58e36dff0d`](https://github.com/Uniswap/contracts/tree/a60641ec69d55ce93c44b4c77b32df58e36dff0d).

| Contract | PoolManager | StateView |
|---|---|---|
| Address | `0x498581ff718922c3f8e6a244956af099b2652b2b` | `0xa3c0c9b65bad0b08107aa264b0f3db444b867a71` |
| Public source verifier query | [Sourcify metadata](https://sourcify.dev/server/v2/contract/8453/0x498581ff718922c3f8e6a244956af099b2652b2b?fields=all) | [Sourcify metadata](https://sourcify.dev/server/v2/contract/8453/0xa3c0c9b65bad0b08107aa264b0f3db444b867a71?fields=all) |
| Verifier timestamp | 2025-01-30T05:01:56Z | 2026-06-30T11:31:06Z |
| Classification (creation/runtime/overall) | `match` / `match` / `match` | `match` / `match` / `match` |
| Raw response length | 2,232,302 bytes | 577,431 bytes |
| Raw SHA-256 | `e0e4e1a008c7d50c1a23a5534fcdea9207a359d41bef5f0ca16d40db493b5d55` | `188b9917730ab7ac6c82428b15a86cffef291ae16073c6f0cd0bb7327265df4e` |
| Deterministic gzip (`gzip -n`) SHA-256 | `921bc27e4b0a8f1b756284b36ec1a803c9ec8c861d17c6a9f6689e2f613c35dc` | `491a638e218fbaf09245b95af9e9609936412936103660ff519980c01be51019` |
| Deployment transaction | `0x25f482fbd94cdea11b018732e455b8e9a940b933cabde3c0c5dd63ea65e85349` | `0x2578cb3e19cc28c1ce565215790de6cdf8d39fa773dbec2047c43ebee6269aeb` |
| Verifier-reported deployment block | 25350988 | 25350997 |
| Compilation target | `lib/v4-core/src/PoolManager.sol:PoolManager` | `src/lens/StateView.sol:StateView` |
| Runtime bytes | 24,009 | 3,531 |
| Archived reported onchain runtime SHA-256 | `b08ceda0478797f4a64fa9a089a97290411d71ce00131ccf599412210c191868` | `bd50437a34de4e1e9536bc7c8495c514b4a3b457ae5f68b1195ce58951c14689` |
| Archived reported onchain runtime Keccak-256 | `0x83b2af6e9f3158defc2811cbcb0db71ecf8b2ba2abea39c39e370ac5c6f43eb6` | `0xbbd5859677ef5491143133e8ed2b8faa0272f6fc2cbae94c53e79cc8c0538545` |
| Archived untransformed recompiled runtime SHA-256 | `fe1b801727ebdb37d0a555a407ff8052bb217c56526f58d8eb56d2a445fa783b` | `11dec7800708b8ee7578a7cd82fdbcde59dafee46c0ce32b19949d51f9222eb1` |

Both archive deployment transaction hashes agree with the official deployment records. Both report solc `0.8.26+commit.8a97fa7a`, via IR enabled, optimizer enabled with 44,444,444 runs, Cancun EVM, `metadata.bytecodeHash:none`, no linked libraries. **Classification is `match`, not `exact_match`**; the absence of an embedded source metadata hash is material. Their archived source lists are larger than the actual compilation metadata source lists (179 vs. 44 and 52 vs. 22 respectively); the 44/44 and 22/22 checks use the precise source paths listed in compilation metadata and confirm all content Keccak-256 digests with the project's ethers implementation. Additional aliases in the verifier archive are not assumed compiled.

Independent comparison of archived recompiled and reported onchain bytecode: manager runtime has exactly one declared 32-byte immutable replacement at byte offset 13606, ID 511, with zero-padded own address. StateView runtime has exactly twelve declared 32-byte immutable replacements at offsets 299, 582, 731, 926, 1153, 1353, 1499, 1570, 1671, 1844, 2064, 2410, ID 2689, with zero-padded PoolManager address. These were confirmed against the listed immutable reference lengths and offsets; replacing only those ranges reproduced each reported runtime byte-for-byte. No metadata normalization, variable-length masking, or library substitutions were needed. Creation-code comparison adding only the declared 32-byte constructor arguments to recompiled creation bytes at offsets 24194 and 3735 respectively likewise reproduced each reported creation sequence byte-for-byte (manager creator argument `0x31fafd4889fa1269f7a13a66ee0fb458f27d72a9`; StateView argument the above PoolManager address). Transformed reported creation hashes SHA-256 `c8e4f4024988b1a23bd340716c9e5bff79ec570a9f72fe60e30ffd6c76c39f0d` (24,226 bytes), `dd7abea1725282e22e91df54d9307b948cb77ffa945d8031f232a37046734a43` (3,767 bytes). This is a verification of consistency of third-party public archive fields, not independent local solc reproduction or a new chain read. Require equality to the entire archived runtime hash at the specified historical hash, not partial or normalized bytecode matching.

## Official gitlink provenance and differences

Public GitHub tree API returned the deployment commit and the nested [`lib`](https://api.github.com/repos/Uniswap/contracts/git/trees/bc7754702badc3a9ff1072a70750a7cff3c6bdc5) and [`src/pkgs`](https://api.github.com/repos/Uniswap/contracts/git/trees/26a46f138ae7cccb450ad198f214ab315b19e5be) trees. Both set the core gitlink to [`e50237c43811bd9b526eff40f26772152a42daba`](https://github.com/Uniswap/v4-core/tree/e50237c43811bd9b526eff40f26772152a42daba); the latter sets periphery to [`4d85e047e321d0c02134fec9044879c0cd00ea7d`](https://github.com/Uniswap/v4-periphery/tree/4d85e047e321d0c02134fec9044879c0cd00ea7d). The periphery's own core gitlink is [`b619b6718e31aa5b4fa0286520c455ceb950276d`](https://github.com/Uniswap/v4-core/tree/b619b6718e31aa5b4fa0286520c455ceb950276d), **not** the manager core gitlink. Core's solmate gitlink is [`4b47a19038b798b4a33d9749d25e570443520647`](https://github.com/transmissions11/solmate/tree/4b47a19038b798b4a33d9749d25e570443520647).

The independent blob comparison computed Git SHA-1 using the standard length-prefixed blob format for actual metadata content; 40 manager core sources were identical to core gitlink, 1 solmate source was exact to the solmate gitlink (8ac2f2dc41ab8012e93adb3791326ffa1e4059a20c306a777109dd81816b9125 SHA-256). Remaining 3 manager files were not byte-exact; direct source diffs showed the archive manager adds a Position `using` declaration, and Pool/IPoolManager omit later comments warning that fee growth can be artificially inflated. The archived StateView nested-core sources all matched the correct nested core gitlink (19/19), but 3 periphery sources differed: `ImmutableState.sol`, `IImmutableState.sol`, `StateView.sol` differ in license/comment text and the archived StateView lacks the later `IStateView` inheritance/import. Its reviewed state getter method bodies match. These are explicit provenance discrepancies, not exact source correspondence to official gitlinks. Direct archive source is the relevant examined source; the official tree differences cannot be glossed over as fully identical. Do not copy the archived third-party source into this repository.

Key archive source files (SHA-256 over original source-text UTF-8 bytes):

| Source | SHA-256 |
|---|---|
| Manager `PoolManager.sol` | `aee34a095506dd312ea1fdff3e60f188c4e99906527f49d07d3bdd25ceb3377a` |
| Manager `interfaces/IPoolManager.sol` | `461df20b19f5f4748f5265b11e393c9d7ddb74c2b0f64ff5b3ede0606f9c4ee5` |
| Manager `libraries/Pool.sol` | `38579997b81467bf29a9792b70607d82ac6dd46c2434d8364a1a50e6b73636e9` |
| Manager `types/PoolId.sol` | `548424ac50ad58212545da70207283fb8990731578c115c85d5acbcb0e1d3c9f` |
| Manager `types/PoolKey.sol` | `99e1afe285b5c614ebc9586ab5196db9d24a63fd924a449f5d99f490a6a6d6a9` |
| Manager `types/Slot0.sol` | `378b45486644dc7e49726358e83d0e2fffdaee088d18cac1a3df00d02c3635b4` |
| Manager `libraries/ProtocolFeeLibrary.sol` | `f8d96d9c8b5d12ab927b34551699bd7086750475f70254c9505e636f2cafe56a` |
| Manager `libraries/TickMath.sol` | `272d4f6d3ff9ae33596ebcdb84a71a3c2d4542ae8fb5c88ddf1aca8043f5d06b` |
| Manager `Extsload.sol` | `ac157c05d62562eed212cdf290046a85d192e7b1f8aba69c3ce358b0ebac4279` |
| StateView `lib/v4-core/src/libraries/StateLibrary.sol` | `1d8eec1afeb5bc108aac480b2766a9f5e2b945dba8d9da62a9c8efb12adcf257` |
| StateView `src/lens/StateView.sol` | `39378d970b5803b8e2f27b0f38a2632b681d423521c1c4ad7a5d2a0a865d9d94` |
| StateView `src/base/ImmutableState.sol` | `16e17b05cddcdfe9bd4755666efc87718a6f64756ead6600231b75f6fe8264ec` |

## Identity/state interpretation limits

The archived manager compiler storage layout lists `_pools` mapping at slot 6; `Pool.State` members put `slot0` at offset 0 and `liquidity` (`uint128`) at offset 3. The StateView archive independently expresses those same mapping/offset constants and invokes manager `extsload`: the pool state slot is keccak256 of two concatenated 32-byte words, PoolId and slot 6. `PoolId` itself hashes the 160-byte ABI encoding of the fixed key; sorted ERC20 currencies, fixed fee, signed spacing and zero hooks are part of identity, rather than a per-pool address. StateView's immutable manager pointer and constructor binding both agree with the manager deployment address; callers should still independently bind the pointer at the pinned historical block.

The actual archive source's `getSlot0` reads low 160 bits as sqrt price, signed 24 bits at shift 160 as tick, 24 bits at shift 184 as protocol fee and 24 bits at shift 208 as LP fee. Direct storage high 24 bits should be zero; liquidity slot low 128 bits and zero high 128 bits. Verify exact ABI canonical widths and parity; enforce the fixed key fee, separate two directional 12-bit protocol fee components and TickMath consistency bounds. Zero storage and zero liquidity are distinct observations: no initialized state evidence if all fields zero; nonzero initialized slot with zero active liquidity does not prove all liquidity absent or no future liquidity. Same-block, same-provider getter/direct-slot parity is a consistency check, not independent-provider corroboration. No Initialize-key event retrieved in this source review, so do not present exact candidate registration as independently proven by an event. Neither source nor storage consistency establishes activity, executable depth, complete fill, realized fees, settlement, or profitability. No V3 swap arithmetic or quote path is here authorized for V4; no hooks, native sentinel, dynamic fee, or arbitrary call. Historical runtime equality is a prerequisite for interpreting candidate data; mismatched or unavailable identities remain withheld.

## Event identity reference (no event acquisition)

Using ethers Interface on the verifier archive ABI and reading the archive's manager and interface sources established the following **nonanonymous** event schemas, topics and indexed fields. Only manager address plus the exact selected PoolId (indexed topic1) may be used for a later scoped census. None of these events was read during this source review.

| Event | Topic0 | Indexed fields after topic0 | Data tuple (exact word widths) |
|---|---|---|---|
| `Initialize(bytes32,address,address,uint24,int24,address,uint160,int24)` | `0xdd466e674ea557f56295e2d0218a125ea4b4f0f6f3307b95f85e6110838d6438` | `id`, `currency0`, `currency1` | `uint24 fee`, `int24 tickSpacing`, `address hooks`, `uint160 sqrtPriceX96`, `int24 tick` (160 bytes) |
| `Swap(bytes32,address,int128,int128,uint160,uint128,int24,uint24)` | `0x40e9cecb9f5f1f1c5b9c97dec2917b7ee92e57ba5563708daca94dd84ad7112f` | `id`, `sender` | `int128 amount0`, `int128 amount1`, `uint160 sqrtPriceX96`, `uint128 liquidity`, `int24 tick`, `uint24 fee` (192 bytes) |
| `ModifyLiquidity(bytes32,address,int24,int24,int256,bytes32)` | `0xf208f4912782fd25c7f114ca3723a2d5dd6f3bcc3ac8db5af63baa85f711d5ec` | `id`, `sender` | `int24 tickLower`, `int24 tickUpper`, `int256 liquidityDelta`, `bytes32 salt` (128 bytes) |
| `Donate(bytes32,address,uint256,uint256)` | `0x29ef05caaff9404b7cb6d1c0e9bbae9eaa7ab2541feba1a9c4248594c08156cb` | `id`, `sender` | `uint256 amount0`, `uint256 amount1` (64 bytes) |

**Do not use V3 delta sign conventions.** In archived Pool.swap source, exact input uses negative `amountSpecified`; remaining input rises toward zero as input and fee are consumed, while `amountCalculated` rises for output. Exact output uses positive `amountSpecified`; remaining decreases and `amountCalculated` goes negative for input and fees. The returned amount delta has **negative input and positive output for caller accounting**, subject to zero/partial cases. The manager emits it before `afterSwap` hook processing and before caller-delta accounting; hookless keys avoid hook changes but this event still is not settlement proof, nor does it expose the requested amount or complete fill. The emitted fee is actual swap-fee parameter in hundredths of a basis point (pips), combining protocol and LP fee per the archived Pool and ProtocolFeeLibrary logic, not merely the fixed key's LP fee. The sender is the manager caller, not necessarily end owner. The sqrt price, in-range liquidity and tick are post-step state for that individual swap; later swaps or modifications can alter them before block end. Verify exact topic number, canonical ABI words, event identity and block/receipt relations before analysis; no event-count, price or route claims from schema alone.

# V4 Quoter reference — source-backed simulated-input guard only

Independent public-source research on 31 December 2026 UTC. No Base RPC, historical runtime observation, quote, transaction, wallet, deployment, or execution occurred in this review. This is a prerequisite investigation, not a route adapter or assertion of tradable depth, profit, or safety.

## Published identity and verifier archive

The [official V4 Base deployment table](https://developers.uniswap.org/docs/protocols/v4/deployments#base-8453) identifies V4Quoter at `0xE1A6C5803e3c44368b171BD680c7D32dfc92CA47` and PoolManager at `0x498581ff718922c3f8e6a244956af099b2652b2b`. The [official Base deployment record](https://github.com/Uniswap/contracts/blob/main/deployments/8453.md#v4-quoter) identifies the Quoter creation transaction as `0xa10d97e39bf52aca16ede70a61dad7293b5e5720eba4a2246215d52f10d4fe5d`, dated 2025-05-09 20:10:15 UTC. No deployment commit hash is supplied for this particular Quoter in the record; do not assume the older Manager or StateView deployment gitlinks describe Quoter source exactly.

The [public Sourcify verifier endpoint](https://sourcify.dev/server/v2/contract/8453/0xE1A6C5803e3c44368b171BD680c7D32dfc92CA47?fields=all) returned HTTP 200 with chain 8453, the same address and creation transaction, reported creation block 30016034, transaction index 253, and verified timestamp 2026-11-08T17:19:19Z. Match classification is `match` for overall, creation, and runtime, **not** `exact_match`; compiler metadata uses `bytecodeHash:none`.

| Material | Value |
|---|---|
| Raw metadata JSON | 653,284 bytes |
| Raw metadata SHA-256 | `4204b77b3703194686b59863c4a48c9200726b62efb7d39bbf8ec982a70d3d11` |
| Deterministic gzip (`gzip -n`) SHA-256 | `535ac5b24bb2afa7b70ec909d6425c226cf75009b2554e32020de11127927584` |
| Verifier-reported onchain runtime | 6,118 bytes |
| Runtime SHA-256 | `b71b01a939b032fb6e96942e99842c0f219da9fef5d5d6f9098272d187341367` |
| Runtime Keccak-256 | `0x0db83a28f61d9261b79cefd2217ab6fa26fe355a066ff609c9f606edc4bcf4f5` |
| Untransformed recompiled runtime SHA-256 | `9706e867ea4d6ea1bc373613765773be00cc65201b4986a69e657eb504c824f3` |
| Verifier-reported onchain creation bytes | 6,298 bytes |
| Creation SHA-256 | `9673273047fa7a9e1f76c38afd9239b3557e66fc3d374b6fe4777ce96ff3b8c8` |
| Creation Keccak-256 | `0x04b4bd2c959340584f4145b8cff3fe4eff45aebd87795e0d4887fea9c1d09dde` |

Compiler: solc `0.8.26+commit.8a97fa7a`, via IR enabled, optimizer enabled with 44,444,444 runs, Cancun EVM, no linked libraries, compilation target `src/lens/V4Quoter.sol:V4Quoter`. All **34/34** source contents named by compilation metadata matched their declared Keccak-256 hashes exactly, computed using ethers. Four declared immutable 32-byte replacements at offsets 448, 841, 1684, and 5563 (ID 3490), each with the zero-padded published PoolManager address, reproduced the verifier's reported onchain runtime byte-for-byte from its recompiled runtime. Constructor argument insertion at offset 6266 (same zero-padded manager address) likewise reproduced reported creation bytes. No other transforms or normalization. This verifies consistency of the public archive fields, not an independent local compiler build or corresponding historical chain code.

Selected exact source-text SHA-256 values (UTF-8 original archive contents, no third-party code vendoring):

| Source | SHA-256 |
|---|---|
| `src/lens/V4Quoter.sol` | `0466f1e83d6362836c0b5256996d13e222a33a2b2810d7992d32a84753a8c0ef` |
| `src/base/BaseV4Quoter.sol` | `78c4d90510c21e90dfd20242bf42bf79ed911d172a6f5fa67912cee936a2632a` |
| `src/base/SafeCallback.sol` | `0c25eef89a860e579d6e26f53e32240da787bd75827d7833b6f29e63af87b571` |
| `src/libraries/QuoterRevert.sol` | `954b9e18c2b4d9b48f3d1d761c9d68dd94b995ff871ab561884a803bc09e6c75` |
| `src/interfaces/IV4Quoter.sol` | `10854fab70de923e073da348368a2e0ef25d674a6bc2a968392ffe43a268cc14` |
| `lib/v4-core/src/interfaces/IPoolManager.sol` | `a98405333567e4ab344489728014795721cf0071c151536377d2fcc986e0600c` |
| `lib/v4-core/src/libraries/TickMath.sol` | `272d4f6d3ff9ae33596ebcdb84a71a3c2d4542ae8fb5c88ddf1aca8043f5d06b` |

The embedded manager interface differs in source bytes from the deployed Manager archive reviewed separately; its swap parameter ABI is compatible: Manager archive selector `0xf3cd914c` for `swap((address,address,uint24,int24,address),(bool,int256,uint160),bytes)`, and `0x48c89491` for `unlock(bytes)`. Source similarity alone never substitutes for the exact Manager runtime gate; see [Manager/source review](V4_HOOKLESS_SOURCE_REFERENCE.md).

## Exact-input semantics and limits

The public verification archive specifically reveals a stronger guard than an output-only view would imply:

- `quoteExactInputSingle` selector `0xaa9d21cb`. ABI input contains a fixed PoolKey, direction, uint128 amount and hook bytes; ABI success returns nominal amountOut and gasEstimate (two uint256 values). There is **no returned amountIn/consumed-input field**. The internal exact-input routine passes a negative signed amount to the Manager swap; an outer read-only research admission policy must constrain amounts to **1 through 2^127−1** inclusive (and a much smaller predeclared research size cap), because the source casts the uint128 to int128 before negating it. Zero amounts and larger values are rejected before dispatch.
- Reviewed `BaseV4Quoter._swap` obtains signed simulated Manager balance deltas, selects the specified-token delta for the direction/type, and explicitly requires **equality to the full original signed amount specified**. On inequality, it reverts with `NotEnoughLiquidity(PoolId)` (selector `0x7a5ed734`). This includes exact input: currency0 delta must equal negative requested input for zeroForOne; currency1 delta must equal negative requested input otherwise. Partial simulation due to exhaustion or boundary is therefore not accepted as a normal successful quote by this archived routine, conditional on exact runtime/implementation/context correspondence.
- The source sets the price limit to one unit inside the relevant TickMath extreme (MIN+1 or MAX−1), not a caller-defined research slippage limit. Even a nominal full input simulation can cross many ticks or execute at an economically adverse price. No safe fill/size follows from this equality. Existing raw active-liquidity and marginal spread observations are not measured usable depth.
- The outer method requests Manager unlock. The callback is restricted to the immutable Manager, the internal simulated quote endpoint requires this Quoter as caller, and the callback expects an intentional revert, never successful settlement. The simulated output is encoded in a `QuoteSwap(uint256)` custom error (selector `0xecbd9804`), propagated and parsed by the outer method. Unexpected errors become `UnexpectedRevertBytes(bytes)` (`0x6190b2b0`); an unexpected successful inner call is rejected by `UnexpectedCallSuccess()` (`0xe0752a5a`). The parser identifies the expected selector before reading the amount, but does not independently verify provenance/shape of arbitrary spoofable errors. Never treat an arbitrary revert, malformed payload, or unknown zero output as a valid return. Outer unexpectedly successful unlock could also produce zero-initialized results; require exact canonical success ABI and strictly positive, signed-delta-compatible output, valid bounded gas, and separately retained provider error/unavailable status.
- Hookless static-fee scope matters: the reviewed Manager's before/after-swap hook dispatch checks flags coded in the key's hook address. A zero hook address has no permissions and makes no such hook calls; only an exact predeclared ERC20-only key with zero hooks, empty hook bytes and known fixed fee/spacing may eventually qualify. Do not allow arbitrary hook, callback, key, native currency sentinel, dynamic fee, input cast, path or caller argument. Do not use multi-hop, exact-output, or internal helper methods under the single-hop research scope.
- The quote gas estimate is the difference in gas remaining around the reverted unlock simulation, not transaction gas, L1/calldata/operator fees, exact execution overhead or a settlement receipt. No balances were funded, paid, transferred, or settled by this review. A supported historical output observation under the gates below would support **full simulated specified-token delta**, not independently displayed consumed input, actual receipt, successful atomic repayment, fee or settled profit.

## Proposed bounded identity-only prerequisite (not yet performed)

If separately reviewed for the existing fixed historical block 77557043, use an identity-only manifest with six exact read origins: chain ID 8453, canonical reconstructed historical header, Manager exact runtime/code recheck against the independently archived-and-observed fingerprint, Quoter exact runtime/code comparison against the public verifier fingerprint above, Quoter `poolManager()` selector `0xdc4c90d3` strict canonical address getter (must equal the single approved Manager), and final exact reconstructed header recheck. All code and getter observations must refer to that one exact hash from [the prior 28-read identity archive](V4_HOOKLESS_IDENTITY_ACTUAL.md); no `latest`, fallback, extra requests, quote, retries, arbitrary address/calldata or state override. Preserve unknown/mismatch as withheld; require scoped cap, paced transport, complete journal and strict replay with source ancestry and separate archive fingerprints. The source review itself supplies no new historical code response, deployment creation receipt or Quoter getter observation.

Keep any future historical single-hop quote study separate and predeclare all keys/directions/sizes and maximum calls before observing returns; independent source/runtime/ABI and hookless scope review, fresh pinned state identity, historical event/registration evidence or explicit unknown, integer and error tests, no quote or profit promotion until all applicable gates pass. Even a qualified, positive **simulated** result would still require independently reviewed finite-size/cost/availability and isolated execution evidence before any trading decision; no live deployment, wallet, transfer, signing or broadcast is proposed or authorized here.

# Prospective E-only Basic raw fee-floor observation

**Not approved, implemented, runnable or executed.** This is a fixed new
historical configuration-only proposal, not a quote, inferred applied fee,
execution or profit test. The previous 63-read approval and scope were
completed and consumed; do not repeat them. The first cross-pool
chronology selected E without price-based selection, and its stored
coordinate gap was larger than P's (27.8812748600 vs 27.3142647310 bps).
This gate evaluates only E; it makes no claim about P, another block,
transaction-local prestate, persistence, or all opportunities.

## Reuse verified same-anchor evidence

Re-run the existing *offline* archive regression (no provider):

```sh
node --test monitor/test/aero-first-cross-pool-state-actual-archive.test.mjs
```

[Actual endpoint archive](AERO_FIRST_CROSS_POOL_STATE_ACTUAL.md) pins
Base chain 8453, E block **77556267** (`0x49f6a2b`), exact hash
`0x76e7022a9b50050eea1384b01bdf4528797a29fee93ad3701bf86fa1613a9f44`,
parent `0x223512034299c6acc43b3e60cc29e7f06c56d8464bfa3d20a0cd507ce8fffa7b`,
and timestamp 1798701629. Archive replay establishes exact Basic factory,
implementation and clone code bindings, paired token identities/precisions,
factory membership, Basic reserves and CL stored coordinate at E. Reuse
those immutable same-hash observations rather than reading them again.
The same matched Basic source/runtime evidence does not establish full
compiler closure, transfer semantics or actual fee charged.

Fixed targets:

- `BF`: Basic volatile factory `0x8e6a9fcd1d638cc760ffba397605fe3355de76d2`,
  already code-bound at E by the consumed archive.
- `M`: previously verified custom module
  `0x7949de8d67e4f6b8509bdbb43ff0503af1247a7a`.
- `B`: Basic AERO/USDC pool `0xf634058dc94e6bf8e828e27621320c423bc8b18e`,
  already identity-bound at E by the consumed archive.

The [source/runtime reference](evidence/AERO_BASIC_VARIABLE_FEE_SOURCE_REFERENCE.json)
(Sourcify match 56639419, **match**, not `exact_match`) binds M's 1503-byte
runtime, SHA-256 over decoded bytes
`79bb330ca46c626b1b3e78cb45f81ba739acd197594abb8d284687105db53f5a`,
Keccak-256 `0xa56614fe447178e62c473ff1333d660c1dbb70965b4a059fae228bf52457c0f2`,
and immutable BF binding. Selected pinned official factory/module source
matches verifier metadata. [Basic source audit](AERO_UPGRADE_RESEARCH.md#source-specific-fee-path-and-clone-identity-2026-12-30-1749-utc)
identifies pool-keyed amount/direction/sender-independent custom override,
raw-zero fallback to factory default, explicit-zero sentinel 420, valid
ordinary override 1–300 bps, and factory staticcall response/max-base-fee
validation with fallback on failure or gas insufficiency. The reviewed
Basic `getBaseFee/getFee` and this module do **not** invoke DiscountRegistry;
the generic registry is context dependent but not assumed in this path.
The source's ordinary fee path has no MEV fee when the configured MEV module
is zero. Prior 31-bps finite view contexts at 77557033
([prior archive gap](AERO_SMALLEST_BUNDLE_COORDINATE_GAP_ACTUAL.md)) are not
transferable to E or proof of an effective fee.

## Fixed schedule — at most 10 origins

For IDs 3–9, `H` is exactly the EIP-1898 block object
`{"blockHash":"0x76e7022a9b50050eea1384b01bdf4528797a29fee93ad3701bf86fa1613a9f44","requireCanonical":true}`.
Each `eth_getCode` uses `[address,H]`. Each `eth_call` uses
`[{"to":address,"data":calldata},H]` with no caller/fee/gas/state override.
The complete fixed order is:

| ID | Method / exact params or target and calldata | Response validation |
|---:|---|---|
| 1 | `eth_chainId([])` | exact `0x2105` |
| 2 | `eth_getBlockByNumber(["0x49f6a2b",false])` | canonical reconstructed E hash/number/parent/timestamp as above |
| 3 | `eth_getCode([M,H])` | exact byte count, SHA-256, Keccak and pinned immutable BF binding above |
| 4 | `eth_call`, BF `0xb187bd26` (`isPaused()`) | canonical bool, unpaused required for continued scope |
| 5 | `eth_call`, BF `0xbae41cbf` (`feeModule()`) | canonical address, must equal M |
| 6 | `eth_call`, BF `0x5a6c72d0` (`defaultFee()`) | uint256, retain observed bps, enforce known max-base-fee 1000 |
| 7 | `eth_call`, BF `0x84a56562` (`feeModuleGasLimit()`) | uint32, raw context only; no claimed sufficient gas |
| 8 | `eth_call`, BF `0xfa172435` (`mevTaxModule()`) | canonical zero address required; nonzero stops, never follow pointer |
| 9 | `eth_call`, M `0x4d419abc000000000000000000000000f634058dc94e6bf8e828e27621320c423bc8b18e` (`customFee(B)`) | uint24, retain raw value; only 0–300 or 420 supported |
| 10 | `eth_getBlockByNumber(["0x49f6a2b",false])` | exact reconstructed E header as ID 2 and prior archive |

ABI/factory getter signatures are in
`monitor/aero-token-basic-fee-aware.mjs` and
`monitor/aero-volatile-fee-reference.mjs`. Pinned module runtime binds its
immutable factory and source constants; no redundant getter of immutable
factory, constant `MAX_FEE()` or `ZERO_FEE_INDICATOR()` at this scope.
Require each scalar response exactly 32 bytes and canonical ABI decode and
re-encode; reject noncanonical bool, dirty padding, overflow or extra words.
Reconstruct full public header metadata with the existing header verifier;
no transaction body retrieval. Fail closed on first provider, identity,
configuration, ABI or timing mismatch, retain any partial observations and
withhold the floor without terminal header. No alternate provider,
redirect, retry, dynamic request insertion, quote, fee dispatch, hook,
MEV/tape, account-discount query, arbitrary recipient, wallet, fork,
transaction or external publication. A separately reviewed frozen manifest,
bounded transport and fresh owner approval for this exact read-only scope
remain mandatory before any request.

## Conditional floor interpretation (no new result)

Let `g = reserve1 * 2^192 / (reserve0 * sqrtPriceX96^2)` from E's
verified raw observations. Under ordinary marginal coordinate semantics,
positive total proportional loss headroom is exactly
`10000*(1-1/g) ≈ 27.8037544480` bps. This is not the measured relative
coordinate gap `10000*(g-1) ≈ 27.8812748600` bps.

If same-E source/config matches and `defaultFee >= 28`, and raw override
is either `0` (fallback only) or an ordinary 28–300 (custom success or
fallback each at least 28), the reviewed source gives a **conditional**
base-fee floor of at least 28 bps for either module success or fallback,
independent of input amount/direction/sender. No actual effective fee is
inferred from that raw configuration. A raw 420 sentinel allows explicit
zero even if default is high. Any plausible lower branch (default below
28 or ordinary override below 28), source mismatch, nonzero MEV module,
or unsupported override withholds the proposed floor; it does not prove an
opportunity. A paused factory is a separate configuration blocker.

If, additionally, tokens transfer the full amounts, CL follows ordinary
monotone sqrt-coordinate pricing without a positive rebate and the Basic
matched constant-product and whole-unit fee-floor arithmetic apply, the
favorable USDC→CL→AERO→Basic→USDC direction has conservative raw output
upper bound `u*g*(1-28/10000) + reserve1/reserve0` for integer raw
USDC principal `u >= 1`. The additive term covers the possible fee-floor
saving of less than one AERO wei (rounding output itself cannot increase
it). At E, the fractional margin deficit is 0.00001967927096161033 per
raw USDC unit while reserve1/reserve0 is only
4.35514550607848e-13 raw USDC/wei; the deficit exceeds that rounding term
for any positive integer USDC principal. The opposite orientation begins
at the higher Basic buy coordinate and finishes at the lower CL sell
coordinate, so it also cannot gain under conventional monotone pricing and
nonnegative fees. This is a conditional mathematical screening bound, not
an exact quote, measured fee, actual rejection or proof of net loss.

Still unknown at E: full source/bytecode closure and actual execution
paths, CL hook runtime/configuration/oracle/cache/discount/MEV/tape and
actual effective fee, tick-range liquidity/consumption, both tokens'
transfer and proxy implementation/settlement semantics, financing,
transaction costs and inclusion. Those cannot be inferred from this
configuration. No need to probe the CL fee if the narrow conditional
screen is enough to withhold this E candidate; any stronger conclusion
requires separately justified and authorized evidence. Nothing here
qualifies a trade.

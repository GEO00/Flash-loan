# Four fixed Uniswap V4 keys — actual historical identity observation
31 December 2026, 07:53 UTC. **Read-only provider data, not a trading result.**

The stable-asset census returned zero logs for its 1,000-block eight-pool window. We therefore tested a distinct architecture at its already-archived exact header: Uniswap V4 hookless, static-fee ERC20 keys in WETH/native-USDC and native-USDC/cbBTC. Fee/spacing combinations 100/1 and 500/10 are four fixed hypotheses, not a registry-wide inventory. Selection was frozen before the query; no alternative keys, quote, live polling, retry, or settlement call. [Source review](V4_HOOKLESS_SOURCE_REFERENCE.md) distinguishes verifier archive consistency, official deployment gitlink discrepancies, event semantics and independent source/runtime equivalence.

## Actual observation
- Anchor 77557043, hash `0x8801b211284942d2ee062b248a0f1716bf39afa4d5279b0d5f75a69829e13fc1`. Chain 8453; before/after canonical header reconstruction matched retained archive. Same-provider header agreement is not independent consensus proof.
- 28/28 origins, 1 chain, 2 full header, 5 code, 20 calls. Elapsed 20.799 s, observed minimum separation 535 ms; requests no retries. Last response 07:53:22.202 UTC. No further origin or quote. Same historical hash for all code/state requests.
- PoolManager and StateView full runtime bytes matched the public verifier's reported onchain archive independently at this historical hash (24,009 and 3,531 bytes; SHA-256 and Keccak exact). No claim of independent compiler/source equivalence; official gitlink source differs from archive in enumerated places. StateView returned expected manager pointer. Known token code present, decimals 18/6/8; token behavior not verified.
- Four slots returned **nonzero** sqrt state with exact direct storage/view parity and mathematically consistent tick. One had zero raw active liquidity; the other three had positive raw active liquidity. These are not reserves, spendable depth or price estimates, and no Initialize event proved exact key registration independently.

| Fixed key | Raw sqrtPriceX96 | Tick | Raw active liquidity | LP fee pips | Protocol fee pips (both directions) |
|---|---:|---:|---:|---:|---:|
| WETH/USDC 100/1 | 4125593611853186161943899 | -197268 | 0 | 100 | 0 / 0 |
| WETH/USDC 500/10 | 3207909389160698345563593 | -202300 | 23198695787769 | 500 | 125 / 125 |
| USDC/cbBTC 100/1 | 3501082102553641307728026220 | -62389 | 595939 | 100 | 25 / 25 |
| USDC/cbBTC 500/10 | 3510311390828223577446800288 | -62336 | 78517965831 | 500 | 125 / 125 |

This is identity/state evidence only. The raw numbers are **not** a tradable amount, dollar valuation, effective execution fee, fill, settled input, current market data or profit. Source/runtime and historical identity observations do not enable route admission. No quote, candidate, execution or current verification flags are true.

## Repeatable verification (offline)
`node --test monitor/test/v4-identity-{state,observation,actual}.test.mjs` and `node --test monitor/test/maverick-identity.test.mjs`. The tests distinguish actual retained provider bytes from unit fixtures. The runner is a one-use fixed-time acquisition with a frozen manifest, not a runtime server route. The separate gzip result and append-only journal are replayed strictly. No real origin call is needed for verification.

| Artifact | SHA-256 |
|---|---|
| Manifest JSON | `67b11365bcd318d7241941fcad2ca499e21912ad10c04a90039224ddf3b72bf6` |
| Result gzip / raw | `ba952a3977931d2cdc773c96c1831c2402d05da79f59153f0fa87d0778e7bc9f` / `df6e647121b38f9237b3aa8d6ec837fb889a686684f2000b3a394b47ed16789a` |
| Journal gzip / raw | `3d0e716d07be3fe65e4b326572ed41cc300d95fd6147a82b5f9e309651ea2819` / `0fb0b44718b066e1acb3c6fd7cebd93f2cdf70142f359f807bb0453d6f3722c5` |

All three files use prefix `docs/evidence/base-2026-12-31-v4-hookless-identity-`. Raw result 98,219 bytes; raw journal 83,242 bytes. The private endpoint credential is not retained.

## Next bounded hypothesis
Before attempting any local V4 quote algorithm, evaluate activity using the manager address plus the four exact PoolIds and reviewed V4 event topics. Reuse the predeclared earlier 77556034–77557033 window as a time-aligned venue comparison, **not a fresh independent holdout**. Ten-block free-tier ranges, 100 exact requests plus chain/header/manager code rechecks, no unfiltered singleton query. Preserve zero/unavailable distinction; confirm V4 caller delta signs (negative input, positive output, opposite the prior V3 interpretation), directional protocol fee context, exact init ABI if observed, and returned event versus settled execution. If no activity or source/coverage mismatch, withhold follow-up. This plan is conditional, not an executed acquisition. [Maverick draft](MAVERICK_V2_IDENTITY_DRAFT.md) remains separate and not authorized for acquisition because factory deployment source/pagination are not verified.

# Published V4 cycle — actual local fork execution and historical cost reference

**Result:** 7/7 nominal gross-positive rows actually settled inside disposable historical Base forks on local chain ID 31337. Each reproduced all three nominal outputs exactly and repaid historical Morpho principal with zero lender balance delta. All seven lose money even under the historical execution base-fee-only reference. Best gross gain 680 USDC units ($0.000680) minus modeled base-only cost 2,360 units ($0.002360) equals −1,680 (−$0.001680). This is local historical validation, not a trade on Base or a live profit claim.

## Scope and replay

The original published-case transaction used two hookless pools and one nonzero-hook pool. Our fixed route USDC → native ETH → USDT → USDC uses a distinct hookless alternative. It is not a reconstruction of the original historical transaction. Six principal values at each separate parent/event end-of-block state gave 12 nominal quotes: 7 positive and 5 negative. Only the seven prospectively eligible positive rows were tested in the local fork; the five nominal-negative rows remain recorded as not attempted.

Recovery-v1 verified historical state and quote archives, actual Manager/StateView/Morpho code and pool state, and used a generated local-only test account. Every successful row was snapshot-reverted to the verified post-deployment local baseline. No user funds, public writes, transaction broadcasts, storage overrides to pools or signed raw transaction bytes enter this report. Earlier incomplete attempts remain separately frozen. Neither local execution nor provider header consistency proves contemporaneous intermediate transaction state or independent consensus.

Replay: node monitor/v4-fork-cost-analysis.mjs (offline). Tests: node --test monitor/test/v4-fork-cost-analysis.test.mjs. Projector SHA-pins both recovery-v1 result/journal pairs and the 17-read cost archive, replays prior quote/state/cost observations, reconciles each row and local receipt identity, independently reapplies the receipt/event/balance validator and uses integer ceiling conversion. Tampered archives are rejected.

## Actual per-row settlement

All values below are raw USDC units (6 decimals; divide by 1,000,000 for token units). Gas is EVM gas units. Local transaction hashes below are from disposable forks, not Base explorer transactions. Lender fee observed locally: 0 for every row. Local snapshots restored: 7/7. Every row matched all three nominal outputs exactly (0-unit delta).

| Head | Principal | Returned | Gross | Local gas | Historical base-only cost | Gross less base-only | Historical base + 30,000 wei priority scenario cost | Gross less scenario |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| parent | 25000 | 25189 | 189 | 367916 | 2360 | -2171 | 2389 | -2200 |
| parent | 50000 | 50352 | 352 | 367916 | 2360 | -2008 | 2389 | -2037 |
| parent | 122875 | 123548 | 673 | 367923 | 2360 | -1687 | 2389 | -1716 |
| parent | 250000 | 250680 | 680 | 367900 | 2360 | -1680 | 2389 | -1709 |
| event | 25000 | 25055 | 55 | 367942 | 2346 | -2291 | 2375 | -2320 |
| event | 50000 | 50085 | 85 | 367942 | 2346 | -2261 | 2375 | -2290 |
| event | 122875 | 122894 | 19 | 367923 | 2346 | -2327 | 2375 | -2356 |

| Row | Local transaction hash | Local actual gas × price (wei) | Local owner ETH debit (wei) | Unallocated excess debit (wei) | Local debit oracle-reference USDC units | Gross less converted local debit |
|---|---|---:|---:|---:|---:|---:|
| parent:25000 | 0x786d47d12f8d45863ee2888aeda445c0c58e84710602aed0f62066eef1373a00 | 889406025056 | 905649993009 | 16243967953 | 2405 | -2216 |
| parent:50000 | 0x92fcbb0b5d0c958ff291c39128bf8af628c31a62c751591a1d8d8dfd75209255 | 889406025056 | 905649993009 | 16243967953 | 2405 | -2053 |
| parent:122875 | 0x8c2249c0a07950a869d32eebb674321f3d7752b352d11232f4256e0ec79559f0 | 889422946968 | 905666914921 | 16243967953 | 2405 | -1732 |
| parent:250000 | 0x20518ded0becfdd91452cdb528ad5fd784b8525d9794922d77bd1d9ebce67582 | 889367346400 | 905611314353 | 16243967953 | 2405 | -1725 |
| event:25000 | 0xb22f4e30e08bd2fd340c6c3c46c0ed713b41b92c7f18489babb9ffe9904c3ecc | 886145625728 | 902043132287 | 15897506559 | 2395 | -2340 |
| event:50000 | 0x9d5d67d7bfbf768474ea8839c3610acdb1d571b39c324092bc6d9ec8852cbd94 | 886145625728 | 902043132287 | 15897506559 | 2395 | -2310 |
| event:122875 | 0x4f21bf2d11feba343c441392211a1f79f51d8c4ea843fb8d826dc09b82006899 | 886099866432 | 901997372991 | 15897506559 | 2395 | -2376 |

The actual disposable-chain fee policy was explicit zero priority fee, not historical market priority. Receipt execution gas equals local gas × effective gas price. Local dev account ETH debits were larger than that product. Differences above are **unallocated**, not assigned to L1/operator fees: the raw local receipts omit those fields. Converting local ETH debit is a reference using historical oracle prices, not actual ETH spent by the owner. No actual Base execution cost or all-in transaction fee was incurred.

## Historical base-fee reference

The 17-read cost observation reconciled both exact historical anchors and observed Aave oracle prices at both. Parent header base fee 2,415,544 wei per gas unit; event 2,401,255. Oracle WETH/USD price 265,433,000,000 and USDC/USD 99,980,000 with base unit 100,000,000 (about $2,654.33 and $0.9998). No feed freshness, wrapping/settlement exchange or source/runtime equivalence is established by these reads. Conversion is a reference only.

For nonnegative wei cost w, reference raw USDC = ceil(w × wethPrice × 10^6 / (10^18 × usdcPrice)). Applied to actual local measured gas times historical base fee (not local effective price). Same gas measurement with added 30,000 wei priority rate is a sensitivity, derived from original published event receipt effective gas price 2,431,255 wei less event base fee 2,401,255. Applying that rate to parent state is explicitly counterfactual. Original published transaction gas 139,144 units and actual L1 receipt field 29,667,195,456 wei concern a different route, code, state and transaction. Its operator fee is unknown. No original receipt fee is reassigned to this research route.

Break-even gas units at historical base-only reference (floor, ignoring L1, operator, priority, deployment and operational overhead):

| Row | Measured local gas | Max base-only break-even gas |
|---|---:|---:|
| parent:25000 | 367916 | 29471 |
| parent:50000 | 367916 | 54889 |
| parent:122875 | 367923 | 104944 |
| parent:250000 | 367900 | 106035 |
| event:25000 | 367942 | 8627 |
| event:50000 | 367942 | 13333 |
| event:122875 | 367923 | 2980 |

Even the best measured row requires gas ≤106,035 at historical base rate before a positive result, versus 367,900 observed. This is a ~71% reduction without other costs. A smaller harness alone is not demonstrated to close this gap; the route needs larger profitable capacity or wider gross spread, not merely a faster scanner. The unquoted reverse direction and other routes are not assessed here.

### Deployment overhead, not included per swap

| Head | Local deployment hash | Local deployment gas | Local execution product (wei) | Historical base-only reference USDC units |
|---|---|---:|---:|---:|
| parent | 0x60641915eb82a5bd1d4419fa06022be98734640e3b243b181cf39ec7168842e5 | 1988259 | 4824100882146 | 12751 |
| event | 0x80053e5aeccfc5e9c93a2e577720c9bae3213edb6d1aee8571470bf06d82239e | 1988259 | 4806077314311 | 12676 |

Each local deployment is separate, not allocated across the snapshot-reverted test transactions. No production deployment or amortization horizon is assumed.

## Optional historical L1/operator scenario closure (not acquired)

The two 2025-06-04 UTC anchors are after Base Isthmus activation, 2025-05-09 16:00:01 UTC, and Fjord activation, 2024-07-10 16:00:01 UTC. [Base Isthmus](https://docs.base.org/upgrades/isthmus/overview), [Base Fjord](https://docs.base.org/upgrades/fjord/overview). Official [Base Isthmus derivation](https://docs.base.org/upgrades/isthmus/derivation) documents GasPriceOracle implementation 0x93e57a196454cb919193fa9946f14943cf733845, runtime Keccak 0x4d195a9d7caf9fb6d4beaf80de252c626c853afd5868c4f4f8d19c9d301c2679, source build commit 9436dba8c4c906e36675f5922e57d1b55582889e. [Base predeploy addresses](https://docs.base.org/specifications/reference/base-contracts) list proxy 0x420000000000000000000000000000000000000F. These are documentation-derived candidate pins, not historical runtime/slot observations. [OP Isthmus predeploys](https://specs.optimism.io/protocol/isthmus/predeploys.html) defines getOperatorFee(uint256 gasUsed); [OP Fjord predeploys](https://specs.optimism.io/protocol/fjord/predeploys.html) defines getL1FeeUpperBound(uint256 unsignedTxSize), a size-based estimate with allowance for signature/compression. Neither substitutes for an actual transaction receipt; no signed transaction needs to be created or retained.

If separately authorized, use the same two canonical headers before/after (4), chain ID (1), each head proxy runtime (1), exact ERC-1967 implementation storage word (1), pinned implementation runtime (1), strict isFjord/isIsthmus bools (2), one getL1FeeUpperBound(128) (1, explicit assumed unsigned size, not measured real serialization) and getOperatorFee for distinct measured gas values (parent 367916/367923/367900; event 367942/367923). Total maximum **22** reads; no dynamic targets or unknown implementation following. Any identity, block, field or ABI mismatch withholds the model. An observed proxy fingerprint still needs independent source review; exact implementation code matching would strengthen the reference, not prove all behavior. Keep quantities integer and report base-only and base+priority+modeled L1-bound+operator sensitivity separately, actual on-chain fees null. All seven already fail base-only; the extra fee lane is coverage, not route admission or justification to continue spending on this route. No such calls were made in this analysis.

## Archived inputs

- parent: result 4440d1b4aa0f40e697090051d5005b78ab8b70adf6c9f99a79b3b00225771430, journal 0f16f550a60b109720dad09455020482a4c61c27a71fe16b03c171b46cebf083
- event: result 9f0ba6730235ead6ee73f5b5c339345d8749a77e0f57f435c89081213b52fbc1, journal e9f6deeaa54f60ffdbbc235c6259db71ca50f1a4816b270a90c2ed316d7503fc
- cost: prefix base-2026-12-31-v4-published-cost-reference-, manifest 8adb3d3adbff8b61fbd5ad3387b27526552ae6995c5ed02d3d07262213fbe010, result 8a35307a92a03eafbd8aa15fa8e80f4b5315c765b6b659a614a7b8b201fbca45, rawResult 9758ec2cac1ee3d4cd84f9b1830eb88a4ee47db235d0c42c6207700fcf9470dd, journal 8ab2587e47398cf92b5b5c6080fc4f61d2e7d8f85e0cabca793db564db248cd1, rawJournal 78f9f9f10e6dfa0ed679fc3871536a8adecc09690b5cd2c3b20f0c17850eb788
- published: file base-2026-12-31-published-arb-cases-result.json.gz, result 92ec626112d4e0bf31ff47bfc0c9d3b07393a8a23b8a6add88c321c76a32ee0c, rawResult e180f3b080dce8fd8bf0260346472eea5431a0a6eb72752b6c8e5bef8ab6e5eb

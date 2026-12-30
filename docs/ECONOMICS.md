# Base cost references (read-only research)

The original gross quote compares independent routes at the same block. It is
not a simulated trade. These cost helpers deliberately do not assume a
candidate execution gas usage, signed transaction size, priority fee, stablecoin
peg, or loan premium implementation version.

## Contract

`estimateBaseCost({ rpc, block, gasUnits, priorityFeeWei, unsignedTxBytes, gasBasis })`

- `block`: scanner pinned `{tag:"0x...",hash:"0x..."}`, not "latest".
- `rpc`: read-only function supporting `eth_chainId`, `eth_getBlockByNumber`,
  `eth_call`. No new permissions needed. Base chain 8453 and block exact
  identity are checked; fee and oracle calls use the pinned tag and block
  identity is rechecked after the calls.
- Candidate gas units, priority in wei/gas, unsigned serialized transaction size
  in bytes: caller-supplied BigInt or null. The optional gas-basis declaration
  "local_fork_measured" does not certify measurement provenance. A missing
  component is null, not zero.
- Output JSON-safe decimal strings of integer units. `components[].wei`,
  `totalWei` and `referenceValueUsdcUnits` are distinct. A total is unavailable
  if any execution/L1/operator component is unavailable. USDC base units are
  withheld if same-block oracle lookup is unavailable; six decimal places.
- `status:"estimate_only"` means an arithmetic scenario with observed
  block-dependent references, not actual route gas, profitability or a fee cap.
  `costs_unknown` means one or more required inputs or observations were absent.

Base execution estimate = supplied gas units × (observed block base fee +
supplied priority fee). L1 fee is an observed `getL1FeeUpperBound` value for the
assumed unsigned serialized byte count; operator fee is observed with
`getOperatorFee` for supplied gas units. If unavailable, no fallback to zero.
These methods access the officially documented GasPriceOracle predeploy.
Aave active oracle address is derived from the pool's addresses provider at the
same block. Check WETH=18 and USDC=6 decimals, USD currency and 1e8 USD unit;
compute ceil(wei × WETH price × 1e6 / (1e18 × USDC price)). This is an
indicative oracle ratio. Neither feed freshness nor executable conversion
is independently validated.

`observeBaseReceiptCost({ rpc, transactionHash })`

Separate read-only historical observation, requires `eth_getTransactionReceipt`
in addition to the methods above. Validates supported ordinary transaction
type, hash, Base chain and receipt block. L2 = gasUsed × effectiveGasPrice, L1
= receipt.l1Fee. Operator fee reconstructed through the same block oracle.
Do not present the reconstructed sum as a pure receipt-proven fee or reuse it
as the cost of a candidate route. Reverted receipts may incur all fees.
If receipt lacks l1Fee, the total is withheld. Deposits are excluded.

`aavePremiumBounds(principalUnits, feeBps)` gives both historical core half-up
and Origin conservative ceil calculation results. Aave's archived v3-core
FlashLoanLogic calls percentMul; its PercentageMath rounds half up.
Current Aave V3 Origin FlashLoanLogic calls percentMulCeil in the simple loan
path. A premium-rate observation alone does not establish which implementation
rounds at a given block. Thus use ceil as a conservative bound, not an exact
measured premium. `evaluateProfit` computes returned − principal − conservative
ceil premium − explicit USDC cost reserve with bigint only; null inputs
withhold net. The outcome is an estimate, never executable profit.

## Reproducible verification

```
node --check monitor/costs.mjs
node --test monitor/test/costs.test.mjs
```

9 tests passed. Fixtures include exact integer rounding, zero/absent components,
non-parity USDC conversion, malformed oracle response, reorg, chain mismatch,
reverted/historical/nonmatching/deposit receipt, and no transaction RPC methods.

Actual public read-only smoke at block 77174809:
`node monitor/cost-smoke.mjs` (isolated harness). Scenario assumptions:
350,000 gas, 1,000,000 wei gas priority and 512 unsigned bytes. Observed base
fee 5,000,000 wei/gas; L2 estimate 2,100,000,000,000 wei; L1 oracle upper bound
8,852,568,598 wei; operator reference 0. Aave observed WETH price 1574.292905
USD and USDC price 0.99974 USD. Total 2,108,852,568,598 wei; indicative
0.003321 USDC. The assumed transaction shape was not measured from an actual
arbitrage.

Independent ordinary public receipt at the same block (tx
0x9ae6557f665e6a3a8af1130e34ddfcc33e2f68e951507ffe0c3b3971b5be045c):
33,005 gas × 10,000,000 wei/gas = 330,050,000,000 wei; L1 receipt
1,934,389,807 wei; same-block operator reference 0. Reconstructed total
331,984,389,807 wei; indicative 0.000523 USDC. Not candidate gas or
arbitrage validation. No transaction sent, wallet/key supplied, or capital
used in obtaining this evidence.

Sources:
- Base chain GasPriceOracle: https://docs.base.org/specifications/reference/base-contracts
- Base configuration: https://docs.base.org/specifications/reference/configuration
- OP stack fee mechanism: https://specs.optimism.io/experimental/contracts/L2/gas-price-oracle.html
- Operator fee spec: https://specs.optimism.io/protocol/isthmus/exec-engine.html
- Aave legacy percentage math:
  https://github.com/aave/aave-v3-core/blob/master/contracts/protocol/libraries/math/PercentageMath.sol
- Legacy flash loan fee:
  https://github.com/aave/aave-v3-core/blob/master/contracts/protocol/libraries/logic/FlashLoanLogic.sol
- Current Origin flash loan fee:
  https://github.com/aave-dao/aave-v3-origin/blob/main/src/contracts/protocol/libraries/logic/FlashLoanLogic.sol
- Aave official Base address book:
  https://github.com/aave-dao/aave-address-book/blob/main/src/AaveV3Base.sol
- Aave oracle interface:
  https://github.com/aave-dao/aave-v3-origin/blob/main/src/contracts/interfaces/IPriceOracleGetter.sol

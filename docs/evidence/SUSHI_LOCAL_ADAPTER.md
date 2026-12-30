# Sushi V3 fixed Base local settlement adapter

Primary deployment source, checked 2026-12-30:

- [Official Sushi Base deployment artifact](https://github.com/sushiswap/v3-periphery/blob/master/deployments/base/SwapRouter.json).
  Blob SHA `2593be5308c01986ffa6a2ef2e4b938220c9ddcb`.
  Its address is `0xFB7eF66a7e61224DD6FcD0D7d9C3be5C8B049b9f`,
  constructor arguments are the Sushi V3 factory
  `0xc35DADB65012eC5796536bD9864eD8773aBc74C4` and Base WETH
  `0x4200000000000000000000000000000000000006`.
  The repository records deployment transaction hash
  `0x3c38c9874bf087fcf3c6557131ad536d5b86e8e3c53e307596603fb3f51168fc`.
- [Official Base chain ID artifact](https://github.com/sushiswap/v3-periphery/blob/master/deployments/base/.chainId)
  contains `8453`, blob SHA `2a0c26389cd62830178e84e909c72c5fc8855cea`.
- [Sushi SwapRouter ABI](https://github.com/sushiswap/v3-periphery/blob/master/contracts/interfaces/ISwapRouter.sol)
  and the Base deployment JSON contain the eight-field
  `exactInputSingle((address,address,uint24,address,uint256,uint256,uint256,uint160))`
  tuple, which specifies token in, token out, fee, recipient, deadline,
  input amount, minimum output and sqrt-price limit.
  Its selector is `0x414bf389`. It is not the seven-field
  SwapRouter02 call, and no arbitrary RouteProcessor calldata is used.
- [Official Sushi SDK](https://github.com/sushi-labs/sushi/blob/master/src/evm/config/features/sushiswap-v3.ts)
  documents the same Base factory, standard fees 100/500/3000/10000,
  and init code hash
  `0xe34f199b19b2b4f47f68442619d555527d244f78a3297ea89325f843f87b8b54`.
- [Sushi factory interface](https://github.com/sushiswap/v3-core/blob/master/contracts/interfaces/IUniswapV3Factory.sol)
  defines the registered pool lookup for a specified pair and tier.

The contract uses only a constructor-selected allowed intermediate (WETH,
cbBTC, EURC, or USDbC) against native USDC; these addresses match the
read-only monitor's fixed Base asset registry. Fee and pool are immutable.
The constructor refuses every chain except disposable local chain 31337,
missing code, router factory or WETH mismatches, and a pool address that
does not agree with nonzero factory registration and deterministic CREATE2
derivation. Bindings and chain ID are rechecked before a swap.

Caller and adapter must use exact approvals. The adapter checks both
caller debit and adapter credit, clears and independently verifies the
router allowance, checks that precisely the supplied input was consumed,
preserves any pre-existing input/output balances, and matches caller
output against the router result and floor. Partial consumption, false
allowance clearance or nonstandard transfer balances revert atomically.
No arbitrary target, selector, token pair, tier, path or recipient can be
supplied. The router deadline is the current local block timestamp.

This is an isolated local execution study only, not an authorized public
deployment. Sources above establish the documented Base addresses and ABI,
not the current executable state of any contract. Local fixture tests use
synthetic bytecode placed at the exact addresses on an empty non-forked
Hardhat chain; they do not demonstrate live Base liquidity or compatibility,
positive arbitrage, fees, gas, security clearance or permission to trade.
No public RPC, signing key, live asset, or live wallet was used.

## Local verification

- Targeted run:
  `npx --no-install hardhat test --config hardhat.local.config.ts test/local/LocalBaseSushiAdapter.test.ts`.
  Compiled 16 Solidity files successfully, eight tests passed.
- Initial full local suite exposed an address-fixture collision with an older
  local adapter test that had already installed synthetic bytecode. The Sushi
  suite now checks the in-process Hardhat network name, chain ID and absent
  fork configuration, then resets that disposable local chain before and
  after its tests. No contract or validation expectations were weakened.
- Final `npm run test:local`: 21 passing (2 existing Base, 8 Sushi,
  11 settlement). The synthetic tests include each fixed token and tier,
  valid two-direction exact settlement, retained balances and allowances,
  invalid registry/binding/pairs/amount/approval, slippage, partial input,
  misleading outputs and nonstandard token accounting.

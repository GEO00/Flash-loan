# Bounded three-leg local settlement research (synthetic)

This checkpoint adds `contracts/research/LocalMultiHopArbitrage.sol`,
`contracts/research/LocalMultiHopMocks.sol`, and
`test/local/LocalMultiHopArbitrage.test.ts`. No public deployment script,
wallet, signing integration, live transaction, network route execution or
arbitrary calldata path is added. The constructor, execute/callback and
recovery paths refuse every chain except 31337.

## Exact supported shape

Only a three-leg closed triangle is admitted:
native Base USDC → intermediate A → distinct intermediate B → native USDC.
A/B are different members of the fixed WETH, cbBTC, EURC, USDbC allowlist
used by the read-only market research. No additional hop, repeated asset
or repeated adapter/pool is admitted. Loan principal is positive and
bounded by 100,000 USDC in raw six-decimal units, consistent with the
monitor bound. Every leg has an independently supplied positive floor.
The final floor must cover principal, maximum premium and minimum profit.
Deadline must be current and no more than 300 seconds ahead.

Constructor inputs are a fixed lender and a bounded 3–16 entry registry.
A declaration names an adapter, its pool and canonical sorted token pair.
Every entry must have code and a valid distinct allowlisted pair; adapter
and pool targets are globally unique, including cross-target reuse. The
contract only permits route selection by three indices from this sealed
registry; it defines no registry write method after construction. The
fixed adapter interface requires token0(), token1(), poolAddress() and
swap(tokenIn,tokenOut,amount,minOut,recipient). Constructor and pre/post-leg
checks verify these declaration identities and captured code hashes.

This binding cannot establish that supplied contracts have passed an
independent audit; the trusted operator must review the registry and
adapters. In particular, a code-hash check on a proxy does not verify
its implementation or permissions. Existing real Base fixed pair
adapters are not verified cross-intermediate adapters. No actual A↔B
swap capability should be inferred from the synthetic registry.

## Atomic settlement invariants

Execution is owner-only, nonreentrant and blocked while paused. A typed
request is ABI encoded and hash-bound to one callback from the fixed
lender, with initiator, borrowed asset/quantity, terms and stage checked.
Lender identity is also checked against its constructor-time code hash.

Initial balances of USDC and both route intermediates are recorded
before the loan. Each leg receives only the exact measured output of the
previous leg, checks input spend and output credit, and clears/verifies
its approval. The complete token balance vector is checked at every
step, including any unrelated allowlisted intermediate with code at
entry. No preexisting intermediate or USDC is treated as trade proceeds.
Repayment uses exact principal plus actual premium, checks that approval
was consumed and the expected token balance remains, then pays only
measured profit with both owner credit and retained balances checked.
Any assertion failure rolls back the full transaction.

Recovery is a separate owner-only, paused, local-only path for fixed
allowlisted assets, with exact balance and payout validation.

## Synthetic verification

The fixture places synthetic ERC20 code at the allowed token addresses
on an explicitly non-forked in-process Hardhat chain. All adapters have
synthetic fixed pairs and pool markers; the lender is a local mock.
Raw integer amounts below are fixture values, not market prices or
estimated real USDC proceeds:

- Forward triangle input 1,000 → 1,100 → 1,210 → 1,210; synthetic premium
  5 and exact synthetic payout 205, with prior holdings preserved.
- Alternate approved first leg input 1,000 → 1,200 → 1,320 → 1,320;
  synthetic premium 5 and payout 315. Reverse intermediate order also
  settles the same approved registry edges without modifying the registry.
- Failed routes include below-floor/loss output, partial input, dishonest
  amount or underpayment, rogue third/unrelated asset changes, changed
  adapter binding/code, repeated assets or targets, invalid callback
  fields or repeat/missing callback, excessive premium, skip repayment,
  non-owner/paused execution and sticky allowance/incorrect profit payout.

Actual command results:

- `npx --no-install hardhat compile --config hardhat.local.config.ts`:
  24 Solidity files compiled on the isolated checkout. Subsequent guard
  changes recompiled 2 affected files.
- `npx --no-install hardhat test --config hardhat.local.config.ts test/local/LocalMultiHopArbitrage.test.ts`:
  11/11 passing. Two early fixture runs each had one matcher expectation
  that supplied a shortened revert-message string; both were corrected
  to the exact reason emitted by the intended guard. No contract guard was
  weakened. Tests run a guarded reset only on the non-forked in-process
  Hardhat chain, before and after the suite.
- `npm run test:local`: 60/60 passing, including all integrated existing
  local fixed adapter and settlement tests.
- A separate isolated in-process Hardhat configuration using chain
  31338 passed one negative test: construction rejected with
  `Local chain only` before any lender/registry checks.

These are synthetic software verifications, not real on-chain
cross-intermediate liquidity, profitability, execution, gas, MEV
resistance, protocol deployment or security validation. Public/fork
quotes or candidate discovery remain separate from this local executor.
No external RPC or live financial action was performed for this study.

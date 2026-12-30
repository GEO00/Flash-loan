# Legacy executor characterization (December 30, 2026)

This is a local-only reconciliation of the historical test suite, not a production smart-contract audit or a claim that the legacy executor works. Do **not** deploy either historical executor, enable any legacy bot, use its accounting as evidence of profit, or fund these contracts. The separate local-only research executor is a different implementation and must retain its chain guard.

## Reproduction and scope

The historical file `test/FlashLoanArbitrage.test.ts` is preserved verbatim. Running it against the current compiled ABI reports **0 passing, 16 failing**. All 16 failures are the same fixture-level ABI argument error: the test supplies 3 arguments to a constructor that takes 8; none reaches the assertion it purports to test. The new file `test/legacy/FlashLoanArbitrage.characterization.test.ts` guards Hardhat network name and chain ID 31337 **before** creating any locally funded development accounts or mock contracts. It reports **16 passing** in approximately 4–6 seconds. The first run used existing Solidity 0.8.10 artifacts; a separate fresh integrated Hardhat run compiled 49 Solidity files successfully and passed 16/16. After tightening the TypeScript ABI call typing, the final exact file passed the strict targeted TypeScript check and all 16 runtime tests again. All state changes occur in a disposable local EVM; there are no real protocol calls, real assets, external transactions, network signers or real funds used.

Reproduce the intentionally failing baseline (archaeology only):

```sh
npx hardhat test --no-compile test/FlashLoanArbitrage.test.ts
```

Run the characterization after compiling locally:

```sh
npx hardhat compile
npx hardhat test --no-compile test/legacy/FlashLoanArbitrage.characterization.test.ts
```

The second command does not implicitly run the historical Base Sepolia monitoring suite. Never use a public-network override. `--no-compile` presumes a successful compile on the current source. The initial tested artifacts were from the previous compiled checkpoint; their build-info identifies compiler 0.8.10 and exact source/import closure checks found no mismatches for the three artifacts used (19 sources for `FlashLoanArbitrage`, 8 for `ResearchToken`, 6 for `TradeRecorder`). The fresh integrated run then compiled on the exact source. The final exact test file also passed this targeted strict type check (the old repository-wide scripts are not implied type-clean):

```sh
npx tsc --noEmit --target ES2020 --module commonjs --moduleResolution node --esModuleInterop --skipLibCheck --strict hardhat.config.ts test/legacy/FlashLoanArbitrage.characterization.test.ts
```

No compiler or generated artifact is committed.

## Historical assertion reconciliation

| Historical test(s) | Current behavior | Evidence in the new characterization |
|---|---|---|
| Deployment: owner, factory, router (3) | Eight constructor parameters; actual getters retained. | Exact stored values, owner, default deadline, paused state, recorder empty. |
| Aave pool provider (1) | No `POOL()` getter or Aave V3 `executeOperation()` callback in this legacy contract. | Explicit ABI absence. No claim of Aave loan support. |
| Starts without supported tokens (1) | Both `isTokenSupported` and `whitelistedTokens` start false. These are independent maps. | Both empty and whitelisting fails to unlock the route. |
| Owner pause, non-owner pause, owner unpause (3) | Admin transitions exist. | Actual local owner and non-owner transitions, including repeat rejection. |
| Add and remove tokens (2) | The old `addSupportedToken` and `removeSupportedToken` functions are absent. `whitelistToken(address,bool)` only modifies the whitelist. | Whitelist create/revoke events, invalid zero address, non-owner denial. |
| Owner and non-owner withdraw (2) | No `withdrawToken(token,recipient,amount)`. Current `recoverStuckTokens` transfers each entire retained token balance. | Synthetic ERC-20 mint, full recovery, empty balance, invalid/non-owner denials and balance unchanged on rejection. |
| Aave and Uniswap execution (2) | Aave ABI absent; Uniswap callback present but no external legacy initiation function. Nonzero address getters are not execution proof. | Missing ABI, paused and unrelated-caller negative checks only. No borrowing or trading attempted. |
| Find optimal V3 path (1) | Historical `_findOptimalV3Path` unavailable; current `getOptimalPath` is fixed fee and requires an unreachable supported-token map. | Both whitelist items set but actual path call rejects. |
| Execute optimized V3 swap (1) | Historical test checked only router address, therefore no execution evidence. | Constructor/router getter verified, no swap readiness claim. |

The characterization additionally checks constructor and setter validation boundaries and explicitly labels three adverse legacy behaviors as blockers; passing these tests means the behavior has been reproduced, **not that it is desirable**.

## Confirmed legacy blockers

- **Incompatible ABI and state model.** `FlashLoanArbitrage.sol` and the separate `FlashArbitrage.sol` remain divergent designs. Neither should become the default executor by changing a script or ABI. The tested contract has no supported-token management API although `getOptimalPath` requires this independent map; actual owner whitelisting leaves it unsupported.
- **Risk-boundary mismatch.** Constructor permits minimum profit as low as 1 basis point while its setter rejects below 50. The legacy code's `maxSlippageBps` setting is not a reliable execution gate: actual `FlashLoanArbitrage.sol` swap routines pass a zero minimum output. Recorded setter tests do not prove the parameter is applied correctly.
- **Callback and asset accounting not safe.** Static source review shows callback authorization is not tied to an authenticated active request and trusted canonical pool identity. The checked-in wrapper's `pool()` member is not in the installed official `@uniswap/v3-core` pool immutables interface. The callback does not implement a demonstrated two-leg, same-asset balance-verified settlement; it compares raw token amounts and merely approves repayment even though the V3 interface calls for repayment within the callback. No attempt was made to exercise or exploit that unsafe path. The negative tests for paused and unrelated ordinary calls are intentionally narrow.
- **Recorder cannot be authoritative.** `TradeRecorder.recordTrade` permits arbitrary callers, accepts supplied metrics without verifying a swap, saves a previous block hash in its transaction-hash field, and assigns `gasleft()` to a field labelled gas used. A zero-value fictional local record from an unrelated development account is accepted in the characterization and its stored hash differs from the local transaction receipt. It must not be shown as verified executed trade or used for real profitability calculations.

These findings are source and local state evidence, not exhaustive security coverage. No public addresses, deployed legacy states, arbitrary public callbacks, signatures, external transactions, wallets, or real funds were examined or used. A current, independently reviewed fixed-route executor must establish actual lender callback/request binding, exact asset/repayment and realized balance accounting, per-leg slippage, deadlines, approval cleanup, and real fork-state tests. The existing `monitor/legacy-disabled.mjs` entry point should remain in place.

## Handoff policy

Preserve the historical failing file and its failure record for reproducibility. The maintained local legacy suite should run the new characterization explicitly; the old suite can remain available only as a separately labelled baseline command that is expected to fail. Keeping obsolete assertions out of the normal maintained test target is not silent deletion or a substitute for fixing the old executor. Any live proof, independent security audit, genuine profitable-path validation, and separately authorized deployment remain gated.

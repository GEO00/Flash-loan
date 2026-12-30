# Review checkpoint — 2026-12-30

Original reviewed commit: `7859a81b1e81b18239e140a1e1ae0c0f68d904dd`.

## What now works

- A dependency-installed, local read-only web app. Actual Base mainnet JSON-RPC queries pin the two independent swap quotes to the same block and validate the chain, block age/hash and token decimals. Both route directions use the first leg's actual output amount. The separate Aave V3 premium reference is read at the same block, but does not imply permission, liquidity or successful borrowing. Costs are not invented; estimates require explicit fee and gas assumptions.
- The new local-only settlement experiment is actual Solidity/EVM execution. It uses a mocked lender and adapters, an owner-only initiation, one expected callback, fixed assets/adapters, min-return and min-profit bounds, bounded deadline and premium, exact balance accounting, repayment before profit, and reset allowances. The constructor rejects nonlocal chain IDs. This is not a live Aave or DEX adapter.
- Root npm start and scan no longer start a wallet-enabled legacy bot. Root deployment/integration scripts deliberately fail closed. Existing legacy source is untouched except for the root configuration and documentation. The local deployment tooling has no live networks or private-key configuration.

## Evidence

| Check | Actual result |
|---|---|
| Lockfile install | `npm ci --ignore-scripts` succeeded with a writable npm cache; earlier default cache failed because the environment was read-only. |
| Monitor tests | 7 passed: historical log persistence/reopen and invalid-row rejection, precision, route input and same-block correctness, wrong-chain/stale/reorg refusal, unavailable quote, RPC method/response rejection, loopback HTTP. |
| Local EVM tests | 8 passed: exact repayment/profit and retained balances, loss rollback, authorization, fee/deadline/pause, slippage/mismatch/missing repayment, reverse direction, duplicate callback rejection, recovery permissions. |
| Build | Syntax checks and local Solidity compile passed. |
| Retained Solidity | Original 53 files compiled successfully; full tree also compiles with local research additions. |
| Historical test suite | 0 passed, 16 failed in the old FlashLoanArbitrage suite. Its test fixture calls the current eight-argument constructor with three arguments. Not silently counted as green. |
| Real browser | Chromium at 390×844 and 1440×900, both actually rendered live read-only quotes with correct unknown-cost state and no horizontal overflow/page exception. Initial consecutive public-RPC request failed; subsequent spaced scans worked. |
| Mainnet sample | At Base block 77,173,331, 1,000 USDC independently quoted round-trips returned 994.027784 and 988.321750 USDC respectively (gross −5.972216 and −11.678250). Observed Aave V3 fee reference 5 bps. Gas not assessed, net withheld. Sample only, not current advice. |
| Deployment, live trading, audited profitability | Not performed or established. |

Tests use deterministic local fixtures where appropriate; public market quotes and browser interactions above are actual execution with real read-only market inputs. No private key, wallet, funds, transaction broadcast or production deployment used.

## Why the historical executor stays disabled

The repository contains two divergent flash-loan contracts, legacy and newer bot paths, inconsistent ABI and constructor/deployment configuration, and separate dashboards. The original deployment path includes placeholder protocol addresses. Callback trust, exact same-asset repayment, slippage, accounting and live adapter compatibility need independent review. Merely compiling is not proof that money-handling code is correct. No production fix is claimed for the historical executor.

## Next implementation gates

1. Extend the verified public ABI/chain adapter registry with more *independently validated* routes, improved health/rate-limit controls, and a real fee/gas pipeline. The read-only watcher now persists bounded timestamped public observations. Avoid unsupported claims from stale/off-chain price estimates.
2. Build a single conservative executor using real, documented venue adapter interfaces; verify protocol/asset/liquidity and fee at the selected state. Exercise exact fork-state atomic simulation before testnet.
3. Independent smart-contract security review, paid/unpaid cost measurements, slippage/MEV/latency analysis, and a separately approved isolated testnet pilot.
4. Only after those gates consider a live signer and real funds. The present dashboard does not request them.

The original frontend and ancillary AI/monitoring modules remain in source as historical prototypes; they are not part of the supported review entry point.

## Follow-up: actual watcher and history

The local watcher recorded two actual successful Base snapshots on distinct
blocks 77,174,424 and 77,174,612, then stopped cleanly (exit 0). No transaction
or signer was used. Historical records are bounded, local, ignored by Git,
and contain only public quote observations, not credentials or wallet data.
An additional history test passes, for seven monitor tests plus eight EVM
tests (15 passing). Historical performance is not an execution backtest.

A subsequent actual scan recorded block 77,174,809 and released the exclusive
writer lock on graceful termination. The local history endpoint and mobile
browser retained the first two recorded snapshots after a page reload;
the fresh scan queried block 77,174,696. History is kept distinct from
current quotes. No recorded data was committed.

## Actual pinned Base fork protocol proof

An attempted older Hardhat fork failed on the current Base hardfork
activation history rather than a contract assertion. The current official
[Base tooling guidance](https://docs.base.org/sdks/base-anvil) recommends
Foundry v1.9.0+ for Denim. The official Foundry v1.9.0 Linux archive was
downloaded and matched the publisher release SHA-256
`8d17599b42e3139f1a9c171be3798c4ed8e743ae17b84cc3435e57bf2a51ae99`.
No external tool binary is committed.

The disposable Anvil fork was pinned at actual Base block **77,174,809**,
with local chain ID 31337. Actual Aave V3 data-provider calls confirmed
USDC flash loans enabled, reserve not paused, fee 5 bps. The real
Uniswap and Aerodrome router adapters were deployed exclusively to the
local fork, fixed to the verified pair and addresses. Both real swap
directions were rejected at the second router's minimum-output guard:
gross quoted returns 994.037773 and 988.318419 USDC against 1,000 USDC
principal and 0.5 USDC lender premium. No retained balances or lender
allowance changed after the failed calls.

A separate real Aave lender repayment probe used local development ETH
to acquire the USDC premium through the real Uniswap router on forked
state. It borrowed **1,000 USDC**, repaid **1,000.5 USDC**, local receipt
status 1, zero remaining probe balance/allowance, and only 0.5 USDC
deducted from the local development account. This proves actual callback
and lender repayment on that pinned state, not a profitable arbitrage.
All deploys and transactions were local to the disposable fork. The local
guard refuses any nonlocal chain. No live wallet, funding, broadcast,
mainnet gas cost or signed public release verified. Real profitable-path
simulation, current liquidity/gas, additional venues, independent
security review and any external deployment remain separate gates.

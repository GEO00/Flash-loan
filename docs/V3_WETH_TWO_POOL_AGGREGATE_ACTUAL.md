# Actual WETH/USDC historical aggregate preflight — partial, withheld

The fixed ten-read historical profile attempted optimized two-stage state collection for two standard Uniswap V3 WETH/native-USDC pools (fee100 and fee500) at block 77,474,371. This was an independently reviewed read-only historical acquisition, not a live benchmark or a trade. The exact profile ran 23:00:05.049–23:00:21.665 UTC, December 31, 2026. Nine of the ten planned origins returned; chain/header, all five runtime byte witnesses and all 20 phase-A child bytes matched. The phase-B wrapper contained 12 responses. Two failed. The collector stopped, did not request the final header, and withheld every state/route projection. No retry was attempted.

## Actual root cause: dense initialized tick words

| Phase-B word | Pool fee pips | Bitmap population | TickLens gas-used report | TickLens result |
|---:|---:|---:|---:|---|
| -792 | 100 | 32 | 391,979 | success |
| -791 | 100 | 22 | 280,672 | success |
| -790 | 100 | 20 | 258,937 | success |
| -81 | 500 | 121 | 1,364,209 | success |
| -80 | 500 | 250 | 2,000,602 | failed, empty return |
| -79 | 500 | 256 | 2,000,616 | failed, empty return |

Each TickLens subcall was capped at 2,000,000 gas; the two failures have empty return bytes. Both dense words had successful prior direct historical reads at the same block hash and identical calldata (250 and 256 populated ticks). Every other phase-B child return matched the previously archived direct bytes. This strongly indicates the fixed child gas budget was exhausted. We cannot establish the exact EVM exception from empty return bytes alone. It is not evidence of unavailable market liquidity or a losing/profitable route.

Atomically accepted child coverage: **20/32**. Diagnostic comparison only: ten of 12 phase-B child bytes agree; none of phase B is promoted without full verification. Final historical header recheck absent; **0/4** route rows and **0/8** exact legs evaluated from this acquisition. No state snapshots, current/executable verification, or profit inference. Historical direct rows previously reproduced remain a separate source; they do not substitute for the failed new aggregate scope.

The failure identifies an optimization opportunity: select a source-compatible amount-specific traversal window from anchored spot state and exact bitmaps, fetch only the initialized tick information actually required with explicit incomplete-coverage abstention, and measure a distinct bounded acquisition profile. Do not silently relax the gas cap or retry the same scope. Dense full-word enumeration can be wasteful and makes an unbounded latency strategy less suitable for the observed 200 ms cadence.

## Frozen actual archive replay

- Declaration SHA-256 `7bfd2b22768fba2e24de79a78ba464c7d018dcb37af08ae7a4bb3b3a5754bc07`
- Result gzip `c5d1b54585f151bff2b3222d33c6ab6c7f41f324568f09087ef65de6fe6c1406`, decoded `16729df195f9c3a7c4ed321d479d96cd05177ba574cd33ddee48bb34161c5106`
- Journal gzip `4d9a4032b01f591da94e2dc82c70b887b88c9267e381f0e645c77d048bf6bccb`, decoded `a7e9440e9d604c2fed5ee2cea777a516f70feb6527795e20d9f13e828db6c4ff`
- Independent actual archive replay verified 9/10 origins, all error tuple details and the 20/32 withheld atomic boundary.
- `node --test monitor/test/v3-weth-two-pool-aggregate.test.mjs monitor/test/v3-weth-actual-aggregate-failure.test.mjs` — historical fixture and actual archive regression are distinct. No synthetic profitability evidence.

# Offline exact amount-only WETH/USDC 100/500 profile

This new private research amount profile is not a live transport or execution gate. It uses the fixed standard Uniswap V3 WETH/native-USDC 100/500 pool identities, exact integer step arithmetic and strict tick coverage. Its historical comparator independently loads the pinned prior direct archived state, not the partial new aggregate attempt. The four exact historical direct quote rows and all eight raw legs (amounts, resulting price/ticks and crossing counts) match independently:

| Principal (micro-USDC) | Returned (micro-USDC) | Gross |
|---:|---:|---:|
| 10000000 | 9995039 | −4961 |
| 10000000 | 9992770 | −7230 |
| 1000000000 | 998556349 | −1443651 |
| 1000000000 | 998330185 | −1669815 |

These amounts are from historical direct state/quote evidence; they are not results of the partial new dense TickLens acquisition. All gross returns are negative. No fee or probability assumption promotes a row.

The calculator is privately wrapped by the pure in-memory shadow coordinator. It owns the clock and fixed message flow and only accepts exact observed-head state projection when the eight origins have completed, five code witnesses matched and final recheck succeeded. Unknown traversal or unavailable ticks abstain rather than extrapolate. An invalidated or stale state, response mismatch, clock reversal, disconnect, teardown or conflicting header does not return valid current rows. The caller-injected transport is explicitly offline and cannot establish real provider origin. There is no live source metadata rebind of the older historical gate, generic snapshot admission or transaction submission. All `currentVerified`, `candidateEligible`, `executable`, settlement and network authorization flags remain false.

```
node monitor/v3-weth-amount-only-profile.mjs
node --test monitor/test/v3-weth-amount-only-profile.test.mjs
```

Five focused tests and the independent review passed. Fixture transport simulates valid and invalid inputs only; it is not evidence that the new collector works on a real endpoint. Actual dense-word acquisition needs a distinct selective acquisition profile with explicit coverage limits and independent review, before prospective timing research.

# Conditional historical single-pool nominal output holding ceiling

Offline replay uses exact sealed B2 compressed result/journal and deterministic reconstruction. Scope: eight original pools, each direction at 10 and 1,000 whole input-token units (6 decimals). These are nominal token amounts, not guaranteed USD value. All 32 rows retained. No new quote, provider, gas, profit or current inference.

Proof condition: if a single pool begins with H raw units of an output token, its reported ERC20 balance is truthful, no external/injected/minted/rebased/callback-sourced output units are credited before or during the transfer, and an ordinary transfer cannot credit more raw units to the recipient than debited from the pool, any pool-funded recipient output is at most H. This cap includes all raw holdings, including admin amounts that may be unavailable, so is intentionally generous. It neither establishes successful swap, input consumption, actual ordinary transfer semantics, usable liquidity nor source bytecode equivalence. Conditions are not independently proven for these contracts. In particular token-specific transfer logic, external funding, later state changes or injection can invalidate the cap. No multi-hop or path return is derived. Comparing counts of raw units for different six-decimal tokens is not a valuation or profit calculation; token parity is not assumed.

Results: 16 conditional caps, 16 withheld (four EURC pools × directions × two amounts), all 16 numeric caps below the nominal input-token quantity. This last result is only a quantity comparison across different token identities. The zero-balance pool is retained as an observed nominal cap of zero; unavailable remains null.

| Standard row | USDC→USDbC maximum nominal output units | USDbC→USDC maximum nominal output units |
|---|---:|---:|
| 0 | 1015296 | 985246 |
| 1 | 0 | 0 |
| 2 | 103032 | 97007 |
| 3 | 108045 | 99965 |

One USDC admin unit in row 0 is included in raw token holdings, and is not asserted available. These observed small holdings are useful evidence against spending quote budget on this specific historical cohort, not a general Curve-market claim. No lens, quote, route eligibility, execution, or net return is established. Both assets' source behavior, exact deployment source and future state remain unresolved.

Tests: node --test monitor/test/curve-ng-holding-cap.test.mjs. Two tests verify raw integer/zero/unknown/invalid range, explicit conditional scope, exact 32-row replay and archived result consistency. No origin reads.

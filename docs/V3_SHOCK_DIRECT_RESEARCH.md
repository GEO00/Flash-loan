# Shock-conditioned before/after direct quote experiment

This is observational research only. The two earliest observed ≥$1,000 signed native-USDC swap/cumulative pressure triggers from the fixed WSS cohort are not arbitrage evidence. Exact parent/event canonical headers and scoped event-log reconciliation must both pass before a manifest can be generated. Both source anchors are retained; neither is replaced on failure. An archive without both reconciled anchors withholds the entire new four-head lane.

The planned denominators are 48 direct route-size-head rows and 24 matched before/after route-size pairs. Each WETH/native-USDC trigger has six ordered distinct cross-pool routes touching the trigger pool from the four previously reviewed UniV3/PancakeV3 common-tier pools. Every path at $10 and $1,000 is included. Order is chronological anchor, parent then event, principal ascending, ordered pool-ID pair lexicographic. Quote cache keys bind exact block hash, pool, token-in and amount. Every amount into leg two is leg one's returned amount; zero output, clipped price limit or explicit revert cannot produce a numerical closing quote.

Budget: one chain read, per head 28 identity/pre-header reads, one reserved post-header reread, and no more than 20 unique direct quote reads (8 unique first legs and at most 12 second legs). Maximum 197 new reads plus 11 exact reconciliation reads = 208, below the combined 215 cap. The historical exact-hash registration, pool/token/fee getters, 6/18 decimals, and matching pool/factory/quoter runtime hashes are re-observed per head. Pool factory getter and tick spacing are intentionally not independently re-read at these new heads; they were earlier reviewed and are not needed to issue these direct fee-tier views. This does not establish local state completeness, source bytecode equivalence, executable quotes, or deployment readiness.

Aave premium reference is an exact getter observation only, not verified availability or execution fee. The fixed illustrative $0.05 USDC reserve is reported separately from gross and historical Aave fee-reference-only estimates. Actual gas and loan feasibility remain unknown; a paired economic comparison is present only when both exact rows are available. These differences are not profitability. A provider error halts with all later rows retained as unattempted; absence of the exact final canonical recheck withholds already-valued affected rows. Quote-specific explicit EVM revert is retained separately. No retry/fallback, no wallet/signing/transaction, no paid plan. The CLI requires the exact frozen manifest SHA and independently verified raw+packed archive SHA and replay. Synthetic fixtures are explicitly labeled, and raw archive replay is offline.

## Actual predeclared before/after quotation

Final approved cost-aware manifest SHA
`82b27353f73d742875555d76db8d33489f5b52046ea2a58ce2709a692315c942`,
collector `85676182b35f2132d5b5fef9f437cc7a8ad809bb7a082ba17fee19e31fc36504`.
Single dedicated historical read-only acquisition 05:00:10.330 to
05:02:31.603 UTC (141.273 s), min observed separation 525 ms.
All 197 origin reads completed (1 chain, 4 pre/post header pairs,
16 registrations, 16 pool/8 factory/8 quoter runtime checks,
8 precision, 48 pool identity, 4 premium-reference reads and
80 unique direct quote views); 16 exact in-head quote cache hits.
All 48 planned rows directly quoted, all 24 paired route-size
comparisons complete, no unavailable, withheld, retry or failure.
Combined exact reconciliation + quote requests 11+197=208 ≤215.
The 5 bps observed reference getter at all four heads is not
verified lender availability or actual cost; the separate $0.05
budget remains illustrative.

| Anchor / phase | $10 best gross / fee+reserve (USDC) | $1,000 best gross / fee+reserve (USDC) |
|---|---:|---:|
| 77511950 parent | −0.001157 / −0.056157 | −0.577300 / −1.127300 |
| 77511951 event | −0.001701 / −0.056701 | −0.612633 / −1.162633 |
| 77511963 parent | −0.002600 / −0.057600 | −0.405810 / −0.955810 |
| 77511964 event | −0.002690 / −0.057690 | −0.414687 / −0.964687 |

Best among selected direct observations only. 11 matched path-size
pairs improved gross, 13 worsened, none unchanged. The maximum
same-path gross improvements were $0.003048/$0.304698 at the
first anchor ($10/$1,000) and $0.001399/$0.139780 at the second.
Every gross, reference-fee-only and assumed-reserve scenario remained
nonpositive. Price movements and relative gains did not create a
demonstrated profitable direct-view route. No causal claim of the
trigger's effect, current view, executed swap, or actual costs.

Actual packed result SHA
`5fa025c93fd8003adc7ff10ab90eb125560acd3e32e699cfa79cbd33caf09f6a`
(319,601 bytes); decoded
`0b4a7ae347b7f8a61ae6e95e3b7cfc6d5b20640c4f86f2822768d175aefb4394`
(1,486,990 bytes). Separate packed journal
`9d90e43cdb302b484a27162f40ec9537e9e2af1072cadb71421e89e229b64a19`
(317,147 bytes); decoded
`3a35bed80e065b8989893a9c1eccf9329c2141a457f16d82bfe05ee88a7fa77e`
(1,294,274 bytes). Root separately checks all the sealed artifacts,
regenerates the manifest from both reconciled trigger receipts and
the older runtime references, and replays the independent journal;
see `monitor/test/v3-shock-direct-actual.test.mjs`.

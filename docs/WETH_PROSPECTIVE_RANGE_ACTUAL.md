# Actual prospective WETH low-fee historical range cohort

The distinct 06:53–07:00 UTC frozen declaration ran once at 06:53:01.397–06:53:32.470 UTC on 2026-12-31. It completed **42/47 maximum read-only origin requests** (31.073 seconds, minimum 527 ms observed post-response spacing). Provider session stopped. The earlier unexecuted 06:45 proposal was not used. Exact manifest SHA e2e4d8b99b4362cce720ff3e4adcc6ab62593a589a45dc6b1d8777dc561de4dd.

One validated latest header L=77548052 established exactly 300 blocks 77547743–77548042, 30 ten-block ranges, 1,200 pool/block cells for four historical ordinary V3 WETH/native-USDC pools. The returned records totaled 75 logs, 69 recognized Swap events and 6 other events. Pancake100 returned 38 swaps; Uni100 24; Uni500 7 plus six other events; Pancake500 returned no scoped logs. No absent-event state, provider completeness, independent consensus or actual market-wide volume claim.

Fixed non-economic selection: one qualifying positive sign event (native USDC signed movement ≥1,000), **1,068.295668 USDC on Pancake100** at block77547770 log5. No negative-stratum event at threshold; retained missing without replacement. Both event and parent exact headers reconstructed, parent77547769, and exact event hash-only scoped log identities matched. All numeric range endpoints and original latest anchor rechecked. This is a selected historical returned event, not a price discrepancy, trade or profitable opportunity.

The one actual reconciled parent/event pair is eligible only for a **separately frozen** historical spot+active-liquidity observation at those two exact hashes. No quote, fee execution, availability, actual borrowing, actual cost or current market state was established. No provider retry or wider scope.

- Result compressed SHA24a8055a646f219c00fbfe72f756dc7dc4258cd91f22a8ba30b8acfe025d4b82; decoded SHA1f523174ef3060b44f99bd6abe826e8d07b31dd07b4fd3375810c433445541e7.
- Journal compressed SHA822d84cd2118704b389655349c6f5d6772609d9ef5620032f2960fd9a4663769; decoded SHA5be9095c3c221ad16f1d846b227c887c0aed9cc328a2af5ca18f2966f4356f9c.
- Independent compressed-only replay: `node --test monitor/test/weth-prospective-range-actual.test.mjs`. No external data required to reproduce.

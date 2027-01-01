# Actual V4 parent state and finite route-path prerequisite

All 8 exact historical read-only origins completed 2027-01-01 01:50:21.966–01:50:33.052 UTC (11.086 seconds first-to-last, minimum completion-to-next-start 1,207 ms). Both exact canonical parent headers reconstructed and matched the frozen parent 77428675, hash `0x35b7981f2252d859831bcd44b0f58a16e8720250467d1b1d4a280bd7df93e980`. All five storage reads used EIP-1898 exact parent canonical hash. Existing actual manager code archive replayed instead of issuing a duplicate code query.

| Actual observed or decoded parent value | Result |
| --- | --- |
| Pool Slot0 sqrtPriceX96 | 21876646063493594267767 |
| Active tick | −302064 |
| LP fee pips / protocol fee both directions | 100 / 0 |
| Active liquidity | 394797514500911613 |
| Word −1180 | 25711008708143844408671393477458601640355247900524685364822016 (only bit204 set) |
| Word −1181 | 0 |
| Explicit nonzero-hook start timestamp | 1792580400 |

The archived parent state differs from the original later emitted V4 starting price; it is intentionally a parent-end control, not a transaction-prefix replay. Active bit16 of word−1180 has no initialized bit at or below it. Nearest lower uninitialized word edge −302080 has exact sqrt price 21858667625262766040435. The conservative gross-input **zero fee** lower price bound 21876344507006031469251 is still above that edge, so the conditional fixed exact-input swap does not cross any initialized tick or bitmap word. Independent integer arithmetic reproduced:

| Conditional parent swap quantity | Raw value |
| --- | --- |
| Gross AXIS input | 19709117344370735360 |
| Fee at 100 combined pips | 1970911734437074 |
| Net AXIS input | 19707146432636298286 |
| Final sqrt price | 21876344537161264589507 |
| Final tick | −302064 |
| USDC output | 1502519 |

The output exactly matches the earlier actual historical public quoter output at the same parent state. Both verified nominal legs therefore provide the specific parent route arithmetic from requested 1499117 raw USDC to nominal 1502519 raw USDC, gross +3402 raw units. This is conditional archived arithmetic, not execution, realized profit, actual fee settlement or all-in cost. Neither complete trie/prestate nor token balance and permissionless settlement is proven. The finite path prerequisite is compatible, all execution/admission/profit flags false.

## Reproduce

Frozen [scope](BASE_FIRST_V4_PARENT_STATE_PREREQUISITE.md). Actual archive raw and gzip digests independently verified; credential scan clean and compressed journal equals original raw bytes. Permanent attempt marker retained, never reacquire.

```sh
node monitor/base-first-v4-parent-state-runner.mjs --replay \
  0e8a620f6042056698edf531943a2e6bc074d24cb1e5c475f81b3d3255d94a2a \
  be910f2eab1bfb75adf7ca42337ed9f5fa647d6d41a5ea77be09abe0c2bb0a82 \
  2d11624d73d6d3afc25cf382c2b8ec0a3382b5f6f15e688cafce19c6870847f6 \
  a21c97381754821ec804754d392ed70b1e0fc993f1144e2a04e7d7af7f7e462c
node --test monitor/test/base-first-v4-parent-state-actual.test.mjs
```

One actual archive regression passed. No local settlement attempted; independent Base system and finite proxy/runner qualification still required.

# Actual first-candidate emitted tuple constraints: conditional mathematics

The actual archived transaction `0x7e4ecb1d12a18d85e61112207e07d7a03c2ad08851ea9397180875f434c19891` emitted two exact opposite-direction pool layouts (V4 log80 then V3 log84). The block-end [historical identity study](BASE_FIRST_CANDIDATE_HISTORICAL_IDENTITY_ACTUAL.md) confirms source-specific code/config witnesses, not exact transaction-time prestate. We now use the actual receipt inputs, outputs and terminal sqrt price/tick/liquidity to constrain hypothetical source arithmetic. Signed third-party transaction is not replayed, no RPC.

## V4 conditional single-step

Observed gross AXIS input 19709117344370735360, USDC output 1501646, final sqrtPriceX96 21869992244963716443903, active liquidity 394797514500911613, tick −302070 and combined emitted fee100. Under hypothetical ordinary exact-input one-step constant-liquidity arithmetic, zero directional protocol fee and hook override, no price-limit stop, the inverse integer starting-price interval is a singleton `21870293596210261576270`. The forward exact-step helper matches gross/net input, output, fee and terminal price; both start/end lie in tick −302070. Alternative hypothetical exact-output one-step gross input is 19709105781260821776, **11563109913584** raw AXIS below observed. This does not identify actual mode: protocol fee/hook state at transaction time and actual prestate are not independently known. No tick-state assumption is established by a later block-end getter.

## V3 conditional continuous-curve and mandatory word boundary

Observed USDC input1499117, AXIS output19709117344370735360, terminal sqrtPriceX96 `21863430750007020914836`, tick −302076, liquidity3247963796927878, source fee500, spacing10.

- The uninterrupted constant-liquidity exact-input inverse yields modeled AXIS output19709126582882649867, exceeding actual raw output by **9238511914507**. This is an instructive arithmetic mismatch, not a failure of actual historical execution.
- The uninterrupted constant-liquidity exact-output inverse can numerically match, but inferred start tick −302110→−302076 crosses the mandatory V3 bitmap-word search boundary at −302090. Therefore it cannot be called a single protocol loop step, even if all intervening bits were empty.
- Under the specific **hypothesis** that initialized ticks −302100, −302090 and −302080 are absent, liquidity remains constant and no price limit/additional step intervenes, a two-step model reaches boundary sqrtPriceX96 `21847741569485378063081` and then the observed final price. The conditional two-integer start interval is `21826880832565971565394`–`21826880832565971565395`. First step input855188 fee428 output11256987458951129281; second input643179 fee322 output8452129885419606079. Gross sum1499117 and exact summed output match. The same two-step construction is compatible with both ordinary exact-input and exact-output mode under these hypothetical bitmap conditions. **Actual call mode cannot be inferred from this arithmetic.**

The prior frozen exact-input nominal quote proposal remains unchanged; any difference from the original receipt is meaningful and both endpoints must stay separate from true prestate. To establish stronger state evidence requires observed complete bitmap/tick data, exact chronological event/protocol fee/hook/storage semantics and independent completeness, not simply choosing the matching branch above. No quote, profit, settlement, or executable claim.

```
node monitor/first-candidate-conditional-preprice.mjs
node --test monitor/test/first-candidate-conditional-preprice.test.mjs
```

The module replays the exact existing actual receipt and identity archive and uses independent integer constraints on actual event fields. The test asserts both conditional branches and mandatory boundary, with all historical/call-mode/current/profit/execution flags false.

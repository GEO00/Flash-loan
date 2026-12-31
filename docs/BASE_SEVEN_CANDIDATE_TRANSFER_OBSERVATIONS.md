# Actual fixed seven-candidate receipt transfer observations

The seven multi-key candidate patterns are the complete selected set from the [separate all-emitter receipt-layout screen](BASE_BROAD_RECEIPT_LAYOUT_CENSUS_ACTUAL.md). This study does not silently select profitable-looking rows or alter either earlier denominator. It decodes canonical three-topic ERC-20 Transfer-layout events in each existing pinned receipt, keeps nonmatching logs, and sums incoming and outgoing raw unit values by token address touching the provider-reported outer recipient. Recipient identity, token behavior and actual ownership remain unknown; reported receipt fee/party metadata is not receipt-root-committed. All seven remain economically unverified.

| Candidate (abbreviated; exact hash in census) | Outer recipient emitted token-flow arithmetic | Reported outer execution+L1 fee subset (wei) |
|---|---|---:|
| 0x7e4ecb…9891 | intermediary address net zero; USDC-address +2529 raw | 1055241465482 |
| 0x84574e…3e86 | WETH-address zero; USDC-address zero; different beneficiary forwarded 17446 raw USDC-address after swaps | 6092679106681 |
| 0x978bd0…a763 | WETH-address −101365603858624838 raw; Deposit-shaped event not assumed ERC Transfer | 5117639845461 |
| 0xc28b82…3a96 | WETH-address +9128921607836 raw | 6600405041970 |
| 0xa938c3…a7fe | No qualifying transfer touching outer recipient; no zero-balance assumption | 1874266544430 |
| 0x00bcdb…f20b | USDC-address zero | 1973321061665 |
| 0x99b844…9856 | WETH-address +5580332309614 raw | 4629539507148 |

For the first case (fixed candidate1 block 77,428,676, index47) the event-address raw flow is particularly direct. One intermediary-token transfer from V3-layout emitter to outer recipient has amount 19709117344370735360 raw; that exact value is forwarded to V4 manager. The manager returns 1501646 USDC-address units and outer recipient pays 1499117 to the first emitter, leaving 2529 raw. Both swap layouts match these magnitudes with their different sign conventions. This was selected for a separate cost-subset valuation on the strength of exact two-leg event layout and raw amount cancellation, before any oracle or net result was observed. Conditional 18-native/6-USDC units yield a break-even exchange rate near $2,396.608 per ETH for reported outer fee subset alone. No historical oracle value or token behavior is inferred from that threshold.

Case2: raw USDC-address transfer spend 182190850+276566445 and returns 86458727+372316014 differ by 17446 raw, forwarded to `0x95b63e2a90697daa2dc2f720d938f5be103d46b4`; exact 700000000000 raw funding and repayment shown in emitted transfers. WETH-address intermediates sum zero, but two returning emitters use unrecognized layouts. No quote access or actual settlement established.

Case4 and case7 WETH-address positive raw differences minus the native wei reported fee subset are 2528516565866 and 950792802466 under a **conditional** wrapped/native 1:1 unit comparison; historical WETH source/behavior, actual gas payer, internal transfers and ownership remain unknown. Do not count them as confirmed profitable trades. Every other case remains in the fixed cohort, not a fabricated economic negative.

```
node monitor/base-seven-candidate-transfer-observations.mjs
node --test monitor/test/base-seven-candidate-transfer-observations.test.mjs
```

All three checks independently passed, and separate raw signed-flow arithmetic reproduced every row. No RPC or transactions in this archive-only study. Future cost and source-identity verification must use exact block/state/source pins; the recipient and fees cannot by themselves establish realized gain or next-head execution eligibility.

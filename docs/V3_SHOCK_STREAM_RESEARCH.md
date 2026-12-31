# Bounded native-USDC shock observation (Priority 2)

This is a predeclared, read-only WSS observation research lane. The fixed 14 addresses are the native-USDC-containing Uni/Pancake V3 pools (WETH/cbBTC/EURC common 100/500 tiers plus USDbC 100 tier). Historical declaration digests fix their identities and token ordering. These are watched historical identities, not a live registration or liquidity guarantee.

A single dedicated Base WSS socket issues chain ID, newHeads, exact 14-address logs, and two unsubscribe controls only. No retry, fallback, threshold change or replacement. Capture hard wall 120 seconds, terminal timer 119.8s, acquisition timer 116.8s (3s teardown reserve plus margin); maximum 600 headers and 1024 logs, bounded payload/journal. Monotonic local arrival is recorded. Origin is verified once by chain ID. Header hashes are reconstructed from the fixed header fields; consensus/canonical freshness are not independently established by stream receipts. Header gap/reorder/reorg, conflicting duplicate identity or malformed scope withholds; no absence/completeness inference.

## Trigger policy

Only after both subscription acknowledgments, choose the earliest two distinct eligible block hashes by chronological observed header order. Acquisition-period headers only, retaining teardown log notifications for those headers. For each fixed pool/block, sort deduplicated nonremoved Swap logs by logIndex and decode the exact Uni/Pancake event ABI and canonical re-encoding. Select if absolute native-USDC signed amount of one Swap or the cumulative signed amount crossing any point in logIndex order reaches 1,000,000,000 raw units ($1,000 native-USDC units). First crossing event by logIndex then pool ID; no cross-token conversion or pricing. Unknown non-Swap events remain raw observations, not triggers. An observed later removal or contradiction withholds the selected anchor without replacement. A missing parent observation is null, not an invented header.

Strict previous archived streams replayed: 12+6 retained WETH Swap logs, largest absolute native-USDC amount 640,841,701 units; none crossed the single or cumulative threshold in those observed logs. No guarantee a new 117-second sample qualifies.

## Independent exact reconciliation (not acquired here)

A later separately authorized exact header/log lane can use buildShockExactPlan only for observed provisional anchors: shared chain check, exact parent/event header pre, one exact event-hash address-only eth_getLogs for all 14 fixed pools, event/parent post rechecks. Max 11 reads (two selected anchors). Use raw source digests, canonical headers, strict 520ms post-completion pace, exact scoped ordered log identity/bytes, and the same signed trigger calculation. Extra/missing/mutated exact logs withhold the selected experiment; no replacement. The synthetic test version explicitly cannot be claimed as actual. The reader verifies archive byte digest and pure replay; a separately pinned acquisition is required for real comparison. Even matched receipts are provider-path comparison, not consensus/log completeness.

The separate before/after direct quote experiment must predeclare selected same-pair group, exact parent/event hashes, identity/runtime/precision/fee checks, every ordered path touching the trigger and $10/$1000 sizes with fixed cap. No discovery of profitability from the trigger alone, no signing, trading, execution or live admission.

Run node --test monitor/test/v3-shock-stream.test.mjs. Six offline tests including prior actual archive replay and injected-socket 600-head limit. No WSS or RPC was used in developing this framework.

## Actual bounded capture, 2026-12-31 04:52 UTC

The single approved frozen declaration was executed exactly once. An actual
117.080-second dedicated read-only WebSocket observation retained 570
headers and 551 watched logs, five control messages, chain verified,
both subscriptions acknowledged and unsubscribed, no recorded integrity
issues, no missing selected anchor. Deadline stop; no retry or extension.
The earliest two qualifying distinct block observations after both
acknowledgements were:

| Exact historical head | Trigger pool | Native USDC signed Swap amount | Log index | Observed scoped logs |
|---|---|---:|---:|---:|
| 77,511,951 | Pancake V3 100-pip WETH/USDC | +1,223.692500 | 24 | 3 |
| 77,511,964 | Uniswap V3 500-pip WETH/USDC | +3,055.040000 | 8 | 5 |

Both are **provisional observed triggers**, not quotes, dislocations
demonstrated by prices, proof of provider completeness or opportunities.
The parent heads were 77,511,950 and 77,511,963. The exact
independent reconciliation plan requires 11 bounded origin reads and
separate authorized acquisition. Do not replace an unmatched anchor.

Actual compressed archive SHA-256:
`9b1645f4d579440614d7c0fc5f64c198ccd9f660b61e718bd8c590a92ff0191c`
(660,616 bytes); decoded SHA-256
`a6fef8b8750ec31044fb9a896368bbf6a222d1f015f726f27e275b0fcd77c020`
(4,298,230 bytes). Exact actual replay and separate scope test:
`node --test monitor/test/v3-shock-stream-actual.test.mjs`.
The original frozen collector and declaration are unchanged. No trades,
wallet, costs, pricing or current execution eligibility.

## Separate actual exact parent/event reconciliation

The two original provisional selections were independently read at
their exact hashes via the dedicated historical HTTP path, after
stream teardown and a separate approved frozen 11-read declaration.
All 11/11 requests completed in 11.679 seconds (minimum observed
528 ms; no retry or failure). Both original trigger blocks matched
their complete retained scoped stream log keys and decoded triggering
amounts (3 and 5 logs), plus four exact parent/event header pairs were
independently reconstructed and rechecked. No alternative trigger
was substituted. Provider-path agreement is not provider completeness
or independent consensus proof.

Pinned exact declaration SHA
`5dbe765a4f6fc416eb49d56515edce9334401e1025983c6affba3cd89a22548a`;
runner `69030ea59a7f5c5bcadb2d1e5a9018e49a12fec4739c00edc6ea750ee5aa28d2`.
Actual result gzip `31aba052e774c0220e326185c6f6a977858f20365c017fe0c230f043604d12c1`,
decoded `67b2e02fe7fa628348e7b796c9d72e19eaa148b5613d9ed4b10764ad9cc7f7b7`.
Separate journal gzip
`fece7582597a6ce1931e4cb845e41d543ec5f85be4e250b98ac99342bfe61b83`,
decoded `a0ff6584fbd1002eb440494579628a4f6d954cf74fd4dbc2edc6e8a737e38afd`.
Exact independent log receipt hashes
`290bba76f6a91406d386ea7f9530f2f53263228e90c507feb01509b9e842070b`
and `dfcba45218e12110fa4a544e7bf5359be30975c940265aef9a46ad315f0045e6`.
Reproduce actual result+separate raw receipt journal and derived declaration
with `node --test monitor/test/v3-shock-exact-actual.test.mjs`; 4/4
focused exact runner tests incl actual succeeded. The root reviewed the
source's provider/header/log fail-stop; a local pacing failure before wire
insertion may leave a partial raw journal whose replay is unavailable
rather than falsely label it as complete. No pricing, quote, current
signal, execution or profit result from exact trigger verification.

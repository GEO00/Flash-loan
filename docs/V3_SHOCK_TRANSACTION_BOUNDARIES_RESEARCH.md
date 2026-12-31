# Transaction ordering observations from the two scoped shock blocks

Offline review of exact reconciled event log receipts (IDs 4 and 9)
from the sealed independent exact result
`31aba052e774c0220e326185c6f6a977858f20365c017fe0c230f043604d12c1`.
No new provider reads. All eight observed scoped logs were recognized
Swap events. All had positive signed native-USDC pool input; five
were WETH/USDC and three cbBTC/USDC. No reverse-flow event appeared
in the returned 14-address scope; other addresses and transaction
effects are not known.

| Block | Transaction/log position | Pool | Signed USDC input | Observed post-Swap tick |
|---|---|---|---:|---:|
| 77511951 | 12 / 24 | Pancake 100 WETH | +1,223.692500 | −202263 |
| 77511951 | 49 / 139 | Uni 100 WETH | +163.138181 | −202264 |
| 77511951 | 115 / 213 | Pancake 100 cbBTC | +90.367545 | −62394 |
| 77511964 | 6 / 8 | Uni 500 WETH | +3,055.040000 | −202263 |
| 77511964 | 12 / 11 | Pancake 100 WETH | +474.335089 | −202260 |
| 77511964 | 16 / 17 | Pancake 100 WETH | +52.689465 | −202260 |
| 77511964 | 55 / 169 | Pancake 100 cbBTC | +74.216616 | −62396 |
| 77511964 | 59 / 172 | Pancake 100 cbBTC | +34.681482 | −62397 |

The triggering pool did not emit another returned swap in either
block. Other WETH-pool post-Swap observations occurred later in both
blocks. Their approximate terminal spot values, converted from raw
sqrt prices and token precision, differed by about −0.424 bps and
+3.327 bps from the trigger-pool terminal observations, measured
at different transaction positions. These are **not simultaneous**
prices, nor full liquidity curves, and are smaller in magnitude
than the respective combined nominal 2/6 bps pool fees. All observed
swaps were same-direction; neither sequence proves a countertrade,
MEV, causal response, missed opportunity or profit.

This does establish why block-end comparisons cannot answer what
intermediate transaction-boundary states looked like. For future
research, independently predeclare verification of all eight actual
transaction receipt hashes (from the preserved raw log keys) and
both exact blocks, chain and pre/post header verification: 13 origin
reads, or 17 if exact parent headers also rechecked. Confirm receipt
hash/index/status/block, returned log sequence and exact raw keys,
retain other receipt logs with explicit scope. No claim of full
block or provider completeness. Only later separately authorized
tooling with complete fixed parent baselines and auditable historical
transaction-boundary state changes could compare all four WETH
pools at common points; do not infer a complete market state from
Swap logs alone, simulate order insertion or claim realized profit.
The existing actual 48 before/after end-head quotes remain negative.

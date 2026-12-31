# Historical range retrieval versus original Base WSS observations

Actual one-shot, free dedicated Alchemy read-only experiment. Frozen scope independently replays the entire original 570-head, 14-pool subscription capture; no chosen shock or economic filter. First head 77511925, last 77512494, both exact original hashes. All 570 archived header hashes reconstruct and link. Historical range reads were predeclared as 57 consecutive nonoverlapping ten-block inclusive windows, no dynamic splitting, retry, fallback or replacement. Chain and first/last full header controls before/after all windows make 62 requests. No execution or price data requested.

## Result

| Metric | Actual |
|---|---:|
| Origin reads / cap | 62 / 62 |
| Range queries | 57 |
| Compared blocks | 570 / 570 |
| Compared pool/block cells | 7,980 / 7,980 |
| Matching normalized returned logs | 551 / 551 |
| Swap / other pool log claims | 504 / 47 |
| WSS-only / range-only / conflicts | 0 / 0 / 0 |
| Both returned empty blocks | 341 |
| Nonempty / both returned empty pool cells | 399 / 7,581 |
| Unknown or withheld blocks | 0 |
| Elapsed / minimum recorded pacing | 51.506 s / 527 ms |

Per-address event counts (all match across WSS/range): WETH/nativeUSDC Uni100 99, Uni500 71, Pancake100 237, Pancake500 14; cbBTC/nativeUSDC Uni100 0, Uni500 53, Pancake100 72, Pancake500 5. Each of the four EURC/nativeUSDC and two USDbC/nativeUSDC V3 pools returned zero logs in this particular historical interval. These are scoped provider observations, not evidence of absent liquidity, no market activity outside scope, or unchanged pool state. In particular, no reason to expand stablecoin quote calls based on this interval alone.

## Cost proxies, not billing

[Alchemy's free-tier range documentation](https://www.alchemy.com/docs/chains/ethereum/ethereum-api-endpoints/eth-get-logs) lists a ten-block free limit for Base. Its [CU table](https://www.alchemy.com/docs/reference/compute-unit-costs) lists 60 CUs per eth_getLogs, 20 per eth_getBlockByNumber, zero eth_chainId method CU, and default 0.04 CU/byte WSS subscription billing. Hence the observed 57 range + 4 header + 1 chain calls imply 3,500 method CU proxy. Original archived WSS had 1,121 subscription notifications containing 1,666,313 UTF-8 payload bytes; notification byte proxy 66,652.52 CU and four subscription control calls 40 CU, total 66,692.52; ratio approximately 19.1×. These are arithmetic estimates from published rates and retained messages, not metered account bills, bandwidth overhead, general monthly costs, or latency equivalence. Historical range retrieval does not replace live notification timing.

## Reproducibility and limits

Run offline: `node --test monitor/test/v3-shock-range-parity.test.mjs monitor/test/v3-shock-range-parity-actual.test.mjs`.

Frozen collector SHA ec1b3e2a736ea5050504ae8cc9d6eed780e92cf596e75b503190ebe3293673f4. Declaration SHA 0502cd1a25578e1405e57954ef5ecebbf2b5eaf06a8efeb7d1ec0c98d9bf750b. In docs/evidence, prefix base-2026-12-31-v3-shock-range-parity-:
- result.json.gz SHA f4124055f5820f9e10d36e3c7f4f313c0fbf1e15ac5f904959505409f39204c7; raw SHA 9bf2cda087443508b79c31371d69c0ce615c6e39ef7dc6f3ef706858b57df362.
- journal.jsonl.gz SHA d5bc415d75a4109213563761df359a1948f745f56ffa945cbedee379d3f10513; raw SHA 68a548f0279bc09003abff2f0d07a1d7f9cf4f8f9e09125096798ac79967a025.

Independent replay of compressed artifacts passed. Comparison normalizes the log identity (pool, block/hash, transaction/index, logIndex, topic/data, decoded event) rather than equating optional provider JSON formatting. Both providers are the same service via different acquisition modes; matching outputs do not prove inclusion, complete blocks/events, consensus, intermediate state, profitable route or current state. No market-wide extrapolation. No transaction, wallet, paid service or further provider call.

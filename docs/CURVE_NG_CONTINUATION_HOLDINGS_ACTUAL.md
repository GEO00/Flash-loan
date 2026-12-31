# Actual Curve continuation holdings-first census

One bounded read-only origin acquisition completed 23/23 at frozen
historical Base block 77486951. Chain, both independently hash-
reconstructed canonical header observations, both exact known token
runtime byte matches and six-decimal precision checks succeeded.
16 fixed token balanceOf views acquired the two raw holdings at all
eight original continuation addresses. No call to a discovered pool
address; no retry, fallback, quote or new scope.

Elapsed 20.976 s (05:55:24.400–05:55:45.376 UTC on 2026-12-31),
minimum observed pacing 530 ms. Process exited 0 and stopped.

| Index | Raw USDC holdings | Raw USDbC holdings | Resource triage |
|---:|---:|---:|---|
|4|5951|5595|Below minimum|
|5|0|0|Below minimum|
|6|0|0|Below minimum|
|7|0|0|Below minimum|
|8|0|0|Below minimum|
|9|0|0|Below minimum|
|10|0|0|Below minimum|
|11|92840|99151|Below minimum|

Eight of eight measured, zero meet both 10,000,000 raw-unit nominal
research threshold, eight below threshold, zero withheld. Six pairs
both literally zero. Even positive holdings below $0.10 native-token
unit magnitude are not demonstrated pool identity, protocol reserves,
available liquidity, price, or proof no executable arbitrage exists.
This resource triage justifies not spending quote reads on this
historical eight-lookup continuation. No additional identity/config
queries or quote reads were performed. It is not an exhaustive registry
or an assessment of a different block/current market.

Artifacts prefix `docs/evidence/base-2026-12-31-curve-ng-continuation-holdings-`:

| artifact | SHA-256 |
|---|---|
|result.json.gz|adb2f521c88c046bf4ce81890e923370186e202004f94fd90a9f6ea9f3c57dbb|
|decoded result|acdf4f2d907c8d6fc80f39e483b3c2fabe0246af480897695d50fd62a2c243af|
|journal.jsonl.gz|4cbee93e0404ef73f9f89ad228454f438d48ca8b764ded6a3871a6dc664e8c0e|
|decoded journal and local raw origin lock|7100164479a46684d86f204b9ab3b83ea9906ae78820a9f4885cb6dced5b9767|

Separate offline replay verified both gzip/raw digests and exact raw-origin
journal bytes, with zero additional provider requests. Actual standalone
regression: `node --test monitor/test/curve-ng-continuation-holdings-actual.test.mjs`.

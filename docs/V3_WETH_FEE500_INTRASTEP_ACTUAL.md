# Actual fee500 WETH/USDC adjacent-block event projection

The separate pinned 93-origin depth archive contains adjacent Base heads 77,512,003→77,512,004, observed exact pool logs and independently queried terminal spot state. The 500-pip standard Uniswap V3 WETH/native-USDC pool has one returned Swap at transaction `0xa430f584998b3668514544f8b7df5d2c8cf9400a276a2b422bd52e59ad6cc6b3`, log 2. This is the actual archived provider response, not a synthetic execution.

| Observed / conditional replay | Raw value |
|---|---:|
| Parent sqrtPriceX96 | 3214688251168228629454310 |
| Initial tick | −202258 |
| Active liquidity | 3017483508766168607 |
| USDC input | 13035927552 |
| Exact-input fee | 6517964 |
| Effective input | 13029409588 |
| WETH output | 7913342504942064145 |
| Final sqrtPriceX96 | 3215030356163104004209675 |
| Final tick | −202256 |
| Final liquidity | 3017483508766168607 |

Conditional ordinary exact-input arithmetic agrees exactly with the emitted amounts and final price, tick, liquidity, and separately queried end getter. An independent Python ABI/integer check reproduces the same result. The parent and final ticks are strictly inside the same spacing interval (−202260, −202250), so no initialized boundary is crossed under this one-direction, one-step model. Unobserved actual call mode and full intermediate state are not proven. Complete tick bitmap snapshots at both adjacent heads are missing. This is one narrow, actual source-event compatibility witness, not proof of complete state replay or provider log completeness, production synchronization, profitability or execution. No arbitrary state injection, no current verification, and no RPC or trade in this offline replay.

```
node monitor/v3-weth-fee500-intrastep-replay.mjs
node --test monitor/test/v3-weth-fee500-intrastep-replay.test.mjs
```

The three focused tests passed, and independently reproduced. Unknown fee or directional crossing, boundary, and unsupported amount conditions are withheld rather than forced through the model.

# Historical transaction-boundary pool evidence

## Actual archived target — conditional reconstruction, no signed-transaction replay

The published V4 transaction `0x009f0869c035769e1eee4ff1651e1949ec6f2054cae7866c916a417a0d407d17` is at index 190 of 210 reported transactions in Base block 31,132,551 (`0x88108204fa53dba1359f1ce2a8c38de2dc710d8b22d7c31ef02a97347de4cb6d`). Its actual receipt has three V4 swap layouts. The third has a nonzero hook and remains outside the hookless arithmetic study. We verified the existing pinned parent/end-state and receipt archives, including the actual parent bitmap evidence, and evaluated **only the two original hookless swap event inputs** (not the alternative flash-cycle closing route).

| Pool | Actual input (raw) | Actual output (raw) | Modeled parent initial sqrtPriceX96 | Actual final sqrtPriceX96 |
|---|---:|---:|---:|---:|
| ETH/USDT fee 200, spacing 4 | 46040056249115 | 122788 | 4097414819618375453106210 | 4086544101915442758821459 |
| USDT→USDC fee 20, spacing 1 | 122788 | 122875 | 79199077392868456583625152091 | 79199077470942327795340874952 |

The source-qualified exact local model agrees **2/2** on actual emitted amount, price, tick, liquidity and fee; both emitted final tuples also match independently retained end-of-block state. Traversed initialized-tick crossings: zero; model bitmap coverage complete for these two narrow steps. The third original hooked event is not quoted or reproduced. The independent alternate hookless closing pool does not appear in the target receipt and has identical observed parent/end state; intermediate state is unknown.

Under the explicitly conditional one-step ordinary exact-input rounding model (unchanged liquidity, fee and traversed bitmap, no price-limit stop or initialized crossing, non-overflow path), each observed output and final price implies exactly one integer initial sqrtPriceX96, matching the archived parent. An independent Python direct-integer evaluation of the forward and inverse equations confirmed both values. This does not establish that the original transaction actually used exact input, that any other transaction did not move or restore pool state, or that the intermediate world-state root is known. Parent compatibility is not proof of true intra-block prestate, exact whole-route execution, net gains or detection recall.

Reproduce without RPC:

```
node monitor/base-transaction-pool-event-analysis.mjs
node --test monitor/test/base-transaction-pool-event-analysis.test.mjs
```

Four focused tests pass, including actual archived replay, digest tampering, changed output, and nonunique conditional rounding. No transaction bytes were submitted or replayed. No new synthetic profit evidence. The previous full-prefix source study was interrupted by a compute outage and its outcome cannot be verified from retained data; we do not treat it as successful or repeat an unknown acquisition blindly.

## Actual exact-block scoped event observation (22:55 UTC)

The separately predeclared four-read scope queried the exact event-block hash, the V4 manager and all three hookless pool IDs from the model (the two original shared keys and the alternate closing key). The first topic was explicitly unconstrained, so returned matching Initialize, Swap, liquidity, Donate, protocol-fee or unknown event signatures would be counted; no post-result signature or transaction selection. Historical headers before and after reconstruct the same hash, and the 210 reported transaction hashes match the earlier archive.

Acquisition 22:55:00.891–22:55:06.492 UTC completed four of four origins. The provider returned **two** logs: native ETH/USDT at index 190/log 505 and USDC/USDT at index 190/log 506. Both raw logs matched the independent prior target receipt. For all three scoped keys, the provider returned zero before-target and zero after-target logs; zero unknown matching events. The alternate closing key returned no logs. This corroborates the conditional parent-state results, but the provider's filtered log response is not a complete receipt-root proof of absence. We cannot certify transaction-index prestate, full state, source transaction inclusion independently of provider, token or hook behavior, settlement, or profit. The original nonzero-hook key remains outside scope.

Offline reproduce:

```
node monitor/base-pool-prefix-events-runner.mjs --replay 450c05c301177f6cfb011f4753d597915e7edf0c9b182012136b8438a8cd0049 a995bc8987919f540a37fdbc1f3269a9499617485f42c5e3d0cb9148a21a4822 196fbbb28da48356fc3a13a2a5e60a00fe32360e76f2cec098f76e625dc0f273 be1dec84f1a4dbe6284a2fa2fca2ce74df1c9ff5f9afc11192ce53e95c6a3fcc
node --test monitor/test/base-pool-prefix-events.test.mjs
```

Six regression tests passed; actual archive reader rejects fixture evidence. No signed transaction replay or public transaction submission.

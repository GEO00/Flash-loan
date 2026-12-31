# Actual fresh stable-asset event census — no returned events

The distinct [predeclared 1,000-block cohort](STABLE_CL_PROSPECTIVE_RANGE_PLAN.md) ran exactly once on the free dedicated Base provider on 2026-12-31, 07:23:01.397–07:24:08.954 UTC (67.557 seconds, minimum request separation 527ms). All 107 planned base reads completed (1 chain ID, 6 full headers, 100 ten-block log ranges). No selected anchors, so the optional ten reads were not issued; 107/117 maximum. No transport fallback/retry, quote or hook invocation.

One reconstructed fresh numeric latest anchor L=77557043, hash `0x8801b211284942d2ee062b248a0f1716bf39afa4d5279b0d5f75a69829e13fc1`, determined the previously frozen disjoint 77556034–77557033 window, including all 8,000 pool/block cells. Numeric endpoint and anchor rechecks matched. Every one of the 100 scoped address-only log responses was an empty array. All eight scoped pools have exactly zero **returned** events including zero returned Swap events, and neither of the two new CL strata selected an anchor. No replacement.

| Pair | New Aero CL spacing1 | Uni100 | Uni500 | Pancake100 | Pancake500 |
|---|---:|---:|---:|---:|---:|
| EURC / native USDC | 0 | 0 | 0 | 0 | 0 |
| native USDC / USDbC | 0 | 0 | not scoped | 0 | not scoped |

This is a bounded same-provider historical result. Endpoint controls are not independent receipt-root or chain-completeness evidence; runtime/fee configurations at the fresh range were not re-observed. Zero returned logs are **not** proof of no swaps, inactivity outside this exact window, unchanged state, absence of pricing discrepancy or absence of arbitrage. No actual fee, consumed input, swap depth, current profitability, gas, funding or execution evidence. No follow-up quote or transaction-receipt acquisition on an absent selected anchor. Earlier six control pools returned zero across a different 570-block scope; retain the two denominators independently.

Given no eligible activity in this predeclared sample, do not spend more requests repeatedly quoting these same markets. Prior ordinary EURC, USDbC and Curve controls were gross-negative when available, as independently reproduced in [stable control analysis](STABLE_CONTROLS_RESEARCH.md). The next distinct search lane should prioritize demonstrably active venues/markets and preserve exact cost/provenance.

Sealed artifacts:

- collector SHA-256 `eae81a87d723a29ea138edb9f3623a0eafeb66151e311de2bd4e98d13b713573`
- runner SHA-256 `149c6e81808760235a0b0413af4d1c80ea8bb866f14b046df1743a2f012a101a`
- declaration SHA-256 `2bded7185bb82c9e960fc359db897f06060b6eca29dc625257a37f5ef818ded5`
- runner-manifest SHA-256 `54f347c9d7bd332c7b79fe1b650532b6dc6b9f6aced3b115a10de5c7cd2971a1`
- result gzip SHA-256 `de2df875dea9565bd648c23743d71e2feb2ec2336d5377dba305cdc7ffb79476` (29,031 bytes); raw `9fbb8b5efb20a3d2a80e0017779fa0d0d0e0c2b74e6ff53a93250beb80c9aa13` (2,078,758 bytes)
- journal gzip SHA-256 `c9fb6904d8ee6b7bb188243d0c82496ae725dafa88c76211fd0e311e1f905398` (10,674 bytes); raw `aa47f97dcce10303c49537d0b2ba01193efcc3110ecb8b03694fb1a227ca1078` (75,909 bytes)

Reproduce locally without provider:
`node --test monitor/test/stable-cl-prospective-range{,-actual}.test.mjs` (nine synthetic transport guard cases plus exact actual archive replay).

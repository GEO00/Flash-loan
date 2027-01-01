# First candidate: actual hooked V3/V4 endpoint quote comparison

Acquired 2027-01-01 00:47:27–00:48:21 UTC. The frozen maximum 41-origin read-only study completed in 40 requests, five canonical quote calls and six logical quote rows. The parent V3 output was exactly the fixed V4 input, so the same-anchor V4 result was reused, not an additional provider call. Both endpoint header rechecks matched. Independent raw journal/ABI review confirmed 53.804 seconds across 40 origins, with minimum 1,204 ms completion-to-next-start pacing, exact journal equality, and all five canonical amount tuples. No retries, wallet, signed transaction, or execution.

The original [observed transaction](https://basescan.org/tx/0x7e4ecb1d12a18d85e61112207e07d7a03c2ad08851ea9397180875f434c19891) is at block 77428676, index 47. Parent 77428675 has hash `0x35b7981f2252d859831bcd44b0f58a16e8720250467d1b1d4a280bd7df93e980`; event end 77428676 has hash `0x262870fd925eddbf72fb91426f0260b807b37f4ad3bffd070bc330290888eaa1`. Both are block endpoints, not exact transaction prestate.

## Actual nominal results

| Measurement | Parent end | Observed receipt | Event end |
| --- | ---: | ---: | ---: |
| V3 USDC input raw (requested for nominal quotes) | 1499117 | 1499117 | 1499117 |
| V3 AXIS output raw | 19709117344370735360 | 19709117344370735360 | 19643339558052056501 |
| V4 USDC output for original AXIS input raw 19709117344370735360 | 1502519 | 1501646 | 1501605 |
| Same-anchor V3-to-V4 nominal chained USDC output raw | 1502519 | 1501646 (observed) | 1496594 |
| Nominal chained output minus requested input / observed emitted residual raw | +3402 | +2529 | -2523 |

Parent V3 exact-output parity is numerical only: the verified V3 quoter callback does not prove it consumed the full requested input. The parent V4 fixed-input output exceeds the receipt by 873 units. The block-end V3 output differs from the receipt by -65,777,786,318,678,859 AXIS raw units, and even though the fixed-input V4 quote only differs by -41 USDC raw units, the properly chained output loses 2,523 USDC raw units versus its requested input. The same-input nominal gross difference changes by 5,925 micro-USDC between the two endpoint snapshots. It crosses zero. The original receipt emitted gross residual was 2,529 micro-USDC.

A prior observed receipt and oracle comparison valued the historical transaction's known execution and L1 fee subset at 1,685 micro-USDC. Pure arithmetic against that same reference gives +1,717 micro-USDC for the parent nominal difference, +844 for the emitted receipt residual, and -4,208 at event end. **This is not an estimate of the hypothetical route's own execution fees, realised profit, or evidence of current availability.** We do not add the two quote gas estimates and call that a route gas bill: the measured values (parent 107,668 and 44,140; event 94,405 and 44,204) are quoter-specific simulated estimates, not transaction settlement gas. Financing, operator, private submission, token behaviour, and permissionless execution remain unverified.

## Implication

This study preserves the actual nonzero hook and its checked historical start guard rather than substituting a hookless route. Both anchors show the original hook start at 1792580400; parent runtime, proxy/configuration and guard are checked, historical event identity replayed. The V4 quoter full specified simulated delta is source-conditional; it is not real permissionless settlement, and the V3 quoter does not prove full input. No source swap or eligibility promotion. Exact transaction-local state, inclusion and all-in cost are unresolved. The sign change demonstrates why block-level quote recall is not reliable for tiny margins. The parent nominal positive result is explicitly **not** proof of executable net profit.

## Reproduction

Frozen [protocol](BASE_FIRST_CANDIDATE_HOOKED_NOMINAL_QUOTE_RUNNER.md), original manifest and actual journal/result archives retained in `docs/evidence/base-2027-01-01-first-candidate-hooked-nominal-quote-*`. Offline replay independently verifies both raw and compressed hashes and the manifest/transport binding. Permanent attempt marker retained. No re-acquisition.

```sh
node monitor/candidate-first-hooked-nominal-quote-runner.mjs --replay \
  34651c93fd9b75957d3391099187b443585a7e841f5b5e516f7de97dab92e1ad \
  3e3fc48de73d0090802b4ad0c82362c18ddc854dc1ca13b5250079c8caff8eb3 \
  c8eb018f16f89e4945ec41e0ef7e77456b36e1de84664ceafda6a0f7f690d340 \
  43bb353f07761b62d442112ee222cfad02c99089e458f6448b356c216a82f0ab
node --test monitor/test/candidate-first-hooked-nominal-quote{,-actual}.test.mjs
```

Actual raw/decompressed archives and lock were checked for configured credential absence; the compressed journal decompresses to the exact original bytes. Focused frozen-scope regression suite passed 7/7 before acquisition.

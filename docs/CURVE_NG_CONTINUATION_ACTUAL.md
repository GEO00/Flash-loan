# Actual same-head Curve NG registry continuation

One authorized historical read-only run finished 18/18 at Base block
77486951, exact pre/post header and all five previously observed role code
bytes plus two factory pointers matched. Elapsed 16.412 seconds
(2026-12-31 05:52:16.600–05:52:33.012 UTC), minimum observed
finish-to-next-start pacing 538 ms, no retries/fallback, failures, or
stop reason. Process exited 0 and stopped.

All eight USDC/USDbC lookup indices 4–11 returned distinct nonzero
addresses, none duplicate the eight original A/B slots, no zero or
unavailable slots. New scope is distinct: 8 new slots, 8 earlier slots
retained; this is not exhaustive enumeration, verified identity, pool
runtime, balances, price, or trading eligibility.

| index | registry address |
|---:|---|
|4|0xee454138083b9b9714cac3c7cf12560248d76d6b|
|5|0x50842664dfbd876249d0113671d72db168fbe4d0|
|6|0xd2866ef5a94e741ec8ede5ff8e3a1f9c59c5e298|
|7|0xe5f61df936d50302962d5b914537ff3cb63b3526|
|8|0xbc383485068ffd275d7262bef65005ee7a5a1870|
|9|0xb757fc30bb2d96782188c45b6ebf20defe165ac7|
|10|0x35f2692ae82a62f432125fc1d46b938442790a7e|
|11|0xc376585d8bfbf92015d3feebf3e51f8c8b844718|

All sealed artifacts prefix
`docs/evidence/base-2026-12-31-curve-ng-registry-continuation-`:

| artifact | SHA-256 |
|---|---|
| result.json.gz | 32d16f9b680da1ff8c3a275210ef2158371583d84f387c8a440ec2d53609f13b |
| decoded result | 8baab75992ac4fb091cc0404ebfa8ddfec784f4a7b0281430d14395087746086 |
| journal.jsonl.gz | 59f238af1eb37e9fd663f0214a22f1c8a02bcee65923dc41139ba420379b8dcd |
| decoded journal and local origin lock journal | c10fa420c546b0817d0f3247162898d1ed70c95d8502a2043a192a0109c10eef |

Separate offline process read both gzip+decoded SHA pins and ran exact
deterministic replay; decoded journal bytes independently matched the
exclusive local origin-journal lock. Standalone actual regression:
`node --test monitor/test/curve-ng-registry-continuation-actual.test.mjs`.

No further acquisition in the continuation. Newly identified addresses
remain unapproved for quotes, pool calls, or assumption of liquidity;
next step if separately authorized is a fixed token-only historical
balanceOf census. No quote, signing, deployment or execution occurred.

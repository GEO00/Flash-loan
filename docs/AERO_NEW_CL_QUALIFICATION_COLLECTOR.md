# Fixed new Aero CL qualification collector

This implements only the identity/configuration plan in the committed AERO_NEW_CL_QUALIFICATION_RESEARCH.md. No chain-provider acquisition is performed by the offline test commands.

The immutable Stage A archive (gzip and decoded SHA checks, replay through the pinned source reader, exact declaration hash) supplies 35 CL slots, 25 zeros and ten nonzero identities. The collector preserves all 35 slots and reads only those ten discovered addresses. Exact event-selected historical block 77486951, hash 0x77586c69cf37d4e95f057d96f39354bafd11830acc39d180f2d3a4a1441130fb.

## ABI evidence

Six official pinned source files were viewed at GitHub revision f99f2095918cab69eafeffa2c3d0a8762de737b7. The manifest records exact raw-source URLs, relevant line ranges and SHA-256 of the independently recorded factual summaries. No restricted implementation is copied and the raw source bytes were not downloaded or independently hashed. In particular tickSpacingToFee(int24) returns uint24, registry/factory addresses decode canonically, slot0() is exactly six words, liquidity() returns uint128, and fee ceiling and denominator return uint256. The source documentation and factual summary hashes are not evidence of deployed source bytecode equivalence.

The six-field slot0 screen checks canonical return length and reencoding, ordinary tick price bounds and relationship (including the exact-boundary tick-minus-one exception), positive oracle cardinality, observation index and next cardinality consistency, and unlocked status. This is an identity/state sanity screen, not CL swap arithmetic or fee proof.

The raw per-pool hook override and the effective resolved address are separate. A zero override resolves through the factory default, not necessarily to zero. A mismatch stops all observations. An unrecognized hook or configured discount registry is recorded as a blocker and is not followed. Address zero does not establish no dispatch effect. The published implementation/hook/discount registry code observations are new fingerprints only, not source verification or approved execution. No hook function or effective-fee/quote getter is invoked.

## Frozen operation

188 exact requests: 27 shared/preliminary, 10×16 pool reads, one reserved final canonical full-header recheck. The dedicated private transport accepts only the exact fixed method and parameters at each ordinal, no arbitrary target, retry, redirects, fallback or signer. 525ms requested and at least 520ms measured post-completion delay. Any provider/transport/ABI/runtime/binding/price sanity failure stops the sample; all observations lacking final canonical recheck are withheld. Factory approval is recorded as governance information, not required for a pool's independently observed registry binding. Zero in-range liquidity is marked and not interpreted as full depth.

Offline commands:

    node monitor/aero-new-cl-qualification-runner.mjs --declaration
    node --test monitor/test/aero-new-cl-qualification.test.mjs

The private run entry point requires a separately reviewed and approved manifest SHA and dedicated endpoint in the process. It writes a partial journal before acquisition and retains compressed result/journal, exact replay on completion. No actual run is authorized by this document.

Frozen declaration SHA 3b71bba1ce5dfdbb71bc58ed3d64c9dee91b4a107e3ab74db427eb62320222d6. Seven targeted tests passed, including full 188-call constructed transport, actual prior Stage A replay, malformed six-field slot0, false registry approval informational path, unknown hook retention, identity mismatch withholding and mock provider stop. No new observations, pricing or execution eligibility from those fixture tests.

## Actual approved historical identity observation — 2026-12-31

One authorized dedicated read-only run completed 188/188 origin reads, 05:20:15.152–05:22:27.388 UTC (132.236 seconds), min525ms measured spacing. Final canonical header matched, no failure, no retry/fallback. Ten identity-only rows, 25 Stage A zero slots preserved. All clone, registry/factory membership, token, spacing, six-field slot0, fee-ceiling 100000 and denominator 1000000 checks passed. Factory approval observed true. Default resolved hook and discount registry equal their published addresses. Swap fee manager observed 0x42255e3c2d0b71a0b006243148fdf1a71d054ce0. Spacing default fee references (not effective fees): 1=100, 10=500, 50=3000, 100=10000, 150=15000, 200=20000, 250=25000 pips.

Nine pools have zero raw override resolving to the published default hook. USDC/WETH spacing100 raw override and resolved effective hook were both 0xfeebf01e1895f0394e4fbb38a596aa4650314d7b, an unknown address. It was not queried for code or invoked. That pool remains explicitly blocked. Three zero-in-range observations (not whole depth): USDC/EURC spacing10, USDC/WETH spacing1, USDC/cbBTC spacing250.

New dependency code fingerprints, all observed only, not source equivalence:

- CL implementation 24,315 bytes, 0x041172c7cbffc45627f9dd52727a0124cd6eeb2b5830ab392df54f71a6948693.
- Published hook 15,623 bytes, 0x198b45ce022f423a9852526890d236531333e97861078501357e1c72f0eeecbd.
- Published discount registry 4,225 bytes, 0x0b972ebfbde67027f54fe4cef10c5c1ec2a2ada1b1f1c532a5b73fd6f0f3b1cf.

Exact archive hashes:
- Result gzip 54,021 bytes SHA 230f189e248f6b090df42e7732bcdfb43d673e382217bcea5ee464bd2faf191f; raw304,271B SHA aaf5586fd76b07a3abeae57b7b8f2f4913de95a0d3fed918efd020a398142011.
- Journal gzip 49,960 bytes SHA 9f5677933400e05390add1c8a426b889ed6c983c97cac4cf0cd78f7661340843; raw246,661B SHA c4048c655c70898e9e6b612373efdcf05e54806bb3db6dbe3e884d6675fa6054.

Eight focused tests passed including actual compressed-only replay. No second chain observation, hook invocation, quote, effective fee, full depth, consumed-input proof, source equivalence, routing or execution eligibility.

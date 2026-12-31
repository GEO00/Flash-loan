# Actual Curve NG Stage B1 identity census

Authorized one-shot origin run completed successfully at the frozen historical Base block 77486951, full 101/101 scheduled reads, duration 77.338 seconds from first request start to final response finish; minimum finish-to-next-start 537ms. Observed chain identity and both reconstructed canonical headers matched, no failures, optional getter errors, retries, or fallback. Provider process exited 0 and stopped. Independently reopened sealed compressed result and journal in a separate offline process, deterministic replay and both raw hashes matched.

Eight original registry rows retained. All report plain, two distinct wrapped assets, both six decimals, expected published blueprint address, reciprocal ordered indices (factory Boolean true in both directions) and observed individual deployed pool runtime fingerprints. USDC/USDbC four have factory-reported type 0 for both coins; these meet only the B1 identity scope and still need reserve and source review. All four USDC/EURC have factory-reported type 1 on EURC: withheld from the standard-token scope. Rate-oracle configuration and price were not observed and should not be inferred merely from that flag. No metapool, unknown extra token, or unavailable metadata in this cohort. No actual reserve, A, fee, quote, token transfer, consumed input, source bytecode equivalence, route eligibility, current status, or profitability claim. Four-index-per-pair limit still means no exhaustive registry claim.

Evidence prefix: docs/evidence/base-2026-12-31-curve-ng-stage-b1-

| Artifact | SHA-256 |
|---|---|
| result.json.gz | 91ee579525826058a44032e312f8ca59e22fae6cdc40ad74d0f556c310e042d0 |
| Decompressed result | cd62b9282f8e31b74d41deb332f115f231900600820bc32cfac3541c5b99bc11 |
| journal.jsonl.gz | f904ab18aa07d1529467b41ab97f6375861ff37aaa61b17a7004b200a6a383ae |
| Decompressed journal and local raw origin-journal.jsonl | 5e239f4c808330eea70c90261c28aadcd2f03a09c7d2bb00079ebeb49a10164a |

Reproduce offline with node --test monitor/test/curve-ng-stage-b1-actual.test.mjs. No new requests. Origin journal remains the exclusive-run lock; the two sealed compressed artifacts also prohibit any rerun. Only separately approved B2 reserve/configuration investigation may proceed; this document does not authorize it.

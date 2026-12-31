# Sixteen additional completed historical request runs (offline accounting)

This is a bounded accounting projection, **not an account usage statement or authority to make further requests**. It independently joins the fixed result and separately compressed journal for each selected completed historical run, both compressed and decoded bytes SHA-256 pinned. The 16-session scope includes Aero registry/Basic/CL identity, Curve discovery/identity/configuration/continuation/legacy comparison, receipt/receipt-root and returned-range verification, spot endpoints and flow screening/direct follow-up. These are the exact 16 sources listed in the manifest; the scope is not all historical activity or a continuous observation window. Do not add this result to earlier budget studies without reconciling overlapping run identities (the range study, for example, was already discussed on the dashboard).

## Reproduced observations

| Method | Origin requests | Published method CU per request |
|---|---:|---:|
| Chain ID | 16 | 0 |
| Historical calls | 756 | 26 |
| Runtime code | 160 | 20 |
| Block headers | 64 | 20 |
| Logs | 63 | 60 |
| Selected transaction receipt | 8 | 20 |
| Full block receipts | 2 | 20 |
| **Total** | **1,069** | **28,116 modeled CU** |

Rate reference: [Alchemy Compute Unit Costs](https://www.alchemy.com/docs/reference/compute-unit-costs), checked 2026-12-31. The published throughput CU for the full block-receipts method is 500, separate from 20 method CU; do not use throughput as billing. This estimate excludes WebSocket byte charging, unarchived attempts, all other research, other apps and any billing adjustments. Account quota and actual charges remain unknown.

Across the 916 fixed hash-pinned call/code records, 804 exact method/parameter keys were distinct. There were 77 keys repeated across different runs, accounting for 112 additional observations (56 calls and 56 runtime-code reads), zero within-run repeats and zero conflicting returned values for those identical structural keys. At published per-method rates the repeated records represent 2,576 modeled CU, **not savings**. Many were intentional identity, independent parity or canonical-context rechecks. No claim is made that these controls can be skipped, that cold or live reads can reuse historical data, or that any request was avoided.

Use the existing budget ledger for a new caller-attested allocation if the actual quota becomes available. This static audit does not change the read guard, permit spending or promote any result to current/eligible/executable. No provider request was made to produce it.

## Reproduce

```sh
node monitor/additional-archive-budget.mjs
node --test monitor/test/additional-archive-budget.test.mjs
```

The output is sealed as `docs/evidence/base-2026-12-31-additional-archive-budget-result.json`. It reproduces from all 32 pinned archive files plus the fixed manifest without a network connection. Missing, mismatched, reordered or altered inputs fail closed. It is based on checkpoint `ae00114ccecf28a24af70105008a0e7ad37ee0b6` (tree `0dd34f252cd7f7bf88d4a7f7dcb061cd66698757`).

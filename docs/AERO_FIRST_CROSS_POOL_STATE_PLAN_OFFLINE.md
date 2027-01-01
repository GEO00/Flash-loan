# Aero first cross-pool endpoint plan — immutable offline manifest and transcript validation

Companion to [the reviewed proposal](AERO_FIRST_CROSS_POOL_EVENT_STATE_SCOPE.md).
No acquisition transport, provider access, credentials, environment access,
subprocess, local fork, transaction or authorization. The returned object is
a frozen **proposal**, not a permission token. No actual P/E header or raw
getter result has been acquired by this module.

## Frozen request schedule and provenance

`monitor/aero-first-cross-pool-state-plan.mjs` exports
`buildAeroFirstCrossPoolStateManifest()` and
`digestAeroFirstCrossPoolStateManifest()`. The latter is SHA-256 of
`JSON.stringify(manifest,null,2)+'\n'`. Exact manifest digest for this source
revision:

`dd0f06ad3e331af4d1b47a857333085c29ac8c65fff3329b89bb40583cd41ec0`.

The module verifies the committed scope document and eight direct source
pins, plus the existing CL slot0 consistency decoder and its ordinary
tick/price helper source pins. Only that structural tick/price decoder is
called, never a quote or swap routine. It replays and checks all five prior
activity, identity, registry, Basic raw state and CL raw state archives
against manifest, gzip and raw hashes. The retained coordinate-gap and
chronology modules are also replayed; source hashes and both actual
historical identity/state archive scopes are preserved. All eight code
preimages are independently checked from prior exact raw journals (length,
SHA-256, Keccak; exact proxy clone bytes for Basic and CL100). This proves
that the proposed pin values match prior archived evidence, **not** their
availability at P or E.

The first of four observed cross-pool block groups remains E=77,556,267
with exact provider-observed block hash; P=77,556,266. The four chosen
returned-event tuple identities, original source origin IDs and last E
CL100 event emitted tuple are bound to actual archive replay, not a
profit selection.

| ID range | Fixed reads |
|---|---|
| 1 | Base chain identity |
| 2–3 | P / E non-body pre-headers |
| 4–32 | P's 29 exact read rows |
| 33–61 | E's identical 29 rows |
| 62–63 | P / E non-body post-headers |

The manifest freezes all 63 row IDs, target aliases and addresses, selectors,
full calldata and return types. CL lookup uses `getPool(address,address,int24)`
(0x28af8d0b); no uint24 substitution. Each state request has exactly
`{blockHash:...,requireCanonical:true}`. Only eight targets, specified
read methods and selectors; the comparison hook pointer value is not a
request target. No amount, sender, origin, fee, token-balance, receipt,
trace, body or other additional read. Modeled 1,492 CU is the proposal's
arithmetic, not a bill, service entitlement or actual usage.

Limits: 63 rows, 545 ms planned spacing (535 ms minimum post-completion),
12 s row timeout, 180 s total elapsed, 600,000 response bytes, 6 MiB journal
and 12 MiB projected result cap. Window is explicitly
`{startUtc:null,endUtc:null,kind:"placeholder_not_authority"}`.
There is no activation flag or runner. Fresh owner authorization, separate
scope and source review and transport/certificate review, and a new exact
absolute window remain unfulfilled. Prior approvals stay consumed.

## Offline replay contract

`replayAeroFirstCrossPoolStateJournal(manifest,journal)` accepts only the exact
frozen manifest and a bounded plain JSON data transcript in fixed row order.
Each journal row is exactly
`{id,anchor,role,method,params,startedAt,finishedAt,result}` or the same fields
with a typed `error` instead of `result`. Object descriptor checks before
serialization exclude proxies, getters/accessors, hidden or symbol keys,
custom serialization hooks, exotic prototypes, sparse/extra-key arrays,
cycles and non-JSON/noncanonical types. Times are canonical ISO and checked
for serial pacing and relative elapsed constraints as **supplied transcript
metadata only**, not an execution window or actual timing observation.

A failure, unrecognized error, malformed response, scope/timing violation or
incomplete transcript yields `status:"partial_or_unavailable"`,
`failure:{id,role,reason}`, validated/supplied counts, and **projection=null**.
The first terminal failure reason is preserved; trailing rows after failure
are counted and never accepted. Journal/manifest digests bind supplied
evidence without returning raw error bodies or claiming origin provenance.
An empty journal or valid prefix returns `fixed_acquisition_incomplete`;
it is not a readiness signal or an authority to dispatch the next row.

Header reconstruction must bind the exact frozen P/E number/hash, parent
relationship and timestamp ordering. Transaction body objects are rejected.
The final two reconstructed-header rechecks must both match the preheader
pair. Getter decoding requires exact fixed ABI byte width and re-encoding
parity; dirty signed/unsigned/address/bool padding, code digest mismatch,
metadata token/scale or reserve disagreement, timestamp beyond that anchor's
header, hook/address membership drift, invalid tick-price or oracle indices
and locked state fail closed. No partial decoded state is projected.

A theoretically complete supplied transcript can return
`offline_transcript_validated_raw_state_only` with per-anchor raw Basic
reserves, metadata, timestamp, CL price/tick/oracle indices and active
liquidity. The exact rational N/D and descriptive signed bps gap/difference
are retained without floating point rounding. Nonpositive raw reserves
withhold the ratio. The last returned E CL tuple agreement or mismatch stays
explicit. **Even this status would not prove actual origins or state**:
origin provenance is permanently false in this offline seam. No valid
full-transcript P/E header preimages are retained, so no complete successful
P/E transcript is claimed or tested.

`inspectOfflineCrossPoolReadResponse(id,raw)` is a separate fixed-row
decoder seam for local test inputs (returns `fixtureInspectionOnly:true`).
It rejects header/chain rows and never promotes decoder parity to new
historical evidence. It was used on actual raw getter/runtime bytes from the
old archive anchor only, and on invalid/canonical-shape fixtures.

All quote/fee/full-consumption/prestate, execution, inclusion, profitability
and new-origin flags remain false. No new RPC or quote request occurred.
This validates an exact schedule and typed offline boundaries, not measured
market state.

## Reproduce offline

```sh
node --input-type=module -e "import {buildAeroFirstCrossPoolStateManifest,digestAeroFirstCrossPoolStateManifest} from './monitor/aero-first-cross-pool-state-plan.mjs'; console.log(digestAeroFirstCrossPoolStateManifest()); console.log(JSON.stringify(buildAeroFirstCrossPoolStateManifest(),null,2))"
node --test monitor/test/aero-first-cross-pool-state-plan.test.mjs
```

Five focused tests passed (6.096 s, no skips): immutable exact row and
selector/target scope; all eight prior runtime byte and all 21 call-type
decoder replays; malformed padding, identity, slot0 and code rejection;
partial/no-header/scope/terminal rejection; and descriptor plain-data checks
with zero accessor/proxy/valueOf/toJSON invocations. Fixtures establish code
behavior only.

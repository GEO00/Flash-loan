# Actual Aero cross-pool wire candidate — hard-disabled, no new origin

This is the separate actual wire-source **draft** for the frozen
[63-read plan](AERO_FIRST_CROSS_POOL_STATE_PLAN_OFFLINE.md), exact public scope
manifest SHA-256
`dd0f06ad3e331af4d1b47a857333085c29ac8c65fff3329b89bb40583cd41ec0`.
It is not the prior offline fixture runner or the prior successful one-read
provider diagnostic. No new owner approval, immutable private launch digest,
platform/source review digest, same-held-context sanction, absolute execution
window, provider probe or transaction is evidenced. Both earlier approvals
remain consumed. The actual runner constant is **false**.

The draft actual CLI is `--run <privateManifestPath> <privateManifestSHA256>`,
but intentionally refuses before any dynamic context import, private path or
environment read, marker creation, clock, or fetch while closed. It cannot be
enabled by environment, CLI flag or input. A future independent static review
and specific fresh approval would still be necessary to create and review
separate scope/owner/platform pins; this draft contains no capability or
authorization. Do not run or flip the gate to test the draft.

## Actual branch safety contract (not exercised)

Only after the separate wire gate and context gate/pins, the actual branch
would verify the approved context, Node binary, parent/attempt and shared
market marker admission, and exact minimal child environment through the
companion context module. The fixed plan module is independently rebuilt and
bound to its exact reviewed digest. The strict response parser is separate.
No arbitrary request input, URL, method, destination, block tag, parameters,
private credentials, or fetch function can be supplied through a test or CLI
seam.

- One exact serial native fetch per approved fixed row only; no retry,
  concurrency, redirect, fallback, batch, wallet, signing or transaction.
  All 63 read-only methods are provided solely by the immutable plan.
- Require HTTP 200, no redirect, exact response URL and a bounded
  `application/json` media-type essence (ordinary parameters permitted).
  Bound declared length and streaming response to 600,000 decoded bytes,
  strict UTF-8 JSON-RPC envelope and duplicate-field decoder, raw and parsed
  private-capability echo refusal. Error bodies never retained. The strict
  decoder permits real provider whitespace. The runner's known public header
  field guard is based on retained Base headers, refuses unknown metadata,
  transaction body objects and arbitrary uncommitted text, and then applies
  the plan's exact header reconstruction and relationship checks.
- Actual clock checks enforce UTC window, nondecreasing wall clock, monotonic
  total elapsed cap, 12 seconds per request, 180 seconds for the read scope,
  545 ms post-completion pacing (535 ms minimum) and bounded body reading.
  The timeout signal aborts the in-flight request; a later attempt is never
  used to compensate. Checks surround awaited I/O and final completion.
  The provider, underlying transport, native timeout, clock behavior and
  deadline performance have not been tested.
- Revalidate the actual parent, attempt digest, lock and window before each
  reservation, again after its durability and before dispatch, and after a
  successful awaited response before retaining it. Parent/lock loss wins over
  timeout in the retention decision. Re-check admission and elapsed before
  terminal complete status and again after durable file seal/readback immediately
  before returning a complete summary; no final response may create a success after
  continuity is lost. No raw result accepted on admission loss.

## Durable actual origin and journal contract

The launcher/context owns the shared market lock and permanent attempt
marker. The runner would create only the exact context-owned origins and
journal files, exclusive regular files mode 0600, with append mode,
no-follow, same inode/owner/size/path checks, and directory fsync after
creation. Caps 512 KiB origin audit and 6 MiB sanitized transcript.
Each reserved origin generates two exact audit rows on a consistent terminal
output:

1. `phase:"reservation"`, schemaVersion, fixed row ID, anchor, role and
   method, actual `startedAt`, `paramsSHA256` (SHA-256 of UTF-8
   `JSON.stringify(row.params)` without newline), immutable
   `scopeManifestSHA256`, `privateManifestSHA256`, and `attemptDigest`.
   Append and fsync **before** any actual fetch. Reservation is consumed even
   if clock or admission immediately refuses dispatch.
2. `phase:"response_receipt"`, same identity and digest bindings,
   `finishedAt`, `dispatched`, `screenedPublicResultSHA256` (SHA-256 of the
   parsed result's UTF-8 JSON serialization **only if** bounded and screened
   against private capability leakage; null for absent, malformed, RPC or
   transport errors), `safeCategory`, and `semanticFailureReason`.
   The semantic reason is a finite allowlist category or null, never
   arbitrary provider/error text. This retains a screened result digest
   even if exact ABI, code, identity, header or continuity reconciliation
   later refuses its value, or the deadline expires immediately after its
   strict decoder screened the parsed result. Append and fsync before the next origin.

For each reservation a matching journal row uses the plan's exact
`{id,anchor,role,method,params,startedAt,finishedAt,result|error}` contract.
The response may enter this durable journal as a public result only after
bounded strict decoder, header-shape gate, admission and timing rechecks, and
the existing plan prefix replay accept it. Otherwise the first failure is
terminal and only a safe error category is retained (a semantic mismatch
maps to `fixed_scope_refused` in the journal, with exact finite reason and
screened value digest in its response receipt). Actual timing is retained
without falsifying late responses. A timeout/late row can therefore be
rejected by replay as such. No fake result or credential/error body is saved.
Both logs fsync before any next reservation. A partial write or other local
I/O failure cannot publish consistent success or reopen the attempt; its
retained bytes and launcher terminal status must be inspected separately.

On terminal replay the child verifies exact readback bytes and digests;
only a minimal compact JSON summary plus LF leaves stdout. Fields:
`schemaVersion,sourceType,scopeManifestSHA256,privateManifestSHA256,attemptDigest,
startedAt,finishedAt,status,stopReason,reservedOrigins,dispatchedOrigins,
validatedRows,journalRows,originsSHA256,journalSHA256,canonicalRecheckMatched`
and permanent false/no-transaction flags. The source type is
`actual_read_only_transport_terminal` for future actual invocation only;
the draft and fixtures never return that source type. Reservation count
equals journal row count and two-phase origins line count is twice that
number on a consistent summary. `dispatchedOrigins` counts native fetch
invocation attempts, not independently established origin fulfillment; at
most one reserved row may never dispatch on a terminal pre-dispatch refusal.
A complete status requires all 63 accepted rows, both canonical
reconstructed header rechecks, and no stop reason. Partial status is
`partial_or_unavailable`, always with a finite reason (exported
`ACTUAL_WIRE_STOP_REASONS`) and no projected raw state on stdout. The
launcher writes the final result marker, not the child. Partial exits 1;
complete transport-only exits 0. If coherent durable evidence cannot be
sealed, only a fixed generic error and nonzero status (no summary).

Even a complete transport-only summary retains `actualOriginProven:false`,
`actualNewStateObserved:false`, `networkAuthorized:false`,
`quoteAuthorized:false`, `executionAdmitted:false`, `retryAllowed:false`,
and `externalTransactionsSent:0`. Separate root replay/provenance review of
actual files remains mandatory. No source equivalence, token behavior,
fee, quote, prestate, opportunity or profit claim follows.

## Focused offline checks

```sh
node --test monitor/test/aero-first-cross-pool-state-actual-runner.test.mjs
```

Four tests passed (6.193 s, no skips). They exercise the hard-disabled gate,
all 63 immutable wire requests and exact params hashes, inert canonical
prefix acceptance/rejection, prior archived non-body header structural guard
and P/E binding refusal, and the pure fail-closed post-await/post-seal admission
continuity policy, including preserving a screened fixture value's SHA on
terminal deadline or admission loss without retaining its raw value. Explicit fixture-only inspect seams never return actual
origin evidence or accept an endpoint/fetch/runner capability. No actual
process, native fetch, private context, environment, origin marker or
journal was invoked in the focused tests. This verifies the narrow software
draft only, not actual execution or provider read success.

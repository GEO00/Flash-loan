# Aero first cross-pool endpoint transport draft — HARD DISABLED

**Offline boundary only.** Exact P/E fixed sequence and source checks are owned
by [the proposed scope](AERO_FIRST_CROSS_POOL_EVENT_STATE_SCOPE.md) and
`monitor/aero-first-cross-pool-state-plan.mjs`. The latter validates supplied
transcripts, not actual origin or execution authority. This transport draft
contains **no actual wire path**: no fetch/HTTP, process spawn, provider
endpoint/environment read, credential acquisition, or actual lock creation.
`AERO_FIRST_CROSS_POOL_ACTUAL_TRANSPORT_ENABLED=false`; `--run` refuses before
loading the graph, manifest, any environment context, clock or storage. There
is no switch, argument, fixture, or newly constructed object that can enable
an origin. Both prior one-time approvals are consumed and not reusable.

The plan remains a fixed offline proposal with no owner or window authority.
A deliberately stronger boundary than a disabled conditional network path is
used in this revision: **the actual once-only wire runner, capability handoff,
and actual durable attempt lifecycle must be implemented and independently
reviewed separately**, after exact owner-approved scope/window. This avoids
accidentally reviving a prior terminal attempt or assuming a provider route
that has not been reviewed for this new scope. Do not make this draft live by
flipping a flag.

## What is implemented now

- `buildAeroFirstCrossPoolStateTransportDraft()` loads the graph module by
  fixed local path, requires deeply frozen exact plan objects with false owner/
  execution/network flags and null placeholder window, and independently
  checks exact 63-row method counts (1 chain, 4 headers, 16 code, 42 calls),
  ordinals, parent/event canonical hash tags, eight allowed addresses, and
  raw ABI selector family. Requests are built from the canonical immutable
  graph, not caller-supplied manifest or response contents. Output contains
  exact plan digest, bounded resource limits, proposed lock names and false
  authority/actual-origin flags, never private routing or credential material.
- `createAeroFirstCrossPoolStateTransportFixture(controlJson)` accepts only a
  **canonical JSON string** with exactly `fixtureOnly:true`, the single
  synthetic `https://aero-transport.invalid/v2/notRealFixtureKey_crossPoolState`
  endpoint, and the immutable graph manifest digest. It cannot accept a live
  endpoint or real-looking key, values from an inherited environment, injected
  fetcher/function, accessors, symbol or hidden properties. Its scripted wire
  transcript is also inert canonical JSON data, not callbacks or actual API
  requests. Requested/returned data never triggers a wire or local child.
- Fixture admission checks each full JSON-RPC `{jsonrpc,id,method,params}`
  against the exact canonical next row. Scope drift, added fields, timeout,
  malformed values, missing response, or terminal semantic replay failure
  stops the attempt. An independent graph replay validates every proposed
  result before another fixture row is possible: accepted count and valid
  incomplete prefix must match, or the complete 63-row offline transcript
  must validate the two rechecks. No actual transcript is available for P/E;
  the tests deliberately exercise a synthetic chain-ID prefix and missing-
  header rejection, never fabricate a valid full historical header chain.
- Fixture response envelopes are exact, HTTP200-only and non-redirected;
  body length capped, canonical JSON body required to reject duplicate keys
  and alternate serialization, parse/JSON-RPC errors mapped to finite typed
  safe categories (fixture canonical-body rule, not a production parser). Raw and parsed response strings are checked for synthetic
  credential echoes or endpoint-like strings, including escaped echoes;
  URL-like results are inappropriate in this narrow fixed response schema.
  Invalid semantic fixture payloads are discarded and a safe refusal journal
  row retained. No arbitrary provider strings, response values, fixture
  endpoint/key, or graph projection are returned to callers. The fixture
  output always reports `actualOriginRequests:0`, `actualOriginProven:false`,
  `fixtureProjectionPublished:false` and false admission/network flags.
- Exclusive attempt **fixture**: internally created fresh temporary directory
  (no caller-selected path), temporary fixture shared lock `wx`/0600, separate
  permanent fixture attempt marker `wx`/0600, fsync before fixture rows, fsync
  journal after each retained row and before next row, marker retained after
  success or terminal partial, owned inode-only lock removal, exact journal
  byte parity and digest, no repeated run on same fixture instance. Fixture
  disposal removes only its own temporary sandbox. This exercises local
  fixture lock/journal behavior, **not** the actual market lock, durable
  actual attempt marker or cross-process provider authorization. Original
  terminal and provider-only evidence/markers are untouched.
- Fixture time is explicitly fictional UTC 2099-01-01 00:00:00–00:03:00,
  independent of the owner's real schedule. It checks canonical ISO times,
  nondecreasing response chronology, ≥535ms measured post-completion spacing,
  ≤12s per response, <180s total and exclusive end window. This is validation
  of scripted timestamps, not actual latency, achieved pacing, hard timeout
  of a real response stream, or authority for an actual acquisition.
  No successful fixture row is an actual observation.

## Frozen next-step design (not an approved or implemented live path)

The [scope document](AERO_FIRST_CROSS_POOL_EVENT_STATE_SCOPE.md) fixes only the
chronological first cross-pool returned event at P/E, exact raw getter roles,
code pins and 63 maximum origins. Future actual runner must preserve all of
its restrictions and provide a **new** private approved manifest/source review
and exact owner-approved absolute UTC window separate from this offline plan.
An actual attempt must not proceed until each gate below is independently
verified; this file contains no real endpoint, context, owner receipt or
approval manifest to satisfy them.

1. Freeze exact graph/source/archive digests, expanded request bytes, reviewed
   runner/transport code hashes plus owner read-only scope and fresh execution
   window. Require exact approved artifact SHA, independent source review and
   explicit authorization matching the 63 origins and 180s total deadline.
   A missing or changed pin, unknown authority, or expired window fails before
   any network or context access. Preserve the original prior terminal locks.
2. Verify canonical source/runtime and identity/chain/header prerequisites
   from the independently reviewed exact graph, not nearest/current state.
   Private provider-only capability selection requires the sanctioned managed
   route and CA metadata in the **same held context**, exact source/endpoint
   host pins, no TLS bypass, no arbitrary env forwarding, no endpoint/key
   output, and no alternate provider or retry. The earlier approved one-read
   chainId success demonstrates transport identity on its own consumed scope,
   not authorization, startup or continuation in the new one. No credential
   or actual environment was inspected in this draft.
3. Only after those gates pass, atomically acquire the existing shared market
   lock `docs/evidence/base-2026-12-31-market-read-exclusive.lock` and a **new**
   dedicated permanent marker
   `docs/evidence/base-2027-01-01-aero-first-cross-pool-state.permanent-attempt.lock`
   (`wx`, 0600, fsync marker and directory as needed), never reuse previous
   markers or extend/renew a consumed run. Retain this marker after **any
   actual attempted acquisition**. Ensure no existing result, partial journal,
   scope marker or active shared lock, and never unlink locks owned by another
   actor. Release shared lock only after attempt cleanup. If it is occupied,
   abort without origin. Preserve partial evidence, do not silently retry.
4. A reviewed future HTTPS read-only transport must serialize only the exact
   next immutable JSON-RPC request and refuse any wrong method, target, id,
   params, URL, status, context, redirect, fallback, header or replay failure
   before another origin. No batch of arbitrary signed data, call overrides,
   wallet, transaction, signing, trace, fee/hook/quote invocation, or unreviewed
   dynamic target. Preserve canonical EIP-1898 `requireCanonical:true`; no
   substituted tag or transport on rejection. At most 63 origin attempts,
   strictly serial, 545ms requested wait, at least 535ms measured after each
   response, 12s max per origin, 180s overall including exact postheaders and
   absolute owner-approved UTC cutoff. Cap streamed decoded response bytes
   at 600,000, bound journal to 6 MiB and result to 12 MiB, abort on overrun
   or invalid UTF-8. Reserve room for bounded terminal failure evidence. Recheck
   deadline before actual origin, after local replay and after response;
   do not shift or silently renew the window. On failure stop the whole scope.
5. Durable actual journal must record attempt and safe typed outcome before
   next origin, with fsync and exact ordinal/request/timing; validate bounded
   raw result and canonical envelope, safely redact credential echoes (raw
   and parsed forms) without retaining arbitrary provider error text. No
   public capability values, provider route or credentials. Replay immutable
   result and journal compressed/raw hashes before publishing actual raw
   state. Mark actual evidence only on independently verified origin records,
   never from supplied transcript. Require both canonical final headers and
   all exact code/identity/state checks; retain partial failures explicitly
   and withhold projection if incomplete/uncertain. Provider completeness,
   independent consensus, transaction-local state, fees, usable depth,
   realized settlement, profitability and all live/execution flags remain
   false even after completed historical raw endpoints.

Before any fresh approval question, independently review the exact new scope,
transport implementation, capability holding, marker/journal workflow and
host/provider context against the prior consumed-attempt safety requirements.
The current draft purposely cannot carry out the real steps above.

## Focused offline checks

```
node --test monitor/test/aero-first-cross-pool-state-transport-draft.test.mjs
```

Only inert scripted fixture inputs; no process spawn or actual network used.
Actual archive provenance is revalidated by the graph prior to plan building;
there are no new actual endpoint observations. The draft's successful
fixture checks cannot establish actual provider access, real stream timeout,
actual market lock durability, source/CA transport authorization, raw state,
quote, settlement or profitability.

# Aero first cross-pool actual context and launcher candidate — HARD DISABLED

No actual network, private capability read, provider response, launch, owner
approval, or new historical observation occurred. These files are separate from
both previously consumed one-time scopes and their unchanged evidence. The
exact offline plan digest is
`dd0f06ad3e331af4d1b47a857333085c29ac8c65fff3329b89bb40583cd41ec0`
(63 fixed origins; no economic or execution authority).

## New hard-disabled candidate and common interface

- `monitor/aero-first-cross-pool-state-actual-context.mjs` defines
  `ACTUAL_CONTEXT_ENABLED=false`, `APPROVED_PRIVATE_MANIFEST_SHA256=null`,
  `APPROVED_PLATFORM_REVIEW_SHA256=null`, exact scope digest, Node/certificate
  pins, names and four-key environment contract. Every actual path gates first.
  `readApprovedContext(file,digest)` verifies the fresh private context, owner
  receipt, public platform receipt and reviewed source pins; returns only the
  private bound context, not an origin capability. `verifyWindow(context,now)`
  fails outside the approved interval and returns remaining milliseconds.
  `validateActualChildEnvironment(env,context)` checks exact four keys and
  private capability pins and returns private `{endpoint,redactionValues}`
  only after the gate. `verifyActualRunnerAdmission(context,digest)` checks
  current parent PID/start ticks, shared/attempt identical exact bytes and
  approved timing/digests; returns `{launcherPid,createdAt,attemptDigest}`.
  `actualEvidencePath(name)` permits only fixed `ACTUAL_NAMES` under the real
  evidence directory. `reserveActualMarker` permits only the launcher-owned
  attempt/result files; wire runner owns the origin/journal files.
- `monitor/aero-first-cross-pool-state-actual-launcher.mjs` has
  `ACTUAL_LAUNCHER_ENABLED=false`. CLI `--run <privateManifestPath> <digest>`
  refuses before private path, environment, window or subprocess operations
  while disabled. It additionally requires the separate wire runner hard gate,
  exact manifest digest and its finite reason contract before any child route.
  `--manifest` only reports hard-closed flags, scope and public limit/lock
  names; no owner receipt, context or secret value. No import-time private
  access and no fixture can enable actual code.
- Both fixture validators use bounded canonical JSON strings (only inert
  fake endpoint/proxy/CA namespace or typed synthetic summary records), never
  arbitrary callbacks, getters, untrusted JavaScript objects or proxy traps.
  They return closed validation metadata only; fixture input is not actual
  evidence. Summary fixture proves exact first-chain-row reservation/receipt
  and journal binding (including typed terminal `semanticFailureReason`),
  without reading actual origin files or using real provider access.

## Private context and fresh owner/platform review

Before enabling, require independent review of exact new source, fresh owner
approval for this one read-only 63-origin scope and ≤180-second absolute
UTC interval, plus same-held-context platform transport review. The earlier
provider-only chainId success is historical evidence of that consumed scope,
not authorization for this one or proof of fork/settlement.

The exact private manifest file is `private-launch-manifest.json` and a
separate `owner-approval.json` file in a dedicated direct child of `/tmp`
matching `aero-first-cross-pool-actual-[A-Za-z0-9_-]{6,64}`. Use canonical
**compact JSON followed by one LF**, both mode0600 and owner UID, directory
mode0700 same owner, absolute canonical path, no symlink. The context holds
an owner-only directory fd and opens only those fixed basenames via
`/proc/self/fd`, bounds length and checks file identity/mode before/after.
No private file or capability value is emitted or committed.

Private manifest exact top-level fields:

- `schemaVersion:1`, `profile:'aero_first_cross_pool_actual_private_context_v1'`,
  `fixtureOnly:false`;
- `authorizedStartUtc`, `authorizedEndUtc` canonical ISO UTC, positive
  interval no longer than 180,000ms; `scopeManifestSHA256` exact offline
  plan digest;
- `ownerApprovalReceiptSHA256`, `platformReviewSHA256`,
  `endpointCapabilitySHA256`, `proxyCapabilitySHA256` all exact lowercase
  SHA-256 digests. The endpoint and proxy hashes are over their raw UTF-8
  capability strings and stay private. Distinct prior consumed approval,
  platform-review and private manifest hash are rejected;
- `caPath`, `caUid`, `caMode`, `caSHA256`, `caBytes`, `nodePin`. Actual prior
  public nonsecret CA pin: UID65534, mode0644, 1309 bytes SHA
  `7fa2d7d439db8bfa7c191457e61af5e3f4eb412314eb148766ac09e93786e4c3`.
  Exact Node binary 129068136 bytes SHA
  `564f3d4289b0ce68b048c6ec3555e7b37154ff4419409c7f1319ab211609d9cd`.
  These prior pins still require current platform review and exact actual
  recheck. The CA path is private and must resolve canonically to the exact
  regular file, no symlink, owner/mode/digest/length exact, certificate-only.

The fresh private owner receipt has exact profile
`aero_first_cross_pool_fresh_owner_approval_v1`, schemaVersion1,
`approvedAtUtc` strictly after the prior consumed provider read, ≤new window
start, exact `approvedStartUtc`/`approvedEndUtc`, `scopeManifestSHA256`,
`sourceMessageId`, `maximumOriginAttempts:63`, `readOnlyAuthorized:true`,
`retryAllowed:false`, `noFork/noWallet/noTransactions/noPaidServices:true`.
It is independently reviewed owner evidence, not minted by this runner.
No original local-only/one-read approval can be reused.

The public nonsecret review receipt filename is
`base-2027-01-01-aero-first-cross-pool-state-actual-platform-review.json`,
profile `aero_first_cross_pool_platform_review_v1`, compact JSON+LF.
Exact fields include schemaVersion1, `reviewedAtUtc` ≥owner approval and
≤window start, same approvedStartUtc/EndUtc, scopeManifestSHA256,
ownerApprovalReceiptSHA256, maximumOriginAttempts63, `readOnlyAuthorized`,
`sourceSanctionVerified`, `managedEnvironmentAliasesVerified`,
`caMetadataAndPinVerified`, `noTLSBypassVerified`, `nodeBinaryVerified`,
`independentReviewComplete` all true; exact `nodePin`, `publicCAPin`,
`draftSourcePins:{context,launcher,wireRunner,scopePlan,responseDecoder}`. The
receipt contains no endpoint, route digest/private path or private manifest
hash. Root must independently bind actual reviewed source before producing
and pinning this separate exact receipt.

### Noncircular source review and same-held route

The context verifies reviewed **hard-disabled draft** source bytes from the
public receipt. On any separately permitted transient enabling, only exact
line declarations may change: context `ACTUAL_CONTEXT_ENABLED=true`,
`APPROVED_PRIVATE_MANIFEST_SHA256='<exact digest>'`,
`APPROVED_PLATFORM_REVIEW_SHA256='<exact digest>'`; launcher’s
`ACTUAL_LAUNCHER_ENABLED=true`; wire runner’s `ACTUAL_WIRE_RUNNER_ENABLED=true`.
Normalize these exact lines to false/null and hash; all other bytes must
match the independently pinned draft. Scope plan and strict response decoder
are hashed without modification, including the exact reviewed parser SHA
`61d8fb5246d7aeef345dd6419d8ad53a3617c5467d49fcac96bb6d853c068f35`.
This avoids a circular source digest that embeds the manifest/receipt that
would itself hash the source. Root must separately review exact transient
hashes and release in the unchanged held platform context; never commit enabled
source or skip cleanup. Nothing in this candidate changes the constants.

The launcher verifies Node binary before child spawn. Reads only the
canonical authorized sibling `../flash-loan-review/.env`, regular file
mode0600 same owner, ≤65536 bytes, exactly one literal non-exported
`BASE_RPC_URL=` assignment, no substitution/evaluation. Exact HTTPS Base
Alchemy hostname/path with credential shape and private endpoint digest
must match. Same held parent environment must still have matching upper/lower
HTTPS proxy aliases, Node opt-in `1`, and three exact CA aliases; no
`NODE_OPTIONS` or `NODE_TLS_REJECT_UNAUTHORIZED`. Private proxy/CA/endpoint
hashes independently rechecked. Child receives exactly four fields:
`BASE_RPC_URL`, `HTTPS_PROXY`, `NODE_EXTRA_CA_CERTS`, `NODE_USE_ENV_PROXY`.
No inherited env, wallet, arbitrary routing capability or alternate URL;
child revalidates environment and CA, and checks launcher-owned marker and
parent identity repeatedly. Root's distinct held-context coordinator and
platform release review are still required; this launcher does not claim a
new actual reviewed same-held context or create private launch artifacts.

## One attempt, bounded child and retained outcome

The actual gate would exclusively acquire existing shared market lock
`base-2026-12-31-market-read-exclusive.lock` and a new exclusive permanent
`base-2027-01-01-aero-first-cross-pool-state.permanent-attempt.lock` in
canonical `docs/evidence`, mode0600. Verify no existing attempt/result/origin/
journal files and canonical non-symlink evidence directory. Both marker
records have identical compact JSON+LF: schemaVersion1,
`profile:'aero_first_cross_pool_actual_read_scope_v1'`, exact private manifest,
platform review, owner receipt and scope digests, launcher PID/Linux start
ticks, createdAt and same authorized endpoints. fsync each file and directory;
marker is consumed even if subsequent child fails. Shared lock release
requires same owned inode, no other actor's file is removed. No retry.

Only after marker, fresh window check and all capability gates: one
`spawnSync` child, pinned Node executable, fixed runner path, exact private
manifest path+digest, no shell, exact four-key env, no stderr forwarding, max
8192-byte stdout and timeout bounded by remaining absolute window, SIGKILL on
expiry. No second child or provider fallback. Wire runner independently
validates exact scope and admission; its read-only methods and limits remain
separate: 63 attempts, 545ms delay ≥535ms, ≤12s per origin, 180s total including
final rechecks. It retains new exclusive origin/journal files before sending
another request. It must not be enabled without independent review.

Launcher accepts only compact one-record JSON+LF and clean child exit code
0 for complete transport, 1 for typed terminal partial. Exact summary schema,
counts, status, times, digest/marker binding, finite safe reasons, no
additional fields or actual/economic claims. Raw and parsed stdout screening
for endpoint/key/proxy/CA echoes before parse/serialization acceptance. It
then independently reads bounded actual origin/journal files (0600, owner,
no symlink, exact digest and record counts), verifies two-phase reservation/
response receipts, exact manifest row IDs/params/times, disposition and
screened raw-result digest where applicable, terminal failure reason and
semantic failure category, no arbitrary response text emitted. Replays the
whole retained journal offline and binds count and canonical-recheck flags.
Complete transport is never actual profitability or origin proof; any
unavailable, invalid, timeout or killed child maps to typed terminal wrapper
with `childSummary:null`, all closed flags, keeps partial files and attempt
marker. Never invent count/response values on unknown child failure. The
launcher persists result once, releases only its shared lock, emits only
compact typed result. If cleanup/report write fails, retain durable evidence
and report generic failure; do not retry.

## Focused offline tests

`node --test monitor/test/aero-first-cross-pool-state-actual-context-launcher.test.mjs`

Six focused checks passed on inert fake context strings and typed summary/
origin fixtures: hard gates, exact synthetic capability shape and private
pin mismatch, unknown keys/accessors/proxy input refusal, fake time bounds,
strict compact summary/duplicate key rejection and two-phase origin+journal
binding including semantic failure. No actual file, environment, credential,
subprocess, origin or real-window fixture created. The draft does not prove
actual provider transport, real source review, current state, fee, prestate,
quote, settlement, or profitability. Keep both prior consumed one-time
scopes closed and all actual candidate gates false until a distinct owner
approval and independent exact held context and source review.

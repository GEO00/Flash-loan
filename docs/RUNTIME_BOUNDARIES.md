# Review-only runtime boundaries and research integration

This repo's primary review runtime is a read-only Base quote scanner,
historical watcher, local HTTP console, and candidate classification.
It is not a transaction sender. Local fork and mock execution tests
remain separate from the runtime; archived evidence and research-model
versions are not deployment paths.

## Dependency boundaries

The static reviewed entrypoint allowlists in
monitor/architecture-policy.mjs are derived from the actual module
closure at the 2026-12-31 checkpoint:

| Entrypoint | Reviewed local modules (including root) | Responsibility |
|---|---:|---|
| scanner.mjs | 2 | Read-only quote and head checks |
| watch.mjs | 4 | Read-only scan and local history |
| candidate-gate.mjs | 2 | Candidate classification and head policy |
| triangle-candidate-gate.mjs | 13 | Multi-hop candidate evidence checks |
| server.mjs | 28 | Console/API and archived projection readers |

The guard walks literal static imports, exports and dynamic import
expressions using the project's existing TypeScript parser. It fails
on unreviewed local paths/modules/external packages, computed imports
and selected signing imports, RPC write literals and signing/broadcast
calls. A new edge requires conscious review, not an automatic allowlist
expansion. It does **not** analyze dynamic execution or prove the absence
of security issues. Existing browser/API, candidate gates, local-fork
and runtime tests remain mandatory.

The original manually maintained build command checked dozens of
specific source files and could miss new ones as research modules grew.
npm run build now recursively syntax-checks all monitor .mjs/.js
source and test files, runs the static reviewed runtime boundary check,
then retains the existing local Hardhat compile. Tests reproduce
unreviewed imports, transitive research imports, imports of
unreviewed packages, computed dependencies and signing/write RPC
mutations without network or secrets.

The new reviewed-profile V3 candidate, like the prior V1 and V2
archival studies, remains unreachable from the runtime scanner,
watcher, server and candidate classification. Pure state acquisition
plans, archive verification and numeric studies form a separate
reviewable lane. A receipt provenance requirement is not a claim of
verified current pricing, available loan, or permission to execute.
Versioned numerical engines remain frozen to preserve replay. A
later shared active engine migration should prove byte-exact archived
replay and preserve source fingerprints without keeping multiple
active pricing responsibilities.

## Baseline size and evidence

At the parent checkpoint df02ab4 the repository tracked 528 paths;
local .git was 8.2 MiB, docs/evidence 4.7 MiB, monitor 2.1 MiB
(filesystem estimates, not transfer sizes). Large duplicate raw
journals and result bytes are kept as bounded gzip artifacts with
both compressed and decoded length+hash, rather than raw duplicates.
No user credentials or .env belong in the repository.

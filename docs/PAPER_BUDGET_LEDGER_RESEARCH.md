# Local persisted paper-monitor quota ledger (offline contract)

This is a reservation/accounting research component only. It does **not** integrate with a provider, capture runner, scheduler, wallet, trade, or billing account. All results explicitly have networkAllowed=false, actualAccountUsageCu=null, actualRemainingQuotaCu=null, and executable=false. A caller attestation is not independent confirmation of provider quota. No accounts or provider receipts were accessed.

## Conservative policy

The module pins the final paper-monitor-budget.mjs policy source (including the corrected Base free-plan ten-block retrospective scenario limit) by SHA-256. This ledger reserves WSS sampling windows only, not retrospective requests or other plans. The ledger uses its default 5.5 MB notification allowance, 40 control CU, 10,000 HTTP CU, three windows per day, 300-second window length and shared reserve of six million CU. All arithmetic uses integer centi-CU:

- per-window reservation = 5,500,000 × 4 centi-CU + (40+10,000) ×100 = 23,004,000 centi-CU (230,040 CU)
- shared reserve = 600,000,000 centi-CU (6,000,000 CU)

The provider cost assumptions are scenario parameters, not verified actual invoiced usage. A reservation is always committed at the cap, regardless of observed amount. A finalized estimate **does not refund** unused cap. A crash after reservation leaves the entire cap committed and the window status reserved_unknown. If estimates exceed the cap, the extra amount is retained and new reservations are denied. Confirmed remaining CU is caller-attested at a specific UTC timestamp and SHA-256 provenance digest. Freshness expires after 24 hours; stale/unknown availability is null and reservation is refused. The single-period ledger may accept a newer downward/equal quota confirmation, never increased quota or a rebase of prior debits. This pessimistically double-counts any previously reserved amounts already reflected in the new provider balance; it intentionally underestimates available budget. A distinct billing period requires a separately reviewed ledger.

## Persistence and API

Requires Node with built-in node:sqlite (tested Node v24.24.0, SQLite 3.54.1; fail closed if unavailable). No new dependency installation. Open one dedicated absolute local database path per account scope/period; new DB file is created with mode 0600. SQLite uses WAL mode, FULL synchronous commits, foreign keys and BEGIN IMMEDIATE transaction serialization for changes and inspection. Unique keys on window ID, UTC day+slot, confirmation ID, source confirmation digest, receipt ID and source receipt digest prevent duplicate accounting across writers.

- openPaperBudgetLedger(path, {clock=Date.now}) returns confirm, reserve, recordReceipt, inspect, close.
- confirm requires explicit callerAttested=true, opaque accountScope, billing period start/end UTC, exact confirmed remaining CU, confirmation ID/source SHA-256, sourceType caller_attested_quota_confirmation or synthetic_quota_fixture and confirmedAtUtc. Exact repeat is idempotent; changed same ID, reused digest, scope widening, stale/future confirmation, or higher same-period quota is refused.
- reserve requires windowId, scheduledStartUtc, UTC slot (1–3), current confirmationId. It commits the full cap only if sufficient confirmed conservative quota remains after the shared reserve, the confirmation and scheduled window are in-period/fresh, the UTC day/slot is unused, the scheduled 300-second half-open interval does not overlap any existing reserved interval (even across midnight or after final reporting), and no previous overrun exists. Slot numbers are logical daily labels, not a prescribed schedule; adjacent intervals are allowed. The overlap check is inside the same SQLite write transaction as insertion. An exact repeat returns duplicate_window_reserved, not another reservation or authority to start another capture; changed same window ID or reused slot is refused.
- recordReceipt requires receiptId, windowId, source digest, observedAtUtc, synthetic/caller-attested archive estimate source type, reported notification bytes/control CU/HTTP CU and final boolean. It accumulates an estimated debit exactly once by receipt ID and source digest, and can mark the window closed_reported. Exact repeated receipt returns duplicate_receipt; a conflicting repeat, reused provenance, unreserved/closed window, timestamp before reservation/after the caller clock, or source type mismatch is rejected. No auto-refund. Overrun evidence is recorded before blocking future reservations.
- inspect returns distinct conservative committed cap, recorded estimated debit, unknown reserved windows, closed reports, fresh/unknown status and conservative available-for-new-reservations centi-CU. No account meter.

Known limits: SQLite atomicity applies to cooperating processes using the same local DB and functioning OS/filesystem locking/durability; do not duplicate this DB, maintain independent per-account ledgers for the same quota, or place it on an unsupported network filesystem. This is not a hostile-local-filesystem security boundary; protect the database, WAL/SHM and backups. It cannot account for external traffic or another app/scheduler, enforce provider-side hard cutoff, prove the timestamp clock or source attestation, or prevent two unauthorized callers from independently initiating external requests. Exactly-once means **ledger reservation/debit idempotency**, not exactly-once provider calls, which would require a separately reviewed capture orchestration and conservative crash protocol. No automatic billing-cycle rollover, quota refresh, refund, provider scheduling, or execution authority exists. Future integration must enforce actual capture start/stop/nonoverlap independently of planned interval bookkeeping, use one reviewed DB path, separately verify quota provenance and enforce budget/capture hard caps.

## Tests

    node --test monitor/test/paper-budget-ledger.test.mjs

Six tests passed: quota/freshness/shared reserve, exact retries and conflicts, monotone reconfirmation, receipt accumulation and overrun retention, concurrent independent subprocess reservation competition including process exit immediately after commit/restart preserves unknown reservation, corrupt DB refusal, and nonoverlapping reservations across slots/days including final reports, exact retries, changed window IDs and competing independent processes with different slots. The ledger only verifies planned intervals; actual capture timing remains unobserved. All quota and debit values are explicitly synthetic test fixtures. No real account usage or network call.

| File | SHA-256 |
|---|---|
| monitor/paper-monitor-budget.mjs (pinned policy dependency) | 0064bb967e292a345d5bb3ba4b8e0ef1a8b115c5a5ddb93e1ed86115666548b1 |
| monitor/paper-budget-ledger.mjs | 21aafbfd51d7860e872474db09f8195e6684aa88c474904f9eda55dc8331bf93 |
| monitor/test/paper-budget-ledger.test.mjs | 15d4b2e0078699257d46dd5d126ba101fcf079f743b1f7417b4cf9689af170ee |

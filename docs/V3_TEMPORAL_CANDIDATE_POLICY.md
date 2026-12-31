# Temporal candidate-selection research policy

Frozen before the three-head aggregate spot sample is observed. This policy
does not authorize another provider request, a swap, live runtime admission, or
transaction. It specifies how an eventual follow-up exact read-only historical
quote cohort should be selected without looking at direct quote economics.

1. Preserve the entire existing 12-pool, 152-path, two-size denominator on
   each independently declared head. Report missing receipts, inconsistent
   block identity, unavailable pools, withheld bounds, and all route rows.
2. Only a positive conditional gross ceiling from all exact-head independently
   replayable spot records qualifies as an *inconclusive* route for further
   research. Zero/negative ceilings are conditional exclusions, not actual
   quotes. Missing data is unavailable, not zero. If assumptions fail, none of
   the affected bounds become candidate evidence.
3. Retain gross and cost-scenario ceilings separately. Only use historical
   Aave premium when observed at the identical block; explicit assumed gas
   reserve is a scenario, not a known minimum or cap. Do not reject a
   gross-positive ceiling universally merely because an assumed cost scenario
   is negative. Do not compute net from absent costs.
4. Prioritize **all** gross-positive inconclusive route-size rows at a new
   head, not a favorable subset; for a bounded budget, declare a fixed order:
   chronological head, numerical USDC principal, lexicographic ordered pool
   IDs. Stop at the predeclared cap and report unattempted rows; never replace
   an unavailable read with another candidate. Within a head, exact duplicate
   leg inputs may safely reuse the same verified exact-hash direct result.
5. Before any new quote request, generate and hash a new manifest with exact
   sample heads, routes, independently recorded spot receipts, approved
   read-only RPC method, verified quoter/pool metadata, canonical rechecks,
   origin call cap and strict pacing. Validate expected source bytes and
   runtime identity. No retries or substitute provider. A missing identity
   or canonical recheck invalidates the affected evidence.
6. Record the direct result in a separate lane from the bound. Positive gross
   is insufficient. A potentially positive net after verified cost estimates
   would need separate provider-specific loan availability, exact isolated
   atomic fork execution and costs. Even that does not prove inclusion at a
   future block or profit; the production execution gate stays closed.
7. Compare computational work and measured provider latency independently.
   Neither historical replay parity nor a faster spot bound proves
   ability to compete on the head cadence. No active monitor may consume
   this provisional research path until its exact source, stale/reorg rules,
   and scope have been separately verified.

No actual quote result or positive opportunity is asserted by this policy.

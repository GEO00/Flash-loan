# Stable-asset control comparison and next distinct CL activity lane (offline)

Canonical reviewed HEAD a74d63fb27fbc23d0acf655eb562089a8a827314. Offline audit.py reads ten pinned actual source archives, computes closed native-USDC nominal route results and fixed scope counts. No provider, new quote, chain transaction or canonical edits. EURC is euro-token exposure, not equal USDC value; USDbC is a different bridged token, not native USDC. Six-decimal units are preserved. Closed routes return to exact native USDC; no peg, fiat conversion, current price or source-equivalence assertion.

## Actual controls (keep denominators, heads and scenarios separate)

| Source / historical head | Pair | Planned / quoted / unavailable | Nominal sizes USDC units | Best gross raw by size |
|---|---|---|---|---|
| Older shortlisted matrix 77189766 | EURC |30/18/12|100,1000|−100975, −1221969|
| Older shortlisted matrix 77189766 | USDbC |30/22/8|100,1000|−8982, −124576|
| Exact six-pool EURC 77474371 | EURC |60/24/36|10,1000|−3100, −496257|
| Exact ordinary four V3 pool subset of preceding 60 | EURC |24/4/20|10,1000|−5102, −7808845|
| Exact V3 holdout 77438098 | USDbC |8/8/0|10,100,1000,10000|−1126,−11701,−161919,−3635788385|
| Legacy Curve four-coin vs V3 77486951 | USDbC |8/8/0|10,1000|−525,−202489|

Zero gross-positive observed rows in these distinct scopes; unavailable are not negatives. In the EURC full cohort 20 lacked first view, 16 lacked second view; only Uni500 and Pancake100 ordinary view paths quoted both directions/usages. Uni100 and Pancake500 exact view reverts at that head do not diagnose absent liquidity. Legacy Slipstream spacing1 and Aero stable view successes are controls but not ordinary fixed-fee arithmetic, no fee transplantation. The earlier matrix registry has other historically registered ordinary V3 tiers (EURC 10, USDbC 12 UNI/Pancake/Sushi pools) but no freshness/amount-specific qualification; retain registry inventory in result artifact, do not add them automatically. Two prior USDbC 10000-size local arithmetic abstentions nevertheless had observed direct nominal returns. No actual fee or consumption inference.

USDbC/Curve Stage B2 at 77486951: four standard NG rows' raw balances are [1015296,985245], [0,0], [103032,97007], [99965,108045] in stored token order, four EURC rows nonstandard type1 withheld. Eight additional USDbC registry addresses had two literal holdings measured, all eight below predeclared 10,000,000 each token threshold; six both zero. No useful need to spend new quotes replaying these dust historical pools. Holdings ≠ usable liquidity.

The six ordinary stable controls below returned zero logs across 570 historical heads ×six =3420 provider-matched cells (WSS/range parity same provider) in earlier interval 77511925–77512494. The two new CL pools were not watched in that scope. No completeness or inactivity outside the window claim. This is why a distinct fresh activity-only lane is preferable to another stale price scan.

## Fixed shortlist for proposed next activity census

All addresses are historical, not current. Pairs share exact native USDC address.

- EURC: new CL spacing1 0x6eaec4f69c92bd16a4b018ceb6fe7a446a113598; ordinary Uni100 0x6a1c74e023fe2619516f89408e9d8c541e4e3eef, Uni500 0x7279c08a36333e12c3fc81747963264c100d66fb, Pancake100 0x1ca42c7219f0cb1b67927e26502320cb98f725bd, Pancake500 0xbcc009c3ae38374944b73bb00334f50aa7bfd29a.
- USDbC: new CL spacing1 0xf2ada40abcaa2f5054cef81f9e5be4e13f48344d; ordinary Uni100 0x06959273e9a65433de71f5a452d529544e07ddd0, Pancake100 0x29ed55b18af0add137952cb3e29fb77b32fce426.

New CL identity cohort 188/188, 10/10 rows, 35 slots (25 zero lookup), default hook for nine rows, unknown override one WETH pool (excluded). Stable spacing1 pair-specific historical observations at 77486951:

|Pair|Active in-range L integer|Literal raw holdings in token order|Raw configured base/cap/scaling|
|---|---:|---|---|
|EURC/USDC|198256029379652|135038173235 EURC,30694718856 USDC|60/500/1900000|
|USDC/USDbC|40413477198134|4931148997 USDC,2995037218 USDbC|53/200/1400000|

Non-dust historical holdings, not transferable amounts, active L not market depth, raw hook config not charged fee. Zero blockFee cache explicitly not zero fee. EURC spacing10 zero in-range left outside this focused spacing1 lane; EURC spacing50 nonzero historical active L but no completed corresponding holdings/hook config scope, retained as separate future unknown, not rejected by pricing. Prior link/library/default hook/discount/MEV/tape runtime identity strengthens source linkage but does not certify full deployed behavior, oracle state, sender/origin/priority/discount/tape contexts or full input consumption. Never apply ordinary V3 amount or boundary math to new hooked CL.

### Bounded new research proposal (not authorized)

1. One fresh 120-second maximum address-scoped head/log census of these exact eight known addresses, two subscription acknowledgments before acquisition, 600 heads, 2,000 logs, 5.5MB notification bound; no retry or replacement, explicit teardown. Use existing canonical header and gap/duplicate/removal controls. Freeze exact matched CL Swap ABI and ordinary V3 ABI per venue independently; unknown event preserved, not guessed. Count by address and event type, no amount attribution or price claim except matched decoder evidence. Separate real quota confirmation, reserve and root authorization required. If no new CL returned swap or incomplete/mismatched source, stop; do not manufacture activity or repeat immediately.
2. If returned new CL events exist, freeze earliest chronological eligible anchor for each pair based solely on matched log presence, max one each, no replacement by profit or flow magnitude. Independently recheck exact historical header/log receipt and identity/code/registration/precision at those hashes, ordinary controls only in same pair; preserve missing, not a quote or boundary state proof. Scope and origin cap must be frozen after actual observed anchor identities; no broad state sweep.
3. Before any hooked pool view, close relevant source/runtime and actual hook fee/discount/oracle/MEV/tape context and exact-input-consumption requirements with separate independent review; use literal predeclared read-only caller, no wallet, state override or arbitrary external dependency dispatch. New CL metaquoter tuple omits full consumed input; nominal view alone not proof. Current stage is activity/identity only. If qualification later permits nominal direct comparison, fixed all CL-involving distinct ordered paths versus same pair ordinary controls, both 10 and 1000 nominal native USDC; at most EURC 4×2×2=16, USDbC 2×2×2=8, total 24 rows; no ordinary-only duplicate comparisons or widening after unavailable. Preserve every previously known control, distinguish reverts and actual nominal views, no dynamic routing or execution. No claim of future fixed read cap before exact receipt/call manifest exists.

### All-cost and sizing boundary

Historically quoted routes include nominal swap-price/fee effects of direct views, not independently verified received amounts. Do not add swap fee twice; do not treat raw hooked fee configuration as charged fee. For each closed native-USDC nominal view scenario record gross, historical same-hash Aave reference when present, zero-fee funding hypothetical only and explicit assumed reserve 0.05 USDC; actual lender availability, premium, priority/MEV context, L2 execution, L1 data/operator fee, conversion evidence, failed attempts, residual input and included execution unknown. No guaranteed all-cost result. Prior V3 holdout does not contain observed premium (5bp overlay here is illustrative). Historical best EURC 10 gross −3100 raw becomes −8100 under 5bp, −58100 under reserve; best 1000 gross −496257 becomes −1046257 under both. Legacy Curve best 10 −525 gross, scenario −55525; 1000 −202489 gross, scenario −752489. All remain gross negative even without funding fee; this is evidence at those historical sizes/blocks only. No interpolation or nonincreasing average theorem for hooked CL or Curve. Next activity lane is justified by non-dust new pool identities and absence of evidence on their activity, not an asserted opportunity.

Reproduce python -m unittest -v in scratch; pinned raw archive projections and exact sample counts, shortlist scope, no network.

Integration note: the independent WSS proposal in this audit was not executed. A separately frozen HTTPS historical range census (same eight addresses with explicit per-venue ABI) uses 1,000 disjoint blocks and no more than 117 reads. Its purpose is selection of historical activity anchors, not nominal pricing. Reproduce this separate offline comparison using `cd monitor/research/stable_controls && python -m unittest -v test_audit.py`.

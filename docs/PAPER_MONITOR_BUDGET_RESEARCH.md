# Paper-monitor cadence and budget audit

Read-only research, no provider use, account access, payment, execution, or scheduling.
Baseline: `f19c4252a6e88edf6228b9c944dab03ffe9a8964`; 772 checks verified
in the previous integrated checkpoint (687 monitor, 69 isolated EVM, 16 legacy).
The private dashboard validates immutable archives, not a running live scanner.

## Actual bottleneck: subscription delivery, not local arithmetic

The 117.080-second actual 14-pool dual WebSocket capture recorded 570
head notifications and 551 scoped log notifications. Counting the actual
UTF-8 JSON-RPC notification strings (not the archive or compressed size):

| Lane | Notification bytes | Estimated CU/s |
|---|---:|---:|
| Heads | 1,051,783 | 359.338 |
| Logs | 614,530 | 209.952 |
| Both | 1,666,313 | 569.290 |

Three distinct actual raw-wire head/log subscriptions could be identified
from the frozen repository (duplicates excluded): shock, earlier dual
subscription, and temporal cross-family subscription. They contain
1,716,280 observed notification bytes in total, estimated 68,651.20 CU
for notifications plus 120 CU for control calls. This is not all provider
account traffic. Earlier partial-projection captures lacking raw wire
payloads are omitted rather than reconstructed or costed as zero.

Official Alchemy [Compute Unit Costs](https://www.alchemy.com/docs/reference/compute-unit-costs)
lists default subscription delivery at 0.04 CU/byte, and the
[Free Tier limits](https://support.alchemy.com/articles/5827006872-what-is-included-in-the-free-tier)
describe 30M CU/month and an application-throughput allowance of 300 CUPS.
Method charges used for the audit: chainId 0, subscribe/unsubscribe 10,
getBlockByNumber/getCode 20, eth_call 26, eth_getLogs 60. These are published
scenario parameters, not actual billing meters, an account-usage lookup
or guarantee of plan terms. Throughput CU is distinct from cumulative usage;
do not treat the 569 payload CU/s estimate as measured throughput CUPS.

If this short sampled traffic rate persisted, the combined stream would
consume about 1.476 billion CU per 30 days. Even allocating the entire
free allowance to these notifications would cover only about 14.64 hours
per month (~29.3 minutes/day), before HTTP probes and other service use.
Heads alone would consume about 931.4M CU and logs alone about 544.2M CU
at these illustrative rates. This is not a representative market-activity
estimate nor proof of actual provider usage.

A separate cost-aware local graph benchmark reduced preparation/search
median to 20.935 ms; a distinct-work screened arm reached 4.133 ms while
declining exact outputs. Neither addresses continuous network bandwidth.
The 3 bounded live local trials took 296/414/297 ms and all had advanced
heads at completion; native Base heads in the earlier sample had a 200 ms
median local receipt interval. Treating local CPU time as end-to-end
latency would be wrong. Exact direct shock comparisons took 141.273 s for
197 requests; the actual 24 paired comparisons yielded no positive gross
result. The six-archive structural ledger has 457 distinct numeric route-
head-size keys and zero positive outcomes, but not an exhaustive market
or a success ratio. Conditional non-atomic Aero views and later samples
are separate observation scopes.

## Weighted origin probe cost proxies

| Existing bounded actual lane | Requests | Estimated CU |
|---|---:|---:|
| Exact shock header/log reconciliation | 11 | 280 |
| Shock parent/event direct | 197 | 4,856 |
| Temporal aggregate spot | 64 | 1,332 |
| Temporal direct follow-up | 87 | 2,188 |
| Twelve-pool direct | 405 | 10,408 |
| Aero cbBTC conditional mixed views | 143 | 3,596 |

For a paper study, exact historical follow-up and the 48-row shock probe
together consume an estimated 5,136 CU. One broad twelve-pool direct probe
alone exceeds the illustrative per-window 10,000 CU HTTP allowance below.
Never increase a budget silently to fit a result.

## Next improvement: reserve budget, then collect stratified windows

Existing `watch.mjs` waits 30–3600 seconds between serialized scans. A
process-lifetime circuit and per-scan caps are useful, but there is no
shared persistent monthly byte/method-cost ledger or event-window quota.
The best next improvement is a budget-governed *paper observation study*,
not yet another venue expansion or persistent full WSS stream.

1. Confirm actual remaining account quota and a separately approved
   read-only research budget. Unknown, exhausted or insufficient quota
   fails closed. Account usage may be shared with unrelated apps.
2. Precommit three rotating five-minute UTC windows/day across different
   hours, before observing results. For illustration, each window has
   5,500,000 delivered-byte allowance (to include teardown), 40 CU in
   control calls and a 10k CU HTTP allowance. Reserve 6M CU for shared
   service use, meter uncertainty and unexpected delivery. At 30 days,
   90 windows require 20,703,600 estimated CU, plus 6M reserve; fits the
   hypothetical full remaining 30M, **not** the user's unknown actual
   remaining quota. 15 minutes/day is sampled coverage, not continuous.
3. Meter actual received UTF-8 notifications and method costs locally;
   reserve a stop/teardown allowance and a finite HTTP probe budget before
   opening each window. Future runtime design must persist debit/reservation
   atomically across restarts, cap raw notification bytes with fail-closed
   teardown, reconcile with actual provider usage, and stop when any budget
   or integrity check is unknown. The current pure planner does not enforce
   that connection lifecycle and authorizes no capture.
4. Keep immutable window IDs, start/end, gaps, raw receipt identities,
   eligibility/withheld reasons, new-head invalidation and chronological
   trigger selection. Topic filtering might reduce non-Swap notification
   bytes but discards information and cannot be used as proof no state
   changed. In the sampled shock archive the two Swap topic classes
   account for 567,208 of the 614,530 log bytes, so just filtering other
   events has limited potential savings at the observed mix.
5. Only one bounded historical probe for predeclared eligible triggers;
   preserve non-selected windows, stale/unknown/error cases and denominators.
   Validate local results, fees, loan availability and measured cost only
   where actually observed. No positive opportunity claim until genuine
   after-cost evidence appears. No paid upgrade, deployment, scheduling or
   wallet activation in this work. Future continuous capture would require
   separately authorized infrastructure and economics validation.

## Offline implementation and verification

`monitor/paper-monitor-budget.mjs` pins nine exact archived result bytes,
replays the three distinct WSS raw notification journals, computes separate
method-weighted probe proxies, and exposes a pure `planPaperWindows` policy.
It returns no actual account usage; unknown remaining quota yields
`budget_unknown`, the reserve is protected by `budget_exhausted`, insufficient
calendar budget is explicit and the fitting estimate still requires approval.
The source contains no actual network or provider calls.

Run `node --test monitor/test/paper-monitor-budget.test.mjs`. Four focused tests
passed, including byte/digest integrity failures, method weighting, no
network authorization and quota input validation.

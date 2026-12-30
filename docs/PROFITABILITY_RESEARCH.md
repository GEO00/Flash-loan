# Profitability research: from bounded archive to event-driven decisions

**This is read-only research.** There is no established profitable route,
successful profitable atomic simulation, or authorization for execution.
No wallet/private key, signing, transaction, public contract deployment,
spending, or trading. A flash loan is financing, not a source of returns.

## What actual data says

At historical Base block 77189766, the WETH/USDbC matrix had the two
least-negative gross $100 samples among the four previously declared
intermediate asset groups. The best WETH quote was -0.020675 USDC gross;
the best USDbC quote was -0.008982. Including observed Aave 5 bps and
assumed 0.05 USDC gas, both were negative. These are not current prices.

For the same WETH/cbBTC ordered three-pool path pairs, ten distinct paths
had exact $100 and $1,000 quotes. All ten gross loss rates deteriorated
at the larger size; the least-negative matched path returned 99.974646
and 999.195629 USDC respectively. The other 39 distinct paths lacked
a second successfully observed size. Selecting a globally best size
from those incomplete observations would be misleading. See
[exact size research](evidence/TRIANGLE_SIZE_RESEARCH.md).

On WETH/wstETH at $1,000, the best direction's first two legs returned
0.441344482294940620 WETH; the direct WETH matrix's best first leg at the
same historical block and input returned about 0.633245812 WETH. The
cbETH bridge through WETH had a similar, smaller conversion deficit.
This suggests testing amount sensitivity and avoiding expensive routes,
not claiming shallow reserves, faulty markets, or guaranteed future
profit. Pool state and fee/caller context remain necessary.

## Latency matters

Base Mainnet now uses 200 ms native blocks following Denim; the former
Flashblocks streams and pending state are retired. Use current official
[Base migration guidance](https://docs.base.org/upgrades/denim/migrate-from-flashblocks):
a suitable dedicated provider can supply newHeads or canonical logs.
Measure arrival with monotonic clocks and bind identity by block number
and hash, not seconds-only block timestamps.

The actual WETH/wstETH archive required 152 reads and 101.705 seconds,
including at least 75.5 seconds serial pacing. At nominal 200 ms blocks,
that interval spans approximately 509 blocks, not measured market-event
latency. The current public bounded scan is a historical discovery tool,
not a competitive real-time detector. Faster queries alone also cannot
create a positive spread.

## Engineering sequence and gates

1. Maintain a fixed documented registry and bind every discovered pool,
   fee model, token precision and state receipt to a canonical block.
   New heads, gaps, reorgs and source failures invalidate the generation.
   Logs schedule investigation but do not establish unchanged reserves,
   current liquidity, or profitability. No verified live event feed yet.
2. Predeclare independent blocks and fixed path/amount samples; compare
   exact same-pool directions and recorded sizes. Test sensible liquid
   asset candidates while retaining failures and selection bias. Never
   extrapolate prices or tune the holdout after observing the result.
3. Use exact sequential balances/quotes, observed loan premium and loan
   availability, estimated execution gas, L1 data fees, and explicit
   independent slippage/risk margin. A zero-fee Morpho reference is a
   different lender, not an automatically available route. Verify
   [Morpho's documented flash loan semantics](https://docs.morpho.org/learn/concepts/flashloans/)
   and state on the exact block before testing its repayment.
4. Only a genuinely positive after-cost candidate may proceed to a
   disposable local chain 31337 atomic simulation with actual pinned
   state. Record gas, repay exact principal and premium, and check final
   balances. A reversion still has costs if ever sent to a real chain.
   No public/testnet transaction under this assignment.
5. Conduct a predeclared multi-day paper study: count every event/window,
   quote completion, candidate, stale/reorg rejection, simulation result,
   simulated net after costs and provider latency. Report separate
   unknown/unavailable results; avoid cherry-picking profitable blocks.
   Compare acquisition latency, simulation latency, and freshness to
   block cadence. Track estimated fees of failed attempts. A paid RPC
   plan or independent security review requires explicit approval.
6. Record whether repeated simulated returns can exceed infrastructure
   and maintenance costs. Real execution remains closed until qualified
   contract/security review and separate founder authorization. No
   synthetic test or single favorable quote establishes a business case.

The previous archived event attempt received HTTP 429 and supplied no
successful canonical event receipts. The event state replay must retain
that failure, not replace absence with zero activity. A genuine
event-driven benchmark requires an authorized provider and captured
source-bound canonical heads/logs with parent hashes.

## Fixed path-size holdout (declared, not yet observed)

The new [holdout declaration](evidence/base-2026-12-30-size-holdout-declaration.json)
freezes training identity, asset and pool selection, exact blocks
77194266 / 77198766 / 77207766, and native USDC sizes 10 / 100 / 1,000 /
10,000. The SHA-256 bound training archive selects WETH and USDbC as the
two least-negative $100 matrix asset groups; three fixed registered
pool addresses per asset are the union of training winners at both
sizes. This is exploratory selection bias, not representative liquidity
or a positive-return guarantee.

`observeHistoricalSizeHoldout` in `monitor/size-holdout.mjs` requires an
explicitly supplied authorized read-only transport. Each fixed block uses
the reviewed venue adapters with a 130-read hard bound and serial 500ms
pacing; the six ordered distinct pool pairs per asset across four sizes
produce 48 declared outcomes, including unavailable rows. The expected
maximum is 116 actual reads, not a latency or availability guarantee.
Pool identity changes cannot select replacements. Preserve actual gas
as unknown, 0.05 USDC gas reserve as an assumption, Aave observed fee
and liquidity separately, and zero-premium as a counterfactual only.
The holdout has six offline fixture tests; no actual holdout results
or new network requests have been made. A real result must preserve all
read receipts and failures at the originally declared block.

# New Aero volatile cbBTC/native USDC: fixed same-hash comparison plan

This is an offline plan with actual source archive replay and a pure
Aero fee/quote parity contract. It has no transport or acquisition command.
A later read-only acquisition engine and separate approval are required.

## Fixed market scope

Base block 77486951, exact hash
0x77586c69cf37d4e95f057d96f39354bafd11830acc39d180f2d3a4a1441130fb.
Stage B established actual registration/identity/configuration/reserve
views for new Aero volatile USDC/cbBTC
0x4ae90afd2d94b029e82daf36194dacf980e12269, with raw reserves
638322731327 USDC and 1254489234 cbBTC, balance views matching, 30 bps
stored default and raw module override zero (no override). No effective fee
or quote was observed. Stable WETH/USDC is empty, USDC/EURC is dust
historically, and known WETH/USDC volatile control is not repeated.
These observations do not mean the pools are absent.

Compare that one Aero identity against **all four** same-hash registered
100/500 fee-tier Uniswap V3/Pancake V3 native USDC/cbBTC pools in the
previous temporal aggregate archive. Both directions for every cross-venue
pair, 8 ordered paths × fixed 10 and 1,000 USDC principals = 16 rows.
No selection based on predicted or measured profitability. Token precision
6/8/6; input is exact raw output from preceding accepted quote.
Prior outer-head pool metadata was aggregate-only, not independently
direct compared. The fixed follow-up will verify direct registration,
factory, token0, token1, fee and spacing, plus previous pool/factory/quoter
runtime fingerprints, before pricing. No standard V3 arithmetic is used
to infer Aero Basic quotes or vice versa.

## Exact bounded workload

- 66 fixed pre-quote reads, including chain/header before, both ERC-20
  decimals, all selected Aero Stage B configuration and identity getters
  with exact previous same-hash response comparison, six Aero code hashes,
  four V3 pools/two factories/two quoters and 24 direct V3 metadata getters,
  and historical Aave premium reference getter.
- Maximum 16 V3 direct exact-input quote views.
- Maximum 10 independent Aero (tokenIn, raw amount, pool, exact hash)
  contexts: two USDC first-leg principals and eight cbBTC exact V3 outputs.
  Each context is six distinct fee/quote calls. Exact duplicate context
  cache is allowed only if the raw receipt identity/context matches.
- Reserve one final canonical full-header recheck.
- Maximum **143 origin reads**. 525ms requested delay after completion and
  minimum 520ms observed, no retries, fallback, selection or replacement.
  A future engine must enforce the fixed schedule and receipt-linked
  dynamic quote calls, abort on provider/transport/identity/ABI failure
  and preserve partial evidence; unattempted rows are never zero results.
  Quote-level explicit revert or clipped price-limit is unavailable,
  and suppresses dependent later legs. No provider use under this plan.

Aero source-specific contexts mirror the earlier actual WETH parity:
exact raw reserve/input arguments to factory getBaseFee (zero sender
argument), getFee (zero sender argument), getFee (Metaquoter sender
argument), base-only stored reserve getAmountOut, total-fee
getAmountOutWithTotalFee and Metaquoter positional
quoteExactInputSingleV2(address,address,uint256), with literal zero-address
eth_call context on three quote views. A sender **argument** is not a
spoofed pool/caller. For each context require base and both total fees
exactly 30 bps, MEV zero and false toxic flag; require all three raw output
values equal checked whole-unit fee-floor volatile arithmetic. Any
different fee or output is a discrepancy, not an opportunity. Code
fingerprints must still match, including the 2000 bps MAX_FEE and known
implementation/module. No stable or hooked pool arithmetic.

Direct V3 quotes must use observed quoter identity and positional
QuoterV2 exact-input tuple, with zero price-limit convention and strict
canonical ABI, positive output, non-clipped directional price limit and
valid returned gas/tick fields. A bounded historical view is not a swap;
actual balances received, exact consumed input in transaction context,
gas and sender/origin/discount conditions remain unverified. Even full
read-only context parity for Aero does not make its output an actual
transfer; no atomic profit or execution eligibility may be inferred.

If all legs observed, returns/gross are historical chained non-atomic
views only. Aave reference 5 bps must be observed or withheld, loan
availability unknown. Separate rounding-aware fee-only scenario and
assumed $0.05 reserve; not actual execution costs. If gross-positive or
scenario-positive, report to root; no trade/fork/deployment/automatic
rescan.

## Offline checks

The plan source independently reconstructs exact Stage B compressed
journal and result, the aggregate temporal receipt archive, and the
temporal direct quoter identity archive from sealed hashes. Its pure
Aero spec/validation tests use constructed outputs against the existing
source-specific integer formula; actual context parity is not acquired
here. The engine/transport and independently reviewed predeclared
manifest for a later acquisition remain separate work.

```sh
node --test monitor/test/aero-cbbtc-cross-venue-plan.test.mjs
```

Frozen plan SHA 767ec0414b570c49faed3f50217b4c7f8a7ab2e07f4ccfa38b9e22aabc68ea36.

## Acquisition harness (offline, awaiting separate approval)

The implemented runner binds the frozen plan and exact source hashes
to the independently regenerated manifest; no acquisition was conducted.
Manifest SHA 3783355a615f15176e1e6f9fbe7af56aec1bdc8c9037f0968382e355f4837635.
The private dedicated Alchemy transport enforces the exact fixed prefix
and, for each dynamic request, independently verifies the approved row,
leg and principal or prior raw quote output, including all six Aero
parity receipts where the Aero leg is first. Duplicate cached observations
remain exact pool/token/hash/input matches. No arbitrary amount, RPC method,
target, caller, retry, redirect or alternative provider. Append-only journal
and bounded compressed archive retain partial evidence; canonical failure
suppresses any conditional economics. All rows remain non-atomic
conditional views and explicitly unverified actual consumed input.

```sh
node monitor/aero-cbbtc-cross-venue-runner.mjs --manifest
node --test monitor/test/aero-cbbtc-cross-venue-{plan,acquire}.test.mjs
```

The acquisition tests use actual previously archived headers/runtime
preimages and constructed quote outputs. They exercised a complete
143-read fixture through the locked private transport and replayed the
journal, tested strict V3 clip/revert unavailability, failed provider and
canonical rechecks, preserved 16-row denominator and rejected arbitrary
input/method. Six focused tests total; no new market data.

## Actual approved historical comparison — 2026-12-31

One bounded dedicated read-only Alchemy run completed at 05:03:10.030–
05:04:51.968 UTC (101.938 seconds), 143/143 origin reads, minimum
observed post-completion spacing 525 ms. Final canonical header matched.
No retry, alternative provider, failure, unavailable leg or withheld row.

All 66 pre-quote reads matched the declared identities, direct V3
registration/factory/token/fee/spacing getters, both token precisions,
Aero clone/factory/implementation/module runtime/configuration and
same-hash reserve/balance observations. Aave historical premium getter
returned 5 bps; loan availability and actual execution costs remain
unknown. Across 10 unique Aero amount contexts, all 30 fee views agreed
on 30 bps base/total, zero MEV and false toxic in tested contexts.
All 30 corresponding quote outputs agreed exactly with checked
whole-unit fee-floor integer arithmetic. Six exact cache hits and
16 independent V3 quote views completed 16/16 conditional non-atomic
chains. Actual transaction input consumption remains unverified.

All 16 chains were negative before costs; none positive under the
historical reference-fee or assumed reserve scenarios.

| Principal | Least-negative historical conditional path | Returned USDC | Gross conditional USDC | After 5 bps reference fee | After reference and assumed $0.05 reserve |
|---:|---|---:|---:|---:|---:|
| 10 | Pancake100 → Aero volatile | 9.978524 | −0.021476 | −0.026476 | −0.076476 |
| 1,000 | Uni500 → Aero volatile | 995.723656 | −4.276344 | −4.776344 | −4.826344 |

These are best in the fixed sampled denominator, not market-wide
estimates. They establish no executed arbitrage, transfer consumption,
current opportunity, actual cost, loan availability or profit.

Artifact fingerprints:
- Actual result gzip 109,796 bytes SHA
  131cf8e4bb24c1086b694c8788f41d92bc30547e3043cc47396ead59f7c12b12;
  raw 551,739 bytes SHA
  17559c1382cb05329239ba9c32f5dbaaf9227881036829a3c9b6440487547990.
- Actual journal gzip 105,977 bytes SHA
  57e3d83a31588e8e413569a9b133b368c7152e934a9127af6cfdce504c6e4b7c;
  raw 487,095 bytes SHA
  e7a0a058a768ce52dfbcff8abeaa12b61c0bfbb49b6171119ccb22593f1e862f.
- Approved manifest 45,995 bytes SHA
  3783355a615f15176e1e6f9fbe7af56aec1bdc8c9037f0968382e355f4837635.

Seven focused tests passed (six fixture/guard tests and one actual
compressed-only exact receipt replay). No second market acquisition.

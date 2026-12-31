# Actual event-centered Aero CL marginal screen

This follow-up uses the two largest absolute reference-accounting anchors
from the already reconciled active CL activity study, one per new-AERO
pair. Both anchors were in historical Base block 77556242, but different
transactions and logs. The purpose is to compare exact end-parent and
end-event raw state for a fixed triangle using source-qualified native
WETH/USDC Uniswap 100-pip control, rather than repeat the same endpoint.
No live quote, finite principal, simulated trade, actual fee or profit.

## Exact actual scope

Independent source and runner review approved 85 maximum read-only
origins before acquisition. Actual 85/85 completed
10:30:07.430–10:31:11.378 UTC, 63.948 s, min gap 550 ms. The only dynamic
hash argument is the immediate parent hash bound to the reconstructed
fixed event header; no arbitrary target. Four pre/post full header
responses reconstructed, both exact canonical block hashes matched:

- Event 77556242: 0xe892439d850f2a7aed242fe84fef5d157607c66ec44e1eea7cc59517d8aa90a0
- Parent 77556241: 0x4308803df048fe7163502267d3aa337ee14c0c3a29d63a795fc6b2520b128cac

Two selected outer transactions and their receipts matched the previous
exact event log anchor fields (same provider), transaction index and
receipt log identity/bloom. AERO/USDC CL100: transaction
0x09632cd1bff0d462a3b91381e81e814af746c3f3bdeddb54b27fa3331179b6ea,
index 2, log 2, raw reference delta −1603415205 native USDC. AERO/WETH
CL200: transaction 0x084c24ed49be3db46654c50bb537f3953440f3d2d0140e7f1056b60ccd829ba2,
index3, log5, raw reference delta −3831447635521324466 WETH. These are
pool accounting deltas, not verified settlement/balance or profits.
Same-provider receipt/header consistency is not independent consensus,
receipt-root, transaction-root, exact intra-block prestate or causation.

All 76 per-head code and raw identity/state views reconciled, seven
code fingerprints matched at each head. Both Aero pools' factory,
implementation, token order/spacing, resolved hook bindings and Uni
registration match the fixed identities. Known common hook pointer,
raw configs 153/954 pips base, cap50000, scale10800000/25000000,
initialFeeEnabled=false, raw per-pool blockFee cache 0/0 at parent and
239/1079 at event. Cache zero is not zero swap fee; no active hook or arbitrary pointer called.

| Exact raw end state | Parent | Event |
|---|---:|---:|
| AERO/USDC CL100 sqrtPriceX96 | 52294482754691407898628 | 52266707854489892473823 |
| AERO/USDC tick | −284634 | −284644 |
| AERO/USDC raw active liquidity | 4573756864503623000 | 4573756864503623000 |
| AERO/WETH CL200 sqrtPriceX96 | 1291507394040347411242276948 | 1290913548618106754165637120 |
| AERO/WETH tick | −82335 | −82344 |
| AERO/WETH raw active liquidity | 511174363838001602909142 | 502811148599702228787316 |
| Uni100 WETH/USDC sqrtPriceX96 | 3209570749340150847292727 | 3209570749340150847292727 |
| Uni tick | −202290 | −202290 |
| Uni raw active liquidity | 32277190616973821 | 32277190616973821 |

The fee-free infinitesimal marginal product uses exact Q96 squared prices
with native scales canceling inside the closed
USDC→AERO→WETH→USDC token cycle. Compute each end state separately:

| Direction | Parent fee-free marginal | Event fee-free marginal | Event minus parent |
|---|---:|---:|---:|
| Forward | +0.09601541936% | +0.11030058588% | +0.01428516652 percentage points |
| Reverse | −0.09592331819% | −0.11017905773% | −0.01425573954 percentage points |

A positive difference between end states does not establish either
selected transaction caused it. The nominal raw fee-free margin remains
small. Applying the previously discussed illustrative raw base factors
153 and 954 pips and Uni100 pips would exceed the gross forward
marginal before size, financing or gas, but actual context-dependent
fees are unverified. Do not claim a trade loss/profit, inferred price
at an intra-block boundary, or executable return.

## Exact retained artifacts

Sources and manifests were frozen prior to any actual event-state read.
SHA-256:

- Observer 51a5e04c7aa4fea2c6a0932ebb54dcd718676941fc2e4d21d89f06866f1a1188.
- Runner 1106ac5f210a3e57f5d35c30282fd6bde84e7180c8226a2a201f16fcc4a04da3.
- Manifest 7ee54a7dbe748589d982af6e9c590a667efdffa9f06d8caf187ede58b516b6a2.
- Result gzip 0f473acfd3d13eeb4dbe45d67b32e8e0e8f1386bafe7299ef624c74b6c195edc;
  raw 41dcc5753ecba1ac08559c393c77ffcdf1f059a6ed40a7c13b9455d629ba7840
  (483,950 bytes).
- Journal gzip 44282a86d66979bee7b0b59bd87556fd45d9ea1afab0fcd277dda92ee2e7be14;
  raw b9c626ab3bf4f764245b43f67207527d225a8f99272840314f110871958434f9
  (443,118 bytes). Raw journal exactly matches decompressed archive.

File prefix `docs/evidence/base-2026-12-31-aero-active-cl-event-screen-`.
17/17 focused observer and runner tests passed before actual, including
explicit synthetic fixture labels, wrong header reconstruction, wrong
receipt/log, fixed scope, unknown target and fail-closed projection.
No new full integration test claim for the prior combined 1,306 checks.
This separate event screen remains research-only, not scanner/watch/
candidate integration.

## Where to look next

Do not force a quote from this modest margin. The selected event block
is useful evidence that price-moving returned activity alone did not
yield a large fee-free discrepancy in this cycle. Prior actual fee-aware
Basic paths were negative. Current CL hooks/discount/oracle/MEV and
consumed-input/settlement remain context-dependent; no legitimate
execution identity or qualifying discount established. Search a
prospective cohort drawn from transparent public historically observed
arbitrage transaction evidence to identify more economically meaningful
markets, source-backed fixed fee venues and time windows, then validate
each against exact historical state and fees rather than guess a route.
No live trade, funds or RPC retry.

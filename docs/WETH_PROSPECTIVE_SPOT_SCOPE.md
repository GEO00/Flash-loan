# Fresh prospective WETH spot follow-up (historical, no quote)

The independently replayed fresh range archive completed 42/47 origin reads in the predeclared 06:53–07:00 UTC acquisition start window. Its 300 blocks 77547743–77548042 retained 75 logs / 69 swaps. Exactly one positive ≥1000 native-USDC signed flow stratum was eligible: Pancake 100 pip event 77547770, +1068.295668 USDC; negative stratum had zero qualifying events, retained without replacement. Flow isn't price spread or profit. The exact event and immediate predecessor headers and event scoped logs agreed.

The follow-up derives and freezes only two exact historical block hashes: 77547769 0x98b4246f901f6165ed4ccdfa1502c152f581d19319de86bfc3b9e9bc74303961 and 77547770 0x9923f9ff6e9dfd7a91cd9edf0e0ef21a2dac9c9fb78c03ccbbc880cf2591eae6. The actual source gzip/raw and separate journal gzip/raw hashes are compiled in the runner; replay precedes manifest derivation. The missing opposite sign is retained, not substituted. Chronological unique heads, four fixed WETH/native USDC Uni/Pancake V3 100/500 pip pools; no Basic or other family, no economic selection or new range.

23 planned reads: chain1; per head 2 reconstructed canonical header checks, 7 exact-hash runtime code observations (4 pools, 2 factories, 1 previously parity-verified multicall), 2 exact-hash aggregate calls (24+11 children). Total 70 child getters, 8 pool-head observations and 48 independent path-size conditional ceilings (12 ordered distinct pairs times $10/$1000 per head). Each child getter is bound to target, calldata, origin receipt and returned ABI; registration, factory, tokens, decimals18/6, fee/tickSpacing, venue-specific slot0 and active liquidity checked. Fee reference Aave getter only; no lender runtime, reserve or actual fee verification. Active liquidity is not executable depth or reserves. All prior runtime fingerprints are matched, not source-bytecode equivalence. No independent direct getter parity at new heads. No repeated exact log read (already independently reconciled in source archive). 525ms post-completion wait, ≥520ms observed, no retry/fallback, strict fixed scope, no latest or quote read.

At each leg, integer conditional ceiling uses fixed initial marginal sqrt price and standard fixed-fee assumption: floor(input*(1e6-feePips)/1e6), then floor(net*sqrtPriceX96²/2^192) token0 in, reciprocal for token1 in; chain the two bounds; subtract principal, then integer-ceil historical premium-reference and separate illustrative $0.05 reserve. Positive bound is inconclusive, not a quote, return or candidate. Unverified identity, zero active liquidity, failed canonical recheck, partial acquisition and later unattempted rows withheld, never numeric zero. Actual execution gas and loan availability remain unknown. No transaction, signing, wallet, deployment, provider completeness, intermediate state, source equivalence or current opportunity claim.

Offline reproduction: node monitor/weth-prospective-spot-runner.mjs --declaration; node monitor/weth-prospective-spot-runner.mjs --manifest; node --test monitor/test/weth-prospective-spot.test.mjs.

Seven focused tests (actual range bytes and source/declaration replay, synthetic prior-byte transport decode, missing/dedup anchors, canonical and scope/pacing mutations, no provider via mocked transport). Frozen manifest requires separate explicit approval before one acquisition.

## Actual authorized result

One 23/23 origin read run completed 06:55:14.745–06:55:33.887 UTC
(19.142 s; min actual spacing 535 ms; no failure/retry).
Both exact heads and 8 pool-heads/70 aggregate children were observed.
48 route-size conditional bounds retained: 46 gross nonpositive, 2
additional historical-reference-fee nonpositive, 0 assumed-reserve
nonpositive/inconclusive/withheld. Both Aave historical premium getter
observations were 5 bps. No direct quote was attempted.

Best gross, after 5bps reference, after separate $0.05 hypothetical reserve
(native USDC, conditional upper bounds):
- Parent $10: −0.001851 / −0.006851 / −0.056851.
- Parent $1000: −0.185038 / −0.685038 / −0.735038.
- Event $10: +0.000337 / −0.004663 / −0.054663.
- Event $1000: +0.033797 / −0.466203 / −0.516203.

The two tiny event gross-only bounds use U100 then P100 and both fail
the historical reference fee assumption. They are not observed positive
returns. P100 observed sqrt price/tick/active-liquidity changed from
3209759484537010098781816 / −202288 / 211969617374382846 to
3210158742897692096149126 / −202286 / 211969580610116659. Other three
pool endpoint values equal independently observed respective values;
no intra-block carry-forward or event causality claim.

Result compressed SHA949d370210d54d37b5da31efec60ac10bc1b9315eb634df0d141a34bdb6ebeb5;
decoded SHA6009308ad6f7722f539f584ac73c4ff3bcf73681604fce2e858b45b3b4cf9787
(751361 bytes). Journal compressed SHA5d823ff01ca0588f6e3641b444b1981572b8cdaf9ca664b4925d3c9d38192141;
decoded SHAe34b04392f5581ff2063908c934d54cc99646439dd2ad710d680695f61be4af0
(564044 bytes). Both actual compressed archives independently replayed
offline. No additional provider request.

Conditional all-size relaxation (offline): for USDC token1 round trips,
M=(S_sell²/S_buy²)*(1−fee_buy/1e6)*(1−fee_sell/1e6) is an ideal continuous
multiplier upper for integer marginal composition under the very same
standard fixed-fee assumptions. Exact cross-products for all 12 ordered
paths at both heads satisfy M <= (10000+5)/10000. Therefore the historical
5bp reference excludes positive reference-fee ceiling at every positive
integer principal under this conditional model; not just the two sample
sizes. Approximate maximum continuous gross basis points were −1.850375
parent and +0.337975 event. Zero-cost event remains inconclusive, not a
positive quote. Actual fee, gas, funding and deployed input consumption
remain unknown. Do not infer a real-world all-cost loss or execution.

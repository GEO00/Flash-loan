# V4 conditional marginal triage — not a quote or an executable candidate

31 December 2026 UTC. Offline arithmetic over the four retained same-hash state
observations at Base block 77557043, hash
`0x8801b211284942d2ee062b248a0f1716bf39afa4d5279b0d5f75a69829e13fc1`.
See [actual identity evidence](V4_HOOKLESS_IDENTITY_ACTUAL.md) and
[source/fee provenance](V4_HOOKLESS_SOURCE_REFERENCE.md). No additional
provider calls, exact quote, live recommendation, trade, or settlement.
This is distinct from prior negative measured-quote cohorts and must not be
added to their quote or candidate counts.

## Exact marginal arithmetic

Both cbBTC keys have USDC (6 decimals) as currency0 and cbBTC (8 decimals)
as currency1. Let A = 100/1, B = 500/10. Their observed square-root price
integers are respectively

- `S_A = 3501082102553641307728026220`, raw active liquidity 595939;
- `S_B = 3510311390828223577446800288`, raw active liquidity 78517965831.

The symbolic marginal raw units of currency1 per currency0 are
`S^2 / 2^192`; the scales cancel across the two legs. The pure price ratio
for the order B (USDC to cbBTC) then A (cbBTC to USDC) is exactly

```
770142878786148588465128414642633539666475678084805184
/
766098493051339109445965778930014244092010078562968025
```

or approximately 1.0052791981337815 (52.792 bps above unity). The fee
calculation follows the reviewed V4 archived source, not V3 fee semantics:
combined swap fee pips = protocol + LP - floor(protocol × LP / 1,000,000).
Protocol fee components were equal in both directions at this historical state.
A yields 100 + 25 - floor(2500/1,000,000) = 125 pips; B yields
500 + 125 - floor(62500/1,000,000) = 625 pips. These state-derived fee
parameters are **not** fees observed in a swap event, or confirmed complete
execution costs.

For an infinitesimal continuous input, conditional on unchanged price and
fee state, multiply by the two net fractions 999875/1,000,000 and
999375/1,000,000. The exact reduced fee-adjusted marginal factor for B then A
is

```
153913066358894276438327608433961791693494221553930786097481
/
153219698610267821889193155786002848818402015712593605000000
```

≈ 1.0045253172726185 (+45.253 bps). For the reverse order, A then B,
the exact reduced fee-adjusted factor is

```
391948277264893631871871605791689324705947592034474591597121
/
394313153938508077294145748297028372309235547179420254208000
```

≈ 0.9940025417615582 (−59.975 bps). The WETH pair is not evaluated: the
100/1 key returned zero raw active liquidity. Nonzero sqrt state with no
raw in-range liquidity cannot establish a marginal executable price.

## Sensitivity, not a finite-depth quote

An earlier 5 bps loan reference and 0.05 USDC assumed gas reserve are
illustrative only; neither is measured or verified as available at this
V4 block. At a perfectly flat fee-adjusted price factor r in the
positive marginal direction, and ignoring integral token rounding,
principal x has a hypothetical margin x × (r − 1.0005). Its threshold for
offsetting the assumed 0.05 USDC reserve is the exact fraction

```
7660984930513391094459657789300142440920100785629680250000
/
616757899321320638189856070065941450683004833480884294981
```

≈ 12.4213811269 USDC. The analogous fee-only, zero loan-fee threshold
is ≈ 11.0489490544 USDC. Neither is a proposed trade size.

The low raw active-liquidity value in A makes that marginal signal fragile.
At its observed sqrt price, the *virtual local scale* L × 2^96 / S_A,
converted from raw currency0 units, is ≈ 13.4858739548 USDC; the scale
L × S_A / 2^96, converted from raw currency1 units, is
≈ 0.0002633446619 cbBTC. The flat-price lender-plus-reserve threshold
alone is approximately 92% of that first local USDC scale. These are not
reserves, actual token holdings, usable depth, maximum loan amount, or a
claim that a range extends any given distance.

For scale only, a deliberately hypothetical constant-L continuous curve in
A, with B held at its marginal price and fees fixed, would have
`Y(x) = X*r*x / (X + r*x)`, where `X` is the A virtual USDC scale. This
illustrative curve (not the V4 engine or a quote) has maximum before-gas
margin `X*(1 - sqrt(1.0005/r))^2` ≈ 0.00005425 USDC, near a nominal
principal of 0.02698 USDC. This is far below the assumed gas reserve, but
**is not a bound on the actual pool across ticks**; liquidity could change
as prices cross initialized positions. The archived state does not show
how soon any tick boundary is encountered, whether another initialized
range adds liquidity, rounding behavior, or complete input consumption.
The illustration is not a reason to infer success or failure of any
actual size.

## Next evidence, not admission

The conditional spread makes activity and depth inspection useful, not
trading justified. First establish exact-key event/initializer evidence,
validate V4 caller-delta signs and fee observations, and recheck the same
historical runtime and block identity. Then separately qualify token
behavior, exact initialized tick bitmap and per-tick liquidity, complete
input consumption, and independently reviewed V4-specific quoting
semantics; verify a bounded exact-size historical comparison and actual
cost/loan evidence only under their own gates. Preserve missing/unavailable
results and distinguish an event's caller accounting from settled token
movement. If a future quote were positive after defensible costs, isolated
local replay would still be needed before any eligibility claim.

No quote, positive executable candidate, verified profit, current market
state, or permission to trade follows from this arithmetic. No wallet,
funds, or transaction.

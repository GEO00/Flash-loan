# Smallest Aero raw-state bundle: descriptive coordinate gap

**Archive-only; not a quote, route rejection, fee estimate, depth bound or
economic outcome.** The [prior qualification frontier](SAME_ANCHOR_QUALIFICATION_FRONTIER.md)
selects the smallest representative two-address bundle with historical raw state
and two ordered topology paths. The representative is chosen by the fixed
topology/lexicographic rule, not positive prices. Both paths remain withheld;
the frozen graph still has zero eligible paths.

At Base block **77,557,033**, hash
`0x473dda42980c98a908c96e799ff3a182ba4d08f74bb0fc786b75aa695418b55e`,
replay of the exact 119-read Basic and 25-read CL archives (pinned manifest,
raw and compressed result/journal digests, canonical rechecks) provides:

| Historical field | Basic volatile | CL spacing 100 |
|---|---|---|
| Pool | `0xf634058dc94e6bf8e828e27621320c423bc8b18e` | `0x422df9aa896e883c9cdcbad309c0785b7364a1cf` |
| token0 | `0x3f5bf3edac59d650d8fdf9657a71f2f904a3a4ee` | same |
| token1 | `0x833589fcd6edb6e08f4c7c32d4f71b54bda02913` | same |
| Reserve0 / reserve1 raw | 21592293736942743138162424 / 9395827771791 | not used |
| slot0 sqrtPriceX96 raw | not used | 52184465154481817999485 |
| Normalized descriptive coordinate, token1 per token0 | ~0.435147274591 | ~0.433833721080 |

Normalization uses the archived Basic metadata scales, 10^18 and 10^6,
and the conventional sqrt-derived CL interpretation. This is not historical
source/bytecode equivalence, token semantics or source-qualified complete
marginal prices. Multiplying the Basic reserve ratio by the inverse of the
conventional CL coordinate cancels the scale. Let
`N = reserve1 * 2^192` and `D = reserve0 * sqrtPriceX96^2`; the descriptive
coordinate ratio is exactly N/D. Its measured relative coordinate gap
`10,000 * (N-D)/D` is about **+30.277810 bps**. All output rationals use exact
BigInt numerator/denominator; displayed approximations are not input to math.

## Hypothetical proportional friction, not a fee application

Assume ordinary continuous marginal behavior for both coordinates (constant
product reserve ratio, conventional concentrated-liquidity sqrt coordinate),
and proportional loss factors multiplicative on input, without fee rounding,
finite-size price impact, hooks, discounts, token or execution effects. In this
explicit hypothetical, the most favorable coordinate product before friction
is N/D, and the break-even total *proportional loss* in bps is
`10,000*(N-D)/N ≈ 30.186412`. This is different from the raw relative gap
because it is measured against the larger coordinate product.

The Basic archive contains four finite read-only view parity contexts at
31 bps (two inputs per direction). Their input magnitudes are:

| Direction | Two archived raw inputs | Observed total fee (bps) |
|---|---|---:|
| token1 → token0 | 10,000,000; 1,000,000,000 | 31 |
| token0 → token1 | 22,816,064,992,307,058,961; 2,276,644,199,944,686,217,458 | 31 |

**None of these contexts transfers its fee to a hypothetical marginal input,
a different caller/origin, path, or other block.** Fee arithmetic is discrete
and rounding matters. As an illustrative counterfactual only, suppose the
Basic leg has a continuous 31 bps factor, and the other hypothetical leg has
zero friction. Then the coordinate product is
`(N/D) * 9969/10000` and its difference from 1 is **−0.816051 bps**; signed
further proportional loss headroom is **−0.816118 bps**. This does not assign
a fee to CL or imply the actual pair would reject any input, nor establish an
upper bound on finite-size return. The assumption may not describe these
contracts' actual source, directional fee behavior, or token consumption.

The CL dynamicFeeConfig raw tuple `[153,50000,10800000,false,0]` and blockFee
raw marker `0` remain configuration evidence, **not actual applicable fee**
or zero effective friction. Resolved hook identity is
`0xc0ed888afe87ed1acf01d9f19bb850159e3ce434`; no dispatch, hook/discount behavior,
effective fee, full input consumption, usable depth, or current quote follows.
A finite quote or rejection still requires the separately qualified exact
source and historical context; neither is attempted here.

Reproduce with existing archived inputs and installed dependencies, offline:

```sh
node monitor/aero-smallest-bundle-coordinate-gap.mjs
node --test monitor/test/aero-smallest-bundle-coordinate-gap.test.mjs
```

The module exports exact rational comparisons and all prior qualification
limitations; no existing files or admission gates changed.

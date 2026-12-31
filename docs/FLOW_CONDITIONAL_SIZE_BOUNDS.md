# Conditional bounds on unsampled historical sizes — no new RPC

Inputs: actual sealed v3-flow-stratified-spot result gzip SHA85f6d6f1fb95a473c2a2faf58a458dc370b891afa3b09c2fa67bee03790107ba and v3-flow-direct-followup result gzip SHA550d4e140dfb58308d81b7fb3fafe4d65164e2f790ee7820d314cf3fb12b4409. Four fixed cbBTC heads, 12 $1000 and two $10 nominal direct view chains, all negative. Every route is two distinct pools; standard fixed-fee exact-input semantics, same historical state for each independent view, no token behavior/transfer changes, price movement monotone in swap direction, and nondecreasing output F(q) on each leg and thus composition are CONDITIONS, not verified deployed consumption or proven generality. Raw six-decimal native USDC units throughout.

If they hold, for 0 ≤ q ≤ Q and observed nominal chain F(Q), F(q) ≤ F(Q). The previously reviewed initial marginal ceiling B(q) also bounds under its conditions. Therefore F(q) ≤ min(B(q), F(Q)). Subtract q and any explicitly assumed nonnegative costs; this can exclude some sizes without extrapolating expected return. It cannot identify a positive size. If monotonicity is not established, abstain from F(Q) bound; retain only conditional marginal ceiling. Exact input quoter can return amount without establishing consumed input; this is a bound on nominal view function, not realizable trade P&L.

Zero-cost conditional exclusion: q≥F(Q) implies gross≤0 for q≤Q. Fee-only/hypothetical reserve exclusion: q+ceil(5q/10000)+50000≥F(Q) (5-bps historical reference, $0.05 illustrative reserve, neither confirmed execution cost). Unknown actual funding/gas/fee is not zero; use zero-cost exclusion as the conservative case only assuming costs nonnegative. Do not equate nominal amount returned with actual received.

Initial continuous marginal upper M = (sqrtP_first²/sqrtP_second²) × (1−fee_first/1e6) × (1−fee_second/1e6), because USDC is token0 in these specific cbBTC pools. Using exact rationals, actual integer frozen ceiling ≤ Mq. With illustrative costs above, q≤floor(50000/(M−1−0.0005)) excludes where denominator positive. If denominator ≤0, all q excluded under same assumptions. This continuous inequality avoids unsafe integer extrapolation; exact integer ceiling can be tighter. No source/fee extension to other pools.

| Block | Second pool | Anchor Q USDC | Low marginal exclusion through USDC (5bp+$0.05) | Monotone high exclusion from USDC (5bp+$0.05) | Zero-cost high exclusion from USDC |
|---|---|---:|---:|---:|---:|
| 77512032 | P500 | 1000 |14.524135|94.493023|94.590270|
| 77512032 | P100 | 1000 |10.383988|94.734320|94.831688|
| 77512032 | U500 | 1000 |12.201035|94.678839|94.776179|
| 77512096 | P500 | 1000 |11.643929|94.573161|94.670448|
| 77512096 | P100 | 1000 |10.720845|94.720057|94.817418|
| 77512096 | U500 | 1000 |10.853041|94.726834|94.824198|
| 77512322 | P100 | 10 |9.337990|7.600858|7.654659|
| 77512322 | P500 | 1000 |10.465303|94.618673|94.715983|
| 77512322 | P100 | 1000 |9.337990|94.785171|94.882564|
| 77512322 | U500 | 1000 |10.362901|94.747381|94.844755|
| 77512366 | P100 | 10 |9.536008|7.600012|7.653813|
| 77512366 | P500 | 1000 |10.465303|94.618673|94.715983|
| 77512366 | P100 | 1000 |9.536008|94.774688|94.872076|
| 77512366 | U500 | 1000 |10.362901|94.747381|94.844755|

Each monotone-high interval stops at its observed anchor Q, not infinity. Across all twelve $1000 lanes, common conditional exclusion [94.882564,1000] at zero cost; [94.785171,1000] with historical-reference/illustrative reserve. With same illustrative costs, low marginal interval common to all extends through 9.337990; for the two P100 $10 rows the two exclusion intervals overlap and therefore cover all positive q≤10. Zero-cost lower sizes remain unproved, and the gap above $10 up to applicable Q-derived lower boundary remains unproved (particularly unknown cost). This is not a blanket no-opportunity result.

Continuous concavity may be derivable from ideal standard V3: in each swap direction marginal output per input worsens as sqrt price moves; at a tick transition liquidity affects slope evolution, and a zero-liquidity gap moves price with no output. A nondecreasing concave composition of ideal real-valued functions with F(0)=0 would satisfy F(q)/q ≤ F(Q)/Q for q≥Q. **Do not apply that inequality to archived integer views here.** Fee/input/output step rounding can break discrete concavity and average monotonicity (floor examples: f(1)=0, f(2)=1; average rises). A rigorous post-Q bound would require independently proven mapping to ideal function with a global error envelope that accounts for all tick transitions, source/runtime semantics and integer rounding, or an exact monotone/concave bound proof for the deployed integer function. Current evidence lacks that. The archived amount-specific views also do not prove full input consumption. Abstain entirely for q>1000 and unsampled gaps. Additional price sweeps are not justified merely by this conditional math or absence of positive tested sizes. No provider, simulation, trade or order insertion.

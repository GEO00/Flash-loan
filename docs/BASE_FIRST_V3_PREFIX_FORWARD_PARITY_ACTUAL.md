# First AXIS/USDC V3 actual endpoint forward parity

The prior separately approved 19-read historical getter acquisition completed and is replayed offline against the pinned manifest, gzip/raw result and journal SHA-256 digests. Both prior receipt-root and endpoint identity studies remain prerequisites in the archive replay. No new chain reads, quotes, transactions or third-party replay occurred here.

The exact observed parent price was 21826880832565971565395 (tick −302110), active liquidity 3247963796927878. Both selected bitmap words −119 and −118 matched at parent and event block ends, and three relevant tick getters were uninitialized. The parent price is an **observed getter result**, not a choice of one of the prior inferred starting-price interval values. The sole exact V3 emitter Swap at index47/log84 in the root-verified receipt block had USDC gross input 1499117, AXIS output 19709117344370735360, final sqrtPriceX96 21863430750007020914836, tick −302076 and liquidity 3247963796927878.

The target transaction hash is `0x7e4ecb1d12a18d85e61112207e07d7a03c2ad08851ea9397180875f434c19891`; parent block 77,428,675, event block 77,428,676. The same historical AXIS/USDC pool is source-bound by previously replayed identity evidence (500 fee pips, spacing 10); no generic adapter scope is changed.

## Forward comparison using integer amounts

Using actual parent price, liquidity and signed bitmap, both hypothetical ordinary exact-input and exact-output loops return the same complete two steps. The first step searches word −119 after current tick and stops at its mandatory uninitialized maximum tick −302090. The second searches word −118 and finds initialized tick −301920 (bit16), **not reached**; no unobserved liquidityNet is needed. Any reached initialized boundary or missing word is refused.

| Step | Net USDC raw | Total fee | Gross USDC raw | AXIS raw output | End sqrtPriceX96 |
|---|---:|---:|---:|---:|---:|
| 1 | 855188 | 428 | 855616 | 11256987458951129281 | 21847741569485378063081 |
| 2 | 643179 | 322 | 643501 | 8452129885419606079 | 21863430750007020914836 |
| Total | 1498367 | 750 | 1499117 | 19709117344370735360 | 21863430750007020914836 |

Both conditional modes match gross input, output, ending price, tick and active liquidity exactly (all differences zero, no remaining specified amount, zero initialized crossings).

The observed slot0 feeProtocol byte is 68 (0x44) at both block ends. As the hypothetical direction is token1 in/token0 out, the high nibble divisor is 4. Under the reviewed ordinary V3 source arithmetic, the total step-fee is calculated with 500 pips; the protocol share is **floor(step fee / 4)**, not a second surcharge. Step shares are 107 and 80 raw USDC protocol, 321 and 242 LP respectively, totaling 187 protocol + 563 LP = 750 raw USDC. This is a **modeled fee split**, not observed actual fee payments; exact transaction-time configuration is not independently known. The ordinary source equations (SwapMath/SqrtPriceMath/TickBitmap) match the existing internal local integer math; this narrow upward partial-state observer reuses TickMath and does not loosen generic quote engine hydration or fee-tier scope requirements.

The two modes remain ambiguous even with exact endpoint corroboration. Parent/end getter data and complete emitted chronology do **not** establish intermediate storage, absence of unlogged writes, full bitmap or tick inventory, actual call mode or price limit, token state or balance/transfer behavior, permissionless settlement, operating costs, executable candidate or profit. No current trade admission or simulated settlement is inferred.

## Reproduction and failure tests

`node monitor/base-first-v3-prefix-forward-parity.mjs` replays the actual historical archive and emits the comparison; `node --test monitor/test/base-first-v3-prefix-forward-parity-actual.test.mjs` checks exact emitted parity, fees, honest flags and mutation-only failures. Mutants include wrong terminal/amount and anchor, initialized boundary, contradictory/absent bitmap data, unexpected later boundary, and incorrect fee nibbles. Synthetic fixtures never receive actual archive provenance. This is partial arithmetic corroboration, not a new quote.

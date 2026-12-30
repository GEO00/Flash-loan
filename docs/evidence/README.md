# Public Base observations (not live trades)

These immutable small JSON examples are actual public, read-only protocol
observations captured on December 30, 2026. They are included to make this
research checkpoint inspectable; nothing here is a wallet, live signal,
performance history, or recommendation. Private credentials, local database
and watcher history are excluded. Re-reading these blocks requires a provider
that still retains archival state.

- base-2026-12-30-historical-replay.json: three preselected blocks, two
  direction quotes per block, 1,000 USDC input. No candidate gas was measured.
- base-2026-12-30-route-exploration.json: one current-block snapshot, all four
  Uniswap fee tiers registered, eight independent cross-venue quotes. All gross
  spreads were negative. No atomic execution occurred.
- base-2026-12-30-cost-scenario.json: pinned historical Base fee and Aave oracle
  observations with explicitly assumed 350,000 gas, 1,000,000 wei/gas priority
  and 512 unsigned bytes. This is not the measured cost of any candidate.
- base-2026-12-30-live-quote.json: ordinary scanner success after hardening;
  this file is historical evidence now. The actual displayed gross losses
  are not live prices.

## Expanded fixed-block campaign

The declared four pair states and two amounts per pair were frozen before
RPC calls. Native USDC principal only; gas reserve 0.05 USDC explicitly
assumed for each row. The declaration canonical ordered SHA-256 is
2cab567eea70754e465fb2dd147c762e800a51c3bbaf34d7d6754d974eda14cc.
Result file base-2026-12-30-matrix-result.json is a compact JSON serialization
of the actual report (identical parsed data). Raw output SHA-256
a816396375011a6a49e0ffe694e9de9dc5b5e542e05a48015a9cfa2174d660a7;
compact file SHA-256 41cbc57505310dbbf6a4d1ff5d11529d1c2fc7ac9251acf0d1039e1f8d577042.
It includes all unavailable rows, estimated losses, lender observations
and predeclared sample metadata. Offline validation verified identical
coverage; it is historical, not fresh market evidence. No positive
estimate or public trade is reported. This sample is deliberately bounded,
not representative of every time, size, pool, or venue.

## Founder-requested dynamic triangular research

The predeclared three samples in base-2026-12-30-triangle-declaration.json
used the same block and fixed 0.05 USDC assumed gas budget. The declaration
file SHA-256 is b3efa7f35b7812cbd3eb268008af2dd33bd218354b6e924c89ddca0dfd992683.
The compact combined base-2026-12-30-triangle-result.json contains the full
two completed actual reports, original raw-output SHA-256 values and the
third explicit public RPC timeout. Compact SHA-256
9964e04c61553901fbcd8feb7244209d9a4690d4f3c1a6a606b3577c7cba7e46.
Both completed graphs searched with width 1; 59 measured return routes,
zero positive gross spreads. Unsearched combinations are explicitly
counted, not assumed unprofitable; a timeout is missing evidence, not a
zero quote. Independent offline reclassification checked every completed
actual row. No public trade was requested or sent.

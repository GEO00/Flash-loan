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

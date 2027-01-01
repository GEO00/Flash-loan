# Parent-only header startup source audit (offline)

This is a dependency audit, not execution or local-node verification. The retained Foundry v1.11.0 source commit is `a85487150c92bfc121bd8e574288c60373253c0c`. Source file bytes were independently hashed against the previous public-source pins:

| Upstream file | SHA-256 |
|---|---|
| crates/anvil/src/config.rs | d4fa7d9df142f789b23cf700d15ef0b66ebdf2248ea795af3e625e30591bb6d2 |
| crates/anvil/src/eth/backend/mem/mod.rs | 8b92a6bedfd5f5471ef01a35f617cdbb671c858fe18f6ac0c62b202faac279ee |
| crates/anvil/src/eth/backend/mem/base.rs | c8aef3084da821f8f730089609e1e2d790a5b3913dd04d620a6dd58bee472103 |

## Explicit positive-number startup and mining path

- `config.rs` 2110–2150 constructs a stable fork snapshot. Exact nonnegative `ForkChoice::Block` (2735–2743) returns 77,428,675 directly, no latest/head search or transaction replay. It fetches the one block with `get_block(BlockId::number(block_number))`, without a full-body selection. The source endpoint chain ID is observed before and after (2000–2015); `--no-fork-node-info` skips both optional Anvil node-info and metadata probes (158–166, 1908–1930). An explicit gas price avoids upstream gas-price acquisition (2128–2138); one endpoint/no authoritative node metadata avoids the separate fallback revalidation branch (2226–2232). `--no-bal` and no node info skip prefilling (1832, 2247).
- The exact source parent header is used for gas/env/base-fee/blob fields (2395–2518). Local explicit chain ID 31337 changes execution environment chain ID, while source identity remains 8453. The parent hash is explicitly inserted into ForkedDatabase (2658); absence or identity mismatch must stop. A null/missing block can attempt diagnostic `get_block_number` (2339), not a successful startup prerequisite. Do not authorize latest/head discovery to make that failure proceed; proxy local metadata responses remain bounded and separately labeled.
- `mem/mod.rs` 1562–1571 uses the locally stored best number/hash for next block identity; 7114–7144 constructs local next block and derives prevrandao from the parent hash and block number. Beacon override defaults zero for local mining. Each local block hash is inserted after commit (7347). The local `eth_getBlockByNumber("latest",false)` lookup may not find a locally stored full parent block; 2992–3007 converts tags to numeric (2622–2638) before fork fallback, so the exact parent number-only header remains the permitted source. Parent predecessor or body access is not explicit on this path.
- Parent `BLOCKHASH` is expected from the seeded parent hash; child hashes are inserted on local commit. This is not proof that every lower-layer cache miss or nested contract avoids an older-number opcode. Exact lower-layer `ForkedDatabase`/SharedBackend block-hash cache miss implementation and network-specific executor transition files have not been independently source-audited here. No additional unknown requests may be allowed.

## Startup does execute system transactions conditionally

`mem/mod.rs` 5358–5438 reads/funds the bound disposable account in a local overlay and calls `ensure_base_time_predeploy` plus `ensure_fork_accepts_system_transactions`. `mem/base.rs` 78–111 then executes the two generated Denim deposits against a disposable block executor to validate startup; it is not an inert probe. Do not launch startup merely to inspect headers until the full finite system-state gate is independently approved. No transaction broadcast is requested or authorized.

Denim time is obtained from the persisted BaseTime slot (115–138), not guessed from header block number or optional external timestamp formatting. Parent archive has `timestampMs`, not `timestampMillisPart`; the local Base-specific slot path is the authoritative phase calculation for the proposed read-only-controlled experiment. The source parent header's miner, timestamp and beacon root differ from local proposed environment semantics and must not be silently equated.

The pinned parent archive identifies 77,428,675 hash `0x35b7981f2252d859831bcd44b0f58a16e8720250467d1b1d4a280bd7df93e980`, state root `0x4196fea29ff05244c6cd198f626b0bf58c2876dd82256072133cc7e40184750b`, predecessor hash `0xd91db0d3be8b5175eab36c2e55d821972bbd1f1e6605d3b95cc19232baa1e529`. The predecessor hash is committed by the parent header; predecessor header/state is not thereby observed. Existing parent-only source header and system-state archives remain distinct from full-state proof.

## Decision

The **explicit successful header path** only needs the exact canonical parent header (number/hash, non-full) and source chain identity, with local fee/metadata controls. No concrete source-mandated predecessor lookup was found on this path. Preserve a fail-closed conditional scope: require exact parent header reconstruction, exact source/chain/local semantics, bound parent hash cache expectation and a verified closed proxy. If any predecessor, unpinned block, full body, unknown state or arbitrary method is requested, terminate/withhold without widening. A later separately reviewed lower-layer source or an actual local startup attempt under the full approved prerequisite could resolve remaining uncertainty; this audit supplies neither authority nor a full execution-admission claim.

No RPC, provider, source deployment, node launch, signing or trade was performed.

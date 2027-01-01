# First candidate: disabled local-only supervisor and dev-account bootstrap

This is a new offline preflight design, not an executed fork or local settlement. Both `SUPERVISOR_ENABLED` and `OFFLINE_BOOTSTRAP_ENABLED` are false. No process launch, account creation, signing, RPC, test funding, transaction, credential access or permanent test marker occurred preparing it. The two source files and their fixture tests are independent of the existing settlement runner and proxy.

## Exact pinned toolchain and seed semantics

The previously authenticated official Anvil v1.11.0 executable is 53,110,272 bytes SHA256 `5740ddc7d7c1399926b0d6ef0622eb9aa27cc2091164f879cce521a27a333f2d`. Verify the exact bytes and process inode/UID before any admitted local launch.

Public primary source at Foundry commit `a85487150c92bfc121bd8e574288c60373253c0c`:

| File | SHA256 |
|---|---|
| [crates/anvil/src/cmd.rs](https://github.com/foundry-rs/foundry/blob/a85487150c92bfc121bd8e574288c60373253c0c/crates/anvil/src/cmd.rs) | cb291933a8b30fb262ee0dac75b05c119f4dc99e670d1f07364d831e634becc6 |
| [crates/anvil/src/config.rs](https://github.com/foundry-rs/foundry/blob/a85487150c92bfc121bd8e574288c60373253c0c/crates/anvil/src/config.rs) | d4fa7d9df142f789b23cf700d15ef0b66ebdf2248ea795af3e625e30591bb6d2 |
| [Cargo.lock](https://github.com/foundry-rs/foundry/blob/a85487150c92bfc121bd8e574288c60373253c0c/Cargo.lock) | 036761e21df0ec3da47e78aeb926d93e094707f83eb7d867eb589d2f72612216 |

The explicit mnemonic option has no environment binding in the exact Clap declaration. Random mnemonic generation creates an unknown address when Anvil starts; it cannot support the existing proxy manifest that must bind sender and nonce-zero CREATE address *before* fork startup. Do not put a mnemonic or private key in argv. The separately reviewed unsafe numeric test-seed option instead generates deterministic 128-bit entropy using StdRng seeded with a u64. The lock pins rand 0.8.8, rand_chacha 0.3.1 and rand_core 0.6.4. The implementation creates an English BIP39 mnemonic from that entropy and derives index 0 using the default path. Chain ID is attached to the built signer afterward; no alternate derivation path is selected. Thus same binary/seed/count/path is a source-level deterministic address condition, not measured repeat-start behavior.

The numeric seed is intentionally nonsecret and must never be used outside this disposable test. Its derivation is not cryptographically safe for real funds. Do not use a wallet or user-owned address. Do not print the seed, mnemonic, key or process logs. Quiet mode explicitly suppresses startup information; the source can nevertheless write private material with the configuration-output option, so that option is forbidden and both streams go to discard rather than evidence.

## Bootstrap candidate (disabled)

The single candidate non-fork invocation has exact flags: chain 31337, IPv4 loopback only on port 38553, one dev account, balance zero, no automated mining, no default CREATE2 deployer, quiet, and one freshly sampled nonsecret u64 test seed. No fork URL, external environment, state import/export, IPC, trace/debug or upstream access. The command is not emitted in logs. Source gate checks before generating any seed, creating marker, or starting child. Verify binary bytes, same UID, process start identity, inode and listener ownership; require vacant ports 38551/38552/38553, no static process overlap. Dedicated private mode0700 temporary workspace, mode0600 exclusive/fsynced seed and permanent bootstrap marker. The temporary directory and seed are never committed, uploaded or printed. The known private location under OS tmp is `first-candidate-offline-dev-bootstrap-20270101/one-nonsecret-dev-only-seed.txt`; the next independently authorized supervisor can use it as a local file, not a chat attachment or evidence record.

Read only the seven exact local JSON-RPC methods: chain ID, accounts, nonce, native balance, code, txpool content, automine. Require chain31337, exactly one public address, nonce/balance zero, empty code and pool, automine false. Port and process identity are rechecked before and after every local RPC; no upstream credentials are ever available to the child. The reviewed parent transport uses direct node:http with numeric IPv4 host 127.0.0.1, port 38553, agent:false, POST path /, no redirect following or global fetch, a strict status-200 result, at most 64 KiB and a single two-second total deadline. Parent process launch also requires a separately reviewed clean environment. Terminate verified process and recheck vacant ports before retaining output. Only public owner, nonce0 derived probe, seed digest and non-execution metadata are retained. Actual startup and repeat-address validation are **unverified** today.

## Proposed settlement supervisor

The original settlement runner and finite parent proxy remain independently gated. A new seed-specific fork flag revision must be independently accepted by both; it replaces the random mnemonic flag with the exact same numeric seed, quiet mode, and only one local gas-funded dev account (proposed 1 local ETH). The gate is the sole fork URL. No direct Base RPC URL or credentials enter Anvil or the local runner's environment. At actual fork startup, independently confirm exactly the same single public actor obtained in the non-fork bootstrap, parent source chain 8453 and execution chain31337, local nonce zero, no unexpected prior code/state, empty pool, automine disabled, and reviewed archival contract/header parity. If the seeded actor is an existing historical funded/nonempty account, or aliases a protocol/admin/system/original actor, fail without cycling seeds. The miner is a distinct reviewed actor.

The fixture supervisor encodes the proposed order:
1. Vacant ports; exclusive fsynced permanent attempt reservation.
2. Start/verify private proxy, independent source chain/header preflight and exact approved manifest readiness.
3. Launch verified Anvil with private loopback source gate, exact binary/flags and independent process handle. Verify process identities at each boundary, no external endpoint or arbitrary fork options.
4. Run the independently admitted existing settlement runner once. Before each allowed local action it validates local chain ID, pool and exact envelope; no retries or substitute route/account.
5. Terminate and verify Anvil listener gone before proxy postflight. Gracefully request proxy final exact canonical historical parent header within reserved origin budget. A failed/unknown result is retained, not retried or promoted.
6. Terminate proxy only after postflight and release shared lock by owner. Keep permanent attempt marker, raw sanitized evidence/digests and any failure phase. No mnemonic, private key, seed or credentials in project artifacts.

The pure validator accepts only fixture-tagged phase records. It cannot spawn, open a socket, mutate storage, certify readiness or prove termination. The disabled bootstrap candidate has no fork-start functionality and its seven read-only fixture result checks cannot send transactions or arbitrary reads. Integration of the actual settlement supervisor is pending a separate approved process-control revision, independent review and live local preflight evidence.

## Verification

```sh
node --test monitor/test/first-candidate-local-supervisor-preflight.test.mjs monitor/test/first-candidate-offline-dev-bootstrap.test.mjs
node monitor/first-candidate-offline-dev-bootstrap.mjs --plan
```

Eleven fixture-only tests passed: exact binary/flags rejection, secret-free env key allowlist, nonce-zero derivation using public fixtures, UID/start/inode/listener guards, phase order and timeout, seed bounds, strict seven-method scope, strict local result shape, direct one-use loopback transport without redirect following, and oversized or malformed UTF-8 response rejection. No actual seed, wallet, process, local RPC, fork or settlement was exercised. No historical transaction prestate, protocol compatibility, actual settlement, all-in profit or execution permission is established.

Independent review cleared the exact corrected offline bootstrap source and test (11/11 pure checks), including direct numeric loopback HTTP and the exact verified Anvil binary. Only a separately pinned one-time revision toggling OFFLINE_BOOTSTRAP_ENABLED may be invoked after the full historical state prereqs, with sanitized parent env and no upstream; keep SUPERVISOR_ENABLED and all settlement admission false. The seed is disposable dev-only, never a real wallet, and must remain in its private local file; if the file is lost, do not reconstruct or leak it from external information. No bootstrap has been executed in this checkpoint.

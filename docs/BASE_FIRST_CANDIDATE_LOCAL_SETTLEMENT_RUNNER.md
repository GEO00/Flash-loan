# One fixed first-candidate local settlement runner — blocked review revision

**Prepared, not executed.** The runner replays existing actual evidence offline and tests accounting/isolation logic using clearly labeled synthetic fixtures. It does not create new on-chain or local-EVM observations. It is separate from the live monitor and cannot admit any trading candidate. No provider access, key access, funding, signing, deployment, actual local fork, or raw transaction occurred in preparation.

## Reproduction

```sh
node monitor/first-candidate-local-settlement-runner.mjs --plan
node --test monitor/test/first-candidate-local-settlement-runner.test.mjs
```

The offline plan independently replays the pinned identity (25), nominal quote (40), V3 prefix (19), and historical fee reference (9) origin archives; no new origin reads. It reconstructs block 77428675 and compares all archived header transaction hashes, identifies seven runtime checks, fifteen identity/getter checks, seven V3 historical-state checks. The held parent nominal path is 1,499,117 raw USDC → 19,709,117,344,370,735,360 raw AXIS → 1,502,519 raw USDC, a nominal +3,402 raw USDC before any fees; not settlement. Original event residual 2,529 is separate and the existing fees reference is event-end only.

## Frozen integration and blocking evidence

The proposed local runner requires exact Base 8453 parent hash/state-root/timestamp and fresh loopback Anvil 31337, reviewed exact probe source and bytecode plus sole owner immutable offsets, official pinned Anvil binary and source semantics, separately reviewed finite upstream read gate, scoped fresh generated node actor, and exact USDC implementation slot/address/runtime source binding. No automatic widening, retry, provider credential, signing, external wallet, token prefunding, raw replay or arbitrary target is supported.

The original reviewed proxy revision explicitly refuses production readiness while storage/USDC dependencies remain unbound. The independent executable admission branch must remain disabled. `--run` refuses immediately before reading a manifest, process, or socket. A future independently reviewed revision would require a new exact manifest with the externally supplied SHA and all prerequisites genuinely resolved; its manifest fields and actual proxy startup proof must be reviewed together. Merely setting booleans or possessing a binary is not proof. This revision does not provide an actual launch command, authorize local process start, or acquire any new data. The user’s bounded approval is not a waiver of these prerequisites.

## Pending-run orchestration and accounting boundaries

The isolated orchestration verifies archived parent code, slots/getters, AXIS and separately bound USDC implementation; raw V4 slot/liquidity are read as actual local-parent observations if eventually admitted. It checks fresh actor/probe native and both token balances, nonce, code, allowances, local mining state; fixes one deployment and one call, timestamps parent+1/+2, exact pending transaction and parent-linked mined membership before any receipt lookup. Exact block hash/time, chain ID, target, input, gas, transaction/receipt and log identities must match. Deploy state and pool state must remain unchanged except actor gas/nonce. External durable attempt marker must precede any send. No retry after uncertainty.

Receipt accounting checks exact signed V3 and V4 swap amounts, nonzero-hook pool ID, fixed fee event, four scoped ERC20 transfers in order, zero extra transfers/approvals, balances across owner/probe/V3/Manager/hook, and probe nonce. Local revert retains only verified revert/cost and unchanged token state. Both deployment and attempt gas × effective price and sender native debit are retained separately, leaving any unallocated debit unattributed. Local native debit is not historical all-in Base cost, and a raw USDC residual is not profit. A snapshot after verified deployment is reverted and verified before result acceptance. Root process supervisor must terminate both exact disposable processes and record final upstream parent recheck; those actual actions remain blocked, not claimed.

Synthetic checks exercise exact state/event arithmetic, wrong balances, extra movement, wrong target/amount/sign/pool/time/chain, malformed chronology, unresolved admission, owner-runtime materialization, loopback listener ownership and refusal before writes on wrong chain. They do not prove actual OP fork behavior, complete storage coverage, hook performance, profitability or historical invocation.

Independent source review of the disabled revision found no release admission, and identified necessary before-enable corrections: exact Denim mandatory locally generated deposit transactions (two system deposits at indices 0 and 1 per local mined block, sole approved user operation at index 2), actual parent V4 archive-bound state/bitmap, fixed permanent parent-study marker rather than arbitrary caller path, strict actual proxy manifest/source and process startup identity binding, generated owner original actor exclusion, exact finite allowance keys, canonical event ABI and unexpected log checks, and transport post-response bounds. The current revision deliberately refuses invocation. The next revision must implement and independently verify these gates; no local fork or live execution is established here.

## Denim-aware revision (prepared, disabled)

The earlier revision remains recoverable in commit 13e040226dc9943e562af7164276b27d0b5aac1b.

# First-candidate Denim settlement runner V2 — source-qualified, disabled

**No actual fork run, remote acquisition, signing, transaction, token funding, or wallet use.** This revision supersedes V1's incorrect single-transaction mined-block and one-second-mining assumptions. It does not qualify the original two-pool route or prove profitability. Root retains the original checkpoint and will integrate this as a revision, not a second permanent implementation.

## Source-qualified correction

Pinned Foundry v1.11.0 commit `a85487150c92bfc121bd8e574288c60373253c0c`, Anvil binary SHA256 `5740ddc7d7c1399926b0d6ef0622eb9aa27cc2091164f879cce521a27a333f2d`; pinned Base dependency `8d20ec38f386e91a56a13ff21020c6b61c3f8823`. Reviewed source references: Foundry Anvil `mem/base.rs`, `mem/mod.rs`, `config.rs`, and Base consensus `source.rs`, `base_time.rs`, `info/jovian.rs`, `info/variant.rs`, `info/ecotone_base.rs`. Actual historical deposit receipts establish RPC deposit receipt field names `depositNonce` / `depositReceiptVersion` (1). Local transaction serialization is not yet observed.

Denim 200 ms behavior requires two locally generated mandatory protocol deposits before the approved sender's transaction. The exact known sender is `0xdeaddeaddeaddeaddeaddeaddeaddeaddead0001` (20 bytes), destinations L1Block `0x4200000000000000000000000000000000000015` then BaseTime `0x4200000000000000000000000000000000000030`, type 0x7e, no signed envelope, zero mint/value/fee, gas limit 1M each. The runner derives exact source hashes from L1 origin hash and sequence and BaseTime block-number domains; checks Jovian packed 178-byte input and BaseTime 36-byte input; derives deposit hashes from typed unsigned RLP. Only one pending approved sender transaction is permitted; mined membership must be exactly deposit 0, deposit 1, approved user index 2. Both deposits must be successful, have correct source/target/nonce/receipt version, no unexpected logs, separate cumulative gas; user receipt must follow the two deposit gas totals and match full block gas. No system gas is attributed to owner.

Prior header metadata implies parent phase600 ms but this is not state-root proof. Require actual BaseTime slot0 low16=600 and independently pinned actual L1Block slots 0,1,2,3,4,7,8; reject unsupported legacy/default/saturation cases rather than inventing a source witness. Child1 phase800 at whole timestamp1798676110, child2 phase0 at 1798676111 are source-derived expected, not an actual local result. Pre/post system nonce advances +2/+4, system native balance unchanged, sequence low64 increments, other retained values unchanged, BaseTime phase changes, exact historical predeploy code and implementation bindings retained. State after restored snapshot must equal child1. Old single-tx/whole-second V1 fixture is intentionally not accepted as Denim.

Proposed pinned startup flags include `--network base --hardfork base:denim --chain-id 31337 --fork-block-number 77428675 --fork-url http://127.0.0.1:38551 --no-fork-node-info --no-bal --no-create2 --no-storage-caching --no-mining --retries 0 --gas-price 5000000 --allow-equal-timestamps --host 127.0.0.1 --port 38552 --accounts 1 --mnemonic-random`. Fixed gas price is local policy, not current/historical market fee. These flags were checked against pinned help/source; actual equal-timestamp behavior and process startup covenant remain unverified. No binary was launched by this lane.

## Additional fail-closed requirements

Actual independent parent V4 slot0/liquidity plus exact pool-derived bitmap/tick witness and bounded traversal coverage are required; previously nonzero values were insufficient. Storage keys for signed bitmap positions and ticks use fixed pool ID and source layout offsets. No new keys or source permissions are inferred from fixtures. Probe only allowance keys now align with the actual reviewed contract; owner token starting balances and no owner token movement remain checked. Both original actor addresses and all protocol identities excluded from fresh owner/probe. Permanent parent-study marker cannot be bypassed by choosing another result prefix. Local process executable pin/listener/start identity and fixed proxy script hash, separately pinned review artifact paths/content and proxy-ready proof, deadline checks after bounded response, exact canonical ABI event encoding and no unreviewed events. Root supervisor still owns exact process launch and termination and final anchored proxy check. No launch/settlement option is enabled by passing a self-supplied SHA or changing metadata.

The exact historical USDC runtime+implementation, BaseTime/L1Block parent witnesses, finite source-derived state allowlist, actual V4 state/coverage, and proof of disabled proxy becoming independently ready remain missing. `--run` refuses before reading manifest or opening a socket. An actual locally observed deposit RPC shape and timestamp behavior may require a further source-reviewed adaptation, not silent fallback.

## Checks

```sh
node monitor/first-candidate-local-settlement-runner.mjs --plan
node --test monitor/test/first-candidate-local-settlement-runner.test.mjs
```

Actual offline replay of 93 existing origins is unchanged (7 runtime/15 getter/7 prefix role projections). Other checks are synthetic fixtures or source-derived synthetic envelopes, not actual execution. Fixture coverage includes missing/extra/reordered/reverted deposits, wrong source hash/recipient, missing nonce version, nonzero mint/fee, invalid gas, unknown logs, wrong chain, incorrect state phase/default/saturation and V4 key bounds. The exact typed deposit hash derivation reproduced the two pinned BaseTime source hashes; no claim about actual local generated transaction hashes is made. All-in historical cost and net return remain unknown.

Independent review of the Denim-aware revision and integrated test run cleared the **disabled preparatory scope** only. The actual runner admission must parse and cross-check the archived USDC, system and V4 witness values against their supplied decoded fields and exact frozen word scope, not rely on a digest string, readiness boolean, or arbitrary extra bitmap/tick inputs. Independently establish real proxy startup/process identity and actual local generated deposit RPC envelope shape, including parent-specific phase/timestamps and child-header verification where supported; verify the user receipt's type and effective base-fee/priority policy. Bind reviewed local miner/coinbase and any system startup account reads. Failure is a withheld result, never a fallback. No actual local execution was permitted by this revision.

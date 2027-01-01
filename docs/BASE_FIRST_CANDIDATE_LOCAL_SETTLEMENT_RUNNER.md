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

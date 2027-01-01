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

## Actual archive binding revision (disabled)

The previous Denim-aware revision remains recoverable in commit 96a1da29b644ea1f43c881b636c232552324061b.

# First-candidate settlement — actual archive binding revision (disabled)

V3 replaces caller-provided identity and state descriptions with exact independently replayed historical archive projections. It does not make the local attempt eligible. No new origin requests, provider calls, fork, deployment, transaction, signing, or live access occurred in this implementation lane.

## Actual evidence consumed

The previously observed six-origin USDC identity archive is complete and replayed through its source-specific `readVerifiedEvidence` implementation. Fixed archive manifest SHA256 `565976253df77ab87da71a75b87532fc341db5f221cde2723179af9c10380076`; raw result `ee4ff1faea152c789383c3af0ca0f0352d0d138921b954fa8a807d1ea45d734a`; gzip result `bf8946a9c49d4bcdca9e7049cd012aea789a04df8acd294dc7c6c630724d3f41`; raw journal `67ae7c875b7fa09deaccd55dedd61ad5131d03ebe4a906032afc5919919e7af3`; gzip journal `6adea17b1af5235087455dd9c5713f200358236a5b9661c1574b8305a83eff51`.

Derived actual parent identity: USDC 0x833589fcd6edb6e08f4c7c32d4f71b54bda02913; implementation 0x2ce6311ddae708829bc0784c967b7d77d19fd779 at legacy slot 0x7050c9e0f4ca769c69bd3a8ef740bc37934f8e2c036e5a723fd8ee048ed3f8c3; admin 0x4fc7850364958d97b4d3f5a08f79db2493f8ca44 at legacy slot 0x10d6a54a4754c8869d6886b5f5d7fbfa5b4522237ea5c60d11bc4e7a1ff9390b. Implementation 23,464 bytes, exact SHA256 dcb3b7ca28662970d0a7cdad420e529fb837d7bf8a246b1a680c20e153db79e8, Keccak 0x11b75a237997ab8328f65b2d5a55c10f0346d0a175741ed42ddf4f2c66b9e873. Prior proxy runtime 1,852 bytes SHA256 98d785fcb1bf847f287adc2310759fd94cc13e754b974bc72131382e8266f607, Keccak 0xa6705a10bb756b5dea144591118be77d7af0c3eee3bf2dfe2583dcb0364fefab. Full actual source-specific replay checks the previous exact parent and event archive, proxy runtime witness and independently pinned source metadata. This provides identity, not transfer behavior or storage-proof verification.

The runner derives these fields itself from fixed filenames, pinned digests and typed projection. At any future qualified local parent/pre/post stage it compares both exact legacy slots and both runtime code byte lengths, SHA256 and Keccak. Admin and implementation cannot be the generated owner/probe.

## Pending actual evidence readers

- V4 fixed 8-origin manifest SHA256 f323612db0d552a56cab9ea7783b13dfca3a4b7562ad995adb96410a579f7bbb. Only fixed archive prefix `base-2027-01-01-first-v4-parent-state` accepted; explicitly frozen approval must provide its four distinct gzip/raw result/journal digests. Source-specific canonical replay rejects fixtures, mismatched actual archive, wrong scope or absent observations. Typed projection requires actual state, complete canonical recheck, exact slot0/liquidity, bitmap positions -1180/-1181 only, strict one-word no initialized/word-boundary crossing and nominal match, hook start identity. No actual tick reads are admitted and no dynamic key widening is permitted.
- Denim fixed 23-origin manifest SHA256 08908af86e61e113e038159c3c9d88aaf3d38d5d7ebbfcd0727e023bcd1cb660. Only fixed prefix `base-2027-01-01-parent-denim-system-identity`, independently frozen gzip/raw result/journal digests; source-specific replay rejects fixture, missing and mismatched data. Typed projection derives actual L1 slots including legacy overhead slot5, BaseTime phase, system sender nonce/balance/code, predeploy admin/implementation and exact runtime identities; independent source-derived conditional child transaction descriptions are compared to runner's own derived deposit envelope hashes, nonces, data and phase/sequence. No actual local deposit is implied.
- At this revision both actual V4/Denim archives were absent. No placeholder digest, synthetic archive, or free caller coverage flag can substitute. The runner compares any admission-supplied typed bindings to the independently computed bindings; its executable admission remains false even if later archives exist.

## Local semantics still blocked

The reviewed exact startup flags retain fixed local gas-price 5,000,000 wei and one newly generated actor. Miner/coinbase identity and any associated bounded account read are unqualified; the future independently reviewed proxy manifest must bind the same exact miner and actual startup artifact. No broad account allowlist is proposed. Local child header reconstruction uses the exact pinned header layout and exact reviewed miner. If Anvil omits a required property or hashes a different supported layout, withhold rather than silently fallback. User type-2 receipt at index2 must satisfy zero-priority effective gas price equal to child base fee; mandatory system receipts remain separate and never count as user gas. Actual local Anvil deposit serialization, timestamp behavior, miner behavior, fee accounting and complete source state remain unverified.

## Reproduction

```sh
node monitor/first-candidate-local-settlement-runner.mjs --plan
node --test monitor/test/first-candidate-local-settlement-runner.test.mjs
```

Offline actual archived replay totals 99 retained origins (93 original plus 6 USDC), no new origin traffic. Synthetic fixtures verify only code boundaries and exact source-derived math; no claim of real settlement, execution, market opportunity, current price or net profit. `--run` remains closed before reading manifests or touching a socket.

Independent review: exact archive-binding disabled revision 19/19 offline tests passed. Actual USDC result parsed and typed values bound; future V4 and Denim source-specific readers require the known manifest and four approved raw/gzip digests, canonical paths, complete actual scope and strict typed field agreement. Child header/miner and type2 receipt fee checks are added. Before enabling, tighten mixed-case generated-account/miner exclusions, disallow the actual system implementations/admin/predeploy/depositor addresses for all generated actors, and verify empty system sender code on each local state check. Runtime and actual witness gates remain closed.

The three follow-up actor exclusions and empty system-sender runtime checks were implemented and independently verified (21/21 offline checks). All owner, probe and miner identities are normalized/distinct and exclude fixed or actual historical system/token/proxy/admin/original actor addresses. Each system-state read checks empty depositor code first. Runtime remains disabled until exact historical V4/system/fee-account witnesses, finite source scope and local miner semantics are qualified.

## Actual V4 and amended fee-account binding (disabled)

The prior canonical revision is recoverable in commit 328453e3ee6a3ebd3b4e890c6a0c00b9ab25326a.

# First-candidate settlement — actual V4 parent binding and source-qualified fee accounting

**Disabled preparatory revision.** No provider requests, signing, fork, local send, deployment, or transaction in this implementation lane. The user-approved single local test still cannot start until independent system/proxy/local semantics gates genuinely clear. No trading candidate is admitted.

## Actual newly retained archive

The fixed 8-origin V4 parent state observation is now complete and independently replayed using the original source-specific reader. Exact digests:

| Artifact | SHA256 |
|---|---|
| Manifest | f323612db0d552a56cab9ea7783b13dfca3a4b7562ad995adb96410a579f7bbb |
| Result gzip | 0e8a620f6042056698edf531943a2e6bc074d24cb1e5c475f81b3d3255d94a2a |
| Result raw | be910f2eab1bfb75adf7ca42337ed9f5fa647d6d41a5ea77be09abe0c2bb0a82 |
| Journal gzip | 2d11624d73d6d3afc25cf382c2b8ec0a3382b5f6f15e688cafce19c6870847f6 |
| Journal raw | a21c97381754821ec804754d392ed70b1e0fc993f1144e2a04e7d7af7f7e462c |

The fixed actual parent slot0 is `0x000000000064000000fb64100000000000000000000004a1ef73b74f1b58c077`, liquidity `0x000000000000000000000000000000000000000000000000057a9a3f6a08b1fd`. Bitmap -1180 at slot `0x86ab2846120d635d8ea948b9efd3140b04f43eca7f3d402e90c17bad30249742` equals `0x0000000000001000000000000000000000000000000000000000000000000000`; -1181 at `0x2e0ea85783aa43336416a3ea46227d161948b9779b94a20985e5c214124a9c49` equals zero. Strict conditional one-word no initialized/word-boundary crossing, prior nominal output 1,502,519 raw USDC matches, not settlement. No inferred tick reads. Root's finite proxy separately admits active input-side feeGrowth storage only when actually reviewed; no other-side fee growth or protocol-fee-key widening.

V4 now has an immutable actual archive pin, not free caller digests. Admission must still match those exact approved digests. Combined existing actual archive replays total 107 retained origins (93 initial + 6 USDC + 8 V4), no new origin traffic here.

## Fee and beneficiary source qualification

Pinned Anvil/OP source sets local block beneficiary zero by default; source historical miner is not automatically the local beneficiary. The local miner scope is exact zero address and native/code/nonce witness only, no broad account list. Future actual local `eth_coinbase` and reconstructed child header miner must both match zero before/after mining and at restoration. Fixed local `--gas-price 5000000` policy and zero priority remain independent of historical costs.

The independently frozen 35-origin system manifest supersedes the earlier 23-origin manifest. Exact manifest SHA256 9482a009e5c4aef149207289b49ec9962eed6f2cac48adcad9f6457a8737a528; source af63cbeca757b467721ae399e66664fbc36f04f8cc8639652870e52dac98d284; runner b8593d7566b990996c2a700878854a9332408c64f09ffb825f5d1e028470f8aa; public source pins edf86ea076cd3f5c5cb38a7efd2ccd5ade75c84593aba26b2d5c0e0aa8aba638. No actual result/journal yet. Both old manifests 08908af8… (23 scope) and 6040d9d2… (superseded 35 amendment, never run) are prohibited. Required source-qualified account roles are base fee vault 0x4200000000000000000000000000000000000019, L1 fee vault 0x420000000000000000000000000000000000001a, operator fee vault 0x420000000000000000000000000000000000001b, zero address local beneficiary. The exact official Base genesis proxy runtime is 2,055 bytes (not the unrelated 2,059-byte proxy), SHA256 5dcd6f463e4a502836560cbd1e7e4dd3eb37d3282b1c14f70bb31ff8c35ca112 and Keccak 0x1f958654ab06a152993e7a0ae7b6dbb0d4b19265cc9337b8789fe1353bd9dc35; actual parent witness must verify all three, exact zero beneficiary empty code, and actual account nonces and balances. Fresh generated owner/probe cannot alias these addresses.

The future local reader takes exact scoped account snapshots before deployment, after deployment, after attempt and after snapshot restoration. Require code identity and nonce unchanged; nonnegative credits. Base-vault delta equals user gasUsed × local base fee; zero beneficiary delta equals user gasUsed × (effective gas price − base fee), zero under fixed priority policy; actual owner native debit must equal user gas×effective price plus L1 and operator vault balance credits. Mandatory deposit gas stays separate. Any observed receipt fee fields must agree with credits; absent L1/operator receipt fields remain null. Reconciliation names local account deltas only, not historical fee components or inferred real-market all-in cost. Unallocated debit must be zero, otherwise withhold. These checks are source-qualified logic, not actual local accounting.

## Reproduction and pending evidence

```sh
node monitor/first-candidate-local-settlement-runner.mjs --plan
node --test monitor/test/first-candidate-local-settlement-runner.test.mjs
```

Prior actual USDC and V4 archives are replayed offline. All remaining fee/system cases are synthetic boundary fixtures or source-derived conditional logic until the independently reviewed 35-origin actual source archive exists. Old 23-origin system manifest cannot authorize a run. The runner remains hard disabled even after compatible archives; no actual local startup, deposit RPC shape, header behavior, fee accounting, full state fidelity, profitability or execution eligibility established.

The final actual V4/archive/fee-account runner revision passed 25/25 independent offline checks. It now hard-pins both actual token/pool witnesses and the exact amended 35-origin system manifest, rejects both superseded proposals, and compares typed actual system/fee-account archive projections before admission. Local fee-vault/zero-beneficiary account balance deltas must reconcile with native owner debit and gas product; missing receipt fee fields stay unknown, not historical all-in profit. Execution remains disabled. A separately reviewed exact startup/window is required after actual system prerequisite and finite policy qualify.

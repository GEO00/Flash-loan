# Proposed Aero first cross-pool returned-event endpoint observation (offline scope only)

**NOT APPROVED; no runner, credentials, network, provider request, fork, or
transaction is authorized by this document.** This is a fixed future historical
observation of raw post-block stored coordinates and identity, not a fee study,
quote, transaction-prestate reconstruction, opportunity admission, or profit
claim. Both prior one-time approvals remain consumed and unrelated to this
proposal. A fresh exact manifest, independent review, owner approval, and a new
absolute UTC execution window are mandatory before any origin.

## Chronological selection and anchors

The [frozen activity chronology](AERO_SMALLEST_BUNDLE_EVENT_CHRONOLOGY_ACTUAL.md)
retains 103 selected logs, 82 event-block groups and four groups with both
selected pools at blocks 77556267, 77556554, 77556555, 77556999. Select only
the **first** of these, irrespective of directions, sizes or economics. The
preceding block number is exactly event block minus one. Independent direct
raw-journal inspection confirms that both hashes were returned in the fixed
100 disjoint ten-block activity ranges, as follows:

| Anchor | Number (RPC hex) | Provider-observed hash |
|---|---|---|
| P (parent, end of block) | 77556266 (`0x49f6a2a`) | `0x223512034299c6acc43b3e60cc29e7f06c56d8464bfa3d20a0cd507ce8fffa7b` |
| E (event, end of block) | 77556267 (`0x49f6a2b`) | `0x76e7022a9b50050eea1384b01bdf4528797a29fee93ad3701bf86fa1613a9f44` |

The P hash is present in two retained returned logs (selected Basic tx2/log6
and excluded CL200 tx9/log25); the E hash is present in four (three selected,
one excluded CL200). Only the selected Basic/CL100 addresses enter this scope.
The fixed selected raw accounting events, decimal tx/log positions:

| Anchor | Pool | tx/log | Transaction hash |
|---|---|---|---|
| P | Basic | 2/6 | `0xf857e80554938a8a1c5446ec044d2c83b61603a951d32b35a7be8f545e687fb6` |
| E | Basic | 5/15 | `0x2d918d8c8f13ca1da92bd00b4df0ec4bc2bcb903dedc384a5b0fb331582d5e30` |
| E | CL100 | 9/31 | `0xd8142f14b053f50d35d4ce18549c08f9e279c5279ed53eb683334ccb0007b4f9` |
| E | CL100 | 14/48 | `0x37fc585bdc62b3143bb5a79820511f60f829ac2f3ff673b43cd30791fe24fcb0` |

First CL100 E emitted terminal tuple: sqrtPriceX96
52213127515951125587081, liquidity 4573756864503623000, tick -284665;
second/last CL100 E tuple: 52212721024805382867935, 4573756864503623000,
-284665. These are returned log fields, not independently verified prestate or
proof no further unlogged mutation occurred. Compare the E stored tuple to
the last returned CL100 event after the whole scope completes; equality is
only endpoint agreement, disagreement is a meaningful reconciliation gap (do
not silently discard it). P has no selected CL100 returned event; do not
carry forward any prior emitted value. Basic emitted deltas are not stored
reserves; do not reconstruct reserves from them. All E selected events are
in distinct transactions. The event's actual parentHash relationship and
canonical header reconstruction have not yet been independently observed
for this pair and must be verified twice in the new scope.

## Frozen target set and code pins

The [registry](AERO_TOKEN_REGISTRY_ACTUAL.md), identity and raw-state archives
bind these exact identities at **last endpoint 77557033**, not P or E, so
repeat code and binding observations at each new historical hash before raw
state. `B`, `C`, `BF`, `CF`, `BI`, `CI`, `T0`, `T1` below are only shorthand
for these eight immutable addresses. Match exact lengths and both SHA-256
and Keccak-256 over decoded `eth_getCode` runtime bytes; no fresh pointer
following, alternate address, ABI switching or acceptance of changed code.
For clones also parse exact standard 45-byte minimal delegate runtime and
match the pinned implementation address and entire prior bytes.

| Alias | Prior exact address | Runtime bytes | SHA-256 | Keccak-256 (without 0x) |
|---|---|---:|---|---|
| BF Basic volatile factory | `0x8e6a9fcd1d638cc760ffba397605fe3355de76d2` | 11002 | `9b51923b1a3d0854177d2aec17ce34d443abf46831b5331ffc5f428204bd7dad` | `975417bdbc8e5df051479a271f5a03582df5f09f179771c68e2708dddeb56ef0` |
| BI Basic implementation | `0x0526cf035c1156b5c598b0d3c2445e38af2e8bde` | 20148 | `fcf9af68da796223efd06dd4c49a13515b7637a18d51ac81dd9e960c209d3e43` | `15269fbb3aca4305485be2669a8394ec6a14c75181e1eb4c2d46c5b1ee2a7782` |
| B Basic pool | `0xf634058dc94e6bf8e828e27621320c423bc8b18e` | 45 | `a5f2ee00a27d5787630fdbe0d6346f07bfa1342236ea0f13ecd2c531532ca96d` | `7604f8b17690bd85de7be0b616a0c999322a6d44ae6f6786c314e5644c78a06a` |
| CF CL factory | `0x9cb220581b91b0c83223012fe69688b92ad07a76` | 9547 | `900dd0737867952f7a419bf2ce1f03f9d91399c8dfe14302714c2013ee18ff98` | `6c09090837ace0aefe6bfa24a3bc772d13a9775b7e3109c9fece534a0ce053a6` |
| CI CL implementation | `0x1642634c8cb1c9f1b84c9a1a08534f8c3f4e89f8` | 24315 | `428a094db337bf5b8ce4bc30dcad2e60e440cb832e69af79d652301cc561cced` | `041172c7cbffc45627f9dd52727a0124cd6eeb2b5830ab392df54f71a6948693` |
| C CL100 pool | `0x422df9aa896e883c9cdcbad309c0785b7364a1cf` | 45 | `90f82bbb40a3b92859c124a0af00f988b6510f785bb0ed677e9fa33fd0da8cb7` | `55e3735acd886d76160bfd959db31dd476e73e46e8a0d70ac36e4c53ef5a2a45` |
| T0 new AERO address | `0x3f5bf3edac59d650d8fdf9657a71f2f904a3a4ee` | 3513 | `2ed9911b8a3578e225118bb3ee48db5e27d9ce05bd0968d30bdb9ec750dfe347` | `4a7a844a493b672816a8adadf8500083dd100dd25976803f3964c079a819d0b9` |
| T1 native USDC address | `0x833589fcd6edb6e08f4c7c32d4f71b54bda02913` | 1852 | `98d785fcb1bf847f287adc2310759fd94cc13e754b974bc72131382e8266f607` | `a6705a10bb756b5dea144591118be77d7af0c3eee3bf2dfe2583dcb0364fefab` |

The two expected clone preimages are
`0x363d3d373d3d3d363d730526cf035c1156b5c598b0d3c2445e38af2e8bde5af43d82803e903d91602b57fd5bf3`
and `0x363d3d373d3d3d363d731642634c8cb1c9f1b84c9a1a08534f8c3f4e89f85af43d82803e903d91602b57fd5bf3`.
Actual token runtime matches do not bind proxy implementation/storage or
establish transfer/settlement semantics; token precision is a separate exact
decimals read per anchor. No USDC implementation/proxy slot read, holdings,
external registry membership, fee module, oracle, tick bitmap, hook code or
hook execution is within this raw-coordinate scope. The known raw/default
CL hook pointer `H=0xc0ed888afe87ed1acf01d9f19bb850159e3ce434` is only a
comparison value, **never a target address**.

## Exact minimal fixed schedule (proposal)

One fixed serial origin sequence, **63 maximum reads**:

1. ID 1 `eth_chainId([])` must return precisely `0x2105`.
2. IDs 2–3 `eth_getBlockByNumber([P.numberHex,false])`, then same for E;
   canonicalize all returned non-transaction header fields through the existing
   `reconstructHeaderHash` implementation and require exact number/hash,
   P/E parent relationship and valid timestamp ordering (equal timestamps are
   not ruled out). Record E.parentHash and both timestamps, not guessed values.
3. IDs 4–32 run the 29-row ordered per-anchor table below at P, IDs 33–61
   **the same table** at E. No data-dependent row insertion or caller/amount
   selection. IDs 62–63 basic header rechecks at P then E, same methods and
   numbers as pre-headers; require exact matches of reconstructed canonical
   hash and header relationship to pre-observed pair. No transaction bodies.

Every fixed state/call uses exact EIP-1898 object
`{"blockHash":<P or E exact hash>,"requireCanonical":true}` (not bare hash,
number, `latest` or fallback). Each code row has only `[address, blockTag]`;
each call has exactly `[{"to":address,"data":canonical calldata},blockTag]`
(no from, value, gas, fee, chain overrides, or arbitrary params). If the
provider rejects this canonical form, stop; no substituted transport/form.
The only addresses admitted are the eight named above. These read-only
selectors, return types, order and arguments are derived from prior pinned
`aero-token-pool-identity.mjs`, `aero-token-registry-observation.mjs`,
`aero-token-basic-fee-aware.mjs`, `aero-active-cl-state.mjs`, and the
source-bound [CL ABI/event audit](AERO_CL_EVENT_CONTEXT_AND_FEE_EVIDENCE.md).
Do not import any code path that invokes fee dispatch or a quoter.

| Per-anchor ordinal | Target | Method/function (exact selector if call) | Return / frozen binding |
|---:|---|---|---|
| 1 | BF | `eth_getCode` | exact factory runtime pin |
| 2 | BI | `eth_getCode` | exact implementation pin |
| 3 | B | `eth_getCode` | exact clone bytes pin |
| 4 | CF | `eth_getCode` | exact factory runtime pin |
| 5 | CI | `eth_getCode` | exact implementation pin |
| 6 | C | `eth_getCode` | exact clone bytes pin |
| 7 | T0 | `eth_getCode` | exact token runtime pin |
| 8 | T1 | `eth_getCode` | exact token runtime pin |
| 9 | T0 | `decimals()` `0x313ce567` | uint8; 18 |
| 10 | T1 | `decimals()` `0x313ce567` | uint8; 6 |
| 11 | BF | `implementation()` `0x5c60da1b` | address BI |
| 12 | BF | `getPool(T0,T1)` `0x531aa03e` | address B |
| 13 | BF | `isPool(B)` `0x5b16ebb7` | bool true |
| 14 | B | `factory()` `0xc45a0155` | address BF |
| 15 | B | `POOL_TYPE()` `0x648da859` | bytes32 canonical V2_VOLATILE (zero right padding) |
| 16 | B | `metadata()` `0x392f37e9` | `(uint256,uint256,uint256,uint256,address,address)`; scales 10^18,10^6; raw reserves; T0,T1 |
| 17 | B | `getReserves()` `0x0902f1ac` | `(uint256,uint256,uint256)`; same reserves, stored update timestamp |
| 18 | CF | `poolImplementation()` `0xcefa7799` | address CI |
| 19 | CF | `getPool(T0,T1,100)` `0x28af8d0b` | address C |
| 20 | CF | `isPool(C)` `0x5b16ebb7` | bool true |
| 21 | C | `factory()` `0xc45a0155` | address CF |
| 22 | C | `token0()` `0x0dfe1681` | address T0 |
| 23 | C | `token1()` `0xd21220a7` | address T1 |
| 24 | C | `tickSpacing()` `0xd0c93a7c` | int24; 100 |
| 25 | CF | `defaultSwapHook()` `0xbc61849d` | address H |
| 26 | CF | `poolSwapHook(C)` `0xa30e8371` | zero raw override |
| 27 | CF | `getPoolSwapHook(C)` `0xd8f75299` | address H; address resolution only, never hook dispatch |
| 28 | C | `slot0()` `0x3850c7bd` | `(uint160,int24,uint16,uint16,uint16,bool)` raw price/tick/oracle indices/unlocked |
| 29 | C | `liquidity()` `0x1a686502` | uint128 in-range liquidity, not depth |

The above is the smallest proposed endpoint pair for the specific question
**stored coordinate transition with code, paired token precision, factory
membership and pool configuration context**. Basic metadata supplies token
binding without extra token0/token1 calls; getReserves independently confirms
its values and adds last-update time. CL default/raw/resolved hook pointer
reads only establish the expected configuration addresses, not their code,
fee effect, or actual dispatch. A narrower two-getter comparison would be
unable to bind this prior ABI and token pair at either historical hash; a
larger state acquisition (balances, initialized ticks, fee context, oracle,
per-transaction receipts) does not answer this first raw-coordinate question
and is deliberately excluded. Drift is an informative failed identity or
config check, never a reason to add targets or switch blocks. It is acceptable
to terminate early and retain the partial evidence.

## Acceptance and acquisition boundary

- Before authorization, build exact manifest from this schedule with complete
  expanded lowercase target addresses and ABI calldata (freeze ordinals,
  bytes limits, method/params, code and source digests, prior immutable
  archive pins, window, role and expected checks). Independently replay
  original activity/identity/registry/raw state and coordinate-gap readers
  from their pinned compressed **and** raw evidence and source hashes. No
  credentials, actual endpoint URL or private routing details in manifest
  or output. Require separate final source and scope review plus fresh owner
  approval of this exact read-only purpose and budget; approval of the older
  diagnostic or terminal local attempt cannot be reused.
- Proposed maximum 63 origin attempts: 1 chain + 4 headers + 16 code + 42
  call. Min post-completion spacing 535ms, requested delay 545ms (62 delays
  = 33.79s requested pacing before network/time overhead), timeout each 12s,
  total wall cap 180s including both postheaders; use absolute fresh UTC
  start/end window and do not start or continue outside it. Existing archived
  CU reference (chain 0, header/code 20, call 26) implies **1,492 modeled CU**,
  not actual billed usage, plan entitlement, latency proof, or spend authority.
  No concurrency, batches, retries, substitutions, redirect or multi-origin
  failover. Provider/proxy transport and same-held-context routing/certificate
  safety review are distinct gates; previous chainId match is not permission
  for this proposal. Bound response to 600,000 decoded bytes, journal to 6
  MiB, result archive to 12 MiB (or smaller reviewed caps). Deadline is not a
  guarantee all responses fit; stop before deadline if necessary.
- Canonical ABI decoding: require exact fixed length (`2 + 64*words` hex
  characters, canonical whole-byte hex), decode and re-encode exact bytes,
  reject dirty padding, noncanonical bool, out-of-range signed/unsigned values,
  malformed result/transport error or unexpected target/params. Token/address,
  clone/code/factory/getPool/isPool/type/spacing/hook-pointer checks must match
  the exact table before continuing. Metadata/reserves must reconcile; the
  stored timestamp must not exceed matching observed header Unix time. Check
  CL sqrt/tick conventional supported bounds and exact boundary exception,
  index/cardinality/next-index ordering as in prior raw qualification; do not
  invoke any tick arithmetic quoter. Record positive/zero raw
  reserve/active-liquidity fields explicitly (not token-balance views); a zero reserve or unusable
  coordinate produces no ratio, not zero price or healthy market. Unexpected
  locked status withholds comparability. Unobserved fields are null, not 0.
- All origin attempts journaled before any next origin; permanently consume
  this distinct scope on first attempt. Capture partial and rejected outcomes
  with typed safe error codes; no raw provider URLs, secrets or arbitrary
  error bodies. Result projection may become available only after all rows
  and both final reconstructed canonical rechecks pass. Preserve failed or
  missing observations and original event selection; never infer zero from
  failure or search a later group to replace it.
- If complete, independently produce per-anchor raw fields and exact BigInt
  `N = reserve1 * 2^192`, `D = reserve0 * sqrtPriceX96^2`, comparable only
  when both reserves and sqrt are positive and the two-pool identity/precision
  checks hold. Report N/D and signed descriptive gap `10000*(N-D)/D` bps separately
  for P and E, plus their exact signed rational difference; preserve
  unrounded rational values. It is
  **descriptive only** under the prior conventional coordinate interpretation;
  no marginal quote, fee assignment, finite-size quote, cross-transaction
  chronology of state, or route feasibility. Compare last E CL tuple only as
  a reported endpoint reconciliation and keep mismatch explicit. Do not
  use the prior last-endpoint 31bps Basic contexts or CL zero blockFee marker
  at new anchors. No `fee`, `beforeSwapFee`, `afterSwapFee`, `getMevTax`,
  `dynamicFeeConfig`, `blockFee`, `observe`, `balanceOf`, discount queries,
  hook, quoter, `eth_getStorageAt`, receipt/trace/body, wallet, local fork or
  transaction methods are allowed by this scope.

Even completed raw state at parent and E block-end cannot establish actual
transaction-local prestate after preceding events, actual applied fee/MEV,
full source equivalence, historical source upgrade absence between anchors,
token behavior, exact input consumption, price impact at any amount, depth,
received-balance settlement, cost, inclusion, opportunity persistence or
profit. The previously observed positive/negative arithmetic cannot be
transferred to these two anchors. All quote, admission, execution, current,
profit and independent provider-completeness flags remain false. The only
potential next action after successful pair observation would be to decide,
with separate authorization and exact source-bound scope, whether the
observed raw state reconciliation merits a targeted fee/state study; not
an automatic execution or next acquisition.

## Local provenance and replay requirement

Underlying `docs/evidence/base-2026-12-31-` manifests, result and journal
archive byte hashes were rechecked offline; bind these exact preimages in the
future manifest. Columns are SHA-256 in order manifest, compressed result,
compressed journal; raw digests also retained by their existing archive
readers and must be revalidated (not just gzip integrity):

| Archive prefix | Manifest | Result gzip | Journal gzip |
|---|---|---|---|
| aero-token-pool-activity | `fc21e9118af48940d42cc6fe9daa8192370e91e61b47910a8aa0544b63d1748c` | `3abf2591baddb693bb05772206fb719e6720b53f674888fa337e141043e17fa8` | `be5fa5f22ee3d1c57fd84c40b11187a5e424e5ce3269b40db122a7159a88eea1` |
| aero-token-pool-identity | `335add63d25157b3d677dfa21832d6780c3bc9b2ee4b4b93f29eb5930f686860` | `224fa9734922b2c1b438234517ffb71ce2a432d9430c43380972fc35f11d6d7a` | `513fb0f7ec9716628bf951be8a866fac69196f430cf2d711314467f4201a2882` |
| aero-token-registry | `2a59a71d3b363e2aeab5682e31a6c2efe6bcbb72163698d66a43de208d0e86b7` | `747dfd237c47e22bf3c9e85abcab958f5c26dbcb7fef28b3ddd8763445388449` | `440aa11e7da8b7f0bf57831d16bdb5eb80896c4609633c425624cffaedeb3d1d` |
| aero-token-basic-fee-aware | `8e34b4820d803a1d18a029f12206298b15824b3f868cacf562b81057739d1272` | `37ba3589a98732e380dad2efb2b96b4b08311372c5bccdb3b3ee61de265bb515` | `aabba5dea22950bbdf33975df57cf9eac3c2e6ac642697b6433b223c4871d145` |
| aero-active-cl-state | `7bbc36f7d6193465b88c2ad97bb6a81c08a584e36ae5cccabebbaadca8da4f85` | `48435a7d404c581f1d74cdaf2ce3ed3f2266fe78edae0420dc5d6f79af2d2aa7` | `f253b22d7e46f0abba43599a13a89f524144e8d156fdd94c5ef9fbaaf6842b1f` |

Raw result and journal SHA-256 digests, same prefix order:

| Archive | Raw result | Raw journal |
|---|---|---|
| aero-token-pool-activity | `8dd76f0dc30a824f618d155c7023f0ba7e209618fa6ad111e84c84d823b4d00f` | `26782499c311cc9a8e2fba912d920309afde14b5799c6ba84b566d1ba67b4d39` |
| aero-token-pool-identity | `3d2b27bef0634c0d710314c80d0ddbc6e0fa28414fc8223fd2c98ec387e8995e` | `de9a652dedd9b538fcfa2d5ad783a0f4ad83498d997bb7d85786ee01a1f9c33a` |
| aero-token-registry | `0c71b12c1204edc2da95b11f5f82e1718009daad3d26041ebaa88190f5193e3a` | `8a1d2bb956cf1d892b17b7504c2416e0cfc718a524046764c61b89a36af7a0e2` |
| aero-token-basic-fee-aware | `9a1b254b5d952be3e2d916cfabb20ab0f2e376a3838f5b0e186ef73bd2a4058f` | `59e3129e9e0f073c08ac6c3ae7b893bb446da68ca3a065955b17ca9aa4e1c14b` |
| aero-active-cl-state | `f3d929b212822025a4e3e678cc3a8906951bfb47b6a754fef38018d7ab329447` | `0b3b0829b44f7dc97e6f802ded2c50b99b9316d400a156403fac85ef351bbcd4` |

Direct local source SHA-256 pins at planning checkout `cef1f69c92538afac9b8b8a263403ff0b44ee5ae`:

| monitor module | SHA-256 |
|---|---|
| aero-smallest-bundle-event-chronology.mjs | `b7c0c345cd9c9e791b729a40968129d4cccb0f305658f3f5d5edd9d128fe082b` |
| aero-smallest-bundle-coordinate-gap.mjs | `80e8cf66624f9f9921984fa4a1cac57fbdd02594d33af96150344bd6302b1f01` |
| aero-token-pool-activity.mjs | `d07cf6aa3cadf3626a4ff0134176b53beb1302b343efad454ffd3e98e52e33e8` |
| aero-token-pool-identity.mjs | `4f75ff99a0797b139c3231d6df72fab96811de942bfeff4da837b38fc1745c50` |
| aero-token-registry-observation.mjs | `391d711a609ca40549222fb821158e8b66a010e7dadeee1770cbdc210579f192` |
| aero-token-basic-fee-aware.mjs | `7cfdcc5cc3aeafd80f1fc999bfd551a8d161d5fcbab9c4a84547f8239c5b5be9` |
| aero-active-cl-state.mjs | `347a4573da7161348dc3d025751be651c4ff6bdc75427cabd512254092e4c370` |
| header-log-bloom.mjs | `35c8e4bb10775a267132f4d2c00620cc4484a41f3657ee2ade8c1fef5044a0d5` |

The two existing actual-archive focused suites re-ran offline:
`node --test monitor/test/aero-smallest-bundle-event-chronology-actual.test.mjs monitor/test/aero-smallest-bundle-coordinate-gap.test.mjs`: **6/6 pass**, no skips.
These validate archived inputs, not execution of this proposed scope.

This work changes only this offline scope document; no manifest, code runner,
activation switch, endpoint access, private data, approval or acquisition was
created. Source and exact method/selector provenance derives from repository
archives and previously retained public source facts; no new outside access.

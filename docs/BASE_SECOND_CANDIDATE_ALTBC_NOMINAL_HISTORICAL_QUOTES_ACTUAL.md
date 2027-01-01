# Second candidate: actual historical ALTBC nominal quote reference

Acquired 2027-01-01 00:15:55–00:17:15 UTC. All 57 frozen read-only requests succeeded; no retries, signing, transactions or wallet. Both canonical headers and ordered transaction lists matched pre/post: Base parent 77428676 and event end 77428677 of [transaction 0x84574edf88403492badaffbd6ae8f426baa30f93dd610d251ae053b608673e86](https://basescan.org/tx/0x84574edf88403492badaffbd6ae8f426baa30f93dd610d251ae053b608673e86) (index 39). These anchors are **not** transaction prestate.

## Direct quote observations

Each call used the exact observed WETH input, not a newly optimized size. Values below are integer USDC-address output units (six decimals), net of recorded pool fees; both ALTBC pools were unpaused and both LP/protocol fees were zero at both endpoints.

| Pool | WETH input raw | Parent view output | Receipt emitted output | Event-end view output | Parent minus receipt | End minus receipt |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 54170423775901593 | 86453432 | 86458727 | 86459111 | -5295 | +384 |
| 2 | 233271273367671523 | 372290804 | 372316014 | 372295396 | -25210 | -20618 |

The combined two-leg deviations are -30,505 and -20,234 raw units respectively. Both magnitudes exceed the earlier 17,446 raw emitted gross residual **and** the 7,718 raw units remaining after the known fee subset. Merely substituting the two endpoint amounts while holding every other term fixed would change the residual to -13,059 and -2,788 raw; with the known fee reference, -22,787 and -12,516. This is an arithmetic sensitivity comparison, **not a complete route quote or simulated execution**. These endpoint differences demonstrate the danger of evaluating an actual narrow historical edge using parent or block-end state. The observed values do not establish persistence, exact intra-block state, full balance settlement, or real executable all-in profitability.

## Historical identity and unresolved dependency

Both 23,866-byte pool runtimes match the previously reviewed static reconstructions at both anchors. The linked Ln runtime was present at both anchors, with stable length 12,398 bytes and Keccak `0xf33a1c6814a7adb27ec964927894ae0a4b33ea1474e41037a77d0daac41906b6`. The compiler-derived hypothesis had the same length but a different exact hash (`0x80d4eb6d6b3107a4bcc9d39c1a787073716511ec915bfcf69300e136fab44bb9`). The independent runtime-source qualification and exact receipt comparison therefore remain withheld. No inferred code equivalence, token behavior, fee-on-transfer finding, source substitution, or authorization for execution. Packed curve state changed across the endpoints; exact raw words are retained without converting unknown state.

Independent offline review found a narrower positive identity result: both actual 12,345-byte pre-CBOR prefixes match the prior compiled hypothesis by SHA-256 and Keccak, while the 53-byte canonical Solidity 0.8.24 metadata trailers differ in the IPFS multihash. Exact historical metadata CIDv0 is `QmSrKdKa9LWBYwqkyAuagCqutyZKzMF5CurARhxteH7w63`; the hypothesis CID differs (`QmaAnmiZKnqWfHM2Ywa6by1f2f6cq95saLkySPf8UgMcMM`). These are offline-derived identifiers, not retrieved metadata. Full source/deployment identity remains unresolved; the next static step would authenticate the exact historical content-addressed metadata and compare its source/settings, rather than guess compiler options. The original strict gate remains unchanged.

## Reproduction and evidence

See the frozen [protocol](BASE_SECOND_CANDIDATE_ALTBC_NOMINAL_HISTORICAL_QUOTE_PROTOCOL.md). Actual gzip result and journal are in `docs/evidence/base-2026-12-31-second-candidate-altbc-historical-quotes-*`. The journal contains all actual responses, and offline replay checks both decompressed and gzip SHA-256 values plus canonical request/order/time/result equality.

```sh
node monitor/altbc-second-candidate-historical-quotes-runner.mjs --replay \
  2ffa0e629add1d3862a50d073c392e42476ddd714a3010b7ac7236a05cebdaca \
  ead695e6a0428fbaa4555ddb5881cdb7439780179b1748fe8382c9addf85fce4 \
  b8fdb6399b30a7157babf01f5cb53371838b6896cbcbaee45fbf0158aa40de18 \
  53891a90b70caa597b6fc4eceb60c8830423942b5b1407bde921d4390f656579
node --test monitor/test/altbc-second-candidate-historical-quotes-actual.test.mjs
```

The configured credential was absent in raw/decompressed archives and lock record; original journal bytes matched the gzip decompression. The permanent attempt marker is retained. No re-acquisition. Original fixture suite passed 7/7 in its independently reviewed checkout; recovered worktree has three passing and four skipped because local optional source/compiler fixture files did not survive the cloud recovery. The actual evidence replay and dedicated actual archive test do not depend on those fixture files.

### Exact metadata retrieval follow-up (Jan 1)

The linked library's exact historical CID was checked through two bounded anonymous public HTTPS requests, using the [IPFS trustless gateway raw-block specification](https://specs.ipfs.tech/http-gateways/trustless-gateway/), which requires the response body hash to match the CID multihash before using its contents. Expected SHA-256 multihash digest: `430898667e04a4739e62f0c141bd2d1364b54fba9831e2da7369e599222b990c6`.

| Endpoint | Final response | Response bytes | SHA-256 | Result |
| --- | --- | ---: | --- | --- |
| trustless-gateway.link, exact CID, format=raw | HTTP 526 HTML | 7781 | `aab4719ec3abe2914025407a8337b28c600eb60e086e7d5067b2a3a2594219ff` | Not a matching block |
| ipfs.io, exact CID, format=raw | HTTP 301 HTML | 167 | `446a6087825fa73eadb045e5a2e9e2adf7df241b571228187728191d961dda1f` | Redirects to the already-failed endpoint; not followed |

No metadata or source content was obtained, and neither body passed the digest check. This is a retrieval blocker, not proof the CID is absent or unavailable elsewhere. No further gateway hopping, source substitution, or assumption of deployment identity; the independently matching pre-CBOR prefix observation remains unchanged. Error response bodies are not distributed as source evidence.

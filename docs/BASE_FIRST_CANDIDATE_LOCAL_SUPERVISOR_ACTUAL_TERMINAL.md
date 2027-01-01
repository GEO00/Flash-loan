# Actual approved isolated local control: terminally withheld before fork startup

The one user-authorized historical local-only supervisor attempt began 2027-01-01 **03:05:09.992 UTC**, with the independently reviewed exact static approval SHA-256 `b3df50c8d847a760ab36e65be10a21a9733b7be85d91e660dec78be3dd4d3fa1`, canonical finite proxy manifest `4ea7d2b4b8eebc997e62bfd3a8516c36408a37ddb927c51166434e9a02ed89e8`, both actual terminal prerequisite archives preserved and final actual 35-role witness complete, actual disposable nonfork account and six independent review artifacts. This was not live trading and not a simulated economic outcome.

| Step | Actual outcome |
|---|---|
| Supervisor authorization gate and permanent attempt marker | Passed; marker retained |
| Restricted upstream proxy acquisition marker | Written 03:05:19.422 UTC |
| Origin 1, `eth_chainId` preflight | Attempted 03:05:19.595; withheld 03:05:19.665 (70 ms), reason `upstream_failure`; no response value retained |
| Proxy ready, terminal canonical postflight | Not observed |
| Anvil fork startup, local runner admission or marker | Did not occur |
| Contract deployment, settlement, receipt/gas measurement | Did not occur |
| Terminal status | `supervisor_child_ended`, `proxy_cleanup_withheld`, no runner status/result/postflight |

No real or developer-account transaction was signed/sent, no external write or funds movement. The permanent supervisor and proxy markers are retained: this authorized one-time attempt is consumed and **not retried**. The runtime source requires exact proxy ready before spawning Anvil, and the local runner is gated later; no ready or runner marker/journal exists. The shared read lock was released, all three relevant loopback ports were observed vacant, and disposable supervisor working directory removed. Cleanup remains expressly withheld because the proxy's canonical postflight was not observed; vacant ports are not a substitute. No local fork, gas cost, settlement or profit claim follows.

### Exact transient source and restoration

Only the independently reviewed one-line enable of each local scope gate, plus supervisor's exact revised runner hash pin, was applied to the prior hard-disabled committed source. Transient proxy SHA `ef2c17095dbdf690ac89a210c89d68567c248f1142b1287cd7723ef4d97f222d`, runner `fc90e89cbf4eb879a5d212f62af8a628ba8ee186c071d50158c76c804d77f848`, supervisor `bb3bbee30ad0da8b78dea924256296be18d9f424fc2f41f775766c86e669084c`. The exit trap restored all three disabled source hashes, independently rechecked: proxy `711a088bce530aad2def879c6529481bba773cda3baaedad4ef389b3c33f1bd2`, runner `dc05fafe2a713fb90b639d1d0b13b518bdb6e211d79c919d0c8d8fec306067d0`, supervisor `72974ffe20816d5d0b02372b0c1cfb65f7a707af4a94a070bcb954bfcbf2e514`. No enabled source is committed.

### Immutable actual outcome

Evidence prefix `docs/evidence/base-2027-01-01-first-candidate-`: `local-supervisor.permanent-attempt.lock` SHA-256 `5bb7db3b8d67e8a955cbc6ebbbd521657f7ab8d56d3f8ce6f4193262e3703e71`; `parent-local-settlement-proxy-acquisition.lock` `a836c1216257c7c8c4acc2bf52af2f50167db983b1bb1b942ae3def83164dba8`; `local-supervisor-proxy-audit.jsonl` `f1b6e8b4aaf3f66c826e15e1a5357cb15aaa5e3c81e8304437ae1b757c13c285`; `local-supervisor-result.json` `4d3d55374016b1632a59fe3ddeadc496051e998db8ebd4be1b05a37bc42ffa55` (stdout JSON matched; no duplicate log committed). Explicit outcome flags executionAdmitted, allInProfitVerified, productionEligible false. Root and independent reviewer verified the actual immutable terminal evidence. Provider credential and private test seed are not included.

The generic failure category does not establish whether the cause was DNS, egress, TLS trust, provider response, or another transport problem. The prior successful direct historical collector executed in the environment's ordinary network/trust configuration; the supervisor child used a deliberately stripped environment. Nonsecret environment-key presence indicates that ordinary execution has platform proxy and CA/trust settings not passed to the isolated proxy. This is a plausible difference, not proven root cause. A future separately authorized attempt would need an independently reviewed bounded transport preflight and safe diagnostic categories before any local fork eligibility is restored; do not re-enable this attempt or adjust its historical logs.

Reproduce immutable offline outcome: `node --test monitor/test/first-candidate-local-supervisor-actual-terminal.test.mjs`.

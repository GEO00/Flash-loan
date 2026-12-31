# Dependency verification (2026-12-30)

Scope: review/source branch, local read-only Base monitor and Hardhat local
experiments. No mainnet transaction, public deployment, wallet, secret,
spend, or signer was used. The historical trading/deployment guard is
unchanged. Results are point-in-time npm registry advisory data, not a
security audit or proof of absence of flaws.

## Changes

| Package | Old lock | New exact direct pin |
|---|---:|---:|
| ethers | 6.13.5 | 6.18.0 |
| ws | 8.18.0 | 8.23.4 |
| axios | 1.7.9 | 1.23.0 |
| @openzeppelin/contracts | 4.8.0 | 4.9.6 |
| @openzeppelin/contracts-upgradeable | 4.8.3 | 4.9.6 |

ethers is now a production dependency (active scanner uses it). Historical
packages remain for review. No forced audit fixes or Solidity/Hardhat major
migration. The root lock regenerated via normal npm package resolution,
with 12 altered installed-version/path entries (direct upgrades and their
affected dependencies). The contracts still compile on Solidity 0.8.10;
there is no claim that historical Solidity is safe for deployment.

Examples of registry-reported advisories addressed by those direct upgrades:
[Axios absolute-URL behavior](https://github.com/advisories/GHSA-jr5f-v2jv-69x6),
[Axios request-construction issue](https://github.com/advisories/GHSA-mmx7-hfxf-jppx),
[ws resource use](https://github.com/advisories/GHSA-37g9-w4hg-h9qr),
[OpenZeppelin calculation issue](https://github.com/advisories/GHSA-878m-3g6q-594q).
These advisories are not evidence each vulnerable feature was used.

## Actual lock audit counts

| Scope | Low | Moderate | High | Critical | Total |
|---|---:|---:|---:|---:|---:|
| Root before | 7 | 47 | 61 | 22 | 137 |
| Root updated | 13 | 16 | 41 | 8 | 78 |
| Root updated, production-only | 0 | 9 | 24 | 4 | 37 |
| Optional monitor-only | 0 | 0 | 0 | 0 | 0 |
| Historical web (unchanged) | 2 | 7 | 13 | 3 | 25 |
| Historical frontend (unchanged) | 6 | 20 | 62 | 3 | 91 |
| Historical dashboard (unchanged) | 0 | 1 | 3 | 1 | 5 |

Counts are reported package vulnerability entries, not distinct attack
mechanisms. Remaining root alerts include legacy ethers5 under gas reporting,
ws nested under old ethersproject/Hardhat/viem, and legacy Telegram/Web3
dependency chains. Do not install or run historical interfaces in production
to access this monitor. Legacy libraries and toolchain need separate
migration and regression review. Do not interpret root or monitor registry
audit as an independent contract audit.

## Small read-only install

The supported monitor uses only Node built-ins and ethers externally.
The independent monitor lock contains nine installed packages; a clean
monitor-only copy passed all seven existing monitor tests including actual
loopback HTTP, storage, read-only RPC denial, and deterministic test fixtures.
The registry audit of that lock passed with zero entries.

From the repository root, keep the same working directory for history:

```sh
npm ci --prefix monitor --omit=dev --ignore-scripts
node monitor/server.mjs
```

The CLI and watcher can likewise run via `node monitor/cli.mjs` and
`node monitor/watch.mjs`. For a monitor-only test:
`npm --prefix monitor test`. Running `cd monitor; npm start` uses a different
CWD-based local history directory; the root command above retains the existing
`monitor-data` path. Full Hardhat/development testing still needs the root
lock install. Switching to the smaller install does not enable any trading.

## Actual verification

Node v24.24.0; npm 11.21.3. Original root lock copied to a separate
workspace. npm audit --json --package-lock-only --ignore-scripts was run
before and after normal lock regeneration. Fresh root npm ci
--ignore-scripts --no-audit --no-fund installed 926 packages successfully.
The initial Hardhat compile attempt hit a read-only home-directory config
path. With XDG_CACHE_HOME, XDG_CONFIG_HOME and XDG_DATA_HOME pointing to
the isolated workspace, the compile and tests ran. Solidity compiler
0.8.10 cache matched its compiler manifest SHA256
c7effacf28b9d64495f81b75228fbf4266ac0ec87e8f1adc489ddd8a4dd06d89.

- `npm run build`: pass, research compile 14 Solidity files.
- `npm test`: 7 monitor + 8 local-chain EVM checks passed.
- `npm run compile`: all 59 Solidity files compiled, 78 artifact typings generated.
- Real-chain fork test is a separate integration milestone; no public RPC
  or new fork was executed in this dependency-only audit.

## 2026-12-31 system coherence follow-up

The active monitor now explicitly declares the WebSocket and HTTPS proxy
transport dependencies used by the research entry points. A scoped override
binds ethers 6.18.0 to ws 8.23.4 in root and monitor locks, addressing nested
ws 8.23.1's two memory exhaustion/frame parsing advisories reported in the
monitor precheck. The clean monitor-only install resolved its own 13 packages;
36 targeted tests passed and the registry audit reported zero entries. The
fresh root install resolved 925 packages and confirmed the scoped ethers
override. Root audit reported 78 remaining entries (13 low, 16 moderate,
41 high, 8 critical); do not run the legacy toolchain as a production bot.
No inference of production security from npm audit results.

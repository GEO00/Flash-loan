# Published default Aero CL hook storage configuration-only collector (prepared)

This implements only the bounded 17-read proposal in `AERO_CL_LINKED_LIBRARY_HOOK_SOURCE_REFERENCE.md`. Exact historical Base 77486951, head hash `0x77586c69cf37d4e95f057d96f39354bafd11830acc39d180f2d3a4a1441130fb`. The frozen public source audit JSON hash binds exact actual Stage C historical factory/hook/discount/library runtime observations and individually verified getter ABI selectors. Stage C raw gzip and independent journal hashes and exact replay are independently checked before manifest generation. The two selected spacing1 stable pools have known zero raw hook overrides resolving to the published default. WETH spacing1 zero-in-range exclusion retained. No ordinary V3 arithmetic or economic inference.

Fixed request order: chain; full canonical header; 3 exact-hash known factory/hook/discount runtime comparisons; six storage getters on known default hook (`FACTORY`, `defaultScalingFactor`, `defaultFeeCap`, `secondsAgo`, `recordCallGasLimit`, `mevTaxModule`); factory `clPoolTape`; for exactly the two previously selected pools, `dynamicFeeConfig` and `blockFee` cache at 77486951; final full canonical header. All eleven getters exact ABI width and reencoding checked, including five-field config tuple with canonical bool and narrow ints. Factory binding mismatch fail-stop. Raw integers, bool, zero, sentinel and pointer addresses remain observations; a zero stored block cache is not zero effective fee. Discovered MEV/tape addresses only stored as raw configuration. No unknown target follow-up, `getBeforeSwapFee`, `getDiscount`, `customFee`, oracle, library helper, tape/MEV call, code override, wallet, signing, or chain transaction. No input-consumption or effective-fee proof. The source audit remains a partial source/byte reference, not complete source equivalence.

Frozen declaration SHA `49c29f173753d04b35dfa362d40873c5d996640fb56a3c4c67bc05b7b4c9faf7`, 17 origin cap, requested525ms/observed minimum520ms after previous completed response. Private dedicated free Alchemy transport only exact ordinal method/params, sanitized errors, no retries/fallback/redirects. All raw responses or failures retained, complete getter slots preserved and no values admitted absent final canonical header. `node --test monitor/test/aero-cl-spacing1-hook-config.test.mjs` passes seven mocked-transport tests using actual prior archived header/runtime preimages, deliberately synthetic config values; fixtures do not establish actual config. There is no actual provider result or authorization in this document. Separate root approval of exact SHA and exclusive provider slot required before one actual run.

## Actual one-shot historical raw configuration result

All 17/17 approved reads completed at exact historical block/hash and canonical recheck matched; all eleven raw getter values present. Start 2026-12-31 06:57:03.153 UTC, end 06:57:16.775 UTC, 13.622 seconds, minimum observed post-response gap525ms. No failure, repeat, fallback, new target or quote.

Shared values: FACTORY `0x9cb220581b91b0c83223012fe69688b92ad07a76`; defaultScalingFactor `0`; defaultFeeCap `50000`; secondsAgo `120`; recordCallGasLimit `250000`; mevTaxModule raw address `0x29f12ce5be3d88b56d245b7f4e969c518f799a4a`; clPoolTape raw address `0x27d5eb73e7406675f6b0cbd037490ec3dba935a4`. Neither pointed-to contract code was fetched or invoked under this scope. They remain dependencies for later separately approved source review.

| Pool | Raw `baseFee` | Raw `feeCap` | Raw `scalingFactor` | Raw `initialFeeEnabled` | Raw `initialFee` | Raw `blockFee(77486951)` |
|---|---:|---:|---:|---|---:|---:|
| EURC/USDC `0x6eaec4f69c92bd16a4b018ceb6fe7a446a113598` |60|500|1900000|false|0|0|
| USDC/USDbC `0xf2ada40abcaa2f5054cef81f9e5be4e13f48344d` |53|200|1400000|false|0|0|

Raw tuple values are *configuration*, not fees charged. In particular stored zero cache does not mean zero fee and configured nonzero scaling factors do not establish oracle state, applied dynamic component, external MEV, discounts, input consumption or exact swap behavior. No fee derivation, price, quote, transfer or current eligibility statement. The source/ABI evidence remains partial source closure and code correspondence, not independent compilation or safety approval.

- Result gzip 23,351 B, raw86,937B; gzip SHA `efb7e1e1ed860334cbdcf3434f2ef1d3c1b76471a9d5b3029e73779233fa48d8`, raw SHA `c481fca81b8252aa21610125a97d22add92e2c468a7590e1574dda06ab6cc2ac`.
- Journal gzip21,834B/raw77,798B; gzip SHA `0c48e1b237afef44e659d2d6620f81ab7faa9c7bad79b5690c602a355d8c3ff5`, raw SHA `c2ed24ab366e2aefcfe7bc3041c8274fc1a62d3049e2ee62c3b15f47569df302`.

Independent actual compressed-only replay plus offline tests: `node --test monitor/test/aero-cl-spacing1-hook-config{,-archive}.test.mjs`. No additional provider run.

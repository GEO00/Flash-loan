# Actual historical contextual fee views

The exact frozen fee-only plan ran once. 39/39 original read-only requests, 33.125 seconds, min observed pacing528 ms. Both fixed historical heads 77512003 and 77512004 rechecked canonically; all 14 identity/config/reserve rechecks per head matched earlier actual bytes/runtime pins. Six contextual fee-view results:

| Head | getBaseFee, zero sender arg | getFee, zero sender arg | getFee, metaquoter sender arg |
|---|---|---|---|
|77512003|30bps, journal17|30bps, MEV0, toxic false, journal18|30bps, MEV0, toxic false, journal19|
|77512004|30bps, journal36|30bps, MEV0, toxic false, journal37|30bps, MEV0, toxic false, journal38|

Both contexts use exact raw 1,000 native USDC in (1000000000), 0 WETH in, prior observed stored reserve arguments. Explicit sender argument is not impersonation; no from field or override. These agree at 30bps, but actual effective execution fee/consumed input remains unverified. Six other conditional exclusion rows retained without fee query.

Independent fee-aware mathematical ceiling (under reviewed fee-first CP and standard V3 marginal semantics, not a direct quote): input net after observed contextual fee =997000000 raw USDC; upper WETH out 606569990312141008 raw. Parent Uni marginal returned upper 998118894 (gross −1.881106 USDC; after 5bps historical reference+assumed $0.05 reserve −2.431106); event returned upper998331344 (gross −1.668656; after reference/reserve −2.218656). Under these explicit contexts both surviving rows now conditionally gross excluded. No actual output quote, profit, funding, gas, transaction or current state claim. Further amount-out sweep not justified by this fixed sample.

Pins: base-2026-12-31-weth-depth-fee-context-result.json.gz SHA a3c73583844d4f8e6250bea93e3487a78b636472abb6bac47f72bebcb9106487 rawc8a8b1f203f6639580aa6697af3abc2359b05edbb27fde2cac6afc34fcdce2c2. journal.jsonl.gz SHA c6f7697abf47863a80e462efc3b9554fce53c06198bf072d9c2ca1542e2cdd35 rawa2ccca1f85370064efe1e82887967f53f59a86601cbee4c52412442237a98abc. Separate compressed replay verified. Reproduce offline: node --test monitor/test/weth-depth-fee-context-actual.test.mjs. No further provider.

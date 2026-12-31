# Historical MEV/tape pointer runtime identity (code only)

Single authorized five-read scope at Base 77486951 exact historical hash `0x77586c69cf37d4e95f057d96f39354bafd11830acc39d180f2d3a4a1441130fb`. Frozen declaration SHA `81176acc492c7892cbd18df9fdf4a86a4cdcee2e8587462cf48a90fad56373cd`: chain, canonical historical pre header, exact-hash code for two previously observed concrete pointers, canonical post header; no eth_call, no getter or module dispatch, no new targets. Actual 5/5 completed, canonical recheck matched, no failure, retry or fallback. Start 2026-12-31 07:02:18.417 UTC, stop 07:02:28.662 UTC, 10.245s, minimum measured gap529ms. Provider stopped.

| Pointer | Bytes | Actual Keccak | Public verifier transformed runtime exact raw-byte match |
|---|---:|---|---|
| `0x29f12ce5be3d88b56d245b7f4e969c518f799a4a` |1719|`0xfb10c802d480cf1d35d1878c7dc9b9e12a54b600f66da776991554ff0c2f9657`|yes|
| `0x27d5eb73e7406675f6b0cbd037490ec3dba935a4` |16109|`0x6e8c12f89d5bf6abe6abae4c2e11f3539349a7cb82fac167e183ff046e24c288`|yes|

Exact prior public verifier candidates and selected pinned source checks are sealed separately in `AERO_CL_MEV_TAPE_PUBLIC_REFERENCE.md`. Optional test applies verifier transformations independently and compares raw historical bytes directly, not merely hashes. This establishes the named pointer runtime identity in the historical state; not full compiler/source equivalence, actual MEV priority context, applied fee, tape authorization/behavior, actual input consumption or profitability. No modules invoked, no trading/transaction or current/executable admission. Future fresh event-count-only research can use matched CL Swap event ABI; any later configuration/quote/fee work requires distinct scope and evidence.

Result gzip17,881B/raw53,925B, gzip SHA `394f9a67dce01e7af7bc966ad82080c2484131ff6e2192a928a9488f4143b489`, raw SHA `b191ec99aed58020ad9a14134f4d23e993b4da496cdbc004c323d305caf2192c`. Journal gzip16,940B/raw49,496B, gzip SHA `4013b5f72d40a308072a528fd34b07b2fec98f97d4f7f7df4b39267dfa681e88`, raw SHA `a871fe48ba5b1a1f4eb7e3dad044056e8f7d1973c2bc972ff5022cc2d9f76ead`. Combined actual compressed replay, public preimages exact comparison and fixture tests 9/9 pass 2.611s with optional local source-reference environment. No further provider run.

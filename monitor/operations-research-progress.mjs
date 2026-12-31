// Separate, immutable research checkpoint projection. No RPC, credentials,
// execution, or reclassification of the original 104 triangle observations.
import {open} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {keccak256,Interface} from 'ethers';
import {projectAdditionalArchiveBudget} from './additional-archive-budget.mjs';
import {replay as replayV4Identity,bytes as v4Bytes,journalBytes as v4JournalBytes} from './v4-identity-observation.mjs';
import {PREFIX as V4_FINITE_PREFIX,replay as replayV4Finite,bytes as finiteBytes,journalBytes as finiteJournalBytes} from './v4-quote-study-observation.mjs';
import {V4_QUOTE_ROWS,V4_ASSUMPTIONS} from './v4-quote-study.mjs';
import {PREFIX as V4_EVENT_PREFIX,replay as replayV4Events,bytes as eventBytes,journalBytes as eventJournalBytes} from './v4-event-census.mjs';
import {V4_KEYS} from './v4-identity-state.mjs';
import {PREFIX as AERO_TOKEN_PREFIX,replay as replayAeroToken,bytes as aeroTokenBytes,journalBytes as aeroTokenJournalBytes} from './aero-token-registry-observation.mjs';
import {analyzeMixedDepth,analyzeContextualAeroFirstFee} from './weth-depth-size-ceiling.mjs';
import {BUDGET_RESEARCH_SOURCES,BILLING_ASSUMPTIONS,projectPaperBudget,compareRetrospectiveRanges,compareArchivedShockRangeCosts,DEFAULT_PAPER_POLICY} from './paper-monitor-budget.mjs';

const LIMIT=4*1024*1024;
const DECLARATION_SHA='1901e8a4cdd7055985ea94caccb3e3cedfca371e2e9529a9b942aee479acca06';
// Fixed actual study retained after the independent historical identity gate.
const V4_FINITE_ARCHIVES=Object.freeze([
 {name:'base-2026-12-31-v4-fixed-quote-study-manifest.json',sha:'5b36e4735c57ebe415949203228502e000089f715c53fe140b52960dfb0826b2'},
 {name:'base-2026-12-31-v4-fixed-quote-study-result.json.gz',sha:'714576533eafeca839be4e83c4ae60e95fb3d122572ff6ee98ba276d86ab3592',rawSha:'1031ed1329c5e3bad83cade16cfbfe9ba7964332e77d60727f95e361ac777885'},
 {name:'base-2026-12-31-v4-fixed-quote-study-journal.jsonl.gz',sha:'64e4d0003795eb8c26b0752e77a191bd0a2b864a8c737d127f2765bd96443096',rawSha:'d74413cd0c72e247fccf9f490d3bd24d691913b0948b30365fd39712a48ca665',jsonl:true}
]);
// Only root-reviewed actual archives are admitted here. No synthetic fallback.
const V4_EVENT_ARCHIVES=Object.freeze([
 {name:'base-2026-12-31-v4-event-census-manifest.json',sha:'966ee6c13a785ea827d0bbbed1fddbdf18a105ef8981f32503518caa25f1e2c8'},
 {name:'base-2026-12-31-v4-event-census-result.json.gz',sha:'ac9937aace4a465d1d03eb61a616bb542aea6b935565328145f1bc191575e073',rawSha:'e8b854f6a3204d2a7ebbee1f3f21df7cf2e6ba543cd832d205c10d436aaeca83'},
 {name:'base-2026-12-31-v4-event-census-journal.jsonl.gz',sha:'87f7f7f2c1524121ab19d75949a9f6ec0281bd9d69df4245d1a7cf2181cafec8',rawSha:'6151ad2108e467254d0c536396015286bd46bef64e87c81a3073dd46e0f521ba',jsonl:true}
]);
// Only actual historical archives, pinned after independent replay.
const AERO_TOKEN_ARCHIVES=Object.freeze([
 {name:'base-2026-12-31-aero-token-registry-manifest.json',sha:'2a59a71d3b363e2aeab5682e31a6c2efe6bcbb72163698d66a43de208d0e86b7'},
 {name:'base-2026-12-31-aero-token-registry-result.json.gz',sha:'747dfd237c47e22bf3c9e85abcab958f5c26dbcb7fef28b3ddd8763445388449',rawSha:'0c71b12c1204edc2da95b11f5f82e1718009daad3d26041ebaa88190f5193e3a'},
 {name:'base-2026-12-31-aero-token-registry-journal.jsonl.gz',sha:'440aa11e7da8b7f0bf57831d16bdb5eb80896c4609633c425624cffaedeb3d1d',rawSha:'8a1d2bb956cf1d892b17b7504c2416e0cfc718a524046764c61b89a36af7a0e2',jsonl:true}
]);
export const RESEARCH_ARCHIVES=Object.freeze([
 {name:'base-2026-12-30-size-holdout-declaration.json',sha:DECLARATION_SHA},
 {name:'base-2026-12-30-size-holdout-0-result.json',sha:'b843771ad0553f7705d01fe451749b568b337b07edac841ee196527a335fad7c'},
 {name:'base-2026-12-30-size-holdout-1-alchemy-result.json.gz',sha:'75219a47d448b9dc8dac16cc96cb3825a2a80cb56bbb1f23d312be0bcce14574',rawSha:'e85234310ad9dc0c2b1241164f49dc2294c24dfaf514fd609abed492846ec4fd'},
 {name:'base-2026-12-30-size-holdout-2-alchemy-result.json.gz',sha:'947edcf13d4737c081aca6d18fb70dd8ff27b8a769a729d84e993cd49ab9b42e',rawSha:'7a95a544fbcfa6acf3b7795c948207ccc5ef17b732fecf83ead0247c4af0ebb2'},
 {name:'base-2026-12-31-alchemy-head-sample.json',sha:'b8386ae8fc8051d724384c54536699ff10172e6aea8ac531af3d4031b54f8075'},
 {name:'base-2026-12-30-canonical-log-alchemy-result.json',sha:'f4a3408751c943ff3acbbd15bea770c07cb88538180f5f942281f51256ba0912'},
 {name:'base-2026-12-31-event-quote-result.json',sha:'3769b5622edbe02592c3cbfae4e44ac5ff3227b6be7bed2cc10481b59d02936d'},
 {name:'base-2026-12-31-v3-local-benchmark.json',sha:'ac2e8414d3ee1752ec40d4690f3bc08c816341b98b77f18823407efa69f0087f'},
 {name:'base-2026-12-31-v3-local-state-result.json.gz',sha:'81c6c2cda5d7e8f309ded73d00cbd0d77d026bee0b673b27cd875bd0f4e182c1',rawSha:'a7517f2e2277513bb5c51da663a6864dcd0072d6edf497e3805c9218e27fa886'},
 {name:'base-2026-12-31-v3-local-holdout-result.json',sha:'72fcaf7df74f73bdae37c70b34a6e537b926e370322f79c1b844a525be0aacaa'},
 {name:'base-2026-12-31-v3-state-aggregate-result.json.gz',sha:'a5a453f0334d740a5101bb308910785126293850b731e4f0969ec4238b45a73d',rawSha:'6362084717c789b57b009dc5d0b427ef1bf3370eb9d14c41dc06978ea523cca2'},
 {name:'base-2026-12-31-v3-live-state-trial-result.json.gz',sha:'fb19b30f36f2998c425dbf38b54e5ff992603fde7d2872f636fee9c25e8dcf97',rawSha:'9584db3ab2da19a609576d12efc469e84d9e8c4bae3618c2372ae1d6292077ea'},
 {name:'base-2026-12-31-v3-weth-event-result.json.gz',sha:'429c584942c8352f74a78703711b0cf08bf9cf39c5099dafd9cce89417ea12d4',rawSha:'5b48bc93e3425c51c22ecff49ca8f86192d0777c55634f36b4806ebef718675b'},
 {name:'base-2026-12-31-v3-weth-preflight-result.json.gz',sha:'5ddbfa84865a66dedbec541a58a7e9d50baae60aed47690d9b629d60d88ac533',rawSha:'c567b25b6f073ef2d5e07e1b9a92f4b6a05f39d53af93c98abc4ce578f5136e9'},
 {name:'base-2026-12-31-v3-weth-state-result.json.gz',sha:'8e36ece8eb6660b90f4c0aa1549cc73a39fbc7a791d71942f8e0a3a5769f718b',rawSha:'6543d6ad87d359f37d0174a670f1a812983618dbe78692adfbf94dd2a1b5c07f'},
 {name:'base-2026-12-31-v3-weth-reconciliation.json.gz',sha:'2e3fa8ca516734434ae81aeb5a252895cabf670c25d00ebccb804a61fa75fcfe',rawSha:'3ac84ca0210e654239fbd39135e1c797ecf97bf3becfb37ce9a19beed82e2abb'},
 {name:'base-2026-12-31-v3-header-bloom-weth-reconciliation.json',sha:'0586d50b31155b38546526500f3cead0b30943321afa072233466eea42eb5845'},
 {name:'base-2026-12-31-weth-v3-quoter-result.json.gz',sha:'32edcd5533b42c1386935811e33611855158727b7d4827aa85dd37db7627b1bf',rawSha:'8fde49dbb0d751c7e55538158b03f7c1043dc68dddb14bbdfd2b9c18f8b1a5b8'},
 {name:'base-2026-12-31-weth-v3-quoter-comparison.json',sha:'dfdb0805be3d3d76413b4cec26843fc04b37a2b9887847ee403c6380f5a530f3'},
 {name:'base-2026-12-31-v3-dual-subscription-result.json',sha:'8b41b35a0565fa413fdb64c4eee6e9f3079a5939e8c3f42253812994fac4b778'},
 {name:'base-2026-12-31-v3-dual-exact-logs-result.json.gz',sha:'25dbf74fad463a79c151ec0580be5cecc17c84b79afd29f220c36c2cf1b0daa6',rawSha:'c43acfc8b2c63f01338ba47098314438cd9f8581d7ab72f27cca95b60b5318c6'},
 {name:'base-2026-12-31-v3-dual-exact-logs-comparison.json',sha:'baa2596c8b6da7932a291107479975e5393046cbba60fe1849cf733c35da4e19'},
 {name:'base-2026-12-31-v3-dual-state-preflight-declaration.json',sha:'97602114fe7ab6bc5491afba177e2fb8a24e820c1963036aa6f7aa2ae4b05cd8'},
 {name:'base-2026-12-31-v3-dual-state-preflight-result.json.gz',sha:'dda1ae1eac7d59f1f9c5468d897d06231f54b8b1e4905f335af6e2c5c1ad81ba',rawSha:'85d31bcdf74824bfb9a8cb44fc4481950a7fa4eedf81740173deb97652ffb578'},
 {name:'base-2026-12-31-v3-dual-state-state-result.json.gz',sha:'e93ee89921583c240fe678c6ec9781f8cd3690405409bdb7e5eef58d1c1754d1',rawSha:'e634727e3a5b96318e08f93e508e972f55f5deb79c2e72167aa670e1c5d59c97'},
 {name:'base-2026-12-31-v3-dual-state-reconciliation.json.gz',sha:'380fdd8fdcb9d397ff6edda2492dbb27ce82e89b9bb598496acef66f22660977',rawSha:'db40eabd44ee1e81f0c8d036444ddb0ea005f40dda490ae4490b88548bf48a29'},
 {name:'base-2026-12-31-v3-dual-projection-benchmark-result.json',sha:'a82fc31d37312587a3c8f506fe1ccf2dc72101f4461ddf1cd7b2614aadb534a6'},
 {name:'base-2026-12-31-v3-four-pool-quote-result.json.gz',sha:'45ef076a86743763310f36da9738b5daa731cbdcf7fbdbe02f0a874fa71cecc1',rawSha:'b3a782874471a14fb2b2f375027eac18cdd8512dd24f338e84374aaa96f664a6'},
 {name:'base-2026-12-31-v3-four-pool-quote-local100-parity.json',sha:'ebc6810f4ab421ecb4bc9b8b636519fc0cb76da161d91fec768a0f3a82a73734'},
 {name:'base-2026-12-31-v3-fee500-state-preflight-declaration.json',sha:'f686b33d8bbdc42de4bb77c14014d3621c8bf39d22c543cdc9f67d285ebe7c4d'},
 {name:'base-2026-12-31-v3-fee500-state-preflight-result.json.gz',sha:'3671b039e9b3a6a7ac6ae6ea67fc9b9e2d7f3499077707203ece1fa93bd399f1',rawSha:'67f1efe8eb741033c922489ce01e4cdcb8f4bf817347516e01cb458f77cfc796'},
 {name:'base-2026-12-31-v3-fee500-state-state-result.json.gz',sha:'584838df70b9d518ff3eba5cb2e5d25c14f054f796e9b58bb0579756087191db',rawSha:'81c2bffd870f14a2881159b153159e05e7cd3a4cecb0bea7a6279c5dd42b9d22'},
 {name:'base-2026-12-31-v3-fee500-state-reconciliation.json.gz',sha:'40a474bd965ae5fa137efe5b2425c4dd8e64a25dfdbb8083b3683ec528d08fe8',rawSha:'23436c84d80e2f13b5ce54eba35a82aaaaa4a79c7ef6779ed4193a09dc4fb675'},
 {name:'base-2026-12-31-v3-four-pool-quote-local-v2-parity.json',sha:'dabddc056d0622f5cc814ecb7ff1f10ba830392ed791c14b989168bb6ebb1f66'},
 {name:'base-2026-12-31-v3-12pool-direct-declaration.json',sha:'af83636d8109e799770436468ea322ee1c1668eff31e47dba8fd5669212c423b'},
 {name:'base-2026-12-31-v3-12pool-direct-result.json.gz',sha:'c9eb0fe73571e44efafb952ca6e26ff5ccb4ced19b81c5f1908609889f5f0d69',rawSha:'ba5ad17787147ade9d86b7a183c503d8d233d939ff0de9f440ba214c03c21ab5'},
 {name:'base-2026-12-31-v3-multipool-state-preflight-declaration.json',sha:'10bab92334062c3e315d0de91c6631a119719b0b37267eaf700b70775b5aab44'},
 {name:'base-2026-12-31-v3-multipool-state-state-declaration.json',sha:'74a173a5b0bb4601305bcfc117869ac6a3a2257231b4bee4da44d8a570fdee8a'},
 {name:'base-2026-12-31-v3-multipool-state-preflight-result.json.gz',sha:'7b41ad979db5d821aba23026a97da35765b563f089c7e5434423bab65ef28dfe',rawSha:'67b88906eb1c3198a9d9e08035b9b092a9380e89c175c01e7c143787b6ac5247'},
 {name:'base-2026-12-31-v3-multipool-state-state-result.json.gz',sha:'c77d903f7ce958c528fb8bd20e57fffbb257cee9f487a373b3157c28b6035b3b',rawSha:'3bc396c52e4157a826065276acee43b580361b921a0bd52b87c58a5552aa0c98'},
 {name:'base-2026-12-31-v3-multipool-state-reconciliation.json.gz',sha:'b0b6bf5ff3d7f66a41ee46c8eb760cf88dc8b1930cf3ae28cfc5889d203e037a',rawSha:'10bd8e4d9c6a69a0519b1992cb0b49fc492a40d7ac0fd8f35c6661b4a01ecbbb'},
 {name:'base-2026-12-31-v3-12pool-local-v3-parity.json.gz',sha:'fe629839e678adf61220d2c752f288c4a3a0df39236fcfce4654b0c2baaf0c7c',rawSha:'644400164c793132e0495c96c0a7b101d768f2cf82c9d614d15bdd9339c6a56c'},
 {name:'base-2026-12-31-cross-family-quote-declaration.json',sha:'39bf23ce255f65d33b6094e7a8111f2d9b57f6288450b864c767f56fc3215029'},
 {name:'base-2026-12-31-cross-family-quote-result.json.gz',sha:'e61b5626d74becc21921053fc5c781dbd59a568a71c983852d82b2ec69227719',rawSha:'1c9f5c6bae5b6ef710b12e6eaf08151ed583028d46df5ae1c76534b1203e4116'},
 {name:'base-2026-12-31-v3-twelve-prepared-benchmark-declaration.json',sha:'ac0b3304b21500a5adb165f1a7115321f8a318e9cd94251eaa73b33e45cca16b'},
 {name:'base-2026-12-31-v3-twelve-prepared-benchmark-result.json',sha:'2e8e502aa7a431604862ae3670a9ddc30efdfa714baae929f7ff80db8a9189b6'},
 {name:'base-2026-12-31-v3-12pool-spot-bound.json.gz',sha:'08fd6971dc2a3de5c4a130c16fa8eaaf1108d4c860dbe914fddecd4795e0ec5c',rawSha:'f390520b8612b640d00d2ab90bddb2c25b7a338efc9a4c13641f887b458be892'},
 {name:'base-2026-12-31-eurc-stable-cross-venue-declaration.json',sha:'810879b6c09abcb2526370dc343e746a179a7ea34d2e2ca0e2121f79df090065'},
 {name:'base-2026-12-31-eurc-stable-cross-venue-result.json.gz',sha:'2ad7c8ec67369f12217b780bd347da3e69ebe5b4797ebc4a2363c6257f305840',rawSha:'807c96f59970444b22a95318f5d412daf613afd9235121d72089112fbd4d259a'},
 {name:'base-2026-12-31-v3-screened-benchmark-declaration.json',sha:'ec61a1b645a76d759e1af15c2016805514c6e7c1965f24a049082293aa3b7e5b'},
 {name:'base-2026-12-31-v3-screened-benchmark-result.json',sha:'61286651ac948bafc9c24ba38a3443eac6f0580c1e82950f3abd539df27030db'},
 {name:'base-2026-12-31-v3-temporal-spot-aggregate-declaration.json',sha:'7e361cc513c44e07875a2d3c8c2e9d5f721483a3a55a012676d84e404a220434'},
 {name:'base-2026-12-31-v3-temporal-spot-aggregate-result.json.gz',sha:'5c5ff87b01f28ece32cb8f65f0c5e32ff9afb70279e9af8245a418f6e7085e79',rawSha:'a7c28207d5ed4da3ae7efbeb8089467b4d312e5abc10a1d850aed8c96ee3266e'},
 {name:'base-2026-12-31-v3-temporal-spot-bound-v1.json.gz',sha:'668f58a82a494b5d9f5dffa9591e224c2fa9c7b38a23f0d2b04ba858c8aaab6e',rawSha:'eed24e2c2c789a32b7a6eff5c475c0ef592041a15c8d1a6dec714127d6ecdd61'},
 {name:'base-2026-12-31-v3-cost-ceiling-plan.json',sha:'72b3e5c1f28d3db24874d9c4c41093ca5e47dc465a777c0297c3b1ad1ef97311'},
 {name:'base-2026-12-31-v3-cost-ceiling-result.json.gz',sha:'ab4e7aef6cfcc5148f82c91fa2f9450c10f06a012ef105de662ccf69bdfdef39',rawSha:'b64fcae837c134906c00989f82f7389a04dcd6c8359af93144e395b92a3f9af3'},
 {name:'base-2026-12-31-v3-temporal-direct-followup-manifest.json',sha:'c7e596bf40a271e372971d70993dab923f9252073c295a5b85720bad00e900c7'},
 {name:'base-2026-12-31-v3-temporal-direct-followup-result.json.gz',sha:'1135ecf6a99604a6aa23124e3a81270cd0c560f9b984ec990992893e3b50cfb1',rawSha:'6a6a7d163e22dee0397ada4b2dd9d4bb6b811d0268da8c0cf2c53d4807255b9a'},
 {name:'base-2026-12-31-v3-temporal-direct-followup-journal.jsonl.gz',sha:'2c4d11fded235a7af717efd48aa736110b3a060a19335fa4d94afd0ae6e9c00e',rawSha:'0c6ffd3261b177a2ee5945fae137589e8ae62eb30494a721931b41714376de9d',jsonl:true},
 {name:'base-2026-12-31-aero-new-registry-discovery-declaration.json',sha:'447d232d0c391cd94f3d572a3364a7b0af59b2f5e1a89403c88d020b40d5f733'},
 {name:'base-2026-12-31-aero-new-registry-discovery-result.json.gz',sha:'8a919f487dc6021e474d449011286cf03232308dd6cd288de5104af37ea11a62',rawSha:'c0c6e7da9eebda4656e9bdd7c1164251be80842a4aa40ace0eebf8bab16dfaf7'},
 {name:'base-2026-12-31-aero-new-registry-discovery-journal.jsonl.gz',sha:'72afecb8c045c8a92b194c4a4aa7caad41c17e0c260dcbab4e4f5e70c9ec0290',rawSha:'4440d9d139c53591bd18f1916558537c1f750590c53b8c2885145c114d714c25',jsonl:true},
 {name:'base-2026-12-31-direct-evidence-ledger-plan.json',sha:'3e166ab1a2ab5b210ee853f9181189aa496362cbff794121de42ca13a25165b8'},
 {name:'base-2026-12-31-direct-evidence-ledger-result.json.gz',sha:'e1f825c0f4eed594cd6cb9f910aa3c65c27c024bc89f566c3e4dc476664abf25',rawSha:'d0dc2f0291cad0e8c4db410ed62e3a660c4b3de6ea4a2d77ea52b4710f267bf2'},
 {name:'base-2026-12-31-cross-family-temporal-quote-result.json.gz',sha:'3ab04d2a862cc2e3af858f80ecd50474481a30f80aa4d8f5a992c44a98b1bfcf',rawSha:'e92b1ef66eeb154c5aeef5803d1e5ce09f90530d2a7ba3a2b252a9c22866096c'},
 {name:'base-2026-12-31-aero-basic-identity-stage-b-manifest.json',sha:'2dd1c9045f9e6629c61f4ac5433ef26c7566572b38e77594db8ee9ec5bcc6e38'},
 {name:'base-2026-12-31-aero-basic-identity-stage-b-result.json.gz',sha:'c11ce25f0d60acb4c668affe3b451f1cdb9618e0dabee78d1beac546bca59cf4',rawSha:'e84fa4e8fdfd3a7042462971da096eefca68e8bd09a91bc33d93a598a7247f6f'},
 {name:'base-2026-12-31-aero-basic-identity-stage-b-journal.jsonl.gz',sha:'0f34e69164c4eea9120e97a1991f6fab7c43974b1fab012ed5c0ec88f3d39996',rawSha:'5216c4fe181f870975be902af9ea4cf035fa1f25d00510bea222b408473f8d34',jsonl:true},
 {name:'base-2026-12-31-v3-shock-stream-declaration.json',sha:'c0706dc385245eb4759360c633696be5f6e6b68a47e29aed63fa787fda115d47'},
 {name:'base-2026-12-31-v3-shock-stream-result.json.gz',sha:'9b1645f4d579440614d7c0fc5f64c198ccd9f660b61e718bd8c590a92ff0191c',rawSha:'a6fef8b8750ec31044fb9a896368bbf6a222d1f015f726f27e275b0fcd77c020',rawLength:4298230},
 {name:'base-2026-12-31-v3-shock-exact-declaration.json',sha:'5dbe765a4f6fc416eb49d56515edce9334401e1025983c6affba3cd89a22548a'},
 {name:'base-2026-12-31-v3-shock-exact-result.json.gz',sha:'31aba052e774c0220e326185c6f6a977858f20365c017fe0c230f043604d12c1',rawSha:'67b2e02fe7fa628348e7b796c9d72e19eaa148b5613d9ed4b10764ad9cc7f7b7'},
 {name:'base-2026-12-31-v3-shock-exact-journal.jsonl.gz',sha:'fece7582597a6ce1931e4cb845e41d543ec5f85be4e250b98ac99342bfe61b83',rawSha:'a0ff6584fbd1002eb440494579628a4f6d954cf74fd4dbc2edc6e8a737e38afd',jsonl:true},
 {name:'base-2026-12-31-v3-shock-direct-manifest.json',sha:'82b27353f73d742875555d76db8d33489f5b52046ea2a58ce2709a692315c942'},
 {name:'base-2026-12-31-v3-shock-direct-result.json.gz',sha:'5fa025c93fd8003adc7ff10ab90eb125560acd3e32e699cfa79cbd33caf09f6a',rawSha:'0b4a7ae347b7f8a61ae6e95e3b7cfc6d5b20640c4f86f2822768d175aefb4394'},
 {name:'base-2026-12-31-v3-shock-direct-journal.jsonl.gz',sha:'9d90e43cdb302b484a27162f40ec9537e9e2af1072cadb71421e89e229b64a19',rawSha:'3a35bed80e065b8989893a9c1eccf9329c2141a457f16d82bfe05ee88a7fa77e',jsonl:true},
 {name:'base-2026-12-31-aero-cbbtc-cross-venue-plan.json',sha:'767ec0414b570c49faed3f50217b4c7f8a7ab2e07f4ccfa38b9e22aabc68ea36'},
 {name:'base-2026-12-31-aero-cbbtc-cross-venue-manifest.json',sha:'3783355a615f15176e1e6f9fbe7af56aec1bdc8c9037f0968382e355f4837635'},
 {name:'base-2026-12-31-aero-cbbtc-cross-venue-result.json.gz',sha:'131cf8e4bb24c1086b694c8788f41d92bc30547e3043cc47396ead59f7c12b12',rawSha:'17559c1382cb05329239ba9c32f5dbaaf9227881036829a3c9b6440487547990'},
 {name:'base-2026-12-31-aero-cbbtc-cross-venue-journal.jsonl.gz',sha:'57e3d83a31588e8e413569a9b133b368c7152e934a9127af6cfdce504c6e4b7c',rawSha:'e7a0a058a768ce52dfbcff8abeaa12b61c0bfbb49b6171119ccb22593f1e862f',jsonl:true},
 {name:'base-2026-12-31-cross-family-temporal-stream-result.json.gz',sha:'709a3275666f7573f057cd498277535992eee194554babea7b94688a5c4e3637',rawSha:'70b271b9fac99ab3060847394cc94f01a69b24ab62934feef178acda1beb74f6'},
 {name:'base-2026-12-31-v3-shock-transaction-receipts-declaration.json',sha:'68a1f6d6bc027489be23d7975ac3806fc6f03081186ea5bb13799758cee70978'},
 {name:'base-2026-12-31-v3-shock-transaction-receipts-result.json.gz',sha:'3f0716ca1317ed9321f8ce379ea05d8192e571e7acaa93984b3468520111c147',rawSha:'57a4d6c2aa6646750e6fe0e551145fb81311433570a8204355196906367678a6'},
 {name:'base-2026-12-31-v3-shock-transaction-receipts-journal.jsonl.gz',sha:'1255e915bf0813e8795ea6195346a5597b48c73042c7a817778430f3cf31e2e1',rawSha:'2b93fec0f6f6e58797f127fb03ba30dd3191fa1ab549c76e507456edd118acd4',jsonl:true},
 {name:'base-2026-12-31-v3-shock-receipt-supplement.json',sha:'157190cbeffc0750ddb6608e5df96783a55a441075e00ad678ce65bb0a7523c4'},
 {name:'base-2026-12-31-v3-shock-receipt-root-declaration.json',sha:'39b57d28992728cc74af2352ea18a445f5639693e4bafed7d4fd9ac24ca0df04'},
 {name:'base-2026-12-31-v3-shock-receipt-root-runner-manifest.json',sha:'013e70b1e83b596840e7dfd6d153717c99ce187a3e555466aab754270263c21e'},
 {name:'base-2026-12-31-v3-shock-receipt-root-result.json.gz',sha:'1b50ab80ca96d740fdbf7dbd52143a5b9e57d9b296962853807cf5329437218d',rawSha:'7647ec0fb387f9557460fd4944dd2961c30a655f79b45e2d83fc550f9f3bb21b'},
 {name:'base-2026-12-31-v3-shock-receipt-root-journal.jsonl.gz',sha:'b0d4808140be32e55827e5d2843f05fcb9996aedcbdff4bb78c0063ca31a3fcb',rawSha:'2ded427feedcb0b719fa5791ac91d2d16eee84e7f264c87692317a88bc113c80',jsonl:true},
 {name:'base-2026-12-31-v3-shock-range-parity-declaration.json',sha:'0502cd1a25578e1405e57954ef5ecebbf2b5eaf06a8efeb7d1ec0c98d9bf750b'},
 {name:'base-2026-12-31-v3-shock-range-parity-result.json.gz',sha:'f4124055f5820f9e10d36e3c7f4f313c0fbf1e15ac5f904959505409f39204c7',rawSha:'9bf2cda087443508b79c31371d69c0ce615c6e39ef7dc6f3ef706858b57df362'},
 {name:'base-2026-12-31-v3-shock-range-parity-journal.jsonl.gz',sha:'d5bc415d75a4109213563761df359a1948f745f56ffa945cbedee379d3f10513',rawSha:'68a548f0279bc09003abff2f0d07a1d7f9cf4f8f9e09125096798ac79967a025',jsonl:true},
 {name:'base-2026-12-31-curve-ng-stage-b2-declaration.json',sha:'1a306b69ea7fd1f050c5ebc06b8ad71f64c17033494b95d94c437545e0d4c343'},
 {name:'base-2026-12-31-curve-ng-stage-b2-runner-declaration.json',sha:'b540f1176182f79773f870c26ced8b56b35696914ca438ccbd32360d703f949b'},
 {name:'base-2026-12-31-curve-ng-stage-b2-result.json.gz',sha:'a77a98f0d48e710433829d7630fece864bb120d50aaeb883962dc0c4ac77859a',rawSha:'8365a41e814be989fdb2df1b31c3840f1b5aa4800f9bba32fbed4d3f45a4513a'},
 {name:'base-2026-12-31-curve-ng-stage-b2-journal.jsonl.gz',sha:'007bea07eecf8f17822a6165be70537e1f3e5630e968b73f942ebcffaa7ed9d3',rawSha:'a94f0d03e34d611b2014f2abc48432e1a560abac219047362882c1a610d46c17',jsonl:true},
 {name:'base-2026-12-31-curve-ng-holding-cap.json',sha:'4da2bdadd6c9d98bac856be34b252ae6da157febc36c3ca28f144d1476d247ca'},
 {name:'base-2026-12-31-curve-ng-standard-pool-source-reference.json',sha:'55d079fdf0dc9fd5153142ca3b5ff187d40aa196cc5623f6d10a48b73abce0e0'},
 {name:'base-2026-12-31-v3-shock-spot-boundary-proposal.json',sha:'7856e087cd82f35b33c7c70140903ab68df16a455b49828aa66369399fefcd98'},
 {name:'base-2026-12-31-v3-shock-sourcify-provenance.json',sha:'ddda0526497155889f11f8e55836d480136c6a777a437c6526e5db9cbe2ccd90'},
 {name:'base-2026-12-31-v3-shock-spot-endpoint-manifest.json',sha:'f519fac7dcdd9a561327e8ac796a3aa7eb0ef525a36ceb536f8afdf3e41cd5a4'},
 {name:'base-2026-12-31-v3-shock-spot-endpoint-result.json.gz',sha:'45dd939e3942f671abe5940cedc0868f8f24f2625127e3eaebb43360fdc690a6',rawSha:'1361a23d0afe6a020f4df2c8222999168129617ed8dd8a4a6f864e2775702421'},
 {name:'base-2026-12-31-v3-shock-spot-endpoint-journal.jsonl.gz',sha:'95f76a47b241e1fa08be053078cfe5914a564a5d3420cd1fe3140652f9daa15a',rawSha:'1fe7ed51d7774f0dca350ac4a8bed6329c075f2a1fdec111809d3960343607da',jsonl:true},
 {name:'base-2026-12-31-v3-flow-stratified-spot-declaration.json',sha:'0ae70371df46e3b90f82e1b65b4c154a16484fa2c53d20c7f840f7571810c3a3'},
 {name:'base-2026-12-31-v3-flow-stratified-spot-result.json.gz',sha:'85f6d6f1fb95a473c2a2faf58a458dc370b891afa3b09c2fa67bee03790107ba',rawSha:'76a3f647bd8574dfc6e458507dfcc7a138e5b2929ad7c3a37683998d0adca7a3'},
 {name:'base-2026-12-31-v3-flow-stratified-spot-journal.jsonl.gz',sha:'a46769e651baf9d9e9da3e32f48ad9666b070368cbecac5f3370341a1a29caa5',rawSha:'41e6c2417d981883128cd61454cffa07fb33ed13183fe522a344c0c568b22528',jsonl:true},
 {name:'base-2026-12-31-v3-flow-direct-followup-manifest.json',sha:'84dceb558877959c6df0d4aa899428c5b84ba68bd2ba0477634944cd87d39763'},
 {name:'base-2026-12-31-v3-flow-direct-followup-result.json.gz',sha:'550d4e140dfb58308d81b7fb3fafe4d65164e2f790ee7820d314cf3fb12b4409',rawSha:'eddb3057f7399efa6eacda425a89b8e9290d29d40b23fadc6df4374f7252ec41'},
 {name:'base-2026-12-31-v3-flow-direct-followup-journal.jsonl.gz',sha:'f3339358588f1dc8bfbaa945b3a0c12b8896ad387863ea7b1e3c0452d8008ddf',rawSha:'fa488794cc0224fe87e9ce5337013f1cb3c6ef7093bb9b455df33a515d8200c9',jsonl:true}
,
 {name:'base-2026-12-31-curve-ng-registry-continuation-declaration.json',sha:'7f650d1ea2e35d05eecde6667e947f6a837e93d9fa734272b0a0ac2851efeca3'},
 {name:'base-2026-12-31-curve-ng-registry-continuation-runner-declaration.json',sha:'c60e4c0c4322d63258cac114c7e273cb12b97466c6335ade1cd452b3e323a5e7'},
 {name:'base-2026-12-31-curve-ng-registry-continuation-result.json.gz',sha:'32d16f9b680da1ff8c3a275210ef2158371583d84f387c8a440ec2d53609f13b',rawSha:'8baab75992ac4fb091cc0404ebfa8ddfec784f4a7b0281430d14395087746086'},
 {name:'base-2026-12-31-curve-ng-registry-continuation-journal.jsonl.gz',sha:'59f238af1eb37e9fd663f0214a22f1c8a02bcee65923dc41139ba420379b8dcd',rawSha:'c10fa420c546b0817d0f3247162898d1ed70c95d8502a2043a192a0109c10eef',jsonl:true},
 {name:'base-2026-12-31-curve-ng-continuation-holdings-declaration.json',sha:'8900848ae134ab0bd43e4a3fbee6c406d65968a20fb89a74ac06bcd3c65f4ab3'},
 {name:'base-2026-12-31-curve-ng-continuation-holdings-runner-declaration.json',sha:'cd83088c5a4a57bd11b86e91359bb93d91eb0c70d269c46f3eeaf23a053d7254'},
 {name:'base-2026-12-31-curve-ng-continuation-holdings-result.json.gz',sha:'adb2f521c88c046bf4ce81890e923370186e202004f94fd90a9f6ea9f3c57dbb',rawSha:'acdf4f2d907c8d6fc80f39e483b3c2fabe0246af480897695d50fd62a2c243af'},
 {name:'base-2026-12-31-curve-ng-continuation-holdings-journal.jsonl.gz',sha:'4cbee93e0404ef73f9f89ad228454f438d48ca8b764ded6a3871a6dc664e8c0e',rawSha:'7100164479a46684d86f204b9ab3b83ea9906ae78820a9f4885cb6dced5b9767',jsonl:true},
 {name:'base-2026-12-31-curve-legacy-4pool-declaration.json',sha:'8c2a6505745b7a1f2dababf153fa4680fd416ad2ac20d32e2693c5ee3e5d3c09'},
 {name:'base-2026-12-31-curve-legacy-4pool-result.json.gz',sha:'360b112dece16fecbda5113e8a666c93dfa51bbc44a465ffe82c636cbf09bd1d',rawSha:'f20b11abb757df8dca9310c19cb946c9d9f414000f92ab3760b3f319517cffea'},
 {name:'base-2026-12-31-curve-legacy-4pool-journal.jsonl.gz',sha:'393b24581d920c2f6bacff583e854bd8f411d5b794d162bb6aad82d7cb4f87da',rawSha:'ae4a3450f1fcaafe46527a93b2b8fd0e5e576671ca8edd989077bcb2ccba65f3',jsonl:true},
 {name:'base-2026-12-31-curve-legacy-4pool-source-reference.json',sha:'364e8173ef13656f0ec2f7659c183300f56c519781cd14115c8cc824d98a1dec'},
 {name:'base-2026-12-31-curve-legacy-4pool-compare-manifest.json',sha:'af3c997a9670d4c8362988a2a470f1e6760ff3057071ec7ff216f5b8796500aa'},
 {name:'base-2026-12-31-curve-legacy-4pool-compare-result.json.gz',sha:'aa1dd0972aa24e12c8b95d21c37e977f68f16b0c76cffefd283cb6955fea06b2',rawSha:'55ea9e59156ecad7dd2109104ca6ce361de3d9740e3fa749918bb34e254879b7'},
 {name:'base-2026-12-31-curve-legacy-4pool-compare-journal.jsonl.gz',sha:'6860d1772432587c275a770ac461025f740ca45a8a8a086a78883bb53ee220b9',rawSha:'9e7d7fda5e90ce6c86c0db4f08737fbfd546a040e9beec4dd97bd9dbe7db9027',jsonl:true},
 {name:'base-2026-12-31-v3-first-view-resource-triage.json.gz',sha:'cdc67ad3481432a2c1f0e94a4bb5bad24b087e30fb18f98191634dea1a7ca7c6',rawSha:'7bd837f474359d9afb7b6fe3978afa03ead4806f8d4b7f3b57a8af44cb284aab'},
 {name:'base-2026-12-31-additional-archive-budget-manifest.json',sha:'5904c5a8576801faf99fb675385a675fb60c79a6e2a3f037672adeb6806babdb'},
 {name:'base-2026-12-31-additional-archive-budget-result.json',sha:'c5f1fa5278ca3d341154c5d7138dae7b18d6007dd5ce5dd8bcc6ffc631c3a362'},
 {name:'base-2026-12-31-aero-new-cl-qualification-result.json.gz',sha:'230f189e248f6b090df42e7732bcdfb43d673e382217bcea5ee464bd2faf191f',rawSha:'aaf5586fd76b07a3abeae57b7b8f2f4913de95a0d3fed918efd020a398142011'},
 {name:'base-2026-12-31-aero-new-cl-qualification-journal.jsonl.gz',sha:'9f5677933400e05390add1c8a426b889ed6c983c97cac4cf0cd78f7661340843',rawSha:'c4048c655c70898e9e6b612373efdcf05e54806bb3db6dbe3e884d6675fa6054',jsonl:true},
 {name:'base-2026-12-31-curve-ng-registry-discovery-result.json.gz',sha:'585463739966a0e4aa3ca872f728174761bbad4cd6d4943a04bbf26ebd72eec8',rawSha:'fb32752b92267ab08b14e7fab7cfa20831c6f4bd0ab0ad22c389c4468b82987d'},
 {name:'base-2026-12-31-curve-ng-registry-discovery-journal.jsonl.gz',sha:'f3a0d37aaebc163f0ceeb9e0eb0596b0420be20d67bc7668883295217c50c4ba',rawSha:'30d74de03dfc1a172be0f76d2bf8886ba3302204a20adbd67225bc41f1bc304e',jsonl:true},
 {name:'base-2026-12-31-curve-ng-stage-b1-result.json.gz',sha:'91ee579525826058a44032e312f8ca59e22fae6cdc40ad74d0f556c310e042d0',rawSha:'cd62b9282f8e31b74d41deb332f115f231900600820bc32cfac3541c5b99bc11'},
 {name:'base-2026-12-31-curve-ng-stage-b1-journal.jsonl.gz',sha:'f904ab18aa07d1529467b41ab97f6375861ff37aaa61b17a7004b200a6a383ae',rawSha:'5e239f4c808330eea70c90261c28aadcd2f03a09c7d2bb00079ebeb49a10164a',jsonl:true},
 {name:'base-2026-12-31-weth-depth-shock-declaration.json',sha:'3f9c306483735b0b936bf2cfb0f9dc8f3e9e1671c2ba26f1b23e4beeaf6d37ff'},
 {name:'base-2026-12-31-weth-depth-shock-runner-manifest.json',sha:'06b9e2c08e2432f97875c4e16d600773a2ab0cd84d7929b68f3ffce34dfe978b'},
 {name:'base-2026-12-31-weth-depth-shock-result.json.gz',sha:'e3c78574bff1618ea96e2e005db3ae862faa4bf1707bf4731f70900d58c4ec6a',rawSha:'1866d4cd5dac1e71cac988f0cb8e49fc9366ce53e184a4674513a2176c45ed31'},
 {name:'base-2026-12-31-weth-depth-shock-journal.jsonl.gz',sha:'a10e39400f8033e88d4ee806bb115fd3ac3859ed9e3656ec0830e55c045add32',rawSha:'5ff5e813b803e06dce2f72c79def597af77d7f9b693be722dc15b8223c0be496',jsonl:true},
 {name:'base-2026-12-31-weth-depth-size-ceiling-result.json',sha:'31e72e1d0aa7cf70dba1c4780f0d81091b8688dcda5bb92ee48a50495d91626d'},
 {name:'base-2026-12-31-weth-depth-fee-context-declaration.json',sha:'842400cd1fd60d842a34ceace3ea2f80cd5676b183a1b3fe59b123cefdd48748'},
 {name:'base-2026-12-31-weth-depth-fee-context-runner-manifest.json',sha:'2e7aae05534a1d6d2d0e8eae27a08068771913eb117f2c52d9267d3904ec406e'},
 {name:'base-2026-12-31-weth-depth-fee-context-result.json.gz',sha:'a3c73583844d4f8e6250bea93e3487a78b636472abb6bac47f72bebcb9106487',rawSha:'c8a8b1f203f6639580aa6697af3abc2359b05edbb27fde2cac6afc34fcdce2c2'},
 {name:'base-2026-12-31-weth-depth-fee-context-journal.jsonl.gz',sha:'c6f7697abf47863a80e462efc3b9554fce53c06198bf072d9c2ca1542e2cdd35',rawSha:'a2ccca1f85370064efe1e82887967f53f59a86601cbee4c52412442237a98abc',jsonl:true},
 {name:'base-2026-12-31-weth-depth-context-ceiling-result.json',sha:'79ec9c0d357643d9eab1d264151304ea42c71ddd26bb776a0fdd65ea8f6ee915'},
 {name:'base-2026-12-31-aero-new-cl-qualification-declaration.json',sha:'3b71bba1ce5dfdbb71bc58ed3d64c9dee91b4a107e3ab74db427eb62320222d6'},
 {name:'base-2026-12-31-aero-new-cl-source-reference.json',sha:'277185d59711840b5bca57ef53497f7bcd91052c1bae728f20dc114df1edd245'},
 {name:'base-2026-12-31-aero-cl-spacing1-holdings-declaration.json',sha:'2802844403c8e47a09364baa3d806db6feaddc6841ebd09293b5d96d605beff1'},
 {name:'base-2026-12-31-aero-cl-spacing1-holdings-result.json.gz',sha:'4e732e3b5632091471428c004d95fe5cc73c43c66eb4937a44efc12718a152e8',rawSha:'a3e5f5a98ab00450193b846228be13cd6f3580e0db436bcf23c241635bebc6bd'},
 {name:'base-2026-12-31-aero-cl-spacing1-holdings-journal.jsonl.gz',sha:'3818d32cd606cfe81e1d93790211e78543a4d4e860a48800d5038c971363670d',rawSha:'96eba35659fcbf611cc10fbf5cdc1de5bf7f5478e95f3e3b08a349b0b4092e78',jsonl:true},
 {name:'base-2026-12-31-weth-prospective-range-declaration.json',sha:'c1397fdb9769a8d8597fcd6aa8ab96c33d4d62d0fdc72284276fe39e2bc6e812'},
 {name:'base-2026-12-31-weth-prospective-range-runner-manifest.json',sha:'e2e4d8b99b4362cce720ff3e4adcc6ab62593a589a45dc6b1d8777dc561de4dd'},
 {name:'base-2026-12-31-weth-prospective-range-result.json.gz',sha:'24a8055a646f219c00fbfe72f756dc7dc4258cd91f22a8ba30b8acfe025d4b82',rawSha:'1f523174ef3060b44f99bd6abe826e8d07b31dd07b4fd3375810c433445541e7'},
 {name:'base-2026-12-31-weth-prospective-range-journal.jsonl.gz',sha:'822d84cd2118704b389655349c6f5d6772609d9ef5620032f2960fd9a4663769',rawSha:'5be9095c3c221ad16f1d846b227c887c0aed9cc328a2af5ca18f2966f4356f9c',jsonl:true},
 {name:'base-2026-12-31-weth-prospective-spot-declaration.json',sha:'f098a23676ed07178b97d776e30cfadaaa9f32357f36aef0546bb5593fb2d4ec'},
 {name:'base-2026-12-31-weth-prospective-spot-manifest.json',sha:'df4ab9f18edd2bee64d111b3ff6a1ee11c1fac64090c1db8492aa623fbe88427'},
 {name:'base-2026-12-31-weth-prospective-spot-result.json.gz',sha:'949d370210d54d37b5da31efec60ac10bc1b9315eb634df0d141a34bdb6ebeb5',rawSha:'6009308ad6f7722f539f584ac73c4ff3bcf73681604fce2e858b45b3b4cf9787'},
 {name:'base-2026-12-31-weth-prospective-spot-journal.jsonl.gz',sha:'5d823ff01ca0588f6e3641b444b1981572b8cdaf9ca664b4925d3c9d38192141',rawSha:'e34b04392f5581ff2063908c934d54cc99646439dd2ad710d680695f61be4af0',jsonl:true},
 {name:'base-2026-12-31-aero-cl-linked-library-hook-source.json',sha:'f13493f735a4e345b1d75525c0dcafcd1d166a4402f6dc598ac521a4a822a5ca'},
 {name:'base-2026-12-31-aero-cl-spacing1-hook-config-declaration.json',sha:'49c29f173753d04b35dfa362d40873c5d996640fb56a3c4c67bc05b7b4c9faf7'},
 {name:'base-2026-12-31-aero-cl-spacing1-hook-config-result.json.gz',sha:'efb7e1e1ed860334cbdcf3434f2ef1d3c1b76471a9d5b3029e73779233fa48d8',rawSha:'c481fca81b8252aa21610125a97d22add92e2c468a7590e1574dda06ab6cc2ac'},
 {name:'base-2026-12-31-aero-cl-spacing1-hook-config-journal.jsonl.gz',sha:'0c48e1b237afef44e659d2d6620f81ab7faa9c7bad79b5690c602a355d8c3ff5',rawSha:'c2ed24ab366e2aefcfe7bc3041c8274fc1a62d3049e2ee62c3b15f47569df302',jsonl:true}
 ,{name:"base-2026-12-31-v3-first-boundary-ceiling.json.gz",sha:"aa9e1c1c3bf81a2d0469500e9dee56edb877da08b75e9ef4fdd204b7fd3de2d1",rawSha:"580c0ad34fa2d9354c4636383ffcc0166a84679933e99262c5622f026b0b9d9c"}

 ,{name:'base-2026-12-31-stable-cl-prospective-range-declaration.json',sha:'2bded7185bb82c9e960fc359db897f06060b6eca29dc625257a37f5ef818ded5'},
 {name:'base-2026-12-31-stable-cl-prospective-range-runner-manifest.json',sha:'54f347c9d7bd332c7b79fe1b650532b6dc6b9f6aced3b115a10de5c7cd2971a1'},
 {name:'base-2026-12-31-stable-cl-prospective-range-result.json.gz',sha:'de2df875dea9565bd648c23743d71e2feb2ec2336d5377dba305cdc7ffb79476',rawSha:'9fbb8b5efb20a3d2a80e0017779fa0d0d0e0c2b74e6ff53a93250beb80c9aa13'},
 {name:'base-2026-12-31-stable-cl-prospective-range-journal.jsonl.gz',sha:'c9fb6904d8ee6b7bb188243d0c82496ae725dafa88c76211fd0e311e1f905398',rawSha:'aa47f97dcce10303c49537d0b2ba01193efcc3110ecb8b03694fb1a227ca1078',jsonl:true},
 {name:'base-2026-12-31-v4-hookless-identity-manifest.json',sha:'67b11365bcd318d7241941fcad2ca499e21912ad10c04a90039224ddf3b72bf6'},
 {name:'base-2026-12-31-v4-hookless-identity-result.json.gz',sha:'ba952a3977931d2cdc773c96c1831c2402d05da79f59153f0fa87d0778e7bc9f',rawSha:'df6e647121b38f9237b3aa8d6ec837fb889a686684f2000b3a394b47ed16789a'},
 {name:'base-2026-12-31-v4-hookless-identity-journal.jsonl.gz',sha:'3d0e716d07be3fe65e4b326572ed41cc300d95fd6147a82b5f9e309651ea2819',rawSha:'0fb0b44718b066e1acb3c6fd7cebd93f2cdf70142f359f807bb0453d6f3722c5',jsonl:true},
 ...V4_FINITE_ARCHIVES,
 ...V4_EVENT_ARCHIVES,
 ...AERO_TOKEN_ARCHIVES
].map(Object.freeze));
const sha=b=>createHash('sha256').update(b).digest('hex');
const requireEvidence=(ok)=>{if(!ok)throw Error('Research progress evidence invalid or unavailable');};
const uint=x=>typeof x==='string'&&/^(?:0|[1-9]\d{0,77})$/.test(x);
const address=x=>typeof x==='string'&&/^0x[a-fA-F0-9]{40}$/.test(x);
const hash=x=>typeof x==='string'&&/^0x[a-f0-9]{64}$/.test(x);
const nonnegative=x=>Number.isSafeInteger(x)&&x>=0;
const iso=x=>typeof x==='string'&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString()===x;
const sameBlock=(a,b)=>a&&b&&a.number===b.number&&a.hash===b.hash&&a.timestamp===b.timestamp;
const percent=(values,p)=>[...values].sort((a,b)=>a-b)[Math.ceil(values.length*p)-1];
async function readArchive(source){
 const fd=await open(new URL('../docs/evidence/'+source.name,import.meta.url),'r');
 try{
  const st=await fd.stat();requireEvidence(st.isFile()&&st.size<=LIMIT);
  const bytes=Buffer.alloc(LIMIT+1);let size=0;
  while(size<bytes.length){
   const r=await fd.read(bytes,size,bytes.length-size,null);
   if(!r.bytesRead)break;
   size+=r.bytesRead;
  }
  requireEvidence(size<=LIMIT);return bytes.subarray(0,size);
 }finally{await fd.close();}
}
function parseArchive(bytes,source){
 requireEvidence(Buffer.isBuffer(bytes)&&bytes.length<=LIMIT&&sha(bytes)===source.sha);
 const rawLimit=source.rawLength??LIMIT;
 const raw=source.rawSha?gunzipSync(bytes,{maxOutputLength:rawLimit}):bytes;
 requireEvidence(raw.length<=rawLimit&&(!source.rawLength||raw.length===source.rawLength)&&(!source.rawSha||sha(raw)===source.rawSha));
 const decoded=raw.toString('utf8');
 if(source.jsonl){
  // An explicitly hash-pinned empty event journal is an acquisition failure, not a zero-event census.
  if([V4_EVENT_PREFIX,AERO_TOKEN_PREFIX].some(p=>source.name===p+'journal.jsonl.gz')&&decoded===''&&source.rawSha===sha(Buffer.alloc(0)))return [];
  requireEvidence(decoded.endsWith('\n'));return decoded.slice(0,-1).split('\n').map(line=>JSON.parse(line));
 }
 return JSON.parse(decoded);
}
const rowKey=(asset,amount,buy,sell)=>JSON.stringify([asset,amount,buy,sell]);
function projectHoldout(declaration,archives){
 requireEvidence(Array.isArray(declaration.blocks)&&declaration.blocks.length===archives.length&&new Set(declaration.blocks).size===archives.length&&
  declaration.blocks.length===3&&declaration.blocks.every(uint)&&declaration.assumedGasReserveUsdc==='0.05'&&
  Array.isArray(declaration.amountUsdc)&&declaration.amountUsdc.every(uint)&&Array.isArray(declaration.assets));
 const declared=new Set();
 for(const asset of declaration.assets){
  requireEvidence(typeof asset.symbol==='string'&&Array.isArray(asset.pools));
  for(const amount of declaration.amountUsdc)for(const buy of asset.pools)for(const sell of asset.pools){
   requireEvidence(address(buy.poolAddress)&&address(sell.poolAddress));
   if(buy.poolAddress===sell.poolAddress)continue;
   declared.add(rowKey(asset.symbol,amount,buy.poolAddress,sell.poolAddress));
  }
 }
 requireEvidence(declared.size===declaration.declaredRowsPerBlock&&declared.size===48);
 let quotedRows=0,declaredRows=0,positiveGross=0,positiveAfterAssumedCosts=0,positiveZeroFeeCounterfactual=0,best=null;
 const feeUnits=new Set(),gasUnits=new Set();
 const samples=archives.map((a,i)=>{
  const r=a.report;
  const provider=i===0?'public_base_https':'alchemy_base_mainnet_api_key';
  requireEvidence((i===0?a.endpoint==='https://mainnet.base.org':a.provider===provider)&&
   a.networkUsed===true&&a.retries===0&&a.stopped===null&&a.error===null&&a.sampleIndex===i&&
   a.targetBlock===declaration.blocks[i]&&a.declarationSHA256===DECLARATION_SHA&&
   Array.isArray(a.requests)&&a.requests.length===a.requestCount&&a.requestCount===r?.rpcCalls&&
   a.requestCount<=declaration.maxRpcPerBlock&&a.requests.every(x=>x.httpStatus===200)&&
   r?.chainId===8453&&r.mode==='historical_fixed_path_size_holdout'&&r.declaredSampleIndex===i&&r.declarationSHA256===DECLARATION_SHA&&
   r.block?.number===a.targetBlock&&hash(r.block.hash)&&iso(r.block.timestamp)&&r.status==='complete'&&
   r.actualExecutionGasUsdcUnits===null&&r.actualExecutionVerified===false&&r.executable===false&&
   r.loanAvailability?.provider==='Aave V3'&&r.loanAvailability?.feeReferenceStatus==='observed'&&uint(r.loanAvailability.feeBasisPoints)&&
   r.requested?.gasReserveUsdc===declaration.assumedGasReserveUsdc&&Array.isArray(r.routes)&&
   r.routes.length===declared.size&&r.coverage?.allDeclaredRowsRecorded===true&&r.coverage?.allDeclaredRowsQuoted===true&&
   r.coverage?.exhaustiveMarketCoverage===false&&r.coverage.declaredRows===declared.size&&r.coverage.unavailableRows===0);
  const seen=new Set();let count=0,sampleBest=null;
  for(const row of r.routes){
   const key=rowKey(row.asset,row.amountUsdc,row.buyPool?.poolAddress,row.sellPool?.poolAddress);
   requireEvidence(declared.has(key)&&!seen.has(key)&&row.status==='quoted'&&row.executable===false&&
    uint(row.principalUnits)&&BigInt(row.principalUnits)===BigInt(row.amountUsdc)*1000000n&&uint(row.returnedUnits)&&
    row.buyPool.status==='registered_at_block'&&row.sellPool.status==='registered_at_block'&&
    uint(row.gasReserveUsdcUnits)&&row.gasReserveUsdcUnits==='50000');
   seen.add(key);
   const p=BigInt(row.principalUnits),gross=BigInt(row.returnedUnits)-p;
   const fee=(p*BigInt(r.loanAvailability.feeBasisPoints)+9999n)/10000n;
   const net=gross-fee-BigInt(row.gasReserveUsdcUnits),zeroFee=gross-BigInt(row.gasReserveUsdcUnits);
   const e=row.candidateEvidence,l1=row.firstLeg,l2=row.secondLeg;
   requireEvidence(row.grossUsdcUnits===String(gross)&&row.estimatedLoanFeeUsdcUnits===String(fee)&&
    row.estimatedNetUsdcUnits===String(net)&&row.counterfactualZeroLoanFeeNetUsdcUnits===String(zeroFee)&&
    e?.mode==='historical'&&e.source==='pinned_read_only_quotes'&&e.chainId===8453&&sameBlock(e.block,r.block)&&
    e.principalUnits===row.principalUnits&&e.returnedUnits===row.returnedUnits&&e.feeCeilUnits===String(fee)&&
    e.loanFeeReference?.status==='observed'&&e.loanFeeReference.provider==='Aave V3'&&
    e.loanFeeReference.basisPoints===r.loanAvailability.feeBasisPoints&&sameBlock(e.loanFeeReference.block,r.block)&&
    e.gasBasis?.kind==='explicit_reserve'&&e.gasBasis.amountUnits===row.gasReserveUsdcUnits&&
    sameBlock(e.gasBasis.block,r.block)&&e.gasReserveUnits===row.gasReserveUsdcUnits&&
    l1?.source==='pinned_read_only_quote'&&l2?.source==='pinned_read_only_quote'&&
    sameBlock(l1.block,r.block)&&sameBlock(l2.block,r.block)&&
    l1.poolId===row.buyPool.poolAddress&&l2.poolId===row.sellPool.poolAddress&&l1.amountInUnits===row.principalUnits&&
    uint(l1.amountOutUnits)&&l1.amountOutUnits===l2.amountInUnits&&l2.amountOutUnits===row.returnedUnits&&
    l1.tokenIn===l2.tokenOut&&l1.tokenOut===l2.tokenIn);
   feeUnits.add(r.loanAvailability.feeBasisPoints);gasUnits.add(row.gasReserveUsdcUnits);
   count++;if(gross>0n)positiveGross++;if(net>0n)positiveAfterAssumedCosts++;if(zeroFee>0n)positiveZeroFeeCounterfactual++;
   if(sampleBest===null||net>sampleBest)sampleBest=net;
   if(best===null||net>best)best=net;
  }
  requireEvidence(seen.size===declared.size&&count===r.coverage.quotedRows&&sampleBest!==null);
  quotedRows+=count;declaredRows+=declared.size;
  return {blockNumber:r.block.number,blockTimestamp:r.block.timestamp,quotedRows:count,declaredRows:declared.size,provider,bestEstimatedNetUsdcUnits:String(sampleBest)};
 });
 requireEvidence(feeUnits.size===1&&gasUnits.size===1&&best!==null);
 return {sampleCount:samples.length,quotedRows,declaredRows,positiveGross,positiveAfterAssumedCosts,
  positiveZeroFeeCounterfactual,bestEstimatedNetUsdcUnits:String(best),gasAssumptionUsdcUnits:[...gasUnits][0],loanFeeBps:[...feeUnits][0],samples};
}
function projectHeadStream(a){
 requireEvidence(a.provider==='alchemy_base_mainnet_api_key'&&a.transport==='websocket_newHeads'&&a.chainId===8453&&
  a.status==='observed'&&a.reason===null&&a.unsubscribed===true&&a.executable===false&&
  iso(a.startedAt)&&iso(a.finishedAt)&&Date.parse(a.finishedAt)>=Date.parse(a.startedAt)&&
  a.declaration?.count===40&&a.declaration?.retries===0&&Array.isArray(a.receipts)&&a.receipts.length===a.declaration.count&&
  a.analysis?.oldQuoteEligibility===false&&a.analysis?.poolLogCompleteness===null&&a.analysis?.executable===false);
 let previous=null,contiguousTransitions=0,gaps=0;const intervals=[];
 for(const r of a.receipts){
  requireEvidence(uint(r.number)&&hash(r.hash)&&hash(r.parentHash)&&nonnegative(r.elapsedMs)&&nonnegative(r.receivedWallMs)&&
   r.elapsedMs<=a.declaration.deadlineMs+a.declaration.unsubscribeDeadlineMs);
  if(previous){
   requireEvidence(r.elapsedMs>=previous.elapsedMs);
   const delta=BigInt(r.number)-BigInt(previous.number);
   if(delta===1n&&r.parentHash===previous.hash&&r.timestampSeconds>=previous.timestampSeconds)contiguousTransitions++;
   else if(delta>1n)gaps++;
   else requireEvidence(false);
   intervals.push(r.elapsedMs-previous.elapsedMs);
  }
  previous=r;
 }
 const medianInterArrivalMs=percent(intervals,.5),p95InterArrivalMs=percent(intervals,.95);
 requireEvidence(a.analysis.received===a.receipts.length&&a.analysis.contiguous===contiguousTransitions&&a.analysis.gaps===gaps&&
  a.analysis.interArrivalMs?.p50===medianInterArrivalMs&&a.analysis.interArrivalMs?.p95===p95InterArrivalMs);
 return {received:a.receipts.length,contiguousTransitions,gaps,medianInterArrivalMs,p95InterArrivalMs,
  unsubscribed:a.unsubscribed,startedAt:a.startedAt,finishedAt:a.finishedAt};
}
function projectEventRead(a){
 const o=a.observation;
 requireEvidence(a.provider==='alchemy_base_mainnet_api_key'&&a.status==='observed'&&a.error===null&&a.retry===false&&a.executable===false&&
  o?.mode==='historical_canonical_log_observation'&&o.chainId===8453&&o.executable===false&&
  o.invalidateAllQuotes===true&&o.priorQuoteKeyAccepted===false&&
  Array.isArray(a.journal)&&a.journal.length===o.rpcCalls&&
  Array.isArray(o.anchorLogs)&&Array.isArray(o.nextLogs)&&o.anchorLogs.length===o.anchorLogCount&&o.nextLogs.length===o.nextLogCount&&
  o.next?.parentHash===o.anchor?.hash&&BigInt(o.next.number)-BigInt(o.anchor.number)===1n);
 const logs=a.journal.filter(x=>x.method==='eth_getLogs');
 requireEvidence(logs.length===2);
 const sets=logs.map((x,i)=>{
  requireEvidence(Array.isArray(x.params)&&x.params.length===1&&x.params[0].blockHash===(i?o.next.hash:o.anchor.hash)&&
   Array.isArray(x.params[0].address)&&x.params[0].address.every(address)&&Array.isArray(x.result)&&
   JSON.stringify(x.result)===JSON.stringify(i?o.nextLogs:o.anchorLogs));
  return [...new Set(x.params[0].address.map(s=>s.toLowerCase()))].sort();
 });
 requireEvidence(sets[0].length===o.watchedPoolCount&&JSON.stringify(sets[0])===JSON.stringify(sets[1]));
 return {watchedPools:sets[0].length,reads:a.journal.length,observedLogCount:logs.reduce((sum,x)=>sum+x.result.length,0),priorQuoteKeyAccepted:o.priorQuoteKeyAccepted};
}
function projectEventQuote(a){
 requireEvidence(a.provider==='alchemy_base_mainnet_api_key'&&a.chainId===8453&&a.executable===false&&a.status==='observed'&&a.reason===null&&a.unsubscribed===true&&
  a.declarationSHA256==='ce682eb4e87b81a05bce3f448be7efeb95f35c7283a66a95363959a311b9894d'&&iso(a.startedAt)&&iso(a.finishedAt)&&
  Array.isArray(a.attempts)&&a.attempts.length===3&&Array.isArray(a.heads)&&a.heads.length===9&&Array.isArray(a.journal)&&a.journal.length===24&&a.requests===27);
 let prior=-1,completed=0,superseded=0,sameLatestObservedHead=0;const durationMs=[],quoteValues=new Set();
 for(const [i,t] of a.attempts.entries()){
  const h=a.heads.find(h=>h.elapsedMs>prior),latest=a.heads.filter(h=>h.elapsedMs<=t.completedElapsedMs).at(-1),q=t.quote;
  requireEvidence(t.index===i&&h&&latest&&JSON.stringify(t.head)===JSON.stringify(h)&&t.latestHeadAtCompletion===latest.number&&
   nonnegative(t.durationMs)&&t.durationMs===t.completedElapsedMs-t.triggerElapsedMs&&t.triggerElapsedMs===h.elapsedMs&&
   q?.executable===false&&q.actualGasUsdcUnits===null&&q.loanAvailability===null&&q.exactHashPin===true&&q.canonicalRecheckMatched===true&&
   [q.principalUnits,q.returnedUnits,q.observedLoanFeeBps,q.assumedGasReserveUsdcUnits].every(uint));
  const gross=BigInt(q.returnedUnits)-BigInt(q.principalUnits),loan=(BigInt(q.principalUnits)*BigInt(q.observedLoanFeeBps)+9999n)/10000n,
   net=gross-loan-BigInt(q.assumedGasReserveUsdcUnits);
  requireEvidence(q.grossUsdcUnits===String(gross)&&q.estimatedNetUsdcUnits===String(net)&&q.estimatedLoanFeeUsdcUnits===String(loan));
  const isSame=h.hash===latest.hash&&h.number===latest.number;
  requireEvidence(t.freshness===(isSame?'same_latest_observed_head':'superseded_by_observed_head'));
  if(isSame)sameLatestObservedHead++;else superseded++;
  completed++;durationMs.push(t.durationMs);prior=t.completedElapsedMs;
  const receipts=a.journal.filter(r=>r.attempt===i);
  requireEvidence(receipts.length===8&&receipts.every(r=>Object.hasOwn(r,'result')&&!r.error&&r.startedElapsedMs>=h.elapsedMs&&r.finishedElapsedMs<=prior));
  quoteValues.add(JSON.stringify({grossUsdcUnits:String(gross),estimatedNetUsdcUnits:String(net),assumedGasReserveUsdcUnits:q.assumedGasReserveUsdcUnits,loanFeeBps:q.observedLoanFeeBps}));
 }
 requireEvidence(quoteValues.size===1);
 return {attempts:a.attempts.length,completed,superseded,sameLatestObservedHead,durationMs,...JSON.parse([...quoteValues][0]),startedAt:a.startedAt,finishedAt:a.finishedAt};
}
// These five fixed artifacts are distinct research lanes. Benchmark timings
// repeatedly use old snapshots; they are not additional market observations.
function projectLocalV3(benchmark,state){
 const p=benchmark.parity;
 requireEvidence(benchmark.schemaVersion===1&&benchmark.status==='local_arithmetic_benchmark'&&
  benchmark.executable===false&&p?.status==='exact_amount_parity'&&p.executable===false&&
  p.actualExecutionVerified===false&&p.gasParityVerified===false&&p.currentFreshnessVerified===false&&
  p.eventArchiveSHA256===RESEARCH_ARCHIVES[6].sha&&p.stateRawSHA256===RESEARCH_ARCHIVES[8].rawSha&&
  state.status==='observed'&&state.failure===null&&state.executable===false&&state.sourceArchiveSHA256===p.eventArchiveSHA256&&
  Array.isArray(state.journal)&&state.journal.length===state.requests&&state.requests===103&&
  Array.isArray(state.snapshots)&&state.snapshots.length===3&&Array.isArray(p.samples)&&p.samples.length===3);
 let parityLegs=0,parityMatched=0,poolSnapshots=0;
 for(const [i,sample] of p.samples.entries()){
  const snapshot=state.snapshots[i];
  requireEvidence(sample.executable===false&&sample.originalDecision==='withheld'&&
   snapshot.head.number===sample.block.number&&snapshot.head.hash===sample.block.hash&&
   Array.isArray(snapshot.pools)&&snapshot.pools.length===2&&Array.isArray(sample.legs)&&sample.legs.length===2);
  poolSnapshots+=snapshot.pools.length;
  for(const leg of sample.legs){
   const {reference,local}=leg;
   requireEvidence(local?.executable===false&&local.status==='quoted'&&leg.matched===true&&
    snapshot.pools.some(pool=>pool.pool.toLowerCase()===leg.poolId.toLowerCase())&&
    reference.amountOutUnits===local.amountOutUnits&&reference.finalSqrtPriceX96===local.finalSqrtPriceX96&&
    reference.initializedTicksCrossed===local.initializedTicksCrossed&&reference.inferredInteriorTick===local.finalTick&&
    reference.requiredConsumedInputUnits===local.consumedInputUnits&&local.consumedInputUnits===leg.inputUnits);
   parityLegs++;parityMatched++;
  }
 }
 requireEvidence(parityLegs===p.totalLegs&&parityMatched===p.matchedLegs&&Array.isArray(benchmark.measurementsUs)&&benchmark.measurementsUs.length===90);
 const keys=new Set(),timings=[];
 for(const m of benchmark.measurementsUs){
  const key=JSON.stringify([m.repeat,m.blockNumber]);
  requireEvidence(nonnegative(m.repeat)&&m.repeat<30&&state.snapshots.some(s=>s.head.number===m.blockNumber)&&
   !keys.has(key)&&nonnegative(m.elapsedUs));
  keys.add(key);timings.push(m.elapsedUs);
 }
 const medianUs=percent(timings,.5),p95Us=percent(timings,.95);
 requireEvidence(benchmark.statsUs.p50===medianUs&&benchmark.statsUs.p95===p95Us&&
  benchmark.statsUs.min===Math.min(...timings)&&benchmark.statsUs.max===Math.max(...timings));
 return {parityLegs,parityMatched,stateReads:state.requests,poolSnapshots,recordedPaths:timings.length,medianUs,p95Us,localOnly:true};
}
function projectSizeDirectionHoldout(a,state){
 requireEvidence(a.status==='observed'&&a.failure===null&&a.executable===false&&
  a.declarationSHA256==='f6ec2d476a0cf7e62f743a518565a153ae2c81219a96fec4daed9cafef479baa'&&
  Array.isArray(a.rows)&&a.rows.length===8&&Array.isArray(a.journal)&&a.journal.length===a.requests&&
  a.journal.filter(r=>r.method==='eth_getBlockByNumber').length===2&&
  a.journal.filter(r=>r.method==='eth_getBlockByNumber').every(r=>r.result.hash===state.snapshots[0].head.hash));
 let priorControl=0,localMatchedNew=0,abstainedNew=0,actualLegs=0,localExactLegs=0,localAbstainedLegs=0,mismatches=0,grossPositive=0;
 const seen=new Set();
 for(const [i,row] of a.rows.entries()){
  const key=JSON.stringify([row.amount,row.order]);
  requireEvidence(row.id===i+1&&uint(row.amount)&&uint(row.returnedUnits)&&typeof row.priorControl==='boolean'&&
   !seen.has(key)&&Array.isArray(row.order)&&row.order.length===2&&row.order.includes(0)&&row.order.includes(1)&&
   Array.isArray(row.legs)&&row.legs.length===2&&row.legs[0].input===row.amount&&
   row.legs[1].input===row.legs[0].actual.amount&&row.returnedUnits===row.legs[1].actual.amount);
  seen.add(key);const gross=BigInt(row.returnedUnits)-BigInt(row.amount);
  requireEvidence(row.grossUsdcUnits===String(gross));
  if(gross>0n)grossPositive++;
  let exact=0,abstained=0;
  for(const leg of row.legs){
   requireEvidence(uint(leg.input)&&uint(leg.actual.amount)&&leg.local.executable===false);
   actualLegs++;
   if(leg.local.status==='unavailable'){
    requireEvidence(leg.status==='model_abstains'&&leg.local.amountOutUnits===null);
    localAbstainedLegs++;abstained++;
   }else{
    requireEvidence(leg.local.status==='quoted');
    const match=leg.local.amountOutUnits===leg.actual.amount&&leg.local.finalSqrtPriceX96===leg.actual.sqrtPriceX96&&
     leg.local.initializedTicksCrossed===leg.actual.initializedTicksCrossed&&leg.local.finalTick===leg.inversePriceTick&&
     leg.local.consumedInputUnits===leg.input;
    if(match){requireEvidence(leg.status==='exact');localExactLegs++;exact++;}
    else{mismatches++;}
   }
  }
  requireEvidence(row.status===(exact===2?'exact':abstained?'model_abstains':'mismatch'));
  if(row.priorControl){requireEvidence(row.status==='exact');priorControl++;}
  else if(row.status==='exact')localMatchedNew++;
  else if(row.status==='model_abstains')abstainedNew++;
 }
 requireEvidence(priorControl===1&&mismatches===0&&localMatchedNew+abstainedNew===a.rows.length-priorControl);
 return {actualPaths:a.rows.length,priorControl,newPaths:a.rows.length-priorControl,localMatchedNew,abstainedNew,actualLegs,localExactLegs,localAbstainedLegs,mismatches,grossPositive,sameBlockOnly:true};
}
function projectAggregateState(a,state){
 requireEvidence(a.status==='observed'&&a.failure===null&&a.executable===false&&a.sourceBytecodeEquivalence===false&&
  a.sourceRawSHA256===RESEARCH_ARCHIVES[8].rawSha&&Array.isArray(a.blocks)&&a.blocks.length===state.snapshots.length&&
  Array.isArray(a.journal)&&a.journal.length===a.requests&&a.requests===13);
 let gettersMatched=0,gettersTotal=0;const perCallMs=[];
 for(const [i,b] of a.blocks.entries()){
  requireEvidence(b.number===state.snapshots[i].head.number&&b.hash===state.snapshots[i].head.hash&&
   b.rawByteMatched===b.subcallCount&&b.subcallCount===28&&Number.isFinite(b.aggregateDurationMs)&&b.aggregateDurationMs>=0);
  gettersMatched+=b.rawByteMatched;gettersTotal+=b.subcallCount;perCallMs.push(Math.round(b.aggregateDurationMs*10)/10);
 }
 return {historicalBlocks:a.blocks.length,serialReads:state.requests,aggregateReads:a.requests,gettersMatched,gettersTotal,perCallMs,sourceBytecodeEquivalence:a.sourceBytecodeEquivalence};
}
function projectLiveLocal(a){
 requireEvidence(a.status==='observed'&&a.reason===null&&a.executable===false&&a.unsubscribed===true&&
  a.targetPoolLensRuntimeReverified===false&&a.sourceBytecodeEquivalence===false&&a.sourceType==='live_aggregate_state_trial'&&
  a.declarationSHA256==='43e749c01bc14723ae922c2d85474fe76388a98fb3c90e427830fe122aee177a'&&
  Array.isArray(a.attempts)&&a.attempts.length===a.declaration.bounds.maxAttempts&&
  Array.isArray(a.journal)&&a.requests===a.journal.length+3&&a.requests<=a.declaration.bounds.maxRpcRequestsIncludingSubscription&&
  Array.isArray(a.heads)&&a.heads.length<=a.declaration.bounds.maxHeadNotifications);
 let completed=0,quotedRows=0,supersededRows=0,sameHeadRows=0,positiveCandidates=0;const durationMs=[];
 let prior=-1;
 for(const [i,t] of a.attempts.entries()){
  const h=a.heads.find(h=>h.elapsedMs>prior),latest=a.heads.filter(h=>h.elapsedMs<=t.completedElapsedMs).at(-1);
  requireEvidence(h&&latest&&t.index===i&&JSON.stringify(t.head)===JSON.stringify(h)&&t.latestHeadAtCompletion===latest.number&&
   nonnegative(t.durationMs)&&t.durationMs===t.completedElapsedMs-t.triggerElapsedMs&&t.triggerElapsedMs===h.elapsedMs&&
   t.reason===null&&t.canonicalRecheckMatched===true&&t.state.executable===false&&
   t.sourceBytecodeEquivalence===false&&t.targetPoolLensRuntimeReverified===false&&
   Array.isArray(t.rows)&&t.rows.length===t.coverage.quotedRows&&t.rows.length===2);
  const isSame=h.hash===latest.hash&&h.number===latest.number;
  requireEvidence(t.freshness===(isSame?'same_latest_observed_head':'superseded_by_observed_head'));
  const receipts=a.journal.filter(r=>r.attempt===i);
  requireEvidence(receipts.length===3&&receipts.map(r=>r.method).join(',')==='eth_getCode,eth_call,eth_getBlockByNumber'&&
   receipts.every(r=>Object.hasOwn(r,'result')&&!r.error&&r.startedElapsedMs>=h.elapsedMs&&r.finishedElapsedMs<=t.completedElapsedMs));
  for(const row of t.rows){
   requireEvidence(row.status==='local_amount_estimate_only'&&row.observedCurrentQuoter===false&&row.executable===false&&
    row.decision===t.freshness&&row.loanAvailability.status==='unknown'&&row.actualExecutionGasUsdcUnits===null&&row.estimatedNetUsdcUnits===null&&
    row.candidateEligible===false&&uint(row.principalUnits)&&uint(row.returnedUnits)&&
    row.grossUsdcUnits===String(BigInt(row.returnedUnits)-BigInt(row.principalUnits)));
   quotedRows++;if(isSame)sameHeadRows++;else supersededRows++;
   if(row.candidateEligible===true)positiveCandidates++;
  }
  completed++;durationMs.push(t.durationMs);prior=t.completedElapsedMs;
 }
 requireEvidence(positiveCandidates===a.positiveCandidates);
 return {attempts:a.attempts.length,completed,dataReads:a.journal.length,originRequests:a.requests,quotedRows,supersededRows,sameHeadRows,durationMs,localOnly:true,observedCurrentQuoter:false,positiveCandidates};
}
// Independent WETH/native-USDC historical cohort. A numeric match does
// not cure the recorded acquisition-policy exception or prove current state.
function projectWethEvent(event,preflight,state,reconciliation,bloom,quoter,comparison){
 const pools=['0x72ab388e2e2f6facef59e3c3fa2c4e29011c2d38','0xb4cb800910b228ed3d0834cf79d697127bbb00e5'];
 const headMatches=(a,b)=>a?.number===b?.number&&a?.hash===b?.hash&&a?.parentHash===b?.parentHash&&a?.timestampSeconds===b?.timestampSeconds;
 const eventSHA=RESEARCH_ARCHIVES[12].rawSha;
 for(const a of [event,preflight,state,quoter]){
  requireEvidence(a.status==='observed'&&a.failure===null&&a.executable===false&&Array.isArray(a.journal)&&a.journal.length===a.requests&&iso(a.finishedAt));
 }
 requireEvidence(event.blocks.length===16&&event.requests===49&&preflight.requests===27&&state.requests===77&&
  preflight.sourceArchiveSHA256===eventSHA&&state.sourceArchiveSHA256===eventSHA&&bloom.sourceResultSHA256===eventSHA&&
  reconciliation.source==='fixed_historical_weth_event_cohort'&&reconciliation.executable===false&&reconciliation.currentVerified===false&&
  reconciliation.providerCompletenessProven===false&&reconciliation.sourceBytecodeEquivalence===false&&
  reconciliation.preflightStrictReplayPassed===false&&reconciliation.coveredFieldsVerified===false&&
  reconciliation.preflightGetterReconstructionMatched===true&&reconciliation.coveredAmountStateMatched===true&&
  reconciliation.preflightRequests===preflight.requests&&reconciliation.stateRequests===state.requests&&
  state.snapshots.length===2&&preflight.snapshots.length===1&&headMatches(preflight.snapshots[0].head,state.snapshots[0].head)&&
  state.snapshots[1].head.number===event.selected&&state.snapshots[0].head.hash===state.snapshots[1].head.parentHash);
 let totalLogs=0,nonemptyBlocks=0,pancakeLogs=0,uniswapLogs=0,headerResponsesRehashed=0,addressChecksExcluded=0,addressChecksPossible=0,addressChecksAligned=0,counterfactualLogReadsAvoided=0;
 requireEvidence(bloom.scopedBlocks===event.blocks.length&&bloom.blocks.length===event.blocks.length&&bloom.executable===false&&bloom.currentVerified===false&&bloom.actualLogReadsSkipped===0);
 for(const [i,b] of event.blocks.entries()){
  requireEvidence(b.canonicalRecheckMatched===true&&Array.isArray(b.logs)&&b.logs.length===b.logCount&&
   (!i||(b.head.parentHash===event.blocks[i-1].head.hash&&BigInt(b.head.number)-BigInt(event.blocks[i-1].head.number)===1n)));
  const addresses=new Set();totalLogs+=b.logs.length;if(b.logs.length)nonemptyBlocks++;
  for(const log of b.logs){
   const a=log.address.toLowerCase();requireEvidence(pools.includes(a)&&log.blockHash===b.head.hash&&log.removed===false);
   addresses.add(a);if(a===pools[0])pancakeLogs++;else uniswapLogs++;
  }
  const r=bloom.blocks[i];
  requireEvidence(headMatches(r.block,b.head)&&r.prePostHeaderReconstructed===true&&r.headerHashReconstructed===true&&
   r.returnedLogCount===b.logs.length&&r.currentVerified===false&&r.executable===false&&r.headerConsensusIndependentlyVerified===false&&
   r.providerLogCompletenessProven===false&&r.poolStateUnchangedProven===false&&r.rows.length===2);
  headerResponsesRehashed+=2;let excluded=0;const seen=new Set();
  for(const row of r.rows){
   requireEvidence(pools.includes(row.address)&&!seen.has(row.address));seen.add(row.address);
   if(row.disposition==='excluded_by_header_bloom'){requireEvidence(!addresses.has(row.address)&&row.missingBits.length>0);excluded++;addressChecksExcluded++;}
   else{requireEvidence(row.disposition==='may_have_logs'&&addresses.has(row.address)&&row.missingBits.length===0);addressChecksPossible++;}
   addressChecksAligned++;
  }
  requireEvidence(r.allScopedAddressesExcluded===(excluded===2));
  if(excluded===2)counterfactualLogReadsAvoided++;
 }
 requireEvidence(event.blocks.find(b=>b.logs.length).head.number===event.selected&&reconciliation.selected===event.selected&&
  reconciliation.logBlocks===event.blocks.length&&reconciliation.totalLogs===totalLogs&&reconciliation.nonemptyBlocks===nonemptyBlocks&&
  bloom.actualReturnedLogs===totalLogs&&bloom.nonemptyBlocks===nonemptyBlocks&&bloom.verifiedHeaderResponses===headerResponsesRehashed&&
  bloom.addressChecks===addressChecksAligned&&bloom.excludedAddresses===addressChecksExcluded&&bloom.possibleMembershipAddressChecks===addressChecksPossible&&
  bloom.possibleMembershipWithReturnedLogs===addressChecksPossible&&bloom.possibleMembershipWithoutReturnedLogs===0&&bloom.excludedAddressWithReturnedLogs===0&&
  bloom.skippedLogReadsCounterfactualOnly===counterfactualLogReadsAvoided&&bloom.excludedBlocks===counterfactualLogReadsAvoided);
 const c=reconciliation.comparison;
 requireEvidence(c.status==='covered_amount_state_matches'&&c.independentAcquisitionAttested===false&&c.currentVerified===false&&c.executable===false&&
  c.rows.length===2&&c.rows.every(r=>pools.includes(r.poolAddress)&&r.matched===true&&r.differingFields.length===0));
 const coveredStateMatched=c.rows.filter(r=>r.matched).length,coveredStateTotal=c.rows.length;
 const p=reconciliation.preflightPaceViolations;
 requireEvidence(p.length===1&&p[0].id===20&&p[0].requiredMs===500&&
  Date.parse(preflight.journal[19].startedAt)-Date.parse(preflight.journal[18].finishedAt)===p[0].gapMs&&p[0].gapMs<p[0].requiredMs&&
  comparison.preflightStrictReplayPassed===false&&JSON.stringify(comparison.preflightPaceViolations)===JSON.stringify(p)&&
  comparison.status==='numeric_comparison_with_preflight_pace_exception'&&comparison.stateProjectionCoveredAmountMatched===true&&
  comparison.quoteArchiveSHA256===RESEARCH_ARCHIVES[17].rawSha&&comparison.unqualifiedAcquisitionParity===false&&comparison.providerCompletenessProven===false&&
  comparison.currentVerified===false&&comparison.sourceBytecodeEquivalence===false&&comparison.executable===false&&
  quoter.sourceBytecodeEquivalence===false&&quoter.requests===33&&quoter.blocks.length===2&&comparison.blocks.length===2);
 let actualQuotePaths=0,localMatchedPaths=0,actualQuoteLegs=0,localExactLegs=0,grossPositive=0;const quoteKeys=new Set();
 for(const [i,block] of quoter.blocks.entries()){
  const cBlock=comparison.blocks[i];
  requireEvidence(headMatches(block.head,state.snapshots[i].head)&&headMatches(cBlock.head,block.head)&&block.canonicalRecheckMatched===true&&
   block.rows.length===4&&cBlock.rows.length===4&&cBlock.routeCoverage.quotedRows===4);
  for(const [j,row] of block.rows.entries()){
   const cRow=cBlock.rows[j],key=JSON.stringify([block.head.hash,row.principalUnits,row.order]);
   requireEvidence(!quoteKeys.has(key)&&uint(row.principalUnits)&&uint(row.returnedUnits)&&row.executable===false&&
    cRow.executable===false&&cRow.status==='exact_numeric_parity'&&cRow.principalUnits===row.principalUnits&&
    JSON.stringify(cRow.order)===JSON.stringify(row.order)&&cRow.actualReturnedUnits===row.returnedUnits&&cRow.localReturnedUnits===row.returnedUnits&&
    row.legs.length===2&&cRow.legs.length===2&&row.legs[0].amountInUnits===row.principalUnits&&row.legs[1].amountInUnits===row.legs[0].amountOutUnits&&
    row.legs[1].amountOutUnits===row.returnedUnits);
   quoteKeys.add(key);
   const gross=BigInt(row.returnedUnits)-BigInt(row.principalUnits);
   requireEvidence(row.grossUsdcUnits===String(gross)&&cRow.actualGrossUsdcUnits===String(gross)&&cRow.localGrossUsdcUnits===String(gross));
   actualQuotePaths++;localMatchedPaths++;if(gross>0n)grossPositive++;
   for(const [k,leg] of row.legs.entries()){
    const cl=cRow.legs[k];
    requireEvidence(cl.status==='exact_numeric_parity'&&cl.executable===false&&cl.local.executable===false&&cl.local.status==='quoted'&&
     cl.poolAddress===leg.poolAddress&&cl.amountInUnits===leg.amountInUnits&&cl.local.consumedInputUnits===leg.amountInUnits&&
     cl.actual.amountOutUnits===leg.amountOutUnits&&cl.actual.finalSqrtPriceX96===leg.sqrtPriceX96After&&cl.actual.initializedTicksCrossed===leg.initializedTicksCrossed&&
     cl.local.amountOutUnits===leg.amountOutUnits&&cl.local.finalSqrtPriceX96===leg.sqrtPriceX96After&&cl.local.initializedTicksCrossed===leg.initializedTicksCrossed);
    actualQuoteLegs++;localExactLegs++;
   }
  }
 }
 const q=comparison.coverage;
 requireEvidence(q.rows===actualQuotePaths&&q.exactRows===localMatchedPaths&&q.legs===actualQuoteLegs&&q.exactLegs===localExactLegs&&
  q.grossPositiveRows===grossPositive&&q.abstainedRows===0&&q.mismatchRows===0&&q.abstainedLegs===0&&q.mismatchLegs===0);
 return {asOfUtc:'2026-12-31T02:24:00Z',blocks:event.blocks.length,nonemptyBlocks,totalLogs,pancakeLogs,uniswapLogs,
  coveredStateMatched,coveredStateTotal,qualifiedState:reconciliation.coveredFieldsVerified,strictPreflightPassed:reconciliation.preflightStrictReplayPassed,
  preflightGapMs:p[0].gapMs,preflightRequiredMs:p[0].requiredMs,headerResponsesRehashed,addressChecksExcluded,addressChecksPossible,addressChecksAligned,
  counterfactualLogReadsAvoided,actualLogReadsAvoided:bloom.actualLogReadsSkipped,actualQuotePaths,localMatchedPaths,actualQuoteLegs,localExactLegs,grossPositive,
  quoteOriginRequests:quoter.requests,currentVerified:false,executable:false};
}
// Independent dual subscription / exact-hash cohort, loaded projection
// timing and wider direct-quoter lane. None changes the older denominators.
function projectDualStream(stream,exact,agreement,paceDeclaration,preflight,postState,reconciliation,benchmark,broader,parity){
 const headMatches=(a,b)=>a?.number===b?.number&&a?.hash===b?.hash&&a?.parentHash===b?.parentHash&&a?.timestampSeconds===b?.timestampSeconds;
 const getPin=name=>RESEARCH_ARCHIVES.find(a=>a.name==='base-2026-12-31-v3-'+name);
 const scoped=stream.projection;
 requireEvidence(stream.status==='observed'&&stream.reason===null&&stream.sourceType==='actual_dedicated_subscription'&&stream.executable===false&&
  scoped.bothAcknowledged===true&&scoped.bothUnsubscribed===true&&scoped.continuityBreak===null&&
  scoped.currentVerified===false&&scoped.executable===false&&scoped.providerLogCompletenessProven===false&&
  scoped.headerConsensusIndependentlyVerified===false&&scoped.poolStateUnchangedProven===false&&scoped.headers.length===6&&scoped.logs.length===12&&
  exact.streamRawSHA256===getPin('dual-subscription-result.json').sha&&exact.streamDeclarationSHA256===stream.declarationSHA256&&
  exact.blocks.length===scoped.headers.length&&agreement.rows.length===exact.blocks.length&&agreement.providerCompletenessProven===false&&
  agreement.currentVerified===false&&agreement.executable===false&&agreement.outsideScopeStreamLogCount===0);
 for(const a of [exact,preflight,postState,broader]){
  requireEvidence(a.status==='observed'&&a.failure===null&&a.executable===false&&a.journal.length===a.requests&&iso(a.finishedAt)&&Date.parse(a.finishedAt)<=Date.parse('2026-12-31T02:54:00Z'));
 }
 let matchedLogs=0,matchedBlocks=0;const offsets=[];
 for(const [i,block] of exact.blocks.entries()){
  const h=scoped.headers[i],r=agreement.rows[i],logs=scoped.logs.filter(l=>l.blockHash===h.hash);
  requireEvidence(headMatches(block.head,h)&&headMatches(r.head,h)&&block.canonicalRecheckMatched===true&&
   block.logs.length===block.logCount&&r.expectedCount===block.logs.length&&r.streamCount===logs.length&&
   r.exactObservedAgreement===true&&r.matched.length===block.logs.length&&
   ['missing','mismatched','extras','duplicates','removed'].every(k=>r[k].length===0));
  for(const m of r.matched){
   const log=logs.find(l=>m.key===h.hash+'|'+l.logIndex),raw=block.logs.find(l=>m.key===h.hash+'|'+String(BigInt(l.logIndex)));
   requireEvidence(log&&raw&&log.transactionHash===raw.transactionHash&&log.address===raw.address.toLowerCase()&&
    !log.removed&&!log.duplicate&&log.afterBothAcknowledged&&m.logMinusHeadReceiptMs===log.elapsedMs-h.elapsedMs);
   offsets.push(m.logMinusHeadReceiptMs);matchedLogs++;
  }
  matchedBlocks++;
 }
 requireEvidence(agreement.matchingLogCount===matchedLogs&&agreement.expectedLogCount===matchedLogs&&
  agreement.retainedStreamLogCount===scoped.logs.length&&agreement.exactObservedAgreementBlocks===matchedBlocks&&agreement.sampledBlocks===exact.blocks.length&&exact.requests===19);
 const selected=exact.blocks.find(b=>b.logs.length);
 requireEvidence(selected&&selected.head.number===reconciliation.selected&&selected.logs.length===reconciliation.receiptLogCount&&
  reconciliation.coveredAmountStateMatched===true&&reconciliation.coveredFieldsVerified===true&&reconciliation.providerCompletenessProven===false&&
  reconciliation.sourceBytecodeEquivalence===false&&reconciliation.currentVerified===false&&reconciliation.executable===false&&
  preflight.declarationSHA256===getPin('dual-state-preflight-declaration.json').sha&&paceDeclaration.paceMs===500&&
  preflight.sourceArchiveSHA256===getPin('dual-exact-logs-result.json.gz').rawSha&&postState.sourceArchiveSHA256===preflight.sourceArchiveSHA256&&
  preflight.snapshots.length===1&&postState.snapshots.length===2&&headMatches(preflight.snapshots[0].head,postState.snapshots[0].head)&&headMatches(selected.head,postState.snapshots[1].head));
 for(const [raw,saved] of [[preflight,reconciliation.preflight],[postState,reconciliation.state]]){
  const gaps=raw.journal.slice(1).map((r,i)=>Date.parse(r.startedAt)-Date.parse(raw.journal[i].finishedAt));
  requireEvidence(saved.status==='historical_scope_reconstructed'&&saved.requests===raw.requests&&saved.strictPacingPassed===true&&saved.paceViolations.length===0&&
   saved.preflightPaceViolations.length===0&&saved.minGapMs===Math.min(...gaps)&&gaps.every(g=>g>=paceDeclaration.paceMs)&&saved.currentVerified===false&&saved.executable===false);
 }
 const c=reconciliation.comparison;
 requireEvidence(c.status==='covered_amount_state_matches'&&c.rows.length===2&&c.rows.every(r=>r.matched===true&&r.differingFields.length===0)&&
  c.independentAcquisitionAttested===false&&c.currentVerified===false&&c.executable===false&&
  benchmark.selectedBlock===selected.head.number&&benchmark.iterations===60&&benchmark.timingsMicroseconds.length===benchmark.iterations&&
  benchmark.timingsMicroseconds.every(nonnegative)&&benchmark.currentVerified===false&&benchmark.providerCompletenessProven===false&&
  benchmark.actualQuoterCompared===false&&benchmark.executable===false&&benchmark.projected.length===4&&benchmark.independentlyObservedStateLocalRows.length===4);
 const timings=benchmark.timingsMicroseconds,projectionMedianUs=percent(timings,.5),projectionP95Us=percent(timings,.95);
 requireEvidence(benchmark.loadedProjectionPlusFourRoutesMicroseconds.median===projectionMedianUs&&benchmark.loadedProjectionPlusFourRoutesMicroseconds.p95===projectionP95Us);
 let projectionMatchedRoutes=0;
 for(const [i,row] of benchmark.projected.entries()){
  requireEvidence(JSON.stringify(row)===JSON.stringify(benchmark.independentlyObservedStateLocalRows[i])&&
   row.status==='local_amount_estimate_only'&&row.estimatedNetUsdcUnits===null&&row.executable===false);projectionMatchedRoutes++;
 }
 requireEvidence(projectionMatchedRoutes===benchmark.localRowsMatched&&headMatches(broader.head,selected.head)&&headMatches(parity.head,selected.head)&&
  broader.sourceBytecodeEquivalence===false&&broader.currentVerified===false&&broader.local500ArithmeticVerified===false&&broader.canonicalRecheckMatched===true&&broader.requests===77&&
  broader.rows.length===24&&broader.gasReserveUsdcUnits==='50000'&&broader.loanRef.provider==='Aave V3'&&broader.loanRef.assetDecimals===6&&
  broader.loanRef.feeReferenceStatus==='observed'&&broader.loanRef.status==='observed_supported'&&uint(broader.loanRef.feeBasisPoints)&&uint(broader.loanRef.availableLiquidityUnits)&&
  parity.quoteArchiveSHA256===getPin('four-pool-quote-result.json.gz').rawSha&&parity.stateLogReceiptSHA256===reconciliation.receiptSHA256&&
  parity.statePreflightStrictPacing===true&&parity.stateStrictPacing===true&&parity.local500ArithmeticVerified===false&&parity.currentVerified===false&&
  parity.providerCompletenessProven===false&&parity.sourceBytecodeEquivalence===false&&parity.executable===false);
 const poolMeta=broader.poolMeta,fees=[...new Set(Object.values(poolMeta).map(p=>p.feePips))].sort((a,b)=>a-b);
 requireEvidence(Object.keys(poolMeta).length===4&&fees.join(',')==='100,500');
 let grossPositive=0,feePositive=0,assumedReservePositive=0;
 const uniqueCalls=new Set(),rows100=new Map(),allRows=new Set();
 for(const row of broader.rows){
  const key=JSON.stringify([row.principalUnits,row.poolIds]);
  requireEvidence(!allRows.has(key)&&row.status==='quoted_historical_only'&&row.executable===false&&row.loanReferenceSufficient===true&&
   uint(row.principalUnits)&&uint(row.returnedUnits)&&row.legs.length===2&&row.legs[0].amountInUnits===row.principalUnits&&row.legs[1].amountInUnits===row.legs[0].amountOutUnits&&row.legs[1].amountOutUnits===row.returnedUnits&&
   row.poolIds.length===2&&row.poolIds[0]!==row.poolIds[1]);
  allRows.add(key);
  for(const [i,leg] of row.legs.entries()){
   requireEvidence(leg.poolId===row.poolIds[i]&&poolMeta[leg.poolId]?.feePips===leg.feePips&&broader.journal.some(r=>r.id===leg.receiptJournalId&&r.method==='eth_call'));
   uniqueCalls.add(leg.receiptJournalId);
  }
  if(row.legs.every(l=>l.feePips===100))rows100.set(key,row);
  const principal=BigInt(row.principalUnits),gross=BigInt(row.returnedUnits)-principal;
  const fee=(principal*BigInt(broader.loanRef.feeBasisPoints)+9999n)/10000n,minusFee=gross-fee,minusReserve=minusFee-BigInt(broader.gasReserveUsdcUnits);
  requireEvidence(principal<=BigInt(broader.loanRef.availableLiquidityUnits)&&row.estimatedLoanFeeUsdcUnits===String(fee)&&row.grossUsdcUnits===String(gross)&&
   row.estimatedFeeOnlyUsdcUnits===String(minusFee)&&row.estimatedAfterAssumedGasReserveUsdcUnits===String(minusReserve));
  if(gross>0n)grossPositive++;if(minusFee>0n)feePositive++;if(minusReserve>0n)assumedReservePositive++;
 }
 requireEvidence(uniqueCalls.size===broader.quoteCalls&&rows100.size===parity.rows.length&&parity.rows.length===4);
 let localExactPaths=0,localExactLegs=0;const seen=new Set();
 for(const row of parity.rows){
  const key=JSON.stringify([row.principalUnits,row.poolIds]),actual=rows100.get(key);
  requireEvidence(actual&&!seen.has(key)&&row.status==='exact_numeric_parity'&&row.executable===false&&row.actualReturnedUnits===actual.returnedUnits&&row.localReturnedUnits===actual.returnedUnits&&
   row.actualGrossUsdcUnits===actual.grossUsdcUnits&&row.localGrossUsdcUnits===actual.grossUsdcUnits&&row.legs.length===actual.legs.length);
  seen.add(key);localExactPaths++;
  for(const [i,leg] of row.legs.entries()){
   const ref=actual.legs[i],l=leg.local;
   requireEvidence(leg.poolId===ref.poolId&&leg.amountInUnits===ref.amountInUnits&&leg.status==='exact_numeric_parity'&&l.status==='quoted'&&l.executable===false&&
    leg.actualAmountOutUnits===ref.amountOutUnits&&l.amountOutUnits===ref.amountOutUnits&&leg.actualSqrtPriceX96===ref.sqrtPriceX96After&&l.finalSqrtPriceX96===ref.sqrtPriceX96After&&
    leg.actualInitializedTicksCrossed===ref.initializedTicksCrossed&&l.initializedTicksCrossed===ref.initializedTicksCrossed&&l.consumedInputUnits===ref.amountInUnits);
   localExactLegs++;
  }
 }
 const coverage=parity.coverage,notComparedNon100Rows=broader.rows.length-rows100.size;
 requireEvidence(coverage.totalObservedDirectRows===broader.rows.length&&coverage.compared100Rows===rows100.size&&coverage.exact100Rows===localExactPaths&&
  coverage.compared100Legs===localExactLegs&&coverage.exact100Legs===localExactLegs&&coverage.non100RowsNotLocallyCompared===notComparedNon100Rows);
 return {asOfUtc:'2026-12-31T02:54:00Z',heads:scoped.headers.length,scopeLogs:scoped.logs.length,headsUnsubscribed:scoped.bothUnsubscribed,logsUnsubscribed:scoped.bothUnsubscribed,
  matchedLogs,matchedBlocks,exactBlocks:exact.blocks.length,localArrivalOffsetMinMs:Math.min(...offsets),localArrivalOffsetMaxMs:Math.max(...offsets),teardownLogs:scoped.logs.filter(l=>l.duringTeardown).length,exactReads:exact.requests,
  firstNonemptyOrderedLogs:selected.logs.length,coveredStateMatched:c.rows.filter(r=>r.matched).length,coveredStateTotal:c.rows.length,strictPreflightPassed:reconciliation.preflight.strictPacingPassed,
  preflightMinObservedMs:reconciliation.preflight.minGapMs,preflightRequiredMs:paceDeclaration.paceMs,preflightPaceViolations:reconciliation.preflight.paceViolations.length,
  projectionIterations:timings.length,projectionMedianUs,projectionP95Us,projectionMatchedRoutes,broaderPools:Object.keys(poolMeta).length,broaderFeePips:fees,broaderOriginReads:broader.requests,
  broaderUniqueQuoteCalls:uniqueCalls.size,broaderRows:broader.rows.length,grossPositive,feePositive,assumedReservePositive,loanFeeBps:Number(broader.loanRef.feeBasisPoints),
  loanCapacityUsdcUnits:broader.loanRef.availableLiquidityUnits,assumedGasReserveUsdcUnits:broader.gasReserveUsdcUnits,
  localComparedPaths:rows100.size,localExactPaths,localComparedLegs:coverage.compared100Legs,localExactLegs,notComparedNon100Rows,currentVerified:false,executable:false};
}
// Subsequent same-block four-pool V2 candidate: distinct date and evidence
// from the prior local-100-only experiment. No additional market quotes.
function projectFourPoolV2(declaration,preflight,state,reconciliation,parity,broader){
 const headMatches=(a,b)=>a?.number===b?.number&&a?.hash===b?.hash&&a?.parentHash===b?.parentHash&&a?.timestampSeconds===b?.timestampSeconds;
 const getPin=name=>RESEARCH_ARCHIVES.find(a=>a.name==='base-2026-12-31-v3-'+name);
 const quoteSha=getPin('four-pool-quote-result.json.gz').rawSha;
 requireEvidence(declaration.paceMs===500&&preflight.declarationSHA256===getPin('fee500-state-preflight-declaration.json').sha&&
  preflight.sourceArchiveSHA256===quoteSha&&state.sourceArchiveSHA256===quoteSha&&
  reconciliation.source==='independent_exact_fee500_state_only'&&reconciliation.strictPacingPassed===true&&
  reconciliation.local500ArithmeticVerified===false&&reconciliation.sourceBytecodeEquivalence===false&&reconciliation.currentVerified===false&&reconciliation.executable===false&&
  headMatches(reconciliation.head,broader.head)&&reconciliation.snapshots.length===2&&
  reconciliation.snapshots.every(s=>s.feePips==='500'&&broader.poolMeta[s.poolAddress.toLowerCase()]?.feePips===500));
 for(const [raw,saved] of [[preflight,reconciliation.preflight],[state,reconciliation.state]]){
  requireEvidence(raw.status==='observed'&&raw.failure===null&&raw.executable===false&&raw.sourceArchiveSHA256===quoteSha&&
   raw.snapshots.length===1&&headMatches(raw.snapshots[0].head,reconciliation.head)&&raw.journal.length===raw.requests&&
   iso(raw.finishedAt)&&Date.parse(raw.finishedAt)<=Date.parse('2026-12-31T03:00:00Z'));
  const gaps=raw.journal.slice(1).map((r,i)=>Date.parse(r.startedAt)-Date.parse(raw.journal[i].finishedAt));
  requireEvidence(saved.status==='historical_scope_reconstructed'&&saved.requests===raw.requests&&saved.strictPacingPassed===true&&saved.paceViolations.length===0&&saved.preflightPaceViolations.length===0&&
   saved.minGapMs===Math.min(...gaps)&&gaps.every(g=>g>=declaration.paceMs)&&saved.currentVerified===false&&saved.executable===false);
 }
 requireEvidence(parity.schemaVersion===2&&parity.quoteResultSHA256===quoteSha&&parity.state500NormalizedSHA256===getPin('fee500-state-reconciliation.json.gz').rawSha&&
  headMatches(parity.head,reconciliation.head)&&parity.providerCompletenessProven===false&&parity.sourceBytecodeEquivalence===false&&parity.currentVerified===false&&
  parity.candidateEligible===false&&parity.executable===false&&parity.localGraph.currentVerified===false&&parity.localGraph.candidateEligible===false&&parity.localGraph.executable===false&&
  headMatches(parity.localGraph.block,reconciliation.head)&&parity.rows.length===broader.rows.length&&parity.localGraph.rows.length===broader.rows.length);
 const actualDirect=new Map(),actualRows=new Map(),graphKeys=new Set(),localRows=new Set(),seenIds=new Set();
 for(const row of broader.rows){
  const key=JSON.stringify([row.principalUnits,row.poolIds]);requireEvidence(!actualRows.has(key));actualRows.set(key,row);
  for(const l of row.legs){
   if(actualDirect.has(l.receiptJournalId)){requireEvidence(JSON.stringify(actualDirect.get(l.receiptJournalId))===JSON.stringify(l));}
   else actualDirect.set(l.receiptJournalId,l);
  }
 }
 let localExactUniqueLegs=0,fee100Legs=0,fee500Legs=0,abstainedLegs=0,mismatchLegs=0;
 requireEvidence(parity.directLegs.length===actualDirect.size&&actualDirect.size===broader.quoteCalls);
 for(const leg of parity.directLegs){
  const a=leg.actual,ref=actualDirect.get(a.receiptJournalId),l=leg.local;
  requireEvidence(ref&&!seenIds.has(a.receiptJournalId)&&leg.executable===false&&l.executable===false&&
   ['poolId','feePips','tokenIn','tokenOut','amountInUnits','amountOutUnits','sqrtPriceX96After','initializedTicksCrossed'].every(k=>a[k]===ref[k]));
  seenIds.add(a.receiptJournalId);
  if(l.status==='unavailable'){abstainedLegs++;requireEvidence(leg.status!=='exact_numeric_parity');}
  else if(l.status==='quoted'&&l.amountOutUnits===a.amountOutUnits&&l.finalSqrtPriceX96===a.sqrtPriceX96After&&
   l.initializedTicksCrossed===a.initializedTicksCrossed&&l.consumedInputUnits===a.amountInUnits){
   requireEvidence(leg.status==='exact_numeric_parity');localExactUniqueLegs++;
   if(a.feePips===100)fee100Legs++;else{requireEvidence(a.feePips===500);fee500Legs++;}
  }else{requireEvidence(leg.status!=='exact_numeric_parity');mismatchLegs++;}
 }
 let localMatchedRoutes=0,grossPositive=0,graphLegs=0;const seenRows=new Set();
 for(const [i,row] of parity.rows.entries()){
  const key=JSON.stringify([row.principalUnits,row.poolIds]),ref=actualRows.get(key),g=parity.localGraph.rows[i];
  requireEvidence(ref&&!seenRows.has(key)&&row.status==='exact_numeric_parity'&&row.executable===false&&row.candidateEligible===false&&
   row.localGraphStatus==='local_amount_estimate_only'&&row.actualReturnedUnits===ref.returnedUnits&&row.localReturnedUnits===ref.returnedUnits&&
   row.actualGrossUsdcUnits===ref.grossUsdcUnits&&row.localGrossUsdcUnits===ref.grossUsdcUnits&&
   JSON.stringify(row.directLegReceiptIds)===JSON.stringify(ref.legs.map(l=>l.receiptJournalId)));
  seenRows.add(key);localMatchedRoutes++;if(BigInt(ref.grossUsdcUnits)>0n)grossPositive++;
  const gkey=JSON.stringify([g.principalUnits,g.poolIds]),gr=actualRows.get(gkey);
  requireEvidence(gr&&!localRows.has(gkey)&&g.status==='local_amount_estimate_only'&&g.executable===false&&g.candidateEligible===false&&g.estimatedNetUsdcUnits===null&&
   g.returnedUnits===gr.returnedUnits&&g.grossUsdcUnits===gr.grossUsdcUnits&&g.legs.length===2);
  localRows.add(gkey);
  for(const [j,l] of g.legs.entries()){
   const actual=gr.legs[j];
   requireEvidence(l.status==='quoted'&&l.executable===false&&l.poolId===actual.poolId&&l.tokenIn===actual.tokenIn&&l.tokenOut===actual.tokenOut&&
    l.amountInUnits===actual.amountInUnits&&l.amountOutUnits===actual.amountOutUnits&&l.finalSqrtPriceX96===actual.sqrtPriceX96After&&l.initializedTicksCrossed===actual.initializedTicksCrossed);
   graphKeys.add(JSON.stringify([l.poolId,l.tokenIn,l.tokenOut,l.amountInUnits]));graphLegs++;
  }
 }
 const c=parity.coverage,graph=parity.localGraph.coverage,uniqueLocalQuotes=graphKeys.size,cacheHits=graphLegs-uniqueLocalQuotes;
 requireEvidence(c.rows.total===actualRows.size&&c.rows.exact===localMatchedRoutes&&c.rows.withheld===0&&c.rows.mismatch===0&&
  c.directIndependentLegs.total===actualDirect.size&&c.directIndependentLegs.exact===localExactUniqueLegs&&c.directIndependentLegs.withheld===abstainedLegs&&c.directIndependentLegs.mismatch===mismatchLegs&&
  c.direct100Legs.total===fee100Legs&&c.direct100Legs.exact===fee100Legs&&c.direct500Legs.total===fee500Legs&&c.direct500Legs.exact===fee500Legs&&
  JSON.stringify(c.graph)===JSON.stringify(graph)&&graph.uniqueQuoteCalls===uniqueLocalQuotes&&graph.cacheHits===cacheHits&&
  graph.quotedRows===localMatchedRoutes&&graph.unavailableRows===0&&graph.unsearchedRows===0);
 return {asOfUtc:'2026-12-31T03:00:00Z',historicalBlocks:1,stateOriginReads:preflight.requests+state.requests,preflightOriginReads:preflight.requests,stateGetterOriginReads:state.requests,
  preflightMinObservedMs:reconciliation.preflight.minGapMs,stateMinObservedMs:reconciliation.state.minGapMs,requiredPaceMs:declaration.paceMs,strictPacingPassed:reconciliation.strictPacingPassed,
  actualRoutes:actualRows.size,localMatchedRoutes,uniqueDirectLegs:actualDirect.size,localExactUniqueLegs,fee100Legs,fee500Legs,abstainedLegs,mismatchLegs,uniqueLocalQuotes,cacheHits,grossPositive,currentVerified:false,executable:false};
}
// Fixed expanded one-block direct sample. A clipped quote is unavailable,
// not zero or a profitable estimate. The reused seed ledger is distinct.
function projectTwelvePool(d,a,prior){
 const headMatches=(x,y)=>x?.number===y?.number&&x?.hash===y?.hash&&x?.parentHash===y?.parentHash&&x?.timestampSeconds===y?.timestampSeconds;
 const getPin=name=>RESEARCH_ARCHIVES.find(s=>s.name==='base-2026-12-31-v3-'+name);
 const priorSHA=getPin('four-pool-quote-result.json.gz').rawSha;
 requireEvidence(a.status==='observed'&&a.failure===null&&a.canonicalRecheckMatched===true&&a.localModelValidated===false&&
  a.sourceBytecodeEquivalence===false&&a.currentVerified===false&&a.executable===false&&
  a.declarationSHA256===getPin('12pool-direct-declaration.json').sha&&d.priorFourPoolResultSHA256===priorSHA&&
  a.loanReference.archiveSHA256===priorSHA&&a.loanReference.origin==='prior_same_hash_verified_archive'&&
  headMatches(d.head,a.head)&&headMatches(prior.head,a.head)&&headMatches(a.loanReference.head,a.head)&&
  JSON.stringify(a.loanReference.reference)===JSON.stringify(prior.loanRef)&&
  a.loanReference.reference.provider==='Aave V3'&&a.loanReference.reference.status==='observed_supported'&&
  a.loanReference.reference.feeReferenceStatus==='observed'&&uint(a.loanReference.reference.feeBasisPoints)&&
  a.gasReserveUsdcUnits===d.gasReserveUsdcUnits&&a.gasReserveUsdcUnits===prior.gasReserveUsdcUnits&&
  a.rows.length===d.rows.length&&d.rows.length===304&&d.pools.length===12&&d.tokens.length===3&&
  d.amountsUsdcUnits.join(',')==='10000000,1000000000'&&d.minimumObservedPaceMs===500&&a.journal.length===a.requests&&
  a.requests<=d.maxOriginReads&&iso(a.finishedAt)&&Date.parse(a.finishedAt)<=Date.parse('2026-12-31T03:23:00Z'));
 const gaps=a.journal.slice(1).map((r,i)=>Date.parse(r.startedAt)-Date.parse(a.journal[i].finishedAt));
 requireEvidence(gaps.every(g=>g>=d.minimumObservedPaceMs));
 const minObservedPaceMs=Math.min(...gaps),poolMeta=a.poolMeta;
 const feePips=[...new Set(Object.values(poolMeta).map(p=>p.feePips))].sort((x,y)=>x-y);
 requireEvidence(Object.keys(poolMeta).length===d.pools.length&&feePips.join(',')==='100,500');
 for(const p of d.pools){
  const m=poolMeta[p.poolId];
  requireEvidence(m&&m.venue===p.venue&&m.feePips===p.feePips&&m.token0===p.token0&&m.token1===p.token1);
 }
 const priorLegs=new Map();
 for(const r of prior.rows)for(const l of r.legs)priorLegs.set(l.receiptJournalId,l);
 requireEvidence(priorLegs.size===d.requiredPriorQuoteSeeds);
 const priorUsed=new Set(),newUsed=new Set(),clippedKeys=new Set(),quoteKeys=new Map(),seenRows=new Set();
 const perSize=new Map(d.amountsUsdcUnits.map(amount=>[amount,{planned:0,quoted:0,twoPlanned:0,twoQuoted:0,threePlanned:0,threeQuoted:0,best:null}]));
 let quotedRows=0,unavailableRows=0,grossPositive=0,feePositive=0,assumedReservePositive=0,priorSeedHits=0,newLegUses=0;
 for(const [i,row] of a.rows.entries()){
  const declared=d.rows[i],size=perSize.get(row.principalUnits),key=JSON.stringify([row.principalUnits,row.poolIds]);
  requireEvidence(size&&!seenRows.has(key)&&['principalUnits','poolIds','tokens','fees','venues'].every(k=>JSON.stringify(row[k])===JSON.stringify(declared[k]))&&
   row.executable===false&&(row.poolIds.length===2||row.poolIds.length===3)&&row.legs.length>0&&row.legs.length<=row.poolIds.length);
  seenRows.add(key);size.planned++;size[row.poolIds.length===2?'twoPlanned':'threePlanned']++;
  let input=row.principalUnits,blocked=false;
  for(const [j,l] of row.legs.entries()){
   requireEvidence(!blocked&&l.poolId===row.poolIds[j]&&l.feePips===row.fees[j]&&l.venue===row.venues[j]&&
    l.tokenIn===row.tokens[j]&&l.tokenOut===row.tokens[j+1]&&l.amountInUnits===input&&uint(l.amountInUnits));
   const qkey=JSON.stringify([l.poolId,l.tokenIn,l.tokenOut,l.amountInUnits]);
   if(quoteKeys.has(qkey))requireEvidence(JSON.stringify(quoteKeys.get(qkey))===JSON.stringify(l));
   else quoteKeys.set(qkey,l);
   if(l.origin==='prior_same_hash_archive'){
    const ref=priorLegs.get(l.receiptJournalId);
    requireEvidence(ref&&l.receiptArchiveSHA256===priorSHA&&l.status==='quoted'&&
     ['poolId','venue','feePips','tokenIn','tokenOut','amountInUnits','amountOutUnits','sqrtPriceX96After','initializedTicksCrossed','quoterGasEstimateUnits'].every(k=>l[k]===ref[k]));
    priorUsed.add(l.receiptJournalId);priorSeedHits++;
   }else{
    requireEvidence(l.origin==='new_exact_hash_read'&&a.journal.some(r=>r.id===l.receiptJournalId&&r.method==='eth_call'));
    newUsed.add(l.receiptJournalId);newLegUses++;
   }
   if(l.status==='quoted'){requireEvidence(uint(l.amountOutUnits));input=l.amountOutUnits;}
   else{
    requireEvidence(l.status==='unavailable'&&l.reason==='clipped_price_limit_quote'&&j===row.legs.length-1&&row.principalUnits==='1000000000'&&row.poolIds.length===3);
    blocked=true;clippedKeys.add(qkey);
   }
  }
  if(blocked){
   requireEvidence(row.status==='quote_unavailable'&&row.reason==='clipped_price_limit_quote'&&row.returnedUnits===null&&row.grossUsdcUnits===null&&
    row.estimatedLoanFeeUsdcUnits===null&&row.estimatedFeeOnlyUsdcUnits===null&&row.estimatedAfterAssumedGasReserveUsdcUnits===null&&
    row.blockedLaterLegs===row.poolIds.length-row.legs.length);
   unavailableRows++;continue;
  }
  requireEvidence(row.status==='quoted_historical_only'&&row.reason===null&&row.legs.length===row.poolIds.length&&row.loanReferenceSufficient===true&&
   row.returnedUnits===input&&uint(row.returnedUnits)&&uint(row.principalUnits));
  quotedRows++;size.quoted++;size[row.poolIds.length===2?'twoQuoted':'threeQuoted']++;
  const principal=BigInt(row.principalUnits),gross=BigInt(row.returnedUnits)-principal,grossFee=(principal*BigInt(a.loanReference.reference.feeBasisPoints)+9999n)/10000n;
  const afterFee=gross-grossFee,afterReserve=afterFee-BigInt(a.gasReserveUsdcUnits);
  requireEvidence(principal<=BigInt(a.loanReference.reference.availableLiquidityUnits)&&row.grossUsdcUnits===String(gross)&&
   row.estimatedLoanFeeUsdcUnits===String(grossFee)&&row.estimatedFeeOnlyUsdcUnits===String(afterFee)&&row.estimatedAfterAssumedGasReserveUsdcUnits===String(afterReserve));
  if(gross>0n)grossPositive++;if(afterFee>0n)feePositive++;if(afterReserve>0n)assumedReservePositive++;
  if(size.best===null||gross>size.best)size.best=gross;
 }
 const c=a.coverage,newQuoteReads=newUsed.size,priorQuoteSeeds=priorUsed.size,cacheHits=priorSeedHits+newLegUses-newQuoteReads;
 requireEvidence(quoteKeys.size===newQuoteReads+priorQuoteSeeds&&priorQuoteSeeds===priorLegs.size&&a.requests===d.requiredIdentityReads+newQuoteReads&&
  c.plannedRows===seenRows.size&&c.quotedRows===quotedRows&&c.quoteUnavailableRows===unavailableRows&&c.incompleteRows===0&&c.unsearchedRows===0&&
  quotedRows+unavailableRows===seenRows.size&&c.priorSeedCount===priorLegs.size&&c.priorUniqueSeedsUsed===priorQuoteSeeds&&c.priorSeedHits===priorSeedHits&&
  c.newQuoteReads===newQuoteReads&&c.newCacheHits===newLegUses-newQuoteReads&&c.cacheHits===cacheHits&&c.uniqueQuoteUnavailable===clippedKeys.size&&
  c.grossPositiveRows===grossPositive&&c.feeOnlyPositiveRows===feePositive&&c.assumedReservePositiveRows===assumedReservePositive);
 const ten=perSize.get('10000000'),thousand=perSize.get('1000000000');
 requireEvidence(ten.best!==null&&thousand.best!==null);
 return {asOfUtc:'2026-12-31T03:23:00Z',historicalBlocks:1,pools:d.pools.length,tokens:d.tokens.length,feePips,plannedRows:seenRows.size,quotedRows,unavailableRows,
  clippedUniqueQuoteKeys:clippedKeys.size,unsearchedRows:c.unsearchedRows,incomplete:c.incompleteRows!==0,tenPlanned:ten.planned,tenQuoted:ten.quoted,thousandPlanned:thousand.planned,
  thousandQuoted:thousand.quoted,thousandTwoHopPlanned:thousand.twoPlanned,thousandTwoHopQuoted:thousand.twoQuoted,thousandThreeHopPlanned:thousand.threePlanned,thousandThreeHopQuoted:thousand.threeQuoted,
  originReads:a.requests,newQuoteReads,priorQuoteSeeds,cacheHits,minObservedPaceMs,grossPositive,feePositive,assumedReservePositive,bestTenGrossUsdcUnits:String(ten.best),
  bestThousandGrossUsdcUnits:String(thousand.best),loanFeeBps:Number(a.loanReference.reference.feeBasisPoints),assumedGasReserveUsdcUnits:a.gasReserveUsdcUnits,
  historicalLoanReference:true,localParityVerified:a.localModelValidated,currentVerified:false,executable:false};
}
// Later independent state and local comparison of the frozen expanded
// direct sample. Unknown bitmap words stay withheld; absence is not zero.
function projectTwelvePoolLocal(preDeclaration,stateDeclaration,preflight,state,reconciliation,local,direct,previous100,previous500){
 const getPin=name=>RESEARCH_ARCHIVES.find(s=>s.name==='base-2026-12-31-v3-'+name);
 const directSHA=getPin('12pool-direct-result.json.gz').rawSha;
 const headMatches=(x,y)=>x?.number===y?.number&&x?.hash===y?.hash&&x?.parentHash===y?.parentHash&&x?.timestampSeconds===y?.timestampSeconds;
 requireEvidence(reconciliation.source==='fixed_cbBTC_additional_state'&&reconciliation.strictPacingPassed===true&&reconciliation.sourceBytecodeEquivalence===false&&
  reconciliation.currentVerified===false&&reconciliation.executable===false&&reconciliation.quoteSourceSHA256===directSHA&&
  headMatches(reconciliation.head,direct.head)&&reconciliation.snapshots.length===8&&reconciliation.unavailable.length===0&&
  local.directArchiveSHA256===directSHA&&local.state100RawSHA256===getPin('dual-state-state-result.json.gz').rawSha&&
  local.state500RawSHA256===getPin('fee500-state-state-result.json.gz').rawSha&&local.withheldPools.length===0&&
  local.currentVerified===false&&local.providerCompletenessProven===false&&local.candidateEligible===false&&local.executable===false&&
  JSON.stringify(local.directCoverage)===JSON.stringify(direct.coverage));
 const requiredPaceMs=preDeclaration.plan.bounds.minimumObservedPaceMs;
 requireEvidence(requiredPaceMs===500&&stateDeclaration.plan.bounds.minimumObservedPaceMs===requiredPaceMs&&
  preflight.declarationSHA256===getPin('multipool-state-preflight-declaration.json').sha&&
  state.declarationSHA256===getPin('multipool-state-state-declaration.json').sha&&
  state.preflightRawSHA256===getPin('multipool-state-preflight-result.json.gz').rawSha&&
  stateDeclaration.preflightRawSHA256===state.preflightRawSHA256);
 for(const [decl,raw,saved,stage] of [[preDeclaration,preflight,reconciliation.preflight,'preflight'],[stateDeclaration,state,reconciliation.state,'state']]){
  requireEvidence(decl.stage===stage&&decl.plan.stage===stage&&decl.quoteRawSHA256===directSHA&&
   headMatches(decl.plan.head,direct.head)&&raw.stage===stage&&raw.status==='observed'&&raw.failure===null&&raw.currentVerified===false&&
   raw.executable===false&&raw.sourceBytecodeEquivalence===false&&raw.quoteSourceSHA256===directSHA&&
   raw.journal.length===raw.requests&&iso(raw.finishedAt)&&Date.parse(raw.finishedAt)<=Date.parse('2026-12-31T03:27:00Z')&&
   JSON.stringify(raw.decoded)===JSON.stringify(saved));
  const gaps=raw.journal.slice(1).map((r,i)=>Date.parse(r.startedAt)-Date.parse(raw.journal[i].finishedAt));
  requireEvidence(saved.complete===true&&saved.requests===raw.requests&&saved.strictPacingPassed===true&&saved.paceViolations.length===0&&
   saved.minGapMs===Math.min(...gaps)&&gaps.every(g=>g>=requiredPaceMs)&&saved.currentVerified===false&&saved.executable===false&&
   saved.observed.length===8&&saved.observed.every(p=>p.status===(stage==='preflight'?'identity_preflight_observed':'state_observed')));
 }
 requireEvidence(local.additionalStateJournalSHA256===reconciliation.state.journalSHA256&&local.additionalPreflightJournalSHA256===reconciliation.preflight.journalSHA256&&
  headMatches(previous100.snapshots.at(-1).head,direct.head)&&headMatches(previous500.snapshots[0].head,direct.head));
 const reviewed=new Set();
 for(const s of [...previous100.snapshots.at(-1).pools,...previous500.snapshots[0].pools,...reconciliation.snapshots]){
  const id=(s.poolAddress??s.pool).toLowerCase();requireEvidence(!reviewed.has(id)&&Object.hasOwn(direct.poolMeta,id));reviewed.add(id);
 }
 requireEvidence(reviewed.size===local.statePoolCoverage&&reviewed.size===Object.keys(direct.poolMeta).length);
 const p=local.parity,c=p.coverage,graph=c.localGraph;
 requireEvidence(p.source==='fixed_reviewed_twelve_pool_same_head_numeric_comparison_only'&&headMatches(p.head,direct.head)&&
  p.providerCompletenessProven===false&&p.sourceBytecodeEquivalence===false&&p.currentVerified===false&&p.candidateEligible===false&&p.executable===false&&
  p.rows.length===direct.rows.length);
 const directRows=new Map(),directQuoted=new Map(),directUnavailable=new Map(),quoteKey=l=>JSON.stringify([l.poolId,l.tokenIn,l.tokenOut,l.amountInUnits]);
 for(const r of direct.rows){
  const key=JSON.stringify([r.principalUnits,r.poolIds]);requireEvidence(!directRows.has(key));directRows.set(key,r);
  for(const l of r.legs){
   const map=l.status==='quoted'?directQuoted:directUnavailable,k=quoteKey(l);
   if(map.has(k))requireEvidence(JSON.stringify(map.get(k))===JSON.stringify(l));else map.set(k,l);
  }
 }
 let exactRows=0,localWithheldRows=0,directUnavailableRows=0,mismatchRows=0;const rowSeen=new Set();
 for(const r of p.rows){
  const key=JSON.stringify([r.principalUnits,r.poolIds]),ref=directRows.get(key);
  requireEvidence(ref&&!rowSeen.has(key)&&r.executable===false&&
   JSON.stringify(r.tokenOrder)===JSON.stringify(ref.tokens)&&r.directReturnedUnits===ref.returnedUnits&&r.directGrossUsdcUnits===ref.grossUsdcUnits);
  rowSeen.add(key);
  if(r.status==='exact'){
   requireEvidence(ref.status==='quoted_historical_only'&&r.localStatus==='local_amount_estimate_only'&&r.localReturnedUnits===ref.returnedUnits&&r.localGrossUsdcUnits===ref.grossUsdcUnits);
   exactRows++;
  }else if(r.status==='local_withheld'||r.status==='direct_unavailable'){
   requireEvidence(r.localStatus==='withheld'&&r.localReturnedUnits===null&&r.localGrossUsdcUnits===null&&r.localReasonCodes.includes('unknown_bitmap_word'));
   if(r.status==='local_withheld'){requireEvidence(ref.status==='quoted_historical_only');localWithheldRows++;}
   else{requireEvidence(ref.status==='quote_unavailable');directUnavailableRows++;}
  }else{requireEvidence(r.status==='mismatch');mismatchRows++;}
 }
 let exactLegs=0,localWithheldLegs=0,unknownBitmapWordLegs=0,mismatchLegs=0;const legSeen=new Set();
 requireEvidence(p.independentLegs.length===directQuoted.size&&p.unavailableLegs.length===directUnavailable.size);
 for(const leg of p.independentLegs){
  const k=quoteKey(leg.direct),ref=directQuoted.get(k),l=leg.local;
  requireEvidence(ref&&!legSeen.has(k)&&leg.executable===false&&l.executable===false&&
   ['poolId','venue','feePips','tokenIn','tokenOut','amountInUnits','amountOutUnits','sqrtPriceX96After','initializedTicksCrossed'].every(field=>leg.direct[field]===ref[field]));
  legSeen.add(k);
  if(leg.status==='exact'){
   requireEvidence(l.status==='quoted'&&l.amountOutUnits===ref.amountOutUnits&&l.finalSqrtPriceX96===ref.sqrtPriceX96After&&
    l.initializedTicksCrossed===ref.initializedTicksCrossed&&l.consumedInputUnits===ref.amountInUnits);exactLegs++;
  }else if(leg.status==='local_withheld'){
   requireEvidence(l.status==='unavailable'&&l.amountOutUnits===null&&l.finalSqrtPriceX96===null&&l.consumedInputUnits===null);localWithheldLegs++;
   if(l.reasonCodes.includes('unknown_bitmap_word'))unknownBitmapWordLegs++;
  }else{requireEvidence(leg.status==='mismatch');mismatchLegs++;}
 }
 let directUnavailableBothWithheld=0,localQuotesWithoutDirect=0;const unavailableSeen=new Set();
 for(const leg of p.unavailableLegs){
  const k=quoteKey(leg.direct),ref=directUnavailable.get(k);
  requireEvidence(ref&&!unavailableSeen.has(k)&&leg.direct.reason===ref.reason&&leg.executable===false&&leg.local.executable===false);
  unavailableSeen.add(k);
  if(leg.status==='both_withheld'){requireEvidence(leg.local.status==='unavailable'&&leg.local.amountOutUnits===null);directUnavailableBothWithheld++;}
  else{requireEvidence(leg.local.status==='quoted');localQuotesWithoutDirect++;}
 }
 requireEvidence(c.plannedRows===direct.rows.length&&c.retainedRows===p.rows.length&&c.rows.exact===exactRows&&c.rows.local_withheld===localWithheldRows&&
  c.rows.direct_unavailable===directUnavailableRows&&c.rows.mismatch===mismatchRows&&c.directUniqueQuotedLegs===directQuoted.size&&
  c.directUniqueUnavailableLegs===directUnavailable.size&&c.uniqueLegs.exact===exactLegs&&c.uniqueLegs.local_withheld===localWithheldLegs&&
  c.uniqueLegs.mismatch===mismatchLegs&&c.uniqueLegs.direct_unavailable===0&&c.unavailableLegs.bothWithheld===directUnavailableBothWithheld&&
  c.unavailableLegs.localQuoteWithoutDirectReference===localQuotesWithoutDirect&&graph.plannedRows===direct.rows.length&&graph.retainedRows===direct.rows.length&&
  graph.quotedRows===exactRows&&graph.withheldRows===localWithheldRows+directUnavailableRows&&graph.unsearchedRows===0&&graph.withheldBudgetRows===0&&
  graph.snapshotEntries===reviewed.size&&graph.reviewedMetadataEntries===reviewed.size&&nonnegative(graph.uniqueQuoteCalls)&&nonnegative(graph.cacheHits)&&
  graph.uniqueQuoteCalls+graph.cacheHits<=graph.maximumPlannedLegOccurrences);
 return {asOfUtc:'2026-12-31T03:27:00Z',historicalBlocks:1,stateOriginReads:preflight.requests+state.requests,preflightOriginReads:preflight.requests,stateGetterOriginReads:state.requests,
  preflightMinObservedMs:reconciliation.preflight.minGapMs,stateMinObservedMs:reconciliation.state.minGapMs,requiredPaceMs,strictPacingPassed:reconciliation.strictPacingPassed,
  newStateEntries:reconciliation.snapshots.length,totalReviewedStateEntries:reviewed.size,retainedRows:p.rows.length,exactRows,localWithheldRows,directUnavailableRows,mismatchRows,
  actualUniqueQuotedLegs:directQuoted.size,exactLegs,localWithheldLegs,unknownBitmapWordLegs,mismatchLegs,directUnavailableKeys:directUnavailable.size,directUnavailableBothWithheld,
  localQuotesWithoutDirect,uniqueLocalQuotes:graph.uniqueQuoteCalls,cacheHits:graph.cacheHits,localQuotedRows:graph.quotedRows,localWithheldTotalRows:graph.withheldRows,
  localUnsearchedRows:graph.unsearchedRows,currentVerified:false,executable:false};
}
// Separate bounded mixed-family direct experiment. Only new Aero's exact
// amount/context views have numeric local parity, not combined route parity.
function projectCrossFamily(d,a){
 const pin=RESEARCH_ARCHIVES.find(s=>s.name==='base-2026-12-31-cross-family-quote-declaration.json');
 requireEvidence(a.declarationSHA256===pin.sha&&a.sourceType==='historical_direct_view_observation'&&
  a.status==='observed'&&a.failure===null&&a.canonicalRecheckMatched===true&&a.currentVerified===false&&a.executable===false&&
  d.executable===false&&d.head.number===a.head.number&&d.head.hash===a.head.hash&&
  a.sourceBytecodeEquivalence===false&&a.combinedArithmeticVerified===false&&a.loanAvailability==='unknown'&&a.actualExecutionGasUsdcUnits===null&&
  uint(a.premiumReferenceBps)&&a.gasReserveUsdcUnits===d.gasReserveUsdcUnits&&d.principalUsdcUnits==='10000000'&&
  a.journal.length===a.requests&&a.requests===d.maxReads&&a.rows.length===d.paths.length&&d.paths.length===20&&d.pools.length===5&&
  Object.keys(a.poolMeta).length===5&&iso(a.finishedAt)&&Date.parse(a.finishedAt)<=Date.parse('2026-12-31T03:28:00Z'));
 const gaps=a.journal.slice(1).map((r,i)=>Date.parse(r.startedAt)-Date.parse(a.journal[i].finishedAt));
 requireEvidence(gaps.every(g=>g>=d.minimumObservedPaceMs));
 const pools=new Map(d.pools.map(p=>[p.address,p])),seen=new Set(),directViews=new Map(),contextFees=new Map();
 let quotedRoutes=0,nonV3Routes=0,grossPositive=0,feePositive=0,assumedReservePositive=0,newAeroUsageRefs=0,best=null,bestNonV3=null;
 for(const [i,row] of a.rows.entries()){
  const p=d.paths[i],key=JSON.stringify([row.principalUnits,row.poolIds]);
  requireEvidence(!seen.has(key)&&['principalUnits','poolIds','models','tokenOrder','requiresNonV3'].every(k=>JSON.stringify(p[k])===JSON.stringify(row[k]))&&
   row.currentVerified===false&&row.executable===false&&row.status==='quoted_historical_only'&&row.legs.length===2&&
   row.poolIds.length===2&&row.poolIds[0]!==row.poolIds[1]&&row.principalUnits===d.principalUsdcUnits&&
   row.requiresNonV3===row.models.some(m=>m!=='concentrated_v3')&&
   row.legs[0].amountInUnits===row.principalUnits&&row.legs[1].amountInUnits===row.legs[0].amountOutUnits&&row.returnedUnits===row.legs[1].amountOutUnits);
  seen.add(key);quotedRoutes++;
  let isNonV3=row.requiresNonV3;
  const principal=BigInt(row.principalUnits),gross=BigInt(row.returnedUnits)-principal,fee=(principal*BigInt(a.premiumReferenceBps)+9999n)/10000n;
  const afterFee=gross-fee,afterReserve=afterFee-BigInt(a.gasReserveUsdcUnits);
  requireEvidence(uint(row.returnedUnits)&&row.grossUsdcUnits===String(gross)&&row.estimatedFeeOnlyUsdcUnits===String(afterFee)&&row.estimatedAfterAssumedGasReserveUsdcUnits===String(afterReserve));
  if(gross>0n)grossPositive++;if(afterFee>0n)feePositive++;if(afterReserve>0n)assumedReservePositive++;
  if(best===null||gross>best)best=gross;
  if(isNonV3){nonV3Routes++;if(bestNonV3===null||gross>bestNonV3)bestNonV3=gross;}
  for(const [j,l] of row.legs.entries()){
   requireEvidence(l.status==='observed_direct_view'&&l.executionEligible===false&&l.poolId===row.poolIds[j]&&
    pools.get(l.poolId)?.model===row.models[j]&&pools.get(l.poolId)?.venue===l.venue&&
    l.tokenIn===row.tokenOrder[j]&&l.tokenOut===row.tokenOrder[j+1]&&uint(l.amountInUnits)&&uint(l.amountOutUnits)&&
    a.journal.some(r=>r.id===l.receiptJournalId&&r.method==='eth_call'));
   if(directViews.has(l.receiptJournalId))requireEvidence(JSON.stringify(directViews.get(l.receiptJournalId))===JSON.stringify(l));
   else directViews.set(l.receiptJournalId,l);
   if(row.models[j]==='new_aero_volatile'){
    const c=l.context,m=l.localArithmetic;requireEvidence(c&&m&&c.feeBps==='30'&&c.mevFeeBps==='0'&&c.toxic===false&&
     c.senderArgument===d.newAeroContext.feeSenderArgument&&c.callFrom===d.newAeroContext.callFrom&&
     a.journal.some(r=>r.id===c.receiptJournalId&&r.method==='eth_call')&&
     m.formulaOutputUnits===l.amountOutUnits&&m.matchesDirectView===true&&m.sourceBytecodeEquivalence===false&&m.admission===false);
    const k=JSON.stringify([l.poolId,l.tokenIn,l.amountInUnits,c.storedReserves,c.senderArgument,c.callFrom]);
    if(contextFees.has(k))requireEvidence(contextFees.get(k).receiptJournalId===c.receiptJournalId);
    else contextFees.set(k,c);newAeroUsageRefs++;
   }else requireEvidence(l.localArithmetic===null&&l.context===null);
  }
 }
 const newAeroExactDirectLegs=[...directViews.values()].filter(l=>l.venue==='aero-new'&&l.localArithmetic.matchesDirectView===true).length;
 requireEvidence(directViews.size===a.quoteCalls&&a.quoteCalls===d.maxQuotes&&contextFees.size===newAeroExactDirectLegs&&best!==null&&bestNonV3!==null&&
  a.coverage.plannedRows===seen.size&&a.coverage.quotedRows===quotedRoutes&&a.coverage.unavailableRows===0);
 return {asOfUtc:'2026-12-31T03:28:00Z',historicalBlocks:1,pools:d.pools.length,originReads:a.requests,independentDirectViews:directViews.size,
  plannedRoutes:seen.size,quotedRoutes,nonV3Routes,grossPositive,feePositive,assumedReservePositive,bestGrossUsdcUnits:String(best),bestNonV3GrossUsdcUnits:String(bestNonV3),
  loanFeeBps:Number(a.premiumReferenceBps),assumedGasReserveUsdcUnits:a.gasReserveUsdcUnits,newAeroFeeObservations:contextFees.size,
  newAeroFeeBps:Number([...contextFees.values()][0].feeBps),newAeroExactDirectLegs,newAeroUsageRefs,sourceBytecodeEquivalence:a.sourceBytecodeEquivalence,
  mixedVenueLocalParityVerified:a.combinedArithmeticVerified,currentVerified:false,executable:false};
}
// The prepared graph timing and conditional marginal bounds reuse the
// historical twelve-pool ledger; neither is a new market observation.
function projectSearchEfficiency(d,b,spot,local,direct){
 const getPin=name=>RESEARCH_ARCHIVES.find(s=>s.name==='base-2026-12-31-v3-'+name);
 const localSHA=getPin('12pool-local-v3-parity.json.gz').rawSha,directSHA=getPin('12pool-direct-result.json.gz').rawSha;
 const coverage=local.parity.coverage;
 requireEvidence(d.frozenParityRawSHA256===localSHA&&b.declarationSHA256===getPin('twelve-prepared-benchmark-declaration.json').sha&&
  d.plannedRows===direct.rows.length&&d.expectedExactRows===coverage.rows.exact&&d.expectedWithheldRows===coverage.localGraph.withheldRows&&
  d.expectedUniqueQuoteCalls===coverage.localGraph.uniqueQuoteCalls&&d.expectedCacheHits===coverage.localGraph.cacheHits&&
  d.block===direct.head.number&&b.block===d.block&&d.network===false&&b.network===false&&d.executable===false&&b.executable===false&&
  b.currentVerified===false&&b.executionEligible===false&&b.warmupsPerArm===d.warmupsPerArm&&
  b.timedPairs===d.timedPairs&&b.pairs.length===d.timedPairs&&b.equalEntireGraphs===b.pairs.length*2&&
  b.actualHistoricalQuoteParityRows===coverage.rows.exact&&JSON.stringify(b.coverage)===JSON.stringify(coverage.localGraph));
 const v3=[],v4=[];
 for(const [i,row] of b.pairs.entries()){
  requireEvidence(row.index===i&&row.order.join(',')===(i%2?'v4,v3':'v3,v4')&&nonnegative(row.v3us)&&nonnegative(row.v4us));v3.push(row.v3us);v4.push(row.v4us);
 }
 const timing=x=>({min:Math.min(...x),median:percent(x,.5),p95:percent(x,.95),max:Math.max(...x)});
 const v3s=timing(v3),v4s=timing(v4);
 requireEvidence(JSON.stringify(v3s)===JSON.stringify(b.v3Microseconds)&&JSON.stringify(v4s)===JSON.stringify(b.v4Microseconds));
 requireEvidence(spot.source==='fixed_reviewed_twelve_pool_conditional_marginal_gross_ceiling'&&spot.sourceParityRawSHA256===localSHA&&spot.sourceDirectRawSHA256===directSHA&&
  spot.head.number===direct.head.number&&spot.head.hash===direct.head.hash&&spot.head.parentHash===direct.head.parentHash&&
  spot.sourceBytecodeEquivalence===false&&spot.providerCompletenessProven===false&&spot.currentVerified===false&&spot.candidateEligible===false&&spot.executable===false&&
  spot.rows.length===direct.rows.length&&spot.rows.length===local.parity.rows.length);
 const routeKey=r=>JSON.stringify([r.principalUnits,r.poolIds]),legKey=l=>JSON.stringify([l.poolId,l.tokenIn,l.tokenOut,l.amountInUnits]);
 const routes=new Map(local.parity.rows.map(r=>[routeKey(r),r])),legs=new Map(local.parity.independentLegs.map(l=>[legKey(l.direct),l])),
  unavailable=new Map(local.parity.unavailableLegs.map(l=>[legKey(l.direct),l]));
 let boundNonpositiveRows=0,boundInconclusiveRows=0,spotWithheldRows=0,directQuotedRows=0,directBoundViolations=0,legBoundViolations=0;
 const seen=new Set(),seenLegs=new Set(),seenUnavailable=new Set();
 const validBound=l=>l.currentVerified===false&&l.candidateEligible===false&&l.executable===false;
 for(const row of spot.rows){
  const key=routeKey(row),r=routes.get(key),bound=row.bound;
  requireEvidence(r&&!seen.has(key)&&validBound(row)&&validBound(bound)&&r.status===row.directRouteStatus&&r.directReturnedUnits===row.directReturnedUnits&&
   r.directGrossUsdcUnits===row.directGrossUsdcUnits&&r.localReturnedUnits===row.localReturnedUnits&&r.localStatus===row.localStatus&&
   routeKey(bound)===key&&JSON.stringify(bound.tokenOrder)===JSON.stringify(r.tokenOrder));
  seen.add(key);
  if(bound.status==='historical_nonpositive_gross_ceiling'||bound.status==='inconclusive_positive_ceiling'){
   requireEvidence(uint(bound.returnedUpperUnits)&&bound.grossUpperUsdcUnits===String(BigInt(bound.returnedUpperUnits)-BigInt(row.principalUnits))&&
    bound.legs.length===row.poolIds.length&&bound.legs.every(l=>validBound(l)&&l.status==='conditional_upper_bound'));
   if(BigInt(bound.grossUpperUsdcUnits)<=0n){requireEvidence(bound.status==='historical_nonpositive_gross_ceiling');boundNonpositiveRows++;}
   else{requireEvidence(bound.status==='inconclusive_positive_ceiling');boundInconclusiveRows++;}
  }else{spotWithheldRows++;requireEvidence(bound.returnedUpperUnits===null);}
  if(row.directReturnedUnits!==null){
   directQuotedRows++;requireEvidence(uint(row.directReturnedUnits)&&uint(bound.returnedUpperUnits));
   const violates=BigInt(row.directReturnedUnits)>BigInt(bound.returnedUpperUnits);
   requireEvidence(row.directComparison===(violates?'bound_violation':'within_conditional_bound'));if(violates)directBoundViolations++;
  }else requireEvidence(row.directComparison==='direct_unavailable');
 }
 requireEvidence(spot.independentQuotedLegs.length===legs.size&&spot.directUnavailableLegs.length===unavailable.size);
 for(const row of spot.independentQuotedLegs){
  const key=legKey(row.direct),l=legs.get(key),bound=row.bound;
  requireEvidence(l&&!seenLegs.has(key)&&JSON.stringify(row.direct)===JSON.stringify(l.direct)&&row.localStatus===l.status&&validBound(row)&&validBound(bound)&&
   bound.status==='conditional_upper_bound'&&legKey(bound)===key&&uint(bound.amountOutUpperUnits));
  seenLegs.add(key);const violates=BigInt(row.direct.amountOutUnits)>BigInt(bound.amountOutUpperUnits);
  requireEvidence(row.directComparison===(violates?'bound_violation':'within_conditional_bound'));if(violates)legBoundViolations++;
 }
 for(const row of spot.directUnavailableLegs){
  const key=legKey(row.direct),l=unavailable.get(key);
  requireEvidence(l&&!seenUnavailable.has(key)&&JSON.stringify(row.direct)===JSON.stringify(l.direct)&&row.localStatus===l.status&&row.executable===false&&validBound(row.bound));
  seenUnavailable.add(key);
 }
 const s=spot.summary;
 requireEvidence(s.plannedRows===routes.size&&s.retainedRows===seen.size&&s.nonpositiveCeilings===boundNonpositiveRows&&s.positiveInconclusiveCeilings===boundInconclusiveRows&&
  s.withheld===spotWithheldRows&&s.directQuotedRows===directQuotedRows&&directQuotedRows===direct.coverage.quotedRows&&
  s.directUnavailableRows===seen.size-directQuotedRows&&s.directRouteBoundViolations===directBoundViolations&&s.directLegBoundViolations===legBoundViolations&&
  s.directUniqueQuotedLegs===seenLegs.size&&s.directUniqueUnavailableLegs===seenUnavailable.size);
 return {asOfUtc:'2026-12-31T03:51:00Z',plannedRows:seen.size,exactRows:coverage.rows.exact,withheldRows:coverage.localGraph.withheldRows,timedPairs:b.pairs.length,
  v3MedianUs:v3s.median,v4MedianUs:v4s.median,v3P95Us:v3s.p95,v4P95Us:v4s.p95,equalEntireGraphs:b.equalEntireGraphs,boundNonpositiveRows,boundInconclusiveRows,
  directQuotedRows,directBoundViolations,distinctQuotedLegs:seenLegs.size,legBoundViolations,spotWithheldRows,networkTimingIncluded:false,currentVerified:false,executable:false};
}
// Different-asset stable pair, partial coverage. Reverted observations remain
// unavailable and cannot become zero-value or favorable quotes.
function projectEurc(d,a){
 const pin=RESEARCH_ARCHIVES.find(s=>s.name==='base-2026-12-31-eurc-stable-cross-venue-declaration.json');
 const prior=RESEARCH_ARCHIVES.find(s=>s.name==='base-2026-12-31-cross-family-quote-result.json.gz');
 requireEvidence(a.declarationSHA256===pin.sha&&d.priorSharedRuntimeSHA256===prior.sha&&a.sourceType==='historical_direct_view_observation'&&
  a.status==='observed_partial_coverage'&&a.failure===null&&a.canonicalRecheckMatched===true&&a.currentVerified===false&&a.executable===false&&d.executable===false&&
  d.head.number===a.head.number&&d.head.hash===a.head.hash&&a.sourceBytecodeEquivalence===false&&a.combinedArithmeticVerified===false&&
  a.loanAvailability==='unknown'&&a.actualExecutionGasUsdcUnits===null&&uint(a.premiumReferenceBps)&&a.gasReserveUsdcUnits===d.gasReserveUsdcUnits&&
  a.journal.length===a.requests&&a.requests<=d.maxReads&&a.quoteCalls<=d.maxQuotes&&d.paths.length===30&&d.principalUsdcUnits.join(',')==='10000000,1000000000'&&
  a.rows.length===d.paths.length*d.principalUsdcUnits.length&&d.pools.length===6&&Object.keys(a.poolMeta).length===d.pools.length&&
  iso(a.finishedAt)&&Date.parse(a.finishedAt)<=Date.parse('2026-12-31T03:51:00Z'));
 const gaps=a.journal.slice(1).map((r,i)=>Date.parse(r.startedAt)-Date.parse(a.journal[i].finishedAt));
 requireEvidence(gaps.every(g=>g>=d.minimumObservedPaceMs));
 const paths=new Map(d.paths.map(p=>[JSON.stringify(p.poolIds),p])),pools=new Map(d.pools.map(p=>[p.address,p])),seen=new Set(),views=new Map();
 requireEvidence(Object.entries(a.poolMeta).every(([k,p])=>pools.get(k)?.venue===p.venue&&p.status==='identity_observed'&&p.sourceBytecodeEquivalence===false));
 let quotedRows=0,unavailableRows=0,grossPositive=0,feePositive=0,assumedReservePositive=0,tenBest=null,thousandBest=null;
 for(const row of a.rows){
  const pathKey=JSON.stringify(row.poolIds),p=paths.get(pathKey),key=JSON.stringify([row.principalUnits,row.poolIds]);
  requireEvidence(p&&!seen.has(key)&&d.principalUsdcUnits.includes(row.principalUnits)&&
   ['poolIds','models','tokenOrder'].every(k=>JSON.stringify(p[k])===JSON.stringify(row[k]))&&row.currentVerified===false&&row.executable===false&&
   row.poolIds.length===2&&row.poolIds[0]!==row.poolIds[1]&&row.legs.length>0&&row.legs.length<=2);
  seen.add(key);let blocked=false,input=row.principalUnits;
  for(const [i,l] of row.legs.entries()){
   requireEvidence(!blocked&&l.poolId===row.poolIds[i]);
   if(l.status==='observed_direct_view'){
    requireEvidence(l.executionEligible===false&&pools.get(l.poolId)?.venue===l.venue&&l.tokenIn===row.tokenOrder[i]&&l.tokenOut===row.tokenOrder[i+1]&&
     l.amountInUnits===input&&uint(l.amountOutUnits)&&a.journal.some(r=>r.id===l.receiptJournalId&&r.method==='eth_call'&&Object.hasOwn(r,'result')));
    if(views.has(l.receiptJournalId))requireEvidence(JSON.stringify(views.get(l.receiptJournalId))===JSON.stringify(l));else views.set(l.receiptJournalId,l);
    input=l.amountOutUnits;
   }else{requireEvidence(l.status==='unavailable'&&l.reason==='contract_revert'&&i===row.legs.length-1);blocked=true;}
  }
  if(blocked){
   requireEvidence(row.status===(row.legs.length===1?'first_leg_unavailable':'second_leg_unavailable')&&row.returnedUnits===null&&row.grossUsdcUnits===null&&
    row.estimatedFeeOnlyUsdcUnits===null&&row.estimatedAfterAssumedGasReserveUsdcUnits===null);unavailableRows++;continue;
  }
  requireEvidence(row.status==='quoted_historical_only'&&row.legs.length===2&&row.returnedUnits===input&&uint(row.returnedUnits));
  const principal=BigInt(row.principalUnits),gross=BigInt(row.returnedUnits)-principal,fee=(principal*BigInt(a.premiumReferenceBps)+9999n)/10000n;
  const afterFee=gross-fee,afterReserve=afterFee-BigInt(a.gasReserveUsdcUnits);
  requireEvidence(row.grossUsdcUnits===String(gross)&&row.estimatedFeeOnlyUsdcUnits===String(afterFee)&&row.estimatedAfterAssumedGasReserveUsdcUnits===String(afterReserve));
  quotedRows++;if(gross>0n)grossPositive++;if(afterFee>0n)feePositive++;if(afterReserve>0n)assumedReservePositive++;
  if(row.principalUnits===d.principalUsdcUnits[0]){if(tenBest===null||gross>tenBest)tenBest=gross;}
  else if(thousandBest===null||gross>thousandBest)thousandBest=gross;
 }
 const errorReceipts=a.journal.filter(r=>Object.hasOwn(r,'error'));
 requireEvidence(errorReceipts.every(r=>r.method==='eth_call'&&r.error==='contract_revert')&&
  views.size+errorReceipts.length===a.quoteCalls&&a.coverage.plannedRows===seen.size&&a.coverage.quotedRows===quotedRows&&a.coverage.unavailableRows===unavailableRows&&
  quotedRows+unavailableRows===seen.size&&tenBest!==null&&thousandBest!==null);
 return {asOfUtc:'2026-12-31T03:51:00Z',plannedRows:seen.size,quotedRows,unavailableRows,registeredPools:pools.size,originReads:a.requests,readCap:d.maxReads,
  attemptedViews:a.quoteCalls,viewCap:d.maxQuotes,contractReverts:errorReceipts.length,bestTenGrossUsdcUnits:String(tenBest),bestThousandGrossUsdcUnits:String(thousandBest),
  grossPositive,feePositive,assumedReservePositive,loanFeeBps:Number(a.premiumReferenceBps),assumedGasReserveUsdcUnits:a.gasReserveUsdcUnits,
  requiredPaceMs:d.minimumObservedPaceMs,minObservedPaceMs:Math.min(...gaps),currentVerified:false,executable:false};
}
// The screened arm performs distinct work: conditional gross ceilings
// decline exact amount calculations. Its output is compared only to its own
// expected digest, not to the full arm's numeric output.
function projectScreenedPipeline(d,b,prepared,local,spot){
 const getPin=name=>RESEARCH_ARCHIVES.find(s=>s.name==='base-2026-12-31-v3-'+name);
 const localSHA=getPin('12pool-local-v3-parity.json.gz').rawSha,spotSHA=getPin('12pool-spot-bound.json.gz').rawSha;
 const full=b.coverages.full,screen=b.coverages.screen,prior=local.parity.coverage.localGraph,bounds=spot.summary;
 requireEvidence(d.frozenParityRawSHA256===localSHA&&d.frozenMarginalRawSHA256===spotSHA&&
  b.declarationSHA256===getPin('screened-benchmark-declaration.json').sha&&d.block===local.parity.head.number&&d.block===spot.head.number&&b.block===d.block&&
  d.network===false&&b.network===false&&d.executable===false&&b.executable===false&&b.currentVerified===false&&
  d.exploratoryV1SlowerDisclosed===true&&d.warmupsPerArm===b.warmupsPerArm&&d.timedPairs===b.timedPairs&&b.timedPairs===b.pairs.length&&
  b.timedOutputsIndividuallyMatched===b.pairs.length*2&&b.digests.full===prepared.graphSHA256&&b.digests.full!==b.digests.screen&&
  JSON.stringify(full)===JSON.stringify(prior)&&JSON.stringify(full)===JSON.stringify(prepared.coverage)&&
  full.plannedRows===d.plannedRows&&full.snapshotEntries===d.poolCount&&full.quotedRows===d.fullRows&&full.withheldRows===d.fullWithheldRows&&
  full.uniqueQuoteCalls===d.fullUniqueQuoteCalls);
 requireEvidence(screen.plannedRows===full.plannedRows&&screen.retainedRows===full.retainedRows&&
  screen.conditionallyScreenedRows===d.screenedRows&&screen.conditionallyScreenedRows===bounds.nonpositiveCeilings&&
  screen.boundPositiveInconclusiveRows===d.inconclusiveRows&&screen.boundPositiveInconclusiveRows===bounds.positiveInconclusiveCeilings&&
  screen.boundWithheldRows===bounds.withheld&&screen.boundWithheldRows===0&&
  screen.nonscreenedRows===screen.boundPositiveInconclusiveRows+screen.boundWithheldRows&&
  screen.conditionallyScreenedRows+screen.nonscreenedRows===screen.retainedRows&&screen.localQuotedRows===0&&
  screen.localWithheldRows===d.screenedPipelineWithheldRows&&screen.localQuotedRows+screen.localWithheldRows===screen.nonscreenedRows&&
  screen.withheldBudgetRows===0&&screen.unsearchedBudgetRows===0&&screen.uniqueQuoteCalls===d.screenedPipelineUniqueQuoteCalls&&
  nonnegative(screen.uniqueQuoteCalls)&&screen.uniqueQuoteCalls<=screen.maximumQuoteCalls&&screen.uniqueQuoteCalls+screen.cacheHits===screen.nonscreenedRows);
 const a=[],c=[];
 for(const [i,row] of b.pairs.entries()){
  requireEvidence(row.index===i&&row.order.join(',')===(i%2?'screen,full':'full,screen')&&nonnegative(row.fullUs)&&nonnegative(row.screenUs));a.push(row.fullUs);c.push(row.screenUs);
 }
 const timing=x=>({min:Math.min(...x),median:percent(x,.5),p95:percent(x,.95),max:Math.max(...x)});
 const fullStats=timing(a),screenStats=timing(c);
 requireEvidence(JSON.stringify(fullStats)===JSON.stringify(b.fullMicroseconds)&&JSON.stringify(screenStats)===JSON.stringify(b.screenMicroseconds));
 return {asOfUtc:'2026-12-31T03:54:00Z',plannedRows:screen.plannedRows,screenedRows:screen.conditionallyScreenedRows,inconclusiveRows:screen.boundPositiveInconclusiveRows,
  localQuotedRows:screen.localQuotedRows,localWithheldRows:screen.localWithheldRows,fullUniqueQuoteCalls:full.uniqueQuoteCalls,screenUniqueQuoteCalls:screen.uniqueQuoteCalls,
  fullMedianUs:fullStats.median,screenMedianUs:screenStats.median,fullP95Us:fullStats.p95,screenP95Us:screenStats.p95,timedPairs:b.pairs.length,matchedOutputs:b.timedOutputsIndividuallyMatched,
  networkTimingIncluded:false,currentVerified:false,executable:false};
}
// Three separately anchored exact-hash spot observations. Only the
// middle aggregate getters have independent historical raw comparison.
function projectTemporalSpot(d,a,b,direct,dualState,fee500State,multipoolState){
 const getPin=name=>RESEARCH_ARCHIVES.find(s=>s.name==='base-2026-12-31-v3-'+name);
 const headMatches=(x,y)=>x?.number===y?.number&&x?.hash===y?.hash&&x?.parentHash===y?.parentHash&&x?.timestampSeconds===y?.timestampSeconds;
 const safe=x=>x.currentVerified===false&&x.candidateEligible===false&&x.executable===false;
 requireEvidence(a.sourceType==='historical_exact_hash_aggregate_spot'&&a.status==='observed'&&a.failure===null&&
  a.declarationSHA256===getPin('temporal-spot-aggregate-declaration.json').sha&&b.declarationSHA256===a.declarationSHA256&&
  b.archiveSHA256===getPin('temporal-spot-aggregate-result.json.gz').sha&&d.heads.length===3&&a.blocks.length===d.heads.length&&b.blocks.length===d.heads.length&&
  b.source==='verified_historical_aggregate_spot_bounds'&&[a,b].every(x=>safe(x)&&x.sourceBytecodeEquivalence===false&&x.providerCompletenessProven===false)&&
  a.journal.length===a.requests&&a.requests===d.bounds.maxReads&&d.pools.length===12&&iso(a.startedAt)&&iso(a.finishedAt)&&d.bounds.minimumObservedPaceMs===520);
 const gaps=a.journal.slice(1).map((r,i)=>Date.parse(r.startedAt)-Date.parse(a.journal[i].finishedAt));
 requireEvidence(gaps.every(g=>g>=d.bounds.minimumObservedPaceMs)&&a.journal.every(r=>Object.hasOwn(r,'result')&&!Object.hasOwn(r,'error')&&
  ['chain','pre_header','runtime','aggregate','post_header'].includes(r.role)));
 const middleSources=new Map([
  ['v3-12pool-direct',[getPin('12pool-direct-result.json.gz').rawSha,direct]],
  ['v3-dual-state',[getPin('dual-state-state-result.json.gz').rawSha,dualState]],
  ['v3-fee500-state',[getPin('fee500-state-state-result.json.gz').rawSha,fee500State]],
  ['v3-multipool-state',[getPin('multipool-state-state-result.json.gz').rawSha,multipoolState]]
 ]);
 requireEvidence(d.middleRawGetterSources.every(s=>middleSources.get(s.name)?.[0]===s.rawSHA256)&&headMatches(a.blocks[1].head,direct.head));
 const expectedRoutes=new Map(direct.rows.map(r=>[JSON.stringify([r.principalUnits,r.poolIds]),r]));
 let validatedGetters=0,poolHeadObservations=0,middleIndependentMatches=0,aggregateOnlyHeads=0,conditionalRows=0,nonpositiveCeilings=0,inconclusiveCeilings=0,withheldCeilings=0;
 const heads=[];
 for(const [i,block] of a.blocks.entries()){
  const bound=b.blocks[i],head=block.head,isMiddle=i===1;
  requireEvidence(headMatches(head,d.heads[i])&&headMatches(head,bound.head)&&block.status==='observed_spot_only'&&block.canonicalRecheckMatched===true&&
   block.loanAvailability==='unknown'&&block.actualExecutionGasUsdcUnits===null&&block.lenderRuntimeVerified===false&&block.loanReserveVerified===false&&
   block.subcalls.length===d.aggregate.subcalls.flat().length&&block.entries.length===d.pools.length&&bound.slot0Evidence.length===d.pools.length&&
   bound.rows.length===direct.rows.length&&safe(bound)&&
   bound.sourceType===(isMiddle?'aggregate_raw_getters_independently_matched':'exact_hash_aggregate_only_not_independently_direct_matched'));
  const journal=a.journal.filter(r=>r.headNumber===head.number),byId=new Map(journal.map(r=>[r.id,r]));
  requireEvidence(journal.length===d.bounds.readsPerHead&&journal.filter(r=>r.role==='aggregate').length===d.aggregate.chunkSizes.length&&
   block.headerReceiptIds.every(id=>byId.get(id)?.result?.hash===head.hash));
  const keyOf=(c)=>JSON.stringify([c.target.toLowerCase(),c.callData]),seenGetters=new Set();
  let independentMatches=0;
  const declared=d.aggregate.subcalls.flat();
  for(const [j,c] of block.subcalls.entries()){
   const expected=declared[j],k=JSON.stringify([c.chunk,c.subcallIndex]);
   requireEvidence(!seenGetters.has(k)&&keyOf(c)===keyOf(expected)&&c.fn===expected.fn&&c.poolId===expected.poolId&&
    byId.get(c.originJournalId)?.role==='aggregate'&&typeof c.result==='string'&&c.result.startsWith('0x'));
   seenGetters.add(k);validatedGetters++;
   if(isMiddle){
    const m=c.independentDirectComparison,src=middleSources.get(m?.archive);
    const ref=src?.[1].journal.find(r=>r.id===m.receiptJournalId);
    requireEvidence(m?.matched===true&&src&&m.archiveSHA256===src[0]&&ref?.method==='eth_call'&&
     ref.result.toLowerCase()===c.result.toLowerCase()&&ref.params[0].to.toLowerCase()===c.target&&ref.params[0].data===c.callData);independentMatches++;
   }else requireEvidence(c.independentDirectComparison===null);
  }
  requireEvidence(independentMatches===block.middleDirectComparisonCount&&independentMatches===(isMiddle?d.middleExpectedDirectComparisons:0));
  if(isMiddle)middleIndependentMatches+=independentMatches;else aggregateOnlyHeads++;
  const entries=new Map(),slotMap=new Map();
  for(const e of block.entries){
   const s=e.snapshot,o=e.observation,id=s.poolAddress.toLowerCase(),p=d.pools.find(p=>p.poolId===id);
   const slot=block.subcalls.find(c=>c.poolId===id&&c.fn==='slot0');
   requireEvidence(p&&slot&&!entries.has(id)&&headMatches(s.block,head)&&headMatches(o.block,head)&&o.poolId===id&&o.registeredPool===id&&
    s.sqrtPriceX96===slot.decoded[0]&&String(s.tick)===slot.decoded[1]&&o.independentRawGetterComparison===isMiddle&&safe(o)&&
    o.sourceBytecodeEquivalence===false&&s.token0.toLowerCase()===p.token0&&s.token1.toLowerCase()===p.token1&&Number(s.feePips)===p.feePips);
   entries.set(id,s);slotMap.set(id,slot);poolHeadObservations++;
  }
  const seenEvidence=new Set();
  for(const slot of bound.slot0Evidence){
   const s=entries.get(slot.poolId),ref=slotMap.get(slot.poolId);
   requireEvidence(s&&ref&&!seenEvidence.has(slot.poolId)&&slot.sqrtPriceX96===s.sqrtPriceX96&&slot.tick===s.tick&&
    slot.originJournalId===ref.originJournalId&&slot.originReceiptSHA256===ref.originReceiptSHA256&&
    slot.directGetterCompared===isMiddle&&slot.currentVerified===false&&slot.executable===false);seenEvidence.add(slot.poolId);
  }
  const seenRows=new Set();let nonpositive=0,inconclusive=0,withheld=0;
  for(const row of bound.rows){
   const key=JSON.stringify([row.principalUnits,row.poolIds]),ref=expectedRoutes.get(key);
   requireEvidence(ref&&!seenRows.has(key)&&safe(row)&&JSON.stringify(row.tokenOrder)===JSON.stringify(ref.tokens)&&row.legs.length===row.poolIds.length);
   seenRows.add(key);
   let input=BigInt(row.principalUnits),failed=false;
   for(const [j,l] of row.legs.entries()){
    const s=entries.get(l.poolId),p=d.pools.find(p=>p.poolId===l.poolId);
    requireEvidence(!failed&&s&&p&&safe(l)&&l.poolId===row.poolIds[j]&&l.tokenIn===row.tokenOrder[j]&&l.tokenOut===row.tokenOrder[j+1]&&
     l.amountInUnits===String(input)&&l.initialSqrtPriceX96===s.sqrtPriceX96&&l.feePips===p.feePips);
    if(l.status==='conditional_upper_bound'){
     const price=BigInt(s.sqrtPriceX96),ratio=price*price,q192=1n<<192n,net=input*(1000000n-BigInt(p.feePips))/1000000n;
     const out=l.tokenIn===p.token0?net*ratio/q192:net*q192/ratio;
     requireEvidence(l.netInputUpperUnits===String(net)&&l.amountOutUpperUnits===String(out));input=out;
    }else{requireEvidence(l.status==='withheld'&&l.amountOutUpperUnits===null);failed=true;}
   }
   if(failed){requireEvidence(row.status==='withheld'&&row.returnedUpperUnits===null&&row.grossUpperUsdcUnits===null);withheld++;}
   else {
    const gross=input-BigInt(row.principalUnits);
    requireEvidence(row.returnedUpperUnits===String(input)&&row.grossUpperUsdcUnits===String(gross));
    if(gross<=0n){requireEvidence(row.status==='historical_nonpositive_gross_ceiling');nonpositive++;}
    else{requireEvidence(row.status==='inconclusive_positive_ceiling');inconclusive++;}
   }
  }
  const c=bound.coverage;
  requireEvidence(c.plannedRows===expectedRoutes.size&&c.retainedRows===seenRows.size&&c.nonpositiveCeilings===nonpositive&&c.positiveInconclusiveCeilings===inconclusive&&c.withheld===withheld);
  conditionalRows+=seenRows.size;nonpositiveCeilings+=nonpositive;inconclusiveCeilings+=inconclusive;withheldCeilings+=withheld;
  heads.push({blockNumber:head.number,conditionalRows:seenRows.size,nonpositiveCeilings:nonpositive,inconclusiveCeilings:inconclusive,independentMatches});
 }
 const coverage=a.coverage;
 requireEvidence(coverage.plannedHeads===d.heads.length&&coverage.completeHeads===a.blocks.length&&
  coverage.plannedPoolHeadRows===poolHeadObservations&&coverage.observedPoolHeadRows===poolHeadObservations&&
  coverage.plannedSubcalls===validatedGetters&&coverage.validatedSubcalls===validatedGetters&&coverage.middleIndependentRawMatches===middleIndependentMatches&&
  b.coverage.heads===a.blocks.length&&b.coverage.plannedRows===conditionalRows&&b.coverage.retainedRows===conditionalRows);
 return {asOfUtc:a.finishedAt,historicalHeads:a.blocks.length,originReads:a.requests,validatedGetters,poolHeadObservations,middleIndependentMatches,aggregateOnlyHeads,
  elapsedMs:Date.parse(a.finishedAt)-Date.parse(a.startedAt),requiredPaceMs:d.bounds.minimumObservedPaceMs,minObservedPaceMs:Math.min(...gaps),conditionalRows,nonpositiveCeilings,inconclusiveCeilings,withheldCeilings,heads,
  newDirectQuoteCallsInSpotCohort:0,sourceStatus:a.status,currentVerified:false,executable:false};
}
// Retrospective scenario subtraction from the separately verified frozen
// gross bounds. The assumed reserve does not measure actual execution gas.
function projectCostCeiling(d,a,spot,direct){
 const getPin=name=>RESEARCH_ARCHIVES.find(s=>s.name==='base-2026-12-31-v3-'+name);
 const directSHA=getPin('12pool-direct-result.json.gz').rawSha,spotSHA=getPin('12pool-spot-bound.json.gz').rawSha;
 const safe=x=>x.currentVerified===false&&x.candidateEligible===false&&x.executable===false;
 requireEvidence(a.planSHA256===getPin('cost-ceiling-plan.json').sha&&d.sourceSpotBoundRawSHA256===spotSHA&&a.sourceSpotBoundRawSHA256===spotSHA&&
  d.sourceDirectRawSHA256===directSHA&&a.sourceDirectRawSHA256===directSHA&&safe(a)&&
  a.head.number===spot.head.number&&a.head.hash===spot.head.hash&&a.head.hash===direct.head.hash&&
  JSON.stringify(a.loanReference)===JSON.stringify(direct.loanReference)&&a.gasBasis===direct.gasBasis&&
  a.rows.length===spot.rows.length&&a.rows.length===direct.rows.length&&a.rows.length===d.expectedRows);
 const key=r=>JSON.stringify([r.principalUnits,r.poolIds]),rows=new Map(spot.rows.map(r=>[key(r),r])),seen=new Set(),counts={};
 requireEvidence(d.scenarios.length===4);
 for(const s of d.scenarios){
  requireEvidence(!Object.hasOwn(counts,s.id)&&uint(s.loanFeeBasisPoints)&&uint(s.assumedGasReserveUsdcUnits));counts[s.id]={rows:0,nonpositive:0,inconclusive:0,withheld:0,directUnavailable:0,violations:0};
 }
 const fee=d.scenarios.find(s=>s.id==='aave_reference_fee_only'),budget=d.scenarios.find(s=>s.id==='aave_reference_fee_and_assumed_budget');
 requireEvidence(fee&&budget&&fee.loanFeeBasisPoints===direct.loanReference.reference.feeBasisPoints&&fee.assumedGasReserveUsdcUnits==='0'&&
  budget.loanFeeBasisPoints===fee.loanFeeBasisPoints&&budget.assumedGasReserveUsdcUnits===direct.gasReserveUsdcUnits);
 for(const r of a.rows){
  const k=key(r),ref=rows.get(k);requireEvidence(ref&&!seen.has(k));seen.add(k);
  for(const s of d.scenarios){
   const v=r.scenarios[s.id],c=counts[s.id],hurdle=(BigInt(r.principalUnits)*BigInt(s.loanFeeBasisPoints)+9999n)/10000n+BigInt(s.assumedGasReserveUsdcUnits);
   requireEvidence(safe(v)&&v.scenarioHurdleUnits===String(hurdle));c.rows++;
   if(ref.bound.grossUpperUsdcUnits===null){requireEvidence(v.conditionalUpperNetUnits===null);c.withheld++;}
   else{
    const upper=BigInt(ref.bound.grossUpperUsdcUnits)-hurdle;
    requireEvidence(v.conditionalUpperNetUnits===String(upper));
    if(upper<=0n){requireEvidence(v.conditionalStatus==='nonpositive_under_scenario');c.nonpositive++;}
    else{requireEvidence(v.conditionalStatus==='inconclusive_positive_ceiling');c.inconclusive++;}
   }
   if(ref.directGrossUsdcUnits===null){requireEvidence(v.directScenarioNetUnits===null&&v.comparison==='direct_unavailable');c.directUnavailable++;}
   else{
    const net=BigInt(ref.directGrossUsdcUnits)-hurdle;requireEvidence(v.directScenarioNetUnits===String(net));
    const violation=v.conditionalUpperNetUnits!==null&&net>BigInt(v.conditionalUpperNetUnits);
    requireEvidence(v.comparison===(violation?'bound_violation':'within_conditional_bound'));if(violation)c.violations++;
   }
  }
 }
 requireEvidence(JSON.stringify(counts)===JSON.stringify(a.summary));
 return {asOfUtc:'2026-12-31T04:24:00Z',historicalBlocks:1,plannedRows:seen.size,feeOnlyNonpositiveRows:counts[fee.id].nonpositive,feeOnlyInconclusiveRows:counts[fee.id].inconclusive,
  feeAndAssumedBudgetNonpositiveRows:counts[budget.id].nonpositive,feeAndAssumedBudgetInconclusiveRows:counts[budget.id].inconclusive,
  directUnavailableRows:counts[budget.id].directUnavailable,loanFeeBps:Number(fee.loanFeeBasisPoints),assumedGasReserveUsdcUnits:budget.assumedGasReserveUsdcUnits,currentVerified:false,executable:false};
}
// Later direct views on only the two aggregate-only heads. The old middle
// direct ledger is retained verbatim and is not part of new quote counts.
function projectTemporalDirect(d,a,journal,spot,bounds,middle){
 const getPin=name=>RESEARCH_ARCHIVES.find(s=>s.name==='base-2026-12-31-v3-'+name);
 const headMatches=(x,y)=>x?.number===y?.number&&x?.hash===y?.hash&&x?.parentHash===y?.parentHash&&x?.timestampSeconds===y?.timestampSeconds;
 const safe=x=>x.currentVerified===false&&x.candidateEligible===false&&x.executable===false;
 const directSHA=getPin('12pool-direct-result.json.gz').rawSha;
 requireEvidence(a.sourceType==='historical_direct_followup_of_aggregate_spot_bounds'&&a.status==='observed'&&a.failure===null&&
  a.manifestSHA256===getPin('temporal-direct-followup-manifest.json').sha&&d.sourceArchiveSHA256.aggregateGzip===getPin('temporal-spot-aggregate-result.json.gz').sha&&
  d.sourceArchiveSHA256.aggregateRaw===getPin('temporal-spot-aggregate-result.json.gz').rawSha&&d.sourceArchiveSHA256.aggregateDeclaration===getPin('temporal-spot-aggregate-declaration.json').sha&&
  d.sourceArchiveSHA256.boundsGzip===getPin('temporal-spot-bound-v1.json.gz').sha&&d.sourceArchiveSHA256.boundsRaw===getPin('temporal-spot-bound-v1.json.gz').rawSha&&
  d.sourceArchiveSHA256.middleDirectRaw===directSHA&&a.blocks.length===3&&a.blocks.length===d.blocks.length&&a.blocks.length===spot.blocks.length&&
  safe(d)&&safe(a)&&a.sourceBytecodeEquivalence===false&&a.providerCompletenessProven===false&&
  JSON.stringify(a.journal)===JSON.stringify(journal)&&a.requests===journal.length&&a.requests<=d.maxOriginReads&&iso(a.startedAt)&&iso(a.finishedAt));
 const gaps=journal.slice(1).map((r,i)=>Date.parse(r.startedAt)-Date.parse(journal[i].finishedAt));
 requireEvidence(gaps.every(g=>g>=d.minimumObservedPaceMs)&&journal.every(r=>['chain','pre_header','post_header','quoter_runtime','quote'].includes(r.role)));
 const finalHeader=journal.at(-1);
 requireEvidence(finalHeader.role==='post_header'&&finalHeader.result.hash===a.blocks.at(-1).head.hash);
 const poolMeta=new Map(d.pools.map(p=>[p.poolId,p]));
 const quoteRefs=new Map(),quoteKeys=new Map(),unavailableKeys=new Set(),heads=[];
 const quoteJournal=journal.filter(r=>r.role==='quote'),journalMap=new Map(journal.map(r=>[r.id,r]));
 let plannedFollowupRows=0,quotedRows=0,unavailableRows=0,conditionalExcludedRows=0,existingMiddleRows=0,grossPositive=0,feePositive=0,assumedReservePositive=0,boundViolations=0,totalLegRefs=0;
 const feeRef=middle.loanReference.reference.feeBasisPoints;
 const bestFields=(prefix,r)=>({
  [`best${prefix}GrossUsdcUnits`]:r.grossUsdcUnits,
  [`best${prefix}AfterFeeUsdcUnits`]:r.estimatedAfterReferenceFeeUsdcUnits,
  [`best${prefix}AfterReserveUsdcUnits`]:r.estimatedAfterReferenceFeeAndAssumedReserveUsdcUnits
 });
 for(const [i,b] of a.blocks.entries()){
  const m=d.blocks[i],s=spot.blocks[i],bound=bounds.blocks[i],isMiddle=i===1;
  requireEvidence(headMatches(b.head,m.head)&&headMatches(b.head,s.head)&&headMatches(b.head,bound.head)&&
   b.spotSourceType===m.sourceType&&b.spotSourceType===bound.sourceType&&b.independentDirectGetterCompared===isMiddle&&
   b.canonicalRecheckMatched===true&&b.premiumReferenceBps===m.premiumReferenceBps&&b.premiumReferenceBps===s.premiumReferenceBps&&
   b.premiumReferenceBps===feeRef&&b.rows.length===m.rows.length&&b.rows.length===bound.rows.length&&b.rows.length===middle.rows.length);
  const receipts=journal.filter(r=>r.headNumber===b.head.number);
  if(isMiddle)requireEvidence(receipts.length===0&&b.status==='existing_direct_archive_no_requote'&&Object.keys(b.quoterRuntimeHashes).length===0);
  else requireEvidence(b.status==='observed_followup'&&receipts.filter(r=>r.role==='pre_header'||r.role==='post_header').length===2&&
   receipts.filter(r=>r.role==='pre_header'||r.role==='post_header').every(r=>r.result.hash===b.head.hash&&r.result.parentHash===b.head.parentHash)&&
   receipts.filter(r=>r.role==='quoter_runtime').length===2&&Object.keys(b.quoterRuntimeHashes).length===2&&
   Object.entries(b.quoterRuntimeHashes).every(([venue,runtime])=>runtime===d.quoterExpected[venue]?.runtimeKeccak256));
  let planned=0,quoted=0,unavailable=0,excluded=0,tenBest=null,thousandBest=null;
  for(const [j,row] of b.rows.entries()){
   const mr=m.rows[j],br=bound.rows[j];
   requireEvidence(safe(row)&&['principalUnits','poolIds','tokenOrder','boundStatus','returnedUpperUnits','grossUpperUsdcUnits','followupStatus'].every(k=>JSON.stringify(row[k])===JSON.stringify(mr[k]))&&
    row.boundStatus===br.status&&row.returnedUpperUnits===br.returnedUpperUnits&&row.grossUpperUsdcUnits===br.grossUpperUsdcUnits&&
    row.principalUnits===br.principalUnits&&JSON.stringify(row.poolIds)===JSON.stringify(br.poolIds)&&JSON.stringify(row.tokenOrder)===JSON.stringify(br.tokenOrder));
   const principal=BigInt(row.principalUnits),fee=(principal*BigInt(feeRef)+9999n)/10000n;
   if(isMiddle){
    const old=middle.rows[j];
    requireEvidence(row.followupStatus==='existing_direct_archive_no_requote'&&row.directSource==='existing_verified_middle_archive'&&row.directArchiveSHA256===directSHA&&
     row.directStatus===old.status&&row.returnedUnits===old.returnedUnits&&row.grossUsdcUnits===old.grossUsdcUnits&&
     row.estimatedReferenceFeeUsdcUnits===old.estimatedLoanFeeUsdcUnits&&row.estimatedAfterReferenceFeeUsdcUnits===old.estimatedFeeOnlyUsdcUnits&&
     row.estimatedAfterReferenceFeeAndAssumedReserveUsdcUnits===old.estimatedAfterAssumedGasReserveUsdcUnits&&JSON.stringify(row.legs)===JSON.stringify(old.legs));
    existingMiddleRows++;continue;
   }
   requireEvidence(row.loanAvailability==='unknown');
   if(row.boundStatus==='historical_nonpositive_gross_ceiling'){
    requireEvidence(row.followupStatus==='conditional_exclusion_no_actual_quote'&&row.directStatus==='conditional_exclusion_no_actual_quote'&&
     row.reason===null&&row.legs.length===0&&['returnedUnits','grossUsdcUnits','estimatedReferenceFeeUsdcUnits','estimatedAfterReferenceFeeUsdcUnits','estimatedAfterReferenceFeeAndAssumedReserveUsdcUnits'].every(k=>row[k]===null));
    conditionalExcludedRows++;excluded++;continue;
   }
   requireEvidence(row.boundStatus==='inconclusive_positive_ceiling'&&row.followupStatus==='planned_positive_ceiling_followup'&&BigInt(row.grossUpperUsdcUnits)>0n&&
    row.legs.length>0&&row.legs.length<=row.poolIds.length);
   plannedFollowupRows++;planned++;
   let input=row.principalUnits,blocked=false;
   for(const [k,leg] of row.legs.entries()){
    const p=poolMeta.get(leg.poolId),receipt=journalMap.get(leg.receiptJournalId);
    requireEvidence(!blocked&&p&&leg.poolId===row.poolIds[k]&&leg.tokenIn===row.tokenOrder[k]&&leg.tokenOut===row.tokenOrder[k+1]&&
     leg.venue===p.venue&&leg.feePips===p.feePips&&leg.amountInUnits===input&&receipt?.role==='quote'&&receipt.method==='eth_call'&&receipt.headNumber===b.head.number&&
     receipt.params[1]===b.head.hash&&receipt.params[0].to.toLowerCase()===p.quoter.toLowerCase());
    const word=x=>BigInt(x).toString(16).padStart(64,'0');
    requireEvidence(receipt.params[0].data.toLowerCase()==='0xc6a5026a'+word(leg.tokenIn)+word(leg.tokenOut)+word(leg.amountInUnits)+word(leg.feePips)+word(0));
    const qkey=JSON.stringify([b.head.hash,leg.poolId,leg.tokenIn,leg.tokenOut,leg.amountInUnits]);
    if(quoteKeys.has(qkey))requireEvidence(quoteKeys.get(qkey)===leg.receiptJournalId);else quoteKeys.set(qkey,leg.receiptJournalId);
    if(quoteRefs.has(leg.receiptJournalId))requireEvidence(quoteRefs.get(leg.receiptJournalId)===qkey);else quoteRefs.set(leg.receiptJournalId,qkey);
    totalLegRefs++;
    if(leg.status==='quoted'){
     requireEvidence(/^0x[0-9a-f]{256}$/i.test(receipt.result));
     const fields=receipt.result.slice(2).match(/.{64}/g).map(x=>BigInt('0x'+x));
     requireEvidence(String(fields[0])===leg.amountOutUnits&&String(fields[1])===leg.sqrtPriceX96After&&Number(fields[2])===leg.initializedTicksCrossed&&
      String(fields[3])===leg.quoterGasEstimateUnits&&fields[0]>0n&&fields[1]>4295128740n&&fields[1]<1461446703485210103287273052203988822378723970341n&&fields[3]>0n);
     input=leg.amountOutUnits;
    }else{
     requireEvidence(leg.status==='unavailable'&&leg.reason==='clipped_price_limit_quote'&&k===row.legs.length-1&&/^0x[0-9a-f]{256}$/i.test(receipt.result));
     const price=BigInt('0x'+receipt.result.slice(66,130));
     requireEvidence(price<=4295128740n||price>=1461446703485210103287273052203988822378723970341n);
     unavailableKeys.add(qkey);blocked=true;
    }
   }
   if(blocked){
    requireEvidence(row.directStatus==='quote_unavailable'&&row.reason==='clipped_price_limit_quote'&&
     ['returnedUnits','grossUsdcUnits','estimatedReferenceFeeUsdcUnits','estimatedAfterReferenceFeeUsdcUnits','estimatedAfterReferenceFeeAndAssumedReserveUsdcUnits'].every(k=>row[k]===null));
    unavailableRows++;unavailable++;continue;
   }
   requireEvidence(row.directStatus==='quoted_historical_only'&&row.reason===null&&row.legs.length===row.poolIds.length&&row.returnedUnits===input);
   const gross=BigInt(input)-principal,afterFee=gross-fee,afterReserve=afterFee-BigInt(d.gasReserveUsdcUnits);
   requireEvidence(row.grossUsdcUnits===String(gross)&&row.estimatedReferenceFeeUsdcUnits===String(fee)&&row.estimatedAfterReferenceFeeUsdcUnits===String(afterFee)&&
    row.estimatedAfterReferenceFeeAndAssumedReserveUsdcUnits===String(afterReserve));
   quotedRows++;quoted++;if(gross>0n)grossPositive++;if(afterFee>0n)feePositive++;if(afterReserve>0n)assumedReservePositive++;
   const violates=BigInt(row.returnedUnits)>BigInt(row.returnedUpperUnits);
   requireEvidence(row.boundComparison===(violates?'bound_violation':'within_conditional_bound'));if(violates)boundViolations++;
   if(row.principalUnits==='10000000'){if(tenBest===null||gross>BigInt(tenBest.grossUsdcUnits))tenBest=row;}
   else {requireEvidence(row.principalUnits==='1000000000');if(thousandBest===null||gross>BigInt(thousandBest.grossUsdcUnits))thousandBest=row;}
  }
  if(!isMiddle){requireEvidence(planned===quoted+unavailable&&tenBest&&thousandBest);heads.push({blockNumber:b.head.number,plannedRows:planned,quotedRows:quoted,unavailableRows:unavailable,conditionalExcludedRows:excluded,...bestFields('Ten',tenBest),...bestFields('Thousand',thousandBest)});}
 }
 const c=a.coverage,v=d.coverage,cacheHits=totalLegRefs-quoteRefs.size;
 requireEvidence(quoteRefs.size===quoteJournal.length&&quoteKeys.size===quoteRefs.size&&quoteJournal.every(r=>quoteRefs.has(r.id))&&
  c.plannedRows===v.allRows&&c.middleExistingRows===existingMiddleRows&&c.newHeadRows===conditionalExcludedRows+plannedFollowupRows&&
  c.plannedFollowupRows===plannedFollowupRows&&v.plannedFollowupRows===plannedFollowupRows&&c.conditionalExcludedRows===conditionalExcludedRows&&
  v.newHeadConditionalExclusions===conditionalExcludedRows&&c.boundWithheldRows===0&&c.newQuotedRows===quotedRows&&c.quoteUnavailableRows===unavailableRows&&
  c.incompleteRows===0&&c.canonicalWithheldRows===0&&c.unattemptedRows===0&&c.newQuoteReads===quoteRefs.size&&c.cacheHits===cacheHits&&
  c.uniqueUnavailable===unavailableKeys.size&&c.grossPositiveRows===grossPositive&&c.feeOnlyPositiveRows===feePositive&&
  c.assumedReservePositiveRows===assumedReservePositive&&c.boundViolations===boundViolations);
 return {asOfUtc:a.finishedAt,historicalHeads:heads.length,plannedFollowupRows,quotedRows,unavailableRows,conditionalExcludedRows,existingMiddleRows,originReads:a.requests,
  quoteViews:quoteRefs.size,cacheHits,elapsedMs:Date.parse(a.finishedAt)-Date.parse(a.startedAt),requiredPaceMs:d.minimumObservedPaceMs,minObservedPaceMs:Math.min(...gaps),
  grossPositive,feePositive,assumedReservePositive,boundViolations,loanFeeBps:Number(feeRef),assumedGasReserveUsdcUnits:d.gasReserveUsdcUnits,heads,sourceStatus:a.status,currentVerified:false,executable:false};
}
// Registry-only discovery: raw exact-hash lookup receipts identify
// nonzero address observations, not source, runtime, liquidity or quotes.
function projectAeroRegistry(d,a,journal){
 const pin=RESEARCH_ARCHIVES.find(s=>s.name==='base-2026-12-31-aero-new-registry-discovery-declaration.json');
 const safe=x=>x.currentVerified===false&&x.candidateEligible===false&&x.executable===false&&x.sourceBytecodeEquivalence===false;
 const sameHead=(x,y)=>x?.number===y?.number&&x?.hash===y?.hash&&x?.parentHash===y?.parentHash&&x?.timestampSeconds===y?.timestampSeconds;
 requireEvidence(a.declarationSHA256===pin.sha&&a.sourceType==='historical_exact_hash_registry_discovery'&&a.status==='observed_registry_only'&&a.failure===null&&
  a.canonicalRecheckMatched===true&&safe(d)&&safe(a)&&sameHead(d.head,a.head)&&
  a.poolRuntimeVerified===false&&a.registryMembershipVerified===false&&a.feeContextVerified===false&&a.hookSemanticsVerified===false&&a.quoteAttempted===false&&
  JSON.stringify(a.journal)===JSON.stringify(journal)&&a.requests===journal.length&&a.requests===a.declaredExactReads&&a.requests<=d.bounds.maxOriginReads&&
  iso(a.startedAt)&&iso(a.finishedAt)&&d.pairs.length===5&&d.tokens.length===5&&a.precision.length===5&&a.runtimes.length===5);
 const gaps=journal.slice(1).map((r,i)=>Date.parse(r.startedAt)-Date.parse(journal[i].finishedAt));
 requireEvidence(gaps.every(g=>g>=d.bounds.minimumObservedPaceMs)&&journal.every(r=>Object.hasOwn(r,'result')&&!Object.hasOwn(r,'error')&&
  ['chain','pre_header','runtime','precision','enabled_spacings','lookup','post_header'].includes(r.role)));
 const byId=new Map(journal.map(r=>[r.id,r]));
 for(const id of [a.preHeaderReceiptId,a.postHeaderReceiptId]){
  const r=byId.get(id);requireEvidence(r?.method==='eth_getBlockByNumber'&&r.result.hash===a.head.hash&&r.result.parentHash===a.head.parentHash);
 }
 const receipthash=r=>sha(Buffer.from(JSON.stringify({method:r.method,params:r.params,result:r.result})));
 let priorRuntimeMatches=0,unapprovedObservedRuntimes=0;
 for(const r of a.runtimes){
  const j=byId.get(r.receiptJournalId),expected=d.expectedRuntimeHashes[r.role];
  requireEvidence(j?.role==='runtime'&&j.method==='eth_getCode'&&j.params[0].toLowerCase()===r.address&&j.params[1]===a.head.hash&&
   d.contracts[r.role]===r.address&&r.priorExpectedKeccak256===expected&&r.receiptSHA256===receipthash(j)&&
   r.sourceBytecodeEquivalence===false&&r.runtimeApproved===false&&hash(r.observedKeccak256));
  if(expected===null){requireEvidence(r.role==='cl'&&r.priorFingerprintMatched===null);unapprovedObservedRuntimes++;}
  else{requireEvidence(r.priorFingerprintMatched===true&&r.observedKeccak256===expected);priorRuntimeMatches++;}
 }
 for(const [i,p] of a.precision.entries()){
  const r=byId.get(p.receiptJournalId),t=d.tokens[i];
  requireEvidence(p.token===t.symbol&&p.address===t.address&&p.decimals===t.decimals&&r?.role==='precision'&&r.params[0].to.toLowerCase()===p.address&&
   r.params[0].data==='0x313ce567'&&r.params[1]===a.head.hash&&BigInt(r.result)===BigInt(p.decimals));
 }
 const enabledReceipt=byId.get(a.enabled.receiptJournalId);
 requireEvidence(enabledReceipt?.role==='enabled_spacings'&&enabledReceipt.method==='eth_call'&&enabledReceipt.params[0].to.toLowerCase()===d.contracts.cl&&
  enabledReceipt.params[0].data==='0x9cbbbe86'&&enabledReceipt.params[1]===a.head.hash&&a.enabled.receiptSHA256===receipthash(enabledReceipt));
 const words=enabledReceipt.result.slice(2).match(/.{64}/g).map(x=>BigInt('0x'+x));
 const enabledSpacings=words.slice(2).map(Number).sort((x,y)=>x-y);
 requireEvidence(words[0]===32n&&words[1]===BigInt(enabledSpacings.length)&&enabledSpacings.length===a.enabled.count&&enabledSpacings.length<=d.spacingRule.maxEnabledSpacings&&
  new Set(enabledSpacings).size===enabledSpacings.length&&enabledSpacings.every(x=>Number.isSafeInteger(x)&&x>0)&&
  JSON.stringify(enabledSpacings)===JSON.stringify(a.enabled.sorted)&&JSON.stringify(words.slice(2).map(Number))===JSON.stringify(a.enabled.original));
 const expectedSlots=new Set(),pairCounts=new Map();
 for(const p of d.pairs){
  pairCounts.set(p.pair,{pair:p.pair,nonzero:0,basic:0,cl:0});
  for(const role of ['stable','volatile'])expectedSlots.add(JSON.stringify([p.pair,role,null]));
  for(const spacing of enabledSpacings)expectedSlots.add(JSON.stringify([p.pair,'cl',spacing]));
 }
 const byPair=new Map(d.pairs.map(p=>[p.pair,p])),seen=new Set(),addresses=new Set(),word=x=>BigInt(x).toString(16).padStart(64,'0');
 let nonzeroLookups=0,basicNonzero=0,clNonzero=0,zeroLookups=0,unknownLookups=0;
 for(const l of a.lookups){
  const k=JSON.stringify([l.pair,l.factoryRole,l.tickSpacing]),p=byPair.get(l.pair),r=byId.get(l.receiptJournalId),c=pairCounts.get(l.pair);
  requireEvidence(expectedSlots.has(k)&&!seen.has(k)&&p&&c&&safe(l)&&l.poolRuntimeVerified===false&&
   l.factoryAddress===d.contracts[l.factoryRole]&&JSON.stringify(l.tokenAddresses)===JSON.stringify(p.tokens)&&
   r?.role==='lookup'&&r.method==='eth_call'&&r.params[0].to.toLowerCase()===l.factoryAddress&&r.params[1]===a.head.hash&&l.receiptSHA256===receipthash(r));
  seen.add(k);
  requireEvidence(r.params[0].data===(l.factoryRole==='cl'?'0x28af8d0b':'0x531aa03e')+word(p.tokens[0])+word(p.tokens[1])+(l.factoryRole==='cl'?word(l.tickSpacing):''));
  requireEvidence(/^0x0{24}[0-9a-f]{40}$/i.test(r.result));
  const value='0x'+r.result.slice(-40).toLowerCase();
  if(BigInt(value)===0n){requireEvidence(l.status==='zero_address_observed'&&l.poolAddress===null);zeroLookups++;}
  else{requireEvidence(l.status==='nonzero_factory_lookup_observed'&&l.poolAddress===value&&address(value));nonzeroLookups++;addresses.add(value);c.nonzero++;
   if(l.factoryRole==='cl'){clNonzero++;c.cl++;}else{basicNonzero++;c.basic++;}}
 }
 const c=a.coverage;
 requireEvidence(c.enabledSpacingCount===enabledSpacings.length&&c.basicPlannedSlots===d.pairs.length*2&&c.clPlannedSlots===d.pairs.length*enabledSpacings.length&&
  c.plannedSlots===expectedSlots.size&&c.attemptedSlots===seen.size&&seen.size===expectedSlots.size&&c.nonzeroLookupRows===nonzeroLookups&&
  c.zeroAddressRows===zeroLookups&&c.withheldOrUnknownRows===unknownLookups&&c.distinctNonzeroAddressesObserved===addresses.size&&c.allEnabledSlotsObserved===true&&
  a.requests===24+d.pairs.length*enabledSpacings.length);
 return {asOfUtc:a.finishedAt,blockNumber:a.head.number,originReads:a.requests,elapsedMs:Date.parse(a.finishedAt)-Date.parse(a.startedAt),requiredPaceMs:d.bounds.minimumObservedPaceMs,
  minObservedPaceMs:Math.min(...gaps),enabledSpacings,lookupSlots:seen.size,nonzeroLookups,basicNonzero,clNonzero,zeroLookups,unknownLookups,priorRuntimeMatches,unapprovedObservedRuntimes,
  pairs:[...pairCounts.values()],sourceStatus:a.status,quoteAttempted:a.quoteAttempted,poolRuntimeVerified:a.poolRuntimeVerified,sourceBytecodeEquivalence:a.sourceBytecodeEquivalence,currentVerified:false,executable:false};
}
// Retrospective structural reconciliation of heterogeneous historical
// ledgers. Verify every indexed source occurrence, not a market-wide rate.
function projectDirectLedger(d,a,four,twelve,temporal,eurc,cross,crossTemporal){
 const getPin=name=>RESEARCH_ARCHIVES.find(s=>s.name===name);
 const eq=(x,y)=>JSON.stringify(x)===JSON.stringify(y);
 const pin=getPin('base-2026-12-31-direct-evidence-ledger-plan.json');
 requireEvidence(a.planSHA256===pin.sha&&d.chainId===8453&&eq(a.sources,d.sources)&&a.currentVerified===false&&a.actualExecutionVerified===false&&a.executable===false&&d.sources.length===6);
 const sources=new Map([
  ['four_pool',['base-2026-12-31-v3-four-pool-quote-result.json.gz',four,[four]]],
  ['twelve_pool',['base-2026-12-31-v3-12pool-direct-result.json.gz',twelve,[twelve]]],
  ['temporal_direct',['base-2026-12-31-v3-temporal-direct-followup-result.json.gz',temporal,temporal.blocks]],
  ['eurc_cross_venue',['base-2026-12-31-eurc-stable-cross-venue-result.json.gz',eurc,[eurc]]],
  ['five_family',['base-2026-12-31-cross-family-quote-result.json.gz',cross,[cross]]],
  ['five_family_temporal',['base-2026-12-31-cross-family-temporal-quote-result.json.gz',crossTemporal,crossTemporal.cohorts]]
 ]);
 const occurrences=new Map(),sourceSeen=new Set();
 for(const spec of d.sources){
  const source=sources.get(spec.id),[name,archive,blocks]=source??[],pin=getPin(name);
  requireEvidence(source&&pin&&!sourceSeen.has(spec.id)&&spec.sha256===(spec.digestBasis==='raw'?pin.rawSha:pin.sha)&&
   (archive.status==='observed'||(spec.id==='eurc_cross_venue'&&archive.status==='observed_partial_coverage'))&&archive.currentVerified===false&&archive.executable===false);
  sourceSeen.add(spec.id);let i=0;
  for(const [blockIndex,b] of blocks.entries()){
   requireEvidence(b.canonicalRecheckMatched===true&&hash(b.head.hash));
   for(const r of b.rows){
    const status=r.directStatus??r.status,quoted=status==='quoted_historical_only',conditional=status==='conditional_exclusion_no_actual_quote';
    requireEvidence(r.executable===false&&r.currentVerified!==true&&r.candidateEligible!==true&&
     (quoted||conditional||['quote_unavailable','first_leg_unavailable','second_leg_unavailable'].includes(status)));
    const pools=r.poolIds.map(s=>s.toLowerCase()),tokens=(r.tokenOrder??r.tokens??[r.legs[0].tokenIn,...r.legs.map(l=>l.tokenOut)]).map(s=>s.toLowerCase());
    requireEvidence(pools.length>=2&&pools.length<=3&&new Set(pools).size===pools.length&&tokens.length===pools.length+1&&tokens[0]===d.principalToken&&tokens.at(-1)===d.principalToken&&uint(r.principalUnits));
    const amounts=quoted?r.legs.map(l=>l.amountOutUnits):null;
    if(quoted){
     requireEvidence(r.legs.length===pools.length&&uint(r.returnedUnits)&&r.grossUsdcUnits===String(BigInt(r.returnedUnits)-BigInt(r.principalUnits))&&
      r.legs.every((l,j)=>l.poolId.toLowerCase()===pools[j]&&l.tokenIn.toLowerCase()===tokens[j]&&l.tokenOut.toLowerCase()===tokens[j+1]&&
       l.amountInUnits===(j===0?r.principalUnits:amounts[j-1])&&uint(l.amountOutUnits)&&BigInt(l.amountOutUnits)>0n)&&amounts.at(-1)===r.returnedUnits);
    }else requireEvidence(r.returnedUnits===null&&r.grossUsdcUnits===null&&(!conditional||BigInt(r.grossUpperUsdcUnits)<=0n));
    const o={sourceId:spec.id,sourceDigest:spec.sha256,sourceRowIndex:i,sourceStatus:status,evidenceKind:quoted?'direct_numeric':conditional?'conditional_exclusion':'direct_unavailable',
     reusedArchiveRow:spec.id==='temporal_direct'&&blockIndex===1,returnedUnits:quoted?r.returnedUnits:null,grossUsdcUnits:quoted?r.grossUsdcUnits:null,legOutputUnits:amounts,
     conditionalUpperGrossUnits:conditional?r.grossUpperUsdcUnits:null};
    occurrences.set(JSON.stringify([spec.id,i]),{head:b.head,principal:r.principalUnits,pools,tokens,o});i++;
   }
  }
  requireEvidence(i===spec.rows);
 }
 const seen=new Set(),keys=new Set(),blocks=new Set();
 let directNumericKeys=0,directUnavailableOnlyKeys=0,conditionalOnlyKeys=0,conflictingKeys=0,directPlusConditionalKeys=0,carriedMiddleOccurrences=0,grossPositiveKeys=0,
  grossNonpositiveKeys=0,numericAgreementKeys=0,multipleNonCarriedKeys=0;
 for(const g of a.groups){
  const key=JSON.stringify([g.chainId,g.head.hash,g.principalUnits,g.poolIds,g.tokens]);
  requireEvidence(g.chainId===d.chainId&&!keys.has(key)&&g.currentVerified===false&&g.executable===false&&g.sourceContextEquivalenceProven===false&&g.occurrences.length>0);
  keys.add(key);blocks.add(g.head.hash);
  for(const o of g.occurrences){
   const k=JSON.stringify([o.sourceId,o.sourceRowIndex]),r=occurrences.get(k);
   requireEvidence(r&&!seen.has(k)&&eq(o,r.o)&&eq(g.head,r.head)&&g.principalUnits===r.principal&&eq(g.poolIds,r.pools)&&eq(g.tokens,r.tokens));seen.add(k);
   if(o.reusedArchiveRow)carriedMiddleOccurrences++;
  }
  const q=g.occurrences.filter(o=>o.evidenceKind==='direct_numeric'),u=g.occurrences.filter(o=>o.evidenceKind==='direct_unavailable'),c=g.occurrences.filter(o=>o.evidenceKind==='conditional_exclusion');
  const numericConflict=q.length>1&&q.some(o=>!eq(o.legOutputUnits,q[0].legOutputUnits)||o.returnedUnits!==q[0].returnedUnits||o.grossUsdcUnits!==q[0].grossUsdcUnits);
  const availabilityConflict=q.length>0&&u.length>0,conditionalViolation=q.some(o=>c.some(b=>BigInt(o.grossUsdcUnits)>BigInt(b.conditionalUpperGrossUnits)));
  const conflict=numericConflict||availabilityConflict||conditionalViolation,agreement=q.length>1&&!numericConflict;
  const status=conflict?'conflicting_observations':q.length?'direct_numeric_observed':u.length?'direct_unavailable_only':'conditional_exclusion_only';
  requireEvidence(g.status===status&&g.directNumericOccurrences===q.length&&g.directUnavailableOccurrences===u.length&&g.conditionalOccurrences===c.length&&
   g.numericConflict===numericConflict&&g.availabilityConflict===availabilityConflict&&g.conditionalViolation===conditionalViolation&&g.structuralNumericAgreement===agreement&&
   g.returnedUnits===(!conflict&&q.length?q[0].returnedUnits:null)&&g.grossUsdcUnits===(!conflict&&q.length?q[0].grossUsdcUnits:null));
  if(conflict)conflictingKeys++;else if(q.length)directNumericKeys++;else if(u.length)directUnavailableOnlyKeys++;else conditionalOnlyKeys++;
  if(q.length&&c.length)directPlusConditionalKeys++;
  if(agreement){numericAgreementKeys++;if(q.filter(o=>!o.reusedArchiveRow).length>1)multipleNonCarriedKeys++;}
  if(g.grossUsdcUnits!==null){if(BigInt(g.grossUsdcUnits)>0n)grossPositiveKeys++;else grossNonpositiveKeys++;}
 }
 const s=a.summary,sourceOccurrences=seen.size,distinctStructuralKeys=keys.size,repeatedOccurrences=sourceOccurrences-distinctStructuralKeys;
 requireEvidence(sourceOccurrences===occurrences.size&&s.sourceInputOccurrences===sourceOccurrences&&s.uniqueStructuralRouteHeadSizeKeys===distinctStructuralKeys&&
  s.repeatedStructuralOccurrences===repeatedOccurrences&&s.distinctBlockHashes===blocks.size&&s.directNumericObservedKeys===directNumericKeys&&s.directUnavailableOnlyKeys===directUnavailableOnlyKeys&&
  s.conditionalExclusionOnlyKeys===conditionalOnlyKeys&&s.conflictingKeys===conflictingKeys&&s.keysWithDirectPlusConditional===directPlusConditionalKeys&&
  s.numericAgreementKeysIncludingReusedArchiveRows===numericAgreementKeys&&s.numericAgreementKeysWithMultipleNonCarriedOccurrences===multipleNonCarriedKeys&&
  s.explicitReusedArchiveOccurrences===carriedMiddleOccurrences&&s.grossPositiveUnconflictedKeys===grossPositiveKeys&&s.grossNonpositiveUnconflictedKeys===grossNonpositiveKeys);
 return {asOfUtc:'2026-12-31T04:52:00Z',sourceArchives:sources.size,sourceOccurrences,distinctStructuralKeys,repeatedOccurrences,distinctBlockHashes:blocks.size,directNumericKeys,directUnavailableOnlyKeys,
  conditionalOnlyKeys,conflictingKeys,directPlusConditionalKeys,carriedMiddleOccurrences,grossPositiveKeys,sourceContextEquivalence:false,currentVerified:false,executable:false};
}
// Stage B observes Basic identity/reserves only. Exact token amounts
// retain their own decimal precision and raw fee overrides are not fees.
function projectAeroBasicIdentity(d,a,journal,stageA){
 const getPin=name=>RESEARCH_ARCHIVES.find(s=>s.name===name);
 const eq=(x,y)=>JSON.stringify(x)===JSON.stringify(y),safe=x=>x.currentVerified===false&&x.candidateEligible===false&&x.executable===false;
 requireEvidence(a.manifestSHA256===getPin('base-2026-12-31-aero-basic-identity-stage-b-manifest.json').sha&&
  d.source.stageAArchiveSHA256===getPin('base-2026-12-31-aero-new-registry-discovery-result.json.gz').sha&&
  d.source.stageADeclarationSHA256===getPin('base-2026-12-31-aero-new-registry-discovery-declaration.json').sha&&
  eq(a.head,d.head)&&eq(a.head,stageA.head)&&a.status==='observed_identity_only'&&a.sourceType==='historical_basic_identity_only'&&a.failure===null&&
  a.canonicalRecheckMatched===true&&safe(a)&&safe(d)&&a.sourceBytecodeEquivalence===false&&d.sourceBytecodeEquivalence===false&&
  a.quoteAttempted===false&&d.quoteAttempted===false&&a.feeContextVerified===false&&d.feeContextVerified===false&&
  eq(journal,a.journal)&&journal.length===a.requests&&a.requests===d.exactReadCap&&a.requests===d.requests.length&&iso(a.startedAt)&&iso(a.finishedAt));
 const gaps=journal.slice(1).map((r,i)=>Date.parse(r.startedAt)-Date.parse(journal[i].finishedAt));
 requireEvidence(gaps.every(g=>g>=d.minimumObservedPaceMs));
 const receipts=[];
 for(const [i,r] of journal.entries()){
  const spec=d.requests[i];
  requireEvidence(r.id===i+1&&r.method===spec.method&&r.role===spec.role&&eq(r.params,spec.params)&&Object.hasOwn(r,'result')&&!Object.hasOwn(r,'error'));
  receipts.push({spec,result:r.result});
 }
 const wordValues=x=>{requireEvidence(/^0x(?:[0-9a-f]{64})+$/i.test(x));return x.slice(2).match(/.{64}/g).map(s=>BigInt('0x'+s));};
 const byRole=(role,slot,tokenIndex,factoryRole)=>{const r=receipts.filter(r=>r.spec.role===role&&(!slot||r.spec.slotId===slot)&&
  (tokenIndex===undefined||r.spec.tokenIndex===tokenIndex)&&(!factoryRole||r.spec.factoryRole===factoryRole));requireEvidence(r.length===1);return r[0].result;};
 const stableDefaultFeeBps=Number(BigInt(byRole('defaultFee',null,undefined,'stable'))),volatileDefaultFeeBps=Number(BigInt(byRole('defaultFee',null,undefined,'volatile')));
 requireEvidence(String(stableDefaultFeeBps)===a.factoryStates.stable.config.defaultFee&&String(volatileDefaultFeeBps)===a.factoryStates.volatile.config.defaultFee);
 const stageALookups=stageA.lookups.filter(l=>l.factoryRole!=='cl'&&l.poolAddress!==null),tokens=new Map(d.tokens.map(t=>[t.address,t]));
 const pools=[],seen=new Set();let balanceReserveMatches=0,rawZeroOverridesObserved=0;
 requireEvidence(a.pools.length===d.selectedSlots.length&&a.pools.length===stageALookups.length);
 for(const [i,p] of a.pools.entries()){
  const slot=d.selectedSlots[i],prior=stageALookups.find(l=>l.receiptJournalId===p.stageAReceiptId);
  requireEvidence(!seen.has(p.slotId)&&prior&&prior.poolAddress===p.poolAddress&&prior.receiptSHA256===p.stageAReceiptSHA256&&
   Object.keys(slot).every(k=>eq(slot[k],p[k]))&&p.status==='observed_identity_only'&&safe(p)&&
   p.blockers.includes('effective_fee_not_observed')&&p.blockers.includes('no_quote_or_execution_admission'));
  seen.add(p.slotId);
  const [t0,t1]=p.tokenAddresses.map(t=>tokens.get(t)),m=p.data.metadata,r=p.data.reserves,
   md=wordValues(byRole('metadata',p.slotId)),rv=wordValues(byRole('getReserves',p.slotId)),
   bal=[0,1].map(j=>String(BigInt(byRole('token_balance',p.slotId,j))));
  requireEvidence(t0&&t1&&md.length===6&&rv.length===3&&
   md[0]===10n**BigInt(t0.decimals)&&md[1]===10n**BigInt(t1.decimals)&&
   String(md[0])===m.scale0&&String(md[1])===m.scale1&&String(md[2])===m.reserve0&&String(md[3])===m.reserve1&&
   '0x'+md[4].toString(16).padStart(40,'0')===t0.address&&'0x'+md[5].toString(16).padStart(40,'0')===t1.address&&
   String(rv[0])===r.reserve0&&String(rv[1])===r.reserve1&&String(rv[2])===r.lastTimestamp&&
   r.reserve0===m.reserve0&&r.reserve1===m.reserve1&&eq(bal,p.data.balances));
  const balanceReserveMatched=bal[0]===r.reserve0&&bal[1]===r.reserve1;
  if(balanceReserveMatched)balanceReserveMatches++;
  const rawFeeOverride=p.data.publishedModuleRawOverride??null;
  if(rawFeeOverride!==null){
   requireEvidence(p.factoryRole==='volatile'&&String(BigInt(byRole('raw_published_volatile_fee_override',p.slotId)))===rawFeeOverride);
   if(rawFeeOverride==='0')rawZeroOverridesObserved++;
  }else requireEvidence(p.factoryRole==='stable'&&!receipts.some(x=>x.spec.slotId===p.slotId&&x.spec.role==='raw_published_volatile_fee_override'));
  pools.push({pair:p.pair,factoryRole:p.factoryRole,token0:t0.symbol,token1:t1.symbol,decimals0:t0.decimals,decimals1:t1.decimals,reserve0Units:r.reserve0,reserve1Units:r.reserve1,balanceReserveMatched,rawFeeOverride});
 }
 return {asOfUtc:a.finishedAt,blockNumber:a.head.number,originReads:a.requests,readCap:d.exactReadCap,elapsedMs:Date.parse(a.finishedAt)-Date.parse(a.startedAt),requiredPaceMs:d.minimumObservedPaceMs,
  minObservedPaceMs:Math.min(...gaps),identityOnlyPools:seen.size,balanceReserveMatches,stableDefaultFeeBps,volatileDefaultFeeBps,rawZeroOverridesObserved,pools,sourceStatus:a.status,
  quoteAttempted:a.quoteAttempted,effectiveFeeVerified:a.feeContextVerified,sourceBytecodeEquivalence:a.sourceBytecodeEquivalence,currentVerified:false,executable:false};
}
const shockUsdc='0x833589fcd6edb6e08f4c7c32d4f71b54bda02913',shockWeth='0x4200000000000000000000000000000000000006';
function shockPair(pool){
 requireEvidence(pool&&[pool.token0,pool.token1].includes(shockUsdc)&&[pool.token0,pool.token1].includes(shockWeth));return {pair:'WETH/USDC',venue:pool.venue,feePips:pool.feePips};
}
function shockDelta(raw,pool){
 const index=pool.token0===shockUsdc?0:pool.token1===shockUsdc?1:-1;
 requireEvidence(index>=0&&/^0x[0-9a-f]{128,}$/i.test(raw.data));
 return String(BigInt.asIntN(256,BigInt('0x'+raw.data.slice(2+64*index,66+64*index))));
}
// Bounded historical WSS capture. Both control acknowledgements and raw
// notifications are reconciled to the pinned projection before selecting
// the original chronological signed-flow triggers (not opportunity quotes).
function projectShockStream(d,a){
 const pin=RESEARCH_ARCHIVES.find(s=>s.name==='base-2026-12-31-v3-shock-stream-declaration.json'),p=a.projection;
 const eq=(x,y)=>JSON.stringify(x)===JSON.stringify(y);
 requireEvidence(a.declarationSHA256===pin.sha&&eq(a.declaration,d)&&a.sourceType==='actual_dedicated_subscription'&&a.status==='observed'&&a.reason==='acquisition_deadline'&&
  a.currentVerified===false&&a.executable===false&&p.currentVerified===false&&p.executable===false&&p.providerCompletenessProven===false&&
  p.integrityIssues.length===0&&p.chainVerified===true&&p.bothAcknowledged===true&&p.bothUnsubscribed===true&&
  p.headers.length<=d.bounds.headLimit&&p.logs.length<=d.bounds.logLimit&&nonnegative(a.captureDurationMs)&&a.captureDurationMs<=d.bounds.hardWallMs&&iso(a.startedAt));
 const requests=new Map(),responses=new Map(),notifications=[],heads=[],logs=[];
 let previous=-1;
 for(const r of a.journal){
  requireEvidence(nonnegative(r.elapsedMs)&&r.elapsedMs>=previous&&r.elapsedMs<=a.captureDurationMs);previous=r.elapsedMs;
  const x=JSON.parse(r.raw);
  if(r.direction==='send'){
   requireEvidence(Number.isSafeInteger(x.id)&&!requests.has(x.id));requests.set(x.id,x);
  }else{
   requireEvidence(r.direction==='receive');
   if(x.method==='eth_subscription')notifications.push({x,elapsedMs:r.elapsedMs});
   else{requireEvidence(requests.has(x.id)&&!responses.has(x.id)&&Object.hasOwn(x,'result')&&!x.error);responses.set(x.id,x.result);}
  }
 }
 requireEvidence(requests.size===p.controls&&responses.size===requests.size&&requests.size===d.bounds.maxControls&&
  requests.get(1).method==='eth_chainId'&&responses.get(1)==='0x2105'&&
  requests.get(2).method==='eth_subscribe'&&eq(requests.get(2).params,['newHeads'])&&requests.get(3).method==='eth_subscribe'&&
  eq(requests.get(3).params,['logs',{address:d.addresses}])&&requests.get(4).method==='eth_unsubscribe'&&requests.get(5).method==='eth_unsubscribe'&&
  eq(requests.get(4).params,[responses.get(2)])&&eq(requests.get(5).params,[responses.get(3)])&&responses.get(4)===true&&responses.get(5)===true);
 for(const {x,elapsedMs} of notifications){
  if(x.params.subscription===responses.get(2))heads.push({raw:x.params.result,elapsedMs});
  else{requireEvidence(x.params.subscription===responses.get(3));logs.push({raw:x.params.result,elapsedMs});}
 }
 requireEvidence(heads.length===p.headers.length&&logs.length===p.logs.length);
 for(const [i,h] of heads.entries()){
  const r=p.headers[i];requireEvidence(eq(h.raw,r.rawHeader)&&h.elapsedMs===r.elapsedMs&&r.head.hash===h.raw.hash&&r.head.parentHash===h.raw.parentHash&&
   r.head.number===String(BigInt(h.raw.number))&&r.head.timestampSeconds===Number(BigInt(h.raw.timestamp)));
 }
 const poolMap=new Map(d.pools.map(p=>[p.poolId,p])),swapTopicSet=new Set(['0x19b47279256b2a23a1665c810c8d55a1758940ee09377d4f8d26497a3577dc83','0xc42079f94a6350d7e6235f29174924f928cc2ac818eb64fed8004e115fbcca67']);
 for(const [i,l] of logs.entries()){
  const r=p.logs[i],raw=l.raw,pool=poolMap.get(r.address);
  requireEvidence(pool&&eq(raw,r.rawLog)&&l.elapsedMs===r.elapsedMs&&r.blockHash===raw.blockHash&&r.blockNumber===String(BigInt(raw.blockNumber))&&
   r.logIndex===String(BigInt(raw.logIndex))&&r.transactionHash===raw.transactionHash&&r.removed===raw.removed);
  if(r.kind==='Swap')requireEvidence(swapTopicSet.has(raw.topics[0])&&r.signedNativeUsdcDeltaUnits===shockDelta(raw,pool));
  else requireEvidence(r.kind==='other_pool_event'&&r.signedNativeUsdcDeltaUnits===null);
 }
 const threshold=BigInt(d.thresholdNativeUsdcUnits),abs=x=>x<0n?-x:x,provisional=[];
 for(const h of p.headers.filter(h=>!h.duplicate&&h.afterBothAcknowledged&&!h.duringTeardown)){
  const seen=new Set(),eligible=p.logs.filter(l=>l.blockHash===h.head.hash&&l.afterBothAcknowledged&&!l.removed).filter(l=>{const key=l.transactionHash+'|'+l.logIndex;if(seen.has(key))return false;seen.add(key);return true;})
   .sort((x,y)=>BigInt(x.logIndex)<BigInt(y.logIndex)?-1:BigInt(x.logIndex)>BigInt(y.logIndex)?1:x.address.localeCompare(y.address));
  const totals=new Map();
  for(const l of eligible.filter(l=>l.kind==='Swap')){
   const n=BigInt(l.signedNativeUsdcDeltaUnits),sum=(totals.get(l.address)??0n)+n;totals.set(l.address,sum);
   if(abs(n)>=threshold||abs(sum)>=threshold){provisional.push({head:h.head,trigger:{poolId:l.address,method:abs(n)>=threshold?'single_swap':'cumulative_signed_pool_block',logIndex:l.logIndex,
    transactionHash:l.transactionHash,signedNativeUsdcDeltaUnits:String(n),cumulativeSignedNativeUsdcDeltaUnits:String(sum),thresholdUnits:String(threshold)}});break;}
  }
  if(provisional.length===2)break;
 }
 requireEvidence(p.selection.status==='observed_shock_anchors_requires_exact_reconciliation'&&p.selection.missingAnchors===0&&p.selection.anchors.length===provisional.length&&
  p.selection.providerCompletenessProven===false&&p.selection.currentVerified===false&&p.selection.executable===false);
 const triggers=[];
 for(const [i,r] of provisional.entries()){
  const a=p.selection.anchors[i],pool=poolMap.get(r.trigger.poolId);
  requireEvidence(a.status==='provisional_observed_trigger'&&a.reason===null&&eq(a.head,r.head)&&eq(a.trigger,r.trigger)&&a.poolId===pool.poolId&&
   a.venue===pool.venue&&a.feePips===pool.feePips&&a.token0===pool.token0&&a.token1===pool.token1&&a.currentVerified===false&&a.executable===false);
  triggers.push({blockNumber:a.head.number,...shockPair(pool),signedNativeUsdcDeltaUnits:r.trigger.signedNativeUsdcDeltaUnits,logIndex:r.trigger.logIndex});
 }
 return {asOfUtc:new Date(Date.parse(a.startedAt)+a.captureDurationMs).toISOString(),startedAt:a.startedAt,captureDurationMs:a.captureDurationMs,heads:heads.length,scopeLogs:logs.length,
  controls:requests.size,bothAcknowledged:p.bothAcknowledged,bothUnsubscribed:p.bothUnsubscribed,integrityIssues:p.integrityIssues.length,thresholdNativeUsdcUnits:d.thresholdNativeUsdcUnits,
  provisionalTriggers:triggers.length,triggers,sourceStatus:a.status,selectionStatus:p.selection.status,providerCompletenessProven:false,currentVerified:false,executable:false};
}
// Later exact reads compare the original stream trigger and scoped logs;
// no replacement, new pricing or independent completeness claim.
function projectShockExact(d,a,journal,stream){
 const getPin=name=>RESEARCH_ARCHIVES.find(s=>s.name==='base-2026-12-31-v3-'+name);
 const eq=(x,y)=>JSON.stringify(x)===JSON.stringify(y),pin=getPin('shock-stream-result.json.gz'),selection=stream.projection.selection;
 requireEvidence(a.declarationSHA256===getPin('shock-exact-declaration.json').sha&&a.streamRawSHA256===pin.rawSha&&d.streamRawSHA256===pin.rawSha&&
  a.streamArtifactSHA256===pin.sha&&d.streamArtifactSHA256===pin.sha&&d.streamDeclarationSHA256===stream.declarationSHA256&&
  a.journalSHA256===getPin('shock-exact-journal.jsonl.gz').rawSha&&eq(a.journal,journal)&&
  a.sourceType==='actual_exact_historical_reconciliation'&&a.status==='all_observed_triggers_reconciled'&&a.failure===null&&
  a.currentVerified===false&&a.candidateEligible===false&&a.executable===false&&a.providerCompletenessProven===false&&
  d.currentVerified===false&&d.candidateEligible===false&&d.executable===false&&
  a.requests===journal.length&&a.plannedReads===d.bounds.maximumReads&&a.requests===a.plannedReads&&iso(a.startedAt)&&iso(a.finishedAt)&&
  a.missingAnchors===0&&a.originalAnchors.length===selection.anchors.length&&a.originalAnchors.length===d.originalAnchors.length&&eq(a.originalAnchors,a.reconciled.anchors));
 const gaps=journal.slice(1).map((r,i)=>Date.parse(r.startedAt)-Date.parse(journal[i].finishedAt));requireEvidence(gaps.every(g=>g>=d.bounds.minimumObservedPaceMs));
 requireEvidence(d.plan.rows.length===journal.length&&journal.every((r,i)=>r.id===d.plan.rows[i].id&&r.method===d.plan.rows[i].method&&eq(r.params,d.plan.rows[i].params)&&Object.hasOwn(r,'result')&&!r.error)&&
  journal[0].result==='0x2105');
 const pools=new Map(stream.declaration.pools.map(p=>[p.poolId,p])),anchors=[];let scopedLogs=0,prePostHeaderPairs=0;
 for(const [i,r] of a.originalAnchors.entries()){
  const original=selection.anchors[i],declared=d.originalAnchors[i],pool=pools.get(original.poolId),raw=journal.slice(1+i*5,1+i*5+5);
  requireEvidence(r.status==='exact_trigger_reconciled'&&eq(r.anchor,original)&&eq(r.head,original.head)&&eq(r.parent,original.parent)&&
   eq(declared.head,original.head)&&eq(declared.parent,original.parent)&&eq(declared.trigger,original.trigger)&&declared.poolId===original.poolId&&
   r.providerCompletenessProven===false&&r.currentVerified===false&&r.executable===false&&
   eq(r.exactJournalIds,raw.map(x=>x.id))&&raw.map(x=>x.role).join(',')==='parent_pre,event_pre,event_logs,event_post,parent_post'&&
   raw[0].result.hash===r.parent.hash&&raw[4].result.hash===r.parent.hash&&raw[1].result.hash===r.head.hash&&raw[3].result.hash===r.head.hash&&r.head.parentHash===r.parent.hash&&
   eq(r.rawHeader,raw[1].result)&&eq(r.parentRawHeader,raw[0].result)&&raw[2].params[0].blockHash===r.head.hash&&
   eq(raw[2].params[0].address,stream.declaration.addresses)&&eq(raw[2].result,original.streamLogs)&&raw[2].result.length===r.eventLogCount&&
   r.exactLogReceiptSHA256===sha(Buffer.from(JSON.stringify({method:raw[2].method,params:raw[2].params,result:raw[2].result}))));
  const exact=raw[2].result.find(l=>l.transactionHash===original.trigger.transactionHash&&String(BigInt(l.logIndex))===original.trigger.logIndex);
  requireEvidence(exact&&exact.blockHash===r.head.hash&&exact.removed===false&&shockDelta(exact,pool)===original.trigger.signedNativeUsdcDeltaUnits);
  scopedLogs+=r.eventLogCount;prePostHeaderPairs+=2;
  anchors.push({blockNumber:r.head.number,...shockPair(pool),exactLogCount:r.eventLogCount});
 }
 return {asOfUtc:a.finishedAt,originReads:a.requests,readCap:d.bounds.maximumReads,elapsedMs:Date.parse(a.finishedAt)-Date.parse(a.startedAt),requiredPaceMs:d.bounds.minimumObservedPaceMs,
  minObservedPaceMs:Math.min(...gaps),originalTriggers:selection.anchors.length,reconciledTriggers:anchors.length,missingTriggers:a.missingAnchors,scopedLogs,prePostHeaderPairs,anchors,
  sourceStatus:a.status,providerCompletenessProven:false,currentVerified:false,executable:false};
}
// Historical paired direct quotes at each original parent/event head.
// Paired changes describe observation differences, not causal effects.
function projectShockDirect(d,a,journal,exact){
 const getPin=name=>RESEARCH_ARCHIVES.find(s=>s.name==='base-2026-12-31-v3-'+name);
 const eq=(x,y)=>JSON.stringify(x)===JSON.stringify(y),safe=x=>x.currentVerified===false&&x.candidateEligible===false&&x.executable===false;
 requireEvidence(a.manifestSHA256===getPin('shock-direct-manifest.json').sha&&a.sourceType==='actual_exact_historical_reconciled_shock_quotes'&&
  a.sourceType===d.sourceType&&a.status==='observed'&&a.failure===null&&safe(a)&&safe(d)&&a.sourceBytecodeEquivalence===false&&a.providerCompletenessProven===false&&
  d.streamGzipSHA256===getPin('shock-stream-result.json.gz').sha&&d.streamRawSHA256===getPin('shock-stream-result.json.gz').rawSha&&
  d.streamDeclarationSHA256===getPin('shock-stream-declaration.json').sha&&d.reconciliationSHA256===getPin('shock-exact-result.json.gz').rawSha&&
  d.reconciliationJournalSHA256===getPin('shock-exact-journal.jsonl.gz').rawSha&&d.reconciliationDeclarationSHA256===getPin('shock-exact-declaration.json').sha&&
  d.reconciliationReads===exact.requests&&eq(a.journal,journal)&&a.requests===journal.length&&a.requests===d.maxOriginReads&&
  a.blocks.length===d.blocks.length&&a.blocks.length===exact.originalAnchors.length*2&&d.pools.length===4&&iso(a.startedAt)&&iso(a.finishedAt)&&
  a.assumedGasReserveUsdcUnits===d.assumedGasReserveUsdcUnits&&a.gasBasis===d.gasBasis&&journal[0].result==='0x2105');
 const gaps=journal.slice(1).map((r,i)=>Date.parse(r.startedAt)-Date.parse(journal[i].finishedAt));
 requireEvidence(gaps.every(g=>g>=d.minimumObservedPaceMs)&&journal.every((r,i)=>r.id===i+1&&Object.hasOwn(r,'result')&&!Object.hasOwn(r,'error')));
 const byId=new Map(journal.map(r=>[r.id,r])),pools=new Map(d.pools.map(p=>[p.poolId,p])),quoteJournal=journal.filter(r=>r.role==='quote'),
  quoteKeys=new Map(),quoteRefs=new Map(),allRows=new Map(),headMap=new Map(),heads=[],feeRefs=new Set();
 let plannedRows=0,quotedRows=0,unavailableRows=0,totalLegRefs=0,grossPositive=0,feePositive=0,assumedReservePositive=0;
 for(const [i,b] of a.blocks.entries()){
  const spec=d.blocks[i],anchor=exact.originalAnchors[b.anchorIndex],phase=i%2?'event':'parent';
  requireEvidence(anchor&&b.anchorIndex===Math.floor(i/2)&&b.phase===phase&&b.phase===spec.phase&&
   eq(b.head,phase==='event'?anchor.head:anchor.parent)&&eq(b.head,spec.head)&&eq(b.trigger,anchor.anchor.trigger)&&b.triggerPool===anchor.anchor.poolId&&
   b.eventHash===anchor.head.hash&&b.exactLogReceiptSHA256===anchor.exactLogReceiptSHA256&&b.status==='observed'&&b.canonicalRecheckMatched===true&&
   b.rows.length===spec.rows.length&&b.rows.length===12);
  const receipts=journal.filter(r=>r.headHash===b.head.hash),premium=receipts.filter(r=>r.role==='premium_reference');
  requireEvidence(receipts.filter(r=>r.role==='pre_header'||r.role==='post_header').length===2&&
   receipts.filter(r=>r.role==='pre_header'||r.role==='post_header').every(r=>r.result.hash===b.head.hash&&r.result.parentHash===b.head.parentHash)&&
   premium.length===1&&String(BigInt(premium[0].result))===b.premiumReferenceBps&&uint(b.premiumReferenceBps));
  feeRefs.add(b.premiumReferenceBps);headMap.set(JSON.stringify([b.anchorIndex,b.phase]),b.head);
  let tenBest=null,thousandBest=null;
  for(const [j,row] of b.rows.entries()){
   const sr=spec.rows[j],key=JSON.stringify([b.anchorIndex,b.phase,row.principalUnits,row.poolIds]);
   requireEvidence(!allRows.has(key)&&['principalUnits','poolIds','tokens'].every(k=>eq(row[k],sr[k]))&&row.poolIds.length===2&&row.poolIds[0]!==row.poolIds[1]&&
    row.poolIds.includes(b.triggerPool)&&row.tokens[0]===shockUsdc&&row.tokens[1]===shockWeth&&row.tokens[2]===shockUsdc&&
    row.status==='quoted_historical_only'&&row.reason===null&&row.loanAvailability==='unknown'&&row.executable===false&&row.legs.length===2);
   allRows.set(key,row);plannedRows++;quotedRows++;
   let input=row.principalUnits;
   for(const [k,l] of row.legs.entries()){
    const p=pools.get(l.poolId),r=byId.get(l.receiptJournalId);
    requireEvidence(p&&l.status==='quoted'&&l.poolId===row.poolIds[k]&&l.venue===p.venue&&l.feePips===p.feePips&&l.tokenIn===row.tokens[k]&&l.tokenOut===row.tokens[k+1]&&
     l.amountInUnits===input&&r?.method==='eth_call'&&r.role==='quote'&&r.headHash===b.head.hash&&r.params[1]===b.head.hash&&r.params[0].to.toLowerCase()===p.quoter.toLowerCase());
    const word=x=>BigInt(x).toString(16).padStart(64,'0');
    requireEvidence(r.params[0].data.toLowerCase()==='0xc6a5026a'+word(l.tokenIn)+word(l.tokenOut)+word(l.amountInUnits)+word(l.feePips)+word(0)&&/^0x[0-9a-f]{256}$/i.test(r.result));
    const fields=r.result.slice(2).match(/.{64}/g).map(s=>BigInt('0x'+s));
    requireEvidence(String(fields[0])===l.amountOutUnits&&String(fields[1])===l.sqrtPriceX96After&&Number(fields[2])===l.initializedTicksCrossed&&
     String(fields[3])===l.quoterGasEstimateUnits&&fields[0]>0n&&fields[1]>4295128740n&&fields[1]<1461446703485210103287273052203988822378723970341n&&fields[3]>0n);
    const q=JSON.stringify([b.head.hash,l.poolId,l.tokenIn,l.amountInUnits]);
    if(quoteKeys.has(q))requireEvidence(quoteKeys.get(q)===r.id);else quoteKeys.set(q,r.id);
    if(quoteRefs.has(r.id))requireEvidence(quoteRefs.get(r.id)===q);else quoteRefs.set(r.id,q);
    totalLegRefs++;input=l.amountOutUnits;
   }
   const principal=BigInt(row.principalUnits),gross=BigInt(input)-principal,fee=(principal*BigInt(b.premiumReferenceBps)+9999n)/10000n,
    afterFee=gross-fee,afterReserve=afterFee-BigInt(a.assumedGasReserveUsdcUnits);
   requireEvidence(row.returnedUnits===input&&row.grossUsdcUnits===String(gross)&&row.referenceFeeUsdcUnits===String(fee)&&
    row.afterReferenceFeeUsdcUnits===String(afterFee)&&row.afterReferenceFeeAndAssumedReserveUsdcUnits===String(afterReserve));
   if(gross>0n)grossPositive++;if(afterFee>0n)feePositive++;if(afterReserve>0n)assumedReservePositive++;
   if(row.principalUnits==='10000000'){if(tenBest===null||gross>tenBest)tenBest=gross;}
   else{requireEvidence(row.principalUnits==='1000000000');if(thousandBest===null||gross>thousandBest)thousandBest=gross;}
  }
  requireEvidence(tenBest!==null&&thousandBest!==null);
  heads.push({blockNumber:b.head.number,anchorIndex:b.anchorIndex,phase:b.phase,bestTenGrossUsdcUnits:String(tenBest),bestThousandGrossUsdcUnits:String(thousandBest)});
 }
 const paired=new Set(),improvements=new Map();let improvedPairs=0,worsenedPairs=0,unchangedPairs=0;
 for(const p of a.pairs){
  const key=JSON.stringify([p.anchorIndex,p.principalUnits,p.poolIds]),parent=allRows.get(JSON.stringify([p.anchorIndex,'parent',p.principalUnits,p.poolIds])),
   event=allRows.get(JSON.stringify([p.anchorIndex,'event',p.principalUnits,p.poolIds]));
  requireEvidence(parent&&event&&!paired.has(key)&&p.status==='paired_historical_observation'&&p.executable===false&&
   eq(p.parentHead,headMap.get(JSON.stringify([p.anchorIndex,'parent'])))&&eq(p.eventHead,headMap.get(JSON.stringify([p.anchorIndex,'event'])))&&
   p.parentStatus===parent.status&&p.eventStatus===event.status&&
   p.parentGrossUsdcUnits===parent.grossUsdcUnits&&p.eventGrossUsdcUnits===event.grossUsdcUnits&&
   p.parentAfterReferenceFeeUsdcUnits===parent.afterReferenceFeeUsdcUnits&&p.eventAfterReferenceFeeUsdcUnits===event.afterReferenceFeeUsdcUnits&&
   p.parentAfterReferenceFeeAndAssumedReserveUsdcUnits===parent.afterReferenceFeeAndAssumedReserveUsdcUnits&&
   p.eventAfterReferenceFeeAndAssumedReserveUsdcUnits===event.afterReferenceFeeAndAssumedReserveUsdcUnits);
  paired.add(key);
  const change=BigInt(event.grossUsdcUnits)-BigInt(parent.grossUsdcUnits);
  requireEvidence(p.grossChangeUnits===String(change)&&p.afterReferenceFeeChangeUnits===String(BigInt(event.afterReferenceFeeUsdcUnits)-BigInt(parent.afterReferenceFeeUsdcUnits))&&
   p.afterReferenceFeeAndAssumedReserveChangeUnits===String(BigInt(event.afterReferenceFeeAndAssumedReserveUsdcUnits)-BigInt(parent.afterReferenceFeeAndAssumedReserveUsdcUnits)));
  if(change>0n)improvedPairs++;else if(change<0n)worsenedPairs++;else unchangedPairs++;
  const group=JSON.stringify([p.anchorIndex,p.principalUnits]);if(!improvements.has(group)||change>improvements.get(group))improvements.set(group,change);
 }
 const pairedImprovements=exact.originalAnchors.map((_,i)=>({anchorIndex:i,maxTenGrossChangeUsdcUnits:String(improvements.get(JSON.stringify([i,'10000000']))),
  maxThousandGrossChangeUsdcUnits:String(improvements.get(JSON.stringify([i,'1000000000'])))}));
 const c=a.coverage,cacheHits=totalLegRefs-quoteRefs.size;
 requireEvidence(feeRefs.size===1&&quoteRefs.size===quoteJournal.length&&quoteKeys.size===quoteRefs.size&&quoteJournal.every(r=>quoteRefs.has(r.id))&&
  c.plannedRows===plannedRows&&c.quotedRows===quotedRows&&c.quoteUnavailableRows===unavailableRows&&c.withheldRows===0&&
  c.completedPairs===paired.size&&paired.size*2===allRows.size&&c.grossPositiveRows===grossPositive&&c.referenceFeePositiveRows===feePositive&&
  c.assumedReservePositiveRows===assumedReservePositive&&c.quoteReads===quoteRefs.size&&c.cacheHits===cacheHits);
 return {asOfUtc:a.finishedAt,historicalHeads:heads.length,originReads:a.requests,readCap:d.maxOriginReads,elapsedMs:Date.parse(a.finishedAt)-Date.parse(a.startedAt),requiredPaceMs:d.minimumObservedPaceMs,
  minObservedPaceMs:Math.min(...gaps),plannedRows,quotedRows,unavailableRows,quotedViews:quoteRefs.size,cacheHits,pairedRoutes:paired.size,improvedPairs,worsenedPairs,unchangedPairs,
  grossPositive,feePositive,assumedReservePositive,loanFeeBps:Number([...feeRefs][0]),assumedGasReserveUsdcUnits:a.assumedGasReserveUsdcUnits,heads,pairedImprovements,
  sourceStatus:a.status,providerCompletenessProven:false,currentVerified:false,executable:false};
}
// Conditional mixed-venue view chain. Three independent amount/context
// fee calls and three output views per Aero key are compared to fee-first
// arithmetic. Neither observed fee arguments nor output views prove swaps.
function projectAeroCbBtc(p,d,a,journal,stageB){
 const pin=name=>RESEARCH_ARCHIVES.find(s=>s.name===name),eq=(x,y)=>JSON.stringify(x)===JSON.stringify(y);
 const safe=x=>x.currentVerified===false&&x.candidateEligible===false&&x.executable===false;
 requireEvidence(a.manifestSHA256===pin('base-2026-12-31-aero-cbbtc-cross-venue-manifest.json').sha&&d.planSHA256===pin('base-2026-12-31-aero-cbbtc-cross-venue-plan.json').sha&&eq(d.plan,p)&&
  a.sourceType==='historical_conditional_non_atomic_view_chain'&&a.status==='observed_conditional_view_chains'&&a.failure===null&&a.canonicalRecheckMatched===true&&
  safe(a)&&safe(d)&&a.actualConsumedInputVerified===false&&a.loanAvailability==='unknown'&&a.actualExecutionGasUsdcUnits===null&&eq(a.head,p.head)&&eq(a.head,stageB.head)&&
  p.source.stageB.resultGzip===pin('base-2026-12-31-aero-basic-identity-stage-b-result.json.gz').sha&&p.source.stageB.resultRaw===pin('base-2026-12-31-aero-basic-identity-stage-b-result.json.gz').rawSha&&
  p.source.stageB.journalGzip===pin('base-2026-12-31-aero-basic-identity-stage-b-journal.jsonl.gz').sha&&p.source.stageB.journalRaw===pin('base-2026-12-31-aero-basic-identity-stage-b-journal.jsonl.gz').rawSha&&
  p.source.stageBManifestSHA256===pin('base-2026-12-31-aero-basic-identity-stage-b-manifest.json').sha&&
  p.source.aggregateSHA===pin('base-2026-12-31-v3-temporal-spot-aggregate-result.json.gz').sha&&p.source.aggregateDeclSHA===pin('base-2026-12-31-v3-temporal-spot-aggregate-declaration.json').sha&&
  p.source.temporalSHA===pin('base-2026-12-31-v3-temporal-direct-followup-result.json.gz').sha&&eq(a.journal,journal)&&a.requests===journal.length&&a.requests===d.maxOriginReads&&
  a.requests===p.cap.maxOriginReads&&a.rows.length===p.rows.length&&a.rows.length===16&&iso(a.startedAt)&&iso(a.finishedAt));
 const gaps=journal.slice(1).map((r,i)=>Date.parse(r.startedAt)-Date.parse(journal[i].finishedAt));
 requireEvidence(gaps.every(g=>g>=d.minimumObservedPaceMs)&&journal.every((r,i)=>r.id===i+1&&Object.hasOwn(r,'result')&&!r.error));
 const pre=p.fixedPreQuoteRequests,post=journal.at(-1),ctx=p.aeroContext,stage=stageB.pools.find(x=>x.poolAddress===ctx.poolId);
 requireEvidence(stage&&eq(ctx.reserves,stage.data.reserves)&&eq(ctx.config,stageB.factoryStates.volatile.config)&&ctx.rawOverride===stage.data.publishedModuleRawOverride&&
  pre.every((r,i)=>r.method===journal[i].method&&r.role===journal[i].role&&eq(r.params,journal[i].params))&&
  post.role===p.postQuoteRequest.role&&post.method===p.postQuoteRequest.method&&eq(post.params,p.postQuoteRequest.params)&&post.result.hash===a.head.hash);
 const byId=new Map(journal.map(r=>[r.id,r])),v3=new Map(p.v3.map(x=>[x.poolId,x])),v3Ids=new Set(),aeroIds=new Set(),aeroKeys=new Map(),seen=new Set();
 const zero='0x0000000000000000000000000000000000000000',word=x=>BigInt(x).toString(16).padStart(64,'0');
 const decode=r=>{requireEvidence(/^0x(?:[0-9a-f]{64})+$/i.test(r.result));return r.result.slice(2).match(/.{64}/g).map(x=>BigInt('0x'+x));};
 let matchingAeroContexts=0,aeroFeeCalls=0,aeroOutputCalls=0,toxicContexts=0,conditionalQuotedRows=0,unavailableRows=0,totalLegRefs=0,grossPositive=0,feePositive=0,assumedReservePositive=0,tenBest=null,thousandBest=null;
 for(const [i,row] of a.rows.entries()){
  const spec=p.rows[i],key=JSON.stringify([row.principalUnits,row.poolIds]);
  requireEvidence(row.rowIndex===i&&!seen.has(key)&&['principalUnits','poolIds','tokenOrder'].every(k=>eq(row[k],spec[k]))&&row.status==='conditional_historical_view_chain'&&
   row.conditionalViewChain===true&&row.actualConsumedInputVerified===false&&row.loanAvailability==='unknown'&&safe(row)&&row.legs.length===2);
  seen.add(key);conditionalQuotedRows++;
  let input=row.principalUnits;
  for(const [j,l] of row.legs.entries()){
   requireEvidence(l.poolId===row.poolIds[j]&&l.tokenIn===row.tokenOrder[j]&&l.tokenOut===row.tokenOrder[j+1]&&l.inputUnits===input&&l.status==='conditional_quote'&&l.actualConsumedInputVerified===false);totalLegRefs++;
   const receipts=l.receiptIds.map(id=>byId.get(id));
   requireEvidence(receipts.every(r=>r?.method==='eth_call'&&r.params[1]===a.head.hash&&r.context.inputUnits===input));
   if(l.poolId!==ctx.poolId){
    const pool=v3.get(l.poolId),r=receipts[0];requireEvidence(pool&&receipts.length===1&&r.role==='v3_quote'&&r.params[0].to.toLowerCase()===pool.quoter&&
     r.params[0].data.toLowerCase()==='0xc6a5026a'+word(l.tokenIn)+word(l.tokenOut)+word(input)+word(pool.feePips)+word(0));
    const fields=decode(r);requireEvidence(fields.length===4&&String(fields[0])===l.amountOutUnits&&String(fields[1])===l.sqrtPriceX96After&&Number(fields[2])===l.initializedTicksCrossed&&String(fields[3])===l.quoterGasEstimateUnits);
    v3Ids.add(r.id);
   }else{
    const contextKey=JSON.stringify([l.tokenIn,l.tokenOut,input]),first=!aeroKeys.has(contextKey);
    if(!first)requireEvidence(eq(aeroKeys.get(contextKey),l.receiptIds));else aeroKeys.set(contextKey,l.receiptIds);
    requireEvidence(receipts.length===6&&receipts.map(x=>x.role).join(',')==='base_fee,direct_fee,metaquoter_fee_sender_argument,base_quote,total_quote,metaquoter_quote'&&safe(l)&&
     l.baseFeeBps==='30'&&l.totalFeeBps==='30'&&l.mevFeeBps==='0');
    const token0=p.tokens[0].address,token1=p.tokens[1].address,is0=l.tokenIn===token0;
    requireEvidence(is0?l.tokenOut===token1:l.tokenIn===token1&&l.tokenOut===token0);
    const r0=ctx.reserves.reserve0,r1=ctx.reserves.reserve1,feeArgs=word(is0?input:0)+word(is0?0:input)+word(r0)+word(r1);
    for(const [k,r] of receipts.slice(0,3).entries()){
     const call=r.params[0],sender=k===2?ctx.metaquoter:zero;
     requireEvidence(call.to.toLowerCase()===ctx.factory&&call.data.toLowerCase()===(k===0?'0xdf29d5bb':'0xdb6b39b4')+word(ctx.poolId)+word(sender)+feeArgs);
    }
    const base=decode(receipts[0]),direct=decode(receipts[1]),meta=decode(receipts[2]);
    requireEvidence(eq(base.map(String),['30'])&&eq(direct.map(String),['30','0','0'])&&eq(meta.map(String),['30','0','0']));
    const feeUnits=BigInt(input)*30n/10000n,net=BigInt(input)-feeUnits,out=net*BigInt(is0?r1:r0)/(BigInt(is0?r0:r1)+net);
    requireEvidence(l.feeUnits===String(feeUnits)&&l.amountOutUnits===String(out)&&l.outputUnits===String(out));
    for(const [k,r] of receipts.slice(3).entries()){
     const c=r.params[0],expected=k===0?'0xf140a35a'+word(input)+word(l.tokenIn):k===1?'0x0ea099c1'+word(input)+word(l.tokenIn):'0x3c5ba2b9'+word(ctx.poolId)+word(l.tokenIn)+word(input);
     requireEvidence(c.to.toLowerCase()===(k===2?ctx.metaquoter:ctx.poolId)&&c.data.toLowerCase()===expected&&c.from===zero&&eq(decode(r).map(String),[String(out)]));
    }
    if(first){matchingAeroContexts++;aeroFeeCalls+=3;aeroOutputCalls+=3;for(const r of receipts){requireEvidence(!aeroIds.has(r.id));aeroIds.add(r.id);}}
   }
   input=l.amountOutUnits;
  }
  const principal=BigInt(row.principalUnits),gross=BigInt(input)-principal,fee=(principal*BigInt(p.feeReference.bps)+9999n)/10000n,
   afterFee=gross-fee,afterReserve=afterFee-BigInt(p.feeReference.gasReserveUsdcUnits);
  requireEvidence(row.returnedUnits===input&&row.grossConditionalUsdcUnits===String(gross)&&row.estimatedReferenceFeeUsdcUnits===String(fee)&&
   row.afterReferenceFeeConditionalUsdcUnits===String(afterFee)&&row.afterAssumedGasConditionalUsdcUnits===String(afterReserve));
  if(gross>0n)grossPositive++;if(afterFee>0n)feePositive++;if(afterReserve>0n)assumedReservePositive++;
  if(row.principalUnits==='10000000'){if(tenBest===null||gross>BigInt(tenBest.grossConditionalUsdcUnits))tenBest=row;}
  else{requireEvidence(row.principalUnits==='1000000000');if(thousandBest===null||gross>BigInt(thousandBest.grossConditionalUsdcUnits))thousandBest=row;}
 }
 const c=a.coverage,cacheHits=totalLegRefs-v3Ids.size-aeroKeys.size;
 requireEvidence(c.plannedRows===seen.size&&c.conditionalQuotedRows===conditionalQuotedRows&&c.quoteUnavailableRows===unavailableRows&&c.canonicalWithheldRows===0&&c.incompleteRows===0&&c.notAttemptedRows===0&&
  c.uniqueV3===v3Ids.size&&c.uniqueAero===aeroKeys.size&&c.cacheHits===cacheHits&&c.grossConditionalPositiveRows===grossPositive&&c.afterReferenceFeeConditionalPositiveRows===feePositive&&
  c.afterAssumedGasConditionalPositiveRows===assumedReservePositive&&pre.length+1+v3Ids.size+aeroIds.size===journal.length&&
  journal.slice(pre.length,-1).every(r=>v3Ids.has(r.id)||aeroIds.has(r.id))&&tenBest&&thousandBest);
 return {asOfUtc:a.finishedAt,blockNumber:a.head.number,plannedRows:seen.size,conditionalQuotedRows,unavailableRows,originReads:a.requests,readCap:d.maxOriginReads,
  elapsedMs:Date.parse(a.finishedAt)-Date.parse(a.startedAt),requiredPaceMs:d.minimumObservedPaceMs,minObservedPaceMs:Math.min(...gaps),fixedPreQuoteReads:pre.length,postHeaderReads:1,
  v3UniqueViews:v3Ids.size,aeroUniqueContexts:aeroKeys.size,aeroFeeCalls,aeroOutputCalls,cacheHits,matchingAeroContexts,baseFeeBps:30,totalFeeBps:30,metaquoterFeeBps:30,mevFeeBps:0,toxicContexts,
  grossPositive,feePositive,assumedReservePositive,bestTenGrossUsdcUnits:tenBest.grossConditionalUsdcUnits,bestTenAfterFeeUsdcUnits:tenBest.afterReferenceFeeConditionalUsdcUnits,
  bestTenAfterReserveUsdcUnits:tenBest.afterAssumedGasConditionalUsdcUnits,bestThousandGrossUsdcUnits:thousandBest.grossConditionalUsdcUnits,
  bestThousandAfterFeeUsdcUnits:thousandBest.afterReferenceFeeConditionalUsdcUnits,bestThousandAfterReserveUsdcUnits:thousandBest.afterAssumedGasConditionalUsdcUnits,
  loanFeeBps:Number(p.feeReference.bps),assumedGasReserveUsdcUnits:p.feeReference.gasReserveUsdcUnits,actualConsumedInputVerified:a.actualConsumedInputVerified,sourceStatus:a.status,currentVerified:false,executable:false};
}
// Supplied bytes still require exact, fixed SHA-256 identity. The exported seam
// supports offline integrity tests without changing files or weakening pinning.
export function projectResearchProgress(bytes){
 requireEvidence(Array.isArray(bytes)&&bytes.length===RESEARCH_ARCHIVES.length);
 const [declaration,first,second,third,heads,events,eventQuote,benchmark,state,sizeHoldout,aggregate,liveLocal,wethEvent,wethPreflight,wethState,wethReconciliation,wethBloom,wethQuoter,wethComparison,dualStream,dualExact,dualAgreement,dualPaceDeclaration,dualPreflight,dualState,dualReconciliation,dualBenchmark,dualBroader,dualParity,fee500Declaration,fee500Preflight,fee500State,fee500Reconciliation,fourPoolV2Parity,twelveDeclaration,twelveResult,multipoolPreDeclaration,multipoolStateDeclaration,multipoolPreflight,multipoolState,multipoolReconciliation,twelveLocal,crossDeclaration,crossResult,preparedDeclaration,preparedBenchmark,spotBound,eurcDeclaration,eurcResult,screenedDeclaration,screenedResult,temporalSpotDeclaration,temporalSpotResult,temporalSpotBound,costPlan,costResult,temporalDirectManifest,temporalDirectResult,temporalDirectJournal,aeroDeclaration,aeroResult,aeroJournal,ledgerPlan,ledgerResult,crossTemporal,aeroBasicManifest,aeroBasicResult,aeroBasicJournal,shockDeclaration,shockStream,shockExactDeclaration,shockExactResult,shockExactJournal,shockDirectManifest,shockDirectResult,shockDirectJournal,cbBtcPlan,cbBtcManifest,cbBtcResult,cbBtcJournal,crossStreamBudget,receiptDeclaration,receiptResult,receiptJournal,receiptSupplement,rootDeclaration,rootManifest,rootResult,rootJournal,rangeDeclaration,rangeResult,rangeJournal,curvePlan,curveRunner,curveResult,curveJournal,curveCap,curveSource,spotEndpointPlan,spotSource,spotEndpointManifest,spotEndpointResult,spotEndpointJournal,flowDeclaration,flowResult,flowJournal,flowDirectManifest,flowDirectResult,flowDirectJournal,curveRegPlan,curveRegRunner,curveRegResult,curveRegJournal,curveHoldPlan,curveHoldRunner,curveHoldResult,curveHoldJournal,curveLegacyPlan,curveLegacyResult,curveLegacyJournal,curveLegacySource,curveCompareManifest,curveCompareResult,curveCompareJournal,firstViewTriage,additionalBudgetManifest,additionalBudgetResult]=RESEARCH_ARCHIVES.map((s,i)=>parseArchive(bytes[i],s));
 return {
  asOfUtc:'2026-12-31T01:51:00Z',
  testCounts:{total:408,monitor:323,localEvm:69,legacy:16,sourceTree:'2568a15aa1610ee358624bed538d8547a3ef2b97'},
  holdout:projectHoldout(declaration,[first,second,third]),headStream:projectHeadStream(heads),eventRead:projectEventRead(events),eventQuote:projectEventQuote(eventQuote),
  localV3:projectLocalV3(benchmark,state),sizeDirectionHoldout:projectSizeDirectionHoldout(sizeHoldout,state),aggregateState:projectAggregateState(aggregate,state),liveLocal:projectLiveLocal(liveLocal),
  wethEventResearch:projectWethEvent(wethEvent,wethPreflight,wethState,wethReconciliation,wethBloom,wethQuoter,wethComparison),
  dualStreamResearch:projectDualStream(dualStream,dualExact,dualAgreement,dualPaceDeclaration,dualPreflight,dualState,dualReconciliation,dualBenchmark,dualBroader,dualParity),
  fourPoolV2Research:projectFourPoolV2(fee500Declaration,fee500Preflight,fee500State,fee500Reconciliation,fourPoolV2Parity,dualBroader),
  twelvePoolResearch:projectTwelvePool(twelveDeclaration,twelveResult,dualBroader),
  twelvePoolLocalResearch:projectTwelvePoolLocal(multipoolPreDeclaration,multipoolStateDeclaration,multipoolPreflight,multipoolState,multipoolReconciliation,twelveLocal,twelveResult,dualState,fee500State),
  crossFamilyResearch:projectCrossFamily(crossDeclaration,crossResult),
  searchEfficiencyResearch:projectSearchEfficiency(preparedDeclaration,preparedBenchmark,spotBound,twelveLocal,twelveResult),eurcResearch:projectEurc(eurcDeclaration,eurcResult),
  screenedPipelineResearch:projectScreenedPipeline(screenedDeclaration,screenedResult,preparedBenchmark,twelveLocal,spotBound),
  temporalSpotResearch:projectTemporalSpot(temporalSpotDeclaration,temporalSpotResult,temporalSpotBound,twelveResult,dualState,fee500State,multipoolState),costCeilingResearch:projectCostCeiling(costPlan,costResult,spotBound,twelveResult),
  temporalDirectResearch:projectTemporalDirect(temporalDirectManifest,temporalDirectResult,temporalDirectJournal,temporalSpotResult,temporalSpotBound,twelveResult),
  aeroRegistryResearch:projectAeroRegistry(aeroDeclaration,aeroResult,aeroJournal),directEvidenceLedgerResearch:projectDirectLedger(ledgerPlan,ledgerResult,dualBroader,twelveResult,temporalDirectResult,eurcResult,crossResult,crossTemporal),
  aeroBasicIdentityResearch:projectAeroBasicIdentity(aeroBasicManifest,aeroBasicResult,aeroBasicJournal,aeroResult),shockStreamResearch:projectShockStream(shockDeclaration,shockStream),shockExactResearch:projectShockExact(shockExactDeclaration,shockExactResult,shockExactJournal,shockStream),
  shockDirectResearch:projectShockDirect(shockDirectManifest,shockDirectResult,shockDirectJournal,shockExactResult),
  aeroCbBtcResearch:projectAeroCbBtc(cbBtcPlan,cbBtcManifest,cbBtcResult,cbBtcJournal,aeroBasicResult),
  paperBudgetResearch:projectBudgetDashboard(bytes),shockReceiptResearch:projectReceiptDashboard(receiptDeclaration,receiptResult,receiptJournal,receiptSupplement,shockDeclaration,shockExactResult),
  shockReceiptRootResearch:projectReceiptRootDashboard(rootDeclaration,rootManifest,rootResult,rootJournal,receiptResult,shockExactResult),
  shockRangeParityResearch:projectRangeParityDashboard(rangeDeclaration,rangeResult,rangeJournal,shockStream,bytes),
  curveNgResearch:projectCurveNgDashboard(curvePlan,curveRunner,curveResult,curveJournal,curveCap,curveSource),
  shockSpotEndpointResearch:projectShockSpotEndpointDashboard(spotEndpointPlan,spotSource,spotEndpointManifest,spotEndpointResult,spotEndpointJournal,rootResult,shockDirectResult),
  flowScreenResearch:projectFlowScreenDashboard(flowDeclaration,flowResult,flowJournal),
  flowDirectResearch:projectFlowDirectDashboard(flowDirectManifest,flowDirectResult,flowDirectJournal,flowResult),
  curveContinuationResearch:projectCurveContinuationDashboard(curveRegPlan,curveRegRunner,curveRegResult,curveRegJournal,curveHoldPlan,curveHoldRunner,curveHoldResult,curveHoldJournal),
  curveLegacyResearch:projectCurveLegacyDashboard(curveLegacyPlan,curveLegacyResult,curveLegacyJournal,curveLegacySource),
  curveLegacyCompareResearch:projectCurveLegacyCompare(curveCompareManifest,curveCompareResult,curveCompareJournal,curveLegacyResult),
  firstViewResourceResearch:projectFirstViewTriage(firstViewTriage,flowResult,flowDirectManifest,flowDirectResult,flowDirectJournal),
  additionalArchiveBudgetResearch:projectAdditionalBudgetDashboard(additionalBudgetManifest,additionalBudgetResult,bytes),
  wethDepthResearch:projectWethDepthDashboard(bytes),
  wethDepthFeeResearch:projectWethDepthFeeDashboard(bytes),
  aeroClHoldingsResearch:projectAeroClHoldingsDashboard(bytes),
  aeroClConfigResearch:projectAeroClConfigDashboard(bytes),
  prospectiveWethResearch:projectProspectiveWeth(bytes),
  firstBoundaryResearch:projectFirstBoundary(bytes),
  stableClEventResearch:projectStableClEvents(bytes),
  v4IdentityResearch:projectV4IdentityArchive(bytes),
  ...(V4_FINITE_ARCHIVES.length?{v4FiniteSizeResearch:projectV4FiniteSizeArchive(bytes)}:{}),
  ...(V4_EVENT_ARCHIVES.length?{v4EventCensusResearch:projectV4EventCensusArchive(bytes)}:{}),
  ...(AERO_TOKEN_ARCHIVES.length?{aeroTokenRegistryObservation:projectAeroTokenArchive(bytes)}:{}),
  latestVerifiedCheckpointResearch:{sourceCommit:"a74d63fb27fbc23d0acf655eb562089a8a827314",sourceTree:"8b8227ed5e627db94879b6be3ed4d4c878128b25",monitorTests:946,localEvmTests:69,legacyTests:16,javascriptAndEvmTests:1031,pythonTests:8,totalVerifiedChecks:1039,syntaxFiles:425,boundaries:5,optionalPublicReferenceTestsNotRegistered:7,registeredFailures:0,registeredSkips:0,currentCandidateVerified:false,sourceStatus:"latest_previous_verified_engineering_checkpoint"},
  // Independent engineering run on the frozen previous tree, not a test run
  // of this candidate. 854 full monitor checks plus one distinct final archive.
  verifiedCheckpointResearch:{sourceCommit:'ae00114ccecf28a24af70105008a0e7ad37ee0b6',sourceTree:'0dd34f252cd7f7bf88d4a7f7dcb061cd66698757',
   monitorTests:855,monitorFullSuiteTests:854,monitorFinalArchiveTests:1,localEvmTests:69,legacyTests:16,javascriptAndEvmTests:940,pythonTests:4,totalVerifiedChecks:944,
   syntaxFiles:378,boundaries:5,currentCandidateVerified:false,sourceStatus:'previous_independently_verified_engineering_checkpoint'},
  // Another independently checked previous tree, not a certification of
  // this dashboard candidate. Optional external fixtures absent after rollback
  // were not registered and are not counted as skipped tests.
  laterVerifiedCheckpointResearch:{sourceCommit:'9d5b9f3345b763efb52416d107a9893cf8f2646f',sourceTree:'3fbe099fd93ece0a797d5f73cfc7653479793254',
   monitorTests:889,localEvmTests:69,legacyTests:16,javascriptAndEvmTests:974,pythonTests:8,totalVerifiedChecks:982,
   syntaxFiles:398,boundaries:5,optionalPublicReferenceTestsNotRegistered:7,registeredFailures:0,registeredSkips:0,currentCandidateVerified:false,sourceStatus:'later_verified_engineering_checkpoint'},
  notice:'Historical research. Holdout separate from the original 104 triangle observations; gas reserve is assumed; fees are historical references, not available funding now; zero-fee counterfactual. Head receipt cadence is not network latency, finality, quote freshness or a live feed; filtered reads are not proof of completeness. Three direct quotes superseded. Eight paths, one earlier control at the same block; six live local rows have no current-quoter comparison and were superseded; lanes not additive market counts. WETH 499 ms versus 500 ms: numeric agreement does not qualify acquisition; bloom exclusions are counterfactual only, not proof of completeness or actual savings; quotes historical and gross-only. Dual-stream receipt offsets use one local clock, not network latency. Loaded projection timing is CPU-only; 20 non-100-pip rows not locally compared. Four-pool parity: same single historical block, not new market observations. Twelve-pool retains clipped routes as unavailable; direct-quote evidence only, not local model parity or present loan capacity. Local unknown-bitmap abstentions rather than extrapolating. The five unique new Aero fee/amount/context matches are not combined route parity or source equivalence; marginal gross ceilings are conditional and positive ceilings are inconclusive, not attainable returns or measured RPC savings. EURC retains contract reverts as unavailable, not numeric zero. 266 conditional declines and 38 inconclusive rows remain null; match per arm, not equality of full and screened numeric outputs; unique local amount calculations are not origin RPC savings. Temporal spot: aggregate getters only outside the independently raw-matched middle head; 912 ceilings are conditional bounds, not new direct quotes or live coverage. The added assumed reserve cannot establish actual gas or guaranteed losses. Conditional exclusions were not quoted and are not proven losses. New-head loan availability and actual execution gas remain unknown. Aero discovery: factory lookups only, not pool runtime approval, price, liquidity or quotes. Ledger overlap agreement is not equivalence of observation contexts or a market-wide hit rate. Aero Basic default fees and raw overrides not effective fees. Shock signed native-USDC flow is not a profit measure; exact trigger reconciliation does not establish provider completeness, current data, price or opportunity. Parent/event changes are observed differences, not proof the trigger caused a price change. Aero cbBTC conditional non-atomic view chains, not consumed input, swaps or effective execution fees; not added to the earlier structural direct ledger. Sampled receipt claims and index/bloom are not independent balance, transaction-root, receipt-root or provider completeness proof. Separate receipt-root proofs concern committed receipt contents, not transaction bodies or intermediate state. Budget method/byte estimates; actual account quota remains unknown. Range scenarios no reads; later distinct actual range comparison matches returned logs, not completeness, bills or trade eligibility. Curve holdings are conditional nominal token quantities, not usable liquidity, valuation or profit. Spot event fields match; silent endpoints equal only, no intermediate state or source-equivalence proof. Flow-stratified ceilings are not quotes or returns; partition not blind. Direct follow-up non-atomic, not verified input consumption. Token-only holdings; legacy reconciliation not peg, price, behavior or depth. Legacy four-coin nominal native USDC views, not fiat/peg, local parity or consumed input. First-view resource triage: counterfactual; actual saved reads and CU zero. Additional archive method estimates are a fixed overlapping-session subset, not summed with prior lanes, actual billing, safe cache reuse or account usage. WETH depth saturation is a conditional upper bound, not a quote or effective fee. Contextual fee observations are not execution fees. No live scanning, actual execution or realized profit; checks describe the earlier verified 408-test checkpoint only.'
 };
}
export async function readResearchProgress(){
 return projectResearchProgress(await Promise.all(RESEARCH_ARCHIVES.map(readArchive)));
}

function projectBudgetDashboard(bytes){
 const selected=BUDGET_RESEARCH_SOURCES.map(s=>{
  const i=RESEARCH_ARCHIVES.findIndex(p=>p.name==='base-2026-12-31-'+s.file&&p.sha===s.sha256&&(p.rawSha??p.sha)===s.rawSHA256);
  requireEvidence(i>=0);return bytes[i];
 });
 const a=projectPaperBudget(selected);
 // Both planners refer to a hypothetical fully available published allowance,
 // never an actual account. Only the sanitized scenario values are returned.
 const r=compareRetrospectiveRanges({confirmedRemainingCu:BILLING_ASSUMPTIONS.freeMonthlyCu,daysRemaining:30});
 requireEvidence(a.actualAccountUsageCu===null&&a.actualRemainingQuotaCu===null&&r.networkAllowed===false&&r.actualRetrospectiveReads===null);
 return {asOfUtc:'2026-12-31T05:20:00Z',distinctWssSessions:a.wss.length,totalKnownWssBytes:a.totalKnownWssBytes,
  estimatedTotalCentiCu:a.totalKnownWssEstimateCentiCu,shockPayloadCuPerSecond:Number(a.forecast.shockPayloadCuPerSecond.toFixed(2)),
  continuous30DayCu:a.forecast.continuous30DayCu,freeMonthlyCu:BILLING_ASSUMPTIONS.freeMonthlyCu,actualAccountUsageCu:null,actualRemainingQuotaCu:null,
  sampledWssMinutesPerDay:DEFAULT_PAPER_POLICY.windowsPerDay*DEFAULT_PAPER_POLICY.windowSeconds/60,sampledWssStudyCu:r.wssPlannedCu,sampledWssWithReserveCu:r.wssRequiredRemainingCu,
  sharedReserveCu:DEFAULT_PAPER_POLICY.sharedReserveCu,maxBlocksPerRange:r.policy.maxBlocksPerRange,nominalBlockMs:r.policy.nominalBlockMs,
  retrospectiveScenarios:r.scenarios.map(({continuous:c,sampled:s})=>({intervalSeconds:c.intervalSeconds,nominalBlocksPerInterval:c.nominalBlocksPerInterval,plannedRangesPerInterval:c.plannedRangesPerInterval,continuousStudyCu:c.plannedCu,continuousWithReserveCu:c.requiredRemainingCu,sampledStudyCu:s.plannedCu,sampledWithReserveCu:s.requiredRemainingCu})),
  archivedShockRangeComparison:compareArchivedShockRangeCosts(a),
  coverageVerified:false,currentVerified:false,executable:false};
}

function projectReceiptDashboard(d,a,journal,s,stream,exact){
 const eq=(x,y)=>JSON.stringify(x)===JSON.stringify(y),safe=x=>x.currentVerified===false&&x.executable===false,notProof=x=>x.receiptRootProven===false&&x.providerCompletenessProven===false,
   pin=n=>RESEARCH_ARCHIVES.find(p=>p.name==='base-2026-12-31-v3-shock-'+n);
 requireEvidence(a.sourceType==='actual_historical_provider_receipt_identity'&&a.status==='observed_receipt_identity_only'&&a.failure===null&&safe(a)&&notProof(a)&&
  a.transactionBoundaryStateVerified===false&&a.declarationSHA256===pin('transaction-receipts-declaration.json').sha&&a.journalSHA256===pin('transaction-receipts-journal.jsonl.gz').rawSha&&eq(a.journal,journal)&&
  s.originalReceiptStatus===a.status&&safe(s)&&notProof(s)&&s.transactionRootProven===false&&s.sourceSHA256.receiptsRaw===pin('transaction-receipts-result.json.gz').rawSha&&
  s.sourceSHA256.journalRaw===a.journalSHA256&&s.sourceSHA256.exactJournalRaw===pin('exact-journal.jsonl.gz').rawSha&&a.requests===journal.length&&d.requests.length===journal.length&&
  journal.every((r,i)=>r.id===i+1&&r.method===d.requests[i].method&&r.role===d.requests[i].role&&eq(r.params,d.requests[i].params)&&Object.hasOwn(r,'result')&&!r.error));
 const gaps=journal.slice(1).map((r,i)=>Date.parse(r.startedAt)-Date.parse(journal[i].finishedAt));
 requireEvidence(gaps.every(g=>g>=520)&&a.startedAt===journal[0].startedAt&&Date.parse(a.finishedAt)>=Date.parse(journal.at(-1).finishedAt));
 const signed=w=>BigInt.asIntN(256,BigInt('0x'+w)),transferTopic='0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef',
  topicAddr=x=>{requireEvidence(/^0x0{24}[a-f0-9]{40}$/.test(x));return '0x'+x.slice(-40);};
 const rows=journal.filter(r=>r.role==='receipt'),seen=new Set(),blocks=[];let transferEvents=0,swapEvents=0,returnedLogs=0,matchingTransferClaims=0,supplementalMatches=0;
 for(const b of d.blocks){
  const bs=s.blocks.find(x=>x.anchorIndex===b.anchorIndex),head=b.head;
  const headers=[...journal,...exact.journal].filter(r=>['event_pre','event_post'].includes(r.role)&&r.result?.hash===head.hash);
  requireEvidence(bs&&safe(bs)&&notProof(bs)&&bs.transactionRootProven===false&&eq(bs.head,head)&&headers.length===4&&headers.every(r=>eq(r.result.transactions,headers[0].result.transactions)));
  const h=headers[0].result,reportedTransactions=h.transactions.length;
  requireEvidence(bs.reportedTransactionCount===reportedTransactions&&bs.matchingHeaderHashLists===headers.length);
  let checkedReceipts=0;
  for(const t of b.transactions){
   const r=rows.find(x=>x.result.transactionHash===t.hash),sr=s.rows.find(x=>x.transactionHash===t.hash&&x.anchorIndex===b.anchorIndex),ar=a.transactions.find(x=>x.transactionHash===t.hash&&x.anchorIndex===b.anchorIndex);
   requireEvidence(r&&sr&&ar&&!seen.has(t.hash)&&ar.status==='historical_provider_receipt_identity_matched'&&ar.observation.journalId===r.id&&ar.observation.receiptBloomMatched===true);
   seen.add(t.hash);const v=r.result;requireEvidence(v.status==='0x1'&&v.blockHash===head.hash&&BigInt(v.transactionIndex)===BigInt(t.index)&&h.transactions[Number(t.index)]===t.hash&&
    sr.status==='provider_reported_membership_and_bloom_consistent'&&sr.receiptBloomMatched===true&&sr.receiptBloomSubsetOfHeader===true&&sr.reportedTransactionIndexHashMatched===true&&
    safe(sr)&&notProof(sr)&&sr.transactionRootProven===false&&(BigInt(v.logsBloom)&~BigInt(h.logsBloom))===0n&&v.logs.length===3&&t.expectedScopedLogs.length===1);
   supplementalMatches++;checkedReceipts++;returnedLogs+=v.logs.length;
   const [out,input,swap]=v.logs,e=t.expectedScopedLogs[0],pool=stream.pools.find(p=>p.poolId===swap.address);
   requireEvidence(pool&&swap.address===e.address&&swap.data===e.data&&eq(swap.topics,e.topics)&&BigInt(swap.logIndex)===BigInt(e.logIndex)&&
    v.logs.every(l=>l.transactionHash===v.transactionHash&&l.transactionIndex===v.transactionIndex&&l.blockHash===v.blockHash&&l.blockNumber===v.blockNumber&&l.removed===false)&&
    BigInt(out.logIndex)+1n===BigInt(input.logIndex)&&BigInt(input.logIndex)+1n===BigInt(swap.logIndex));
   const words=swap.data.slice(2).match(/.{64}/g),amounts=words.slice(0,2).map(signed),tokens=[pool.token0,pool.token1];
   requireEvidence((amounts[0]>0n&&amounts[1]<0n)||(amounts[1]>0n&&amounts[0]<0n));
   const i=amounts[0]>0n?0:1,o=1-i;
   requireEvidence([out,input].every(l=>l.topics.length===3&&l.topics[0]===transferTopic&&/^0x[a-f0-9]{64}$/.test(l.data))&&
    out.address===tokens[o]&&input.address===tokens[i]&&topicAddr(out.topics[1])===pool.poolId&&topicAddr(input.topics[2])===pool.poolId&&topicAddr(out.topics[2])===topicAddr(swap.topics[2])&&
    topicAddr(out.topics[2])!==pool.poolId&&topicAddr(input.topics[1])!==pool.poolId&&BigInt(out.data)===-amounts[o]&&BigInt(input.data)===amounts[i]);
   transferEvents+=2;swapEvents++;matchingTransferClaims++;
  }
  requireEvidence(bs.checksMatched===checkedReceipts&&bs.observedScopedTransactions===checkedReceipts);
  blocks.push({blockNumber:head.number,reportedTransactions,checkedReceipts,matchingHeaderLists:headers.length});
 }
 requireEvidence(seen.size===rows.length&&seen.size===a.coverage.matched&&seen.size===a.coverage.planned&&d.plannedTransactions===seen.size&&
  s.coverage.plannedRows===seen.size&&s.coverage.retainedRows===seen.size&&s.coverage.matched===supplementalMatches&&s.coverage.mismatch===0&&s.coverage.withheld===0);
 return {asOfUtc:a.finishedAt,originReads:a.requests,elapsedMs:Date.parse(a.finishedAt)-Date.parse(a.startedAt),minObservedPaceMs:Math.min(...gaps),
  plannedReceipts:a.coverage.planned,matchedReceipts:seen.size,returnedLogs,transferEvents,swapEvents,matchingTransferClaims,supplementalMatches,
  reportedTransactionPositions:blocks.reduce((n,b)=>n+b.reportedTransactions,0),blocks,transactionRootProven:false,receiptRootProven:false,providerCompletenessProven:false,transactionBoundaryStateVerified:false,balanceChangesIndependentlyVerified:false,currentVerified:false,executable:false};
}

// Project the separately verified committed receipt proofs, not a new trie
// implementation. Match their sealed source headers, rows and prior samples.
function projectReceiptRootDashboard(d,m,a,journal,sampled,exact){
 const eq=(x,y)=>JSON.stringify(x)===JSON.stringify(y),pin=n=>RESEARCH_ARCHIVES.find(p=>p.name==='base-2026-12-31-v3-shock-receipt-root-'+n),
  safe=x=>x.transactionBodyRootVerified===false&&x.fullStateVerified===false&&x.intermediateStateVerified===false&&x.currentVerified===false&&x.executable===false;
 requireEvidence(m.planSHA256===pin('declaration.json').sha&&a.manifestSHA256===pin('runner-manifest.json').sha&&a.journalSHA256===pin('journal.jsonl.gz').rawSha&&eq(a.journal,journal)&&
  a.status==='observed'&&a.sourceType==='actual_historical_receipt_commitment_check'&&a.failure===null&&a.receiptContentsCommitted===true&&safe(a)&&a.providerCompletenessProven===false&&
  a.requests===a.plannedReads&&a.requests===journal.length&&m.rows.length===journal.length&&a.requests===m.bounds.maxOriginReads&&journal.every((r,i)=>r.id===i+1&&r.method===m.rows[i].method&&r.role===m.rows[i].role&&eq(r.params,m.rows[i].params)&&!r.error&&Object.hasOwn(r,'result')));
 const gaps=journal.slice(1).map((r,i)=>Date.parse(r.startedAt)-Date.parse(journal[i].finishedAt));
 requireEvidence(gaps.every(g=>g>=m.bounds.minimumObservedPaceMs)&&a.startedAt===journal[0].startedAt&&Date.parse(a.finishedAt)>=Date.parse(journal.at(-1).finishedAt));
 const blocks=[],seen=new Set(),receiptRows=[];
 for(const b of a.blocks){
  const da=d.anchors.find(x=>x.head.hash===b.head.hash),p=b.receiptProof,
   matching=journal.filter(r=>r.eventHash===b.head.hash),headers=matching.filter(r=>['pre_header','post_header'].includes(r.role)),
   rr=matching.find(r=>r.role==='receipts'),oldHeaders=exact.journal.filter(r=>['event_pre','event_post'].includes(r.role)&&r.result?.hash===b.head.hash),
   oldLogs=exact.journal.find(r=>r.role==='event_logs'&&r.eventHash===b.head.hash)?.result;
  requireEvidence(da&&p&&safe(p)&&safe(b)&&p.providerCompletenessProven===false&&b.providerCompletenessProven===false&&p.receiptContentsCommitted===true&&b.receiptContentsCommitted===true&&
   b.status==='receipt_root_and_scoped_content_matched'&&p.status===b.status&&b.canonicalRecheckMatched===true&&eq(da.head,b.head)&&!seen.has(b.head.hash)&&
   headers.length===2&&oldHeaders.length===2&&rr&&Array.isArray(rr.result)&&Array.isArray(oldLogs)&&rr.result.length===b.expectedReceiptCount&&
   [...headers,...oldHeaders].every(r=>r.result.hash===b.head.hash&&r.result.receiptsRoot===p.computedReceiptRoot&&r.result.receiptsRoot===da.receiptsRoot&&eq(r.result.transactions,headers[0].result.transactions)));
  seen.add(b.head.hash);
  const txs=headers[0].result.transactions,receipts=rr.result;
  requireEvidence(receipts.length===txs.length&&receipts.length===p.verifiedReceiptCount&&receipts.length===da.expectedReceiptCount&&receipts.every((r,i)=>r.transactionHash===txs[i]&&BigInt(r.transactionIndex)===BigInt(i)&&r.blockHash===b.head.hash&&Array.isArray(r.logs)));
  receiptRows.push(...receipts);
  const logs=receipts.flatMap(r=>r.logs),scoped=logs.filter(l=>d.scopeAddresses.includes(l.address)),deposits=receipts.filter(r=>r.type==='0x7e');
  const key=l=>JSON.stringify([l.address,l.blockHash,l.blockNumber,l.transactionHash,l.transactionIndex,l.logIndex,l.topics,l.data,l.removed]);
  requireEvidence(logs.length===p.verifiedLogCount&&deposits.length===p.depositCount&&scoped.length===p.verifiedScopedLogCount&&scoped.length===b.priorScopedLogCount&&
   scoped.length===oldLogs.length&&eq(scoped.map(key),oldLogs.map(key)));
  blocks.push({blockNumber:b.head.number,verifiedReceiptCount:receipts.length,verifiedLogCount:logs.length,depositCount:deposits.length,verifiedScopedLogCount:scoped.length});
 }
 const sum=k=>blocks.reduce((n,b)=>n+b[k],0),sampledReceipts=sampled.journal.filter(r=>r.role==='receipt').map(r=>r.result);
 const matchingSampledReceipts=sampledReceipts.filter(r=>receiptRows.some(x=>x.transactionHash===r.transactionHash&&eq(x,r))).length;
 requireEvidence(matchingSampledReceipts===sampledReceipts.length&&matchingSampledReceipts===sampled.coverage.matched&&blocks.length===a.completeBlocks&&sum('verifiedReceiptCount')===a.receiptCount&&sum('verifiedScopedLogCount')===a.scopedLogCount);
 return {asOfUtc:a.finishedAt,originReads:a.requests,readCap:m.bounds.maxOriginReads,elapsedMs:Date.parse(a.finishedAt)-Date.parse(a.startedAt),minObservedPaceMs:Math.min(...gaps),
  completeBlocks:blocks.length,verifiedReceiptCount:sum('verifiedReceiptCount'),verifiedLogCount:sum('verifiedLogCount'),depositCount:sum('depositCount'),verifiedScopedLogCount:sum('verifiedScopedLogCount'),
  matchingSampledReceipts,blocks,receiptContentsCommitted:true,transactionBodyRootVerified:false,fullStateVerified:false,intermediateStateVerified:false,providerCompletenessProven:false,currentVerified:false,executable:false};
}

function projectRangeParityDashboard(d,a,journal,stream,bytes){
 const eq=(x,y)=>JSON.stringify(x)===JSON.stringify(y),pin=n=>RESEARCH_ARCHIVES.find(p=>p.name==='base-2026-12-31-v3-shock-'+n),
  safe=x=>x.providerCompletenessProven===false&&x.headerConsensusIndependentlyVerified===false&&x.currentVerified===false&&x.transactionBoundaryStateVerified===false&&x.executable===false;
 requireEvidence(safe(d)&&safe(a)&&a.sourceType==='actual_historical_range_vs_archived_wss'&&a.status==='observed_returned_log_identity_parity'&&a.failure===null&&
  a.declarationSHA256===pin('range-parity-declaration.json').sha&&a.journalSHA256===pin('range-parity-journal.jsonl.gz').rawSha&&eq(a.journal,journal)&&
  d.sourceSeals.streamGzip===pin('stream-result.json.gz').sha&&d.sourceSeals.streamRaw===pin('stream-result.json.gz').rawSha&&a.requests===journal.length&&a.requests===d.bounds.maximumReads&&
  d.requests.length===journal.length&&journal.every((r,i)=>r.id===i+1&&r.method===d.requests[i].method&&r.role===d.requests[i].role&&eq(r.params,d.requests[i].params)&&!r.error&&Object.hasOwn(r,'result')));
 const gaps=journal.slice(1).map((r,i)=>Date.parse(r.startedAt)-Date.parse(journal[i].finishedAt));
 requireEvidence(gaps.every(g=>g>=d.bounds.minimumObservedPaceMs)&&a.startedAt===journal[0].startedAt&&Date.parse(a.finishedAt)>=Date.parse(journal.at(-1).finishedAt));
 const notifications=stream.journal.map(r=>JSON.parse(r.raw)).filter(r=>r.method==='eth_subscription').map(r=>r.params.result),
  heads=notifications.filter(r=>Object.hasOwn(r,'parentHash')).map(h=>({number:String(BigInt(h.number)),hash:h.hash,parentHash:h.parentHash,timestampSeconds:Number(BigInt(h.timestamp))})),
  wssLogs=notifications.filter(r=>Object.hasOwn(r,'logIndex')),scope=new Set(d.addresses),declaredHeads=d.ranges.flatMap(r=>r.heads);
 requireEvidence(eq(heads,declaredHeads)&&scope.size===d.addresses.length&&heads.slice(1).every((h,i)=>BigInt(h.number)===BigInt(heads[i].number)+1n&&h.parentHash===heads[i].hash)&&
  eq(heads[0],d.first)&&eq(heads.at(-1),d.last)&&a.canonicalEndpointsMatched===true);
 const endpoints=journal.filter(r=>r.method==='eth_getBlockByNumber');
 requireEvidence(endpoints.length===4&&endpoints.every(r=>{const h=r.role.startsWith('first')?d.first:d.last;return r.result.hash===h.hash&&BigInt(r.result.number)===BigInt(h.number)&&r.result.parentHash===h.parentHash;}));
 const ranges=journal.filter(r=>r.role==='range'),rangeLogs=[];
 requireEvidence(ranges.length===d.ranges.length&&ranges.length===d.bounds.ranges&&d.bounds.rangeBlocks===10);
 for(const [i,r] of ranges.entries()){
  const spec=d.ranges[i],params=r.params[0],hs=new Map(spec.heads.map(h=>[h.hash,h.number]));
  requireEvidence(r.method==='eth_getLogs'&&r.rangeIndex===i&&spec.heads.length<=d.bounds.rangeBlocks&&spec.heads.length===Number(BigInt(spec.toBlock)-BigInt(spec.fromBlock)+1n)&&
   BigInt(params.fromBlock)===BigInt(spec.fromBlock)&&BigInt(params.toBlock)===BigInt(spec.toBlock)&&eq(params.address,d.addresses)&&Array.isArray(r.result)&&
   r.result.every(l=>scope.has(l.address)&&hs.get(l.blockHash)===String(BigInt(l.blockNumber))&&l.removed===false));
  rangeLogs.push(...r.result);
 }
 const logKey=l=>JSON.stringify([l.blockHash,String(BigInt(l.blockNumber)),l.transactionHash,String(BigInt(l.transactionIndex)),String(BigInt(l.logIndex)),l.address,l.topics,l.data,l.removed]),
  wssKeys=wssLogs.map(logKey),rangeKeys=rangeLogs.map(logKey),uniqueWss=new Set(wssKeys),uniqueRange=new Set(rangeKeys);
 requireEvidence(uniqueWss.size===wssKeys.length&&uniqueRange.size===rangeKeys.length&&eq([...uniqueWss].sort(),[...uniqueRange].sort()));
 let matchingEmptyBlocks=0,comparedPoolBlockCells=0,matchingLogs=0;
 requireEvidence(a.blocks.length===heads.length);
 for(const [i,b] of a.blocks.entries()){
  const h=heads[i],w=wssLogs.filter(l=>l.blockHash===h.hash),r=rangeLogs.filter(l=>l.blockHash===h.hash);
  requireEvidence(eq(b.head,h)&&b.streamCount===w.length&&b.rangeCount===r.length&&b.matched===w.length&&eq(b.missing,[])&&eq(b.additional,[])&&eq(b.conflicts,[])&&
   b.cells.length===scope.size&&eq(b.cells.map(c=>c.address),d.addresses));
  for(const c of b.cells){
   requireEvidence(c.streamCount===w.filter(l=>l.address===c.address).length&&c.rangeCount===r.filter(l=>l.address===c.address).length&&c.conflicts===0&&c.missing===0&&c.additional===0);comparedPoolBlockCells++;
  }
  if(w.length===0)matchingEmptyBlocks++;matchingLogs+=w.length;
 }
 const c=a.coverage,methodCuEstimate=ranges.length*BILLING_ASSUMPTIONS.methodCu.eth_getLogs+endpoints.length*BILLING_ASSUMPTIONS.methodCu.eth_getBlockByNumber,
  b=projectBudgetDashboard(bytes).archivedShockRangeComparison;
 requireEvidence(c.plannedBlocks===heads.length&&c.comparedBlocks===heads.length&&c.validRangeResponseBlocks===heads.length&&c.plannedPoolBlockCells===comparedPoolBlockCells&&
  c.comparedPoolBlockCells===comparedPoolBlockCells&&c.withheldBlocks===0&&c.archivedWssLogs===wssLogs.length&&c.rangeReturnedLogs===rangeLogs.length&&c.matchingLogs===matchingLogs&&
  c.wssOnly===0&&c.rangeOnly===0&&c.conflicts===0&&c.matchingEmptyBlocks===matchingEmptyBlocks&&c.differentBlocks===0&&
  methodCuEstimate===a.originMethodCUProxy&&methodCuEstimate===d.costProxy.fullMethodCU&&methodCuEstimate===b.estimatedCu&&d.costProxy.wssNotificationCUHundredths+d.costProxy.wssControlCU*100===b.wssEstimatedCentiCu);
 return {asOfUtc:a.finishedAt,originReads:a.requests,readCap:d.bounds.maximumReads,elapsedMs:Date.parse(a.finishedAt)-Date.parse(a.startedAt),minObservedPaceMs:Math.min(...gaps),
  rangeCalls:ranges.length,maxBlocksPerRange:d.bounds.rangeBlocks,scopedPools:scope.size,comparedBlocks:heads.length,comparedPoolBlockCells,withheldBlocks:c.withheldBlocks,
  archivedWssLogs:wssLogs.length,rangeReturnedLogs:rangeLogs.length,matchingLogs,wssOnly:c.wssOnly,rangeOnly:c.rangeOnly,conflicts:c.conflicts,matchingEmptyBlocks,methodCuEstimate,wssEstimatedCentiCu:b.wssEstimatedCentiCu,
  canonicalEndpointsMatched:true,providerCompletenessProven:false,headerConsensusIndependentlyVerified:false,transactionBoundaryStateVerified:false,currentVerified:false,executable:false};
}

// Only sanitized historical observations from immutable archived bytes; no acquisition code.
function projectCurveNgDashboard(d,m,a,journal,c,s){
 const eq=(x,y)=>JSON.stringify(x)===JSON.stringify(y),pin=n=>RESEARCH_ARCHIVES.find(p=>p.name==='base-2026-12-31-curve-ng-'+n),safe=x=>x.currentVerified===false&&x.executable===false&&x.quoteAttempted===false;
 requireEvidence(safe(d)&&safe(m)&&safe(a)&&safe(c)&&safe(s)&&a.sourceType==='historical_exact_hash_reserve_configuration_observation'&&a.status==='observed_reserve_configuration_only'&&a.reserveObservationOnly===true&&a.canonicalRecheckMatched===true&&a.failure===null&&a.stopReason===null&&a.sourceBytecodeEquivalent===false&&a.reservesVerified===false&&a.consumedInputVerified===false&&a.actualProviderCompletenessProven===false&&a.candidateEligible===false&&
  eq(a.head,d.head)&&eq(a.head,m.head)&&eq(a.head,c.head)&&eq(a.head,s.head)&&a.declarationSHA256===pin('stage-b2-runner-declaration.json').sha&&m.planSHA256===pin('stage-b2-declaration.json').sha&&eq(m.b1Pins,d.b1Pins)&&c.sourcePins.result===pin('stage-b2-result.json.gz').sha&&c.sourcePins.journal===pin('stage-b2-journal.jsonl.gz').sha&&
  eq(a.journal,journal)&&m.schedule.length===d.schedule.length&&eq(m.schedule,d.schedule)&&a.requests===journal.length&&journal.length===m.limits.maxOriginReads&&journal.every((r,i)=>r.id===i+1&&r.method===m.schedule[i].method&&eq(r.params,m.schedule[i].params)&&!r.error&&Object.hasOwn(r,'result')));
 const gaps=journal.slice(1).map((r,i)=>Date.parse(r.startedAt)-Date.parse(journal[i].finishedAt));requireEvidence(gaps.every(g=>g>=m.limits.minPaceMs)&&journal[0].result==='0x2105'&&journal[1].result.hash===a.head.hash&&journal.at(-1).result.hash===a.head.hash&&journal[1].result.number===journal.at(-1).result.number);
 const tokens=new Map(d.tokens.map(t=>[t.address,t.symbol])),slots=d.slots,scheduled=a.rows.filter(r=>r.scheduled===true),excluded=a.rows.filter(r=>r.scheduled===false);
 requireEvidence(slots.length===a.rows.length&&slots.length===8&&scheduled.length===4&&excluded.length===4&&a.rows.every((r,i)=>r.poolAddress===slots[i].poolAddress&&r.pair===slots[i].pair&&r.index===slots[i].index&&r.scheduled===slots[i].scheduled&&r.sourceBytecodeEquivalent===false&&r.reservesVerified===false&&r.consumedInputVerified===false&&r.quoteAttempted===false&&r.candidateEligible===false&&r.executable===false&&eq(r.tokenOrder,slots[i].tokenOrder)&&eq(r.decimals,['6','6']))&&excluded.every(r=>r.pair==='USDC/EURC'&&r.status==='withheld_nonstandard_asset_type'&&r.receiptIds.length===0&&eq(r.values,{})));
 const words=(value,n)=>{requireEvidence(typeof value==='string'&&new RegExp('^0x[0-9a-f]{'+(64*n)+'}$','i').test(value));return value.slice(2).match(/.{64}/g).map(w=>String(BigInt('0x'+w)));},pair=x=>Array.isArray(x)&&x.length===2&&x.every(uint),sourceRows=s.records;
 requireEvidence(Array.isArray(sourceRows)&&sourceRows.length===4&&s.coverage.plannedPools===4&&s.coverage.verifierRawRuntimeMatches===4&&s.coverage.officialExactSourceByteMatches===0&&s.sourceBytecodeEquivalence===false&&s.independentCompilerRebuild===false&&s.effectiveFeeVerified===false&&s.consumedInputVerified===false&&s.stageB1ResultGzipSHA256===m.b1Pins.result&&s.stageB1JournalGzipSHA256===m.b1Pins.journal);
 let accountingMatches=0,zeroBalancePools=0,conditionalCapRows=0,withheldCapRows=0,belowInputQuantityRows=0;const capKeys=new Set(),pools=[];
 requireEvidence(c.sourceBytecodeEquivalent===false&&c.usableLiquidityInferred===null&&c.amountOutQuoted===null&&c.profit===null&&c.candidateEligible===false&&Array.isArray(c.rows)&&c.rows.length===32);
 for(const r of a.rows){
  const caps=c.rows.filter(x=>x.poolAddress===r.poolAddress);requireEvidence(caps.length===4&&caps.every(x=>x.pair===r.pair&&x.index===r.index&&x.inputDecimals===6&&x.outputDecimals===6&&safe(x)&&x.sourceBytecodeEquivalent===false&&x.usableLiquidityInferred===null&&x.amountOutQuoted===null&&x.profit===null&&x.candidateEligible===false&&x.sameTokenOrEconomicComparison!==true));
  for(const x of caps){const k=JSON.stringify([x.poolAddress,x.direction,x.inputUnits]);requireEvidence(!capKeys.has(k)&&[0,1].includes(x.direction)&&['10000000','1000000000'].includes(x.inputUnits));capKeys.add(k);}
  if(!r.scheduled){requireEvidence(caps.every(x=>x.nominalOutputHoldingCapUnits===null&&x.status==='withheld_holding_unknown_or_scope'));withheldCapRows+=caps.length;continue;}
  const v=r.values,slot=slots.find(x=>x.poolAddress===r.poolAddress),order=r.tokenOrder.map(t=>tokens.get(t));
  requireEvidence(r.status==='reserve_configuration_getters_observed_requires_source_review'&&r.pair==='USDC/USDbC'&&eq([...order].sort(),['USDC','USDbC'])&&eq(r.assetTypes,['0','0'])&&v.runtimeKeccak256===r.priorPoolRuntimeKeccak256&&slot.priorPoolRuntimeKeccak256===r.priorPoolRuntimeKeccak256&&pair(v['get_balances()'])&&pair(v.factoryBalances)&&pair(v.factoryAdminBalances)&&pair(v.tokenHoldings)&&pair(v.factoryFees)&&pair(v['stored_rates()'])&&uint(v['A_precise()'])&&uint(v['fee()'])&&uint(v['admin_fee()'])&&uint(v['offpeg_fee_multiplier()'])&&eq(v['get_balances()'],v.factoryBalances)&&eq(v.factoryFees,[v['fee()'],v['admin_fee()']])&&v['stored_rates()'].every(x=>x==='1000000000000000000000000000000'));
  const actual=m.schedule.map((s,i)=>({s,r:journal[i]})).filter(x=>x.s.row===r.index);requireEvidence(actual.length===15&&eq(actual.map(x=>x.r.id),r.receiptIds));
  for(const f of ['A_precise()','fee()','admin_fee()','offpeg_fee_multiplier()'])requireEvidence(words(actual.find(x=>x.s.fn===f).r.result,1)[0]===v[f]);
  for(const [f,k] of [['get_balances()','get_balances()'],['stored_rates()','stored_rates()'],['get_balances(address)','factoryBalances'],['get_admin_balances(address)','factoryAdminBalances']]){const w=words(actual.find(x=>x.s.fn===f).r.result,4);requireEvidence(w[0]==='32'&&w[1]==='2'&&eq(w.slice(2),v[k]));}
  requireEvidence(eq(words(actual.find(x=>x.s.fn==='get_fees(address)').r.result,2),v.factoryFees)&&eq(actual.filter(x=>x.s.role==='token_holding_observation').map(x=>words(x.r.result,1)[0]),v.tokenHoldings));
  requireEvidence(r.accounting.length===2);for(const [i,z] of r.accounting.entries()){const sum=String(BigInt(v.factoryBalances[i])+BigInt(v.factoryAdminBalances[i]));requireEvidence(z.coin===r.tokenOrder[i]&&z.reportedPoolBalance===v.factoryBalances[i]&&z.reportedAdminBalance===v.factoryAdminBalances[i]&&z.observedTokenHolding===v.tokenHoldings[i]&&z.reportedAccountedSum===sum&&sum===v.tokenHoldings[i]&&z.observedMinusReportedAccounted==='0'&&z.classification==='observed_equal'&&z.usableLiquidityInferred===null);accountingMatches++;}
  const zero=v.factoryBalances.every(x=>x==='0');requireEvidence(r.zeroPoolBalanceObserved===zero);if(zero)zeroBalancePools++;
  const src=sourceRows.find(x=>x.poolAddress===r.poolAddress);requireEvidence(src&&sourceRows.length===4&&src.stageB1RuntimeKeccak256===r.priorPoolRuntimeKeccak256&&src.transformation?.instantiatedEqualsVerifierStored===true&&src.transformation?.verifierStoredEqualsStageB1Raw===true&&src.verifiedSource?.officialExactByteMatch===false&&src.sourceBytecodeEquivalence===false&&src.independentCompilerRebuild===false);
  for(const x of caps){const out=r.tokenOrder.indexOf(x.tokenOut);requireEvidence(out>=0&&r.tokenOrder.includes(x.tokenIn)&&x.tokenIn!==x.tokenOut&&x.status==='conditional_nominal_output_holding_cap'&&x.nominalOutputHoldingCapUnits===v.tokenHoldings[out]&&x.nominalOutputCapBelowInputQuantity===(BigInt(x.nominalOutputHoldingCapUnits)<BigInt(x.inputUnits))&&x.sameTokenOrEconomicComparison===false);conditionalCapRows++;if(x.nominalOutputCapBelowInputQuantity===true)belowInputQuantityRows++;}
  pools.push({index:r.index,tokenOrder:order,poolBalanceUnits:v.factoryBalances,adminBalanceUnits:v.factoryAdminBalances,tokenHoldingUnits:v.tokenHoldings,aPrecise:v['A_precise()'],nominalOutputCapUsdcToUsdbcUnits:v.tokenHoldings[order.indexOf('USDbC')],nominalOutputCapUsdbcToUsdcUnits:v.tokenHoldings[order.indexOf('USDC')]});
 }
 requireEvidence(capKeys.size===c.rows.length&&eq(c.counts,{planned:32,conditionalHoldingCaps:conditionalCapRows,withheld:withheldCapRows,capBelowInputQuantity:belowInputQuantityRows}));
 return {asOfUtc:journal.at(-1).finishedAt,blockNumber:a.head.number,originReads:a.requests,elapsedMs:Date.parse(journal.at(-1).finishedAt)-Date.parse(journal[0].startedAt),minObservedPaceMs:Math.min(...gaps),registrySlots:slots.length,scheduledPools:scheduled.length,excludedPools:excluded.length,accountingMatches,zeroBalancePools,capRows:c.rows.length,conditionalCapRows,withheldCapRows,belowInputQuantityRows,sourceRuntimeMatches:s.coverage.verifierRawRuntimeMatches,sourceExactByteMatches:s.coverage.officialExactSourceByteMatches,pools,sourceBytecodeEquivalent:false,reservesVerified:false,consumedInputVerified:false,quoteAttempted:false,usableLiquidityInferred:null,profit:null,currentVerified:false,executable:false};
}

function projectShockSpotEndpointDashboard(d,s,m,a,journal,receiptRoot,direct){
 const eq=(x,y)=>JSON.stringify(x)===JSON.stringify(y),pin=n=>RESEARCH_ARCHIVES.find(p=>p.name==='base-2026-12-31-v3-shock-'+n),flags=['sourceBytecodeEquivalence','writerInvariantVerified','transactionBodyRootVerified','fullStateVerified','intermediateStateVerified','currentVerified','candidateEligible','executable'],safe=x=>flags.every(k=>x[k]===false);
 requireEvidence(safe(d)&&safe(m)&&safe(a)&&a.sourceType==='actual_exact_hash_historical_spot_endpoint_observation'&&a.status==='observed'&&a.failure===null&&a.conditionalOnly===true&&a.actualCommonBoundaryRows===0&&d.actualCommonBoundaryRows===0&&m.actualCommonBoundaryRows===0&&m.networkAuthorized===false&&m.pins.proposalSHA256===pin('spot-boundary-proposal.json').sha&&m.pins.publicProvenanceSHA256===pin('sourcify-provenance.json').sha&&a.manifestSHA256===pin('spot-endpoint-manifest.json').sha&&a.journalSHA256===pin('spot-endpoint-journal.jsonl.gz').rawSha&&eq(a.journal,journal)&&eq(m.rows,d.rows)&&eq(m.heads,d.heads)&&eq(m.events,d.events)&&eq(m.pools,d.pools)&&a.requests===journal.length&&journal.length===m.bounds.maxOriginReads&&m.rows.length===journal.length&&journal.every((r,i)=>r.id===i+1&&r.method===m.rows[i].method&&r.role===m.rows[i].role&&eq(r.params,m.rows[i].params)&&!r.error&&Object.hasOwn(r,'result')));
 const gaps=journal.slice(1).map((r,i)=>Date.parse(r.startedAt)-Date.parse(journal[i].finishedAt));requireEvidence(gaps.every(g=>g>=m.bounds.minimumObservedPaceMs)&&Date.parse(a.startedAt)<=Date.parse(journal[0].startedAt)&&Date.parse(a.finishedAt)>=Date.parse(journal.at(-1).finishedAt)&&journal[0].result==='0x2105');
 requireEvidence(s.coverage.historicalCodeReceiptMatches===m.sourceProvenance.storedCompilationRuntimeHistoricalMatches&&s.coverage.publicExactMatches===m.sourceProvenance.publicExactMatches&&s.coverage.transformedRuntimeMatches===4&&s.coverage.metadataMainSourceHashMatches===4&&s.sourceBytecodeEquivalence===false&&s.writerInvariantVerified===false&&m.sourceProvenance.independentCompilerReproduction===false&&s.pools.length===4&&s.pools.every(x=>m.pools.some(p=>p.poolId===x.poolId&&p.poolRuntimeKeccak256===x.runtimeKeccak256)&&x.storedCompilationRuntimeMatchesHistoricalBytes===true&&x.historicalCodeReceiptIds.length===4&&x.exactMatch===false&&x.sourceBytecodeEquivalence===false&&x.writerInvariantVerified===false)&&receiptRoot.receiptContentsCommitted===true&&receiptRoot.intermediateStateVerified===false&&direct.sourceBytecodeEquivalence===false);
 const words=(v,n)=>{requireEvidence(typeof v==='string'&&new RegExp('^0x[0-9a-f]{'+(64*n)+'}$','i').test(v));return v.slice(2).match(/.{64}/g).map(w=>BigInt('0x'+w));};
 requireEvidence(a.blocks.length===4&&m.heads.length===4&&m.pools.length===4&&m.events.length===5);let observed=0;
 for(const [i,b] of a.blocks.entries()){
  const h=m.heads[i],dh=direct.blocks.find(x=>x.head.hash===h.head.hash),rs=journal.filter(r=>r.headHash===h.head.hash),headers=rs.filter(r=>['pre_header','post_header'].includes(r.role));
  const prior=direct.journal.filter(r=>r.headNumber===h.head.number||r.headHash===h.head.hash).filter(r=>['pre_header','post_header'].includes(r.role));
  requireEvidence(eq(b.head,h.head)&&b.anchorIndex===h.anchorIndex&&b.phase===h.phase&&b.status==='observed'&&b.canonicalRecheckMatched===true&&dh?.canonicalRecheckMatched===true&&eq(h.priorIdentityReceiptIds,dh.identityReceipts.filter(r=>['pool_runtime','registration','precision','pool_identity','factory_runtime'].includes(r.role)).map(r=>r.id))&&headers.length===2&&prior.length===2&&[...headers,...prior].every(r=>r.result.hash===h.head.hash&&r.result.parentHash===h.head.parentHash&&BigInt(r.result.number)===BigInt(h.head.number)&&BigInt(r.result.timestamp)===BigInt(h.head.timestampSeconds))&&b.entries.length===4);
  for(const [j,e] of b.entries.entries()){
   const p=m.pools[j],sl=rs.find(r=>r.id===e.slot0ReceiptJournalId),l=rs.find(r=>r.id===e.liquidityReceiptJournalId),w=words(sl?.result,7),lw=words(l?.result,1);requireEvidence(safe(e)&&e.status==='observed'&&e.poolId===p.poolId&&e.venue===p.venue&&e.feePips===p.feePips&&sl.role==='slot0'&&l.role==='liquidity'&&sl.poolId===e.poolId&&l.poolId===e.poolId&&w[6]===1n&&w[0]>0n&&w[0]<1n<<160n&&w[1]===BigInt.asUintN(256,BigInt.asIntN(24,w[1]))&&lw[0]<1n<<128n&&e.sqrtPriceX96===String(w[0])&&e.tick===Number(BigInt.asIntN(24,w[1]))&&e.liquidity===String(lw[0])&&uint(e.sqrtPriceX96)&&uint(e.liquidity)&&Number.isSafeInteger(e.tick));observed++;
  }
 }
 const committedLogs=receiptRoot.journal.filter(r=>r.role==='receipts').flatMap(r=>r.result.flatMap(t=>t.logs));
 for(const e of m.events){const l=committedLogs.find(l=>l.blockHash===e.blockHash&&l.address===e.poolId&&BigInt(l.logIndex)===BigInt(e.logIndex)),w=words(l?.data,e.venue==='pancakeswap-v3'?7:5);requireEvidence(l&&BigInt(l.transactionIndex)===BigInt(e.transactionIndex)&&e.terminalEventSqrtPriceX96===String(w[2])&&e.terminalEventLiquidity===String(w[3])&&e.terminalEventTick===Number(BigInt.asIntN(24,w[4]))&&e.intermediateStateVerified===false);}
 let activeTerminalMatches=0,activeTerminalMismatches=0,silentEndpointEqual=0,silentEndpointDiffer=0,withheldComparisons=0;const comparisons=[],fields=x=>({sqrtPriceX96:x.sqrtPriceX96,tick:x.tick,liquidity:x.liquidity});requireEvidence(a.pairs.length===8);
 for(const [i,p] of a.pairs.entries()){
  const anchor=Math.floor(i/4),pool=m.pools[i%4],pb=a.blocks[anchor*2],eb=a.blocks[anchor*2+1],po=pb.entries[i%4],eo=eb.entries[i%4],ev=m.events.filter(x=>x.blockHash===eb.head.hash&&x.poolId===pool.poolId),last=ev.at(-1),kind=ev.length?'explicit_terminal_swap_vs_independent_event_endpoint':'silent_pool_independent_parent_end_comparison';requireEvidence(safe(p)&&p.conditionalOnly===true&&p.carryForwardAllowed===false&&p.anchorIndex===anchor&&p.poolId===pool.poolId&&p.venue===pool.venue&&p.feePips===pool.feePips&&p.kind===kind&&p.eventCount===ev.length&&eq(p.parentHead,pb.head)&&eq(p.eventHead,eb.head)&&eq(fields(p.parentObservation),fields(po))&&eq(fields(p.eventObservation),fields(eo))&&p.parentObservation.slot0ReceiptJournalId===po.slot0ReceiptJournalId&&p.parentObservation.liquidityReceiptJournalId===po.liquidityReceiptJournalId&&p.eventObservation.slot0ReceiptJournalId===eo.slot0ReceiptJournalId&&p.eventObservation.liquidityReceiptJournalId===eo.liquidityReceiptJournalId);
  const left=last?{sqrtPriceX96:last.terminalEventSqrtPriceX96,tick:last.terminalEventTick,liquidity:last.terminalEventLiquidity}:fields(po),right=fields(eo),matched=Object.fromEntries(Object.keys(right).map(k=>[k,left[k]===right[k]])),all=Object.values(matched).every(Boolean);requireEvidence(eq(matched,p.fieldComparison));if(last){requireEvidence(eq(fields(p.terminalEvent),left)&&p.terminalEvent.logIndex===last.logIndex&&p.terminalEvent.transactionIndex===last.transactionIndex);if(all){requireEvidence(p.status==='terminal_event_fields_match_endpoint');activeTerminalMatches++;}else{requireEvidence(p.status==='terminal_event_field_mismatch');activeTerminalMismatches++;}}else{requireEvidence(!Object.hasOwn(p,'terminalEvent'));if(all){requireEvidence(p.status==='silent_endpoint_values_equal_only');silentEndpointEqual++;}else{requireEvidence(p.status==='silent_endpoint_values_differ');silentEndpointDiffer++;}}
  comparisons.push({anchorIndex:anchor,venue:p.venue,feePips:p.feePips,status:p.status,parentHead:pb.head.number,eventHead:eb.head.number,parentTick:po.tick,eventTick:eo.tick,parentSqrtPriceX96:po.sqrtPriceX96,eventSqrtPriceX96:eo.sqrtPriceX96,parentLiquidity:po.liquidity,eventLiquidity:eo.liquidity});
 }
 const c=a.coverage;requireEvidence(c.plannedPoolHeadRows===16&&c.observedPoolHeadRows===observed&&c.withheldPoolHeadRows===16-observed&&c.plannedGetterReads===32&&c.actualGetterReads===journal.filter(r=>r.role==='slot0'||r.role==='liquidity').length&&c.completeHeads===4&&c.plannedComparisons===comparisons.length&&c.activeTerminalMatches===activeTerminalMatches&&c.activeTerminalMismatches===activeTerminalMismatches&&c.silentEndpointEqual===silentEndpointEqual&&c.silentEndpointDiffer===silentEndpointDiffer&&c.withheldComparisons===withheldComparisons);
 return {asOfUtc:a.finishedAt,originReads:a.requests,readCap:m.bounds.maxOriginReads,elapsedMs:Date.parse(a.finishedAt)-Date.parse(a.startedAt),minObservedPaceMs:Math.min(...gaps),completeHeads:c.completeHeads,observedPoolHeadRows:observed,plannedPoolHeadRows:c.plannedPoolHeadRows,actualGetterReads:c.actualGetterReads,activeTerminalMatches,silentEndpointEqual,activeTerminalMismatches,silentEndpointDiffer,withheldComparisons,sourceRuntimeMatches:s.coverage.historicalCodeReceiptMatches,publicExactMatches:s.coverage.publicExactMatches,actualCommonBoundaryRows:0,conditionalOnly:true,sourceBytecodeEquivalence:false,writerInvariantVerified:false,intermediateStateVerified:false,currentVerified:false,executable:false,comparisons};
}

function projectFlowScreenDashboard(d,a,journal){
 const eq=(x,y)=>JSON.stringify(x)===JSON.stringify(y),pin=n=>RESEARCH_ARCHIVES.find(p=>p.name===n),prefix='base-2026-12-31-v3-flow-stratified-spot-',falseFlags=['currentVerified','candidateEligible','executable'],safe=x=>falseFlags.every(k=>x[k]===false);
 requireEvidence(safe(d)&&safe(a)&&d.networkAuthorized===false&&d.sourceBytecodeEquivalent===false&&a.sourceBytecodeEquivalent===false&&a.providerCompletenessProven===false&&a.independentDirectGetterParityAtNewHeads===false&&a.exactQuoteAttempted===false&&a.transactionBoundaryStateVerified===false&&a.sourceType==='actual_historical_aggregate_spot_liquidity'&&a.status==='observed_aggregate_spot_liquidity_only'&&a.failure===null&&d.loanAvailability==='unknown'&&d.actualExecutionGasUsdcUnits===null&&a.declarationSHA256===pin(prefix+'declaration.json').sha&&a.journalSHA256===pin(prefix+'journal.jsonl.gz').rawSha&&eq(a.journal,journal));
 const prior=[['stream','v3-shock-stream-result.json.gz'],['range','v3-shock-range-parity-result.json.gz'],['rangeJournal','v3-shock-range-parity-journal.jsonl.gz'],['direct','v3-shock-direct-result.json.gz'],['directJournal','v3-shock-direct-journal.jsonl.gz'],['temporal','v3-temporal-spot-aggregate-result.json.gz']];
 for(const [k,n] of prior){const p=pin('base-2026-12-31-'+n);requireEvidence(p&&d.sourcePins[k+'Gzip']===p.sha&&d.sourcePins[k+'Raw']===p.rawSha);}
 for(const [k,n] of [['rangeDeclaration','v3-shock-range-parity-declaration.json'],['directManifest','v3-shock-direct-manifest.json'],['temporalDeclaration','v3-temporal-spot-aggregate-declaration.json']])requireEvidence(d.sourcePins[k]===pin('base-2026-12-31-'+n).sha);
 requireEvidence(a.requests===journal.length&&journal.length===d.bounds.maxOriginReads&&journal.length===d.requests.length&&journal.every((r,i)=>r.id===i+1&&r.id===d.requests[i].id&&r.method===d.requests[i].method&&r.role===d.requests[i].role&&eq(r.params,d.requests[i].params)&&r.headHash===(d.requests[i].head?.hash??null)&&!r.error&&Object.hasOwn(r,'result'))&&journal[0].result==='0x2105');
 const gaps=journal.slice(1).map((r,i)=>Date.parse(r.startedAt)-Date.parse(journal[i].finishedAt));requireEvidence(gaps.every(g=>g>=d.bounds.minimumObservedPaceMs)&&Date.parse(a.startedAt)<=Date.parse(journal[0].startedAt)&&Date.parse(a.finishedAt)>=Date.parse(journal.at(-1).finishedAt));
 const f=d.flowSelection,eligible=f.candidates.filter(x=>!x.priorQuoteExcluded),excluded=f.candidates.filter(x=>x.priorQuoteExcluded),strata=f.strata.filter(x=>x.winner!==null),largestWeth=eligible.filter(x=>x.pair==='WETH').reduce((best,x)=>{const n=BigInt(x.signedNativeUsdcDeltaUnits),abs=n<0n?-n:n;return abs>best?abs:best;},0n);
 requireEvidence(f.sourceSwaps===f.candidates.length&&f.sourceSwaps+f.otherEvents===f.sourceLogs&&f.priorQuoteExcludedSwaps===excluded.length&&f.eligibleSwaps===eligible.length&&f.laterPartitionIsNotBlindHoldout===true&&f.strata.length===16&&strata.length===8&&a.blocks.length===d.blocks.length&&a.blocks.length===new Set(strata.map(x=>x.winner.blockHash)).size&&strata.every(x=>eligible.some(y=>eq(x.winner,y))&&d.blocks.some(b=>b.head.hash===x.winner.blockHash)&&x.rankedCandidateIds[0]===x.winner.blockHash+'|'+x.winner.logIndex));
 const c={plannedRows:0,plannedPoolHeads:0,plannedSubcalls:0,completeHeads:0,observedPoolHeads:0,grossNonpositiveCeilings:0,referenceFeeNonpositiveCeilings:0,assumedReserveNonpositiveCeilings:0,inconclusiveCeilings:0,withheldRows:0};let cbBtcInconclusiveCeilings=0;
 for(const [i,b] of a.blocks.entries()){
  const plan=d.blocks[i],rs=journal.filter(r=>r.headHash===b.head.hash),headers=rs.filter(r=>['pre_header','post_header'].includes(r.role)),logs=rs.find(r=>r.role==='exact_logs');
  requireEvidence(eq(b.head,plan.head)&&b.status==='historical_aggregate_spot_liquidity_observed'&&b.canonicalRecheckMatched===true&&headers.length===2&&headers.every(r=>r.result.hash===b.head.hash&&r.result.parentHash===b.head.parentHash&&BigInt(r.result.number)===BigInt(b.head.number)&&BigInt(r.result.timestamp)===BigInt(b.head.timestampSeconds))&&eq(b.headerIds,headers.map(r=>r.id))&&logs.id===b.exactLogJournalId&&Array.isArray(logs.result)&&logs.result.length===plan.expectedScopedLogCount&&b.observation.pools.length===plan.pools.length&&b.subs.length===plan.chunks.flat().length&&b.rows.length===plan.rows.length);
  const premium=b.observation.premiumReferenceBps;requireEvidence(premium==='5'&&d.gasReserveUsdcUnits==='50000');c.completeHeads++;c.plannedPoolHeads+=plan.pools.length;c.observedPoolHeads+=b.observation.pools.length;c.plannedSubcalls+=b.subs.length;c.plannedRows+=plan.rows.length;
  for(const [j,s] of b.subs.entries()){
   const expected=plan.chunks.flat()[j],receipt=rs.find(r=>r.id===s.originJournalId);requireEvidence(eq([s.target,s.fn,s.poolId,s.callData,s.gasLimit],[expected.target,expected.fn,expected.poolId,expected.callData,expected.gasLimit])&&receipt?.role==='aggregate'&&/^0x[0-9a-f]*$/i.test(s.rawResult));
  }
  for(const [j,r] of b.rows.entries()){
   const p=plan.rows[j];requireEvidence(eq([r.pair,r.principalUnits,r.poolIds,r.tokenOrder],[p.pair,p.principalUnits,p.poolIds,p.tokenOrder])&&safe(r)&&r.exactQuoteAttempted===false&&r.loanAvailability==='unknown'&&r.actualExecutionGasUsdcUnits===null&&uint(r.principalUnits)&&uint(r.returnedUpperUnits)&&r.legs.length===2);
   const gross=BigInt(r.returnedUpperUnits)-BigInt(r.principalUnits),fee=(BigInt(r.principalUnits)*BigInt(premium)+9999n)/10000n,afterFee=gross-fee,net=afterFee-BigInt(d.gasReserveUsdcUnits);
   requireEvidence(r.grossUpperUsdcUnits===String(gross)&&r.afterReferenceFeeUpperUsdcUnits===String(afterFee)&&r.afterReferenceFeeAndAssumedReserveUpperUsdcUnits===String(net)&&r.legs.every((l,k)=>{const o=b.observation.pools.find(o=>o.poolId===l.poolId);return o&&o.sourceType==='aggregate_child_receipt_not_independent_direct'&&o.sourceBytecodeEquivalent===false&&o.currentVerified===false&&o.executable===false&&l.poolId===r.poolIds[k]&&l.tokenIn===r.tokenOrder[k]&&l.tokenOut===r.tokenOrder[k+1]&&l.metadataReceiptSHA256===o.metadataReceiptSHA256&&l.stateReceiptSHA256===o.stateReceiptSHA256&&uint(l.inputUpperUnits)&&uint(l.outputUpperUnits)&&l.inputUpperUnits===(k?r.legs[0].outputUpperUnits:r.principalUnits);})&&r.legs[1].outputUpperUnits===r.returnedUpperUnits);
   const [status,counter]=gross<=0n?['conditional_ceiling_gross_nonpositive','grossNonpositiveCeilings']:afterFee<=0n?['conditional_ceiling_reference_fee_nonpositive','referenceFeeNonpositiveCeilings']:net<=0n?['conditional_ceiling_assumed_reserve_nonpositive','assumedReserveNonpositiveCeilings']:['conditional_ceiling_inconclusive_not_a_quote','inconclusiveCeilings'];
   requireEvidence(r.status===status);c[counter]++;if(counter==='inconclusiveCeilings'&&r.pair==='cbBTC')cbBtcInconclusiveCeilings++;
  }
 }
 requireEvidence(eq(a.coverage,c)&&d.plannedRows===c.plannedRows&&d.plannedPoolHeads===c.plannedPoolHeads&&d.plannedSubcalls===c.plannedSubcalls);
 return {asOfUtc:a.finishedAt,originReads:a.requests,readCap:d.bounds.maxOriginReads,elapsedMs:Date.parse(a.finishedAt)-Date.parse(a.startedAt),minObservedPaceMs:Math.min(...gaps),completeHeads:c.completeHeads,observedPoolHeads:c.observedPoolHeads,aggregateSubcalls:c.plannedSubcalls,plannedRows:c.plannedRows,grossNonpositiveCeilings:c.grossNonpositiveCeilings,referenceFeeNonpositiveCeilings:c.referenceFeeNonpositiveCeilings,assumedReserveNonpositiveCeilings:c.assumedReserveNonpositiveCeilings,inconclusiveCeilings:c.inconclusiveCeilings,withheldRows:c.withheldRows,sourceSwaps:f.sourceSwaps,priorQuoteExcludedSwaps:f.priorQuoteExcludedSwaps,eligibleSwaps:f.eligibleSwaps,largestObservedWethFlowUnits:String(largestWeth),cbBtcInconclusiveCeilings,selectedStrata:strata.length,loanFeeBps:5,assumedGasReserveUsdcUnits:d.gasReserveUsdcUnits,laterPartitionIsNotBlindHoldout:true,exactQuoteAttempted:false,independentDirectGetterParityAtNewHeads:false,providerCompletenessProven:false,sourceBytecodeEquivalent:false,currentVerified:false,candidateEligible:false,executable:false};
}
function projectFlowDirectDashboard(m,a,journal,flow){
 const eq=(x,y)=>JSON.stringify(x)===JSON.stringify(y),pin=n=>RESEARCH_ARCHIVES.find(p=>p.name==='base-2026-12-31-v3-flow-'+n),safe=x=>x.actualConsumedInputVerified===false&&x.loanAvailability==='unknown'&&x.actualExecutionGasUsdcUnits===null&&x.currentVerified===false&&x.candidateEligible===false&&x.executable===false;
 requireEvidence(safe(m)&&safe(a)&&m.networkAuthorized===false&&a.sourceBytecodeEquivalent===false&&a.sourceType==='actual_historical_conditional_non_atomic_view_chain'&&a.status==='observed_conditional_view_chains'&&a.failure===null&&a.manifestSHA256===pin('direct-followup-manifest.json').sha&&a.journalSHA256===pin('direct-followup-journal.jsonl.gz').rawSha&&eq(a.journal,journal)&&m.sourcePins.flowDeclaration===pin('stratified-spot-declaration.json').sha&&m.sourcePins.resultGzip===pin('stratified-spot-result.json.gz').sha&&m.sourcePins.resultRaw===pin('stratified-spot-result.json.gz').rawSha&&m.sourcePins.journalGzip===pin('stratified-spot-journal.jsonl.gz').sha&&m.sourcePins.journalRaw===pin('stratified-spot-journal.jsonl.gz').rawSha);
 requireEvidence(a.requests===journal.length&&journal.length<=m.bounds.maxOriginReads&&journal.every((r,i)=>r.id===i+1&&(!r.error)&&['result','rpcError'].filter(k=>Object.hasOwn(r,k)).length===1&&(!r.rpcError||r.role==='quote'))&&journal[0].role==='chain'&&journal[0].method==='eth_chainId'&&eq(journal[0].params,[])&&journal[0].result==='0x2105');
 const gaps=journal.slice(1).map((r,i)=>Date.parse(r.startedAt)-Date.parse(journal[i].finishedAt));requireEvidence(gaps.every(g=>g>=m.bounds.minimumObservedPaceMs)&&Date.parse(a.startedAt)<=Date.parse(journal[0].startedAt)&&Date.parse(a.finishedAt)>=Date.parse(journal.at(-1).finishedAt));
 const covered=new Set([1]),quotedIds=new Set(),keyById=new Map(),c={plannedRows:0,plannedFollowupRows:0,conditionalDeclines:0,quotedRows:0,unavailableRows:0,withheldOrNotAttemptedRows:0,quoteReads:0,cacheHits:0,positiveGrossRows:0,positiveAfterReferenceFeeRows:0,positiveAfterAssumedReserveRows:0},max=(a,b)=>a===null||b>a?b:a;
 let bestGross=null,bestFee=null,bestNet=null,completeHeads=0,totalLegs=0;
 requireEvidence(a.blocks.length===m.blocks.length&&a.blocks.length===flow.blocks.length);
 for(const [i,b] of a.blocks.entries()){
  const p=m.blocks[i],origin=flow.blocks[i];requireEvidence(eq(b.head,p.head)&&eq(b.head,origin.head)&&b.active===p.active&&b.rows.length===p.rows.length&&p.rows.length===origin.rows.length&&b.canonicalRecheckMatched===p.active&&b.status===(p.active?'observed_conditional_view_chains':'conditional_decline_no_quote')&&(!p.active||p.premiumReferenceBps===origin.observation.premiumReferenceBps));
  if(p.active){
   completeHeads++;requireEvidence(b.identityReceipts.length===p.fixed.length);
   for(const [j,s] of p.fixed.entries()){const x=b.identityReceipts[j],r=journal[x.journalId-1];requireEvidence(r&&r.id===x.journalId&&!covered.has(r.id)&&r.role===s.role&&r.role===x.role&&r.method===s.method&&eq(r.params,s.params)&&x.childOriginJournalId===(s.childOriginJournalId??null)&&Object.hasOwn(r,'result'));covered.add(r.id);if(s.role==='pre_header')requireEvidence(r.result.hash===b.head.hash&&r.result.parentHash===b.head.parentHash);else if(s.method==='eth_call')requireEvidence(typeof r.result==='string'&&r.result.toLowerCase()===s.expected.toLowerCase());}
   const post=journal.find(r=>r.role===p.post.role&&r.method===p.post.method&&eq(r.params,p.post.params));requireEvidence(post&&!covered.has(post.id)&&post.result.hash===b.head.hash&&post.result.parentHash===b.head.parentHash);covered.add(post.id);
  }else requireEvidence(b.identityReceipts.length===0);
  for(const [j,r] of b.rows.entries()){
   const plan=p.rows[j],src=origin.rows[j];c.plannedRows++;
   requireEvidence(eq([r.pair,r.principalUnits,r.poolIds,r.tokenOrder,r.sourceBoundStatus,r.grossUpperUsdcUnits,r.afterReserveUpperUsdcUnits,r.selection],[plan.pair,plan.principalUnits,plan.poolIds,plan.tokenOrder,plan.sourceBoundStatus,plan.grossUpperUsdcUnits,plan.afterReserveUpperUsdcUnits,plan.selection])&&eq([r.pair,r.principalUnits,r.poolIds,r.tokenOrder,r.sourceBoundStatus,r.grossUpperUsdcUnits,r.afterReserveUpperUsdcUnits],[src.pair,src.principalUnits,src.poolIds,src.tokenOrder,src.status,src.grossUpperUsdcUnits,src.afterReferenceFeeAndAssumedReserveUpperUsdcUnits])&&r.actualConsumedInputVerified===false&&r.loanAvailability==='unknown'&&r.actualExecutionGasUsdcUnits===null&&r.candidateEligible===false&&r.executable===false);
   const follow=src.status==='conditional_ceiling_inconclusive_not_a_quote';requireEvidence(r.selection===(follow?'all_inconclusive_followup':'conditional_decline_no_quote'));
   if(!follow){requireEvidence(r.directStatus==='conditional_decline_no_quote'&&r.legs.length===0&&[r.returnedUnits,r.grossConditionalUsdcUnits,r.afterReferenceFeeConditionalUsdcUnits,r.afterAssumedReserveConditionalUsdcUnits].every(n=>n===null));c.conditionalDeclines++;continue;}
   c.plannedFollowupRows++;requireEvidence(p.active&&['conditional_historical_view_chain','quote_unavailable'].includes(r.directStatus)&&r.legs.length>=1&&r.legs.length<=2);
   for(const [k,l] of r.legs.entries()){
    totalLegs++;const raw=journal[l.receiptId-1],pool=p.pools.find(v=>v.poolId===r.poolIds[k]),key=[b.head.hash,l.poolId,l.tokenIn,l.inputUnits].join('|');requireEvidence(raw&&raw.role==='quote'&&raw.method==='eth_call'&&raw.params[1]===b.head.hash&&raw.params[0].to.toLowerCase()===pool.quoter.toLowerCase()&&raw.context.headHash===b.head.hash&&l.poolId===r.poolIds[k]&&l.tokenIn===r.tokenOrder[k]&&l.tokenOut===r.tokenOrder[k+1]&&l.inputUnits===(k?r.legs[0].amountOutUnits:r.principalUnits)&&(!keyById.has(l.receiptId)||keyById.get(l.receiptId)===key));
    if(!quotedIds.has(l.receiptId)){requireEvidence(!covered.has(l.receiptId)&&raw.context.rowIndex===j&&raw.context.legIndex===k&&raw.context.inputUnits===l.inputUnits);covered.add(l.receiptId);quotedIds.add(l.receiptId);keyById.set(l.receiptId,key);}
    if(l.status==='quoted'){requireEvidence(typeof raw.result==='string'&&/^0x[0-9a-f]{256}$/i.test(raw.result)&&uint(l.amountOutUnits)&&BigInt(l.amountOutUnits)>0n&&BigInt('0x'+raw.result.slice(2,66))===BigInt(l.amountOutUnits)&&l.actualConsumedInputVerified===false&&l.priceLimitClipped===false);}else requireEvidence(r.directStatus==='quote_unavailable'&&k===r.legs.length-1);
   }
   if(r.directStatus==='quote_unavailable'){requireEvidence([r.returnedUnits,r.grossConditionalUsdcUnits,r.afterReferenceFeeConditionalUsdcUnits,r.afterAssumedReserveConditionalUsdcUnits].every(n=>n===null));c.unavailableRows++;continue;}
   requireEvidence(r.legs.length===2&&r.legs.every(l=>l.status==='quoted')&&r.returnedUnits===r.legs[1].amountOutUnits&&r.boundComparison==='within_conditional_ceiling');
   const n=BigInt(r.principalUnits),gross=BigInt(r.returnedUnits)-n,fee=(n*BigInt(p.premiumReferenceBps)+9999n)/10000n,afterFee=gross-fee,net=afterFee-BigInt(m.gasReserveUsdcUnits);requireEvidence(p.premiumReferenceBps==='5'&&m.gasReserveUsdcUnits==='50000'&&gross<=BigInt(r.grossUpperUsdcUnits)&&r.grossConditionalUsdcUnits===String(gross)&&r.referenceFeeUsdcUnits===String(fee)&&r.afterReferenceFeeConditionalUsdcUnits===String(afterFee)&&r.afterAssumedReserveConditionalUsdcUnits===String(net));
   c.quotedRows++;if(gross>0n)c.positiveGrossRows++;if(afterFee>0n)c.positiveAfterReferenceFeeRows++;if(net>0n)c.positiveAfterAssumedReserveRows++;bestGross=max(bestGross,gross);bestFee=max(bestFee,afterFee);bestNet=max(bestNet,net);
  }
 }
 c.quoteReads=quotedIds.size;c.cacheHits=totalLegs-c.quoteReads;requireEvidence(covered.size===journal.length&&eq(c,a.coverage)&&c.plannedRows===m.plannedRows&&c.plannedFollowupRows===m.plannedFollowupRows&&c.conditionalDeclines===m.conditionalDeclines&&c.quoteReads<=m.maxQuoteReads&&m.fixedOriginReads+c.quoteReads===a.requests);
 return {asOfUtc:a.finishedAt,originReads:a.requests,readCap:m.bounds.maxOriginReads,elapsedMs:Date.parse(a.finishedAt)-Date.parse(a.startedAt),minObservedPaceMs:Math.min(...gaps),...c,completeHeads,loanFeeBps:5,assumedGasReserveUsdcUnits:m.gasReserveUsdcUnits,bestGrossConditionalUsdcUnits:bestGross===null?null:String(bestGross),bestAfterReferenceFeeConditionalUsdcUnits:bestFee===null?null:String(bestFee),bestAfterAssumedReserveConditionalUsdcUnits:bestNet===null?null:String(bestNet),actualConsumedInputVerified:false,loanAvailability:'unknown',actualExecutionGasUsdcUnits:null,sourceBytecodeEquivalent:false,currentVerified:false,candidateEligible:false,executable:false};
}

function projectCurveContinuationDashboard(rp,rm,r,rj,hp,hm,h,hj){
 const eq=(x,y)=>JSON.stringify(x)===JSON.stringify(y),pin=n=>RESEARCH_ARCHIVES.find(p=>p.name==='base-2026-12-31-curve-ng-'+n),safe=x=>x.sourceBytecodeEquivalence===false&&x.quoteAttempted===false&&x.currentVerified===false&&x.executable===false;
 const verify=(p,m,a,j,n)=>{
  requireEvidence([p,m,a,a.projection].every(safe)&&eq(p.head,m.head)&&eq(p.head,a.head)&&eq(p.head,a.projection.head)&&p.networkAllowed===false&&m.networkAllowed===false&&a.networkAllowed===false&&a.projection.networkAllowed===false&&a.stopReason===null&&a.projection.failure===null&&a.projection.canonicalRecheckMatched===true&&a.declarationSHA256===pin(n+'-runner-declaration.json').sha&&m.planSHA256===pin(n+'-declaration.json').sha&&a.projection.declarationSHA256===m.planSHA256&&a.journalSHA256===pin(n+'-journal.jsonl.gz').rawSha&&eq(a.journal,j)&&eq(p.schedule,m.schedule)&&a.requests===j.length&&j.length===m.schedule.length&&j.every((x,i)=>x.id===i+1&&x.method===m.schedule[i].method&&eq(x.params,m.schedule[i].params)&&!x.error&&Object.hasOwn(x,'result'))&&j[0].result==='0x2105'&&j[1].result.hash===a.head.hash&&j.at(-1).result.hash===a.head.hash);
  requireEvidence(j.slice(1).every((x,i)=>Date.parse(x.startedAt)-Date.parse(j[i].finishedAt)>=m.limits.minimumObservedPaceMs));
 };
 verify(rp,rm,r,rj,'registry-continuation');verify(hp,hm,h,hj,'continuation-holdings');requireEvidence(eq(r.head,h.head)&&r.status==='observed_registry_continuation_only'&&h.status==='observed_token_holdings_only'&&r.projection.status==='complete_lookup_projection'&&h.projection.status==='complete_holding_projection'&&r.registryExhaustive===false&&r.registryMembershipVerified===false&&r.poolRuntimeVerified===false&&h.registryMembershipVerified===false&&h.poolRuntimeVerified===false&&h.reservesVerified===false&&h.usableLiquidityInferred===false);
 const rows=r.projection.newRows,hold=h.projection.rows,prior=r.projection.priorRows;
 requireEvidence(eq(prior,rp.priorRows)&&rows.length===hold.length&&rows.length===hp.slots.length&&rows.length===rp.newSlotCount&&prior.length===rp.priorSlotCount&&new Set([...prior,...rows].map(x=>x.poolAddress)).size===prior.length+rows.length&&h.projection.minimumRawUnitsPerToken===hp.minimumRawUnitsPerToken&&uint(hp.minimumRawUnitsPerToken));
 let zeroHoldingRows=0,belowThresholdRows=0;
 for(const [i,x] of rows.entries()){
  const y=hold[i],z=hp.slots[i];requireEvidence(x.index===i+4&&x.index===y.index&&x.index===z.index&&x.pair==='USDC/USDbC'&&x.status==='new_nonzero_lookup_observed'&&x.poolAddress===y.lookupAddress&&x.poolAddress===z.poolAddress&&x.duplicateScope===null&&BigInt(rj[x.receiptJournalId-1].result)===BigInt(x.poolAddress)&&y.status==='raw_holdings_observed'&&y.registryMembershipVerified===false&&y.reservesVerified===false&&y.usableLiquidityInferred===false&&y.quoteAttempted===false&&y.executable===false&&y.holdings.length===2);
  requireEvidence(y.holdings.every((t,k)=>t.symbol===hp.tokens[k].symbol&&t.token===hp.tokens[k].address&&t.status==='raw_holding_observed'&&uint(t.units)&&BigInt(hj[t.receiptJournalId-1].result)===BigInt(t.units)));
  const below=y.holdings.some(t=>BigInt(t.units)<BigInt(hp.minimumRawUnitsPerToken));requireEvidence(below&&y.resourceTriage==='below_minimum_nominal_holding_threshold');belowThresholdRows++;if(y.holdings.every(t=>t.units==='0'))zeroHoldingRows++;
 }
 requireEvidence(eq(r.projection.coverage,{priorSlots:prior.length,newSlots:rows.length,newUniqueNonzero:rows.length,duplicatePrior:0,duplicateContinuation:0,zero:0,unknown:0,notAttempted:0,withheld:0})&&eq(h.projection.coverage,{plannedAddresses:hold.length,plannedHoldingReads:hold.length*2,observedAddresses:hold.length,minimumHoldingsMet:0,belowMinimum:belowThresholdRows,withheld:0}));
 return {asOfUtc:h.finishedAt,blockNumber:h.head.number,registryOriginReads:r.requests,holdingOriginReads:h.requests,priorSlots:prior.length,newSlots:rows.length,observedHoldingRows:hold.length,belowThresholdRows,zeroHoldingRows,minimumRawUnitsPerToken:hp.minimumRawUnitsPerToken,registryMembershipVerified:false,poolRuntimeVerified:false,reservesVerified:false,usableLiquidityInferred:false,sourceBytecodeEquivalence:false,quoteAttempted:false,currentVerified:false,executable:false};
}
function projectCurveLegacyDashboard(d,a,j,s){
 const eq=(x,y)=>JSON.stringify(x)===JSON.stringify(y),pin=n=>RESEARCH_ARCHIVES.find(p=>p.name==='base-2026-12-31-curve-legacy-4pool-'+n),safe=x=>x.sourceBytecodeEquivalence===false&&x.quoteAttempted===false&&x.currentVerified===false&&x.candidateEligible===false&&x.executable===false;
 requireEvidence(safe(d)&&safe(a)&&safe(s)&&s.historicalRuntimeObserved===false&&a.status==='observed_identity_and_reserve_only'&&a.sourceType==='historical_legacy_4pool_identity_reserve_only'&&a.failure===null&&a.canonicalRecheckMatched===true&&a.declarationSHA256===pin('declaration.json').sha&&eq(a.head,d.head)&&a.requests===j.length&&j.length===d.requests.length&&j.length===d.maxOriginReads&&eq(a.journal,j)&&j.every((r,i)=>r.id===i+1&&r.method===d.requests[i].method&&r.role===d.requests[i].role&&eq(r.params,d.requests[i].params)&&!r.error&&Object.hasOwn(r,'result'))&&j[0].result==='0x2105'&&j[1].result.hash===a.head.hash&&j.at(-1).result.hash===a.head.hash&&j.slice(1).every((r,i)=>Date.parse(r.startedAt)-Date.parse(j[i].finishedAt)>=d.minimumObservedPaceMs));
 requireEvidence(a.adminResidueIsActualMinusStoredOnly===true&&a.withdrawabilityVerified===false&&a.tokenBehaviorVerified===false&&a.fullDepthVerified===false&&a.coverage.allStateWithheldWithoutCanonical===false&&a.identity.factoryIndex1Matched===true&&a.identity.implementation===d.implementation&&d.pool===s.pool&&d.implementation===s.implementation&&d.factory===s.factory&&Object.values(a.runtime).length===3&&Object.values(a.runtime).every(x=>x.expectedReferenceMatched===true&&x.sourceBytecodeEquivalence===false)&&a.coins.length===d.tokens.length&&a.coins.length===s.tokens.length);
 const coins=a.coins.map((c,i)=>{const p=d.tokens[i];requireEvidence(c.symbol===p.symbol&&c.address===p.address&&c.decimals===p.decimals&&c.observedDecimals===p.decimals&&c.poolCoin===p.address&&eq(p,s.tokens[i])&&c.tokenBehaviorVerified===false&&c.usdValue===null&&c.reserveReconciled===true&&uint(c.storedBalanceRaw)&&uint(c.holdingRaw)&&uint(c.adminResidueRaw)&&BigInt(c.holdingRaw)-BigInt(c.storedBalanceRaw)===BigInt(c.adminResidueRaw)&&a.storedVector[i]===c.storedBalanceRaw&&a.factoryVector[i]===c.storedBalanceRaw);return {symbol:c.symbol,decimals:c.decimals,storedBalanceRaw:c.storedBalanceRaw,holdingRaw:c.holdingRaw,adminResidueRaw:c.adminResidueRaw};});
 requireEvidence(a.coverage.plannedCoins===coins.length&&a.coverage.reconciledCoins===coins.length);
 return {asOfUtc:a.finishedAt,blockNumber:a.head.number,originReads:a.requests,plannedCoins:coins.length,reconciledCoins:a.coverage.reconciledCoins,coins,sourceBytecodeEquivalence:false,tokenBehaviorVerified:false,fullDepthVerified:false,withdrawabilityVerified:false,quoteAttempted:false,currentVerified:false,candidateEligible:false,executable:false};
}

function projectCurveLegacyCompare(m,a,j,identity){
 const eq=(x,y)=>JSON.stringify(x)===JSON.stringify(y),pin=n=>RESEARCH_ARCHIVES.find(p=>p.name===n),safe=x=>x.currentVerified===false&&x.candidateEligible===false&&x.executable===false,
  word=x=>BigInt(x).toString(16).padStart(64,'0');
 requireEvidence(a.manifestSHA256===pin('base-2026-12-31-curve-legacy-4pool-compare-manifest.json').sha&&Object.values(m.refs).every(([n,h])=>pin(n)?.sha===h)&&a.sourceType==='historical_conditional_nominal_view'&&a.status==='observed'&&a.failure===null&&
  safe(m)&&safe(a)&&a.actualConsumedInputVerified===false&&a.loanAvailability==='unknown'&&eq(a.head,m.head)&&eq(a.head,identity.head)&&a.canonicalRecheckMatched===true&&
  m.curveSource.rateMultipliersPrivate===true&&m.curveSource.localArithmeticVerified===false&&eq(m.curveSource.allFourStoredReserves,identity.storedVector)&&m.pool===identity.runtime.pool_proxy_code.address&&
  eq(j,a.journal)&&a.requests===j.length&&a.requests<=m.maxReads&&j.every((r,i)=>r.id===i+1&&!r.error&&Object.hasOwn(r,'result')));
 const gaps=j.slice(1).map((r,i)=>Date.parse(r.startedAt)-Date.parse(j[i].finishedAt));
 requireEvidence(gaps.every(g=>g>=m.minimumObservedPaceMs)&&j[0].result==='0x2105'&&j[1].result.hash===a.head.hash&&j.at(-1).result.hash===a.head.hash&&
  m.pre.every((r,i)=>r.role===j[i].role&&r.method===j[i].method&&eq(r.params,j[i].params))&&j.at(-1).role===m.post.role&&j.at(-1).method===m.post.method&&eq(j.at(-1).params,m.post.params));
 requireEvidence(Object.entries(a.curveParameters).every(([role,v])=>{const r=j.find(x=>x.role===role);return r&&uint(v)&&BigInt(r.result)===BigInt(v);})&&
  BigInt(j.find(r=>r.role==='reference_fee').result)===BigInt(a.premiumReferenceBps)&&a.premiumReferenceBps==='5'&&m.gasReserveUsdcUnits==='50000');
 const quotedIds=new Set(),idByKey=new Map(),bestByPrincipal=new Map(),seen=new Set();
 let totalLegs=0,grossPositive=0,feePositive=0,assumedReservePositive=0,quotedRows=0,unavailableRows=0;
 requireEvidence(a.rows.length===m.rows.length&&m.rows.length===8);
 for(const [i,r] of a.rows.entries()){
  const spec=m.rows[i],key=JSON.stringify([r.principalUnits,r.poolIds]);
  requireEvidence(!seen.has(key)&&eq([r.principalUnits,r.poolIds,r.tokenOrder],[spec.principalUnits,spec.poolIds,spec.tokenOrder])&&safe(r)&&r.actualConsumedInputVerified===false&&
   r.status==='conditional_view_chain'&&r.legs.length===2&&r.poolIds[0]!==r.poolIds[1]&&r.tokenOrder[0]===m.tokens[0].address&&r.tokenOrder[1]===m.tokens[1].address&&r.tokenOrder[2]===m.tokens[0].address);
  seen.add(key);quotedRows++;let input=r.principalUnits;
  for(const [k,l] of r.legs.entries()){
   totalLegs++;const raw=j[l.receiptId-1],ctrl=m.controls.find(c=>c.id===l.poolId),isCurve=l.poolId==='curve';
   requireEvidence(l.poolId===r.poolIds[k]&&(isCurve||ctrl)&&l.inputUnits===input&&l.status==='quoted'&&uint(l.amountOutUnits)&&BigInt(l.amountOutUnits)>0n&&raw?.role==='quote'&&raw.method==='eth_call'&&raw.params[1]===a.head.hash);
   const from=r.tokenOrder[k],to=r.tokenOrder[k+1],call=raw.params[0],data=isCurve?'0x5e0d443f'+word(m.tokens.findIndex(t=>t.address===from))+word(m.tokens.findIndex(t=>t.address===to))+word(input):
    '0xc6a5026a'+word(from)+word(to)+word(input)+word(ctrl.feePips)+word(0);
   requireEvidence(call.to.toLowerCase()===(isCurve?m.pool:ctrl.quoter)&&call.data.toLowerCase()===data&&typeof raw.result==='string'&&new RegExp('^0x[0-9a-f]{'+(isCurve?64:256)+'}$','i').test(raw.result));
   const values=raw.result.slice(2).match(/.{64}/g).map(x=>BigInt('0x'+x));
   requireEvidence(String(values[0])===l.amountOutUnits&&(isCurve||String(values[1])===l.sqrtPriceX96After&&Number(values[2])===l.initializedTicksCrossed&&String(values[3])===l.quoterGasEstimateUnits&&values[1]>4295128740n&&values[1]<1461446703485210103287273052203988822378723970341n));
   const viewKey=JSON.stringify([call.to.toLowerCase(),data,a.head.hash]),existing=idByKey.get(viewKey);
   if(existing===undefined){requireEvidence(!quotedIds.has(l.receiptId)&&raw.context.rowIndex===i&&raw.context.legIndex===k&&raw.context.inputUnits===input&&raw.context.priorReceiptId===(k?r.legs[0].receiptId:null));idByKey.set(viewKey,l.receiptId);quotedIds.add(l.receiptId);}
   else requireEvidence(existing===l.receiptId);input=l.amountOutUnits;
  }
  const principal=BigInt(r.principalUnits),gross=BigInt(input)-principal,fee=(principal*BigInt(a.premiumReferenceBps)+9999n)/10000n,afterFee=gross-fee,net=afterFee-BigInt(m.gasReserveUsdcUnits);
  requireEvidence(r.returnedUnits===input&&r.grossUsdcUnits===String(gross)&&r.afterReferenceFeeUnits===String(afterFee)&&r.afterAssumedGasUnits===String(net));
  if(gross>0n)grossPositive++;if(afterFee>0n)feePositive++;if(net>0n)assumedReservePositive++;
  const best=bestByPrincipal.get(r.principalUnits);if(!best||gross>BigInt(best.grossUsdcUnits))bestByPrincipal.set(r.principalUnits,r);
 }
 const ten=bestByPrincipal.get('10000000'),thousand=bestByPrincipal.get('1000000000');
 requireEvidence(ten&&thousand&&bestByPrincipal.size===2&&m.pre.length+quotedIds.size+1===j.length&&j.slice(m.pre.length,-1).every(x=>quotedIds.has(x.id)));
 return {asOfUtc:a.finishedAt,blockNumber:a.head.number,originReads:a.requests,readCap:m.maxReads,elapsedMs:Date.parse(a.finishedAt)-Date.parse(a.startedAt),minObservedPaceMs:Math.min(...gaps),
  plannedRows:m.rows.length,quotedRows,unavailableRows,uniqueQuoteViews:quotedIds.size,cacheHits:totalLegs-quotedIds.size,grossPositive,feePositive,assumedReservePositive,
  bestTenGrossUsdcUnits:ten.grossUsdcUnits,bestTenAfterFeeUsdcUnits:ten.afterReferenceFeeUnits,bestTenAfterReserveUsdcUnits:ten.afterAssumedGasUnits,
  bestThousandGrossUsdcUnits:thousand.grossUsdcUnits,bestThousandAfterFeeUsdcUnits:thousand.afterReferenceFeeUnits,bestThousandAfterReserveUsdcUnits:thousand.afterAssumedGasUnits,
  loanFeeBps:Number(a.premiumReferenceBps),assumedGasReserveUsdcUnits:m.gasReserveUsdcUnits,curveAPrecise:a.curveParameters.A_precise,curveFeeRaw:a.curveParameters.fee,curveFeeDenominator:m.curveSource.feeDenominator,
  canonicalRecheckMatched:true,localArithmeticVerified:false,actualConsumedInputVerified:false,loanAvailability:'unknown',actualExecutionGasUsdcUnits:null,currentVerified:false,candidateEligible:false,executable:false};
}

function projectFirstViewTriage(t,s,m,d,j){
 const eq=(x,y)=>JSON.stringify(x)===JSON.stringify(y),pin=n=>RESEARCH_ARCHIVES.find(p=>p.name===n);
 requireEvidence(Object.entries(t.sourcePins).length===4&&Object.entries(t.sourcePins).every(([n,[h,r]])=>pin(n)?.sha===h&&(pin(n)?.rawSha??null)===r)&&
  t.mode==='counterfactual_research_resource_triage_not_executed'&&t.actualSavedReads===0&&t.actualSavedCU===0&&t.actualQuoteAttemptedInThisReplay===false&&
  t.currentVerified===false&&t.candidateEligible===false&&t.executable===false&&d.requests===j.length&&eq(d.journal,j));
 const ceiling=(amount,p,from,to)=>{
  requireEvidence(uint(amount)&&uint(p.sqrtPriceX96)&&[100,500].includes(p.feePips));const x=BigInt(amount),price=BigInt(p.sqrtPriceX96),q=2n**192n;
  requireEvidence(price>0n&&price<2n**160n);const net=x-(x*BigInt(p.feePips)+999999n)/1000000n;
  if(from===p.token0&&to===p.token1)return net*price*price/q;
  requireEvidence(from===p.token1&&to===p.token0);return net*q/(price*price);
 };
 let idx=0,priorConditionalDeclines=0,hypotheticalGrossExcludedRows=0,actualQuotedRows=0;
 const firstIds=new Set(),secondIds=new Set(),maxByPrincipal=new Map(),firstObservations=new Map();
 for(const b of d.blocks){
  const ob=s.blocks.find(x=>eq(x.head,b.head)),mb=m.blocks.find(x=>eq(x.head,b.head));
  requireEvidence(ob&&mb&&ob.canonicalRecheckMatched&&b.rows.length===ob.rows.length&&b.rows.length===mb.rows.length);
  const pools=new Map(ob.observation.pools.map(p=>[p.poolId,p]));
  for(const [k,r] of b.rows.entries()){
   const o=ob.rows[k],decl=mb.rows[k],v=t.rows[idx++];
   requireEvidence(v&&eq(v.head,b.head)&&[o,decl,v].every(x=>eq([x.pair,x.principalUnits,x.poolIds,x.tokenOrder],[r.pair,r.principalUnits,r.poolIds,r.tokenOrder]))&&v.sourceBoundStatus===r.sourceBoundStatus&&v.originalDirectStatus===r.directStatus);
   if(r.selection!=='all_inconclusive_followup'){
    requireEvidence(r.directStatus==='conditional_decline_no_quote'&&r.legs.length===0&&v.triageStatus==='prior_conditional_decline_preserved'&&v.sourceSecondViewWasActuallyRead===false&&v.hypotheticalSecondViewSkipped===false&&[v.firstViewReceiptId,v.sourceSecondViewReceiptId,v.conditionalReturnedUpperUnits].every(x=>x===null));priorConditionalDeclines++;continue;
   }
   requireEvidence(b.canonicalRecheckMatched&&r.directStatus==='conditional_historical_view_chain'&&r.legs.length===2&&r.poolIds[0]!==r.poolIds[1]&&v.sourceSecondViewWasActuallyRead===true&&v.hypotheticalSecondViewSkipped===true&&v.triageStatus==='conditional_gross_excluded_unquoted');
   const [f,l]=r.legs,p1=pools.get(f.poolId),p2=pools.get(l.poolId);
   requireEvidence(p1&&p2&&eq(p1.block,b.head)&&eq(p2.block,b.head)&&f.status==='quoted'&&l.status==='quoted'&&!f.priceLimitClipped&&!l.priceLimitClipped&&f.inputUnits===r.principalUnits&&l.inputUnits===f.amountOutUnits&&
    v.firstViewReceiptId===f.receiptId&&v.sourceSecondViewReceiptId===l.receiptId&&v.observedFirstViewOutputUnits===f.amountOutUnits&&v.originalObservedReturnedUnits===r.returnedUnits&&v.actualConsumedInputVerified===false&&v.actualExecutionGasUnits===null&&v.profit===null&&v.candidateEligible===false&&v.executable===false);
   const fraw=j[f.receiptId-1],lraw=j[l.receiptId-1];
   requireEvidence(fraw?.role==='quote'&&lraw?.role==='quote'&&fraw.params[1]===b.head.hash&&lraw.params[1]===b.head.hash&&BigInt('0x'+fraw.result.slice(2,66))===BigInt(f.amountOutUnits)&&BigInt('0x'+lraw.result.slice(2,66))===BigInt(l.amountOutUnits));
   const upper1=ceiling(r.principalUnits,p1,f.tokenIn,f.tokenOut),upper2=ceiling(f.amountOutUnits,p2,l.tokenIn,l.tokenOut),principal=BigInt(r.principalUnits),
    gross=upper2-principal,fee=(principal*BigInt(ob.observation.premiumReferenceBps)+9999n)/10000n,afterFee=gross-fee,afterReserve=afterFee-BigInt(m.gasReserveUsdcUnits);
   requireEvidence(upper1===BigInt(o.legs[0].outputUpperUnits)&&upper1===BigInt(v.nominalFirstOutputUpperUnits)&&BigInt(f.amountOutUnits)<=upper1&&
    upper2===BigInt(v.conditionalReturnedUpperUnits)&&gross===BigInt(v.conditionalGrossUpperUnits)&&afterFee===BigInt(v.conditionalAfterReferenceFeeUpperUnits)&&afterReserve===BigInt(v.conditionalAfterAssumedReserveUpperUnits)&&
    gross<=0n&&BigInt(l.amountOutUnits)===BigInt(r.returnedUnits)&&BigInt(l.amountOutUnits)<=upper2);
   const okey=JSON.stringify([b.head.number,r.principalUnits,f.receiptId]);firstObservations.set(okey,{headNumber:b.head.number,principalUnits:r.principalUnits,firstReceiptId:f.receiptId,firstPool:f.poolId,initialActiveLiquidityRaw:p1.activeLiquidity,initialSqrtPriceX96:p1.sqrtPriceX96,
    finalViewSqrtPriceX96:f.sqrtPriceX96After,initializedTicksCrossed:f.initializedTicksCrossed,nominalFirstOutputUpperUnits:String(upper1),observedFirstViewOutputUnits:f.amountOutUnits,observedOutputToCeilingBpsFloor:Number(BigInt(f.amountOutUnits)*10000n/upper1)});
   firstIds.add(f.receiptId);secondIds.add(l.receiptId);actualQuotedRows++;hypotheticalGrossExcludedRows++;
   const max=maxByPrincipal.get(r.principalUnits);if(max===undefined||upper2>max)maxByPrincipal.set(r.principalUnits,upper2);
  }
 }
 const all=new Set([...firstIds,...secondIds]),avoidable=new Set([...secondIds].filter(x=>!firstIds.has(x)));
 requireEvidence(idx===t.rows.length&&idx===d.coverage.plannedRows&&actualQuotedRows===d.coverage.quotedRows&&priorConditionalDeclines===d.coverage.conditionalDeclines&&
  priorConditionalDeclines===t.counts.prior_conditional_decline_preserved&&hypotheticalGrossExcludedRows===t.counts.conditional_gross_excluded_unquoted&&
  all.size===d.coverage.quoteReads&&all.size===t.actualUniqueQuoteReads&&firstIds.size===t.actualUniqueFirstViewReads&&secondIds.size===t.actualUniqueSecondViewReads&&
  avoidable.size===t.hypotheticalAvoidableUniqueSecondReads&&all.size-avoidable.size===t.hypotheticalRequiredUniqueQuoteReads&&eq([...firstObservations.values()],t.firstViewObservations)&&
  maxByPrincipal.has('10000000')&&maxByPrincipal.has('1000000000'));
 return {asOfUtc:d.finishedAt,plannedRows:idx,priorConditionalDeclines,hypotheticalGrossExcludedRows,actualQuotedRows,actualOriginReads:d.requests,
  actualUniqueQuoteReads:all.size,actualUniqueFirstViewReads:firstIds.size,actualUniqueSecondViewReads:secondIds.size,hypotheticalAvoidableUniqueSecondReads:avoidable.size,
  hypotheticalRequiredUniqueQuoteReads:all.size-avoidable.size,hypotheticalOriginReads:d.requests-avoidable.size,actualSavedReads:0,actualSavedCU:0,
  maxTenReturnedUpperUsdcUnits:String(maxByPrincipal.get('10000000')),maxThousandReturnedUpperUsdcUnits:String(maxByPrincipal.get('1000000000')),
  counterfactualOnly:true,actualQuoteAttemptedInThisReplay:false,currentVerified:false,candidateEligible:false,executable:false};
}

function projectAdditionalBudgetDashboard(m,a,bytes){
 const eq=(x,y)=>JSON.stringify(x)===JSON.stringify(y),pin=n=>RESEARCH_ARCHIVES.findIndex(p=>p.name===n);
 const manifestIndex=pin('base-2026-12-31-additional-archive-budget-manifest.json');
 requireEvidence(manifestIndex>=0&&a.manifestSHA256===RESEARCH_ARCHIVES[manifestIndex].sha&&m.sources.length===16);
 const find=ref=>{const i=pin(ref.name),p=RESEARCH_ARCHIVES[i];requireEvidence(i>=0&&p.sha===ref.sha256&&p.rawSha===ref.decodedSHA256);return bytes[i];};
 // Exact project replay binds all 32 original archive byte streams. No
 // runtime transport or new provider authorization is introduced.
 const r=projectAdditionalArchiveBudget(bytes[manifestIndex],m.sources.map(s=>({result:find(s.result),journal:find(s.journal)}))),v=r.exactHashViewOverlap;
 requireEvidence(eq(r,a)&&r.actualBilledCu===null&&r.actualRemainingQuota===null&&r.paidPlanAuthorized===false&&r.currentVerified===false&&r.executable===false&&
  v.actualRequestsSaved===0&&v.actualCuSaved===0&&v.safeToReuseEstablished===false&&r.runs.length===r.completedRuns&&m.sources.some(s=>s.id==='v3-shock-range-parity'));
 const asOfUtc=r.runs.map(x=>x.lastResponseUtc).reduce((a,b)=>Date.parse(a)>Date.parse(b)?a:b);
 return {asOfUtc,completedRuns:r.completedRuns,observedOriginRequests:r.observedOriginRequests,estimatedMethodCu:r.estimatedMethodCu,
  observedExactHashViewRecords:v.observedRecords,distinctExactMethodParamKeys:v.distinctExactMethodParamKeys,crossRunRepeatedKeys:v.crossRunRepeatedKeys,crossRunRepeatedOccurrences:v.crossRunRepeatedOccurrences,
  conflictingKeys:v.conflictingKeys,withinRunRepeatOccurrences:v.withinRunRepeatOccurrences,nominalRepeatMethodCu:v.nominalRepeatMethodCu,actualRequestsSaved:v.actualRequestsSaved,actualCuSaved:v.actualCuSaved,
  safeToReuseEstablished:false,actualBilledCu:null,actualRemainingQuota:null,paidPlanAuthorized:false,currentVerified:false,executable:false};
}

function projectWethDepthDashboard(bytes){
 const eq=(x,y)=>JSON.stringify(x)===JSON.stringify(y),get=n=>{const i=RESEARCH_ARCHIVES.findIndex(p=>p.name==='base-2026-12-31-weth-depth-'+n);requireEvidence(i>=0);return [RESEARCH_ARCHIVES[i],parseArchive(bytes[i],RESEARCH_ARCHIVES[i])];},
  [dp,d]=get('shock-declaration.json'),[mp,m]=get('shock-runner-manifest.json'),[ap,a]=get('shock-result.json.gz'),[jp,j]=get('shock-journal.jsonl.gz'),[,s]=get('size-ceiling-result.json'),
  safe=x=>x.currentVerified===false&&x.executable===false,flags=x=>safe(x)&&x.actualAeroFeeUnknown===true&&x.loanAvailability==='unknown'&&x.actualExecutionGasUsdcUnits===null;
 requireEvidence(a.sourceType==='actual_historical_depth_identity_only'&&a.status==='observed_depth_identity_only'&&a.failure===null&&flags(a)&&a.exactQuoteAttempted===false&&a.sourceBytecodeEquivalent===false&&
  flags(s)&&s.sourceType==='offline_conditional_mixed_depth_saturation_replay'&&s.actualQuoteAttempted===false&&s.actualConsumedInputVerified===false&&s.sources.result===ap.sha&&s.sources.resultRaw===ap.rawSha&&
  s.sources.journal===jp.sha&&s.sources.journalRaw===jp.rawSha&&s.sources.declaration===dp.sha&&a.declarationSHA256===dp.sha&&m.declarationSHA256===dp.sha&&a.journalSHA256===jp.rawSha&&
  eq(a.journal,j)&&a.requests===j.length&&d.requests.length===j.length&&eq(d.requests.map(({id,method,params,role})=>({id,method,params,role})),m.schedule)&&a.requests===d.bounds.maxOriginReads&&
  j.every((r,i)=>r.id===i+1&&r.role===d.requests[i].role&&r.method===d.requests[i].method&&eq(r.params,d.requests[i].params)&&Object.hasOwn(r,'result')&&!r.error));
 const gaps=j.slice(1).map((r,i)=>Date.parse(r.startedAt)-Date.parse(j[i].finishedAt));
 requireEvidence(j[0].result==='0x2105'&&gaps.every(g=>g>=d.bounds.minimumObservedPaceMs)&&a.blocks.length===d.blocks.length&&a.blocks.length===s.blocks.length&&
  eq(s.domain,['10000000','5000000000'])&&eq(s.principalUnits,['1000000000','5000000000'])&&d.uni.feePips===500&&eq(d.uni.precision,[18,6])&&d.aero.token0===d.uni.token0&&d.aero.token1===d.uni.token1);
 let completeHeads=0,marginalRows=0,marginalExcludedRows=0,marginalInconclusiveRows=0,tightenedRows=0,tightenedExcludedRows=0,tightenedInconclusiveRows=0,fiveThousandGrossExcludedRows=0,allSizeExcludedDirections=0;
 let reserves=null,loanFeeBps=null,assumedReserve=null;const heads=[],scenarios=new Map();
 const rawWords=(r,n)=>{requireEvidence(r&&typeof r.result==='string'&&new RegExp('^0x[0-9a-f]{'+n*64+'}$','i').test(r.result));return r.result.slice(2).match(/.{64}/g).map(w=>BigInt('0x'+w));};
 for(const [i,b] of a.blocks.entries()){
  const o=b.observation,bs=s.blocks[i],decl=d.blocks[i],h=b.head;
  requireEvidence(b.status==='historical_depth_identity_observed'&&b.canonicalRecheckMatched===true&&eq(h,decl.head)&&eq(h,bs.head)&&eq(o,bs.observation)&&flags(o)&&o.sourceBytecodeEquivalent===false&&o.depthBlockers.length===0);
  const scoped=j.filter(r=>r.headHash===h.hash),headers=scoped.filter(r=>['pre_header','post_header'].includes(r.role)),logs=scoped.find(r=>r.role==='exact_logs');
  requireEvidence(headers.length===2&&headers.every(r=>r.result.hash===h.hash)&&logs?.result.length===decl.expectedLogs.length);
  const value=(role,index=null)=>{const v=b.values.find(x=>x.role===role&&x.tokenIndex===index),r=j[(v?.journalId??0)-1];requireEvidence(v&&r&&r.role===role&&r.headHash===h.hash);return {v,r};};
  const {v:rv,r:rr}=value('aero_getReserves'),w=rawWords(rr,3),stored=[o.aeroStoredReserves.reserve0,o.aeroStoredReserves.reserve1];
  requireEvidence(eq(w.map(String),rv.decoded)&&eq(w.slice(0,2).map(String),stored)&&String(w[2])===o.aeroStoredReserves.lastTimestamp&&eq(stored,o.aeroTokenBalances));
  for(const k of [0,1]){const {v,r}=value('aero_token_balance',k);requireEvidence(String(rawWords(r,1)[0])===stored[k]&&eq(v.decoded,[stored[k]]));}
  const slot=value('v3_slot0'),sw=rawWords(slot.r,7),liq=value('v3_liquidity'),prem=value('reference_premium');
  requireEvidence(String(sw[0])===o.uniSqrtPriceX96&&Number(BigInt.asIntN(256,sw[1]))===o.uniTick&&String(rawWords(liq.r,1)[0])===o.uniActiveLiquidity&&String(rawWords(prem.r,1)[0])===o.premiumReferenceBps&&
   BigInt(o.uniActiveLiquidity)>0n&&o.premiumReferenceBps==='5');
  if(reserves===null){reserves=stored;loanFeeBps=Number(o.premiumReferenceBps);}else requireEvidence(eq(reserves,stored)&&loanFeeBps===Number(o.premiumReferenceBps));
  completeHeads++;let survivor=null;
  const cases=new Map(bs.cases.map(c=>[c.order,c]));requireEvidence(cases.size===2&&b.rows.length===decl.plannedRows.length);
  for(const order of ['UNI_AERO','AERO_UNI']){
   const c=cases.get(order);requireEvidence(c&&c.actualAeroFeeUnknown===true&&c.exactQuoteAttempted===false&&c.actualConsumedInputVerified===false&&flags(c)&&eq(c.domain,s.domain));
   const computed=analyzeMixedDepth({scope:'same_hash_verified_identity_conditional_zero_basic_fee',headHash:h.hash,tokenOrder:['WETH18','nativeUSDC6'],sqrtPriceX96:o.uniSqrtPriceX96,reserve0:stored[0],reserve1:stored[1],
    feePips:d.uni.feePips,order,domain:s.domain,principalUnits:s.principalUnits,premiumReferenceBps:o.premiumReferenceBps,assumedReserveUsdcUnits:'50000',
    actualAeroFeeUnknown:true,sourceBytecodeEquivalent:false,exactQuoteAttempted:false,currentVerified:false,executable:false});
   requireEvidence(eq(computed,c));
   for(const scenario of c.cases){
    const accum=scenarios.get(scenario.name)??{plannedRows:0,conditionallyExcluded:0,conditionalInconclusive:0,withheld:0,allSizeConditionalExcludedDirections:0};
    if(scenario.necessaryPositiveInterval===null)accum.allSizeConditionalExcludedDirections++;
    for(const row of scenario.rows){
     accum.plannedRows++;if(row.status==='conditional_excluded')accum.conditionallyExcluded++;else {requireEvidence(row.status==='conditional_inconclusive');accum.conditionalInconclusive++;}
     if(scenario.name==='gross_zero_basic_fee'){
      const orig=b.rows.find(r=>r.order===order&&r.principalUnits===row.principalUnits);requireEvidence(orig&&decl.plannedRows.some(r=>eq([r.order,r.principalUnits],[order,row.principalUnits]))&&orig.actualAeroFeeUnknown===true&&orig.exactQuoteAttempted===false&&safe(orig)&&
       orig.marginalRatioNumerator===c.continuousUpperCoefficients.A&&orig.marginalRatioDenominator===c.continuousUpperCoefficients.B);
      const marginal=BigInt(orig.principalUnits)*BigInt(orig.marginalRatioNumerator)/BigInt(orig.marginalRatioDenominator),gross=marginal-BigInt(orig.principalUnits);
      requireEvidence(orig.returnedUpperUnits===String(marginal)&&orig.grossUpperUsdcUnits===String(gross)&&BigInt(row.conditionalReturnedUpperUsdcUnits)<=marginal);
      marginalRows++;if(gross<=0n){requireEvidence(orig.status==='conditional_optimistic_gross_ceiling_nonpositive');marginalExcludedRows++;}else{requireEvidence(orig.status==='conditional_optimistic_gross_ceiling_inconclusive');marginalInconclusiveRows++;}
      if(row.principalUnits==='5000000000'&&row.status==='conditional_excluded')fiveThousandGrossExcludedRows++;
     }
     if(scenario.name==='reference_plus_assumed_reserve'){
      tightenedRows++;if(row.status==='conditional_excluded')tightenedExcludedRows++;else{
       requireEvidence(order==='AERO_UNI'&&row.principalUnits==='1000000000'&&survivor===null);survivor=row.conditionalAfterScenarioUpperUsdcUnits;tightenedInconclusiveRows++;
      }
      if(assumedReserve===null)assumedReserve=scenario.assumedReserveUsdcUnits;else requireEvidence(assumedReserve===scenario.assumedReserveUsdcUnits);
     }
    }
    if(scenario.name==='reference_plus_assumed_reserve'&&scenario.necessaryPositiveInterval===null)allSizeExcludedDirections++;
    scenarios.set(scenario.name,accum);
   }
  }
  requireEvidence(survivor!==null);heads.push({blockNumber:h.number,uniSqrtPriceX96:o.uniSqrtPriceX96,uniTick:o.uniTick,uniActiveLiquidityRaw:o.uniActiveLiquidity,survivingThousandAfterReserveUpperUsdcUnits:survivor});
 }
 requireEvidence(eq(Object.fromEntries(scenarios),s.coverage)&&completeHeads===a.coverage.completeHeads&&marginalRows===a.coverage.plannedRows&&marginalExcludedRows===a.coverage.conditionalOptimisticExcluded&&marginalInconclusiveRows===a.coverage.conditionalOptimisticInconclusive&&a.coverage.withheld===0&&tightenedRows===marginalRows);
 return {asOfUtc:a.finishedAt,originReads:a.requests,readCap:d.bounds.maxOriginReads,elapsedMs:Date.parse(a.finishedAt)-Date.parse(a.startedAt),minObservedPaceMs:Math.min(...gaps),
  plannedHeads:a.coverage.plannedHeads,completeHeads,marginalRows,marginalExcludedRows,marginalInconclusiveRows,withheldRows:a.coverage.withheld,tightenedRows,tightenedExcludedRows,tightenedInconclusiveRows,fiveThousandGrossExcludedRows,
  aeroReserveWethRaw:reserves[0],aeroReserveUsdcRaw:reserves[1],loanFeeBps,assumedGasReserveUsdcUnits:assumedReserve,heads,actualAeroFeeUnknown:true,actualQuoteAttempted:false,actualConsumedInputVerified:false,
  loanAvailability:'unknown',actualExecutionGasUsdcUnits:null,currentVerified:false,candidateEligible:false,executable:false,sizeDomainRawUnits:s.domain,allSizeExcludedDirections};
}

function projectWethDepthFeeDashboard(bytes){
 const eq=(x,y)=>JSON.stringify(x)===JSON.stringify(y),get=n=>{const i=RESEARCH_ARCHIVES.findIndex(p=>p.name==='base-2026-12-31-weth-depth-'+n);requireEvidence(i>=0);return [RESEARCH_ARCHIVES[i],parseArchive(bytes[i],RESEARCH_ARCHIVES[i])];},
  [dp,d]=get('fee-context-declaration.json'),[,m]=get('fee-context-runner-manifest.json'),[ap,a]=get('fee-context-result.json.gz'),[jp,j]=get('fee-context-journal.jsonl.gz'),[,s]=get('context-ceiling-result.json'),
  [dd,depthDecl]=get('shock-declaration.json'),[da,depth]=get('shock-result.json.gz'),[dj]=get('shock-journal.jsonl.gz'),[,size]=get('size-ceiling-result.json'),
  safe=x=>x.actualEffectiveExecutionFeeVerified===false&&x.actualConsumedInputVerified===false&&x.loanAvailability==='unknown'&&x.actualExecutionGasUsdcUnits===null&&x.currentVerified===false&&x.candidateEligible===false&&x.executable===false,
  word=x=>BigInt(x).toString(16).padStart(64,'0');
 const seals=(result,journal,declaration)=>({result:result.sha,resultRaw:result.rawSha,journal:journal.sha,journalRaw:journal.rawSha,declaration:declaration.sha});
 requireEvidence(s.sourceType==='offline_context_specific_nominal_fee_ceiling'&&eq(s.sources.depth,seals(da,dj,dd))&&eq(s.sources.fee,seals(ap,jp,dp))&&
  a.sourceType==='actual_historical_contextual_fee_only'&&a.status==='observed_contextual_fee_only'&&a.failure===null&&safe(a)&&safe(s)&&safe(d)&&a.exactQuoteAttempted===false&&s.actualQuoteAttempted===false&&
  a.declarationSHA256===dp.sha&&m.declarationSHA256===dp.sha&&a.journalSHA256===jp.rawSha&&eq(a.journal,j)&&d.sourcePins.depthDeclaration===dd.sha&&d.sourcePins.depthResultGzip===da.sha&&d.sourcePins.depthResultRaw===da.rawSha&&d.sourcePins.depthJournalGzip===dj.sha&&d.sourcePins.depthJournalRaw===dj.rawSha&&
  j.length===a.requests&&a.requests===d.bounds.maxOriginReads&&a.requests===d.requests.length&&eq(d.requests.map(({id,method,params,role})=>({id,method,params,role})),m.schedule)&&
  j.every((r,i)=>r.id===i+1&&r.role===d.requests[i].role&&r.method===d.requests[i].method&&eq(r.params,d.requests[i].params)&&!r.error&&Object.hasOwn(r,'result')));
 const gaps=j.slice(1).map((r,i)=>Date.parse(r.startedAt)-Date.parse(j[i].finishedAt));
 requireEvidence(gaps.every(g=>g>=d.bounds.minimumObservedPaceMs)&&j[0].result==='0x2105'&&eq(a.retainedRows,d.retainedRows)&&a.retainedRows.length===s.plannedPriorRows&&a.blocks.length===d.blocks.length&&a.blocks.length===s.rows.length&&
  depth.blocks.length===size.blocks.length&&size.coverage.reference_plus_assumed_reserve.conditionallyExcluded===s.priorConditionallyExcludedRows);
 let priorExcluded=0,contextExcluded=0,contextInconclusive=0,observedFeeGetters=0;const heads=[];
 for(const r of a.retainedRows){
  const b=depth.blocks.find(x=>eq(x.head,r.head)),z=size.blocks.find(x=>eq(x.head,r.head)),orig=b?.rows.find(x=>x.order===r.order&&x.principalUnits===r.principalUnits),
   scenario=z?.cases.find(x=>x.order===r.order)?.cases.find(x=>x.name==='reference_plus_assumed_reserve')?.rows.find(x=>x.principalUnits===r.principalUnits);
  requireEvidence(orig&&scenario&&Object.keys(orig).every(k=>eq(orig[k],r[k])));
  if(scenario.status==='conditional_excluded'){requireEvidence(r.feeFollowup==='conditional_exclusion_no_fee_query');priorExcluded++;}
  else requireEvidence(scenario.status==='conditional_inconclusive'&&r.feeFollowup==='selected_context_only'&&r.order==='AERO_UNI'&&r.principalUnits==='1000000000');
 }
 const seen=new Set(),base='0x0000000000000000000000000000000000000000';
 for(const [i,b] of a.blocks.entries()){
  const block=depth.blocks.find(x=>eq(x.head,b.head)),z=size.blocks.find(x=>eq(x.head,b.head)),c=b.context,r=s.rows[i],plan=d.blocks[i];
  requireEvidence(block&&z&&eq(plan.head,b.head)&&eq(plan.context,c)&&eq(r.head,b.head)&&!seen.has(b.head.hash)&&b.canonicalRecheckMatched===true&&b.status==='observed_contextual_fee_only'&&
   c.amountIn0Units==='0'&&c.amountIn1Units==='1000000000'&&c.pool===depthDecl.aero.poolId&&c.reserve0===block.observation.aeroStoredReserves.reserve0&&c.reserve1===block.observation.aeroStoredReserves.reserve1);
  seen.add(b.head.hash);
  const headers=j.filter(x=>x.headHash===b.head.hash&&['pre_header','post_header'].includes(x.role));requireEvidence(headers.length===2&&headers.every(x=>x.result.hash===b.head.hash));
  const roles=['base_fee_zero_sender','total_fee_zero_sender','total_fee_metaquoter_sender_argument'];
  requireEvidence(b.feeObservations.length===3);
  for(const [k,obs] of b.feeObservations.entries()){
   const raw=j[obs.journalId-1],spec=d.requests[obs.journalId-1],call=raw?.params[0],sender=obs.senderArgument;
   requireEvidence(raw&&raw.role===roles[k]&&obs.role===roles[k]&&spec.senderArgument===sender&&spec.callFrom===obs.callFrom&&obs.callFrom==='unspecified_provider_default_no_impersonation'&&Object.keys(call).length===2&&
    (k===2?sender!==base:sender===base)&&raw.params[1]===b.head.hash&&call.data.toLowerCase()===(k===0?'0xdf29d5bb':'0xdb6b39b4')+word(c.pool)+word(sender)+word(c.amountIn0Units)+word(c.amountIn1Units)+word(c.reserve0)+word(c.reserve1)&&
    typeof raw.result==='string'&&new RegExp('^0x[0-9a-f]{'+(k===0?64:192)+'}$','i').test(raw.result));
   const words=raw.result.slice(2).match(/.{64}/g).map(w=>BigInt('0x'+w));
   requireEvidence(String(words[0])===obs.feeBps&&obs.feeBps==='30'&&(k===0?obs.mevFeeBps===null&&obs.toxic===null:String(words[1])===obs.mevFeeBps&&obs.mevFeeBps==='0'&&words[2]===0n&&obs.toxic===false));observedFeeGetters++;
  }
  const o=block.observation,prior=z.cases.find(x=>x.order==='AERO_UNI').cases.find(x=>x.name==='reference_plus_assumed_reserve').rows.find(x=>x.principalUnits===c.amountIn1Units);
  requireEvidence(prior.status==='conditional_inconclusive'&&r.priorZeroContextAfterReserveUpperUsdcUnits===prior.conditionalAfterScenarioUpperUsdcUnits);
  const computed=analyzeContextualAeroFirstFee({order:'AERO_UNI',scope:'same_hash_verified_identity_conditional_zero_basic_fee',headHash:b.head.hash,reserve0:c.reserve0,reserve1:c.reserve1,sqrtPriceX96:o.uniSqrtPriceX96,
   feePips:depthDecl.uni.feePips,premiumReferenceBps:o.premiumReferenceBps,assumedReserveUsdcUnits:'50000',actualAeroFeeUnknown:true,sourceBytecodeEquivalent:false,exactQuoteAttempted:false,currentVerified:false,executable:false},b);
  requireEvidence(eq(r,{head:b.head,priorZeroContextAfterReserveUpperUsdcUnits:prior.conditionalAfterScenarioUpperUsdcUnits,...computed}));
  if(computed.status==='conditional_context_gross_excluded')contextExcluded++;else{requireEvidence(computed.status==='conditional_context_gross_inconclusive');contextInconclusive++;}
  heads.push({blockNumber:b.head.number,priorZeroFeeAfterReserveUpperUsdcUnits:prior.conditionalAfterScenarioUpperUsdcUnits,contextGrossUpperUsdcUnits:computed.conditionalGrossUpperUsdcUnits,
   contextAfterReferenceFeeUpperUsdcUnits:computed.conditionalAfterReferenceFeeUpperUsdcUnits,contextAfterAssumedReserveUpperUsdcUnits:computed.conditionalAfterAssumedReserveUpperUsdcUnits});
 }
 requireEvidence(priorExcluded===s.priorConditionallyExcludedRows&&heads.length===s.observedContextRows&&contextExcluded===s.contextConditionallyExcludedRows&&contextInconclusive===s.contextConditionallyInconclusiveRows&&
  eq(a.coverage,{plannedContexts:d.selectedContexts,observedContexts:heads.length,observedFeeGetters,retainedExclusions:priorExcluded})&&observedFeeGetters===d.selectedFeeReads&&priorExcluded+heads.length===s.plannedPriorRows);
 return {asOfUtc:a.finishedAt,originReads:a.requests,readCap:d.bounds.maxOriginReads,elapsedMs:Date.parse(a.finishedAt)-Date.parse(a.startedAt),minObservedPaceMs:Math.min(...gaps),
  plannedContexts:d.selectedContexts,observedContexts:heads.length,observedFeeGetters,plannedPriorRows:s.plannedPriorRows,priorConditionallyExcludedRows:priorExcluded,contextConditionallyExcludedRows:contextExcluded,contextConditionallyInconclusiveRows:contextInconclusive,
  nominalPrincipalUsdcUnits:a.blocks[0].context.amountIn1Units,observedBaseFeeBps:Number(a.blocks[0].feeObservations[0].feeBps),totalZeroSenderFeeBps:Number(a.blocks[0].feeObservations[1].feeBps),totalMetaquoterArgumentFeeBps:Number(a.blocks[0].feeObservations[2].feeBps),totalFeeMevBps:Number(a.blocks[0].feeObservations[1].mevFeeBps),totalFeeToxic:false,
  loanFeeBps:5,assumedGasReserveUsdcUnits:'50000',heads,actualEffectiveExecutionFeeVerified:false,actualQuoteAttempted:false,actualConsumedInputVerified:false,loanAvailability:'unknown',actualExecutionGasUsdcUnits:null,currentVerified:false,candidateEligible:false,executable:false};
}

function projectAeroClHoldingsDashboard(bytes){
 const eq=(x,y)=>JSON.stringify(x)===JSON.stringify(y),get=n=>{const i=RESEARCH_ARCHIVES.findIndex(p=>p.name===n);requireEvidence(i>=0);return [RESEARCH_ARCHIVES[i],parseArchive(bytes[i],RESEARCH_ARCHIVES[i])];},
  prefix='base-2026-12-31-aero-cl-spacing1-holdings-', [dp,d]=get(prefix+'declaration.json'),[,a]=get(prefix+'result.json.gz'),[,j]=get(prefix+'journal.jsonl.gz'),
  [,stageA]=get('base-2026-12-31-aero-new-registry-discovery-result.json.gz'),[bp,b]=get('base-2026-12-31-aero-new-cl-qualification-result.json.gz'),
  [bd]=get('base-2026-12-31-aero-new-cl-qualification-declaration.json'),[,bj]=get('base-2026-12-31-aero-new-cl-qualification-journal.jsonl.gz'),
  safe=x=>x.currentVerified===false&&x.candidateEligible===false&&x.executable===false&&x.sourceBytecodeEquivalence===false&&x.quoteAttempted===false&&x.hookInvoked===false&&x.effectiveFeeVerified===false&&x.actualConsumedInputVerified===false,
  symbol=new Map([['0x60a3e35cc302bfa44cb288bc5a4f316fdb1adb42','EURC'],['0x833589fcd6edb6e08f4c7c32d4f71b54bda02913','USDC'],['0xd9aaec86b65d86f6a7b5b1b0c42ffa531710b6ca','USDbC']]),
  word=x=>BigInt(x).toString(16).padStart(64,'0');
 requireEvidence(a.sourceType==='historical_literal_holdings_identity_only'&&a.status==='observed_identity_and_literal_holdings'&&a.failure===null&&a.manifestSHA256===dp.sha&&safe(a)&&safe(d)&&a.canonicalRecheckMatched===true&&
  eq(a.head,d.head)&&eq(a.head,b.head)&&eq(a.head,stageA.head)&&Object.values(d.sourceRefs).every(([n,h])=>RESEARCH_ARCHIVES.find(p=>p.name===n)?.sha===h)&&d.priorDeclarationSHA256===bd.sha&&b.declarationSHA256===bd.sha&&
  b.canonicalRecheckMatched===true&&eq(b.journal,bj)&&a.requests===j.length&&eq(a.journal,j)&&a.requests===d.maxOriginReads&&d.requests.length===j.length&&
  j.every((r,i)=>r.id===i+1&&r.role===d.requests[i].role&&r.method===d.requests[i].method&&eq(r.params,d.requests[i].params)&&!r.error&&Object.hasOwn(r,'result')));
 const gaps=j.slice(1).map((r,i)=>Date.parse(r.startedAt)-Date.parse(j[i].finishedAt));
 requireEvidence(j[0].result==='0x2105'&&j[1].result.hash===a.head.hash&&j.at(-1).result.hash===a.head.hash&&gaps.every(g=>g>=d.minimumObservedPaceMs)&&eq(a.registrySlots,d.registrySlots)&&eq(a.excluded,d.excluded));
 const earlierSlots=stageA.lookups.filter(x=>x.factoryRole==='cl');
 requireEvidence(earlierSlots.length===a.registrySlots.length&&earlierSlots.length===b.coverage.stageACLSlots&&a.registrySlots.every((x,i)=>eq([x.pair,x.spacing,x.poolAddress,x.status],[earlierSlots[i].pair,earlierSlots[i].tickSpacing,earlierSlots[i].poolAddress,earlierSlots[i].status])));
 const excluded=b.pools.find(x=>x.poolAddress===a.excluded.poolAddress);
 requireEvidence(excluded&&excluded.pair===a.excluded.pair&&excluded.tickSpacing===a.excluded.tickSpacing&&excluded.data.inRangeLiquidityUnits==='0'&&a.excluded.inRangeLiquidityUnits==='0'&&
  a.excluded.reason==='zero_in_range_not_proof_of_absence_of_balance_or_directional_depth');
 let priorRuntimeFingerprintMatches=0,linkedLibraryRuntimeBytes=null;const runtimeIds=new Set();
 for(const v of a.runtimes){
  const r=j[v.receiptId-1],spec=d.requests[v.receiptId-1];
  requireEvidence(r&&spec&&r.method==='eth_getCode'&&r.role===v.role&&r.params[0].toLowerCase()===v.address&&r.params[1]===a.head.hash&&typeof r.result==='string'&&/^0x(?:[0-9a-f]{2})+$/i.test(r.result)&&
   v.bytes===(r.result.length-2)/2&&keccak256(r.result)===v.keccak256&&!runtimeIds.has(r.id)&&v.sourceBytecodeEquivalence===false);
  runtimeIds.add(r.id);
  if(spec.expectedKeccak256===null){
   requireEvidence(v.role==='linked_library_code'&&v.address===d.linkedLibrary&&v.expectedFingerprintMatched===null&&linkedLibraryRuntimeBytes===null);
   linkedLibraryRuntimeBytes=v.bytes;
  }else{
   requireEvidence(v.expectedFingerprintMatched===true&&v.keccak256===spec.expectedKeccak256&&bj.some(old=>old.method==='eth_getCode'&&old.params[0].toLowerCase()===v.address&&old.params[1]===a.head.hash&&old.result===r.result));priorRuntimeFingerprintMatches++;
  }
 }
 requireEvidence(runtimeIds.size===j.filter(r=>r.method==='eth_getCode').length&&linkedLibraryRuntimeBytes>0);
 const holdingIds=new Set(),pools=d.targets.map(t=>{
  const p=b.pools.find(x=>x.poolAddress===t.poolAddress);
  requireEvidence(p&&p.status==='observed_identity_only'&&p.pair===t.pair&&p.tickSpacing===1&&p.tickSpacing===t.tickSpacing&&eq(p.tokenAddresses,t.tokenAddresses)&&eq(p.data.slot0,t.slot0)&&
   p.data.inRangeLiquidityUnits===t.inRangeLiquidityUnits&&BigInt(p.data.inRangeLiquidityUnits)>0n&&p.data.resolvedHook===t.resolvedHook&&p.data.rawHookOverride===t.rawHookOverride&&p.hookInvoked===false);
  const holdings=t.tokenAddresses.map((token,i)=>{
   const h=a.holdings.find(x=>x.poolAddress===t.poolAddress&&x.tokenAddress===token&&x.coinIndex===i),r=j[(h?.receiptId??0)-1],spec=d.requests[(h?.receiptId??0)-1];
   requireEvidence(h&&r&&spec&&h.decimals===t.tokenDecimals[i]&&symbol.has(token)&&h.status==='observed_literal_holding'&&uint(h.holdingRaw)&&h.swapSpendabilityVerified===false&&!holdingIds.has(r.id)&&
    r.method==='eth_call'&&r.role==='token_holding'&&r.params[1]===a.head.hash&&r.params[0].to.toLowerCase()===token&&r.params[0].data.toLowerCase()==='0x70a08231'+word(t.poolAddress)&&
    /^0x[a-f0-9]{64}$/i.test(r.result)&&BigInt(r.result)===BigInt(h.holdingRaw)&&spec.poolAddress===t.poolAddress&&spec.coinIndex===i&&spec.tokenAddress===token);
   holdingIds.add(r.id);return {symbol:symbol.get(token),decimals:h.decimals,holdingRaw:h.holdingRaw};
  });return {pair:t.pair,spacing:t.tickSpacing,holdings};
 });
 requireEvidence(holdingIds.size===a.holdings.length&&holdingIds.size===j.filter(r=>r.role==='token_holding').length&&eq(a.coverage,{registrySlots:earlierSlots.length,selectedPools:pools.length,excludedZeroInRange:1,plannedHoldings:holdingIds.size,observedHoldings:holdingIds.size}));
 return {asOfUtc:a.finishedAt,blockNumber:a.head.number,originReads:a.requests,readCap:d.maxOriginReads,elapsedMs:Date.parse(a.finishedAt)-Date.parse(a.startedAt),minObservedPaceMs:Math.min(...gaps),...a.coverage,
  priorRuntimeFingerprintMatches,linkedLibraryRuntimeBytes,linkedLibraryFingerprintObserved:true,pools,excludedPair:a.excluded.pair,excludedInRangeLiquidityRaw:a.excluded.inRangeLiquidityUnits,
  sourceBytecodeEquivalence:false,swapSpendabilityVerified:false,usableLiquidityVerified:false,quoteAttempted:false,hookInvoked:false,effectiveFeeVerified:false,actualConsumedInputVerified:false,currentVerified:false,candidateEligible:false,executable:false};
}

// Verify the actual fresh range, raw returned identities and frozen sign
// selection. This is historical returned event data, never price or state.
function projectProspectiveRange(bytes){
 const eq=(x,y)=>JSON.stringify(x)===JSON.stringify(y),get=n=>{const i=RESEARCH_ARCHIVES.findIndex(p=>p.name==='base-2026-12-31-weth-prospective-range-'+n);requireEvidence(i>=0);return [RESEARCH_ARCHIVES[i],parseArchive(bytes[i],RESEARCH_ARCHIVES[i])];},
  [dp,d]=get('declaration.json'),[,m]=get('runner-manifest.json'),[ap,a]=get('result.json.gz'),[jp,j]=get('journal.jsonl.gz'),p=a.projection,
  safe=x=>x.currentVerified===false&&x.providerCompletenessProven===false&&x.headerConsensusIndependentlyVerified===false&&x.transactionBoundaryStateVerified===false&&x.exactQuoteAttempted===false&&x.candidateEligible===false&&x.executable===false;
 requireEvidence(safe(a)&&safe(d)&&a.sourceType==='actual_historical_range_flow_only'&&a.status==='observed_historical_range_flow_only'&&a.failure===null&&p.rangeEndpointsMatched===true&&
  a.declarationSHA256===dp.sha&&m.declarationSHA256===dp.sha&&a.journalSHA256===jp.rawSha&&eq(a.journal,j)&&a.requests===j.length&&a.requests<=d.bounds.maxOriginReads&&
  j.every((r,i)=>r.id===i+1&&!r.error&&Object.hasOwn(r,'result')&&['eth_chainId','eth_getBlockByNumber','eth_getLogs'].includes(r.method)));
 const gaps=j.slice(1).map((r,i)=>Date.parse(r.startedAt)-Date.parse(j[i].finishedAt));requireEvidence(gaps.every(g=>g>=d.bounds.minimumObservedPaceMs)&&j[0].result==='0x2105');
 const [first,last,anchor]=[p.window.firstBlock,p.window.lastBlock,p.anchor.number].map(BigInt);
 requireEvidence(first===anchor-BigInt(d.window.firstOffset)&&last===anchor-BigInt(d.window.lastOffset)&&first>BigInt(d.window.priorExcludedThroughBlock)&&last-first+1n===BigInt(d.bounds.blocks));
 const latest=j.filter(x=>x.role==='anchor_latest');requireEvidence(latest.length===1&&eq(latest[0].params,['latest',false])&&latest[0].result.hash===p.anchor.hash&&j.find(x=>x.role==='anchor_post').result.hash===p.anchor.hash);
 for(const [name,num] of [['first',first],['last',last],['anchor',anchor]]){
  const pre=j.find(r=>r.role===(name==='anchor'?'anchor_latest':name+'_pre')),post=j.find(r=>r.role===name+'_post');
  requireEvidence(pre&&post&&BigInt(pre.result.number)===num&&BigInt(post.result.number)===num&&pre.result.hash===post.result.hash);
 }
 const ranges=j.filter(x=>x.role==='range'),raw=[];
 requireEvidence(ranges.length===d.bounds.ranges&&d.addresses.length===d.pools.length&&new Set(d.addresses).size===d.addresses.length);
 for(const [i,r] of ranges.entries()){
  const q=r.params[0],lo=first+BigInt(i*d.bounds.rangeBlocks),hi=lo+BigInt(d.bounds.rangeBlocks)-1n;
  requireEvidence(r.method==='eth_getLogs'&&BigInt(q.fromBlock)===lo&&BigInt(q.toBlock)===hi&&hi<=last&&eq(q.address.map(x=>x.toLowerCase()),d.addresses.map(x=>x.toLowerCase()))&&
   r.result.every(l=>BigInt(l.blockNumber)>=lo&&BigInt(l.blockNumber)<=hi&&l.removed===false&&d.addresses.some(x=>x.toLowerCase()===l.address.toLowerCase())));raw.push(...r.result);
 }
 const key=l=>JSON.stringify([l.address.toLowerCase(),l.blockHash,String(BigInt(l.blockNumber)),l.transactionHash,String(BigInt(l.transactionIndex)),String(BigInt(l.logIndex)),l.topics,l.data]),
  rawKeys=raw.map(key),projectedKeys=p.returnedLogs.map(key);
 requireEvidence(new Set(rawKeys).size===raw.length&&new Set(projectedKeys).size===p.returnedLogs.length&&eq(rawKeys.sort(),projectedKeys.sort())&&p.returnedLogCount===raw.length);
 const swapTopics={'uniswap-v3':'0xc42079f94a6350d7e6235f29174924f928cc2ac818eb64fed8004e115fbcca67','pancakeswap-v3':'0x19b47279256b2a23a1665c810c8d55a1758940ee09377d4f8d26497a3577dc83'};
 const swaps=[];
 for(const l of p.returnedLogs){
  const pool=d.pools.find(x=>x.poolId.toLowerCase()===l.address.toLowerCase());requireEvidence(pool);
  if(l.topics[0]===swapTopics[pool.venue]){
   requireEvidence(l.kind==='Swap'&&l.topics.length===3);const w=l.data.slice(2).match(/.{64}/g);
   requireEvidence(w.length===(pool.venue==='uniswap-v3'?5:7));const signed=BigInt.asIntN(256,BigInt('0x'+w[1]));
   requireEvidence(l.signedNativeUsdcDeltaUnits===String(signed));swaps.push(l);
  }else requireEvidence(l.kind!=='Swap');
 }
 let cells=0;requireEvidence(p.blocks.length===d.bounds.blocks&&p.completedRangeBlocks===d.bounds.blocks&&p.rawRetainedRangeBlocks===d.bounds.blocks&&p.plannedBlocks===d.bounds.blocks);
 for(const [i,b] of p.blocks.entries()){
  const n=String(first+BigInt(i)),logs=p.returnedLogs.filter(l=>l.blockNumber===n);
  requireEvidence(b.blockNumber===n&&b.cells.length===d.addresses.length&&eq(b.cells.map(c=>c.address.toLowerCase()),d.addresses.map(x=>x.toLowerCase())));
  for(const c of b.cells){const count=logs.filter(l=>l.address.toLowerCase()===c.address.toLowerCase()).length;requireEvidence(c.returnedLogCount===count&&c.rawReturnedLogCount===count);cells++;}
 }
 const threshold=BigInt(d.selection.thresholdNativeUsdcUnits),pos=swaps.filter(l=>BigInt(l.signedNativeUsdcDeltaUnits)>=threshold),neg=swaps.filter(l=>BigInt(l.signedNativeUsdcDeltaUnits)<=-threshold);
 requireEvidence(p.plannedPoolBlockCells===cells&&p.selection.length===2&&p.selection[0].sign==='positive'&&p.selection[1].sign==='negative'&&
  p.selection[0].eligibleRows===pos.length&&p.selection[1].eligibleRows===neg.length&&pos.length===1&&neg.length===0&&eq(p.selection[0].selected,pos[0])&&p.selection[1].selected===null&&p.anchors.length===1&&p.exactAnchorsPlanned===1&&p.exactAnchorsReconciled===1);
 const selected=pos[0],pool=d.pools.find(x=>x.poolId===selected.address),k=p.anchors[0],event=k.event,parent=k.parent;
 requireEvidence(k.exactLogIdentityMatched===true&&k.status==='historical_exact_selected_anchor'&&k.selectedBlock===selected.blockNumber&&k.expectedHash===selected.blockHash&&event.hash===selected.blockHash&&
  event.number===selected.blockNumber&&event.parentHash===parent.hash&&BigInt(event.number)===BigInt(parent.number)+1n);
 for(const [role,h] of [['event',event],['parent',parent]])requireEvidence(['pre','post'].every(s=>{const r=j.find(x=>x.role===role+'_'+s);return r&&r.result.hash===h.hash&&BigInt(r.result.number)===BigInt(h.number);}));
 const exact=j.find(r=>r.role==='event_exact_logs');requireEvidence(exact&&exact.params[0].blockHash===event.hash&&eq(exact.result.map(key).sort(),p.returnedLogs.filter(l=>l.blockHash===event.hash).map(key).sort()));
 return {rangeAsOfUtc:a.finishedAt,rangeOriginReads:a.requests,rangeReadCap:d.bounds.maxOriginReads,rangeElapsedMs:Date.parse(a.finishedAt)-Date.parse(a.startedAt),rangeMinObservedPaceMs:Math.min(...gaps),
  firstBlock:p.window.firstBlock,lastBlock:p.window.lastBlock,sampledBlocks:p.completedRangeBlocks,poolBlockCells:cells,returnedLogs:raw.length,returnedSwaps:swaps.length,positiveEligibleEvents:pos.length,negativeEligibleEvents:neg.length,
  selectedVenue:pool.venue,selectedFeePips:pool.feePips,selectedSignedUsdcUnits:selected.signedNativeUsdcDeltaUnits,parentBlock:parent.number,eventBlock:event.number,exactAnchorsReconciled:p.exactAnchorsReconciled};
}

function projectProspectiveWeth(bytes){
 const range=projectProspectiveRange(bytes),eq=(x,y)=>JSON.stringify(x)===JSON.stringify(y),get=n=>{const i=RESEARCH_ARCHIVES.findIndex(p=>p.name==='base-2026-12-31-weth-prospective-'+n);requireEvidence(i>=0);return [RESEARCH_ARCHIVES[i],parseArchive(bytes[i],RESEARCH_ARCHIVES[i])];},
  [dp,d]=get('spot-declaration.json'),[,m]=get('spot-manifest.json'),[ap,a]=get('spot-result.json.gz'),[jp,j]=get('spot-journal.jsonl.gz'),
  [rd]=get('range-declaration.json'),[rr,rawRange]=get('range-result.json.gz'),[rj]=get('range-journal.jsonl.gz'),
  safe=x=>x.currentVerified===false&&x.candidateEligible===false&&x.executable===false;
 requireEvidence(a.sourceType==='actual_historical_aggregate_spot_liquidity'&&a.status==='observed_aggregate_spot_liquidity_only'&&a.failure===null&&safe(a)&&safe(d)&&a.exactQuoteAttempted===false&&
  a.independentDirectGetterParityAtNewHeads===false&&a.providerCompletenessProven===false&&a.sourceBytecodeEquivalent===false&&a.transactionBoundaryStateVerified===false&&
  a.declarationSHA256===dp.sha&&m.declarationSHA256===dp.sha&&a.journalSHA256===jp.rawSha&&eq(a.journal,j)&&a.requests===j.length&&a.requests===d.requests.length&&a.requests===d.bounds.maxOriginReads&&
  d.sourcePins.resultGzip===rr.sha&&d.sourcePins.resultRaw===rr.rawSha&&d.sourcePins.journalGzip===rj.sha&&d.sourcePins.journalRaw===rj.rawSha&&d.sourcePins.declaration===rd.sha&&d.sourceRangeFinishedAt===range.rangeAsOfUtc&&eq(m.sourcePins,d.sourcePins)&&
  j.every((r,i)=>r.id===i+1&&r.role===d.requests[i].role&&r.method===d.requests[i].method&&eq(r.params,d.requests[i].params)&&!r.error&&Object.hasOwn(r,'result')));
 const gaps=j.slice(1).map((r,i)=>Date.parse(r.startedAt)-Date.parse(j[i].finishedAt)),anchor=rawRange.projection.anchors[0];
 requireEvidence(gaps.every(g=>g>=d.bounds.minimumObservedPaceMs)&&j[0].result==='0x2105'&&a.blocks.length===d.blocks.length&&a.blocks.length===d.plannedHeads&&
  eq(a.blocks.map(b=>b.head),[anchor.parent,anchor.event]));
 const aggregate=new Interface(['function multicall((address target,uint256 gasLimit,bytes callData)[] calls) returns(uint256 blockNumber,(bool success,uint256 gasUsed,bytes returnData)[] returnData)']);
 const quantity=(raw,n=1)=>{requireEvidence(typeof raw==='string'&&new RegExp('^0x[0-9a-f]{'+64*n+'}$','i').test(raw));return raw.slice(2).match(/.{64}/g).map(x=>BigInt('0x'+x));};
 let completeHeads=0,poolHeadObservations=0,aggregateChildReads=0,plannedRows=0,grossNonpositiveRows=0,referenceFeeNonpositiveRows=0,inconclusiveRows=0,withheldRows=0;
 const heads=[],fees=new Set();
 for(const [i,b] of a.blocks.entries()){
  const spec=d.blocks[i],h=b.head,o=b.observation;
  requireEvidence(eq(spec.head,h)&&b.canonicalRecheckMatched===true&&b.status==='historical_aggregate_spot_liquidity_observed'&&b.rows.length===spec.rows.length&&b.subs.length===spec.chunks.flat().length&&o.pools.length===spec.pools.length);
  const scoped=j.filter(x=>x.headHash===h.hash),headers=scoped.filter(x=>['pre_header','post_header'].includes(x.role)),aggregates=scoped.filter(x=>x.role==='aggregate');
  requireEvidence(headers.length===2&&headers.every(r=>r.result.hash===h.hash)&&aggregates.length===spec.chunks.length);
  for(const [k,raw] of aggregates.entries()){
   const chunk=spec.chunks[k],children=b.subs.filter(x=>x.chunkIndex===k);
   const expectedInput=aggregate.encodeFunctionData('multicall',[chunk.map(x=>({target:x.target,gasLimit:x.gasLimit,callData:x.callData}))]);
   const [number,output]=aggregate.decodeFunctionResult('multicall',raw.result);
   requireEvidence(raw.params[0].data===expectedInput&&raw.params[1]===h.hash&&String(number)===h.number&&aggregate.encodeFunctionResult('multicall',[number,output]).toLowerCase()===raw.result.toLowerCase()&&children.length===chunk.length&&output.length===chunk.length);
   for(const [q,c] of children.entries()){
    const target=chunk[q],v=output[q];requireEvidence(c.subcallIndex===q&&c.originJournalId===raw.id&&eq([c.target,c.fn,c.poolId,c.callData,c.gasLimit],[target.target,target.fn,target.poolId,target.callData,target.gasLimit])&&
     v.success===true&&String(v.gasUsed)===c.gasUsed&&v.returnData===c.rawResult&&v.gasUsed>0n&&v.gasUsed<=600000n);aggregateChildReads++;
   }
  }
  const rawPrem=b.subs.find(x=>x.fn==='FLASHLOAN_PREMIUM_TOTAL');requireEvidence(rawPrem&&String(quantity(rawPrem.rawResult)[0])===o.premiumReferenceBps&&o.premiumReferenceBps==='5');fees.add(o.premiumReferenceBps);
  const pools=new Map(o.pools.map(p=>[p.poolId,p]));requireEvidence(pools.size===spec.pools.length&&pools.size===4);
  for(const p of pools.values()){
   const sp=spec.pools.find(x=>x.poolId===p.poolId),slot=b.subs.find(x=>x.poolId===p.poolId&&x.fn==='slot0'),liq=b.subs.find(x=>x.poolId===p.poolId&&x.fn==='liquidity'),fee=b.subs.find(x=>x.poolId===p.poolId&&x.fn==='fee');
   requireEvidence(sp&&eq(p.block,h)&&p.sourceType==='aggregate_child_receipt_not_independent_direct'&&p.sourceBytecodeEquivalent===false&&safe({currentVerified:p.currentVerified,candidateEligible:false,executable:p.executable})&&
    eq([p.token0,p.token1,p.feePips,p.tickSpacing],[sp.token0,sp.token1,sp.feePips,sp.tickSpacing])&&slot&&liq&&fee&&String(quantity(slot.rawResult,7)[0])===p.sqrtPriceX96&&
    Number(BigInt.asIntN(256,quantity(slot.rawResult,7)[1]))===p.tick&&String(quantity(liq.rawResult)[0])===p.activeLiquidity&&BigInt(p.activeLiquidity)>0n&&Number(quantity(fee.rawResult)[0])===p.feePips&&
    eq(p.slot0,slot)&&eq(p.liquidityReceipt,liq));poolHeadObservations++;
  }
  const best=new Map();
  for(const [k,r] of b.rows.entries()){
   const row=spec.rows[k],principal=BigInt(r.principalUnits);plannedRows++;
   requireEvidence(eq([r.pair,r.principalUnits,r.poolIds,r.tokenOrder],[row.pair,row.principalUnits,row.poolIds,row.tokenOrder])&&r.legs.length===2&&safe(r)&&r.exactQuoteAttempted===false&&r.loanAvailability==='unknown'&&r.actualExecutionGasUsdcUnits===null);
   let input=principal;
   for(const [q,l] of r.legs.entries()){
    const p=pools.get(l.poolId),ratio=BigInt(p.sqrtPriceX96)**2n,Q=2n**192n;
    requireEvidence(l.poolId===r.poolIds[q]&&l.tokenIn===r.tokenOrder[q]&&l.tokenOut===r.tokenOrder[q+1]&&l.inputUpperUnits===String(input)&&
     ((l.tokenIn===p.token0&&l.tokenOut===p.token1)||(l.tokenIn===p.token1&&l.tokenOut===p.token0)));
    const net=input*(1000000n-BigInt(p.feePips))/1000000n,out=l.tokenIn===p.token0?net*ratio/Q:net*Q/ratio;
    requireEvidence(l.outputUpperUnits===String(out));input=out;
   }
   const gross=input-principal,fee=(principal*BigInt(o.premiumReferenceBps)+9999n)/10000n,after=gross-fee,afterReserve=after-BigInt(d.gasReserveUsdcUnits);
   requireEvidence(r.returnedUpperUnits===String(input)&&r.grossUpperUsdcUnits===String(gross)&&r.afterReferenceFeeUpperUsdcUnits===String(after)&&r.afterReferenceFeeAndAssumedReserveUpperUsdcUnits===String(afterReserve));
   if(gross<=0n){requireEvidence(r.status==='conditional_ceiling_gross_nonpositive');grossNonpositiveRows++;}
   else if(after<=0n){requireEvidence(r.status==='conditional_ceiling_reference_fee_nonpositive');referenceFeeNonpositiveRows++;}
   else {requireEvidence(false);}
   if(!best.has(r.principalUnits)||gross>BigInt(best.get(r.principalUnits).grossUpperUsdcUnits))best.set(r.principalUnits,r);
  }
  const ten=best.get('10000000'),thousand=best.get('1000000000');requireEvidence(best.size===2&&ten&&thousand);
  heads.push({blockNumber:h.number,bestTenGrossUpperUsdcUnits:ten.grossUpperUsdcUnits,bestTenAfterReferenceFeeUpperUsdcUnits:ten.afterReferenceFeeUpperUsdcUnits,bestTenAfterReserveUpperUsdcUnits:ten.afterReferenceFeeAndAssumedReserveUpperUsdcUnits,
   bestThousandGrossUpperUsdcUnits:thousand.grossUpperUsdcUnits,bestThousandAfterReferenceFeeUpperUsdcUnits:thousand.afterReferenceFeeUpperUsdcUnits,bestThousandAfterReserveUpperUsdcUnits:thousand.afterReferenceFeeAndAssumedReserveUpperUsdcUnits});completeHeads++;
 }
 requireEvidence(fees.size===1&&eq(a.coverage,{plannedRows,plannedPoolHeads:poolHeadObservations,plannedSubcalls:aggregateChildReads,completeHeads,observedPoolHeads:poolHeadObservations,grossNonpositiveCeilings:grossNonpositiveRows,
  referenceFeeNonpositiveCeilings:referenceFeeNonpositiveRows,assumedReserveNonpositiveCeilings:0,inconclusiveCeilings:inconclusiveRows,withheldRows})&&grossNonpositiveRows+referenceFeeNonpositiveRows===plannedRows);
 return {asOfUtc:a.finishedAt,...range,spotOriginReads:a.requests,spotReadCap:d.bounds.maxOriginReads,spotElapsedMs:Date.parse(a.finishedAt)-Date.parse(a.startedAt),spotMinObservedPaceMs:Math.min(...gaps),
  spotHeads:completeHeads,poolHeadObservations,aggregateChildReads,plannedRows,grossNonpositiveRows,referenceFeeNonpositiveRows,inconclusiveRows,withheldRows,loanFeeBps:Number([...fees][0]),actualQuoteAttempted:false,providerCompletenessProven:false,
  headerConsensusIndependentlyVerified:false,transactionBoundaryStateVerified:false,currentVerified:false,candidateEligible:false,executable:false,heads,independentDirectGetterParityAtNewHeads:false,
  assumedGasReserveUsdcUnits:d.gasReserveUsdcUnits,loanAvailability:'unknown',actualExecutionGasUsdcUnits:null};
}

function projectAeroClConfigDashboard(bytes){
 const eq=(x,y)=>JSON.stringify(x)===JSON.stringify(y),get=n=>{const i=RESEARCH_ARCHIVES.findIndex(p=>p.name==='base-2026-12-31-aero-cl-'+n);requireEvidence(i>=0);return [RESEARCH_ARCHIVES[i],parseArchive(bytes[i],RESEARCH_ARCHIVES[i])];},
  [sp,s]=get('linked-library-hook-source.json'),[dp,d]=get('spacing1-hook-config-declaration.json'),[,a]=get('spacing1-hook-config-result.json.gz'),[,j]=get('spacing1-hook-config-journal.jsonl.gz'),
  [hd,hdecl]=get('spacing1-holdings-declaration.json'),[hp,h]=get('spacing1-holdings-result.json.gz'),[hj,hjournal]=get('spacing1-holdings-journal.jsonl.gz'),
  safe=x=>x.sourceBytecodeEquivalence===false&&x.quoteAttempted===false&&x.effectiveFeeVerified===false&&x.actualConsumedInputVerified===false&&x.currentVerified===false&&x.candidateEligible===false&&x.executable===false;
 requireEvidence(a.sourceType==='historical_hook_storage_configuration_only'&&a.status==='observed_raw_configuration_only'&&a.failure===null&&safe(a)&&safe(d)&&safe(s)&&a.hookDispatchInvoked===false&&d.hookDispatchInvoked===false&&s.hookInvoked===false&&
  s.independentCompilerRebuild===false&&a.canonicalRecheckMatched&&a.manifestSHA256===dp.sha&&d.priorManifestSHA256===hd.sha&&s.stageCManifestSHA256===hd.sha&&s.stageCResultGzipSHA256===hp.sha&&
  eq(a.head,d.head)&&eq(a.head,s.head)&&eq(a.head,h.head)&&eq(a.excluded,h.excluded)&&
  Object.values(d.sourceRefs).every(([n,p,r])=>{const x=RESEARCH_ARCHIVES.find(z=>z.name===n);return x?.sha===p&&(r===undefined||x.rawSha===r);})&&
  eq(a.selectedPools,d.pools)&&eq(d.pools,hdecl.targets.map(x=>x.poolAddress))&&eq(j,a.journal)&&a.requests===j.length&&a.requests===d.maxOriginReads&&j.length===d.requests.length&&
  j.every((r,i)=>r.id===i+1&&r.method===d.requests[i].method&&r.role===d.requests[i].role&&eq(r.params,d.requests[i].params)&&!r.error&&Object.hasOwn(r,'result')));
 const gaps=j.slice(1).map((r,i)=>Date.parse(r.startedAt)-Date.parse(j[i].finishedAt));
 requireEvidence(j[0].result==='0x2105'&&j[1].result.hash===a.head.hash&&j.at(-1).result.hash===a.head.hash&&gaps.every(g=>g>=d.minimumObservedPaceMs)&&eq(h.journal,hjournal));
 const witnessRoles=['library','hook','discount','factory'],seenRoles=new Set();
 for(const r of s.records){
  const previous=h.runtimes.find(x=>x.address===r.address&&x.receiptId===r.receiptId),raw=hjournal[r.receiptId-1];
  requireEvidence(previous&&raw&&witnessRoles.includes(r.role)&&!seenRoles.has(r.role)&&r.match==='match'&&r.verifierStoredRuntimeMatchesHistoricalBytes===true&&r.transformationCount>0&&
   r.sourceBytecodeEquivalence===false&&r.independentCompilerRebuild===false&&r.runtimeKeccak256===previous.keccak256&&r.runtimeBytes===previous.bytes&&keccak256(raw.result)===r.runtimeKeccak256);
  seenRoles.add(r.role);
 }
 const knownRoles=new Set();for(const x of a.runtimes){
  const r=j[x.receiptId-1],old=hjournal.find(r=>r.method==='eth_getCode'&&r.params[0].toLowerCase()===x.address),sref=s.records.find(v=>v.address===x.address);
  requireEvidence(r&&old&&sref&&r.method==='eth_getCode'&&r.params[1]===a.head.hash&&r.params[0].toLowerCase()===x.address&&r.result===old.result&&
   keccak256(r.result)===x.keccak256&&x.keccak256===sref.runtimeKeccak256&&x.bytes===sref.runtimeBytes&&x.sourceBytecodeEquivalence===false&&!knownRoles.has(x.role));knownRoles.add(x.role);
 }
 const valueIds=new Set(),vmap=new Map();
 for(const v of a.values){
  const r=j[v.receiptId-1],spec=d.requests[v.receiptId-1],shape=d.verifiedGetterABI.find(x=>x.name===v.role),sourceRole=v.role==='clPoolTape'?'factory':'hook',
   verified=s.records.find(x=>x.role===sourceRole)?.verifiedViewABI.find(x=>x.name===v.role);
  requireEvidence(r&&spec&&shape&&verified&&eq(shape,verified)&&shape.stateMutability==='view'&&v.status==='observed_raw_configuration'&&v.interpretation==='raw_configuration_only'&&!valueIds.has(r.id)&&r.method==='eth_call'&&r.params[1]===a.head.hash&&
   r.params[0].to.toLowerCase()===(sourceRole==='factory'?d.factory:d.hook)&&spec.poolAddress===v.poolAddress);
  const iface=new Interface(['function '+shape.name+'('+shape.inputs+') view returns('+shape.outputs+')']);
  const args=v.role==='blockFee'?[v.poolAddress,d.rawCacheHeight]:v.role==='dynamicFeeConfig'?[v.poolAddress]:[];
  requireEvidence(iface.getFunction(shape.name).selector===shape.selector&&iface.encodeFunctionData(shape.name,args).toLowerCase()===r.params[0].data.toLowerCase());
  const raw=iface.decodeFunctionResult(shape.name,r.result);
  requireEvidence(iface.encodeFunctionResult(shape.name,raw).toLowerCase()===r.result.toLowerCase()&&eq(Array.from(raw,x=>typeof x==='bigint'?String(x):typeof x==='string'?x.toLowerCase():x),v.rawValues));
  valueIds.add(r.id);vmap.set(JSON.stringify([v.role,v.poolAddress]),v.rawValues);
 }
 requireEvidence(valueIds.size===a.values.length&&valueIds.size===j.filter(r=>r.method==='eth_call').length&&seenRoles.size===4&&knownRoles.size===3&&
  eq(a.coverage,{selectedPools:d.pools.length,plannedGetters:valueIds.size,observedGetters:valueIds.size}));
 const global=n=>vmap.get(JSON.stringify([n,null]))[0],zero='0x0000000000000000000000000000000000000000';
 requireEvidence(global('FACTORY')===d.factory&&address(global('mevTaxModule'))&&global('mevTaxModule')!==zero&&address(global('clPoolTape'))&&global('clPoolTape')!==zero);
 const pools=hdecl.targets.map(t=>{
  const values=vmap.get(JSON.stringify(['dynamicFeeConfig',t.poolAddress])),cache=vmap.get(JSON.stringify(['blockFee',t.poolAddress]));
  requireEvidence(values.length===5&&values.filter((_,i)=>i!==3).every(uint)&&typeof values[3]==='boolean'&&cache.length===1&&uint(cache[0]));
  return {pair:t.pair,baseFeeRawPips:values[0],feeCapRawPips:values[1],scalingFactorRaw:values[2],initialFeeEnabled:values[3],initialFeeRawPips:values[4],storedBlockFeeRawPips:cache[0]};
 });
 return {asOfUtc:a.finishedAt,blockNumber:a.head.number,originReads:a.requests,readCap:d.maxOriginReads,elapsedMs:Date.parse(a.finishedAt)-Date.parse(a.startedAt),minObservedPaceMs:Math.min(...gaps),
  selectedPools:a.coverage.selectedPools,plannedGetters:a.coverage.plannedGetters,observedGetters:a.coverage.observedGetters,sourceRuntimeMatches:seenRoles.size,runtimeRechecks:knownRoles.size,
  defaultScalingFactorRaw:global('defaultScalingFactor'),defaultFeeCapRawPips:global('defaultFeeCap'),secondsAgo:Number(global('secondsAgo')),recordCallGasLimit:Number(global('recordCallGasLimit')),
  mevTaxModulePointerObserved:true,clPoolTapePointerObserved:true,pointerInvocations:0,pools,sourceBytecodeEquivalence:false,independentCompilerRebuild:false,zeroCacheIsEffectiveFee:false,
  quoteAttempted:false,hookDispatchInvoked:false,effectiveFeeVerified:false,actualConsumedInputVerified:false,currentVerified:false,candidateEligible:false,executable:false};
}

function projectFirstBoundary(bytes){
 const get=n=>{const i=RESEARCH_ARCHIVES.findIndex(p=>p.name==='base-2026-12-31-'+n+'.json.gz');requireEvidence(i>=0);return [RESEARCH_ARCHIVES[i],parseArchive(bytes[i],RESEARCH_ARCHIVES[i])];},
  [,a]=get('v3-first-boundary-ceiling'),[dp,d]=get('v3-12pool-direct-result'),[fp,f]=get('weth-prospective-spot-result'),key=(r,h)=>JSON.stringify([h??null,r.poolIds,r.principalUnits]),
  lk=r=>JSON.stringify([r.poolId,r.tokenIn,r.amountInUnits]),safe=r=>r.currentVerified===false&&r.executable===false;
 requireEvidence(a.status==='conditional_research_validation_only'&&safe(a)&&a.actualQuoteAttempted===false&&a.actualConsumedInputVerified===false&&a.sourceBytecodeEquivalent===false&&
  a.sourcePins.directPin===dp.sha&&a.sourcePins.freshPin===fp.sha&&a.sourcePins.freshRaw===fp.rawSha);
 const routes=new Map(d.rows.filter(r=>r.status==='quoted_historical_only').map(r=>[key(r),r])),legs=new Map();
 for(const r of d.rows)for(const l of r.legs??[])if(l.status==='quoted'){const k=lk(l);requireEvidence(!legs.has(k)||legs.get(k)===l.amountOutUnits);legs.set(k,l.amountOutUnits);}
 requireEvidence(a.rows.filter(r=>r.status==='within').length===routes.size&&a.legResults.length===legs.size);
 for(const r of a.rows.filter(r=>r.status==='within')){const k=key(r),v=routes.get(k);requireEvidence(v&&v.returnedUnits===r.actualNominalReturnedUnits&&r.status==='within'&&BigInt(v.returnedUnits)<=BigInt(r.boundaryUpperUnits)&&BigInt(r.boundaryUpperUnits)<=BigInt(r.marginalUpperUnits));routes.delete(k);}
 for(const r of a.legResults){const k=lk(r);requireEvidence(legs.has(k)&&legs.get(k)===r.actualNominalOutput&&r.status==='within'&&BigInt(r.actualNominalOutput)<=BigInt(r.amountOutUpperUnits)&&BigInt(r.amountOutUpperUnits)<=BigInt(r.initialMarginalUpperUnits));legs.delete(k);}
 const old=new Map(f.blocks.flatMap(b=>b.rows.map(r=>[key(r,b.head.hash),r])));let best=null,nonpos=0,all=0,event=null;
 for(const r of a.fresh.rows){
  const k=key(r,r.head.hash),o=old.get(k),w=r.allSizeConditionalProof,g=BigInt(r.boundaryGrossUpperUnits);
  requireEvidence(o&&o.grossUpperUsdcUnits===r.originalMarginalGrossUpperUnits&&r.tokenOrder.join()===o.tokenOrder.join()&&g===BigInt(r.boundaryReturnedUpperUnits)-BigInt(r.principalUnits)&&g<=BigInt(o.grossUpperUsdcUnits)&&
   BigInt(r.zeroFundingFeeAfterAssumedReserveUpperUnits)===g-50000n&&w.status==='conditional_all_size_zero_funding_fee_reserve_excluded'&&safe(w)&&w.quoteAttempted===false&&w.actualFundingAvailable===null&&w.actualExecutionGasUsdcUnits===null&&w.reserveUnits==='50000'&&
   w.lines.some(l=>JSON.stringify(l)===JSON.stringify(w.witness))&&BigInt(w.witness.slope[1])>0n&&BigInt(w.witness.slope[0])<=BigInt(w.witness.slope[1])&&BigInt(w.witness.intercept[1])>0n&&BigInt(w.witness.intercept[0])<=50000n*BigInt(w.witness.intercept[1]));
  old.delete(k);all++;if(g<=0n)nonpos++;if(best===null||g>best)best=g;
  if(r.head.number==='77547770'&&r.principalUnits==='1000000000'&&BigInt(o.grossUpperUsdcUnits)>0n)event=r;
 }
 requireEvidence(old.size===0&&routes.size===0&&legs.size===0&&all===a.fresh.plannedRows&&event&&a.counts.plannedRows===d.rows.length&&a.counts.actualRows===a.rows.filter(r=>r.status==='within').length&&a.counts.uniqueLegs===a.legResults.length&&a.counts.unavailable===a.rows.filter(r=>r.status==='source_quote_unavailable').length&&a.counts.violations===0&&a.counts.legViolations===0);
 return {asOfUtc:'2026-12-31T07:02:00Z',historicalPlannedRows:d.rows.length,historicalActualRows:a.rows.filter(r=>r.status==='within').length,historicalUnavailableRows:a.rows.filter(r=>r.status==='source_quote_unavailable').length,historicalRouteViolations:0,historicalUniqueLegs:a.legResults.length,historicalLegViolations:0,freshRows:all,freshGrossNonpositiveRows:nonpos,allSizeConditionalExcludedRows:all,bestGrossUpperUsdcUnits:String(best),eventThousandGrossUpperUsdcUnits:event.boundaryGrossUpperUnits,eventThousandAfterAssumedReserveUpperUsdcUnits:event.zeroFundingFeeAfterAssumedReserveUpperUnits,assumedReserveUsdcUnits:'50000',actualQuoteAttempted:false,currentVerified:false,executable:false};
}

// Historical event-only census. All totals are separately pinned and replayed
// from the exact recorded request journal; no network-capable collector import.
function projectStableClEvents(bytes){
 const eq=(x,y)=>JSON.stringify(x)===JSON.stringify(y),get=n=>{const i=RESEARCH_ARCHIVES.findIndex(p=>p.name==='base-2026-12-31-stable-cl-prospective-range-'+n);requireEvidence(i>=0);return [RESEARCH_ARCHIVES[i],parseArchive(bytes[i],RESEARCH_ARCHIVES[i])];},
  [dp,d]=get('declaration.json'),[,m]=get('runner-manifest.json'),[,a]=get('result.json.gz'),[jp,j]=get('journal.jsonl.gz'),p=a.projection,
  flags=['currentRuntimeIdentityVerified','currentVerified','providerCompletenessProven','headerConsensusIndependentlyVerified','transactionBoundaryStateVerified','exactQuoteAttempted','candidateEligible','executable'],safe=x=>flags.every(k=>x[k]===false),
  full=a.status==='observed_historical_range_flow_only',base=p.rangeEndpointsMatched,usdc='0x833589fcd6edb6e08f4c7c32d4f71b54bda02913',eurc='0x60a3e35cc302bfa44cb288bc5a4f316fdb1adb42',usdbc='0xd9aaec86b65d86f6a7b5b1b0c42ffa531710b6ca';
 requireEvidence(safe(a)&&safe(d)&&a.sourceType==='actual_historical_range_flow_only'&&(full?a.failure===null: a.status==='partial_or_unavailable'&&a.failure)&&
  a.declarationSHA256===dp.sha&&m.declarationSHA256===dp.sha&&a.journalSHA256===jp.rawSha&&eq(a.journal,j)&&a.requests===j.length&&a.requests<=d.bounds.maxOriginReads&&
  j.every((r,i)=>r.id===i+1&&['eth_chainId','eth_getBlockByNumber','eth_getLogs'].includes(r.method))&&
  d.addresses.length===8&&eq(d.addresses,d.pools.map(x=>x.poolId))&&new Set(d.addresses).size===8&&eq(d.pools.filter(x=>x.role==='new_cl_sample').map(x=>x.poolId),d.selection.strata));
 const gaps=j.slice(1).map((r,i)=>Date.parse(r.startedAt)-Date.parse(j[i].finishedAt));
 requireEvidence(gaps.every(g=>g>=d.bounds.minimumObservedPaceMs)&&(!full||base)&&(!j[0]?.result||j[0].result==='0x2105'));
 const first=p.window?.firstBlock??null,last=p.window?.lastBlock??null,anchor=p.anchor?.number??null;
 if(anchor!==null)requireEvidence(BigInt(first)===BigInt(anchor)-1009n&&BigInt(last)===BigInt(anchor)-10n&&BigInt(first)-1n>BigInt(d.window.priorExcludedThroughBlock)&&j[1].result.hash===p.anchor.hash);
 const ranges=j.filter(x=>x.role==='range'&&(!a.failure||x.id<a.failure.id)),raw=[];
 requireEvidence(ranges.length<=d.bounds.ranges&&(!base||ranges.length===100));
 for(const [i,r] of ranges.entries()){
  const q=r.params[0],lo=BigInt(first)+10n*BigInt(i),hi=lo+9n;
  requireEvidence(r.method==='eth_getLogs'&&BigInt(q.fromBlock)===lo&&BigInt(q.toBlock)===hi&&hi<=BigInt(last)&&eq(q.address,d.addresses)&&
   Array.isArray(r.result)&&r.result.every(l=>BigInt(l.blockNumber)>=lo&&BigInt(l.blockNumber)<=hi&&l.removed===false&&d.addresses.includes(l.address.toLowerCase())));raw.push(...r.result);
 }
 requireEvidence(p.plannedBlocks===1000&&p.plannedPoolBlockCells===8000&&p.rawRetainedRangeBlocks===10*ranges.length&&p.completedRangeBlocks===(base?1000:0)&&p.blocks.length===(anchor===null?0:1000));
 const byBlock=new Map();for(const l of raw){const n=String(BigInt(l.blockNumber)),ls=byBlock.get(n)??[];ls.push(l);byBlock.set(n,ls);}
 for(const [i,b] of p.blocks.entries()){
  const n=String(BigInt(first)+BigInt(i)),ls=byBlock.get(n)??[];requireEvidence(b.blockNumber===n&&eq(b.cells.map(c=>c.address),d.addresses));
  for(const c of b.cells){const count=ls.filter(l=>l.address.toLowerCase()===c.address).length,retained=i<10*ranges.length;
   requireEvidence(c.rawReturnedLogCount===(retained?count:null)&&c.returnedLogCount===(retained&&base?count:null));}
 }
 let pools=null,swaps=null,selectedPools=0;
 const key=l=>JSON.stringify([l.address.toLowerCase(),l.blockHash.toLowerCase(),String(BigInt(l.blockNumber)),l.transactionHash.toLowerCase(),String(BigInt(l.transactionIndex)),String(BigInt(l.logIndex)),l.topics.map(t=>t.toLowerCase()),l.data.toLowerCase()]);
 if(base){
  requireEvidence(p.returnedLogCount===raw.length&&Array.isArray(p.returnedLogs)&&eq(raw.map(key),p.returnedLogs.map(key))&&new Set(raw.map(key)).size===raw.length);
  for(const [role,num] of [['first',first],['last',last],['anchor',anchor]]){
   const pre=j.find(r=>r.role===(role==='anchor'?'anchor_latest':role+'_pre')),post=j.find(r=>r.role===role+'_post');
   requireEvidence(pre&&post&&String(BigInt(pre.result.number))===num&&String(BigInt(post.result.number))===num&&pre.result.hash===post.result.hash);
  }
  const abi='event Swap(address indexed sender,address indexed recipient,int256 amount0,int256 amount1,uint160 sqrtPriceX96,uint128 liquidity,int24 tick',
   std=new Interface([abi+')']),pancake=new Interface([abi+',uint128 protocolFeesToken0,uint128 protocolFeesToken1)']);
  for(const l of p.returnedLogs){
   const pool=d.pools.find(x=>x.poolId===l.address);requireEvidence(pool);
   if(l.topics[0]!==pool.eventTopic){requireEvidence(l.kind==='other_pool_event'&&l.amount0Raw===null&&l.amount1Raw===null&&l.signedNativeUsdcDeltaUnits===null&&l.signedCounterpartDeltaUnits===null);continue;}
   const i=pool.venue==='pancakeswap-v3'?pancake:std,event=i.parseLog(l),encoded=i.encodeEventLog(event.fragment,event.args),[a0,a1]=[event.args.amount0,event.args.amount1],eligible=(a0>0n&&a1<=0n)||(a1>0n&&a0<=0n);
   requireEvidence(eq(encoded.topics.map(x=>x.toLowerCase()),l.topics)&&encoded.data.toLowerCase()===l.data&&l.amount0Raw===String(a0)&&l.amount1Raw===String(a1)&&l.kind===(eligible?'Swap':'Swap_unclassified')&&
    l.signedNativeUsdcDeltaUnits===(eligible?String(pool.token0===usdc?a0:a1):null)&&l.signedCounterpartDeltaUnits===(eligible?String(pool.token0===usdc?a1:a0):null));
  }
  const abs=n=>n<0n?-n:n,sort=(x,y)=>{const a=abs(BigInt(x.signedNativeUsdcDeltaUnits)),b=abs(BigInt(y.signedNativeUsdcDeltaUnits));if(a!==b)return a>b?-1:1;
   for(const k of ['blockNumber','transactionIndex','logIndex'])if(BigInt(x[k])!==BigInt(y[k]))return BigInt(x[k])<BigInt(y[k])?-1:1;return 0;};
  const selectedHeads=new Set();swaps=0;
  pools=d.pools.map((pool,i)=>{
   requireEvidence([pool.token0,pool.token1].includes(usdc));const pair=[pool.token0,pool.token1].includes(eurc)?'USDC/EURC':[pool.token0,pool.token1].includes(usdbc)?'USDC/USDbC':null;requireEvidence(pair);
   const logs=p.returnedLogs.filter(l=>l.address===pool.poolId),valid=logs.filter(l=>l.kind==='Swap'),unclassified=logs.filter(l=>l.kind==='Swap_unclassified').length,
    positive=valid.filter(l=>BigInt(l.signedNativeUsdcDeltaUnits)>0n).sort(sort),negative=valid.filter(l=>BigInt(l.signedNativeUsdcDeltaUnits)<0n).sort(sort),
    counts={returnedLogs:logs.length,returnedSwaps:valid.length+unclassified,unclassifiedSwaps:unclassified,positiveNativeUsdc:positive.length,negativeNativeUsdc:negative.length,zeroNativeUsdc:valid.length-positive.length-negative.length};
   requireEvidence(eq(p.perPool[i],{address:pool.poolId,...counts}));swaps+=counts.returnedSwaps;
   let selected=null,k=null;
   if(pool.role==='new_cl_sample'){
    const s=p.selection.find(x=>x.address===pool.poolId);selected=[...positive,...negative].sort(sort)[0]??null;
    requireEvidence(s&&s.returnedSwapRows===counts.returnedSwaps&&s.unclassifiedSwapRows===unclassified&&s.positiveRows===positive.length&&s.negativeRows===negative.length&&s.zeroRows===counts.zeroNativeUsdc&&eq(s.maxPositive,positive[0]??null)&&eq(s.maxNegative,negative[0]??null)&&eq(s.selected,selected));
    if(selected){
     selectedPools++;selectedHeads.add(selected.blockNumber);k=p.anchors.find(h=>h.selectedBlock===selected.blockNumber);
     requireEvidence(k&&k.expectedHash===selected.blockHash);
     if(k.status==='historical_exact_selected_anchor'){
      const {event,parent}=k;requireEvidence(k.exactLogIdentityMatched===true&&event.hash===selected.blockHash&&event.number===selected.blockNumber&&event.parentHash===parent.hash&&BigInt(event.number)===BigInt(parent.number)+1n);
      for(const [role,h] of [['event',event],['parent',parent]])requireEvidence(['pre','post'].every(s=>j.some(r=>r.role===role+'_'+s&&r.result?.hash===h.hash&&String(BigInt(r.result.number))===h.number)));
      const exact=j.find(r=>r.role==='event_exact_logs'&&r.params[0].blockHash===event.hash);requireEvidence(exact&&eq(exact.params[0].address,d.addresses)&&eq(exact.result.map(key),p.returnedLogs.filter(l=>l.blockHash===event.hash).map(key)));
     }else requireEvidence(k.status==='withheld_unreconciled'&&k.event===null&&k.parent===null&&k.exactLogIdentityMatched===false);
    }
   }
   return {pair,venue:pool.venue,role:pool.role,feePips:pool.feePips??null,tickSpacing:pool.tickSpacing??null,...counts,selectedSignedUsdcUnits:selected?.signedNativeUsdcDeltaUnits??null,eventBlock:k?.event?.number??null,parentBlock:k?.parent?.number??null};
  });
  requireEvidence(p.selection.length===2&&p.perPool.length===8&&p.anchors.length===selectedHeads.size&&p.exactAnchorsPlanned===p.anchors.length&&p.exactAnchorsReconciled===p.anchors.filter(k=>k.status==='historical_exact_selected_anchor').length&&(!full||p.exactAnchorsPlanned===p.exactAnchorsReconciled));
 }else requireEvidence(p.returnedLogs===null&&p.returnedLogCount===null&&p.perPool===null&&p.selection===null&&p.anchors.length===0);
 return {asOfUtc:a.finishedAt,status:a.status,failure:a.failure,completed:full,originReads:a.requests,readCap:d.bounds.maxOriginReads,elapsedMs:Date.parse(a.finishedAt)-Date.parse(a.startedAt),minObservedPaceMs:gaps.length?Math.min(...gaps):null,
  firstBlock:first,lastBlock:last,plannedBlocks:1000,plannedPoolBlockCells:8000,rawRetainedRangeBlocks:p.rawRetainedRangeBlocks,sampledBlocks:p.completedRangeBlocks,poolBlockCells:p.completedRangeBlocks*8,
  returnedLogs:p.returnedLogCount,returnedSwaps:swaps,selectedPools,exactAnchorsReconciled:p.exactAnchorsReconciled,perPool:pools,...Object.fromEntries(flags.map(k=>[k,false]))};
}

// Fixed-key V4 identity observations. The dashboard replays the exact requests
// and response journal from pinned bytes, using the same pure reducer as the
// acquisition runner (not the runner or its transport). No quote or pool
// registration claim can be promoted by this projection.
function projectV4IdentityArchive(bytes){
 const get=n=>{
  const i=RESEARCH_ARCHIVES.findIndex(p=>p.name==='base-2026-12-31-v4-hookless-identity-'+n);
  requireEvidence(i>=0);
  return [RESEARCH_ARCHIVES[i],parseArchive(bytes[i],RESEARCH_ARCHIVES[i]),bytes[i]];
 };
 const [mp,m,mb]=get('manifest.json'),[ap,a,ab]=get('result.json.gz'),[jp,j,jb]=get('journal.jsonl.gz');
 requireEvidence(v4Bytes(m).equals(mb)&&v4Bytes(a).equals(gunzipSync(ab,{maxOutputLength:LIMIT}))&&
  v4JournalBytes(j).equals(gunzipSync(jb,{maxOutputLength:LIMIT}))&&a.manifestSHA256===mp.sha&&a.journalSHA256===jp.rawSha&&
  a.sourceType==='historical_v4_fixed_key_identity_only'&&ap.rawSha);
 let verified;
 try{verified=replayV4Identity(a,m,j);}catch{requireEvidence(false);}
 const p=verified.projection,full=verified.status==='historical_identity_observed',
  falseFlags=['sourceBytecodeEquivalence','initializationEventVerified','quoteAttempted','currentVerified','candidateEligible','executable'];
 requireEvidence(falseFlags.every(k=>verified[k]===false)&&iso(verified.finishedAt)&&hash(verified.anchor.hash)&&uint(verified.anchor.number)&&
  m.limits.maxOriginReads===28&&nonnegative(verified.requests)&&verified.requests<=28&&p.keys.length===4&&
  full===p.canonicalRecheckMatched&&(full?(verified.failure===null&&verified.requests===28):
   (verified.status==='partial_or_unavailable'&&typeof verified.failure?.reason==='string'&&/^[a-z0-9_]{1,80}$/.test(verified.failure.reason))));
 const runtimeMatch=role=>{
  const value=p.runtime[role]?.runtimeMatchesPublicVerifierArchive??null;
  requireEvidence(value===null||typeof value==='boolean');return value;
 };
 const managerRuntimeMatchesVerifier=runtimeMatch('manager_code'),stateViewRuntimeMatchesVerifier=runtimeMatch('state_view_code');
 requireEvidence(!full||(managerRuntimeMatchesVerifier===true&&stateViewRuntimeMatchesVerifier===true&&p.managerBinding===true));
 return {
  asOfUtc:verified.finishedAt,status:verified.status,blockNumber:verified.anchor.number,blockHash:verified.anchor.hash,
  originReads:verified.requests,originReadCap:m.limits.maxOriginReads,canonicalRecheckMatched:p.canonicalRecheckMatched,
  managerRuntimeMatchesVerifier,stateViewRuntimeMatchesVerifier,
  rows:p.keys.map(({key,status,state})=>{
   const available=status==='parity_state_observation';
   requireEvidence(hash(key.poolId)&&['parity_state_observation','withheld_no_final_header','not_attempted'].includes(status)&&
    available===full&&(!available||(state.poolId===key.poolId&&state.storageViewParity===true&&state.mathematicalConsistency===true&&state.independentlyVerifiedInitialized===false&&
     ['sourceBytecodeEquivalence','quoteAttempted','currentVerified','candidateEligible','executable'].every(k=>state[k]===false))));
   return {name:key.name,poolId:key.poolId,status,
    activeLiquidity:available?state.liquidity:null,sqrtPriceX96:available?state.sqrtPriceX96:null,
    lpFeePips:available?state.lpFeePips:null,protocolFeeZeroForOnePips:available?state.protocolFeeZeroForOnePips:null,
    protocolFeeOneForZeroPips:available?state.protocolFeeOneForZeroPips:null};
  }),
  failureReason:verified.failure?.reason??null,sourceBytecodeEquivalence:false,initializationEventVerified:false,
  quoteAttempted:false,currentVerified:false,candidateEligible:false,executable:false
 };
}

// This is a projection of a replayed study only. It does not load data from any
// live provider. No final header => all nominal amounts, costs, and gas estimates
// withheld, even if present in the retained raw archive for diagnostic purposes.
const V4_FINITE_FLAGS=Object.freeze(['sourceBytecodeEquivalence','independentlyVerifiedInitialized','tokenBehaviorVerified','settledInputVerified','realExecutionFeesVerified','loanAvailabilityVerified','currentVerified','candidateEligible','executable']);
const v4RowStatus=new Set(['historical_two_leg_nominal_outputs','first_leg_unavailable','second_leg_unavailable']);
const v4Signed=x=>typeof x==='string'&&/^(?:0|-?[1-9][0-9]{0,77})$/.test(x);
const v4Positive=x=>uint(x)&&BigInt(x)>0n;
function projectV4FiniteSizeVerified(v){
 const p=v.projection,g=v.gates,canonical=g.canonicalRecheckMatched,full=v.status==='historical_nominal_quotes_observed';
 const identityComplete=g.chainMatched===true&&g.preHeaderMatched===true&&g.managerBinding===true&&
  g.runtime?.manager_code?.runtimeMatchesPublicVerifierArchive===true&&g.runtime?.quoter_code?.runtimeMatchesPublicVerifierArchive===true;
 requireEvidence(v.sourceType==='historical_v4_fixed_nominal_quote_study'&&iso(v.finishedAt)&&v.anchor.number==='77557043'&&v.anchor.hash==='0x8801b211284942d2ee062b248a0f1716bf39afa4d5279b0d5f75a69829e13fc1'&&
  typeof canonical==='boolean'&&full===canonical&&nonnegative(v.requests)&&v.requests<=38&&nonnegative(v.quoteAttempts)&&v.quoteAttempts<=32&&v.quoteAttempts<=v.requests&&v.projectionWithheldWithoutPostHeader===!full&&
  p.observedQuoteReads===v.quoteAttempts&&p.maxOriginQuoteReads===32&&p.rows.length===16&&p.quoterRuntimeIdentityVerified===full&&(!v.quoteAttempts||identityComplete)&&
  JSON.stringify(p.assumptions)===JSON.stringify(V4_ASSUMPTIONS)&&V4_FINITE_FLAGS.every(k=>v[k]===false&&p[k]===false)&&
  (full?(identityComplete&&v.failure===null&&v.requests===v.quoteAttempts+6):v.status==='partial_or_unavailable'&&typeof v.failure?.reason==='string'&&/^[a-z0-9_]{1,80}$/.test(v.failure.reason)));
 const rows=p.rows.map((r,i)=>{
  const plan=V4_QUOTE_ROWS[i];
  requireEvidence(r.rowId===plan.rowId&&r.principalUnits===plan.principalUnits&&JSON.stringify(r.order)===JSON.stringify(plan.order)&&
   r.eligible===false&&r.executable===false);
  if(!full){
   requireEvidence(['withheld_no_final_header','not_observed'].includes(r.status)&&r.firstLeg===null&&r.secondLeg===null&&r.costProjection===null);
   return {rowId:r.rowId,principalUnits:r.principalUnits,order:[...r.order],status:r.status,
    firstOutputUnits:null,secondOutputUnits:null,grossDeltaUnits:null,illustrativeLoanFeeUnits:null,illustrativeAfterCostsDeltaUnits:null,
    illustrativeZeroLoanFeeAfterReserveDeltaUnits:null,firstSimulatedGasUnits:null,secondSimulatedGasUnits:null};
  }
  requireEvidence(v4RowStatus.has(r.status));
  const a=r.firstLeg,b=r.secondLeg,c=r.costProjection;
  const validLeg=leg=>leg?.status==='historical_nominal_simulated_output';
  const complete=r.status==='historical_two_leg_nominal_outputs';
  requireEvidence(complete===Boolean(c)&&complete===Boolean(validLeg(a)&&validLeg(b))&&
   Boolean(a)&&(r.status==='first_leg_unavailable'?a.outputUnits===null&&b===null:validLeg(a)&&Boolean(b))&&
   [a,b].filter(Boolean).every(leg=>leg.settledInputVerified===false&&(!validLeg(leg)||(v4Positive(leg.outputUnits)&&v4Positive(leg.simulatedGasUnits)&&BigInt(leg.simulatedGasUnits)<=5000000n&&leg.sourceBackedSimulatedFullInputDelta===full))));
  if(c){
   const principal=BigInt(r.principalUnits),gross=BigInt(b.outputUnits)-principal,loan=(principal*5n+9999n)/10000n;
   requireEvidence(c.closingOutputUnits===b.outputUnits&&c.grossDeltaUnits===String(gross)&&c.illustrativeLoanFeeUnits===String(loan)&&
    c.illustrativeAfterCostsDeltaUnits===String(gross-loan-50000n)&&c.illustrativeZeroLoanFeeAfterReserveDeltaUnits===String(gross-50000n)&&v4Signed(c.grossDeltaUnits));
  }
  return {rowId:r.rowId,principalUnits:r.principalUnits,order:[...r.order],status:r.status,
   firstOutputUnits:validLeg(a)?a.outputUnits:null,secondOutputUnits:validLeg(b)?b.outputUnits:null,
   grossDeltaUnits:complete?c.grossDeltaUnits:null,illustrativeLoanFeeUnits:complete?c.illustrativeLoanFeeUnits:null,
   illustrativeAfterCostsDeltaUnits:complete?c.illustrativeAfterCostsDeltaUnits:null,
   illustrativeZeroLoanFeeAfterReserveDeltaUnits:complete?c.illustrativeZeroLoanFeeAfterReserveDeltaUnits:null,
   firstSimulatedGasUnits:validLeg(a)?a.simulatedGasUnits:null,secondSimulatedGasUnits:validLeg(b)?b.simulatedGasUnits:null};
 });
 const completedRows=rows.filter(r=>r.status==='historical_two_leg_nominal_outputs'),notObservedRows=rows.filter(r=>r.status==='not_observed').length;
 const unavailableRows=16-completedRows.length-notObservedRows;
 requireEvidence(full?notObservedRows===0&&v.quoteAttempts===2*completedRows.length+rows.filter(q=>q.status==='first_leg_unavailable').length+2*rows.filter(q=>q.status==='second_leg_unavailable').length:
  unavailableRows<=v.quoteAttempts&&v.quoteAttempts<=2*unavailableRows&&rows.every((q,i)=>q.status===(i<unavailableRows?'withheld_no_final_header':'not_observed')));
 return {asOfUtc:v.finishedAt,status:full?'historical_v4_simulation_observed':'partial_or_unavailable',blockNumber:v.anchor.number,blockHash:v.anchor.hash,
  identityComplete,canonicalRecheckMatched:canonical,originReads:v.requests,originReadCap:38,quoteReads:v.quoteAttempts,plannedRows:16,
  completeRows:completedRows.length,unavailableRows,notObservedRows,
  positiveGrossRows:full?completedRows.filter(r=>BigInt(r.grossDeltaUnits)>0n).length:null,
  positiveAfterCostsRows:full?completedRows.filter(r=>BigInt(r.illustrativeAfterCostsDeltaUnits)>0n).length:null,rows,failureReason:v.failure?.reason??null,
  ...Object.fromEntries(V4_FINITE_FLAGS.map(k=>[k,false]))};
}
function projectV4FiniteSizeArchive(bytes){
 const get=n=>{
  const i=RESEARCH_ARCHIVES.findIndex(p=>p.name===V4_FINITE_PREFIX+n);
  requireEvidence(i>=0);return [RESEARCH_ARCHIVES[i],parseArchive(bytes[i],RESEARCH_ARCHIVES[i]),bytes[i]];
 };
 const [mp,m,mb]=get('manifest.json'),[ap,a,ab]=get('result.json.gz'),[jp,j,jb]=get('journal.jsonl.gz');
 requireEvidence(finiteBytes(m).equals(mb)&&finiteBytes(a).equals(gunzipSync(ab,{maxOutputLength:LIMIT}))&&
  finiteJournalBytes(j).equals(gunzipSync(jb,{maxOutputLength:LIMIT}))&&a.manifestSHA256===mp.sha&&a.journalSHA256===jp.rawSha&&ap.rawSha&&
  m.limits.maxOriginReads===38&&m.limits.maxQuoteReads===32);
 let verified;try{verified=replayV4Finite(a,m,j);}catch{requireEvidence(false);}
 return projectV4FiniteSizeVerified(verified);
}

// Fixed historical census only. Raw retained range coverage is separate from
// final-header-reconciled evidence. No partial aggregate or anchor is surfaced.
const v4EventKinds=Object.freeze(['Initialize','Swap','ModifyLiquidity','Donate','ProtocolFeeUpdated']);
const v4EventFlags=Object.freeze(['sourceBytecodeEquivalence','independentCompletenessVerified','initializationEventRegistrationIndependentlyVerified','settlementVerified','currentVerified','candidateEligible','executable']);
const v4EventIndex=x=>uint(x)&&BigInt(x)<2n**64n;
const v4EventCount=x=>nonnegative(x)&&x<=8192;
const v4EventHash=x=>hash(x)&&x!=='0x'+'0'.repeat(64);
const v4EventMovement=x=>v4Signed(x)&&BigInt(x)>=-(2n**127n)&&BigInt(x)<2n**127n&&x!=='0';
const v4EventFirstBlock='77556034',v4EventLastBlock='77557033';
function projectV4EventCensusVerified(v){
 const p=v.projection,full=v.status==='observed_historical_v4_event_census',canonical=p.rangeEndpointsMatched;
 const completedRanges=p.rawRetainedRangeBlocks/10;
 requireEvidence(v.sourceType==='historical_v4_fixed_event_census'&&iso(v.finishedAt)&&typeof canonical==='boolean'&&full===canonical&&
  nonnegative(v.requests)&&v.requests<=109&&p.plannedBlocks===1000&&p.plannedPoolBlockCells===4000&&v.projectionWithheldWithoutPostHeader===!full&&canonical===v.gates.rangeEndpointsMatched&&nonnegative(completedRanges)&&completedRanges<=100&&
  completedRanges<=Math.max(0,v.requests-6)&&v.requests-completedRanges<=9&&
  ['currentRuntimeIdentityVerified','currentVerified','providerCompletenessProven','headerConsensusIndependentlyVerified','transactionBoundaryStateVerified','exactQuoteAttempted','candidateEligible','executable'].every(k=>v[k]===false)&&
  (full?(v.failure===null&&Object.values(v.gates).every(k=>k===true)&&v.requests===109&&completedRanges===100&&p.completedRangeBlocks===1000&&v4EventCount(p.returnedLogCount)&&Array.isArray(p.perPool)&&p.perPool.length===V4_KEYS.length):
   v.status==='partial_or_unavailable'&&typeof v.failure?.reason==='string'&&/^[a-z0-9_]{1,80}$/.test(v.failure.reason)&&p.completedRangeBlocks===0&&p.returnedLogCount===null&&p.perPool===null));
 const rows=V4_KEYS.map((key,i)=>{
  const base={poolId:key.poolId,name:key.name};
  if(!full)return {...base,eventCounts:null,classifiedSwapCount:null,unclassifiedSwapCount:null,selectedAnchor:null};
  const r=p.perPool[i],c=r.eventCounts,a=r.selectedAnchor;
  requireEvidence(r.poolId===key.poolId&&r.keyName===key.name&&Object.keys(c).length===v4EventKinds.length&&v4EventKinds.every(k=>v4EventCount(c[k]))&&c.Initialize<=1&&
   v4EventCount(r.classifiedSwapCount)&&v4EventCount(r.unclassifiedSwapCount)&&r.classifiedSwapCount+r.unclassifiedSwapCount===c.Swap&&
   (r.classifiedSwapCount>0)===(a!==null));
  let selectedAnchor=null;
  if(a!==null){
   requireEvidence(a.poolId===key.poolId&&uint(a.blockNumber)&&BigInt(a.blockNumber)>=BigInt(v4EventFirstBlock)&&BigInt(a.blockNumber)<=BigInt(v4EventLastBlock)&&
    v4EventHash(a.blockHash)&&v4EventHash(a.transactionHash)&&v4EventIndex(a.transactionIndex)&&v4EventIndex(a.logIndex)&&
    v4EventMovement(a.usdcDeltaUnits));
   selectedAnchor={blockNumber:a.blockNumber,blockHash:a.blockHash,transactionHash:a.transactionHash,transactionIndex:a.transactionIndex,logIndex:a.logIndex,usdcDeltaUnits:a.usdcDeltaUnits};
  }
  return {...base,eventCounts:Object.fromEntries(v4EventKinds.map(k=>[k,c[k]])),classifiedSwapCount:r.classifiedSwapCount,unclassifiedSwapCount:r.unclassifiedSwapCount,selectedAnchor};
 });
 const sum=fn=>rows.reduce((n,r)=>n+fn(r),0);
 if(full)requireEvidence(sum(r=>v4EventKinds.reduce((n,k)=>n+r.eventCounts[k],0))===p.returnedLogCount);
 return {asOfUtc:v.finishedAt,status:full?'historical_v4_event_census_observed':'partial_or_unavailable',firstBlock:v4EventFirstBlock,lastBlock:v4EventLastBlock,
  originReads:v.requests,originReadCap:109,plannedRanges:100,completedRanges,canonicalRecheckMatched:canonical,
  totalEvents:full?p.returnedLogCount:null,classifiedSwaps:full?sum(r=>r.classifiedSwapCount):null,unclassifiedSwaps:full?sum(r=>r.unclassifiedSwapCount):null,
  rows,failureReason:v.failure?.reason??null,...Object.fromEntries(v4EventFlags.map(k=>[k,false]))};
}
function projectV4EventCensusArchive(bytes){
 const get=n=>{
  const i=RESEARCH_ARCHIVES.findIndex(p=>p.name===V4_EVENT_PREFIX+n);
  requireEvidence(i>=0);return [RESEARCH_ARCHIVES[i],parseArchive(bytes[i],RESEARCH_ARCHIVES[i]),bytes[i]];
 };
 const [mp,m,mb]=get('manifest.json'),[ap,a,ab]=get('result.json.gz'),[jp,j,jb]=get('journal.jsonl.gz');
 requireEvidence(eventBytes(m).equals(mb)&&eventBytes(a).equals(gunzipSync(ab,{maxOutputLength:ap.rawLength??LIMIT}))&&
  eventJournalBytes(j).equals(gunzipSync(jb,{maxOutputLength:jp.rawLength??LIMIT}))&&a.manifestSHA256===mp.sha&&a.journalSHA256===jp.rawSha&&ap.rawSha&&
  m.limits.maxOriginReads===109&&m.requests.length===109);
 let verified;try{verified=replayV4Events(a,m,j);}catch{requireEvidence(false);}
 return projectV4EventCensusVerified(verified);
}

function projectAeroTokenArchive(bytes){
 const get=n=>{
  const i=RESEARCH_ARCHIVES.findIndex(p=>p.name===AERO_TOKEN_PREFIX+n);
  requireEvidence(i>=0);return [RESEARCH_ARCHIVES[i],parseArchive(bytes[i],RESEARCH_ARCHIVES[i]),bytes[i]];
 };
 const [mp,m,mb]=get('manifest.json'),[ap,a,ab]=get('result.json.gz'),[jp,j,jb]=get('journal.jsonl.gz');
 requireEvidence(aeroTokenBytes(m).equals(mb)&&aeroTokenBytes(a).equals(gunzipSync(ab,{maxOutputLength:ap.rawLength??LIMIT}))&&
  aeroTokenJournalBytes(j).equals(gunzipSync(jb,{maxOutputLength:jp.rawLength??LIMIT}))&&a.manifestSHA256===mp.sha&&a.journalSHA256===jp.rawSha&&ap.rawSha&&
  m.limits.maxOriginReads===51&&m.requests.length===51);
 let verified;try{verified=replayAeroToken(a,m,j);}catch{requireEvidence(false);}
 return projectAeroTokenVerified(verified);
}

function projectAeroTokenVerified(a){
 const p=a.projection,full=a.status==='observed_registry_only';
 const sourceFlags=['poolRuntimeVerified','tokenBehaviorVerified','sourceBytecodeEquivalence','registryMembershipVerified','feeContextVerified','providerCompletenessProven','currentVerified','candidateEligible','executable','quoteAttempted'];
 requireEvidence(a.sourceType==='historical_aero_address_qualified_registry'&&
  (full||a.status==='partial_or_unavailable')&&sourceFlags.every(k=>a[k]===false)&&
  a.head.number==='77557033'&&a.head.hash==='0x473dda42980c98a908c96e799ff3a182ba4d08f74bb0fc786b75aa695418b55e'&&
  Number.isInteger(a.requests)&&a.requests>=0&&a.requests<=51&&p.plannedSlots===36&&
  Number.isInteger(p.rawRetainedLookupSlots)&&p.rawRetainedLookupSlots>=0&&p.rawRetainedLookupSlots<=36&&
  p.canonicalRecheckMatched===full);
 if(full)requireEvidence(a.requests===51&&a.failure===null&&p.reconciledSlots===36&&p.rawRetainedLookupSlots===36&&
  p.nonzeroLookupRows+p.zeroAddressRows===36&&p.lookups.length===36&&p.perToken.length===2&&p.tokens.length===4&&p.factories.length===3);
 else requireEvidence(p.reconciledSlots===0&&p.nonzeroLookupRows===null&&p.zeroAddressRows===null&&p.perToken===null&&p.lookups===null&&p.tokens===null&&p.factories===null&&p.enabledSpacings===null&&typeof a.failure?.reason==='string');
 // Exactly the replayed projection; no raw provider request/response, journal,
 // transport or endpoint details enter the web response.
 return {sourceType:a.sourceType,status:a.status,asOfUtc:a.finishedAt,blockNumber:a.head.number,blockHash:a.head.hash,originReads:a.requests,originReadCap:51,
  failureReason:a.failure?.reason??null,canonicalRecheckMatched:p.canonicalRecheckMatched,plannedSlots:p.plannedSlots,
  rawRetainedLookupSlots:p.rawRetainedLookupSlots,reconciledSlots:p.reconciledSlots,nonzeroLookupRows:p.nonzeroLookupRows,zeroAddressRows:p.zeroAddressRows,
  perToken:p.perToken,lookups:p.lookups,tokens:p.tokens,factories:p.factories,enabledSpacings:p.enabledSpacings,
  poolRuntimeVerified:false,tokenBehaviorVerified:false,sourceBytecodeEquivalence:false,registryMembershipVerified:false,feeContextVerified:false,
  providerCompletenessVerified:false,currentVerified:false,candidateEligible:false,executable:false};
}

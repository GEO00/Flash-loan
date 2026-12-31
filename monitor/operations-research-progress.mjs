// Separate, immutable research checkpoint projection. No RPC, credentials,
// execution, or reclassification of the original 104 triangle observations.
import {open} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';

const LIMIT=4*1024*1024;
const DECLARATION_SHA='1901e8a4cdd7055985ea94caccb3e3cedfca371e2e9529a9b942aee479acca06';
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
 {name:'base-2026-12-31-cross-family-temporal-quote-result.json.gz',sha:'3ab04d2a862cc2e3af858f80ecd50474481a30f80aa4d8f5a992c44a98b1bfcf',rawSha:'e92b1ef66eeb154c5aeef5803d1e5ce09f90530d2a7ba3a2b252a9c22866096c'}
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
 const raw=source.rawSha?gunzipSync(bytes,{maxOutputLength:LIMIT}):bytes;
 requireEvidence(raw.length<=LIMIT&&(!source.rawSha||sha(raw)===source.rawSha));
 const decoded=raw.toString('utf8');
 if(source.jsonl){requireEvidence(decoded.endsWith('\n'));return decoded.slice(0,-1).split('\n').map(line=>JSON.parse(line));}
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
// Supplied bytes still require exact, fixed SHA-256 identity. The exported seam
// supports offline integrity tests without changing files or weakening pinning.
export function projectResearchProgress(bytes){
 requireEvidence(Array.isArray(bytes)&&bytes.length===RESEARCH_ARCHIVES.length);
 const [declaration,first,second,third,heads,events,eventQuote,benchmark,state,sizeHoldout,aggregate,liveLocal,wethEvent,wethPreflight,wethState,wethReconciliation,wethBloom,wethQuoter,wethComparison,dualStream,dualExact,dualAgreement,dualPaceDeclaration,dualPreflight,dualState,dualReconciliation,dualBenchmark,dualBroader,dualParity,fee500Declaration,fee500Preflight,fee500State,fee500Reconciliation,fourPoolV2Parity,twelveDeclaration,twelveResult,multipoolPreDeclaration,multipoolStateDeclaration,multipoolPreflight,multipoolState,multipoolReconciliation,twelveLocal,crossDeclaration,crossResult,preparedDeclaration,preparedBenchmark,spotBound,eurcDeclaration,eurcResult,screenedDeclaration,screenedResult,temporalSpotDeclaration,temporalSpotResult,temporalSpotBound,costPlan,costResult,temporalDirectManifest,temporalDirectResult,temporalDirectJournal,aeroDeclaration,aeroResult,aeroJournal,ledgerPlan,ledgerResult,crossTemporal]=RESEARCH_ARCHIVES.map((s,i)=>parseArchive(bytes[i],s));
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
  notice:'Fixed historical research only; the three-block holdout denominator is separate from the original 104 triangle observations. Aave loan fees are observed at sampled blocks; the gas reserve is assumed, not measured. Zero-fee results are counterfactual. Head-stream timing is a bounded receipt cadence observation, not network latency, finality, quote freshness or a live feed. Filtered log reads are not proof of completeness. All three bounded event-triggered exact quotes were already superseded by observed heads at completion. V3 arithmetic timings reuse historical snapshots, the eight size/direction paths include one earlier control at the same block, aggregate getters are not a source-bytecode-equivalence proof, and the six bounded live local rows have no current-quoter comparison and were superseded at completion. These are separate evidence lanes, not additive market counts. The separate WETH event/state/quote cohort retains the strict preflight timing exception (499 ms versus 500 ms); numeric agreement does not qualify acquisition. Bloom exclusions and avoided reads are counterfactual only, not proof of completeness or actual savings. WETH quotes are historical and gross-only, without current verification, net profit or execution. The separate dual-stream cohort compares same-provider observations, not independent consensus or completeness; receipt offsets use one local clock, not network latency. Loaded projection timing is CPU-only, and broader historical quotes include 20 non-100-pip rows not locally compared. The Aave capacity and premium are historical references, not available funding now; the gas reserve remains assumed. The subsequent four-pool V2 candidate matches frozen direct quotes at the same single historical block, not new market observations, current state, or trading eligibility. The separate twelve-pool cohort expands the same historical block, reuses prior same-hash quote seeds, and retains clipped routes as unavailable. It is direct-quote evidence only, not local model parity or present loan capacity. The later twelve-pool local comparison retains unknown-bitmap abstentions rather than extrapolating and compares the same frozen historical routes, not additional market observations. The separate five-pool cross-family lane has historical direct view observations; its five unique new Aero fee/amount/context matches are not combined route parity, source equivalence or verified current loan availability. The prepared graph benchmark measures loaded CPU only; marginal gross ceilings are conditional and positive ceilings are inconclusive, not attainable returns or measured RPC savings. EURC partial coverage retains contract reverts as unavailable, not numeric zero or proof of no market opportunity. The separate screened-pipeline benchmark does less work than the full graph: 266 conditional declines and 38 inconclusive rows remain null. Its individually matched outputs are per arm, not equality of full and screened numeric outputs; unique local amount calculations are not origin RPC savings. The three-anchor spot cohort observes aggregate getters only outside the independently raw-matched middle head; its 912 ceilings are conditional bounds, not new direct quotes or live coverage. The historical cost ceiling subtracts only selected scenario assumptions; the added assumed reserve cannot establish actual gas or guaranteed losses. The later temporal direct follow-up retains the earlier middle archive unchanged and quotes only conditionally inconclusive paths at the two other historical heads. Conditional exclusions were not quoted and are not proven losses. New-head loan availability and actual execution gas remain unknown. The Aero discovery observes factory lookups only, not pool runtime approval, price, liquidity or quotes. The six-archive ledger counts structural route/head/size keys; overlap agreement is not equivalence of observation contexts or a market-wide hit rate. No live scanning, execution or realized profit; test counts describe the earlier verified 408-test checkpoint only.'
 };
}
export async function readResearchProgress(){
 return projectResearchProgress(await Promise.all(RESEARCH_ARCHIVES.map(readArchive)));
}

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
 {name:'base-2026-12-31-v3-four-pool-quote-local-v2-parity.json',sha:'dabddc056d0622f5cc814ecb7ff1f10ba830392ed791c14b989168bb6ebb1f66'}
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
 return JSON.parse(raw.toString('utf8'));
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
// Supplied bytes still require exact, fixed SHA-256 identity. The exported seam
// supports offline integrity tests without changing files or weakening pinning.
export function projectResearchProgress(bytes){
 requireEvidence(Array.isArray(bytes)&&bytes.length===RESEARCH_ARCHIVES.length);
 const [declaration,first,second,third,heads,events,eventQuote,benchmark,state,sizeHoldout,aggregate,liveLocal,wethEvent,wethPreflight,wethState,wethReconciliation,wethBloom,wethQuoter,wethComparison,dualStream,dualExact,dualAgreement,dualPaceDeclaration,dualPreflight,dualState,dualReconciliation,dualBenchmark,dualBroader,dualParity,fee500Declaration,fee500Preflight,fee500State,fee500Reconciliation,fourPoolV2Parity]=RESEARCH_ARCHIVES.map((s,i)=>parseArchive(bytes[i],s));
 return {
  asOfUtc:'2026-12-31T01:51:00Z',
  testCounts:{total:408,monitor:323,localEvm:69,legacy:16,sourceTree:'2568a15aa1610ee358624bed538d8547a3ef2b97'},
  holdout:projectHoldout(declaration,[first,second,third]),headStream:projectHeadStream(heads),eventRead:projectEventRead(events),eventQuote:projectEventQuote(eventQuote),
  localV3:projectLocalV3(benchmark,state),sizeDirectionHoldout:projectSizeDirectionHoldout(sizeHoldout,state),aggregateState:projectAggregateState(aggregate,state),liveLocal:projectLiveLocal(liveLocal),
  wethEventResearch:projectWethEvent(wethEvent,wethPreflight,wethState,wethReconciliation,wethBloom,wethQuoter,wethComparison),
  dualStreamResearch:projectDualStream(dualStream,dualExact,dualAgreement,dualPaceDeclaration,dualPreflight,dualState,dualReconciliation,dualBenchmark,dualBroader,dualParity),
  fourPoolV2Research:projectFourPoolV2(fee500Declaration,fee500Preflight,fee500State,fee500Reconciliation,fourPoolV2Parity,dualBroader),
  notice:'Fixed historical research only; the three-block holdout denominator is separate from the original 104 triangle observations. Aave loan fees are observed at sampled blocks; the gas reserve is assumed, not measured. Zero-fee results are counterfactual. Head-stream timing is a bounded receipt cadence observation, not network latency, finality, quote freshness or a live feed. Filtered log reads are not proof of completeness. All three bounded event-triggered exact quotes were already superseded by observed heads at completion. V3 arithmetic timings reuse historical snapshots, the eight size/direction paths include one earlier control at the same block, aggregate getters are not a source-bytecode-equivalence proof, and the six bounded live local rows have no current-quoter comparison and were superseded at completion. These are separate evidence lanes, not additive market counts. The separate WETH event/state/quote cohort retains the strict preflight timing exception (499 ms versus 500 ms); numeric agreement does not qualify acquisition. Bloom exclusions and avoided reads are counterfactual only, not proof of completeness or actual savings. WETH quotes are historical and gross-only, without current verification, net profit or execution. The separate dual-stream cohort compares same-provider observations, not independent consensus or completeness; receipt offsets use one local clock, not network latency. Loaded projection timing is CPU-only, and broader historical quotes include 20 non-100-pip rows not locally compared. The Aave capacity and premium are historical references, not available funding now; the gas reserve remains assumed. The subsequent four-pool V2 candidate matches frozen direct quotes at the same single historical block, not new market observations, current state, or trading eligibility. No live scanning, execution or realized profit; test counts describe the earlier verified 408-test checkpoint only.'
 };
}
export async function readResearchProgress(){
 return projectResearchProgress(await Promise.all(RESEARCH_ARCHIVES.map(readArchive)));
}

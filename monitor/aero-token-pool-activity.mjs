// Fixed eight-address historical returned swap-log census. No quotes or execution.
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {Interface,keccak256} from 'ethers';
import {reconstructHeaderHash} from './header-log-bloom.mjs';
import {replay as replayIdentity} from './aero-token-pool-identity.mjs';

export const PREFIX='base-2026-12-31-aero-token-pool-activity-';
export const START='2026-12-31T09:48:00.000Z',END='2026-12-31T10:10:00.000Z';
export const LIMITS=Object.freeze({maxOriginReads:105,paceMs:545,minPaceMs:535,timeoutMs:12000,maxElapsedMs:180000,maxResponseBytes:600000,maxArchiveBytes:48*1024*1024,maxJournalBytes:24*1024*1024,maxEventsPerRange:1024,maxEventsPerBlock:256,maxEventsTotal:8192});
export const bytes=x=>Buffer.from(JSON.stringify(x,null,2)+'\n');
export const sha=x=>createHash('sha256').update(x).digest('hex');
export const journalBytes=j=>Buffer.from(j.map(x=>JSON.stringify(x)+'\n').join(''));
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),ok=(v,r)=>{if(!v)throw Error(r)};
const shape=(x,k)=>x&&typeof x==='object'&&!Array.isArray(x)&&eq(Object.keys(x).sort(),[...k].sort());
const date=s=>typeof s==='string'&&Number.isFinite(Date.parse(s))&&new Date(Date.parse(s)).toISOString()===s;
const lower=s=>typeof s==='string'?s.toLowerCase():null;
const hash=s=>typeof s==='string'&&/^0x[0-9a-f]{64}$/i.test(s)&&!/^0x0{64}$/i.test(s);
const quantity=s=>typeof s==='string'&&/^0x(?:0|[1-9a-f][0-9a-f]{0,15})$/i.test(s);
const addressTopic=s=>typeof s==='string'&&/^0x0{24}[0-9a-f]{40}$/i.test(s);
const hex=n=>'0x'+BigInt(n).toString(16);
const read=n=>readFileSync(new URL(n,import.meta.url));
const first=77556034,last=77557033;
const endpoints=Object.freeze({
 first:Object.freeze({number:hex(first),hash:'0x48e6e9d271f62701ab62bb7e5768d93ebff27caf8434dc8768c8c3af9902ef66',parentHash:'0x103396ba9f98709b26b5d972614c4c7c8d6f83c47c7d6f8d28ff915d8709af2c',timestamp:'0x6b36020e'}),
 last:Object.freeze({number:hex(last),hash:'0x473dda42980c98a908c96e799ff3a182ba4d08f74bb0fc786b75aa695418b55e',parentHash:'0x4da16deb30c4afb31594723840f0be3f40a14cb742895f2ecaaa30b3ca7b37a5',timestamp:'0x6b3602d6'})
});
const TOKENS={new_aero:'0x3f5bf3edac59d650d8fdf9657a71f2f904a3a4ee',legacy_aero:'0x940181a94a35a4569e4529a3cdfb74e38fd98631',usdc:'0x833589fcd6edb6e08f4c7c32d4f71b54bda02913',weth:'0x4200000000000000000000000000000000000006'};
export const POOLS=Object.freeze([
 ['new_aero','usdc','volatile',null,'0xf634058dc94e6bf8e828e27621320c423bc8b18e',16],
 ['new_aero','usdc','cl',1,'0xb27460d0e2b4ec0fd2b2c29f0c2b29d4c045f863',17],
 ['new_aero','usdc','cl',100,'0x422df9aa896e883c9cdcbad309c0785b7364a1cf',20],
 ['new_aero','usdc','cl',200,'0xd0acf293547457fb4fe9ee32ca93e89497626816',22],
 ['new_aero','weth','stable',null,'0x39033ae7ed1e4f38c579f5e0691c0bfb3f915431',24],
 ['new_aero','weth','volatile',null,'0xc04ba378e83ff61cdb542ee4da88e1241cc54e60',25],
 ['new_aero','weth','cl',200,'0xc85d5cb72d1aad6f152a8decad228ae4a59ac9b3',31],
 ['legacy_aero','usdc','cl',1,'0x8633de99c8905812921a1dc3c308715bb3dae2e1',35]
].map(([tokenId,referenceTokenId,factoryRole,tickSpacing,poolAddress,priorRegistryReceiptId])=>{
 const pairId=tokenId+'/'+referenceTokenId,[token0,token1]=[TOKENS[tokenId],TOKENS[referenceTokenId]].sort();
 return Object.freeze({slotId:pairId+'|'+factoryRole+(tickSpacing===null?'':':'+tickSpacing),pairId,tokenId,referenceTokenId,referenceTokenAddress:TOKENS[referenceTokenId],factoryRole,tickSpacing,poolAddress,priorRegistryReceiptId,token0,token1});
}));
const BASIC='0xb3e2773606abfd36b5bd91394b3a54d1398336c65005baf7bf7a05efeffaf75b',CL='0xc42079f94a6350d7e6235f29174924f928cc2ac818eb64fed8004e115fbcca67';
const basicABI=new Interface(['event Swap(address indexed sender,address indexed to,uint256 amount0In,uint256 amount1In,uint256 amount0Out,uint256 amount1Out)']);
const clABI=new Interface(['event Swap(address indexed sender,address indexed recipient,int256 amount0,int256 amount1,uint160 sqrtPriceX96,uint128 liquidity,int24 tick)']);
ok(basicABI.getEvent('Swap').topicHash===BASIC&&clABI.getEvent('Swap').topicHash===CL,'abi_topic_mismatch');
export const TOPICS=Object.freeze([BASIC,CL]);
const ZERO=Object.freeze({sourceBytecodeEquivalence:false,historicalCodeThroughoutWindowVerified:false,tokenBehaviorVerified:false,actualTransferVerified:false,reserveDeltaVerified:false,depthVerified:false,feeContextVerified:false,transactionBoundaryStateVerified:false,providerCompletenessProven:false,headerConsensusIndependentlyVerified:false,currentVerified:false,exactQuoteAttempted:false,candidateEligible:false,executable:false});
// Deliberate closed gate. Replace only after exact root-reviewed, fully
// reconciled 68-read identity archive exists. No supplied pin or fallback.
const IDENTITY_PIN=Object.freeze({manifestSHA256:'335add63d25157b3d677dfa21832d6780c3bc9b2ee4b4b93f29eb5930f686860',resultGzipSHA256:'224fa9734922b2c1b438234517ffb71ce2a432d9430c43380972fc35f11d6d7a',resultRawSHA256:'3d2b27bef0634c0d710314c80d0ddbc6e0fa28414fc8223fd2c98ec387e8995e',journalGzipSHA256:'513fb0f7ec9716628bf951be8a866fac69196f430cf2d711314467f4201a2882',journalRawSHA256:'de9a652dedd9b538fcfa2d5ad783a0f4ad83498d997bb7d85786ee01a1f9c33a'});
const SOURCE_PINS=Object.freeze({
 '../docs/AERO_TOKEN_REGISTRY_ACTUAL.md':'255bc562f52018773a82439f259363de3d58b63642fbb9822ff06c6e84df33d9',
 '../docs/AERO_CL_EVENT_CONTEXT_AND_FEE_EVIDENCE.md':'1fb3c4141bd25250439af4f62f86e5f1370dcba66bfa86172df68b443447055b',
 '../docs/AERO_CL_MEV_TAPE_PUBLIC_REFERENCE.md':'5e1a13349fb3e60a6bf3b055409ea1b2b28ab0c7952fa0a54a24f57b4d78ed33',
 '../docs/evidence/AERO_TOKEN_POOL_SOURCE_REFERENCE.json':'811c0bbbd1a4a3568b3dbfdc8f45948357cef812e7327a57114a486dd1f59953',
 '../docs/evidence/AERO_BASIC_SWAP_SOURCE_REFERENCE.json':'a1262418a3b188965b60cedff6e172a80186cdf3ceaaa2b9ad1c6712b2b079fc'
});
function verifyIdentity(){
 ok(IDENTITY_PIN!==null,'prior_identity_not_frozen');
 const pin=IDENTITY_PIN,file=n=>read('../docs/evidence/base-2026-12-31-aero-token-pool-identity-'+n);
 const rawM=file('manifest.json');ok(sha(rawM)===pin.manifestSHA256,'prior_identity_manifest_mismatch');
 const decode=(n,g,r)=>{const z=file(n);ok(z.length<=12*1024*1024&&sha(z)===g,'prior_identity_gzip_mismatch');const b=gunzipSync(z,{maxOutputLength:12*1024*1024});ok(sha(b)===r,'prior_identity_raw_mismatch');return b};
 const rawA=decode('result.json.gz',pin.resultGzipSHA256,pin.resultRawSHA256),rawJ=decode('journal.jsonl.gz',pin.journalGzipSHA256,pin.journalRawSHA256);
 const m=JSON.parse(rawM),a=JSON.parse(rawA),j=rawJ.toString().trimEnd().split('\n').map(JSON.parse);
 ok(bytes(m).equals(rawM)&&bytes(a).equals(rawA)&&journalBytes(j).equals(rawJ),'prior_identity_noncanonical');
 const v=replayIdentity(a,m,j),p=v.projection;
 ok(v.status==='observed_pool_identity_only'&&v.requests===68&&v.failure===null&&v.head.hash===endpoints.last.hash&&p.canonicalRecheckMatched&&p.reconciledPools===8&&p.pools.length===8&&v.gates.chainMatched===true&&v.gates.preHeaderMatched===true&&v.gates.implementationCodesMatched===3&&v.gates.cloneCodesMatched===8&&v.gates.factoryImplementationsMatched===3&&v.gates.clDefaultHookObserved===true&&v.gates.identityReadsMatched===50&&v.gates.canonicalRecheckMatched===true,'prior_identity_unavailable');
 for(const [i,k] of POOLS.entries()){const r=p.pools[i];ok(r&&['slotId','pairId','tokenId','poolAddress','factoryRole','tickSpacing','priorRegistryReceiptId','token0','token1'].every(t=>r[t]===k[t])&&r.isPool===true&&r.observedToken0===k.token0&&r.observedToken1===k.token1&&r.poolFactory===r.factoryAddress&&r.cloneRuntime&&
  (k.factoryRole==='cl'?r.observedTickSpacing===k.tickSpacing:r.poolType===(k.factoryRole==='stable'?'V2_STABLE':'V2_VOLATILE')),'prior_identity_pool_mismatch')}
 return structuredClone(pin);
}
const header=(which,phase)=>({role:which+'_'+phase,method:'eth_getBlockByNumber',params:[endpoints[which].number,false]});
export function fixedRequests(){
 return [{role:'chain',method:'eth_chainId',params:[]},header('first','pre'),header('last','pre'),...Array.from({length:100},(_,i)=>({role:'range',method:'eth_getLogs',params:[{address:POOLS.map(p=>p.poolAddress),fromBlock:hex(first+10*i),toBlock:hex(first+10*i+9),topics:[[...TOPICS]]}]})),header('last','post'),header('first','post')].map((r,i)=>({id:i+1,...r}));
}
export function buildManifest(){
 const priorIdentity=verifyIdentity();
 ok(Object.entries(SOURCE_PINS).every(([file,digest])=>sha(read(file))===digest),'source_reference_changed');
 return {schemaVersion:1,profile:'aero_fixed_pool_activity_v1',purpose:'Fixed eight-address historical returned swap event observation; not price, fill, fee or settlement.',source:{priorIdentity,observerSHA256:sha(read('./aero-token-pool-activity.mjs')),runnerSHA256:sha(read('./aero-token-pool-activity-runner.mjs')),headerSHA256:sha(read('./header-log-bloom.mjs')),sourceReferenceSHA256:structuredClone(SOURCE_PINS)},chainId:8453,provider:'alchemy_base_mainnet_api_key',startUtc:START,endUtc:END,limits:structuredClone(LIMITS),firstBlock:first,lastBlock:last,endpoints:structuredClone(endpoints),pools:structuredClone(POOLS),topics:[...TOPICS],requests:fixedRequests(),policy:'One combined address/topic filter per disjoint 10-block range; fail closed on wrong family, identities or endpoints. Historical identity at last endpoint only, not code throughout. No retry or economic selection. All results withheld without final reconstructed endpoints.',...ZERO};
}
function compare(a,b){for(const k of ['blockNumber','transactionIndex','logIndex']){const x=BigInt(a[k]),y=BigInt(b[k]);if(x!==y)return x<y?-1:1}return 0}
function checkHeader(h,w){ok(h&&Object.entries(endpoints[w]).every(([k,v])=>h[k]===v),'header_identity_mismatch');let reconstructed;try{reconstructed=reconstructHeaderHash(h)}catch{throw Error('header_reconstruction_mismatch')}ok(reconstructed===h.hash,'header_reconstruction_mismatch')}
function bloomContains(h,value){const d=keccak256(value).slice(2),b=BigInt(h.logsBloom);for(let i=0;i<12;i+=4){const bit=BigInt(parseInt(d.slice(i,i+4),16)&2047);if(!(b&(1n<<bit)))return false}return true}
function event(raw,lo,hi){
 const p=POOLS.find(p=>p.poolAddress===lower(raw?.address)),family=p?.factoryRole==='cl'?'cl':'basic',abi=family==='cl'?clABI:basicABI;
 ok(p&&raw.removed===false&&hash(raw.blockHash)&&hash(raw.transactionHash)&&quantity(raw.blockNumber)&&quantity(raw.transactionIndex)&&quantity(raw.logIndex)&&Array.isArray(raw.topics)&&raw.topics.length===3&&lower(raw.topics[0])===(family==='cl'?CL:BASIC)&&raw.topics.slice(1).every(addressTopic)&&typeof raw.data==='string'&&new RegExp('^0x[0-9a-f]{'+(family==='cl'?320:256)+'}$','i').test(raw.data),'invalid_event_range');
 const block=BigInt(raw.blockNumber);ok(block>=BigInt(lo)&&block<=BigInt(hi),'invalid_event_range');
 const topics=raw.topics.map(lower),data=lower(raw.data);let args;
 try{args=abi.decodeEventLog('Swap',data,topics);const enc=abi.encodeEventLog('Swap',[...args]);ok(lower(enc.data)===data&&eq(enc.topics.map(lower),topics),'invalid_event_range')}catch{throw Error('invalid_event_range')}
 let direction='unclassified',referenceDelta=null,fields;
 if(family==='basic'){
  const {amount0In:i0,amount1In:i1,amount0Out:o0,amount1Out:o1}=args;
  fields={amount0In:String(i0),amount1In:String(i1),amount0Out:String(o0),amount1Out:String(o1)};
  // These amounts are Basic swap-event inference, before fee segregation;
  // do not treat them as measured reserve deltas or actual transfers.
  if(i0>0n&&o1>0n&&i1===0n&&o0===0n){direction='token0_in_token1_out';referenceDelta=p.token0===p.referenceTokenAddress?i0:-o1}
  else if(i1>0n&&o0>0n&&i0===0n&&o1===0n){direction='token1_in_token0_out';referenceDelta=p.token1===p.referenceTokenAddress?i1:-o0}
 }else{
  const {amount0:a0,amount1:a1,sqrtPriceX96:s,liquidity:l,tick:t}=args;
  ok(s>=4295128739n&&s<1461446703485210103287273052203988822378723970342n&&t>=-887272n&&t<887272n,'invalid_event_range');
  // Preserve raw event fields only; not transaction-boundary state.
  fields={amount0:String(a0),amount1:String(a1),sqrtPriceX96:String(s),liquidity:String(l),tick:String(t)};
  if(a0>0n&&a1<0n)direction='token0_in_token1_out';else if(a1>0n&&a0<0n)direction='token1_in_token0_out';
  if(direction!=='unclassified')referenceDelta=p.token0===p.referenceTokenAddress?a0:a1;
 }
 return {poolAddress:p.poolAddress,family,blockNumber:String(block),blockHash:lower(raw.blockHash),transactionHash:lower(raw.transactionHash),transactionIndex:String(BigInt(raw.transactionIndex)),logIndex:String(BigInt(raw.logIndex)),topics,data,fields,direction,referenceDeltaUnits:referenceDelta===null?null:String(referenceDelta)};
}
export function normalizeRange(raw,lo,hi){
 ok(Number.isInteger(lo)&&Number.isInteger(hi)&&lo>=first&&hi<=last&&hi>=lo&&hi-lo<10&&Array.isArray(raw)&&raw.length<=LIMITS.maxEventsPerRange,'invalid_event_range');
 const rows=raw.map(x=>event(x,lo,hi)).sort(compare);let prev=null;const blocks=new Map();
 for(const r of rows){const n=(blocks.get(r.blockNumber)||0)+1;ok(n<=LIMITS.maxEventsPerBlock,'raw_event_cap');blocks.set(r.blockNumber,n);
  ok(!prev||prev.blockNumber!==r.blockNumber||(BigInt(prev.logIndex)<BigInt(r.logIndex)&&BigInt(prev.transactionIndex)<=BigInt(r.transactionIndex)),'event_identity_conflict');prev=r}
 return rows;
}
const abs=n=>n<0n?-n:n;
export function summarizeRows(rows){
 ok(Array.isArray(rows)&&rows.length<=LIMITS.maxEventsTotal,'raw_event_cap');
 const perPool=POOLS.map(p=>{const a=rows.filter(r=>r.poolAddress===p.poolAddress);let chosen=null,classified=0,input=0,output=0;
  for(const r of a){if(r.referenceDeltaUnits===null)continue;classified++;const n=BigInt(r.referenceDeltaUnits);if(n>0n)input++;else output++;if(!chosen||abs(n)>abs(BigInt(chosen.referenceDeltaUnits))||(abs(n)===abs(BigInt(chosen.referenceDeltaUnits))&&compare(r,chosen)<0))chosen=r}
  return {...p,returnedSwapLogs:a.length,classifiedSwaps:classified,unclassifiedSwaps:a.length-classified,referenceAccountingInputCount:input,referenceAccountingOutputCount:output,selectedAnchor:chosen?Object.fromEntries(['poolAddress','blockNumber','blockHash','transactionHash','transactionIndex','logIndex','referenceDeltaUnits'].map(k=>[k,chosen[k]])):null};
 });
 ok(perPool.reduce((n,r)=>n+r.returnedSwapLogs,0)===rows.length,'invalid_event_range');
 return {returnedSwapLogs:rows.length,perPool};
}
const safeReasons=new Set(['wrong_chain','header_identity_mismatch','header_reconstruction_mismatch','invalid_event_range','event_identity_conflict','event_bloom_mismatch','raw_event_cap','journal_archive_budget','fixed_scope_refused','start_window_closed','transport_time_budget','transport_error','response_too_large','response_read_error','invalid_utf8','credential_echo_refused','malformed_json','provider_rpc_error','transport_failed','fixed_acquisition_incomplete']);
const safeCode=x=>safeReasons.has(x)||/^http_[1-5][0-9]{2}$/.test(x||'');
export function classifyRpcEnvelope(v,s){ok(shape(v,['jsonrpc','id','result'])&&v.jsonrpc==='2.0'&&v.id===s.id,'provider_rpc_error');return {kind:'result',result:v.result}}
export function normalizeJournalEntry(s,r,startedAt,finishedAt){ok(shape(r,['kind','result'])&&r.kind==='result','provider_rpc_error');return {id:s.id,role:s.role,method:s.method,params:s.params,startedAt,finishedAt,result:r.result}}
// Pure retained journal projection for tests and replay. No acquisition
// capability is granted by this function or by any synthetic data.
export function projectJournal(j,startedAt,finishedAt,final=true){
 ok(Array.isArray(j)&&j.length<=105,'journal_scope');
 ok(date(startedAt)&&date(finishedAt)&&Date.parse(startedAt)>=Date.parse(START)&&Date.parse(startedAt)<Date.parse(END)&&Date.parse(finishedAt)>=Date.parse(startedAt),'archive_timing');
 const schedule=fixedRequests(),headers={},gates={chainMatched:false,firstPreMatched:false,lastPreMatched:false,lastPostMatched:false,firstPostMatched:false,rangeEndpointsMatched:false};
 const rows=[],blockHashes=new Map(),hashBlocks=new Map(),txIds=new Map(),txIndexes=new Map();let failure=null,prev=null,rangeBlocks=0,rawBlocks=0;
 for(let i=0;i<j.length;i++){
  const r=j[i],s=schedule[i],st=Date.parse(r.startedAt),en=Date.parse(r.finishedAt),fields=['result','error'].filter(k=>Object.hasOwn(r,k));
  ok(!failure&&fields.length===1&&shape(r,['id','role','method','params','startedAt','finishedAt',fields[0]])&&r.id===s.id&&r.role===s.role&&r.method===s.method&&eq(r.params,s.params),'journal_scope');
  ok(date(r.startedAt)&&date(r.finishedAt)&&en>=st&&st>=Date.parse(startedAt)&&en<=Date.parse(finishedAt)&&st<Date.parse(END)&&(prev===null||st-prev>=LIMITS.minPaceMs)&&st-Date.parse(startedAt)<LIMITS.maxElapsedMs&&en-st<=LIMITS.timeoutMs+2000,'journal_timing');
  prev=en;
  if(fields[0]==='error'){ok(safeCode(r.error),'journal_error');failure={id:s.id,role:s.role,reason:r.error};continue}
  ok(en<Date.parse(END)&&en-Date.parse(startedAt)<=LIMITS.maxElapsedMs&&en-st<=LIMITS.timeoutMs,'journal_success_time_budget');
  ok(Buffer.byteLength(JSON.stringify(r.result))<=LIMITS.maxResponseBytes,'journal_response_cap');
  try{
   if(s.role==='chain'){ok(r.result==='0x2105','wrong_chain');gates.chainMatched=true}
   else if(s.role==='range'){
    rawBlocks+=10;const q=s.params[0],decoded=normalizeRange(r.result,Number(BigInt(q.fromBlock)),Number(BigInt(q.toBlock)));
    ok(rows.length+decoded.length<=LIMITS.maxEventsTotal,'raw_event_cap');
    for(const e of decoded){
     const bn=e.blockNumber,bh=e.blockHash,tx=e.transactionHash,ix=e.transactionIndex,key=bn+':'+ix;
     ok((!blockHashes.has(bn)||blockHashes.get(bn)===bh)&&(!hashBlocks.has(bh)||hashBlocks.get(bh)===bn)&&(!txIds.has(tx)||txIds.get(tx)===key)&&(!txIndexes.has(key)||txIndexes.get(key)===tx),'event_identity_conflict');
     blockHashes.set(bn,bh);hashBlocks.set(bh,bn);txIds.set(tx,key);txIndexes.set(key,tx);
     const h=bn===String(first)?headers.first:bn===String(last)?headers.last:null;
     if(h)ok(e.blockHash===h.hash&&bloomContains(h,e.poolAddress)&&e.topics.every(t=>bloomContains(h,t)),'event_bloom_mismatch');
    }
    rows.push(...decoded);rangeBlocks+=10;
   }else{
    const [which,phase]=s.role.split('_');checkHeader(r.result,which);
    if(phase==='pre')headers[which]=r.result;
    gates[which+(phase==='pre'?'Pre':'Post')+'Matched']=true;
   }
  }catch(e){failure={id:s.id,role:s.role,reason:safeCode(e.message)?e.message:'invalid_event_range'}}
 }
 const complete=!failure&&j.length===105&&Object.values({...gates,rangeEndpointsMatched:true}).every(Boolean)&&rangeBlocks===1000;
 gates.rangeEndpointsMatched=complete;
 const summary=complete?summarizeRows(rows):null;
 if(!complete&&!failure&&journalBytes(j).length+LIMITS.maxResponseBytes+2048>LIMITS.maxJournalBytes)failure={id:j.length+1,role:schedule[j.length]?.role||'first_post',reason:'journal_archive_budget'};
 if(final&&!complete&&!failure)failure={id:j.length+1,role:schedule[j.length]?.role||'first_post',reason:'fixed_acquisition_incomplete'};
 return {failure,gates,next:!failure&&!complete?schedule[j.length]:null,projection:{rangeEndpointsMatched:complete,plannedBlocks:1000,plannedPoolBlockCells:8000,completedRangeBlocks:complete?rangeBlocks:0,rawRetainedRangeBlocks:rawBlocks,returnedSwapLogs:summary?.returnedSwapLogs??null,perPool:summary?.perPool??null}};
}
export function nextRequest(j,startedAt,finishedAt){return projectJournal(j,startedAt,finishedAt,false).next}
function result(m,j,startedAt,finishedAt){
 ok(journalBytes(j).length<=LIMITS.maxJournalBytes,'journal_archive_cap');
 const r=projectJournal(j,startedAt,finishedAt,true);
 return {schemaVersion:1,sourceType:'historical_aero_fixed_pool_activity',manifestSHA256:sha(bytes(m)),endpoints:structuredClone(endpoints),startedAt,finishedAt,status:r.failure?'partial_or_unavailable':'observed_historical_aero_pool_activity',requests:j.length,failure:r.failure,gates:r.gates,projection:r.projection,projectionWithheldWithoutPostHeader:!r.gates.rangeEndpointsMatched,journalSHA256:sha(journalBytes(j)),journal:j,...ZERO};
}
export async function observe(rpc,{m=buildManifest(),approvedSHA,wait=ms=>new Promise(r=>setTimeout(r,ms)),now=Date.now,onJournal=()=>{}}={}){
 const fixed=buildManifest();ok(typeof rpc==='function'&&eq(m,fixed)&&approvedSHA===sha(bytes(fixed)),'manifest_scope');m=fixed;
 const startedAt=new Date(now()).toISOString(),j=[];ok(Date.parse(startedAt)>=Date.parse(START)&&Date.parse(startedAt)<Date.parse(END),'start_window_closed');
 for(let i=0;i<LIMITS.maxOriginReads;i++){
  const s=nextRequest(j,startedAt,new Date(now()).toISOString());if(!s)break;
  if(i)await wait(LIMITS.paceMs);
  const t=now(),st=new Date(t).toISOString();if(t>=Date.parse(END)||t-Date.parse(startedAt)>=LIMITS.maxElapsedMs||j.length&&t-Date.parse(j.at(-1).finishedAt)<LIMITS.minPaceMs)break;
  let entry;try{
   const raw=await rpc({jsonrpc:'2.0',id:s.id,method:s.method,params:structuredClone(s.params)}),en=now();
   ok(en<Date.parse(END)&&en-Date.parse(startedAt)<=LIMITS.maxElapsedMs&&en-t<=LIMITS.timeoutMs,'transport_time_budget');
   entry=normalizeJournalEntry(s,raw,st,new Date(en).toISOString());
  }catch(e){entry={id:s.id,role:s.role,method:s.method,params:s.params,startedAt:st,finishedAt:new Date(now()).toISOString(),error:safeCode(e.safeCode)?e.safeCode:safeCode(e.message)?e.message:'transport_failed'}}
  j.push(entry);onJournal(structuredClone(entry));
 }
 return result(m,j,startedAt,new Date(now()).toISOString());
}
export function replay(a,m=buildManifest(),j=a.journal){
 ok(eq(m,buildManifest())&&a.manifestSHA256===sha(bytes(m))&&eq(a.journal,j)&&a.journalSHA256===sha(journalBytes(j)),'archive_identity');
 const b=result(m,j,a.startedAt,a.finishedAt);ok(eq(a,b),'archive_replay_mismatch');return b;
}

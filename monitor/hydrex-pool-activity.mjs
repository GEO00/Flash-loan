// Fixed three-address Hydrex historical returned swap-log census. No quotes or execution.
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {Interface,keccak256} from 'ethers';
import {reconstructHeaderHash} from './header-log-bloom.mjs';
import {replay as replayState} from './hydrex-pool-state.mjs';

export const PREFIX='base-2026-12-31-hydrex-pool-activity-';
export const START='2026-12-31T10:10:00.000Z',END='2026-12-31T10:30:00.000Z';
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
const WETH='0x4200000000000000000000000000000000000006',USDC='0x833589fcd6edb6e08f4c7c32d4f71b54bda02913',CBBTC='0xcbb7c0000ab88b473b1f5afd9ef808440eed33bf';
const FACTORY='0x36077d39cdc65e1e3fb65810430e5b2c4d5fa29e';
export const POOLS=Object.freeze([
 Object.freeze({pairId:'weth_usdc',poolAddress:'0x82dbe18346a8656dbb5e76f74bf3ae279cc16b29',token0:WETH,token1:USDC,referenceTokenId:'usdc',referenceTokenAddress:USDC,referenceUnit:'raw native USDC units'}),
 Object.freeze({pairId:'usdc_cbbtc',poolAddress:'0x0ba69825c4c033e72309f6ac0bde0023b15cc97c',token0:USDC,token1:CBBTC,referenceTokenId:'usdc',referenceTokenAddress:USDC,referenceUnit:'raw native USDC units'}),
 Object.freeze({pairId:'weth_cbbtc',poolAddress:'0x3f9b863ef4b295d6ba370215bcca3785fcc44f44',token0:WETH,token1:CBBTC,referenceTokenId:'weth',referenceTokenAddress:WETH,referenceUnit:'raw WETH units; not USDC or converted'})
]);
const SWAP='0x121cb44ee54098b1a04743c487e7460d8dd429b27f88b1f4d4767396e1a59f79';
const ABI=new Interface(['event Swap(address indexed sender,address indexed recipient,int256 amount0,int256 amount1,uint160 price,uint128 liquidity,int24 tick,uint24 overrideFee,uint24 pluginFee)']);
ok(ABI.getEvent('Swap').topicHash===SWAP,'abi_topic_mismatch');
export const TOPICS=Object.freeze([SWAP]);
const ZERO=Object.freeze({sourceBytecodeEquivalence:false,historicalCodeThroughoutWindowVerified:false,tokenBehaviorVerified:false,actualTransferVerified:false,reserveDeltaVerified:false,depthVerified:false,feeContextVerified:false,totalFeeVerified:false,pluginRuntimeVerified:false,transactionBoundaryStateVerified:false,providerCompletenessProven:false,headerConsensusIndependentlyVerified:false,currentVerified:false,exactQuoteAttempted:false,candidateEligible:false,executable:false});
const STATE_PIN=Object.freeze({manifestSHA256:'bf6e646959f412fcb4a137284ec310362ccf888f1ae54c32c649b7a9d696da2c',resultGzipSHA256:'fee95f6f5c4319ebe118c2b3a1f66b49cd8e69085817b9ad61d491bed816899e',resultRawSHA256:'b0d58c7c8371b4d47f3ee6b0fabfa6b5d4dc9c089db5e3b973c5296d18841ecb',journalGzipSHA256:'dae7a23538cc9df90e5f9a6f8a76f63bf77467b717150292dabae3839f1a53a3',journalRawSHA256:'420c1377b5f6a1c3e8aa01603e78d9e2f048c0f83cacab2979c3688c56a3fc55'});
const SOURCE_PINS=Object.freeze({
 '../docs/evidence/HYDREX_POOL_SOURCE_REFERENCE.json':'ec9f9176b027e18a179711b7a4836bebb82151a8b50374ff63e545dc8bd737f7',
 '../docs/evidence/HYDREX_FACTORY_SOURCE_REFERENCE.json':'14013be3f0f067545b5dd2721f26dd2f07a0570433d38b8d95d9d1f3acf0466d',
 '../docs/DEPTH_DISCOVERY_SOURCE_FOLLOWUP.md':'cc6ed57eb8ac03af7065b1df0c7dff18a7519062838168f67593ac76b9f6cf63'
});
let proofCache=false;
function verifyState(){
 const pin=STATE_PIN,file=n=>read('../docs/evidence/base-2026-12-31-hydrex-pool-state-'+n);
 const rawM=file('manifest.json'),z=file('result.json.gz'),jz=file('journal.jsonl.gz');
 ok(sha(rawM)===pin.manifestSHA256&&sha(z)===pin.resultGzipSHA256&&sha(jz)===pin.journalGzipSHA256,'prior_state_archive_mismatch');
 ok(Object.entries(SOURCE_PINS).every(([name,digest])=>sha(read(name))===digest),'source_reference_changed');
 if(proofCache)return structuredClone(pin);
 const decode=(b,r)=>{ok(b.length<=12*1024*1024,'prior_state_archive_cap');const x=gunzipSync(b,{maxOutputLength:12*1024*1024});ok(sha(x)===r,'prior_state_raw_mismatch');return x};
 const rawA=decode(z,pin.resultRawSHA256),rawJ=decode(jz,pin.journalRawSHA256);
 const m=JSON.parse(rawM),a=JSON.parse(rawA),j=rawJ.toString().trimEnd().split('\n').map(JSON.parse);
 ok(bytes(m).equals(rawM)&&bytes(a).equals(rawA)&&journalBytes(j).equals(rawJ)&&eq(a.journal,j),'prior_state_noncanonical');
 const v=replayState(a,m,j),p=v.projection;
 ok(v.status==='observed_historical_pool_state_only'&&v.requests===30&&v.failure===null&&v.head.hash===endpoints.last.hash&&p.canonicalRecheckMatched&&p.reconciledPools===3&&p.plannedGetterReads===24&&p.rows.length===3&&v.gates.chainMatched===true&&v.gates.preHeaderMatched===true&&v.gates.matchedPoolRuntimeCount===3&&v.gates.verifiedIdentityCount===3&&v.gates.canonicalRecheckMatched===true,'prior_state_unavailable');
 const witness=JSON.parse(read('../docs/evidence/HYDREX_POOL_SOURCE_REFERENCE.json')),spec=witness.abi.swapEvent,f=ABI.getEvent('Swap');
 ok(witness.chainId===8453&&witness.historicalIdentityAnchor.blockHash===endpoints.last.hash&&witness.factory===FACTORY&&spec.signature===f.format('sighash')&&spec.topic0===SWAP&&spec.anonymous===false&&spec.dataBytes===224&&eq(spec.indexed.map(x=>[x.name,x.type]),f.inputs.filter(x=>x.indexed).map(x=>[x.name,x.type]))&&eq(spec.data.map(x=>[x.name,x.type]),f.inputs.filter(x=>!x.indexed).map(x=>[x.name,x.type])),'source_abi_mismatch');
 for(const [i,k] of POOLS.entries()){
  const r=p.rows[i],w=witness.pools.find(x=>x.address===k.poolAddress);
  ok(r&&r.pairId===k.pairId&&r.address===k.poolAddress&&r.token0===k.token0&&r.token1===k.token1&&r.factory===FACTORY&&r.status==='raw_state_observed'&&r.runtime.archivedRuntimeFingerprintMatched===true&&r.runtime.immutableBindingsMatched===true&&r.runtime.sha256===w?.runtime.archivedOnchainSha256&&r.runtime.keccak256===w?.runtime.archivedOnchainKeccak256,'prior_state_pool_mismatch');
 }
 proofCache=true;return structuredClone(pin);
}
const header=(which,phase)=>({role:which+'_'+phase,method:'eth_getBlockByNumber',params:[endpoints[which].number,false]});
export function fixedRequests(){
 return [{role:'chain',method:'eth_chainId',params:[]},header('first','pre'),header('last','pre'),...Array.from({length:100},(_,i)=>({role:'range',method:'eth_getLogs',params:[{address:POOLS.map(p=>p.poolAddress),fromBlock:hex(first+10*i),toBlock:hex(first+10*i+9),topics:[[...TOPICS]]}]})),header('last','post'),header('first','post')].map((r,i)=>({id:i+1,...r}));
}
export function buildManifest(){
 const priorState=verifyState();
 return {schemaVersion:1,profile:'hydrex_fixed_pool_activity_v1',purpose:'Fixed three-address Hydrex historical returned swap event observation; not price, fill, total fee or settlement.',source:{priorState,observerSHA256:sha(read('./hydrex-pool-activity.mjs')),runnerSHA256:sha(read('./hydrex-pool-activity-runner.mjs')),headerSHA256:sha(read('./header-log-bloom.mjs')),sourceReferenceSHA256:structuredClone(SOURCE_PINS)},chainId:8453,provider:'alchemy_base_mainnet_api_key',startUtc:START,endUtc:END,limits:structuredClone(LIMITS),firstBlock:first,lastBlock:last,endpoints:structuredClone(endpoints),pools:structuredClone(POOLS),topics:[...TOPICS],requests:fixedRequests(),policy:'One combined address/topic filter per disjoint 10-block range; fail closed on wrong family, identities or endpoints. Historical state/identity at last endpoint only, not code throughout. Raw overrideFee and pluginFee are not total effective fee; override zero does not mean zero total fee. Per-pool reference units never mixed; WETH/cbBTC uses raw WETH only. No retry or economic selection. All results withheld without final reconstructed endpoints.',...ZERO};
}
function compare(a,b){for(const k of ['blockNumber','transactionIndex','logIndex']){const x=BigInt(a[k]),y=BigInt(b[k]);if(x!==y)return x<y?-1:1}return 0}
function checkHeader(h,w){ok(h&&Object.entries(endpoints[w]).every(([k,v])=>h[k]===v),'header_identity_mismatch');let reconstructed;try{reconstructed=reconstructHeaderHash(h)}catch{throw Error('header_reconstruction_mismatch')}ok(reconstructed===h.hash,'header_reconstruction_mismatch')}
function bloomContains(h,value){const d=keccak256(value).slice(2),b=BigInt(h.logsBloom);for(let i=0;i<12;i+=4){const bit=BigInt(parseInt(d.slice(i,i+4),16)&2047);if(!(b&(1n<<bit)))return false}return true}
function event(raw,lo,hi){
 const p=POOLS.find(p=>p.poolAddress===lower(raw?.address));
 ok(p&&raw.removed===false&&hash(raw.blockHash)&&hash(raw.transactionHash)&&quantity(raw.blockNumber)&&quantity(raw.transactionIndex)&&quantity(raw.logIndex)&&Array.isArray(raw.topics)&&raw.topics.length===3&&lower(raw.topics[0])===SWAP&&raw.topics.slice(1).every(addressTopic)&&typeof raw.data==='string'&&/^0x[0-9a-f]{448}$/i.test(raw.data),'invalid_event_range');
 const block=BigInt(raw.blockNumber);ok(block>=BigInt(lo)&&block<=BigInt(hi),'invalid_event_range');
 const topics=raw.topics.map(lower),data=lower(raw.data);let args;
 try{args=ABI.decodeEventLog('Swap',data,topics);const enc=ABI.encodeEventLog('Swap',[...args]);ok(lower(enc.data)===data&&eq(enc.topics.map(lower),topics),'invalid_event_range')}catch{throw Error('invalid_event_range')}
 const {amount0:a0,amount1:a1,price,liquidity,tick,overrideFee,pluginFee}=args;
 // ABI widths are exact for this Algebra deployment. Do not import a generic
 // V3 fee model/price bound, or infer total fee when overrideFee is zero.
 const fields={amount0:String(a0),amount1:String(a1),priceRaw:String(price),liquidityRaw:String(liquidity),tickRaw:String(tick),overrideFeePipsRaw:String(overrideFee),pluginFeePipsRaw:String(pluginFee)};
 let direction='unclassified',referenceDelta=null;
 if(a0>0n&&a1<0n)direction='token0_in_token1_out';else if(a1>0n&&a0<0n)direction='token1_in_token0_out';
 if(direction!=='unclassified')referenceDelta=p.token0===p.referenceTokenAddress?a0:a1;
 return {poolAddress:p.poolAddress,family:'hydrex_algebra',blockNumber:String(block),blockHash:lower(raw.blockHash),transactionHash:lower(raw.transactionHash),transactionIndex:String(BigInt(raw.transactionIndex)),logIndex:String(BigInt(raw.logIndex)),topics,data,fields,direction,referenceDeltaUnits:referenceDelta===null?null:String(referenceDelta),totalEffectiveFeePips:null};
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
 const perPool=POOLS.map(p=>{const a=rows.filter(r=>r.poolAddress===p.poolAddress);let chosen=null,classified=0,input=0,output=0,inputAbs=0n,outputAbs=0n;
  let zeroOverrideCount=0,nonzeroOverrideCount=0,nonzeroPluginFeeCount=0;
  for(const r of a){
   if(r.fields.overrideFeePipsRaw==='0')zeroOverrideCount++;else nonzeroOverrideCount++;
   if(r.fields.pluginFeePipsRaw!=='0')nonzeroPluginFeeCount++;
   if(r.referenceDeltaUnits===null)continue;classified++;const n=BigInt(r.referenceDeltaUnits);
   if(n>0n){input++;inputAbs+=n}else{output++;outputAbs-=n}
   if(!chosen||abs(n)>abs(BigInt(chosen.referenceDeltaUnits))||(abs(n)===abs(BigInt(chosen.referenceDeltaUnits))&&compare(r,chosen)<0))chosen=r;
  }
  return {...p,returnedSwapLogs:a.length,classifiedSwaps:classified,unclassifiedSwaps:a.length-classified,referenceAccountingInputCount:input,referenceAccountingOutputCount:output,referenceAccountingInputAbsUnits:String(inputAbs),referenceAccountingOutputAbsUnits:String(outputAbs),netClassifiedReferenceUnits:String(inputAbs-outputAbs),zeroOverrideCount,nonzeroOverrideCount,nonzeroPluginFeeCount,totalEffectiveFeePips:null,selectedAnchor:chosen?{...Object.fromEntries(['poolAddress','blockNumber','blockHash','transactionHash','transactionIndex','logIndex','referenceDeltaUnits'].map(k=>[k,chosen[k]])),overrideFeePipsRaw:chosen.fields.overrideFeePipsRaw,pluginFeePipsRaw:chosen.fields.pluginFeePipsRaw,totalEffectiveFeePips:null}:null};
 });
 ok(perPool.reduce((n,r)=>n+r.returnedSwapLogs,0)===rows.length,'invalid_event_range');
 return {returnedSwapLogs:rows.length,perPool};
}
const safeReasons=new Set(['wrong_chain','header_identity_mismatch','header_reconstruction_mismatch','invalid_event_range','event_identity_conflict','event_bloom_mismatch','raw_event_cap','journal_archive_budget','fixed_scope_refused','start_window_closed','transport_time_budget','transport_error','response_too_large','response_read_error','invalid_utf8','credential_echo_refused','malformed_json','provider_rpc_error','transport_failed','fixed_acquisition_incomplete']);
const safeCode=x=>safeReasons.has(x)||/^http_[1-5][0-9]{2}$/.test(x||'');
export function classifyRpcEnvelope(v,s){ok(shape(v,['jsonrpc','id','result'])&&v.jsonrpc==='2.0'&&v.id===s.id,'provider_rpc_error');return {kind:'result',result:v.result}}
export function normalizeJournalEntry(s,r,startedAt,finishedAt){ok(shape(r,['kind','result'])&&r.kind==='result','provider_rpc_error');const encoded=JSON.stringify(r.result);ok(typeof encoded==='string','provider_rpc_error');ok(Buffer.byteLength(encoded)<=LIMITS.maxResponseBytes,'response_too_large');return {id:s.id,role:s.role,method:s.method,params:s.params,startedAt,finishedAt,result:r.result}}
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
 return {failure,gates,next:!failure&&!complete?schedule[j.length]:null,projection:{rangeEndpointsMatched:complete,plannedBlocks:1000,plannedPoolBlockCells:3000,completedRangeBlocks:complete?rangeBlocks:0,rawRetainedRangeBlocks:rawBlocks,returnedSwapLogs:summary?.returnedSwapLogs??null,perPool:summary?.perPool??null}};
}
export function nextRequest(j,startedAt,finishedAt){return projectJournal(j,startedAt,finishedAt,false).next}
function result(m,j,startedAt,finishedAt){
 ok(journalBytes(j).length<=LIMITS.maxJournalBytes,'journal_archive_cap');
 const r=projectJournal(j,startedAt,finishedAt,true);
 return {schemaVersion:1,sourceType:'historical_hydrex_fixed_pool_activity',manifestSHA256:sha(bytes(m)),endpoints:structuredClone(endpoints),startedAt,finishedAt,status:r.failure?'partial_or_unavailable':'observed_historical_hydrex_pool_activity',requests:j.length,failure:r.failure,gates:r.gates,projection:r.projection,projectionWithheldWithoutPostHeader:!r.gates.rangeEndpointsMatched,journalSHA256:sha(journalBytes(j)),journal:j,...ZERO};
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

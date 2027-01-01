// Frozen read-only historical endpoint getters. No network transport here.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {AbiCoder,id} from 'ethers';
import {reconstructHeaderHash} from './header-log-bloom.mjs';
import {readVerifiedEvidence as readNominal} from './candidate-first-hooked-nominal-quote-runner.mjs';
import {buildCandidatePrefixObservations} from './base-candidate-prefix-observations.mjs';
import {buildFirstCandidateConditionalPreprice} from './first-candidate-conditional-preprice.mjs';
import {sqrtPriceAtTick,tickAtSqrtPrice} from './v3-local-quote.mjs';

export const PREFIX='base-2027-01-01-first-v3-prefix-state-';
export const START='2027-01-01T01:10:00.000Z',END='2027-01-01T01:40:00.000Z';
export const LIMITS=Object.freeze({maxOriginReads:19,paceMs:1200,minPaceMs:1190,timeoutMs:12000,maxElapsedMs:240000,maxResponseBytes:600000,maxArchiveBytes:16*1024*1024,maxJournalBytes:12*1024*1024});
export const bytes=x=>Buffer.from(JSON.stringify(x,null,2)+'\n'),sha=x=>createHash('sha256').update(x).digest('hex'),journalBytes=j=>Buffer.from(j.map(x=>JSON.stringify(x)+'\n').join(''));
const ok=(v,r)=>{if(!v)throw Error(r)},eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),clone=structuredClone;
const canonical=x=>Array.isArray(x)?x.map(canonical):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])])):x;
const same=(a,b)=>eq(canonical(a),canonical(b));
const shape=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&eq(Object.keys(x).sort(),keys.slice().sort());
const date=x=>typeof x==='string'&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString()===x;
const read=n=>readFileSync(new URL(n,import.meta.url)),E='../docs/evidence/';
const N='base-2027-01-01-first-candidate-hooked-nominal-quote-';
const NOMINAL={manifest:'838645ae81eef0d87a0113adb4300b5741a757795b750d654d37caf6632e7017',rg:'34651c93fd9b75957d3391099187b443585a7e841f5b5e516f7de97dab92e1ad',rr:'3e3fc48de73d0090802b4ad0c82362c18ddc854dc1ca13b5250079c8caff8eb3',jg:'c8eb018f16f89e4945ec41e0ef7e77456b36e1de84664ceafda6a0f7f690d340',jr:'43bb353f07761b62d442112ee222cfad02c99089e458f6448b356c216a82f0ab'};
const POOL='0xe1bfc5ada1125718b53b2affc638ba9981f6070f',TX='0x7e4ecb1d12a18d85e61112207e07d7a03c2ad08851ea9397180875f434c19891';
const A={parent:{number:'0x49d77c3',hash:'0x35b7981f2252d859831bcd44b0f58a16e8720250467d1b1d4a280bd7df93e980'},event:{number:'0x49d77c4',hash:'0x262870fd925eddbf72fb91426f0260b807b37f4ad3bffd070bc330290888eaa1'}};
const TICKS=[-302100,-302090,-302080],WORDS=[-119,-118],SPACING=10,ABI=AbiCoder.defaultAbiCoder();
const TYPE={
 slot0:['uint160','int24','uint16','uint16','uint16','uint8','bool'],liquidity:['uint128'],
 bitmap:['uint256'],tick:['uint128','int128','uint256','uint256','int56','uint160','uint32','bool']
};
const FALSE_FLAGS=Object.freeze({transactionBodyRootVerified:false,transactionPrestateVerified:false,fullStateVerified:false,unloggedChangesRuledOut:false,completeBitmapObserved:false,allTicksObserved:false,storageProofVerified:false,actualHistoricalCallModeVerified:false,tokenBalancesVerified:false,permissionlessSettlementVerified:false,allInProfitVerified:false,profitDetermined:false,candidateEligible:false,currentVerified:false,executionAdmitted:false,executable:false});
const SOURCE_FILES=['./base-first-v3-prefix-state.mjs','./base-first-v3-prefix-state-runner.mjs','./base-candidate-prefix-observations.mjs','./candidate-first-hooked-nominal-quote.mjs','./candidate-first-hooked-nominal-quote-runner.mjs','./first-candidate-conditional-preprice.mjs','./header-log-bloom.mjs','./v3-local-quote.mjs','../package-lock.json'];
let cache;
export function verifyPrior(){
 if(!cache){
 const p=n=>new URL(E+N+n,import.meta.url);
 ok(sha(read(E+N+'manifest.json'))===NOMINAL.manifest,'prior_nominal_manifest');
 const n=readNominal(p('result.json.gz'),NOMINAL.rg,NOMINAL.rr,p('journal.jsonl.gz'),NOMINAL.jg,NOMINAL.jr);
 const prefix=buildCandidatePrefixObservations(),conditional=buildFirstCandidateConditionalPreprice(),v=prefix.firstCandidate.v3,x=conditional.v3;
 ok(n.requests===40&&n.fixture===false&&n.failure===null&&n.projection.canonicalRecheckMatched===true&&prefix.receiptContentsRootVerified===true&&prefix.completeScopedEmittedHistoryOnly===true&&prefix.firstCandidate.targetTransactionHash===TX&&v.emitter===POOL&&v.scopedLogCounts.before===0&&v.scopedLogCounts.target===1&&v.scopedLogCounts.after===0,'prior_prefix_scope');
 const target=v.chronologicalLogs[0];
 ok(target.transactionHash===TX&&target.transactionIndex===47&&target.logIndex===84&&target.decoded.sqrtPriceX96===x.observedEndPrice&&target.decoded.liquidity===x.observedLiquidity&&target.decoded.tick===x.observedEndTick&&eq(x.conditionalTwoStepBothModes.conditionalUnobservedTicksMustNotBeInitialized,TICKS),'prior_target_scope');
 const headers={};for(const a of ['parent','event']){
  const pre=n.journal.find(r=>r.role===a+'_pre'),post=n.journal.find(r=>r.role===a+'_post');
  ok(pre?.result?.number===A[a].number&&pre.result.hash===A[a].hash&&reconstructHeaderHash(pre.result)===A[a].hash&&same(pre.result,post.result),'prior_header_scope');headers[a]=pre.result;
 }
 ok(headers.event.parentHash===headers.parent.hash,'prior_header_link');
 cache={headers,prefixProvenance:prefix.provenance,conditional:x,target};
 }
 // Do not trust an altered compressed witness on later approval/replay passes.
 for(const w of Object.values(cache.prefixProvenance)){
  for(const [n,d] of [['manifest.json',w.manifest],['result.json.gz',w.rg],['journal.jsonl.gz',w.jg]])ok(sha(read(E+w.prefix+n))===d,'prior_archive_changed');
 }
 const I='base-2026-12-31-first-candidate-historical-identity-';
 for(const [n,d] of [['manifest.json','5131a8f859cd1ba3ed4de086ee6436b0a3b9bf5394b9eb038785fdcc51d50463'],['result.json.gz','3446ce96e34b88c22ef0b7ff0ed566494b33b361c894e4d49f26ca7ac75691eb'],['journal.jsonl.gz','71ec0775d16f3c0dc9e5a7d9d19e6338b22cf75191e52091cafbb5883e3d501c']])ok(sha(read(E+I+n))===d,'prior_identity_archive_changed');
 return clone(cache);
}
function getter(a,role,kind,signature,args=[],types=[]){
 return {role:a+'_'+role,anchor:a,kind,method:'eth_call',params:[{to:POOL,data:id(signature).slice(0,10)+ABI.encode(types,args).slice(2)},{blockHash:A[a].hash,requireCanonical:true}]};
}
function header(a,phase){return {role:a+'_'+phase,anchor:a,kind:'header',method:'eth_getBlockByNumber',params:[A[a].number,false]};}
const SCHEDULE=[{role:'chain',kind:'chain',method:'eth_chainId',params:[]},header('parent','pre'),header('event','pre')];
for(const a of ['parent','event']){
 SCHEDULE.push(getter(a,'slot0','slot0','slot0()'),getter(a,'liquidity','liquidity','liquidity()'));
 for(const w of WORDS)SCHEDULE.push({...getter(a,'bitmap_'+w,'bitmap','tickBitmap(int16)',[w],['int16']),word:w});
 for(const t of TICKS)SCHEDULE.push({...getter(a,'tick_'+t,'tick','ticks(int24)',[t],['int24']),tick:t});
}
SCHEDULE.push(header('parent','post'),header('event','post'));
const REQUESTS=SCHEDULE.map((s,i)=>({id:i+1,...s}));ok(REQUESTS.length===19,'scope_count');
export function buildManifest(){
 const p=verifyPrior();
 return {schemaVersion:1,profile:'first_candidate_v3_prefix_endpoint_state_v1',provider:'alchemy_base_mainnet_api_key',purpose:'exact frozen V3 getter observations at two canonical historical block ends; never transaction-local prestate or execution',chainId:8453,startUtc:START,endUtc:END,limits:clone(LIMITS),anchors:clone(A),pool:POOL,transactionHash:TX,transactionIndex:47,eventLogIndex:84,tickSpacing:SPACING,feePips:500,bitmapWords:clone(WORDS),ticks:clone(TICKS),priorNominal:clone(NOMINAL),priorPrefix:clone(p.prefixProvenance),priorHeaderSHA256:Object.fromEntries(Object.entries(p.headers).map(([a,h])=>[a,sha(bytes(canonical(h)))])),sourcePins:Object.fromEntries(SOURCE_FILES.map(f=>[f,sha(read(f))])),requests:clone(REQUESTS),...FALSE_FLAGS};
}
function decode(kind,raw){
 const types=TYPE[kind];ok(types&&typeof raw==='string'&&/^0x[0-9a-f]+$/.test(raw)&&raw.length===2+64*types.length,'noncanonical_abi');
 const v=Array.from(ABI.decode(types,raw));ok(ABI.encode(types,v)===raw,'noncanonical_abi');return v;
}
function validateRaw(s,raw,p){
 if(s.kind==='chain'){ok(raw==='0x2105','wrong_chain');return raw;}
 if(s.kind==='header'){ok(raw&&raw.number===A[s.anchor].number&&raw.hash===A[s.anchor].hash&&reconstructHeaderHash(raw)===raw.hash&&same(raw,p.headers[s.anchor]),'header_mismatch');return raw;}
 const v=decode(s.kind,raw);
 if(s.kind==='slot0'){
 const [price,tick,index,card,next,feeProtocol,unlocked]=v,t=Number(tick),m=tickAtSqrtPrice(price);
 ok((t===m||(t===m-1&&sqrtPriceAtTick(m)===price))&&card>0n&&index<card&&next>=card&&unlocked===true&&[feeProtocol&15n,feeProtocol>>4n].every(f=>f===0n||(f>=4n&&f<=10n)),'slot0_invalid');
 return {sqrtPriceX96:String(price),tick:t,observationIndex:Number(index),observationCardinality:Number(card),observationCardinalityNext:Number(next),feeProtocol:Number(feeProtocol),unlocked};
 }
 if(s.kind==='liquidity')return String(v[0]);
 if(s.kind==='bitmap')return String(v[0]);
 const [gross,net,feeGrowth0,feeGrowth1,tickCum,secLiq,sec,initialized]=v;
 ok(initialized===(gross>0n)&&net>=-gross&&net<=gross&&(initialized||[gross,net,feeGrowth0,feeGrowth1,tickCum,secLiq,sec].every(n=>n===0n)),'tick_invalid');
 return {liquidityGross:String(gross),liquidityNet:String(net),feeGrowthOutside0X128:String(feeGrowth0),feeGrowthOutside1X128:String(feeGrowth1),tickCumulativeOutside:String(tickCum),secondsPerLiquidityOutsideX128:String(secLiq),secondsOutside:Number(sec),initialized};
}
const safeError=x=>typeof x==='string'&&/^[a-z][a-z0-9_]{0,63}$/.test(x);
export function classifyRpcEnvelope(v,s){
 ok(v&&typeof v==='object'&&v.jsonrpc==='2.0'&&v.id===s.id,'rpc_envelope');
 if(shape(v,['jsonrpc','id','result']))return {kind:'result',result:v.result};
 ok(shape(v,['jsonrpc','id','error'])&&v.error&&Number.isSafeInteger(v.error.code)&&typeof v.error.message==='string','rpc_envelope');
 return {kind:'rpcError',rpcError:{code:v.error.code,message:v.error.message,...(v.error.data===undefined?{}:{data:v.error.data})}};
}
export function normalizeJournalEntry(s,response,startedAt,finishedAt){
 const head={id:s.id,role:s.role,method:s.method,params:clone(s.params),startedAt,finishedAt};
 ok(date(startedAt)&&date(finishedAt),'journal_time');
 if(shape(response,['kind','result'])&&response.kind==='result')return {...head,result:clone(response.result)};
 if(shape(response,['kind','rpcError'])&&response.kind==='rpcError'&&Number.isSafeInteger(response.rpcError?.code)&&typeof response.rpcError.message==='string')return {...head,error:'provider_rpc_error'};
 if(shape(response,['kind','error'])&&response.kind==='error'&&safeError(response.error))return {...head,error:response.error};
 throw Error('journal_response');
}
function scan(j,startedAt){
 const p=verifyPrior(),rows={};let failure=null,last=null;
 ok(Array.isArray(j)&&j.length<=REQUESTS.length&&journalBytes(j).length<=LIMITS.maxJournalBytes&&date(startedAt),'journal_scope');
 const t0=Date.parse(startedAt);ok(t0>=Date.parse(START)&&t0<Date.parse(END),'start_window_closed');
 for(const [i,r] of j.entries()){
  const s=REQUESTS[i],keys=['id','role','method','params','startedAt','finishedAt'];
  ok(!failure&&r&&r.id===s.id&&r.role===s.role&&r.method===s.method&&eq(r.params,s.params)&&date(r.startedAt)&&date(r.finishedAt),'journal_scope');
  const st=Date.parse(r.startedAt),fi=Date.parse(r.finishedAt);
  ok(st>=t0&&fi>=st&&fi-st<=LIMITS.timeoutMs&&fi-t0<=LIMITS.maxElapsedMs&&fi<Date.parse(END)&&(last===null||st-last>=LIMITS.minPaceMs),'journal_time');
  last=fi;
  if(shape(r,[...keys,'error'])&&safeError(r.error)){failure=r.error;continue;}
  ok(shape(r,[...keys,'result'])&&Buffer.byteLength(JSON.stringify(r.result))<=LIMITS.maxResponseBytes,'journal_result');
  try{rows[s.role]=validateRaw(s,r.result,p)}catch{failure='invalid_'+s.kind+'_result';}
 }
 return {p,rows,failure,last};
}
export function nextRequest(j,startedAt,nextStartedAt){
 const r=scan(j,startedAt);
 if(r.failure||j.length===REQUESTS.length)return null;
 ok(date(nextStartedAt)&&Date.parse(nextStartedAt)>=Date.parse(startedAt)&&Date.parse(nextStartedAt)-Date.parse(startedAt)<LIMITS.maxElapsedMs&&Date.parse(nextStartedAt)<Date.parse(END)&&(r.last===null||Date.parse(nextStartedAt)-r.last>=LIMITS.minPaceMs),'journal_time');
 return clone(REQUESTS[j.length]);
}
function project(rows,p){
 const x=p.conditional,br=x.conditionalTwoStepBothModes,anchors={};
 for(const a of ['parent','event']){
  const slot=rows[a+'_slot0'],liquidity=rows[a+'_liquidity'],bitmap=Object.fromEntries(WORDS.map(w=>[w,rows[a+'_bitmap_'+w]]));
  const ticks=TICKS.map(t=>{
   const compressed=Math.floor(t/SPACING),word=Math.floor(compressed/256),bit=((compressed%256)+256)%256;
   const bitSet=(BigInt(bitmap[word])&(1n<<BigInt(bit)))!==0n,tick=rows[a+'_tick_'+t];
   ok(bitSet===tick.initialized,'bitmap_tick_disagreement');return {tick:t,word,bit,bitSet,...tick};
  });
  anchors[a]={blockHash:A[a].hash,scope:'exact_historical_block_end_not_transaction_prestate',slot0:slot,liquidity,bitmap,ticks};
 }
 const z=anchors.parent,e=anchors.event;
 const priceInInterval=BigInt(z.slot0.sqrtPriceX96)>=BigInt(br.start.min)&&BigInt(z.slot0.sqrtPriceX96)<=BigInt(br.start.max);
 const sameWordEndpoints=WORDS.every(w=>z.bitmap[w]===e.bitmap[w]);
 const parentExpectedTick=tickAtSqrtPrice(BigInt(z.slot0.sqrtPriceX96));
 const parentTickMatches=z.slot0.tick===parentExpectedTick;
 const parentLiquidityMatches=z.liquidity===x.observedLiquidity;
 const eventTupleMatches={sqrtPriceX96:e.slot0.sqrtPriceX96===x.observedEndPrice,liquidity:e.liquidity===x.observedLiquidity,tick:e.slot0.tick===x.observedEndTick};
 const uninitializedBothEndpoints=[...z.ticks,...e.ticks].every(t=>!t.initialized);
 const branchEndpointCompatible=priceInInterval&&parentExpectedTick===x.conditionalContinuousExactOutput.startingTick&&parentTickMatches&&parentLiquidityMatches&&Object.values(eventTupleMatches).every(Boolean)&&sameWordEndpoints&&uninitializedBothEndpoints;
 return {anchors,rootVerifiedPriorReceiptPrefix:true,target:{transactionHash:TX,index:47,logIndex:84,...p.target.decoded},conditionalTwoStepBranch:{startInterval:br.start,boundaryTick:br.boundaryTick,requiredUninitializedTicks:TICKS.slice(),parentPriceInInterval:priceInInterval,parentTickMatches,parentLiquidityMatches,eventTupleMatches,bitmapWordsEqualAcrossEndpoints:sameWordEndpoints,uninitializedBothEndpoints,branchEndpointCompatible,interpretation:'Compatibility of two block endpoints and root-bound observed Swap; not intermediate storage proof or actual loop/call mode. Changed endpoints or initialized bits withhold the conditional branch, not a proof of other modes.'},...FALSE_FLAGS};
}
export function projectJournal(j,{fixture=true,startedAt=j[0]?.startedAt,finishedAt=j.at(-1)?.finishedAt??startedAt}={}){
 const m=buildManifest(),r=scan(j,startedAt);
 ok(typeof fixture==='boolean'&&date(finishedAt)&&Date.parse(finishedAt)>=Date.parse(startedAt)&&Date.parse(finishedAt)>=(r.last??Date.parse(startedAt))&&Date.parse(finishedAt)-Date.parse(startedAt)<=LIMITS.maxElapsedMs&&Date.parse(finishedAt)<Date.parse(END),'journal_finished_time');
 let failure=r.failure??(j.length===REQUESTS.length?null:'fixed_acquisition_incomplete'),projection=null;
 if(!failure){try{projection={...project(r.rows,r.p),fixtureGetterValues:fixture,actualHistoricalEndpointGetterEvidence:!fixture}}catch{failure='endpoint_reconciliation_failed';}}
 return {schemaVersion:1,sourceType:fixture?'synthetic_fixture_v3_endpoint_state':'historical_v3_endpoint_state',fixture,manifestSHA256:sha(bytes(m)),journalSHA256:sha(journalBytes(j)),startedAt,finishedAt,requests:j.length,status:failure?'partial_withheld':'complete_historical_observation',failure,projection,journal:clone(j),...FALSE_FLAGS};
}
export function replay(a,m=buildManifest(),j=a.journal){
 ok(eq(m,buildManifest())&&a.manifestSHA256===sha(bytes(m))&&eq(a.journal,j)&&a.journalSHA256===sha(journalBytes(j)),'archive_identity');
 const b=projectJournal(j,{fixture:a.fixture,startedAt:a.startedAt,finishedAt:a.finishedAt});ok(eq(a,b),'archive_replay_mismatch');return b;
}

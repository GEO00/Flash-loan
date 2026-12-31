// Fixed four-read observation of the event block for the three hookless pool IDs.
// Provider-returned logs only: no receipt trie, state reconstruction or trading.
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {Interface} from 'ethers';
import {reconstructPublishedHeaderHash,replay as replayCases} from './base-published-arb-cases.mjs';
import {KEYS} from './v4-published-cycle-state.mjs';
import {sqrtPriceAtTick,tickAtSqrtPrice} from './v3-local-quote.mjs';
export const PREFIX='base-2026-12-31-pool-prefix-events-';
export const START='2026-12-31T22:55:00.000Z',END='2026-12-31T23:25:00.000Z';
export const LIMITS=Object.freeze({maxOriginReads:4,paceMs:1200,minPaceMs:1190,timeoutMs:15000,maxElapsedMs:90000,maxResponseBytes:2*1024*1024,maxJournalBytes:8*1024*1024,maxArchiveBytes:10*1024*1024,maxLogs:1024});
export const bytes=x=>Buffer.from(JSON.stringify(x,null,2)+'\n'),sha=x=>createHash('sha256').update(x).digest('hex'),journalBytes=j=>Buffer.from(j.map(x=>JSON.stringify(x)+'\n').join(''));
const read=n=>readFileSync(new URL(n,import.meta.url)),ok=(v,r)=>{if(!v)throw Error(r)},eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),lower=x=>typeof x==='string'?x.toLowerCase():null;
const hash=x=>typeof x==='string'&&/^0x[0-9a-f]{64}$/.test(x),q=x=>typeof x==='string'&&/^0x(?:0|[1-9a-f][0-9a-f]{0,15})$/.test(x),date=s=>typeof s==='string'&&Number.isFinite(Date.parse(s))&&new Date(Date.parse(s)).toISOString()===s;
const shape=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&eq(Object.keys(x).sort(),[...keys].sort());
const MANAGER='0x498581ff718922c3f8e6a244956af099b2652b2b',BLOCK='0x1db0b87',BH='0x88108204fa53dba1359f1ce2a8c38de2dc710d8b22d7c31ef02a97347de4cb6d',PH='0xa7ee105f94222e924af644e2566a4f5672e397ea658a531f7203100cc2916fde',TS='0x684073f1',TX='0x009f0869c035769e1eee4ff1651e1949ec6f2054cae7866c916a417a0d407d17';
const PINS=Object.freeze({manifest:'2256111b4605a7bc4f2de2345f8dae805439b80b62d8e8c67fb74c387d9065c5',rg:'92ec626112d4e0bf31ff47bfc0c9d3b07393a8a23b8a6add88c321c76a32ee0c',rr:'e180f3b080dce8fd8bf0260346472eea5431a0a6eb72752b6c8e5bef8ab6e5eb',jg:'70f41a696d5898720cc6daf7c3a2f1f91cab80d7296f5fee482c2a74126daa94',jr:'21610df22ce8dee4ec5d30d916ce399b54d2dc5e8ad561037d04dfc594daef14'});
const IDS=Object.freeze(KEYS.map(k=>k.poolId));
const ABI=new Interface([
 'event Initialize(bytes32 indexed id,address indexed currency0,address indexed currency1,uint24 fee,int24 tickSpacing,address hooks,uint160 sqrtPriceX96,int24 tick)',
 'event Swap(bytes32 indexed id,address indexed sender,int128 amount0,int128 amount1,uint160 sqrtPriceX96,uint128 liquidity,int24 tick,uint24 fee)',
 'event ModifyLiquidity(bytes32 indexed id,address indexed sender,int24 tickLower,int24 tickUpper,int256 liquidityDelta,bytes32 salt)',
 'event Donate(bytes32 indexed id,address indexed sender,uint256 amount0,uint256 amount1)',
 'event ProtocolFeeUpdated(bytes32 indexed id,uint24 protocolFee)'
]);
const known=new Map(ABI.fragments.map(f=>[f.topicHash,f]));
const FLAGS=Object.freeze({providerCompletenessProven:false,headerConsensusIndependentlyVerified:false,transactionTrieInclusionVerified:false,receiptTrieInclusionVerified:false,transactionBoundaryStateVerified:false,fullStateVerified:false,actualHistoricalRouteRecreated:false,settlementVerified:false,profitVerified:false,currentVerified:false,candidateEligible:false,executable:false});
let priorCache;
function prior(){
 if(priorCache)return priorCache;
 const f=n=>read('../docs/evidence/base-2026-12-31-published-arb-cases-'+n),m=f('manifest.json'),z=f('result.json.gz'),jz=f('journal.jsonl.gz');
 ok(sha(m)===PINS.manifest&&sha(z)===PINS.rg&&sha(jz)===PINS.jg,'prior_pin');
 const a=gunzipSync(z,{maxOutputLength:12*1024*1024}),j=gunzipSync(jz,{maxOutputLength:6*1024*1024});ok(sha(a)===PINS.rr&&sha(j)===PINS.jr,'prior_pin');
 const jr=j.toString().trimEnd().split('\n').map(JSON.parse),r=replayCases(JSON.parse(a),JSON.parse(m),jr);
 ok(r.status==='observed_published_case_receipts_only'&&r.failure===null&&r.projection.allHeadersReconciled&&r.projection.fixture===false,'prior_scope');
 const headers=jr.filter(x=>x.method==='eth_getBlockByNumber'&&x.result?.hash===BH).map(x=>x.result),logs=jr.find(x=>x.role==='receipt'&&x.result?.transactionHash===TX)?.result?.logs;
 ok(headers.length===2&&headers.every(h=>h.number===BLOCK&&h.parentHash===PH&&h.timestamp===TS&&reconstructPublishedHeaderHash(h)===BH&&Array.isArray(h.transactions)&&h.transactions.length===210&&h.transactions[190]===TX&&h.transactions.every(hash)&&new Set(h.transactions).size===210)&&eq(headers[0].transactions,headers[1].transactions)&&Array.isArray(logs)&&logs.length===3,'prior_scope');
 const scoped=logs.filter(x=>x.address===MANAGER&&IDS.includes(x.topics[1]));ok(scoped.length===2&&eq(scoped.map(l=>l.logIndex),['0x1f9','0x1fa']),'prior_target_scope');
 priorCache={transactions:headers[0].transactions,rawTargetLogs:scoped};return priorCache;
}
function schedule(){return [{id:1,role:'chain',method:'eth_chainId',params:[]},{id:2,role:'event_pre',method:'eth_getBlockByNumber',params:[BLOCK,false]},{id:3,role:'scoped_logs',method:'eth_getLogs',params:[{blockHash:BH,address:MANAGER,topics:[null,[...IDS]]}]},{id:4,role:'event_post',method:'eth_getBlockByNumber',params:[BLOCK,false]}];}
export function buildManifest(){
 const p=prior();return {schemaVersion:1,profile:'base_v4_pool_prefix_events_v1',chainId:8453,provider:'alchemy_base_mainnet_api_key',startUtc:START,endUtc:END,limits:{...LIMITS},manager:MANAGER,head:{number:BLOCK,hash:BH,parentHash:PH,timestamp:TS},target:{hash:TX,index:190,sourceHeaderReportedTransactionCount:210,headerTransactionHashListSHA256:sha(bytes(p.transactions)),priorScopedLogSHA256:sha(bytes(p.rawTargetLogs))},poolKeys:structuredClone(KEYS),sourcePins:{...PINS},observerSHA256:sha(read('./base-pool-prefix-events.mjs')),runnerSHA256:sha(read('./base-pool-prefix-events-runner.mjs')),priorAnalysisSHA256:sha(read('./base-transaction-pool-event-analysis.mjs')),requests:schedule(),policy:'Exact block hash, manager, three pool keys and wildcard first event topic; unknown matching event retained and prestate withheld. No other calls, fallback, execution or provider completeness claim.',...FLAGS};
}
function headerCheck(h){
 ok(h&&h.hash===BH&&h.number===BLOCK&&h.parentHash===PH&&h.timestamp===TS&&reconstructPublishedHeaderHash(h)===BH&&eq(h.transactions,prior().transactions),'header_mismatch');
}
function tickCheck(p,t,key,allowBoundary){let d;try{d=tickAtSqrtPrice(p);}catch{throw Error('event_fields_invalid')}ok(Number(t)===d||(allowBoundary&&Number(t)===d-1&&d%key.tickSpacing===0&&sqrtPriceAtTick(d)===p),'event_fields_invalid')}
const logIdentity=l=>({address:l.address,topics:l.topics,data:l.data,blockHash:l.blockHash,blockNumber:l.blockNumber,transactionHash:l.transactionHash,transactionIndex:l.transactionIndex,logIndex:l.logIndex,removed:l.removed});
function decodeLog(l){
 ok(l&&l.address===MANAGER&&l.blockHash===BH&&l.blockNumber===BLOCK&&l.removed===false&&(!Object.hasOwn(l,'blockTimestamp')||l.blockTimestamp===TS)&&q(l.transactionIndex)&&q(l.logIndex)&&BigInt(l.transactionIndex)<210n&&BigInt(l.logIndex)<=1000000n&&l.transactionHash===prior().transactions[Number(BigInt(l.transactionIndex))]&&Array.isArray(l.topics)&&l.topics.length>=2&&l.topics.length<=4&&l.topics.every(hash)&&IDS.includes(l.topics[1])&&typeof l.data==='string'&&/^0x(?:[0-9a-f]{2})*$/.test(l.data)&&l.data.length<=16386,'log_identity');
 const key=KEYS.find(k=>k.poolId===l.topics[1]),fragment=known.get(l.topics[0]);
 const pos=Number(BigInt(l.transactionIndex)),row={poolId:key.poolId,keyName:key.name,transactionHash:l.transactionHash,transactionIndex:pos,logIndex:Number(BigInt(l.logIndex)),phase:pos<190?'before_target':pos===190?'target':'after_target',event:fragment?.name??'unknown_matching_event',fields:null,raw:logIdentity(l)};
 if(!fragment)return row;
 let x;
 try{const decoded=ABI.parseLog({topics:l.topics,data:l.data});ok(decoded?.name===fragment.name,'event_abi_invalid');const back=ABI.encodeEventLog(fragment,decoded.args);ok(eq(back.topics.map(lower),l.topics)&&lower(back.data)===l.data,'event_abi_invalid');x=decoded.args}catch{throw Error('event_abi_invalid')}
 switch(fragment.name){
 case 'Initialize':ok(lower(x.currency0)===key.currency0&&lower(x.currency1)===key.currency1&&Number(x.fee)===key.fee&&Number(x.tickSpacing)===key.tickSpacing&&lower(x.hooks)===key.hooks,'event_fields_invalid');tickCheck(x.sqrtPriceX96,x.tick,key,false);row.fields={sqrtPriceX96:String(x.sqrtPriceX96),tick:Number(x.tick)};break;
 case 'Swap':ok(Number(x.fee)>=key.fee&&Number(x.fee)<=key.fee+1000-Math.floor(key.fee*1000/1000000),'event_fields_invalid');tickCheck(x.sqrtPriceX96,x.tick,key,!(x.amount0>0n&&x.amount1<0n));row.fields={amount0:String(x.amount0),amount1:String(x.amount1),sqrtPriceX96:String(x.sqrtPriceX96),liquidity:String(x.liquidity),tick:Number(x.tick),feePips:Number(x.fee)};break;
 case 'ModifyLiquidity':ok(x.tickLower>=-887272n&&x.tickUpper<=887272n&&x.tickLower<x.tickUpper&&x.tickLower%BigInt(key.tickSpacing)===0n&&x.tickUpper%BigInt(key.tickSpacing)===0n,'event_fields_invalid');row.fields={tickLower:Number(x.tickLower),tickUpper:Number(x.tickUpper),liquidityDelta:String(x.liquidityDelta)};break;
 case 'Donate':row.fields={amount0:String(x.amount0),amount1:String(x.amount1)};break;
 case 'ProtocolFeeUpdated':ok((x.protocolFee&4095n)<=1000n&&(x.protocolFee>>12n)<=1000n,'event_fields_invalid');row.fields={packed:Number(x.protocolFee),zeroForOnePips:Number(x.protocolFee&4095n),oneForZeroPips:Number(x.protocolFee>>12n)};break;
 }
 return row;
}
export function projectLogs(logs){
 ok(Array.isArray(logs)&&logs.length<=LIMITS.maxLogs,'log_cap');
 const rows=logs.map(decodeLog).sort((a,b)=>a.logIndex-b.logIndex);
 ok(rows.every((l,i)=>i===0||l.logIndex>rows[i-1].logIndex&&l.transactionIndex>=rows[i-1].transactionIndex),'log_order');
 const target=rows.filter(x=>x.phase==='target');
 ok(eq(target.map(x=>x.raw),prior().rawTargetLogs.map(logIdentity)),'target_log_mismatch');
 const pools=KEYS.map(k=>{const subset=rows.filter(x=>x.poolId===k.poolId),phaseCounts=Object.fromEntries(['before_target','target','after_target'].map(p=>[p,subset.filter(l=>l.phase===p).length]));return {poolId:k.poolId,keyName:k.name,phaseCounts,eventCounts:Object.fromEntries([...new Set(subset.map(l=>l.event))].map(e=>[e,subset.filter(l=>l.event===e).length])),providerReturnedNoBeforeEvents:phaseCounts.before_target===0,providerReturnedNoAfterEvents:phaseCounts.after_target===0}});
 const unknown=rows.filter(x=>x.event==='unknown_matching_event').length;
 return {rows,pools,totalReturned:rows.length,targetRawLogsMatched:2,beforeCount:rows.filter(x=>x.phase==='before_target').length,afterCount:rows.filter(x=>x.phase==='after_target').length,unknownMatchingEvents:unknown,providerReturnedOnlyTargetLogs:rows.length===2,interpretation:'Observed matching logs across one source block. No event silence establishes absence without receipt commitment verification; liquidity, fee, hook, token and other storage state are not reconstructed. Unknown matching events withhold interpretation.'};
}
const reasons=new Set(['wrong_chain','header_mismatch','log_identity','log_cap','log_order','event_abi_invalid','event_fields_invalid','target_log_mismatch','fixed_scope_refused','start_window_closed','transport_time_budget','transport_error','response_too_large','response_read_error','invalid_utf8','credential_echo_refused','malformed_json','provider_rpc_error','transport_failed','fixed_acquisition_incomplete','journal_archive_budget']);
const safe=x=>typeof x==='string'&&(reasons.has(x)||/^http_[1-5][0-9]{2}$/.test(x));
export function classifyRpcEnvelope(v,s){ok(shape(v,['jsonrpc','id','result'])&&v.jsonrpc==='2.0'&&v.id===s.id,'provider_rpc_error');return {kind:'result',result:v.result}}
export function normalizeJournalEntry(s,r,startedAt,finishedAt){ok(shape(r,['kind','result'])&&r.kind==='result'&&Buffer.byteLength(JSON.stringify(r.result))<=LIMITS.maxResponseBytes,'provider_rpc_error');return {id:s.id,role:s.role,method:s.method,params:s.params,startedAt,finishedAt,result:r.result}}
function project(j,startedAt,finishedAt,final){
 ok(Array.isArray(j)&&j.length<=4&&date(startedAt)&&date(finishedAt)&&Date.parse(startedAt)>=Date.parse(START)&&Date.parse(startedAt)<Date.parse(END)&&Date.parse(finishedAt)>=Date.parse(startedAt),'archive_scope');
 const ss=schedule(),gates={chainMatched:false,preHeaderMatched:false,targetLogsMatched:false,postHeaderMatched:false};let failure=null,prev=null,projection=null;
 for(let i=0;i<j.length;i++){
  const r=j[i],s=ss[i],st=Date.parse(r.startedAt),en=Date.parse(r.finishedAt),fields=['result','error'].filter(k=>Object.hasOwn(r,k));
  ok(!failure&&fields.length===1&&shape(r,['id','role','method','params','startedAt','finishedAt',fields[0]])&&r.id===s.id&&r.role===s.role&&r.method===s.method&&eq(r.params,s.params),'journal_scope');
  ok(date(r.startedAt)&&date(r.finishedAt)&&en>=st&&st>=Date.parse(startedAt)&&en<=Date.parse(finishedAt)&&st<Date.parse(END)&&(prev===null||st-prev>=LIMITS.minPaceMs)&&st-Date.parse(startedAt)<LIMITS.maxElapsedMs&&en-st<=LIMITS.timeoutMs+2000,'journal_timing');prev=en;
  if(fields[0]==='error'){ok(safe(r.error),'journal_error');failure={id:s.id,role:s.role,reason:r.error};continue}
  ok(en<Date.parse(END)&&en-Date.parse(startedAt)<=LIMITS.maxElapsedMs&&en-st<=LIMITS.timeoutMs&&Buffer.byteLength(JSON.stringify(r.result))<=LIMITS.maxResponseBytes,'journal_success_budget');
  try{if(i===0){ok(r.result==='0x2105','wrong_chain');gates.chainMatched=true}else if(i===1){headerCheck(r.result);gates.preHeaderMatched=true}else if(i===2){projection=projectLogs(r.result);gates.targetLogsMatched=true}else{headerCheck(r.result);gates.postHeaderMatched=true}}
  catch(e){failure={id:s.id,role:s.role,reason:safe(e.message)?e.message:'event_abi_invalid'}}
 }
 const complete=!failure&&j.length===4&&Object.values(gates).every(Boolean);
 let next=complete||failure?null:ss[j.length];
 if(next&&journalBytes(j).length+LIMITS.maxResponseBytes+4096>LIMITS.maxJournalBytes){failure={id:next.id,role:next.role,reason:'journal_archive_budget'};next=null}
 if(final&&next){failure={id:next.id,role:next.role,reason:'fixed_acquisition_incomplete'};next=null}
 return {gates,failure,next,projection:complete?projection:null};
}
export function nextRequest(j,startedAt,finishedAt){return project(j,startedAt,finishedAt,false).next}
function result(m,j,startedAt,finishedAt,fixture){const p=project(j,startedAt,finishedAt,true);return {schemaVersion:1,sourceType:fixture?'synthetic_transport_fixture':'historical_v4_pool_prefix_events',manifestSHA256:sha(bytes(m)),startedAt,finishedAt,status:p.failure?'partial_or_unavailable':'observed_scoped_pool_logs_only',requests:j.length,failure:p.failure,gates:p.gates,projection:p.projection?{...p.projection,fixture}:null,projectionWithheldWithoutPostHeader:!p.gates.postHeaderMatched,journalSHA256:sha(journalBytes(j)),journal:j,...FLAGS}}
export async function observe(rpc,{m=buildManifest(),approvedSHA,wait=ms=>new Promise(r=>setTimeout(r,ms)),now=Date.now,onJournal=()=>{},fixture=true}={}){
 const fixed=buildManifest();ok(typeof fixture==='boolean'&&typeof rpc==='function'&&eq(m,fixed)&&approvedSHA===sha(bytes(fixed)),'manifest_scope');m=fixed;
 const startedAt=new Date(now()).toISOString(),j=[];ok(Date.parse(startedAt)>=Date.parse(START)&&Date.parse(startedAt)<Date.parse(END),'start_window_closed');
 for(let i=0;i<4;i++){const s=nextRequest(j,startedAt,new Date(now()).toISOString());if(!s)break;if(i)await wait(LIMITS.paceMs);const t=now(),st=new Date(t).toISOString();if(t>=Date.parse(END)||t-Date.parse(startedAt)>=LIMITS.maxElapsedMs||j.length&&t-Date.parse(j.at(-1).finishedAt)<LIMITS.minPaceMs)break;
  let entry;try{const x=await rpc({jsonrpc:'2.0',id:s.id,method:s.method,params:structuredClone(s.params)}),en=now();ok(en<Date.parse(END)&&en-Date.parse(startedAt)<=LIMITS.maxElapsedMs&&en-t<=LIMITS.timeoutMs,'transport_time_budget');entry=normalizeJournalEntry(s,x,st,new Date(en).toISOString())}catch(e){entry={id:s.id,role:s.role,method:s.method,params:s.params,startedAt:st,finishedAt:new Date(now()).toISOString(),error:safe(e.safeCode)?e.safeCode:safe(e.message)?e.message:'transport_failed'}}j.push(entry);onJournal(structuredClone(entry));
 }return result(m,j,startedAt,new Date(now()).toISOString(),fixture)
}
export function replay(a,m=buildManifest(),j=a.journal){ok(eq(m,buildManifest())&&a.manifestSHA256===sha(bytes(m))&&eq(a.journal,j)&&a.journalSHA256===sha(journalBytes(j))&&['historical_v4_pool_prefix_events','synthetic_transport_fixture'].includes(a.sourceType),'archive_identity');const b=result(m,j,a.startedAt,a.finishedAt,a.sourceType==='synthetic_transport_fixture');ok(eq(a,b),'archive_replay_mismatch');return b}

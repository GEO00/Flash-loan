// Offline fixed historical receipt census. No network transport, query selection or price model.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {Interface} from 'ethers';
import {reconstructHeaderHash} from './header-log-bloom.mjs';
import {verifyBlockReceiptContents} from './base-receipt-root.mjs';

export const PREFIX='base-2026-12-31-fixed-receipt-census-';
export const START='2026-12-31T11:50:00.000Z',END='2026-12-31T12:15:00.000Z';
export const LIMITS=Object.freeze({maxOriginReads:31,paceMs:1200,minPaceMs:1190,timeoutMs:20000,maxElapsedMs:360000,maxResponseBytes:4*1024*1024,maxArchiveBytes:128*1024*1024,maxJournalBytes:64*1024*1024,maxReceiptsPerBlock:512,maxLogsPerBlock:4096});
export const bytes=x=>Buffer.from(JSON.stringify(x,null,2)+'\n'),sha=x=>createHash('sha256').update(x).digest('hex'),journalBytes=j=>Buffer.from(j.map(x=>JSON.stringify(x)+'\n').join(''));
const ok=(x,r)=>{if(!x)throw Error(r)},eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const shape=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&eq(Object.keys(x).sort(),keys.slice().sort());
const date=s=>typeof s==='string'&&Number.isFinite(Date.parse(s))&&new Date(Date.parse(s)).toISOString()===s;
const read=n=>readFileSync(new URL(n,import.meta.url)),file=n=>read('../docs/evidence/'+n);
const addr=x=>typeof x==='string'&&/^0x[0-9a-f]{40}$/.test(x),hash=x=>typeof x==='string'&&/^0x[0-9a-f]{64}$/.test(x);
const PIN=Object.freeze({
 stream:['base-2026-12-31-alchemy-head-sample.json','b8386ae8fc8051d724384c54536699ff10172e6aea8ac531af3d4031b54f8075'],
 weth:['base-2026-12-31-weth-prospective-range-declaration.json','c1397fdb9769a8d8597fcd6aa8ab96c33d4d62d0fdc72284276fe39e2bc6e812'],
 stable:['base-2026-12-31-stable-cl-prospective-range-declaration.json','2bded7185bb82c9e960fc359db897f06060b6eca29dc625257a37f5ef818ded5'],
 aero:['base-2026-12-31-aero-token-pool-activity-manifest.json','fc21e9118af48940d42cc6fe9daa8192370e91e61b47910a8aa0544b63d1748c'],
 v4:['base-2026-12-31-v4-event-census-manifest.json','966ee6c13a785ea827d0bbbed1fddbdf18a105ef8981f32503518caa25f1e2c8']
});
const FALSE_FLAGS=Object.freeze({wholeMarketCoverage:false,historicalPoolIdentityVerified:false,transactionBodyRootVerified:false,headerConsensusIndependentlyVerified:false,independentPriorScopedLogsMatched:false,transactionBoundaryStateVerified:false,fullStateVerified:false,providerCompletenessProven:false,exactQuoteAttempted:false,profitDetermined:false,currentVerified:false,candidateEligible:false,executable:false});
const ABI=Object.freeze({
 v3:new Interface(['event Swap(address indexed sender,address indexed recipient,int256 amount0,int256 amount1,uint160 sqrtPriceX96,uint128 liquidity,int24 tick)']),
 pancake:new Interface(['event Swap(address indexed sender,address indexed recipient,int256 amount0,int256 amount1,uint160 sqrtPriceX96,uint128 liquidity,int24 tick,uint128 protocolFeesToken0,uint128 protocolFeesToken1)']),
 basic:new Interface(['event Swap(address indexed sender,address indexed to,uint256 amount0In,uint256 amount1In,uint256 amount0Out,uint256 amount1Out)']),
 v4:new Interface(['event Swap(bytes32 indexed id,address indexed sender,int128 amount0,int128 amount1,uint160 sqrtPriceX96,uint128 liquidity,int24 tick,uint24 fee)'])
});
const topic=kind=>ABI[kind].getEvent('Swap').topicHash;
function load(k){const [n,d]=PIN[k],b=file(n);ok(sha(b)===d,'source_digest_mismatch');return JSON.parse(b)}
function fixedScope(){
 const s=load('stream'),w=load('weth'),t=load('stable'),a=load('aero'),v=load('v4');
 ok(s.status==='observed'&&s.chainId===8453&&s.transport==='websocket_newHeads'&&s.unsubscribed===true&&s.receipts.length===40,'stream_source_scope');
 const heads=s.receipts.slice(0,10).map((x,i)=>{
  ok(x.number===String(77428676+i)&&hash(x.hash)&&hash(x.parentHash)&&Number.isSafeInteger(x.timestampSeconds)&&Number.isSafeInteger(x.receivedWallMs)&&Number.isSafeInteger(x.elapsedMs)&&(!i||x.parentHash===s.receipts[i-1].hash&&x.timestampSeconds>=s.receipts[i-1].timestampSeconds),'stream_head_scope');
  return {number:x.number,hash:x.hash,parentHash:x.parentHash,timestampSeconds:x.timestampSeconds,receivedWallMs:x.receivedWallMs,elapsedMs:x.elapsedMs};
 });
 const ordinary=(p,family)=>{const id=p.poolId,kind=p.venue==='pancakeswap-v3'?'pancake':'v3';return {key:id,address:id,scopeFamily:family,venue:p.venue,swapKind:kind,swapTopic:topic(kind)}};
 const keys=[...w.pools.map(p=>ordinary(p,'weth_registry')), ...t.pools.map(p=>ordinary(p,'stable_registry')), ...a.pools.map(p=>{const kind=p.factoryRole==='cl'?'v3':'basic';return {key:p.poolAddress,address:p.poolAddress,scopeFamily:'aero_registry',venue:p.factoryRole==='cl'?'aero-new-cl':'aero-new-basic',swapKind:kind,swapTopic:topic(kind)}}), ...v.poolIds.map(id=>({key:id,address:v.manager,scopeFamily:'v4_registry',venue:'uniswap-v4',swapKind:'v4',swapTopic:topic('v4')}))];
 ok(w.pools.length===4&&t.pools.length===8&&a.pools.length===8&&v.poolIds.length===4&&keys.length===24&&new Set(keys.map(k=>k.key)).size===24&&keys.every(k=>addr(k.address)&&(k.swapKind==='v4'?hash(k.key):k.key===k.address))&&v.manager==='0x498581ff718922c3f8e6a244956af099b2652b2b','registry_scope');
 const addresses=[...new Set(keys.map(k=>k.address))];ok(addresses.length===21,'registry_address_scope');
 return {heads,keys,addresses};
}
function schedule(heads){
 const rows=[{role:'chain',method:'eth_chainId',params:[]}];
 for(const h of heads){const n='0x'+BigInt(h.number).toString(16);rows.push({role:'pre_header',method:'eth_getBlockByNumber',params:[n,false],blockHash:h.hash},{role:'receipts',method:'eth_getBlockReceipts',params:[h.hash],blockHash:h.hash},{role:'post_header',method:'eth_getBlockByNumber',params:[n,false],blockHash:h.hash})}
 return rows.map((r,i)=>({...r,id:i+1}));
}
export function buildManifest(){
 const scope=fixedScope(),requests=schedule(scope.heads);ok(requests.length===31,'fixed_scope_changed');
 return {schemaVersion:1,profile:'first_ten_frozen_websocket_heads_fixed_receipt_census_v1',source:{pins:structuredClone(PIN),observerSHA256:sha(read('./base-fixed-receipt-census.mjs')),runnerSHA256:sha(read('./base-fixed-receipt-census-runner.mjs')),headerSHA256:sha(read('./header-log-bloom.mjs')),receiptVerifierSHA256:sha(read('./base-receipt-root.mjs'))},chainId:8453,provider:'alchemy_base_mainnet_api_key',startUtc:START,endUtc:END,limits:structuredClone(LIMITS),heads:scope.heads,keys:scope.keys,scopeAddresses:scope.addresses,requests,policy:'First ten archived WSS arrivals, contiguous frozen hashes; no profit selection. Verify provided header reconstruction, full receipt content trie root, bloom, receipt and log order, gas. The RPC transaction hash list is not verified against transaction trie; known address/PoolId registry was identified later, so only log pattern census, not historical venue identity/profit or whole-market recall. No independent prior scoped-log comparison.',...FALSE_FLAGS};
}
function checkHeader(raw,h){
 ok(raw&&raw.hash===h.hash&&raw.parentHash===h.parentHash&&typeof raw.number==='string'&&/^0x[0-9a-f]+$/.test(raw.number)&&String(BigInt(raw.number))===h.number&&typeof raw.timestamp==='string'&&BigInt(raw.timestamp)===BigInt(h.timestampSeconds),'header_identity_mismatch');
 let got;try{got=reconstructHeaderHash(raw)}catch{throw Error('header_reconstruction_mismatch')}ok(got===h.hash,'header_reconstruction_mismatch');
 ok(Array.isArray(raw.transactions)&&raw.transactions.length>=1&&raw.transactions.length<=LIMITS.maxReceiptsPerBlock&&raw.transactions.every(hash)&&new Set(raw.transactions).size===raw.transactions.length,'header_transaction_list_invalid');
}
function classify(log,key){
 if(log.topics[0]!==key.swapTopic)return {classification:'other_scoped_log',swapShape:null};
 try{
  const abi=ABI[key.swapKind],p=abi.parseLog({topics:log.topics,data:log.data});ok(p?.name==='Swap','swap_shape_invalid');
  const e=abi.encodeEventLog(p.fragment,p.args);ok(eq(e.topics,log.topics.map(x=>x.toLowerCase()))&&e.data===log.data.toLowerCase(),'swap_shape_invalid');
  const r=p.args;
  if(key.swapKind==='basic'){
   const amounts=[r.amount0In,r.amount1In,r.amount0Out,r.amount1Out].map(String);
   return {classification:'canonical_swap_topic_and_shape',swapShape:{amount0In:amounts[0],amount1In:amounts[1],amount0Out:amounts[2],amount1Out:amounts[3],directionalPattern:(r.amount0In>0n&&r.amount1Out>0n&&r.amount1In===0n&&r.amount0Out===0n)||(r.amount1In>0n&&r.amount0Out>0n&&r.amount0In===0n&&r.amount1Out===0n),amountMeaning:'event_fields_only_not_settlement'}};
  }
  const out={amount0:String(r.amount0),amount1:String(r.amount1),sqrtPriceX96:String(r.sqrtPriceX96),liquidity:String(r.liquidity),tick:Number(r.tick),directionalPattern:(r.amount0<0n&&r.amount1>0n)||(r.amount0>0n&&r.amount1<0n),amountMeaning:key.swapKind==='v4'?'caller_accounting_event_delta_only':'pool_accounting_event_delta_only'};
  if(key.swapKind==='v4')out.feePips=Number(r.fee);
  return {classification:'canonical_swap_topic_and_shape',swapShape:out};
 }catch{return {classification:'swap_topic_shape_unrecognized',swapShape:null}}
}
// The prior-scoped input required by the reused verifier is deliberately
// derived from the same receipts, NOT independently corroborated logs.
// The proof used here is the separate computation of receipt trie root,
// bloom and order against the hash-reconstructed header.
const cache=new Map();
function blockReceiptProof(header,receipts,scope){
 ok(Array.isArray(receipts)&&receipts.length<=LIMITS.maxReceiptsPerBlock&&Buffer.byteLength(JSON.stringify(receipts))<=LIMITS.maxResponseBytes,'receipt_count_mismatch');
 const cacheKey=sha(Buffer.from(JSON.stringify([header,receipts,scope.keys])));if(cache.has(cacheKey))return structuredClone(cache.get(cacheKey));
 const all=receipts.flatMap(r=>Array.isArray(r?.logs)?r.logs:[]);ok(all.length<=LIMITS.maxLogsPerBlock,'log_bound');
 const watch=new Set(scope.addresses),scoped=all.filter(l=>watch.has(l?.address?.toLowerCase()));
 const verified=verifyBlockReceiptContents({header,receipts,scopeAddresses:scope.addresses,priorScopedLogs:scoped,expectedReceiptCount:header.transactions.length});
 ok(verified.receiptContentsCommitted===true,verified.reason??'receipt_validation_failed');
 const events=[],perKey=scope.keys.map(k=>({key:k.key,scopeFamily:k.scopeFamily,venue:k.venue,allScopedLogs:0,canonicalSwapShapeCount:0,directionalSwapShapeCount:0,unrecognizedSwapShapeCount:0,otherLogCount:0}));
 let managerOtherLogs=0;
 for(const l of scoped){
  const address=l.address.toLowerCase(),key=scope.keys.find(k=>k.address===address&&(k.swapKind!=='v4'||l.topics[1]?.toLowerCase()===k.key));
  if(!key){managerOtherLogs++;continue}
  const c=classify(l,key),p=perKey.find(x=>x.key===key.key);p.allScopedLogs++;
  if(c.classification==='canonical_swap_topic_and_shape'){p.canonicalSwapShapeCount++;if(c.swapShape.directionalPattern)p.directionalSwapShapeCount++}
  else if(c.classification==='swap_topic_shape_unrecognized')p.unrecognizedSwapShapeCount++;
  else p.otherLogCount++;
  events.push({key:key.key,address,scopeFamily:key.scopeFamily,blockHash:l.blockHash,transactionHash:l.transactionHash,transactionIndex:String(BigInt(l.transactionIndex)),logIndex:String(BigInt(l.logIndex)),topics:l.topics,data:l.data,...c});
 }
 const x={computedReceiptRoot:verified.computedReceiptRoot,receiptContentsCommitted:true,verifiedReceiptCount:verified.verifiedReceiptCount,verifiedLogCount:verified.verifiedLogCount,verifiedWatchedAddressLogCount:verified.verifiedScopedLogCount,depositCount:verified.depositCount,transactionHashListSHA256:sha(bytes(header.transactions)),blockGasUsed:String(BigInt(header.gasUsed)),blockBloomMatched:true,receiptAndLogOrderMatched:true,managerUnselectedLogs:managerOtherLogs,perKey,scopedEvents:events,canonicalSwapShapeCount:events.filter(x=>x.classification==='canonical_swap_topic_and_shape').length,directionalSwapShapeCount:events.filter(x=>x.swapShape?.directionalPattern).length};
 if(cache.size>=16)cache.delete(cache.keys().next().value);cache.set(cacheKey,structuredClone(x));return x;
}
// Explicit fixture-only content verifier seam. Its header is not a frozen WSS
// anchor; the production observer independently checks reconstructed headers.
export function projectReceiptBlockFixture({header,receipts}){return {...blockReceiptProof(header,receipts,fixedScope()),fixture:true,headerConsensusIndependentlyVerified:false,independentPriorScopedLogsMatched:false,transactionBodyRootVerified:false,executable:false}}
const reasons=new Set(['wrong_chain','header_identity_mismatch','header_reconstruction_mismatch','header_transaction_list_invalid','header_transaction_list_mismatch','receipt_validation_failed','receipt_count_mismatch','log_bound','fixed_scope_refused','start_window_closed','transport_time_budget','transport_error','response_too_large','response_read_error','invalid_utf8','credential_echo_refused','malformed_json','provider_rpc_error','transport_failed','fixed_acquisition_incomplete','journal_archive_budget']);
const safe=x=>typeof x==='string'&&(reasons.has(x)||/^http_[1-5][0-9]{2}$/.test(x)||/^(?:receipt|block|deposit|unsupported|failed|expected|invalid|scope|topic|duplicate|trie|unexpected)_[a-z_]{1,80}$/.test(x));
export function classifyRpcEnvelope(v,s){ok(shape(v,['jsonrpc','id','result'])&&v.jsonrpc==='2.0'&&v.id===s.id,'provider_rpc_error');return {kind:'result',result:v.result}}
export function normalizeJournalEntry(s,r,startedAt,finishedAt){ok(shape(r,['kind','result'])&&r.kind==='result','provider_rpc_error');const t=JSON.stringify(r.result);ok(typeof t==='string','provider_rpc_error');ok(Buffer.byteLength(t)<=LIMITS.maxResponseBytes,'response_too_large');return {id:s.id,role:s.role,method:s.method,params:s.params,startedAt,finishedAt,result:r.result}}
function reduce(j,startedAt,finishedAt,final){
 ok(Array.isArray(j)&&j.length<=31,'journal_scope');ok(date(startedAt)&&date(finishedAt)&&Date.parse(startedAt)>=Date.parse(START)&&Date.parse(startedAt)<Date.parse(END)&&Date.parse(finishedAt)>=Date.parse(startedAt),'archive_timing');
 const scope=fixedScope(),requests=schedule(scope.heads),rows=[],gates={chainMatched:false,completedHeaderReceiptTriples:0};
 let failure=null,prev=null,active=null,rawReceiptResponses=0;
 for(let i=0;i<j.length;i++){
  const r=j[i],s=requests[i],st=Date.parse(r.startedAt),en=Date.parse(r.finishedAt),fields=['result','error'].filter(k=>Object.hasOwn(r,k));
  ok(!failure&&fields.length===1&&shape(r,['id','role','method','params','startedAt','finishedAt',fields[0]])&&r.id===s.id&&r.role===s.role&&r.method===s.method&&eq(r.params,s.params),'journal_scope');
  ok(date(r.startedAt)&&date(r.finishedAt)&&en>=st&&st>=Date.parse(startedAt)&&en<=Date.parse(finishedAt)&&st<Date.parse(END)&&(prev===null||st-prev>=LIMITS.minPaceMs)&&st-Date.parse(startedAt)<LIMITS.maxElapsedMs&&en-st<=LIMITS.timeoutMs+2000,'journal_timing');
  prev=en;if(fields[0]==='error'){ok(safe(r.error),'journal_error');failure={id:s.id,role:s.role,reason:r.error};continue}
  ok(en<Date.parse(END)&&en-Date.parse(startedAt)<=LIMITS.maxElapsedMs&&en-st<=LIMITS.timeoutMs,'journal_success_time_budget');ok(Buffer.byteLength(JSON.stringify(r.result))<=LIMITS.maxResponseBytes,'journal_response_cap');
  try{
   if(s.role==='chain'){ok(r.result==='0x2105','wrong_chain');gates.chainMatched=true;continue}
   const h=scope.heads.find(x=>x.hash===s.blockHash);
   if(s.role==='pre_header'){checkHeader(r.result,h);active={header:r.result,head:h,proof:null}}
   else if(s.role==='receipts'){rawReceiptResponses++;ok(active?.head.hash===h.hash&&!active.proof,'fixed_scope_refused');active.proof=blockReceiptProof(active.header,r.result,scope)}
   else{checkHeader(r.result,h);ok(active?.proof&&eq(active.header.transactions,r.result.transactions),'header_transaction_list_mismatch');rows.push({head:active.head,...active.proof});active=null;gates.completedHeaderReceiptTriples++}
  }catch(e){failure={id:s.id,role:s.role,reason:safe(e.message)?e.message:'receipt_validation_failed'}}
 }
 const full=!failure&&j.length===31&&gates.chainMatched&&rows.length===10;
 if(!full&&!failure&&journalBytes(j).length+LIMITS.maxResponseBytes+8192>LIMITS.maxJournalBytes)failure={id:j.length+1,role:requests[j.length]?.role||'post_header',reason:'journal_archive_budget'};
 if(final&&!full&&!failure)failure={id:j.length+1,role:requests[j.length]?.role||'post_header',reason:'fixed_acquisition_incomplete'};
 const perKey=full?scope.keys.map(k=>{const data=rows.map(r=>r.perKey.find(x=>x.key===k.key));return {...k,blocksWithAnyScopedLogs:data.filter(x=>x.allScopedLogs>0).length,allScopedLogs:data.reduce((n,x)=>n+x.allScopedLogs,0),canonicalSwapShapeCount:data.reduce((n,x)=>n+x.canonicalSwapShapeCount,0),directionalSwapShapeCount:data.reduce((n,x)=>n+x.directionalSwapShapeCount,0),unrecognizedSwapShapeCount:data.reduce((n,x)=>n+x.unrecognizedSwapShapeCount,0),otherLogCount:data.reduce((n,x)=>n+x.otherLogCount,0)}}):null;
 return {gates,failure,next:!full&&!failure?requests[j.length]:null,projection:{completeReceiptCensus:full,plannedBlocks:10,plannedPoolBlockCells:240,rawRetainedReceiptResponses:rawReceiptResponses,rawCompletedHeaderReceiptTriples:rows.length,verifiedBlocks:full?10:0,verifiedReceipts:full?rows.reduce((n,x)=>n+x.verifiedReceiptCount,0):null,verifiedLogs:full?rows.reduce((n,x)=>n+x.verifiedLogCount,0):null,canonicalSwapShapeCount:full?rows.reduce((n,x)=>n+x.canonicalSwapShapeCount,0):null,directionalSwapShapeCount:full?rows.reduce((n,x)=>n+x.directionalSwapShapeCount,0):null,perKey,rows:full?rows:null,interpretation:'All receipt content roots, blooms, ordering and provided transaction hash-list associations reconciled for these frozen headers only. No same-block contract identity proof, independent prior scoped logs, transaction trie validation, economic opportunity or whole-market recall.'}};
}
export function nextRequest(j,startedAt,finishedAt){return reduce(j,startedAt,finishedAt,false).next}
function result(m,j,startedAt,finishedAt,fixture){
 ok(typeof fixture==='boolean'&&journalBytes(j).length<=LIMITS.maxJournalBytes,'journal_archive_cap');const r=reduce(j,startedAt,finishedAt,true);
 return {schemaVersion:1,sourceType:fixture?'synthetic_transport_fixture':'historical_fixed_receipt_census',manifestSHA256:sha(bytes(m)),startedAt,finishedAt,status:r.failure?'partial_or_unavailable':'observed_historical_receipt_commitments_only',requests:j.length,failure:r.failure,gates:r.gates,projection:{...r.projection,fixture},projectionWithheldWithoutAllBlocks:!r.projection.completeReceiptCensus,journalSHA256:sha(journalBytes(j)),journal:j,...FALSE_FLAGS};
}
export async function observe(rpc,{m=buildManifest(),approvedSHA,wait=ms=>new Promise(r=>setTimeout(r,ms)),now=Date.now,onJournal=()=>{},fixture=false}={}){
 const fixed=buildManifest();ok(typeof fixture==='boolean'&&typeof rpc==='function'&&eq(m,fixed)&&approvedSHA===sha(bytes(fixed)),'manifest_scope');m=fixed;
 const startedAt=new Date(now()).toISOString(),j=[];ok(Date.parse(startedAt)>=Date.parse(START)&&Date.parse(startedAt)<Date.parse(END),'start_window_closed');
 for(let i=0;i<31;i++){
  const s=nextRequest(j,startedAt,new Date(now()).toISOString());if(!s)break;if(i)await wait(LIMITS.paceMs);
  const t=now(),st=new Date(t).toISOString();if(t>=Date.parse(END)||t-Date.parse(startedAt)>=LIMITS.maxElapsedMs||j.length&&t-Date.parse(j.at(-1).finishedAt)<LIMITS.minPaceMs)break;
  let entry;try{const raw=await rpc({jsonrpc:'2.0',id:s.id,method:s.method,params:structuredClone(s.params)}),en=now();ok(en<Date.parse(END)&&en-Date.parse(startedAt)<=LIMITS.maxElapsedMs&&en-t<=LIMITS.timeoutMs,'transport_time_budget');entry=normalizeJournalEntry(s,raw,st,new Date(en).toISOString())}catch(e){entry={id:s.id,role:s.role,method:s.method,params:s.params,startedAt:st,finishedAt:new Date(now()).toISOString(),error:safe(e.safeCode)?e.safeCode:safe(e.message)?e.message:'transport_failed'}}
  j.push(entry);onJournal(structuredClone(entry));
 }
 return result(m,j,startedAt,new Date(now()).toISOString(),fixture);
}
export function replay(a,m=buildManifest(),j=a.journal){ok(eq(m,buildManifest())&&a.manifestSHA256===sha(bytes(m))&&eq(a.journal,j)&&a.journalSHA256===sha(journalBytes(j)),'archive_identity');ok(['historical_fixed_receipt_census','synthetic_transport_fixture'].includes(a.sourceType),'archive_source_type');const b=result(m,j,a.startedAt,a.finishedAt,a.sourceType==='synthetic_transport_fixture');ok(eq(a,b),'archive_replay_mismatch');return b}

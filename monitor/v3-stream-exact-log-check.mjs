// Read-only comparison of a predeclared bounded header subset to exact
// provider receipts. No trading/current-state authority. The caller must
// verify the stream archive and declaration hashes before running.
import {setTimeout as sleep} from 'node:timers/promises';
import {normalizeHead} from './canonical-head-sample.mjs';
import {validateLogs} from './v3-weth-event.mjs';
import {assessHeaderLogScope} from './header-log-bloom.mjs';
const POOLS=Object.freeze(['0x72ab388e2e2f6facef59e3c3fa2c4e29011c2d38','0xb4cb800910b228ed3d0834cf79d697127bbb00e5']);
const hash=/^0x[0-9a-f]{64}$/i,q=/^0x(?:0|[1-9a-f][0-9a-f]{0,15})$/i,digest=/^[a-f0-9]{64}$/;
const ensure=(ok,reason)=>{if(!ok)throw Error(reason)};
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const core=h=>({number:h.number,hash:h.hash,parentHash:h.parentHash,timestampSeconds:h.timestampSeconds});
const tag=h=>'0x'+BigInt(h.number).toString(16);
function assertScope(d){
 ensure(d?.schemaVersion===1&&d.provider==='alchemy_base_mainnet_api_key'&&d.chainId===8453&&digest.test(d.streamRawSHA256)&&digest.test(d.streamDeclarationSHA256)&&eq(d.addresses,POOLS)&&d.selection==='first_six_contiguous_heads_after_both_acks_no_replacement'&&d.maxRequests===19&&d.paceMs===520&&d.minRecordedGapMs===500&&d.maxResponseBytes===600000&&d.timeoutMs===12000&&d.currentVerified===false&&d.executable===false,'scope_invalid');
 ensure(Array.isArray(d.blocks)&&d.blocks.length===6,'scope_invalid');
 for(let i=0;i<d.blocks.length;i++){
  const h=d.blocks[i];ensure(typeof h.number==='string'&&/^[1-9]\d{0,15}$/.test(h.number)&&hash.test(h.hash)&&hash.test(h.parentHash)&&h.hash!==h.parentHash&&Number.isSafeInteger(h.timestampSeconds)&&h.timestampSeconds>0&&eq(core(h),h),'head_invalid');
  if(i){const p=d.blocks[i-1];ensure(BigInt(h.number)===BigInt(p.number)+1n&&h.parentHash===p.hash&&h.timestampSeconds>=p.timestampSeconds,'head_not_contiguous');}
 }
 return d;
}
function allowed(d,r){
 try{
  if(r?.jsonrpc!=='2.0'||!Number.isInteger(r.id)||r.id<1||r.id>d.maxRequests||!Array.isArray(r.params))return false;
  if(r.id===1)return r.method==='eth_chainId'&&r.params.length===0;
  const h=d.blocks[Math.floor((r.id-2)/3)],phase=(r.id-2)%3;
  return phase===1?r.method==='eth_getLogs'&&eq(r.params,[{blockHash:h.hash,address:POOLS}]):r.method==='eth_getBlockByNumber'&&eq(r.params,[tag(h),false]);
 }catch{return false;}
}
export function makeScopedTransport(declaration,endpoint){
 const d=assertScope(declaration),u=new URL(endpoint);
 ensure(u.protocol==='https:'&&u.hostname==='base-mainnet.g.alchemy.com'&&!u.port&&!u.username&&!u.password&&!u.hash&&!u.search&&/^\/v2\/[A-Za-z0-9_-]+$/.test(u.pathname),'dedicated_endpoint_required');
 const key=u.pathname.slice(4);let count=0;
 return async r=>{
  const fail=safeCode=>{throw Object.assign(Error(safeCode),{safeCode})};
  if(count>=d.maxRequests||r.id!==count+1||!allowed(d,r))fail('fixed_scope_refused');count++;
  let res;try{res=await fetch(u,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(r),redirect:'error',signal:AbortSignal.timeout(d.timeoutMs)});}catch{fail('transport_error');}
  if(!res.ok){await res.body?.cancel().catch(()=>{});fail('http_'+res.status);}
  const parts=[];let n=0;
  try{for await(const chunk of res.body){n+=chunk.length;if(n>d.maxResponseBytes)fail('response_too_large');parts.push(chunk);}}catch(e){if(e.safeCode)throw e;fail('response_read_error');}
  let raw;try{raw=new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(parts));}catch{fail('invalid_utf8');}
  if(raw.includes(key)||raw.includes(u.href))fail('credential_echo_refused');
  let m;try{m=JSON.parse(raw);}catch{fail('malformed_json');}
  if(m?.jsonrpc!=='2.0'||m.id!==r.id||m.error||!Object.hasOwn(m,'result'))fail('invalid_rpc_response');
  return m.result;
 };
}
export async function acquireExactLogs(declaration,rpc,{wait=sleep,now=Date.now,onJournal=()=>{}}={}){
 const d=assertScope(declaration),journal=[],blocks=[],startedAt=new Date(now()).toISOString();let failure=null,phase='chain';
 const read=async(method,params)=>{
  ensure(journal.length<d.maxRequests,'read_budget');
  if(journal.length)await wait(d.paceMs);
  const row={id:journal.length+1,method,params,startedAt:new Date(now()).toISOString()};journal.push(row);
  try{row.result=await rpc({jsonrpc:'2.0',id:row.id,method,params});return row.result;}catch(e){row.error=e?.safeCode||'transport_or_provider_error';throw Error(row.error);}finally{row.finishedAt=new Date(now()).toISOString();onJournal(row);}
 };
 try{
  ensure(await read('eth_chainId',[])==='0x2105','wrong_chain');
  for(const head of d.blocks){
   phase=head.number;
   const before=await read('eth_getBlockByNumber',[tag(head),false]);ensure(eq(normalizeHead(before),head),'canonical_header_mismatch');
   const logs=await read('eth_getLogs',[{blockHash:head.hash,address:POOLS}]);const counts=validateLogs(logs,head);
   const after=await read('eth_getBlockByNumber',[tag(head),false]);ensure(eq(normalizeHead(after),head),'canonical_header_mismatch');
   const a=assessHeaderLogScope({header:before,expectedHead:head,addresses:POOLS,observedLogs:logs}),b=assessHeaderLogScope({header:after,expectedHead:head,addresses:POOLS,observedLogs:logs});
   ensure(a.status!=='unavailable'&&eq(a,b),'header_bloom_scope_mismatch');
   blocks.push({head,logs,...counts,bloom:a,canonicalRecheckMatched:true});
  }
 }catch(e){failure={phase,reason:/^[a-z0-9_]+$/.test(e.message)?e.message:'validation_error'};}
 return {schemaVersion:1,provider:d.provider,streamRawSHA256:d.streamRawSHA256,streamDeclarationSHA256:d.streamDeclarationSHA256,startedAt,finishedAt:new Date(now()).toISOString(),status:failure?'partial_or_unavailable':'observed',failure,requests:journal.length,blocks,journal,currentVerified:false,providerCompletenessProven:false,executable:false};
}
export async function replayExactLogs(d,archive,lines){
 assertScope(d);
 ensure(archive?.schemaVersion===1&&archive.provider===d.provider&&archive.streamRawSHA256===d.streamRawSHA256&&archive.streamDeclarationSHA256===d.streamDeclarationSHA256&&archive.currentVerified===false&&archive.providerCompletenessProven===false&&archive.executable===false&&archive.requests===archive.journal?.length&&archive.requests<=d.maxRequests&&eq(lines,archive.journal),'archive_scope_mismatch');
 let i=0,prior=null,invalid=false;
 const back=await acquireExactLogs(d,async r=>{
  const row=archive.journal[i++];
  try{ensure(row?.id===r.id&&row.method===r.method&&eq(row.params,r.params),'journal_mismatch');
   const start=Date.parse(row.startedAt),end=Date.parse(row.finishedAt);
   ensure(Number.isFinite(start)&&Number.isFinite(end)&&end>=start&&(prior===null||start-prior>=d.minRecordedGapMs),'journal_pace_mismatch');prior=end;
   ensure(row.error?(!Object.hasOwn(row,'result')&&/^[a-z0-9_]+$/.test(row.error)):Object.hasOwn(row,'result'),'journal_result_missing');
  }catch{invalid=true;throw Error('replay_invalid');}
  if(row.error)throw Object.assign(Error('recorded_failure'),{safeCode:row.error});return row.result;
 },{wait:async()=>{},now:()=>Date.parse(archive.startedAt)});
 ensure(!invalid&&i===archive.requests&&back.status===archive.status&&eq(back.failure,archive.failure)&&eq(back.blocks,archive.blocks),'replay_mismatch');
 return {status:back.status,requests:i,blocks:back.blocks.length,executable:false};
}
// Compare each retained stream event with exact scoped provider log bytes
// under the same canonical block hash. Missing/late/duplicates/extras remain
// visible; same provider agreement does not prove independent completeness.
function canonicalLog(l){
 const requireHex=(x,r)=>ensure(typeof x==='string'&&r.test(x),'invalid_stream_log');
 requireHex(l?.address,/^0x[0-9a-f]{40}$/i);requireHex(l?.blockHash,hash);requireHex(l?.blockNumber,q);
 requireHex(l?.transactionHash,hash);requireHex(l?.transactionIndex,q);requireHex(l?.logIndex,q);
 ensure(POOLS.includes(l.address.toLowerCase())&&typeof l.removed==='boolean'&&Array.isArray(l.topics)&&l.topics.length<=4&&l.topics.every(x=>typeof x==='string'&&hash.test(x))&&typeof l.data==='string'&&/^0x(?:[0-9a-f]{2})*$/i.test(l.data)&&l.data.length<=32770,'invalid_stream_log');
 return {address:l.address.toLowerCase(),blockHash:l.blockHash.toLowerCase(),blockNumber:String(BigInt(l.blockNumber)),transactionHash:l.transactionHash.toLowerCase(),transactionIndex:String(BigInt(l.transactionIndex)),logIndex:String(BigInt(l.logIndex)),removed:l.removed,topics:l.topics.map(x=>x.toLowerCase()),data:l.data.toLowerCase()};
}
const key=l=>l.blockHash+'|'+l.logIndex;
export function compareStreamReceipts({declaration,exactArchive,streamLogs,streamHeads}={}){
 const d=assertScope(declaration);ensure(exactArchive?.status==='observed'&&exactArchive.blocks?.length===d.blocks.length&&exactArchive.currentVerified===false&&exactArchive.executable===false&&Array.isArray(streamLogs)&&streamLogs.length<=256&&Array.isArray(streamHeads)&&streamHeads.length<=100,'comparison_scope_invalid');
 ensure(eq(exactArchive.blocks.map(b=>b.head),d.blocks),'comparison_block_scope_mismatch');
 const H=new Map(d.blocks.map(h=>[h.hash,h]));
 const hs=streamHeads.filter(h=>H.has(h?.head?.hash));ensure(hs.length===6&&hs.every(h=>eq(core(h.head),H.get(h.head.hash))&&Number.isFinite(h.elapsedMs)&&h.elapsedMs>=0&&h.elapsedMs<=30000)&&new Set(hs.map(h=>h.head.hash)).size===6,'stream_head_scope_invalid');
 const rows=[];let outsideScope=0;
 const allLogs=streamLogs.map(r=>{ensure(Number.isFinite(r.elapsedMs)&&r.elapsedMs>=0&&r.elapsedMs<=30000,'stream_log_time_invalid');const log=canonicalLog(r.log);if(!H.has(log.blockHash))outsideScope++;return {log,elapsedMs:r.elapsedMs};});
 for(const b of exactArchive.blocks){
  ensure(H.has(b.head.hash)&&eq(b.head,H.get(b.head.hash))&&b.canonicalRecheckMatched,'scope_mismatch');
  const headerTime=hs.find(h=>h.head.hash===b.head.hash).elapsedMs;
  const expected=b.logs.map(canonicalLog),actual=allLogs.filter(r=>r.log.blockHash===b.head.hash);
  const seen=new Map();for(const r of actual){const k=key(r.log);seen.set(k,[...(seen.get(k)||[]),r]);}
  const missing=[],mismatched=[],matched=[],extras=[],duplicates=[],removed=[];
  for(const l of expected){const candidates=seen.get(key(l))||[];if(!candidates.length)missing.push(key(l));else if(candidates.length!==1||!eq(candidates[0].log,l))mismatched.push(key(l));else matched.push({key:key(l),logMinusHeadReceiptMs:candidates[0].elapsedMs-headerTime});}
  for(const [k,events] of seen){if(events.length>1)duplicates.push(k);if(!expected.some(l=>key(l)===k))extras.push(k);if(events.some(r=>r.log.removed))removed.push(k);}
  rows.push({head:b.head,expectedCount:expected.length,streamCount:actual.length,matched,missing,mismatched,extras,duplicates,removed,exactObservedAgreement:missing.length+mismatched.length+extras.length+duplicates.length+removed.length===0});
 }
 return {schemaVersion:1,source:'same_provider_stream_vs_exact_hash_historical_log_reads',sampledBlocks:rows.length,expectedLogCount:rows.reduce((n,r)=>n+r.expectedCount,0),retainedStreamLogCount:rows.reduce((n,r)=>n+r.streamCount,0),matchingLogCount:rows.reduce((n,r)=>n+r.matched.length,0),exactObservedAgreementBlocks:rows.filter(r=>r.exactObservedAgreement).length,outsideScopeStreamLogCount:outsideScope,rows,providerCompletenessProven:false,currentVerified:false,executable:false,notice:'Observation agreement is not consensus/finality, completeness, current pool state, or a measured end-to-end quote. Receipt time differences use one local clock.'};
}

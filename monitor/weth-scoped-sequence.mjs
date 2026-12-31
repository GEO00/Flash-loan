// Fixed WETH/native-USDC read-only scheduling coordinator. No networking,
// state freshness, execution or candidate eligibility. A stream notification
// is a hint, never an ordinary complete eth_getLogs receipt.
import {createCanonicalInvalidation} from './canonical-invalidation.mjs';
import {normalizeHead} from './canonical-head-sample.mjs';
import {assessHeaderLogScope} from './header-log-bloom.mjs';
import {validateLogs} from './v3-weth-event.mjs';
import {v3ReceiptSHA256,compareV3AmountState,projectV3AmountState} from './v3-state-delta.mjs';
export const WETH_SCOPE=Object.freeze(['0x72ab388e2e2f6facef59e3c3fa2c4e29011c2d38','0xb4cb800910b228ed3d0834cf79d697127bbb00e5']);
const scope=new Set(WETH_SCOPE),H=/^0x[0-9a-f]{64}$/i,Q=/^0x(?:0|[1-9a-f][0-9a-f]{0,15})$/i;
const ok=(p,r)=>{if(!p)throw Error(r)};
const hash=x=>{ok(typeof x==='string'&&H.test(x)&&!/^0x0+$/i.test(x),'invalid_hash');return x.toLowerCase()};
const tag=n=>'0x'+BigInt(n).toString(16);
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const safeReason=e=>/^[a-z0-9_]+$/.test(e?.message)?e.message:'malformed_observation';
function core(h){
 if(typeof h?.number==='string'&&/^[1-9][0-9]{0,15}$/.test(h.number)){
  return normalizeHead({number:tag(h.number),hash:h.hash,parentHash:h.parentHash,timestamp:tag(h.timestampSeconds)});
 }
 return normalizeHead(h);
}
function scopedLog(l){
 ok(l&&typeof l==='object'&&l.removed===false&&(!Object.hasOwn(l,'chainId')||l.chainId===8453),'removed_or_invalid_log');
 const bh=hash(l.blockHash);ok(typeof l.blockNumber==='string'&&Q.test(l.blockNumber)&&BigInt(l.blockNumber)>0n,'invalid_log_number');
 const number=BigInt(l.blockNumber).toString();
 validateLogs([l],{hash:bh,number});
 return {address:l.address.toLowerCase(),blockHash:bh,blockNumber:tag(number),transactionHash:l.transactionHash.toLowerCase(),transactionIndex:tag(l.transactionIndex),logIndex:tag(l.logIndex),removed:false,topics:l.topics.map(t=>t.toLowerCase()),data:l.data.toLowerCase()};
}
function receiptParts(r){
 ok(r?.callerAttested===true&&r.method==='eth_getLogs'&&Array.isArray(r.params)&&r.params.length===1&&typeof r.receiptSHA256==='string'&&/^[a-f0-9]{64}$/.test(r.receiptSHA256),'receipt_not_attested');
 const f=r.params[0];
 ok(f&&Object.keys(f).sort().join(',')==='address,blockHash'&&Array.isArray(f.address)&&f.address.length===2&&new Set(f.address.map(a=>typeof a==='string'?a.toLowerCase():null)).size===2&&f.address.every(a=>typeof a==='string'&&scope.has(a.toLowerCase())),'receipt_scope_mismatch');
 ok(Array.isArray(r.result)&&r.result.length<=256,'log_capacity_exceeded');
 ok(v3ReceiptSHA256(r)===r.receiptSHA256,'receipt_digest_mismatch');
 return {blockHash:hash(f.blockHash),digest:r.receiptSHA256,raw:r.result};
}
export function createWethScopedSequence({maxPendingBlocks=32,maxLogsPerBlock=256}={}){
 ok(Number.isInteger(maxPendingBlocks)&&maxPendingBlocks>=1&&maxPendingBlocks<=64&&Number.isInteger(maxLogsPerBlock)&&maxLogsPerBlock>=1&&maxLogsPerBlock<=256,'invalid_coordinator_bounds');
 const canonical=createCanonicalInvalidation({verifiedWatchedPools:WETH_SCOPE.map(poolAddress=>({poolAddress,status:'registered_at_block'})),maxRememberedBlocks:maxPendingBlocks+1,maxPendingBlocks});
 let anchorHead=null,head=null,requiresResync=true,reason='initial_sync_required',generation=0;
 const blocks=new Map(),future=new Map();
 function state(){
  return {status:requiresResync?'resync_required':'observed_hints_only',reason,generation,head:head?{...head}:null,
   blocks:[...blocks.values()].map(b=>({head:{...b.head},bloomStatus:b.bloom.status,headerHashReconstructed:b.bloom.headerHashReconstructed,
    logLookup:b.receipt?'exact_hash_receipt_observed':b.bloom.allScopedAddressesExcluded?'conditional_lookup_skip_hint_only':'independent_exact_hash_receipt_pending',
    streamNotificationCount:b.logs.size,receiptCount:b.receipt?b.receipt.logs.length:null,receiptSHA256:b.receipt?.digest??null,
    comparison:b.comparison?.status??null,status:b.comparison?'covered_fields_compared':b.receipt?'independent_snapshot_comparison_pending':b.bloom.allScopedAddressesExcluded?'conditional_bloom_exclusion_hint':'pending',currentVerified:false,executable:false})),
   futureBlocks:future.size,oldQuoteEligibility:false,currentVerified:false,candidateEligible:false,executable:false};
 }
 function fail(r){canonical.markTransportLost();blocks.clear();future.clear();head=null;anchorHead=null;requiresResync=true;reason=r;generation++;return state();}
 function attempt(fn){if(requiresResync)return state();try{fn();return state();}catch(e){return fail(safeReason(e));}}
 function anchor({chainId,header,callerAttested}={}){
  try{
   ok(chainId===8453&&callerAttested===true&&(!Object.hasOwn(header||{},'chainId')||header.chainId===8453),'anchor_not_attested');
   const h=core(header);
   const c=canonical.resyncVerifiedHead({chainId:8453,header:{number:tag(h.number),hash:h.hash,parentHash:h.parentHash}});
   ok(!c.requiresResync,'invalid_anchor');
   anchorHead=h;head=h;blocks.clear();future.clear();requiresResync=false;reason=null;generation++;canonical.drain();return state();
  }catch(e){return fail(safeReason(e));}
 }
 function assess(raw,h){return assessHeaderLogScope({header:raw,expectedHead:h,addresses:WETH_SCOPE});}
 function assertBloomLog(b,l){
  if(b.bloom.headerHashReconstructed){const row=b.bloom.rows.find(r=>r.address===l.address);ok(row?.disposition==='may_have_logs','stream_or_receipt_contradicts_bloom');}
 }
 function checkHintOrder(logs,h){
  validateLogs([...logs.values()].sort((a,b)=>BigInt(a.logIndex)<BigInt(b.logIndex)?-1:1),h);
 }
 function acceptLog(b,l){
  ok(l.blockHash===b.head.hash&&BigInt(l.blockNumber)===BigInt(b.head.number),'log_block_mismatch');
  assertBloomLog(b,l);const old=b.logs.get(l.logIndex);
  if(old){ok(eq(old,l),'conflicting_duplicate_log');return;}
  ok(b.logs.size<maxLogsPerBlock,'log_capacity_exceeded');
  if(b.receipt){const match=b.receipt.logs.find(r=>r.logIndex===l.logIndex);ok(match&&eq(match,l),'stream_log_missing_or_conflicts_with_receipt');}
  b.logs.set(l.logIndex,l);checkHintOrder(b.logs,b.head);
 }
 function addFuture(l){
  const n=BigInt(l.blockNumber),cur=BigInt(head.number);
  ok(n>cur&&n<=cur+BigInt(maxPendingBlocks),'future_log_outside_window');
  let f=future.get(l.blockHash);
  if(!f){
   ok(future.size+blocks.size<maxPendingBlocks,'pending_block_capacity_exceeded');
   ok(![...future.values()].some(r=>r.number===n),'conflicting_future_block');
   f={number:n,logs:new Map()};future.set(l.blockHash,f);
  }
  ok(f.number===n,'conflicting_future_block');
  const old=f.logs.get(l.logIndex);if(old){ok(eq(old,l),'conflicting_duplicate_log');return;}
  ok(f.logs.size<maxLogsPerBlock,'log_capacity_exceeded');f.logs.set(l.logIndex,l);checkHintOrder(f.logs,{hash:l.blockHash,number:f.number.toString()});
 }
 function ingestLog(raw){return attempt(()=>{
  const l=scopedLog(raw);ok(scope.has(l.address),'unexpected_scope_log');
  const b=blocks.get(l.blockHash);
  if(b)acceptLog(b,l);else addFuture(l);
 });}
 function ingestHead(raw){return attempt(()=>{
  ok(!Object.hasOwn(raw||{},'chainId')||raw.chainId===8453,'foreign_chain');const h=core(raw);
  const b=blocks.get(h.hash);
  if(b){
   ok(eq(b.head,h),'conflicting_duplicate_head');
   const newer=assess(raw,h);
   if(newer.headerHashReconstructed){
    if(b.bloom.headerHashReconstructed)ok(eq(b.bloom,newer),'conflicting_bloom_assessment');
    else{b.bloom=newer;for(const l of b.logs.values())assertBloomLog(b,l);for(const l of b.receipt?.logs??[])assertBloomLog(b,l);}
   }
   return;
  }
  // A late exact duplicate anchor is harmless; never convert it to a receipt.
  if(eq(h,anchorHead))return;
  ok(BigInt(h.number)>BigInt(head.number)&&h.timestampSeconds>=head.timestampSeconds,'stale_or_conflicting_head');
  // Reuse the canonical invalidation state machine STRICTLY as a head-only
  // scheduling adapter. [] below is a local placeholder, never provider logs,
  // never exposed as a receipt and never used to infer unchanged state.
  const c=canonical.ingestCanonicalBlock({chainId:8453,header:{number:tag(h.number),hash:h.hash,parentHash:h.parentHash},logs:[]});
  ok(!c.requiresResync,c.reason||'canonical_head_resync');canonical.drain();
  for(const [fh,f] of future)if(f.number===BigInt(h.number))ok(fh===h.hash,'future_log_head_conflict');
  const f=future.get(h.hash);if(f)future.delete(h.hash);
  // Bounded retention: only historically reconciled/conditional negative
  // hints can be evicted; never discard unresolved positive receipts.
  if(blocks.size+future.size>=maxPendingBlocks){
   const oldest=blocks.values().next().value;
   ok(oldest&&(oldest.comparison||oldest.bloom.allScopedAddressesExcluded&&!oldest.receipt),'pending_block_capacity_exceeded');
   blocks.delete(oldest.head.hash);
  }
  const row={head:h,bloom:assess(raw,h),logs:new Map(),receipt:null,comparison:null};
  blocks.set(h.hash,row);head=h;generation++;
  for(const l of f?.logs.values()??[])acceptLog(row,l);
 });}
 function ingestReceipt(r){return attempt(()=>{
  const part=receiptParts(r),b=blocks.get(part.blockHash);
  ok(b,'receipt_head_not_retained');
  ok(Array.isArray(part.raw)&&part.raw.length<=maxLogsPerBlock,'log_capacity_exceeded');
  validateLogs(part.raw,b.head);const logs=part.raw.map(scopedLog);
  for(const l of logs)assertBloomLog(b,l);
  for(const l of b.logs.values()){const same=logs.find(x=>x.logIndex===l.logIndex);ok(same&&eq(same,l),'stream_log_missing_or_conflicts_with_receipt');}
  if(b.receipt){ok(b.receipt.digest===part.digest&&eq(b.receipt.logs,logs),'conflicting_exact_hash_receipt');return;}
  b.receipt={digest:part.digest,logs,raw:structuredClone(r)};
 });}
 function reconcile({blockHash,anchorSnapshots,independentSnapshots,callerAttested}={}){return attempt(()=>{
  const b=blocks.get(hash(blockHash));ok(b?.receipt,'independent_exact_hash_receipt_required');
  ok(callerAttested===true&&Array.isArray(anchorSnapshots)&&anchorSnapshots.length===2,'snapshot_acquisition_not_attested');
  const prior=core(anchorSnapshots[0].block);
  const projection=projectV3AmountState({snapshots:anchorSnapshots,anchorHeader:prior,nextHeader:b.head,receipt:b.receipt.raw});
  ok(projection?.receiptSHA256===b.receipt.digest&&eq(core(projection.nextHeader),b.head),'projection_receipt_or_head_mismatch');
  const addresses=projection.snapshots?.map(s=>typeof s.poolAddress==='string'?s.poolAddress.toLowerCase():null);
  ok(addresses?.length===2&&new Set(addresses).size===2&&addresses.every(a=>scope.has(a)),'projection_scope_mismatch');
  const comparison=compareV3AmountState({projection,independentSnapshots});
  ok(comparison.status==='covered_amount_state_matches','snapshot_reconciliation_failed');
  b.comparison=comparison;
 });}
 return Object.freeze({anchor,ingestHead,ingestLog,ingestReceipt,reconcile,markTransportLost:()=>fail('transport_lost'),state});
}

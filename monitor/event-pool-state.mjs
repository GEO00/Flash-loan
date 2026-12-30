/**
 * Bounded read-only event scheduler and exact-generation pool receipt cache.
 *
 * Logs invalidate; they do not establish pool state, price, completeness,
 * unchanged reserves, or execution. Only a caller's independently verified
 * block-pinned read and registration evidence can populate the cache. The
 * caller must not expose the attestation interface to untrusted RPC/API input.
 * No network, signing, trade submission, or price/profit calculation here.
 */
import {createHash} from 'node:crypto';
import {createCanonicalInvalidation} from './canonical-invalidation.mjs';

const ADDRESS=/^0x[0-9a-f]{40}$/i,HASH=/^0x[0-9a-f]{64}$/i,DIGEST=/^[0-9a-f]{64}$/;
const Q=/^0x(?:0|[1-9a-f][0-9a-f]{0,15})$/i,UINT=/^(?:0|[1-9]\d{0,77})$/;
const MAX_UINT=(1n<<256n)-1n,CHAIN=8453;
const record=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const exact=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const digest=x=>typeof x==='string'&&DIGEST.test(x)&&!/^0+$/.test(x);
function address(x){if(typeof x!=='string'||!ADDRESS.test(x)||/^0x0+$/i.test(x))throw Error('invalid_address');return x.toLowerCase();}
function blockHash(x){if(typeof x!=='string'||!HASH.test(x)||/^0x0+$/i.test(x))throw Error('invalid_block_hash');return x.toLowerCase();}
function number(x){if(typeof x!=='string'||!Q.test(x)||BigInt(x)<=0n||BigInt(x)>BigInt(Number.MAX_SAFE_INTEGER))throw Error('invalid_block_number');return '0x'+BigInt(x).toString(16);}
function units(x,{allowZero=false}={}){if(typeof x!=='string'||!UINT.test(x)||BigInt(x)>MAX_UINT||(!allowZero&&x==='0'))throw Error('invalid_raw_units');return x;}
function header(x){if(!record(x))throw Error('invalid_header');const hash=blockHash(x.hash),parentHash=blockHash(x.parentHash);if(hash===parentHash)throw Error('invalid_header');return {number:number(x.number),hash,parentHash};}
function descriptor(x){
 if(!record(x)||x.status!=='registered_at_block'||x.chainId!==CHAIN||typeof x.venue!=='string'||! /^[a-z0-9][a-z0-9-]{0,63}$/.test(x.venue))throw Error('invalid_registry');
 const poolAddress=address(x.poolAddress),token0=address(x.token0),token1=address(x.token1);
 if(token0===token1||poolAddress===token0||poolAddress===token1)throw Error('invalid_registry');
 return {poolAddress,venue:x.venue,token0,token1,status:'registered_at_block',chainId:CHAIN};
}
function registry(list){
 if(!Array.isArray(list)||list.length<1||list.length>64)throw Error('invalid_registry_size');
 const rows=Array.from(list,descriptor).sort((a,b)=>a.poolAddress.localeCompare(b.poolAddress));
 if(new Set(rows.map(x=>x.poolAddress)).size!==rows.length)throw Error('duplicate_pool');
 return rows;
}
const sha=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sameIdentity=(a,b)=>a.number===b.number&&a.hash===b.hash;
const validCapacity=(x,max)=>Number.isInteger(x)&&x>=1&&x<=max;
export function createEventPoolState({verifiedWatchedPools,sourceId,scopeReceiptSHA256,maxReceipts=256,maxInFlight=32,maxLogsPerBlock=256,maxRememberedBlocks=32,maxPendingBlocks=128}={}){
 if(typeof sourceId!=='string'||! /^[a-z0-9][a-z0-9-]{0,63}$/.test(sourceId)||!digest(scopeReceiptSHA256)||!validCapacity(maxReceipts,2048)||!validCapacity(maxInFlight,128))throw Error('invalid_event_scope');
 const watched=registry(verifiedWatchedPools),addresses=watched.map(x=>x.poolAddress),byAddress=new Map(watched.map(x=>[x.poolAddress,x]));
 const scopeSHA256=sha({chainId:CHAIN,sourceId,scopeReceiptSHA256,watched});
 const tracker=createCanonicalInvalidation({verifiedWatchedPools:watched,maxLogsPerBlock,maxRememberedBlocks,maxPendingBlocks});
 let receiptCache=new Map(),tickets=new Map(),registrationAtHead=null,headEvidence=null,scopeFailure=null;
 function clear(){receiptCache.clear();tickets.clear();registrationAtHead=null;headEvidence=null;}
 function state(){return {...tracker.state(),sourceId,scopeSHA256,scopeReceiptSHA256,watchedPoolCount:watched.length,
  scopeFailure,registrationAtHead:registrationAtHead?{...registrationAtHead}:null,
  headEvidence:headEvidence?{...headEvidence}:null,receiptCount:receiptCache.size,inFlight: tickets.size,
  executable:false,notice:'Exact-block caller-attested read receipts only. Event dirty pools are hints, not an unchanged-state proof.'};}
 function result(outcome){return {outcome,...state()};}
 function lose(reason){tracker.markTransportLost();clear();scopeFailure=reason;return result('resync_required');}
 function scoped(x){return record(x)&&x.chainId===CHAIN&&x.sourceId===sourceId&&x.scopeSHA256===scopeSHA256;}
 function validateRegistration(x,h){
  if(!scoped(x)||x.status!=='independently_verified_registration'||!digest(x.receiptSHA256)||!record(x.block)||!sameIdentity({number:number(x.block.number),hash:blockHash(x.block.hash)},h)||!exact(registry(x.pools),watched))throw Error('registry_evidence_mismatch');
  return {blockNumber:h.number,blockHash:h.hash,receiptSHA256:x.receiptSHA256};
 }
 function resyncVerifiedHead(observation){
  try{
   if(!scoped(observation)||!digest(observation.headerReceiptSHA256))return lose('invalid_anchor_scope');
   const h=header(observation.header),reg=validateRegistration(observation.registration,h);
   clear();const r=tracker.resyncVerifiedHead({chainId:CHAIN,header:h});if(r.requiresResync)return lose('invalid_anchor');
   registrationAtHead=reg;headEvidence={blockNumber:h.number,blockHash:h.hash,receiptSHA256:observation.headerReceiptSHA256};scopeFailure=null;
   return result('resynced');
  }catch{return lose('invalid_anchor_registration');}
 }
 /** Re-verify the exact watched registry at a newly accepted canonical head.
  * Required before any new reads there; registrations don't carry over. */
 function verifyRegistrationAtHead(verification){
  if(tracker.state().requiresResync)return result('resync_required');
  try{
   const h=tracker.state().head,reg=validateRegistration(verification,h);
   if(registrationAtHead&&registrationAtHead.receiptSHA256!==reg.receiptSHA256)return lose('conflicting_registry_receipt');
   registrationAtHead=reg;return result('registration_verified');
  }catch{return lose('invalid_registration');}
 }
 /** Collector attests it obtained all exact-hash logs for this exact address
  * scope and performed canonical rechecks. A flag is not completeness proof. */
 function ingestCanonicalBlock(observation){
  if(tracker.state().requiresResync)return result('resync_required');
  try{
   if(!scoped(observation)||observation.status!=='canonical_exact_scope_read'||!digest(observation.receiptSHA256)||
      !Array.isArray(observation.filterAddresses)||observation.filterAddresses.length!==addresses.length||!exact(Array.from(observation.filterAddresses,address).sort(),addresses)||
      !Array.isArray(observation.logs)||observation.logs.length>maxLogsPerBlock||observation.logs.some(l=>!record(l)||!byAddress.has(address(l.address))))return lose('invalid_log_scope');
   const h=header(observation.header),r=tracker.ingestCanonicalBlock({chainId:CHAIN,header:h,logs:observation.logs});
   if(r.requiresResync){clear();scopeFailure=r.reason;return result('resync_required');}
   // The canonical tracker retains normalized digest identities for replay.
   // New blocks always evict all receipts, even with no events. Duplicate
   // block batches and anchor logs do not change a block-bound generation.
   if(r.outcome==='accepted'){
    clear();headEvidence={blockNumber:h.number,blockHash:h.hash,receiptSHA256:observation.receiptSHA256};
   }
   return result(r.outcome);
  }catch{return lose('invalid_log_scope');}
 }
 function normalizeQuery(query){
  if(!record(query))throw Error('invalid_query');const poolAddress=address(query.poolAddress),p=byAddress.get(poolAddress);
  if(!p)throw Error('pool_not_watched');
  if(Object.hasOwn(query,'venue')&&query.venue!==p.venue)throw Error('invalid_query_venue');
  if(!digest(query.callContextSHA256))throw Error('invalid_call_context');
  if(query.kind==='stored_reserve_view'){
   if((Object.hasOwn(query,'token0')&&address(query.token0)!==p.token0)||(Object.hasOwn(query,'token1')&&address(query.token1)!==p.token1))throw Error('invalid_token_pair');
   return {kind:query.kind,poolAddress,token0:p.token0,token1:p.token1,venue:p.venue,callContextSHA256:query.callContextSHA256};
  }
  if(query.kind!=='exact_input_quote')throw Error('invalid_read_kind');
  const tokenIn=address(query.tokenIn),tokenOut=address(query.tokenOut);
  if(tokenIn===tokenOut||!([p.token0,p.token1].includes(tokenIn)&&[p.token0,p.token1].includes(tokenOut)))throw Error('invalid_token_pair');
  // Caller/fee context is part of the identity, not just the amount and pool.
  // A source-bound digest can reference the precise approved call context.
  return {kind:query.kind,poolAddress,venue:p.venue,tokenIn,tokenOut,inputUnits:units(query.inputUnits),callContextSHA256:query.callContextSHA256};
 }
 function queryKey(q){return sha(q);}
 function active(){return !tracker.state().requiresResync&&!!registrationAtHead;}
 /** Returns an opaque identity ticket (not a serializable credential). The
  * precise generation, registration receipt and parameters are snapshotted
  * before the caller starts its independently verified read. */
 function beginRead(query){
  const q=normalizeQuery(query),key=queryKey(q);
  if(!active())return {status:'withheld_registration_or_head_unverified'};
  if(receiptCache.has(key))return {status:'cache_hit',receipt:structuredClone(receiptCache.get(key))};
  if([...tickets.values()].some(t=>t.key===key))return {status:'already_pending'};
  if(tickets.size>=maxInFlight)return {status:'withheld_inflight_capacity'};
  const ticket=Object.freeze({});
  tickets.set(ticket,{query:q,key,quoteKey:tracker.state().quoteKey,registration:registrationAtHead.receiptSHA256});
  return {status:'read_required',ticket,request:{...q,block:{number:tracker.state().head.number,hash:tracker.state().head.hash},scopeSHA256}};
 }
 function failRead(ticket){return tickets.delete(ticket);}
 function acceptPinnedRead(ticket,receipt){
  const t=tickets.get(ticket);if(!t)return {status:'withheld_unknown_or_stale_ticket'};
  tickets.delete(ticket);
  if(!active()||!tracker.matchesCurrentQuoteKey(t.quoteKey)||registrationAtHead.receiptSHA256!==t.registration)return {status:'withheld_stale_generation'};
  try{
   if(!scoped(receipt)||receipt.status!=='independently_verified_pinned_read'||!digest(receipt.receiptSHA256)||receipt.registrationReceiptSHA256!==t.registration||!record(receipt.block)||!sameIdentity({number:number(receipt.block.number),hash:blockHash(receipt.block.hash)},{number:t.quoteKey.blockNumber,hash:t.quoteKey.blockHash})||!exact(normalizeQuery(receipt.query),t.query))throw Error('invalid_receipt');
   const value=t.query.kind==='exact_input_quote'?{outputUnits:units(receipt.value?.outputUnits)}:{reserve0Units:units(receipt.value?.reserve0Units,{allowZero:true}),reserve1Units:units(receipt.value?.reserve1Units,{allowZero:true})};
   if(receiptCache.size>=maxReceipts)return {status:'withheld_receipt_capacity'};
   const row={query:t.query,value,block:{number:t.quoteKey.blockNumber,hash:t.quoteKey.blockHash},generation:t.quoteKey.generation,scopeSHA256,sourceId,sourceReceiptSHA256:receipt.receiptSHA256,registrationReceiptSHA256:t.registration,headReceiptSHA256:headEvidence.receiptSHA256,executable:false,source:'caller_attested_pinned_read'};
   receiptCache.set(t.key,row);return {status:'cached',receipt:structuredClone(row)};
  }catch{return {status:'withheld_invalid_receipt'};}
 }
 function get(query){const q=normalizeQuery(query);if(!active())return null;const row=receiptCache.get(queryKey(q));return row?structuredClone(row):null;}
 function drain(){const snapshot=tracker.drain();return {...state(),dirtyPools:snapshot.dirtyPools,pendingHeadUpdates:snapshot.pendingHeadUpdates,invalidateAllQuotes:snapshot.invalidateAllQuotes};}
 return Object.freeze({state,resyncVerifiedHead,verifyRegistrationAtHead,ingestCanonicalBlock,markTransportLost:()=>lose('transport_lost'),beginRead,failRead,acceptPinnedRead,get,drain});
}

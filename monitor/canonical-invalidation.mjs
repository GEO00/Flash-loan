/**
 * Pure bounded scheduler hints for canonical Base block/log observations.
 *
 * No networking, signing, contract calls, quote storage or price generation.
 * The caller independently verifies Base chain identity, watched-pool
 * registration, canonical headers and complete relevant logs. This module
 * only checks consistency/sequence and coalesces invalidations. Re-verify the
 * registry on resync/reorg and replace the tracker if the watched set changes.
 * It cannot
 * prove missing logs, a real chain connection, or executable arbitrage.
 *
 * Every accepted new canonical head invalidates ALL older quote snapshots,
 * even if no watched address emitted a log. Dirty pools are conservative
 * scheduling hints, never authority for using previous quote amounts.
 */
import {createHash} from 'node:crypto';

const ADDRESS=/^0x[0-9a-f]{40}$/i;
const HASH=/^0x[0-9a-f]{64}$/i;
const QUANTITY=/^0x(?:0|[1-9a-f][0-9a-f]{0,15})$/i;
const DATA=/^0x(?:[0-9a-f]{2})*$/i;
const ZERO_ADDRESS='0x'+'0'.repeat(40);
const ZERO_HASH='0x'+'0'.repeat(64);
const CHAIN=8453;
const MAX_WATCHED=64, MAX_LOG_DATA_BYTES=4096;
const own=(x,k)=>Object.hasOwn(x,k);
const record=x=>!!x&&typeof x==='object'&&!Array.isArray(x);
function boundedInteger(value,min,max,name){
  if(!Number.isInteger(value)||value<min||value>max)throw Error('Invalid '+name);
  return value;
}
function address(raw){
  if(typeof raw!=='string'||!ADDRESS.test(raw)||raw.toLowerCase()===ZERO_ADDRESS)throw Error('malformed_log_address');
  return raw.toLowerCase();
}
function hash(raw){
  if(typeof raw!=='string'||!HASH.test(raw)||raw.toLowerCase()===ZERO_HASH)throw Error('malformed_hash');
  return raw.toLowerCase();
}
function quantity(raw){
  if(typeof raw!=='string'||!QUANTITY.test(raw))throw Error('malformed_quantity');
  return raw.toLowerCase();
}
function normalizeHeader(raw){
  if(!record(raw))throw Error('malformed_header');
  if(own(raw,'chainId')&&raw.chainId!==CHAIN)throw Error('foreign_chain');
  const number=quantity(raw.number);
  if(number==='0x0')throw Error('malformed_header');
  const blockHash=hash(raw.hash),parentHash=hash(raw.parentHash);
  if(blockHash===parentHash)throw Error('malformed_header');
  return {number,hash:blockHash,parentHash};
}
function sameHeader(a,b){
  return a.number===b.number&&a.hash===b.hash&&a.parentHash===b.parentHash;
}
function normalizeLog(raw,header){
  if(!record(raw))throw Error('malformed_log');
  if(raw.removed===true)throw Error('removed_log');
  if(raw.removed!==false)throw Error('malformed_log');
  const blockNumber=quantity(raw.blockNumber),blockHash=hash(raw.blockHash);
  if(blockNumber!==header.number||blockHash!==header.hash)throw Error('log_block_mismatch');
  if(own(raw,'chainId')&&raw.chainId!==CHAIN)throw Error('foreign_chain');
  const topics=raw.topics;
  // A topic may legitimately be all zeros; unlike a block hash, that's not
  // treated as absence. Anonymous events can have zero indexed topics.
  if(!Array.isArray(topics)||topics.length>4||Array.from(topics).some(t=>typeof t!=='string'||!HASH.test(t)))throw Error('malformed_log');
  if(typeof raw.data!=='string'||raw.data.length>2+2*MAX_LOG_DATA_BYTES||!DATA.test(raw.data))throw Error('malformed_log');
  return {address:address(raw.address),blockNumber,blockHash,
    transactionHash:hash(raw.transactionHash),transactionIndex:quantity(raw.transactionIndex),logIndex:quantity(raw.logIndex),
    removed:false,topics:topics.map(t=>t.toLowerCase()),data:raw.data.toLowerCase()};
}
function normalizeBatch(logs,header,maxLogs){
  if(!Array.isArray(logs))throw Error('malformed_logs');
  // Capacity is checked before iterating or hashing the untrusted array.
  if(logs.length>maxLogs)throw Error('log_capacity_exceeded');
  const normalized=[];
  let previous=null, previousSerialized=null;
  const txIndexByHash=new Map();
  for(const raw of logs){
    const log=normalizeLog(raw,header), serialized=JSON.stringify(log);
    if(previous){
      const lastIndex=BigInt(previous.logIndex),currentIndex=BigInt(log.logIndex);
      if(currentIndex===lastIndex){
        if(serialized!==previousSerialized)throw Error('conflicting_duplicate_log');
        continue; // only byte-equivalent normalized adjacent repeats are idempotent
      }
      if(currentIndex<lastIndex||BigInt(log.transactionIndex)<BigInt(previous.transactionIndex))
        throw Error('log_order_invalid');
      if(log.transactionIndex===previous.transactionIndex&&log.transactionHash!==previous.transactionHash)
        throw Error('transaction_identity_conflict');
    }
    const known=txIndexByHash.get(log.transactionHash);
    if(known!==undefined&&known!==log.transactionIndex)throw Error('transaction_identity_conflict');
    txIndexByHash.set(log.transactionHash,log.transactionIndex);
    normalized.push(log);
    previous=log;previousSerialized=serialized;
  }
  return {logs:normalized,digest:createHash('sha256').update(JSON.stringify(normalized)).digest('hex')};
}
const VALID_REASONS=new Set([
 'initial_sync_required','invalid_anchor','foreign_chain','malformed_header','malformed_hash','malformed_quantity',
 'malformed_log','malformed_log_address','malformed_logs','removed_log','log_block_mismatch','log_capacity_exceeded',
 'conflicting_duplicate_log','log_order_invalid','transaction_identity_conflict','stale_or_unremembered_block',
 'conflicting_duplicate_block','sequence_gap','parent_mismatch','reused_block_hash','pending_block_capacity_exceeded','malformed_observation','transport_lost'
]);
/**
 * Internal registry rows MUST be independently verified registered pools.
 * Only their addresses are kept. This status field is a caller attestation,
 * not proof; never wire this constructor to a public arbitrary address input.
 */
function validateWatched(rows){
  if(!Array.isArray(rows)||rows.length<1||rows.length>MAX_WATCHED)
    throw Error('Supply 1–64 internally verified watched pools');
  const values=Array.from(rows,row=>{
    if(!record(row)||row.status!=='registered_at_block'||(own(row,'chainId')&&row.chainId!==CHAIN))throw Error('Only verified pool registrations may be watched');
    return address(row.poolAddress);
  }).sort();
  if(new Set(values).size!==values.length)throw Error('Duplicate watched pool address');
  return values;
}
export function createCanonicalInvalidation({
  verifiedWatchedPools,maxLogsPerBlock=256,maxRememberedBlocks=32,maxPendingBlocks=128
}={}){
  const watched=validateWatched(verifiedWatchedPools),watchSet=new Set(watched);
  boundedInteger(maxLogsPerBlock,1,1024,'log capacity');
  boundedInteger(maxRememberedBlocks,1,256,'remembered block capacity');
  boundedInteger(maxPendingBlocks,1,1024,'pending block capacity');
  let head=null, requiresResync=true, reason='initial_sync_required', generation=0;
  let pendingHeadUpdates=0, invalidateAllQuotes=true, dirty=new Set(watched);
  // Remember only small header identities and digests, never raw old logs.
  const remembered=new Map();

  function state(){
    return {chainId:CHAIN,requiresResync,reason,generation,
      head:head?{...head}:null,
      // No head/generation key is provided in an unsynced state.
      quoteKey:requiresResync?null:{blockNumber:head.number,blockHash:head.hash,generation},
      pendingHeadUpdates,invalidateAllQuotes,dirtyPools:[...dirty].sort(),rememberedBlocks:remembered.size};
  }
  function result(outcome){return {outcome,...state()};}
  function increment(){generation++;if(!Number.isSafeInteger(generation))throw Error('Invalidation generation exhausted');}
  function markAll(){dirty=new Set(watched);invalidateAllQuotes=true;}
  function fail(errorCode){
    const code=VALID_REASONS.has(errorCode)?errorCode:'malformed_observation';
    if(!requiresResync)increment();
    requiresResync=true;reason=code;head=null;remembered.clear();
    pendingHeadUpdates=0;markAll();
    return result('resync_required');
  }
  function remember(h,digest){
    remembered.set(h.number,{header:h,digest});
    while(remembered.size>maxRememberedBlocks)remembered.delete(remembered.keys().next().value);
  }
  function mark(logs){
    for(const log of logs)if(watchSet.has(log.address))dirty.add(log.address);
  }

  /** Reset only with an independently verified canonical head. */
  function resyncVerifiedHead(observation){
    try{
      if(!record(observation)||observation.chainId!==CHAIN)return fail('foreign_chain');
      const verified=normalizeHeader(observation.header);
      increment();requiresResync=false;reason=null;head=verified;remembered.clear();
      remember(verified,null); // anchor has not supplied an event batch yet
      pendingHeadUpdates=0;markAll();
      return result('resynced');
    }catch{return fail('invalid_anchor');}
  }

  /**
   * Ingest one ordered batch of canonical logs for a canonical block.
   * The upstream collector is responsible for relevant-log completeness.
   * Transactions can have gaps in logIndex when filters omit other logs.
   */
  function ingestCanonicalBlock(observation){
    if(requiresResync)return result('resync_required');
    try{
      if(!record(observation)||observation.chainId!==CHAIN)return fail('foreign_chain');
      const h=normalizeHeader(observation.header);
      const batch=normalizeBatch(observation.logs,h,maxLogsPerBlock);
      const prior=remembered.get(h.number);
      if(prior){
        if(!sameHeader(prior.header,h))return fail('conflicting_duplicate_block');
        if(prior.digest===null){
          // The explicit anchor may be followed by its first matching
          // event batch; its state was already fully invalidated.
          prior.digest=batch.digest;mark(batch.logs);return result('anchor_logs');
        }
        if(prior.digest!==batch.digest)return fail('conflicting_duplicate_block');
        return result('duplicate');
      }
      const old=BigInt(head.number),next=BigInt(h.number);
      if(next<=old)return fail('stale_or_unremembered_block');
      if(next!==old+1n)return fail('sequence_gap');
      if(h.parentHash!==head.hash)return fail('parent_mismatch');
      if([...remembered.values()].some(row=>row.header.hash===h.hash))return fail('reused_block_hash');
      if(pendingHeadUpdates>=maxPendingBlocks)return fail('pending_block_capacity_exceeded');
      // Accept only exact contiguous head progress. No stale quote can be
      // used with the new generation even if this batch has no pool events.
      increment();head=h;remember(h,batch.digest);pendingHeadUpdates++;
      invalidateAllQuotes=true;mark(batch.logs);
      return result('accepted');
    }catch(error){return fail(error?.message);}
  }

  /**
   * Explicit disconnect/timeout signal from the transport owner. No caller
   * text or stale head survives. Re-anchor independently even if reconnect
   * observes the same block hash. A monotonic generation avoids accidentally
   * re-admitting a pre-disconnect quote when that exact block is re-anchored.
   */
  function markTransportLost(){return fail('transport_lost');}

  /**
   * A cache key check only. The caller must independently obtain a valid
   * block-pinned scanner result matching that key; this is not quote proof.
   */
  function matchesCurrentQuoteKey(key){
    if(requiresResync||!record(key))return false;
    return key.blockNumber===head.number&&key.blockHash===head.hash&&key.generation===generation;
  }
  /**
   * Bind a completed pinned scanner report to the generation captured BEFORE
   * requesting it. Matrix/scanner return decimal block numbers; raw canonical
   * RPC headers use hex quantities. Matching says only that identity agrees,
   * not that a price, fee or any result row is valid.
   */
  function matchesPinnedSnapshot(snapshot,key){
    try{
      if(!matchesCurrentQuoteKey(key)||!record(snapshot)||!record(snapshot.block))return false;
      const b=snapshot.block;
      if(typeof b.number!=='string'||! /^[1-9]\d{0,19}$/.test(b.number)||BigInt(b.number)!==BigInt(head.number)||
         typeof b.hash!=='string'||!HASH.test(b.hash)||b.hash.toLowerCase()!==head.hash)return false;
      return true;
    }catch{return false;}
  }
  /** Coalesce pending hints; draining never makes an earlier quote valid. */
  function drain(){
    const snapshot=state();
    if(!requiresResync){dirty.clear();pendingHeadUpdates=0;invalidateAllQuotes=false;}
    return snapshot;
  }
  return Object.freeze({state,resyncVerifiedHead,ingestCanonicalBlock,markTransportLost,matchesCurrentQuoteKey,matchesPinnedSnapshot,drain});
}

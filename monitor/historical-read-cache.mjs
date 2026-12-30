/**
 * Invocation-local, bounded cache of successful exact historical eth_call
 * response bytes. This is an internal wrapper around one already-approved
 * read-only RPC executor, not an endpoint, public API, retry mechanism,
 * persisted cache, live cache, or a proof of execution/profitability.
 *
 * Narrow scope protocol (matches scanTriangles):
 *   chainId -> latest -> target header -> pinned calls -> target recheck
 *   -> latest recheck -> end()
 * Each header and chain read always reaches the original RPC executor. Cache
 * hits are permitted only after a fresh actual historical target check. New
 * responses are staged, not reusable by another scan until final rechecks
 * succeed and the caller ends the scope. Abort discards staged entries.
 *
 * No promise, failed/malformed response or partial scan is persisted. This
 * wrapper never replaces the caller's final report/quote validation, logical
 * RPC budget, pacing, circuit breaker or historical declaration checks.
 */
const ADDRESS=/^0x[0-9a-fA-F]{40}$/;
const HASH=/^0x[0-9a-fA-F]{64}$/;
const QUANTITY=/^0x(?:0|[1-9a-f][0-9a-f]*)$/;
const DATA=/^0x(?:[0-9a-fA-F]{2}){1,2048}$/;
// All fixed scanner view APIs return ABI-encoded whole 32-byte words.
const RESULT=/^0x(?:[0-9a-fA-F]{64})+$/;
const MAX_RESULT_CHARS=600_000;
const MAX_NUMBER=BigInt(Number.MAX_SAFE_INTEGER);
const MAX_TIME_SECONDS=8_640_000_000_000n;
const MAX_HEAD_AGE_MS=120_000;
const HEAD_FUTURE_TOLERANCE_MS=15_000;

function record(value){return value!==null&&typeof value==='object'&&!Array.isArray(value);}
function quantity(value,max){
  if(typeof value!=='string'||value.length>18||!QUANTITY.test(value))return null;
  const parsed=BigInt(value);
  return parsed<=max?parsed:null;
}
function header(value){
  if(!record(value))return null;
  const number=quantity(value.number,MAX_NUMBER),seconds=quantity(value.timestamp,MAX_TIME_SECONDS);
  if(number===null||number===0n||seconds===null||seconds===0n||typeof value.hash!=='string'||
    !HASH.test(value.hash)||/^0x0+$/.test(value.hash))return null;
  return {number:number.toString(),tag:'0x'+number.toString(16),
    hash:value.hash.toLowerCase(),timeMs:Number(seconds)*1000};
}
function sameHeader(a,b){return a.number===b.number&&a.hash===b.hash&&a.timeMs===b.timeMs;}
function historicalNumber(value){
  if(typeof value!=='string'||! /^[1-9]\d{0,15}$/.test(value)||BigInt(value)>MAX_NUMBER)
    throw Error('Cache requires a canonical positive historical block number');
  return {number:value,tag:'0x'+BigInt(value).toString(16)};
}
function exactCall(params,targetTag){
  if(!Array.isArray(params)||params.length!==2||params[1]!==targetTag||!record(params[0])||
    Object.keys(params[0]).sort().join(',')!=='data,to')return null;
  const {to,data}=params[0];
  if(typeof to!=='string'||!ADDRESS.test(to)||/^0x0+$/.test(to)||
    typeof data!=='string'||data.length>4098||!DATA.test(data))return null;
  // Snapshot exact allowed fields, not the caller's mutable request object.
  return {to,data};
}
function validResult(value){
  return typeof value==='string'&&value.length<=MAX_RESULT_CHARS&&RESULT.test(value);
}
function entrySize(key,value){return key.length+value.length;}
function counters(){return {logicalReads:0,originReads:0,originEthCalls:0,cacheHits:0,
  failedOriginReads:0,invalidResults:0,capacitySkips:0,stagedEntriesAdded:0};}
function integer(value,min,max){return Number.isInteger(value)&&value>=min&&value<=max;}

export function createHistoricalReadCache({
  rpc,maxEntries=512,maxBytes=4*1024*1024,maxScans=32,maxReadsPerScan=280,now=Date.now
}={}){
  if(typeof rpc!=='function'||typeof now!=='function'||!integer(maxEntries,1,2048)||
    !integer(maxBytes,1,16*1024*1024)||!integer(maxScans,1,64)||!integer(maxReadsPerScan,5,280))
    throw Error('Invalid historical cache configuration');
  const committed=new Map(),observedNumbers=new Map(),observedHashes=new Map();
  const total=counters();
  let committedBytes=0,active=null,poisonReason=null,closed=false;
  let scansStarted=0,scansCommitted=0,scansAborted=0;
  function checkedClock(){
    const t=now();
    if(!Number.isSafeInteger(t)||t<0||t>8.64e15)throw Error('Invalid historical cache clock');
    return t;
  }
  function campaignGuard(){
    if(poisonReason!==null)throw Error('Historical cache poisoned: '+poisonReason);
    if(closed)throw Error('Historical cache closed');
  }
  function poison(reason){
    if(poisonReason===null)poisonReason=reason;
    committed.clear();committedBytes=0;
    observedNumbers.clear();observedHashes.clear();
    active?.discard();
    throw Error('Historical cache poisoned: '+poisonReason);
  }
  function observed(value){
    const h=header(value);
    if(h===null)poison('invalid_block_metadata');
    const oldNumber=observedNumbers.get(h.number),oldHash=observedHashes.get(h.hash);
    if((oldNumber&&!sameHeader(oldNumber,h))||(oldHash&&!sameHeader(oldHash,h)))
      poison('conflicting_block_identity');
    // These maps are bounded by the maximum number of scans (at most three
    // distinct headers per scan), including aborted target observations.
    observedNumbers.set(h.number,h);observedHashes.set(h.hash,h);
    return h;
  }
  function freshHead(h){
    const age=checkedClock()-h.timeMs;
    if(age < -HEAD_FUTURE_TOLERANCE_MS||age>MAX_HEAD_AGE_MS)
      poison('head_stale_or_future');
  }
  function counts(){
    return {...total,committedEntries:committed.size,committedBytes,
      stagedEntries:active?.stagedSize()??0,stagedBytes:active?.stagedSizeBytes()??0,
      maxEntries,maxBytes,maxScans,maxReadsPerScan,scansStarted,scansCommitted,scansAborted,
      active:active!==null,poisoned:poisonReason!==null,poisonReason,closed};
  }

  function begin(targetBlock){
    campaignGuard();
    const wanted=historicalNumber(targetBlock);
    if(active!==null)throw Error('Historical cache requires sequential scan scopes');
    if(scansStarted>=maxScans)throw Error('Historical cache scan budget exhausted');
    scansStarted++;
    const staged=new Map(),local=counters();
    let stagedBytes=0,phase='chain',target=null,startHead=null,inFlight=0,activeQuotes=0,scopeClosed=false;
    const context={
      discard:()=>{staged.clear();stagedBytes=0;},
      stagedSize:()=>staged.size,
      stagedSizeBytes:()=>stagedBytes,
      abort:null
    };
    active=context;
    function guard(){
      campaignGuard();
      if(scopeClosed||active!==context)throw Error('Historical cache scan scope closed');
      if(phase==='failed')throw Error('Historical cache scan scope failed');
    }
    function incr(name){local[name]++;total[name]++;}
    function reserve(final=false){
      if(local.logicalReads>=maxReadsPerScan-(final?0:2))throw Error('Historical cache read budget exhausted');
      incr('logicalReads');
    }
    function fail(message){
      phase='failed';
      throw Error(message);
    }
    function release(){
      if(scopeClosed&&inFlight===0&&activeQuotes===0&&active===context)active=null;
    }
    async function forward(method,params){
      guard();
      incr('originReads');
      if(method==='eth_call')incr('originEthCalls');
      inFlight++;
      try{
        let result;
        try{result=await rpc(method,params);}
        catch(error){incr('failedOriginReads');throw error;} // preserve provider circuit-breaker errors
        guard(); // an asynchronous completion from an aborted scope is not reusable
        return result;
      }finally{inFlight--;release();}
    }
    async function uncachedMetadata(method,params,expectedPhase){
      if(phase!==expectedPhase||inFlight!==0||activeQuotes!==0)fail('Unexpected historical metadata read sequence');
      phase='checking';
      try{return await forward(method,params);}
      catch(error){if(!scopeClosed)phase='failed';throw error;}
    }
    async function read(method,params=[]){
      guard();
      if(method==='eth_chainId'){
        if(!Array.isArray(params)||params.length!==0)fail('Unapproved historical read');
        reserve();
        const chain=await uncachedMetadata(method,[],'chain');
        guard();
        if(chain!=='0x2105')poison('unexpected_chain');
        phase='head';
        return chain;
      }
      if(method==='eth_getBlockByNumber'){
        if(!Array.isArray(params)||params.length!==2||params[1]!==false||
          (params[0]!=='latest'&&params[0]!==wanted.tag))fail('Unapproved historical metadata read');
        const tag=params[0];
        reserve(phase==='calls'||phase==='final_head');
        if(tag==='latest'&&phase==='head'){
          const raw=await uncachedMetadata(method,['latest',false],'head');
          guard();
          startHead=observed(raw);freshHead(startHead);phase='target';
          return raw;
        }
        if(tag===wanted.tag&&phase==='target'){
          const raw=await uncachedMetadata(method,[wanted.tag,false],'target');
          guard();
          target=observed(raw);
          if(target.number!==wanted.number)poison('target_number_mismatch');
          if(BigInt(target.number)>=BigInt(startHead.number)||target.timeMs>startHead.timeMs||
            target.timeMs>checkedClock())poison('target_not_historical');
          phase='calls';
          return raw;
        }
        if(tag===wanted.tag&&phase==='calls'){
          const raw=await uncachedMetadata(method,[wanted.tag,false],'calls');
          guard();
          const final=observed(raw);
          if(!sameHeader(target,final))poison('final_target_changed');
          phase='final_head';
          return raw;
        }
        if(tag==='latest'&&phase==='final_head'){
          const raw=await uncachedMetadata(method,['latest',false],'final_head');
          guard();
          const endHead=observed(raw);freshHead(endHead);
          if(BigInt(endHead.number)<BigInt(startHead.number)||endHead.timeMs<startHead.timeMs||
            BigInt(endHead.number)<=BigInt(target.number)||endHead.timeMs<target.timeMs)
            poison('final_head_regressed');
          phase='verified';
          return raw;
        }
        fail('Unexpected historical metadata read sequence');
      }
      if(method!=='eth_call'||phase!=='calls')fail('Unapproved or unpinned historical read');
      const tx=exactCall(params,wanted.tag);
      if(tx===null)fail('Unapproved or unpinned historical call');
      reserve();
      const key=target.hash+':'+tx.to.toLowerCase()+':'+tx.data.toLowerCase();
      const hit=committed.get(key)??staged.get(key);
      if(hit!==undefined){incr('cacheHits');return hit.value;}
      activeQuotes++;
      try{
        const result=await forward(method,[tx,wanted.tag]);
        guard();
        if(phase!=='calls')fail('Historical call completed outside quote phase');
        if(!validResult(result)){
          incr('invalidResults');
          // No failed or ambiguous result may be staged. The caller sees a
          // bounded fixed error and its existing adapter may mark unavailable.
          throw Error('Invalid pinned eth_call response');
        }
        // Parallel identical misses can complete independently. Conflicting
        // successful return bytes at one exact block and calldata poison all
        // observations rather than picking one or poisoning only a single key.
        const duplicate=committed.get(key)??staged.get(key);
        if(duplicate!==undefined){
          if(duplicate.value.toLowerCase()!==result.toLowerCase())poison('conflicting_pinned_call_result');
          return result;
        }
        const size=entrySize(key,result);
        if(committed.size+staged.size>=maxEntries||committedBytes+stagedBytes+size>maxBytes){
          incr('capacitySkips');
          return result; // still a valid uncached read, no extra network action
        }
        staged.set(key,{value:result,size});stagedBytes+=size;incr('stagedEntriesAdded');
        return result;
      }finally{activeQuotes--;release();}
    }
    function scopeStats(){return {...local,targetBlock:wanted.number,phase,inFlight,activeQuotes};}
    function end(){
      guard();
      if(phase!=='verified'||inFlight!==0||activeQuotes!==0)throw Error('Historical scope lacks completed final block and head checks');
      for(const [key,entry] of staged){committed.set(key,entry);committedBytes+=entry.size;}
      context.discard();phase='ended';scopeClosed=true;scansCommitted++;release();
      return scopeStats();
    }
    function abort(){
      if(scopeClosed)return false;
      context.discard();phase='aborted';scopeClosed=true;scansAborted++;release();
      return true;
    }
    context.abort=abort;
    return Object.freeze({rpc:read,end,abort,stats:scopeStats});
  }

  function close(){
    if(closed)return false;
    closed=true;active?.abort();committed.clear();committedBytes=0;
    observedNumbers.clear();observedHashes.clear();
    return true;
  }
  return Object.freeze({begin,stats:counts,close});
}

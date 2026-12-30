// One predeclared historical Base log observation. Fixed verified source
// archive; no user-supplied addresses or ranges; no live feed or trades.
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {BASE,createRpc} from './scanner.mjs';
import {createCanonicalInvalidation} from './canonical-invalidation.mjs';
const SOURCE_SHA='59ff2a723ee5d184535c19c5fb0029752cfc41947e5ceb512ebbd9d7bc349c36';
const ANCHOR='77189766',ANCHOR_HASH='0x2dc52ed7d37dc820ef69f7b2cf5bf65bced2ab52a5e02f39ce05476bf7e183b0',NEXT='77189767';
const Q=/^0x(?:0|[1-9a-f][0-9a-f]{0,15})$/i,H=/^0x[0-9a-f]{64}$/i,A=/^0x[0-9a-f]{40}$/i;
const tag=n=>'0x'+BigInt(n).toString(16);
function block(raw,expected=null){
 if(!raw||typeof raw.number!=='string'||!Q.test(raw.number)||typeof raw.hash!=='string'||!H.test(raw.hash)||/^0x0+$/.test(raw.hash)||
    typeof raw.parentHash!=='string'||!H.test(raw.parentHash)||/^0x0+$/.test(raw.parentHash)||raw.hash.toLowerCase()===raw.parentHash.toLowerCase()||
    typeof raw.timestamp!=='string'||!Q.test(raw.timestamp))throw Error('Malformed canonical block');
 const n=BigInt(raw.number),t=BigInt(raw.timestamp);
 if(n<=0n||n>BigInt(Number.MAX_SAFE_INTEGER)||t<=0n||t>8640000000000n||expected!==null&&n.toString()!==expected)throw Error('Unexpected canonical metadata');
 return {number:tag(n),hash:raw.hash.toLowerCase(),parentHash:raw.parentHash.toLowerCase(),timestamp:raw.timestamp.toLowerCase()};
}
const same=(a,b)=>a.number===b.number&&a.hash===b.hash&&a.parentHash===b.parentHash&&a.timestamp===b.timestamp;
function fresh(h,now){
 const clock=now();if(!Number.isSafeInteger(clock)||clock<0)throw Error('Invalid observation clock');
 const age=clock-Number(BigInt(h.timestamp))*1000;if(age< -15000||age>120000)throw Error('Current head stale or invalid');
}
export function sourcePools(bytes){
 const digest=createHash('sha256').update(bytes).digest('hex');
 if(digest!==SOURCE_SHA)throw Error('Recorded source archive identity mismatch');
 const source=JSON.parse(bytes.toString('utf8')),r=source.report;
 if(r.mode!=='historical'||r.chainId!==8453||r.block.number!==ANCHOR||r.block.hash!==ANCHOR_HASH||r.executable!==false||r.discovery.length>57)throw Error('Recorded graph mismatch');
 const ids=r.discovery.filter(x=>x.status==='registered').map(x=>x.address);
 if(ids.length!==39||new Set(ids).size!==ids.length||ids.some(x=>typeof x!=='string'||!A.test(x)||/^0x0+$/.test(x)))throw Error('Invalid recorded pool registry');
 return {addresses:ids.sort(),sourceSha:digest};
}
export function observeCanonicalLogs(options){return observeFixed(options,ANCHOR,NEXT,ANCHOR_HASH,null);}
export function observeNextCanonicalLogs(options){return observeFixed(options,NEXT,'77189768',null,ANCHOR_HASH);}
async function observeFixed({rpc,addresses,now=Date.now,wait=ms=>new Promise(r=>setTimeout(r,ms)),paceMs=500}={},anchorNumber,nextNumber,knownAnchorHash,knownParentHash){
 // Only the fixed CLI derives addresses from the hashed source. This seam
 // exists for tests; exact-block transport also enforces the filter bounds.
 if(typeof rpc!=='function'||!Array.isArray(addresses)||addresses.length<1||addresses.length>64||
    new Set(addresses.map(a=>typeof a==='string'?a.toLowerCase():null)).size!==addresses.length||
    !addresses.every(a=>typeof a==='string'&&A.test(a)&&!/^0x0+$/.test(a))||
    typeof now!=='function'||typeof wait!=='function'||!Number.isInteger(paceMs)||paceMs<500||paceMs>5000)throw Error('Invalid canonical log observation arguments');
 addresses=addresses.map(a=>a.toLowerCase()).sort();const watch=new Set(addresses);
 let calls=0;const read=async(method,params)=>{if(calls>=9)throw Error('Read limit exceeded');if(calls)await wait(paceMs);calls++;return rpc(method,params);};
 if(await read('eth_chainId',[])!=='0x2105')throw Error('Wrong chain');
 const head=block(await read('eth_getBlockByNumber',['latest',false]));fresh(head,now);
 const anchor=block(await read('eth_getBlockByNumber',[tag(anchorNumber),false]),anchorNumber);
 const next=block(await read('eth_getBlockByNumber',[tag(nextNumber),false]),nextNumber);
 if((knownAnchorHash!==null&&anchor.hash!==knownAnchorHash)||(knownParentHash!==null&&anchor.parentHash!==knownParentHash)||next.parentHash!==anchor.hash||BigInt(next.timestamp)<BigInt(anchor.timestamp)||BigInt(head.number)<=BigInt(next.number)||BigInt(head.timestamp)<BigInt(next.timestamp))throw Error('Historical anchor changed or is not contiguous');
 const readLogs=async h=>{
  const logs=await read('eth_getLogs',[{blockHash:h.hash,address:addresses}]);
  if(!Array.isArray(logs)||logs.length>256||logs.some(l=>!l||typeof l.address!=='string'||!watch.has(l.address.toLowerCase())))throw Error('Unexpected or excessive filtered logs');
  return logs;
 };
 const anchorLogs=await readLogs(anchor),nextLogs=await readLogs(next);
 const a=block(await read('eth_getBlockByNumber',[anchor.number,false]),anchorNumber),b=block(await read('eth_getBlockByNumber',[next.number,false]),nextNumber);
 const finalHead=block(await read('eth_getBlockByNumber',['latest',false]));fresh(finalHead,now);
 if(!same(a,anchor)||!same(b,next)||BigInt(finalHead.number)<BigInt(head.number)||BigInt(finalHead.timestamp)<BigInt(head.timestamp)||
    (finalHead.number===head.number&&!same(finalHead,head)))throw Error('Canonical identity changed during observation');
 const tracker=createCanonicalInvalidation({verifiedWatchedPools:addresses.map(poolAddress=>({poolAddress,status:'registered_at_block'}))});
 if(tracker.resyncVerifiedHead({chainId:8453,header:anchor}).requiresResync)throw Error('Cannot anchor invalidation tracker');
 const anchorResult=tracker.ingestCanonicalBlock({chainId:8453,header:anchor,logs:anchorLogs});
 if(anchorResult.requiresResync)throw Error('Invalid anchor logs: '+anchorResult.reason);
 const oldKey=tracker.state().quoteKey;tracker.drain();
 const nextResult=tracker.ingestCanonicalBlock({chainId:8453,header:next,logs:nextLogs});
 if(nextResult.requiresResync||tracker.matchesCurrentQuoteKey(oldKey))throw Error('Invalid next observation or stale-key failure');
 const drained=tracker.drain();
 return {mode:'historical_canonical_log_observation',chainId:8453,anchor,next,headAtStart:head,headAtEnd:finalHead,rpcCalls:calls,watchedPoolCount:addresses.length,
  anchorLogs,nextLogs,anchorLogCount:anchorLogs.length,nextLogCount:nextLogs.length,dirtyWatchedPools:drained.dirtyPools,invalidateAllQuotes:drained.invalidateAllQuotes,priorQuoteKeyAccepted:false,
  observedAt:new Date(now()).toISOString(),executable:false,notice:'Historical filtered RPC logs are scheduling evidence only, not proof of completeness or current prices. Every new canonical block invalidates all old quote amounts.'};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{
  if(process.argv.length!==2)throw Error('No command arguments accepted; fixed historical declaration');
  const {addresses,sourceSha}=sourcePools(await readFile(new URL('../docs/evidence/base-2026-12-30-expanded-triangle-0-result.json',import.meta.url)));
  const report=await observeCanonicalLogs({rpc:createRpc(BASE.rpc),addresses});
  console.log(JSON.stringify({...report,sourceArchiveSHA256:sourceSha},null,2));
 }catch(error){console.error('Canonical log observation unavailable:',error.message);process.exitCode=1;}
}

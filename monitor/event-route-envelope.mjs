// Fixed, offline adapter: replay exact archived event quote receipts, then
// pass the original live-mode evidence and observed completion head to the
// shared route envelope. No transport or execution is available here.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
import {Interface,getAddress} from 'ethers';
import {readFixedPath,classifyFreshness} from './event-quote-freshness.mjs';
import {analyzeHeadReceipts} from './canonical-head-sample.mjs';
import {BASE} from './scanner.mjs';
import {PANCAKE_BASE} from './venues/pancake.mjs';
import {INTERMEDIATES} from './market-matrix.mjs';
import {projectRouteEvidence} from './route-evidence.mjs';

const ARCHIVE_ID='base-2026-12-31-event-quote-result.json';
const ARCHIVE_SHA='3769b5622edbe02592c3cbfae4e44ac5ff3227b6be7bed2cc10481b59d02936d';
const DECLARATION_ID='base-2026-12-31-event-quote-declaration.json';
const DECLARATION_SHA='ce682eb4e87b81a05bce3f448be7efeb95f35c7283a66a95363959a311b9894d';
const FACTORIES=[PANCAKE_BASE.factory,'0x33128a8fC17869897dcE68Ed026d694621f6FDfD'];
const TOKENS=[BASE.usdc,INTERMEDIATES.USDbC.address].map(x=>getAddress(x).toLowerCase());
const ABI=new Interface(['function getPool(address,address,uint24) view returns(address)']);
const assert=(ok,why)=>{if(!ok)throw Error(why);};
const sha256=bytes=>createHash('sha256').update(bytes).digest('hex');
const read=(id)=>readFileSync(new URL('../docs/evidence/'+id,import.meta.url));
const record=(x)=>x!==null&&typeof x==='object'&&!Array.isArray(x);
function pinnedJson(bytes,sha,limit,error){
 assert(Buffer.isBuffer(bytes)&&bytes.length>0&&bytes.length<=limit&&sha256(bytes)===sha,error);
 const obj=JSON.parse(bytes.toString('utf8'));assert(record(obj),error);return obj;
}
function canonicalMs(time){
 const ms=Date.parse(time);
 assert(typeof time==='string'&&Number.isSafeInteger(ms)&&ms>=0&&new Date(ms).toISOString()===time,'event_archive_invalid_wall_clock');
 return ms;
}
const blockOf=h=>({number:h.number,hash:h.hash,timestamp:new Date(h.timestampSeconds*1000).toISOString()});
function exactRegistration(row,scope,block,i){
 // The replay already compared ordered method, exact calldata and block hash;
 // independently decode the two factory results to construct the registry.
 const [to,other]=[getAddress(row.params[0].to).toLowerCase(),getAddress(FACTORIES[i]).toLowerCase()];
 assert(row.method==='eth_call'&&to===other&&row.params[1]===block.hash,'event_registration_target_mismatch');
 const result=row.result;
 assert(typeof result==='string'&&/^0x[0-9a-f]{64}$/i.test(result),'event_registration_abi_invalid');
 const decoded=ABI.decodeFunctionResult('getPool',result);
 assert(ABI.encodeFunctionResult('getPool',decoded).toLowerCase()===result.toLowerCase(),'event_registration_abi_invalid');
 const poolId=getAddress(decoded[0]).toLowerCase();
 assert(poolId===getAddress(scope.route[i].pool).toLowerCase(),'event_registration_changed');
 return {poolId,venue:scope.route[i].venue,descriptorId:scope.route[i].venue+'-'+scope.route[i].fee,factory:to,token0:[...TOKENS].sort()[0],token1:[...TOKENS].sort()[1],block,chainId:8453,status:'registered_at_block',feeTier:scope.route[i].fee};
}
// Inputs are raw fixed files, not caller-supplied candidates, and all links
// must remain unchanged before any route can be projected.
export async function projectEventRouteArchive(archiveBytes=read(ARCHIVE_ID),declarationBytes=read(DECLARATION_ID)){
 const d=pinnedJson(declarationBytes,DECLARATION_SHA,64*1024,'event_declaration_sha_mismatch');
 const a=pinnedJson(archiveBytes,ARCHIVE_SHA,8*1024*1024,'event_archive_sha_mismatch');
 const start=canonicalMs(a.startedAt),end=canonicalMs(a.finishedAt),duration=end-start;
 assert(a.provider===d.provider&&a.chainId===d.chainId&&a.chainId===8453&&a.status==='observed'&&a.reason===null&&a.unsubscribed===true&&a.executable===false&&a.declarationSHA256===DECLARATION_SHA,'event_archive_not_complete');
 assert(duration>0&&duration<=d.sampleDeadlineMs+d.unsubscribeDeadlineMs,'event_archive_outside_deadline');
 assert(Array.isArray(a.heads)&&a.heads.length>0&&a.heads.length<=d.maxHeadNotifications&&Array.isArray(a.attempts)&&a.attempts.length===d.maxAttempts&&Array.isArray(a.journal)&&a.journal.length===a.attempts.length*8&&a.requests===a.journal.length+3&&a.requests<=d.maxRpcRequestsIncludingSubscription,'event_archive_count_mismatch');
 const h=analyzeHeadReceipts(a.heads);
 assert(h.received===a.heads.length&&h.contiguous===a.heads.length-1&&h.gaps===0&&h.conflicts===0&&h.duplicates===0&&h.reordered===0&&h.staleOrFutureTimestamp===0,'event_archive_head_stream_invalid');
 for(let i=0;i<a.heads.length;i++){
  const t=a.heads[i];
  assert(t.elapsedMs<=duration&&Math.abs(start+t.elapsedMs-t.receivedWallMs)<=5&&(!i||t.elapsedMs>a.heads[i-1].elapsedMs&&t.receivedWallMs>a.heads[i-1].receivedWallMs),'event_archive_receipt_clock_mismatch');
 }
 const routes=[];
 let previousCompletion=-1;
 for(let i=0;i<a.attempts.length;i++){
  const t=a.attempts[i],firstEligible=a.heads.find(h=>h.elapsedMs>previousCompletion);
  assert(t.index===i&&t.reason===null&&isDeepStrictEqual(t.head,firstEligible)&&t.triggerElapsedMs===t.head.elapsedMs&&Number.isSafeInteger(t.completedElapsedMs)&&Number.isSafeInteger(t.durationMs)&&t.durationMs>0&&t.durationMs<=d.attemptTimeoutMs&&t.completedElapsedMs-t.triggerElapsedMs===t.durationMs&&t.completedElapsedMs<=duration,'event_archive_attempt_timing_mismatch');
  const latest=a.heads.filter(h=>h.elapsedMs<=t.completedElapsedMs).at(-1);
  assert(latest&&t.latestHeadAtCompletion===latest.number&&t.freshness===classifyFreshness(t.head,latest,true,true)&&t.freshness==='superseded_by_observed_head','event_archive_completion_head_mismatch');
  const rows=a.journal.slice(i*8,(i+1)*8);let cursor=0,priorStart=t.triggerElapsedMs;
  const maxPrerequisiteFinish=Math.max(...rows.slice(0,5).map(r=>r.finishedElapsedMs));
  const quote=await readFixedPath(t.head,async(method,params)=>{
   const j=cursor++;const r=rows[j];
   assert(r&&r.attempt===i&&r.method===method&&isDeepStrictEqual(r.params,params)&&Object.hasOwn(r,'result')&&!Object.hasOwn(r,'error'),'event_archive_receipt_request_mismatch');
   assert(Number.isSafeInteger(r.startedElapsedMs)&&Number.isSafeInteger(r.finishedElapsedMs)&&r.startedElapsedMs>=priorStart&&r.finishedElapsedMs>=r.startedElapsedMs&&r.finishedElapsedMs<=t.completedElapsedMs,'event_archive_receipt_time_mismatch');priorStart=r.startedElapsedMs;
   if(j===5)assert(r.startedElapsedMs>=maxPrerequisiteFinish,'event_archive_quote_before_registration');
   if(j>5)assert(r.startedElapsedMs>=rows[j-1].finishedElapsedMs,'event_archive_chained_quote_overlap');
   return structuredClone(r.result);
  });
  assert(cursor===rows.length&&isDeepStrictEqual(quote,t.quote)&&quote.actualGasUsdcUnits===null&&quote.loanAvailability===null&&quote.executable===false&&quote.exactHashPin&&quote.canonicalRecheckMatched,'event_archive_quote_mismatch');
  const block=blockOf(t.head),observedHead=blockOf(latest);
  const verifiedPools=[0,1].map(j=>exactRegistration(rows[j],d.scope,block,j));
  const legs=verifiedPools.map((p,j)=>({source:'pinned_read_only_quote',status:'quoted',poolId:p.poolId,venue:p.venue,factory:p.factory,feeTier:p.feeTier,block,chainId:8453,tokenIn:TOKENS[j],tokenOut:TOKENS[1-j],amountInUnits:j?quote.intermediateUnits:quote.principalUnits,amountOutUnits:j?quote.returnedUnits:quote.intermediateUnits}));
  const candidate={mode:'live',source:'pinned_read_only_quotes',status:'quoted',chainId:8453,block,observedHead,
   poolIds:verifiedPools.map(p=>p.poolId),legs,intermediateAsset:TOKENS[1],principalUnits:quote.principalUnits,returnedUnits:quote.returnedUnits,
   feeCeilUnits:quote.estimatedLoanFeeUsdcUnits,gasReserveUnits:quote.assumedGasReserveUsdcUnits,
   loanFeeReference:{status:'observed',provider:'Aave V3',chainId:8453,block,basisPoints:quote.observedLoanFeeBps},
   gasBasis:{kind:'explicit_reserve',chainId:8453,block,amountUnits:quote.assumedGasReserveUsdcUnits},
   loanAvailability:{status:'unknown'}};
  const nowMs=start+t.completedElapsedMs;
  const provenance={sourceType:'event_quote_archive',archiveId:ARCHIVE_ID,archiveSha256:ARCHIVE_SHA,sampleIndex:0,routeIndex:i,receiptVerification:'exact_receipt_replay'};
  const result=await projectRouteEvidence({candidate,verifiedPools,nowMs,provenance});
  assert(result?.schemaVersion===1&&result.executable===false&&result.assessment?.status==='withheld'&&result.assessment.reasonCodes.includes('live_head_advanced'),'event_route_envelope_failed_closed');
  routes.push(result);previousCompletion=t.completedElapsedMs;
 }
 return {schemaVersion:1,archiveSha256:ARCHIVE_SHA,attempts:a.attempts.length,verifiedJournalReceipts:a.journal.length,routes,positiveCandidates:0,executable:false};
}

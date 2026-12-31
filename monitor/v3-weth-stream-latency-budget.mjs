// Archived timing only. Neither retrospectively known last log nor next-head arrival
// is a live completion signal; never use this report for candidate admission.
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {readArchive} from './v3-shock-stream.mjs';
import {assessHeaderLogScope} from './header-log-bloom.mjs';
import {readPinnedLiveStateTrial} from './v3-live-state-trial-replay.mjs';

const source=new URL('../docs/evidence/base-2026-12-31-v3-shock-stream-result.json.gz',import.meta.url);
const zipped='9b1645f4d579440614d7c0fc5f64c198ccd9f660b61e718bd8c590a92ff0191c',decoded='a6fef8b8750ec31044fb9a896368bbf6a222d1f015f726f27e275b0fcd77c020';
const scope=Object.freeze(['0xb4cb800910b228ed3d0834cf79d697127bbb00e5','0xd0b53d9277642d899df5c87a3966a349a798f224']); // WETH/USDC Uni 100 + 500
const processingBudgets=Object.freeze([0,2,25,35,50,100,120,150,200,290]);
const sha=b=>createHash('sha256').update(b).digest('hex'),ok=(v,r)=>{if(!v)throw Error(r)};
function stats(values){
 ok(values.length&&values.every(Number.isFinite),'invalid_timing');
 const x=[...values].sort((a,b)=>a-b),n=x.length;
 const round=v=>Math.round(v*1000)/1000;
 return {samples:n,minMs:round(x[0]),medianMs:round(n%2?x[(n-1)/2]:(x[n/2-1]+x[n/2])/2),p95Ms:round(x[Math.ceil(.95*n)-1]),maxMs:round(x.at(-1))};
}
export async function buildWethStreamLatencyBudget(){
 const raw=readFileSync(source);ok(sha(raw)===zipped&&sha(gunzipSync(raw,{maxOutputLength:8*1024*1024}))===decoded,'archive_digest_mismatch');
 const a=readArchive(source,zipped),p=a.projection;
 ok(a.sourceType==='actual_dedicated_subscription'&&a.status==='observed'&&p.chainVerified&&p.bothAcknowledged&&p.bothUnsubscribed&&p.integrityIssues.length===0&&scope.every(id=>a.declaration.addresses.includes(id)),'unexpected_archive_scope');
 const heads=p.headers.filter(x=>x.afterBothAcknowledged&&!x.duringTeardown&&!x.duplicate),headIndex=new Map(heads.map((h,i)=>[h.head.hash,i]));
 const scoped=p.logs.filter(x=>scope.includes(x.address));
 const logs=scoped.filter(x=>x.afterBothAcknowledged&&!x.duplicate&&!x.removed&&headIndex.has(x.blockHash));
 ok(heads.length>1&&headIndex.size===heads.length&&scoped.length===logs.length,'unexpected_head_or_log_scope');
 const groups=new Map();
 for(const l of logs){
  const h=heads[headIndex.get(l.blockHash)];
  ok(h.head.number===l.blockNumber&&Number.isFinite(l.elapsedMs),'log_head_mismatch');
  const ls=groups.get(l.blockHash)||[];ls.push(l);groups.set(l.blockHash,ls);
 }
 let excluded=0,possible=0,nonempty=0,anySwap=0,anyOther=0,swapOnly=0,lg=0;
 const firstLag=[],lastLag=[],firstSlack=[],lastSlack=[],rows=[];
 for(let i=0;i<heads.length-1;i++){
  const h=heads[i],n=heads[i+1],ls=groups.get(h.head.hash)||[];
  ok(BigInt(n.head.number)===BigInt(h.head.number)+1n&&n.head.parentHash===h.head.hash&&n.elapsedMs>h.elapsedMs,'head_gap_or_reorg');
  const b=assessHeaderLogScope({header:h.rawHeader,expectedHead:h.head,addresses:scope,observedLogs:ls.map(x=>x.rawLog)});
  ok(b.status!=='unavailable','inconsistent_bloom_observation');
  if(b.allScopedAddressesExcluded)excluded++;else possible++;
  if(!ls.length)continue;
  nonempty++;lg+=ls.length;
  const hasSwap=ls.some(l=>l.kind==='Swap'),hasOther=ls.some(l=>l.kind!=='Swap');
  if(hasSwap)anySwap++;if(hasOther)anyOther++;if(!hasOther)swapOnly++;
  const first=Math.min(...ls.map(x=>x.elapsedMs)),last=Math.max(...ls.map(x=>x.elapsedMs));
  firstLag.push(first-h.elapsedMs);lastLag.push(last-h.elapsedMs);
  // Both matching header and chosen log have to have been received.
  const f=n.elapsedMs-Math.max(h.elapsedMs,first),g=n.elapsedMs-Math.max(h.elapsedMs,last);
  firstSlack.push(f);lastSlack.push(g);
  rows.push({head:h.head.number,observedLogs:ls.length,firstLogLagMs:first-h.elapsedMs,lastLogLagMs:last-h.elapsedMs,firstObservedBudgetMs:f,lastObservedBudgetMs:g,hasSwap,hasOther});
 }
 const {archive:prior,summary}=await readPinnedLiveStateTrial();
 ok(summary.attempts===3&&summary.supersededRows===6&&summary.sameHeadRows===0,'prior_trial_mismatch');
 return {
  schemaVersion:1,sourceType:'actual_archived_stream_timing_research',sourceCompressedSHA256:zipped,sourceDecodedSHA256:decoded,
  watchedOriginalPoolCount:a.declaration.addresses.length,analysisScope:[...scope],captureDurationMs:a.captureDurationMs,
  scopeLabel:'Retrospective subset of actual 14-pool stream, not a newly executed two-pool sampling plan.',
  observedHeads:heads.length,headIntervalsWithObservedSuccessor:heads.length-1,finalHeadRightCensored:1,finalHeadScopedLogCount:groups.get(heads.at(-1).head.hash)?.length??0,
  allScopedAddressesBloomExcluded:excluded,possibleBloomMembership:possible,
  observedNonemptyHeads:nonempty,possibleBloomWithoutReturnedLogs:possible-nonempty,scopedLogCountInIntervals:lg,unmatchedScopedLogs:scoped.length-logs.length,
  observedSwapLogs:logs.filter(l=>l.kind==='Swap').length,observedOtherPoolEventLogs:logs.filter(l=>l.kind!=='Swap').length,
  observedHeadsWithSwap:anySwap,observedHeadsWithOtherPoolEvent:anyOther,observedSwapOnlyHeads:swapOnly,
  firstRetainedLogLag:stats(firstLag),lastRetainedLogLag:stats(lastLag),
  budgetAfterFirst:stats(firstSlack),budgetAfterLast:stats(lastSlack),
  firstAndLastBeforeNextObservedHead:rows.filter(r=>r.firstObservedBudgetMs>0&&r.lastObservedBudgetMs>0).length,
  counterfactualBudgets:processingBudgets.map(ms=>({assumedFixedProcessingMs:ms,sampledNonemptyHeads:nonempty,strictlyBeforeNextAfterFirst:firstSlack.filter(v=>v>ms).length,strictlyBeforeNextAfterLast:lastSlack.filter(v=>v>ms).length})),
  priorDistinctLiveAggregateTrial:{attempts:summary.attempts,acquisition:stats(prior.attempts.map(t=>t.acquisitionDurationMs)),cpuArithmetic:stats(prior.attempts.map(t=>t.arithmeticDurationMs)),quotedRows:summary.quotedRows,supersededRows:summary.supersededRows,sameHeadRows:summary.sameHeadRows,
   comparableToCounterfactualAsMeasuredOnly:false,medianAcquisitionFitsHypotheticalAfterLast:lastSlack.filter(v=>v>stats(prior.attempts.map(t=>t.acquisitionDurationMs)).medianMs).length},
  rows,currentVerified:false,candidateEligible:false,executable:false,opportunityCount:null,providerCompletenessProven:false,poolStateUnchangedProven:false,receiptRootVerified:false,actualCounterfactualProcessingMeasured:false,
  limitations:['Header bloom negatives are header-hash-bound to a provider-observed head, not independent consensus or state-unchanged proof. No reads actually skipped.',
   'The last retained log and the next observed head are identified only retrospectively; a live receiver never knows that it received the last or complete log set.',
   'A fixed processing budget is a counterfactual threshold, not measured latency, verified state acquisition, an actual saved quote, profit or inclusion probability.',
   'The old three-attempt aggregate trial measures a different scope and combines transport and processing; its latency is a separate comparator only.',
   'Observed other pool events cannot be silently ignored; use venue-specific exact immutable source semantics and withhold on unmodeled event/unknown tick/state gaps.',
   'Logs are not verified for omission/completeness and no state from a later head is used for any trade or decision.']
 };
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)console.log(JSON.stringify(await buildWethStreamLatencyBudget(),null,2));

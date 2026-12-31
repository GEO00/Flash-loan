// Offline evidence-only latency/persistence report. No provider, submission,
// market opportunity count or inclusion probability is computed here.
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {readPinnedLiveStateTrial} from './v3-live-state-trial-replay.mjs';
import {readArchive as replayShock} from './v3-shock-stream.mjs';
import {readArchive as replayCross} from './cross-family-temporal-stream.mjs';
import {projectEventRouteArchive} from './event-route-envelope.mjs';
import {readVerifiedEvidence as replayV4State} from './v4-published-cycle-runner.mjs';
import {readVerifiedEvidence as replayV4Quotes} from './v4-published-cycle-quotes-runner.mjs';
import {conditionalV4PublishedCycle} from './v4-published-cycle-marginal.mjs';
import {buildPublishedLocalParity} from './v4-published-local-parity.mjs';

const evidence=new URL('../docs/evidence/',import.meta.url),file=n=>new URL(n,evidence),sha=b=>createHash('sha256').update(b).digest('hex');
const ok=(v,r)=>{if(!v)throw Error(r)};
const digest=Object.freeze({
 event:'3769b5622edbe02592c3cbfae4e44ac5ff3227b6be7bed2cc10481b59d02936d',
 shock:['9b1645f4d579440614d7c0fc5f64c198ccd9f660b61e718bd8c590a92ff0191c','a6fef8b8750ec31044fb9a896368bbf6a222d1f015f726f27e275b0fcd77c020'],
 cross:['709a3275666f7573f057cd498277535992eee194554babea7b94688a5c4e3637','70b271b9fac99ab3060847394cc94f01a69b24ab62934feef178acda1beb74f6'],
 state:['d37d84812b2359fa8644b9ab11ebaac952a42ae5a5e2cec1cb2166fddd5ba019','1508465bb87f06eb383f6762827c178c17e064210dee695c64d5e4fff3f783c0','55f4c2d85bb980da148d5b1959735e3d0e8735d09a099b6252e5ac6801be8265','3dd36d4f50bd0c634ddbaff4eb822441e4a863c14dde9f6a1ecc6e7f077f9c1d'],
 quote:['14a377ca2ddb8ee071e375227be1f5cb3b126709b7df1d3c584837353c499326','3ec6a2539150bb3f0dd868eaf2e1979572bf7bbfdca6ae249c1acd4ab86677a4','1aa8175d9899490196d759796d0280cd2fd01cd1ec729a01b9d75c5cc68eeeef','50259b815d59113933c9728b4463da5f25a9e33f1f78bd4c61e5a12a94432ec6']
});
const round=n=>Math.round(n*1000)/1000;
export function timingStats(values){
 ok(Array.isArray(values)&&values.every(n=>Number.isFinite(n)&&n>=0),'invalid_timing_values');
 if(!values.length)return {samples:0,minMs:null,medianMs:null,p95Ms:null,maxMs:null,sumMs:null};
 const a=[...values].sort((a,b)=>a-b),n=a.length;
 return {samples:n,minMs:round(a[0]),medianMs:round(n%2?a[(n-1)/2]:(a[n/2-1]+a[n/2])/2),p95Ms:round(a[Math.ceil(n*.95)-1]),maxMs:round(a[n-1]),sumMs:round(a.reduce((s,x)=>s+x,0))};
}
function cadence(rows){
 ok(Array.isArray(rows)&&rows.length>0,'invalid_heads');
 const heads=rows.map(r=>({...r.head??r,elapsedMs:r.elapsedMs}));
 let contiguous=0,gaps=0,missing=0,reordered=0,conflicts=0,duplicates=0;
 const intervals=[];
 for(let i=1;i<heads.length;i++){
  const a=heads[i-1],b=heads[i],d=BigInt(b.number)-BigInt(a.number);
  intervals.push(b.elapsedMs-a.elapsedMs);
  if(d===1n){if(b.parentHash===a.hash)contiguous++;else conflicts++}
  else if(d>1n){gaps++;missing+=Number(d-1n)}
  else if(d===0n&&b.hash===a.hash)duplicates++;
  else reordered++;
 }
 return {notifications:heads.length,uniqueHashes:new Set(heads.map(h=>h.hash)).size,firstObservedBlock:heads[0].number,lastObservedBlock:heads.at(-1).number,firstArrivalMs:heads[0].elapsedMs,lastArrivalMs:heads.at(-1).elapsedMs,observedHeadSpanMs:heads.at(-1).elapsedMs-heads[0].elapsedMs,contiguousTransitions:contiguous,gapTransitions:gaps,missingBlockNumbersBetweenObservedHeads:missing,reorderedTransitions:reordered,parentConflicts:conflicts,duplicateTransitions:duplicates,interarrival:timingStats(intervals),providerCompletenessProven:false};
}
function perAttempt(a){return a.map(t=>({pinnedHead:t.head.number,latestObservedHeadAtCompletion:t.latestHeadAtCompletion,observedHeadsAdvanced:Number(BigInt(t.latestHeadAtCompletion)-BigInt(t.head.number)),durationMs:t.durationMs,acquisitionMs:t.acquisitionDurationMs===undefined?null:round(t.acquisitionDurationMs),arithmeticMs:t.arithmeticDurationMs===undefined?null:round(t.arithmeticDurationMs),freshness:t.freshness}))}
const ms=x=>{const n=Date.parse(x);ok(Number.isFinite(n),'invalid_wall_clock');return n};
function pacedStudy(a){
 const j=a.journal;
 return {retainedRequests:j.length,wallElapsedMs:ms(a.finishedAt)-ms(a.startedAt),requestStartToCompletion:timingStats(j.map(r=>ms(r.finishedAt)-ms(r.startedAt))),postCompletionGap:timingStats(j.slice(1).map((r,i)=>ms(r.startedAt)-ms(j[i].finishedAt))),meaning:'Archived per-request elapsed and deliberately paced sequential wall time; not unthrottled production RPC latency.'};
}
function verifyGzipRaw(n,p){const g=readFileSync(file(n));ok(sha(g)===p[0]&&sha(gunzipSync(g,{maxOutputLength:8*1024*1024}))===p[1],'stream_archive_digest_mismatch')}
export async function buildHistoricalLatencyReport({benchmarkRepeats=20}={}){
 ok(Number.isSafeInteger(benchmarkRepeats)&&benchmarkRepeats>=0&&benchmarkRepeats<=30,'benchmark_repeat_scope');
 const eventBytes=readFileSync(file('base-2026-12-31-event-quote-result.json')),event=JSON.parse(eventBytes);
 ok(sha(eventBytes)===digest.event,'event_archive_digest_mismatch');const eventReplay=await projectEventRouteArchive(eventBytes);
 const {archive:live,summary:liveReplay}=await readPinnedLiveStateTrial();
 const shockName='base-2026-12-31-v3-shock-stream-result.json.gz',crossName='base-2026-12-31-cross-family-temporal-stream-result.json.gz';
 verifyGzipRaw(shockName,digest.shock);verifyGzipRaw(crossName,digest.cross);
 const shock=replayShock(file(shockName),digest.shock[0]),cross=await replayCross(file(crossName),digest.cross[0]);
 ok(shock.sourceType==='actual_dedicated_subscription'&&cross.sourceType==='actual_dedicated_subscription'&&shock.status==='observed'&&cross.status==='observed','actual_stream_scope');
 ok(eventReplay.attempts===3&&liveReplay.attempts===3&&event.attempts.every(t=>t.freshness==='superseded_by_observed_head')&&live.attempts.every(t=>t.freshness==='superseded_by_observed_head')&&liveReplay.supersededRows===6,'actual_quote_staleness_scope');
 const ep=(profile,n)=>file('base-2026-12-31-v4-published-cycle-'+profile+'-'+n);
 const state=replayV4State(ep('state','result.json.gz'),digest.state[0],digest.state[1],ep('state','journal.jsonl.gz'),digest.state[2],digest.state[3]);
 const quote=replayV4Quotes(ep('quotes','result.json.gz'),digest.quote[0],digest.quote[1],ep('quotes','journal.jsonl.gz'),digest.quote[2],digest.quote[3]);
 ok(state.requests===43&&quote.requests===45&&state.failure===null&&quote.failure===null&&state.projection.canonicalRecheckMatched&&quote.projection.canonicalRecheckMatched&&!state.projection.fixture&&!quote.projection.fixture&&quote.quoteAttempts===36,'actual_v4_scope');
 const v4LegIds=new Set(),rowSpans=[];
 for(const row of quote.projection.rows){
  const legs=row.legs.map(l=>quote.journal.find(r=>r.id===l.receiptId));
  ok(legs.length===3&&legs.every(l=>l?.role==='quote'&&!v4LegIds.has(l.id)),'v4_quote_receipt_linkage');for(const l of legs)v4LegIds.add(l.id);
  rowSpans.push(ms(legs.at(-1).finishedAt)-ms(legs[0].startedAt));
 }
 ok(v4LegIds.size===36&&rowSpans.length===12,'v4_quote_count_mismatch');
 const margin=Object.fromEntries(Object.entries(state.projection.headViews).map(([k,v])=>[k,conditionalV4PublishedCycle(v.keys.map(x=>x.state)).forward.marginalDifferencePartsPerBillion]));
 const optimizer=buildPublishedLocalParity({includeAdjacent:true,benchmarkRepeats});
 ok(optimizer.historicalHindsightOnly&&optimizer.currentVerified===false&&optimizer.executable===false&&(!optimizer.cpuTiming||optimizer.cpuTiming.includesArchiveLoad===false&&optimizer.cpuTiming.includesRPC===false&&optimizer.cpuTiming.includesExecution===false),'optimizer_scope');
 const s=shock.projection,c=cross.projection;
 return {schemaVersion:1,sourceType:'actual_archived_latency_and_persistence_evidence_only',
  directQuoteTrial:{startedAt:event.startedAt,captureElapsedMs:ms(event.finishedAt)-ms(event.startedAt),requestsIncludingControls:event.requests,verifiedDataReceipts:eventReplay.verifiedJournalReceipts,cadence:cadence(event.heads),attempts:perAttempt(event.attempts),attemptLatency:timingStats(event.attempts.map(t=>t.durationMs)),attemptCount:3,supersededAtCompletion:3,sameLatestObservedHeadAtCompletion:0,actualInclusionObserved:false},
  liveAggregateStateTrial:{startedAt:live.startedAt,captureElapsedMs:ms(live.finishedAt)-ms(live.startedAt),requestsIncludingControls:live.requests,verifiedDataReceipts:liveReplay.verifiedDataReceipts,cadence:cadence(live.heads),attempts:perAttempt(live.attempts),attemptLatency:timingStats(live.attempts.map(t=>t.durationMs)),acquisitionLatency:timingStats(live.attempts.map(t=>t.acquisitionDurationMs)),arithmeticLatency:timingStats(live.attempts.map(t=>t.arithmeticDurationMs)),attemptCount:3,quotedRows:liveReplay.quotedRows,supersededRows:liveReplay.supersededRows,sameHeadRows:liveReplay.sameHeadRows,actualInclusionObserved:false},
  shockStream:{startedAt:shock.startedAt,captureElapsedMs:shock.captureDurationMs,reason:shock.reason,watchedPools:14,cadence:cadence(s.headers),retainedLogNotifications:s.logs.length,duplicateLogNotifications:s.logs.filter(l=>l.duplicate).length,removedLogNotifications:s.logs.filter(l=>l.removed).length,controlRequests:s.controls,bothAcknowledged:s.bothAcknowledged,bothUnsubscribed:s.bothUnsubscribed,integrityIssues:s.integrityIssues.length,provisionalTriggerCount:s.selection.anchors.length,triggerDefinition:'native-USDC absolute single or cumulative signed swap threshold, not a price or opportunity signal',exactOpportunityPersistenceMeasured:false},
  crossFamilyStream:{startedAt:cross.startedAt,captureElapsedMs:cross.durationMs,reason:cross.reason,watchedPools:5,cadence:cadence(c.headers),retainedLogNotifications:c.logs.length,duplicateLogNotifications:c.logs.filter(l=>l.duplicate).length,removedLogNotifications:c.logs.filter(l=>l.removed).length,controlRequests:c.requests,bothAcknowledged:c.bothAcknowledged,bothUnsubscribed:c.bothUnsubscribed,selectedHeaderCount:c.selected.length,selectedAnchorCount:cross.selection.anchors.length,continuityBreak:c.continuityBreak,exactOpportunityPersistenceMeasured:false},
  historicalV4Alternative:{scope:'Different hookless route from published hooked original.',parentBlock:String(BigInt(quote.heads.parent.numberHex)),eventBlock:String(BigInt(quote.heads.event.numberHex)),historicalTimestampSeparationSeconds:Number(BigInt(quote.heads.event.timestampSeconds)-BigInt(quote.heads.parent.timestampSeconds)),conditionalForwardMarginalDifferencePartsPerBillion:margin,positiveNominalQuoteRowsByHead:Object.fromEntries(['parent','event'].map(k=>[k,quote.projection.rows.filter(r=>r.headRole===k&&BigInt(r.costProjection.grossDeltaUnits)>0n).length])),stateStudy:pacedStudy(state),quoteStudy:pacedStudy(quote),nominalQuoteLegElapsed:timingStats(quote.journal.filter(r=>v4LegIds.has(r.id)).map(r=>ms(r.finishedAt)-ms(r.startedAt))),pacedThreeLegRowSpan:timingStats(rowSpans),nominalRows:12,actualPersistenceDurationMs:null,transactionImmediatePrestateVerified:false,continuousMarketPathObserved:false,quoteAndStateAcquiredAfterHistoricalEvent:true},
  localV4Optimizer:{coverageScope:optimizer.coverageScope,parity:optimizer.parity,cpuTiming:optimizer.cpuTiming,productionLatencyVerified:false},
  unavailableMetrics:{marketOpportunityLifetimeDistribution:null,marketWideRecall:null,competitionIntensity:null,privateMempoolVisibility:null,builderAcceptanceProbability:null,inclusionProbability:null,liveEndToEndExecutionLatencyMs:null,actualLiveProfitDistribution:null},
  currentVerified:false,candidateEligible:false,executable:false,notice:'Observed-head cadence and supersession are provider-relative bounded observations. Archive timings include intentional pacing; optimizer CPU excludes data acquisition and settlement. Historical endpoint observations do not establish continuous persistence or live inclusion.'};
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)console.log(JSON.stringify(await buildHistoricalLatencyReport(),null,2));

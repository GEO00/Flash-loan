// Fixed offline audit of the actual live aggregate state trial.
// No network or candidate eligibility. Preserve observed supersession.
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {isDeepStrictEqual as eq} from 'node:util';
import {pathToFileURL} from 'node:url';
import {keccak256} from 'ethers';
import {buildV3LiveTrialDeclaration} from './v3-live-state-trial.mjs';
import {MULTICALL,aggregateParams,decodeAggregate,decodeStateResults} from './v3-state-aggregate.mjs';
import {normalizeHead,analyzeHeadReceipts} from './canonical-head-sample.mjs';
import {searchLocalRoutes} from './local-route-search.mjs';
const dir=new URL('../docs/evidence/',import.meta.url),name='base-2026-12-31-v3-live-state-trial-';
const sha=b=>createHash('sha256').update(b).digest('hex');
export const DECLARATION_SHA='43e749c01bc14723ae922c2d85474fe76388a98fb3c90e427830fe122aee177a';
export const RESULT_SHA='9584db3ab2da19a609576d12efc469e84d9e8c4bae3618c2372ae1d6292077ea';
export const RESULT_GZIP_SHA='fb19b30f36f2998c425dbf38b54e5ff992603fde7d2872f636fee9c25e8dcf97';
function ensure(v){if(!v)throw Error('Live state trial archive inconsistent');}
const same=(a,b)=>a.number===b.number&&a.hash===b.hash&&a.parentHash===b.parentHash&&a.timestampSeconds===b.timestampSeconds;
export async function replayLiveStateTrial(a,d){
 ensure(eq(d,await buildV3LiveTrialDeclaration())&&eq(a.declaration,d)&&a.declarationSHA256===DECLARATION_SHA&&a.provider===d.provider&&a.sourceType==='live_aggregate_state_trial'&&a.chainId===8453&&a.status==='observed'&&a.reason===null&&a.unsubscribed===true&&a.executable===false&&a.targetPoolLensRuntimeReverified===false&&a.sourceBytecodeEquivalence===false&&a.positiveCandidates===0);
 ensure(Array.isArray(a.heads)&&a.heads.length===7&&Array.isArray(a.attempts)&&a.attempts.length===3&&Array.isArray(a.journal)&&a.journal.length===9&&a.requests===12);
 const stream=analyzeHeadReceipts(a.heads);ensure(stream.contiguous===6&&stream.gaps===0&&stream.conflicts===0&&stream.reordered===0&&stream.duplicates===0&&stream.staleOrFutureTimestamp===0);
 let prior=-1,quotedRows=0,supersededRows=0,sameHeadRows=0;const durations=[];
 for(const [i,t] of a.attempts.entries()){
  const first=a.heads.find(h=>h.elapsedMs>prior),latest=a.heads.filter(h=>h.elapsedMs<=t.completedElapsedMs).at(-1);
  ensure(t.index===i&&eq(t.head,first)&&latest&&t.latestHeadAtCompletion===latest.number&&t.triggerElapsedMs===t.head.elapsedMs&&
    t.completedElapsedMs-t.triggerElapsedMs===t.durationMs&&t.durationMs>0&&t.durationMs<=d.bounds.attemptTimeoutMs&&t.reason===null&&
    t.canonicalRecheckMatched===true&&t.targetPoolLensRuntimeReverified===false&&t.sourceBytecodeEquivalence===false&&
    Number.isFinite(t.acquisitionDurationMs)&&t.acquisitionDurationMs>=0&&Number.isFinite(t.arithmeticDurationMs)&&t.arithmeticDurationMs>=0&&t.acquisitionDurationMs+t.arithmeticDurationMs<=t.durationMs+2);
  const journal=a.journal.slice(i*3,(i+1)*3),h=t.head;
  ensure(journal.every(r=>r.attempt===i&&!r.error&&Object.hasOwn(r,'result')&&r.startedElapsedMs>=h.elapsedMs&&r.finishedElapsedMs>=r.startedElapsedMs&&r.finishedElapsedMs<=t.completedElapsedMs)&&
    sha(JSON.stringify(journal))===t.receiptSHA256);
  ensure(journal[0].method==='eth_getCode'&&eq(journal[0].params,[MULTICALL,h.hash])&&journal[1].method==='eth_call'&&eq(journal[1].params,aggregateParams(h.hash))&&journal[2].method==='eth_getBlockByNumber'&&eq(journal[2].params,['0x'+BigInt(h.number).toString(16),false]));
  ensure(journal[2].startedElapsedMs>=Math.max(journal[0].finishedElapsedMs,journal[1].finishedElapsedMs)&&keccak256(journal[0].result)===d.historicalParity.codeHash&&t.multicallRuntimeKeccak256===d.historicalParity.codeHash&&same(normalizeHead(journal[2].result),h));
  const state=decodeStateResults(decodeAggregate(h.number,journal[1].result),h);ensure(eq(state,t.state));
  const model=searchLocalRoutes({snapshots:state.snapshots,amountsUsdcUnits:[d.scope.principalUsdcUnits],maxHops:d.scope.maxHops,maximumPaths:d.scope.maximumPaths,maximumQuoteCalls:d.scope.maximumQuoteCalls});
  const freshness=same(h,latest)?'same_latest_observed_head':'superseded_by_observed_head';ensure(freshness===t.freshness);
  ensure(eq(model.coverage,t.coverage)&&model.rows.length===2&&t.rows.length===2);
  for(const [j,row] of model.rows.entries()){
   const decision=row.status==='local_amount_estimate_only'?(freshness==='same_latest_observed_head'?'local_amount_estimate_only':'superseded_by_observed_head'):'unavailable';
   ensure(eq(t.rows[j],{...row,decision,observedCurrentQuoter:false,loanAvailability:{status:'unknown'},actualExecutionGasUsdcUnits:null,estimatedNetUsdcUnits:null,candidateEligible:false,executable:false}));
   if(row.status==='local_amount_estimate_only'){quotedRows++;if(decision==='superseded_by_observed_head')supersededRows++;else sameHeadRows++;}
  }
  durations.push(t.durationMs);prior=t.completedElapsedMs;
 }
 return {schemaVersion:1,status:'exact_offline_live_trial_replay',attempts:a.attempts.length,verifiedDataReceipts:a.journal.length,heads:a.heads.length,requests:a.requests,
  quotedRows,supersededRows,sameHeadRows,durationsMs:durations,positiveCandidates:0,observedCurrentQuoter:false,actualExecutionVerified:false,actualExecutionGasUsdcUnits:null,executable:false,
  notice:'Archived local amount estimates, actual state reads, and observed-head timing replayed exactly. No current quoter comparison, loan eligibility, executed trade, source bytecode equivalence, or end-to-end profitability claim.'};
}
export async function readPinnedLiveStateTrial(){
 const dz=readFileSync(new URL(name+'declaration.json',dir)),gz=readFileSync(new URL(name+'result.json.gz',dir));
 ensure(sha(dz)===DECLARATION_SHA&&sha(gz)===RESULT_GZIP_SHA);
 const raw=gunzipSync(gz,{maxOutputLength:2*1024*1024});ensure(sha(raw)===RESULT_SHA);
 const archive=JSON.parse(raw),declaration=JSON.parse(dz);
 return {archive,declaration,summary:await replayLiveStateTrial(archive,declaration)};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{ensure(process.argv.length===2);console.log(JSON.stringify((await readPinnedLiveStateTrial()).summary,null,2));}
 catch{console.error('Fixed live state trial review unavailable');process.exitCode=1;}
}

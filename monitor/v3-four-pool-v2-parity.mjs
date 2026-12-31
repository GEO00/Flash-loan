// Post-freeze comparison only. Candidate v2 is not altered against actual data.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {readVerifiedEvidence,RESULT_SHA} from './v3-four-pool-quote.mjs';
import {compare100Only} from './v3-four-pool-quote-compare.mjs';
import {readVerifiedFee500State} from './v3-fee500-state-replay.mjs';
import {reconcileDualState} from './v3-dual-state-replay.mjs';
import {readDualStateEvidence} from './v3-dual-state-archive.mjs';
import {quoteLocalV3} from './v3-local-quote.mjs';
import {quoteLocalV3V2} from './v3-local-quote-v2.mjs';
import {searchLocalRoutesV2} from './local-route-search-v2.mjs';
import {D,snapshotInScope} from './v3-four-pool-scope-v2.mjs';
const ensure=(p,r)=>{if(!p)throw Error(r)};
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const sha=b=>createHash('sha256').update(b).digest('hex');
const frozenSources={
 'v3-four-pool-scope-v2.mjs':'1532ca6fb3597078497a79722e9fa3ebe5e407b88b9a7416b8a7ae8afe989f51',
 'v3-local-quote-v2.mjs':'a9423e23b8234f524e328109d691fa0b8456391d124aefd3881f29bf3a67af2a',
 'local-route-search-v2.mjs':'a7759c6f0a6c3325c9e7245f3695cb34a821c05b250ca1e6a42cffa5fedfe47d',
 'test/v3-local-quote-v2.test.mjs':'af947b7a340e2fc665d0e41a90657a9109f40c5f38fd87ef30ce97e98907df23'
};
for(const [name,hash] of Object.entries(frozenSources))ensure(sha(readFileSync(new URL(name,import.meta.url)))===hash,'post_freeze_model_change');
const exact=(q,l)=>q?.status==='quoted'&&q.amountOutUnits===l.amountOutUnits&&q.consumedInputUnits===l.amountInUnits&&q.finalSqrtPriceX96===l.sqrtPriceX96After&&q.initializedTicksCrossed===l.initializedTicksCrossed&&q.executable===false;
function status(q,l){return q?.status!=='quoted'?'withheld':exact(q,l)?'exact_numeric_parity':'mismatch';}
export async function comparePinnedFourPoolV2(){
 const archive=await readVerifiedEvidence(),dual=await reconcileDualState(),raw100=JSON.parse(readDualStateEvidence('base-2026-12-31-v3-dual-state-state-result.json')),fee500=await readVerifiedFee500State();
 ensure(archive.status==='observed'&&archive.canonicalRecheckMatched&&archive.rows.length===24&&archive.quoteCalls===32&&eq(archive.head,D.head)&&archive.executable===false,'quote_scope');
 const original100=compare100Only(archive,dual,raw100);
 ensure(original100.coverage.exact100Rows===4&&original100.coverage.exact100Legs===8,'archival_100_parity_changed');
 ensure(fee500.strictPacingPassed===true&&fee500.executable===false&&fee500.currentVerified===false&&eq(fee500.head,D.head),'500_state_scope');
 ensure(sha(Buffer.from(JSON.stringify(fee500,null,2)+'\n'))==='23436c84d80e2f13b5ce54eba35a82aaaaa4a79c7ef6779ed4193a09dc4fb675','500_state_retained_bytes_changed');
 const hundred=dual.observed.find(rows=>rows.length===2&&rows.every(snapshotInScope)),snapshots=[...hundred,...fee500.snapshots];
 ensure(snapshots.length===4&&snapshots.every(snapshotInScope),'full_snapshot_scope');
 const graph=searchLocalRoutesV2({snapshots});ensure(graph.rows.length===24&&graph.executable===false,'graph_scope_invalid');
 const direct=new Map(),rows=[];
 for(const [i,r] of archive.rows.entries()){
  const path=graph.rows[i];ensure(path.principalUnits===r.principalUnits&&eq(path.poolIds,r.poolIds)&&r.legs.length===2&&r.legs[1].amountInUnits===r.legs[0].amountOutUnits,'route_scope_mismatch');
  const legs=r.legs.map(l=>{
   const s=snapshots.find(x=>x.poolAddress.toLowerCase()===l.poolId),id=l.receiptJournalId;
   ensure(s&&Number.isInteger(id),'missing_snapshot_or_receipt');
   const actual={poolId:l.poolId,feePips:l.feePips,tokenIn:l.tokenIn,tokenOut:l.tokenOut,amountInUnits:l.amountInUnits,amountOutUnits:l.amountOutUnits,sqrtPriceX96After:l.sqrtPriceX96After,initializedTicksCrossed:l.initializedTicksCrossed,receiptJournalId:id};
   const prior=direct.get(id);
   if(prior){ensure(eq(prior.actual,actual),'reused_receipt_conflict');return prior;}
   const local=quoteLocalV3V2({snapshot:s,tokenIn:l.tokenIn,amountInUnits:l.amountInUnits});
   const v1Same=l.feePips===100?eq(local,quoteLocalV3({snapshot:s,tokenIn:l.tokenIn,amountInUnits:l.amountInUnits})):null;
   const row={actual,local,status:status(local,l),v1Same,executable:false};direct.set(id,row);return row;
  });
  const pathExact=path.status==='local_amount_estimate_only'&&path.returnedUnits===r.returnedUnits&&path.legs.every((l,j)=>l.amountInUnits===r.legs[j].amountInUnits&&exact(l,r.legs[j]));
  const disposition=legs.some(l=>l.status==='mismatch')?'mismatch':legs.some(l=>l.status==='withheld')||path.status==='unavailable'?'withheld':pathExact?'exact_numeric_parity':'mismatch';
  rows.push({principalUnits:r.principalUnits,poolIds:r.poolIds,actualReturnedUnits:r.returnedUnits,actualGrossUsdcUnits:r.grossUsdcUnits,localReturnedUnits:path.returnedUnits,localGrossUsdcUnits:path.grossUsdcUnits,directLegReceiptIds:legs.map(l=>l.actual.receiptJournalId),status:disposition,localGraphStatus:path.status,localGraphReasonCodes:path.reasonCodes,executable:false,candidateEligible:false});
 }
 const directLegs=[...direct.values()].sort((a,b)=>a.actual.receiptJournalId-b.actual.receiptJournalId);
 ensure(directLegs.length===32,'direct_leg_denominator_mismatch');
 const summarize=arr=>({total:arr.length,exact:arr.filter(r=>r.status==='exact_numeric_parity').length,withheld:arr.filter(r=>r.status==='withheld').length,mismatch:arr.filter(r=>r.status==='mismatch').length});
 return {schemaVersion:2,source:'fixed_independent_same_block_state_and_direct_quoter_candidate_parity',head:D.head,quoteResultSHA256:RESULT_SHA,
  state500NormalizedSHA256:'23436c84d80e2f13b5ce54eba35a82aaaaa4a79c7ef6779ed4193a09dc4fb675',frozenSources,scope:'historical one-block comparison, not actual swaps, execution, costs, current observations or general accuracy',
  coverage:{rows:summarize(rows),directIndependentLegs:summarize(directLegs),direct100Legs:summarize(directLegs.filter(l=>l.actual.feePips===100)),direct500Legs:summarize(directLegs.filter(l=>l.actual.feePips===500)),v1RepeatSame:directLegs.filter(l=>l.v1Same===true).length,graph:graph.coverage},rows,directLegs,localGraph:graph,
  providerCompletenessProven:false,sourceBytecodeEquivalence:false,currentVerified:false,candidateEligible:false,executable:false};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){try{ensure(process.argv.length===2,'no_arguments');console.log(JSON.stringify(await comparePinnedFourPoolV2(),null,2));}catch{console.error('Fixed four-pool V2 comparison unavailable');process.exitCode=1;}}

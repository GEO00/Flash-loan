// Fixed historical projection/reconciliation experiment. Empty provider log
// receipts do not by themselves prove unchanged or complete pool state.
import {pathToFileURL} from 'node:url';
import {isDeepStrictEqual as eq} from 'node:util';
import {readVerifiedEvidence} from './v3-fixed-live-logs.mjs';
import {readPinnedLiveStateTrial,RESULT_SHA as LIVE_SHA} from './v3-live-state-trial-replay.mjs';
import {projectV3AmountState,compareV3AmountState,v3ReceiptSHA256} from './v3-state-delta.mjs';
const requireEvidence=v=>{if(!v)throw Error('Fixed V3 delta reconciliation unavailable');};
const same=(a,b)=>a.number===b.number&&a.hash===b.hash&&a.parentHash===b.parentHash&&a.timestampSeconds===b.timestampSeconds;
export async function replayPinnedDelta(){
 const logs=await readVerifiedEvidence(),{archive}=await readPinnedLiveStateTrial();
 requireEvidence(logs.sourceRawSHA256===LIVE_SHA&&logs.executable===false&&logs.status==='observed'&&logs.blocks.length===5&&logs.requests===16);
 const scopeAttempts=archive.attempts;requireEvidence(scopeAttempts.length===3&&scopeAttempts[0].head.number==='77457370');
 let anchor=scopeAttempts[0].head,snapshots=scopeAttempts[0].state.snapshots,matchedPools=0,comparedPools=0,observedLogCount=0;
 const steps=[];const logRows=logs.journal.filter(r=>r.method==='eth_getLogs');
 for(const [i,b] of logs.blocks.entries()){
  const row=logRows[i];
  requireEvidence(b.canonicalRecheckMatched===true&&row.params[0].blockHash===b.head.hash&&eq(row.result,b.logs)&&archive.heads.some(h=>same(h,b.head)));
  const receipt={method:row.method,params:row.params,result:row.result,callerAttested:true};
  receipt.receiptSHA256=v3ReceiptSHA256(receipt);
  const p=projectV3AmountState({snapshots,anchorHeader:anchor,nextHeader:b.head,receipt});
  observedLogCount+=b.logs.length;
  const step={head:b.head,observedLogCount:b.logs.length,receiptSHA256:receipt.receiptSHA256,status:p.status,reasonCodes:p.reasonCodes,comparison:null,resetToIndependentlyObservedSnapshot:false,executable:false,currentVerified:false};
  if(p.status!=='predicted_requires_independent_snapshot_verification'){
   steps.push(step);return {status:'resync_required',steps,matchedPools,comparedPools,observedLogCount,currentVerified:false,executable:false};
  }
  const independent=scopeAttempts.find(t=>same(t.head,b.head));
  if(independent){
   const c=compareV3AmountState({projection:p,independentSnapshots:independent.state.snapshots});step.comparison=c;
   comparedPools+=c.rows.length;matchedPools+=c.rows.filter(r=>r.matched).length;
   if(c.status!=='covered_amount_state_matches'){
    steps.push(step);return {status:'resync_required',steps,matchedPools,comparedPools,observedLogCount,currentVerified:false,executable:false};
   }
   // Always restart from independently acquired snapshot; never promote
   // projection merely because missing/empty logs appeared consistent.
   snapshots=independent.state.snapshots;anchor=independent.head;
   step.resetToIndependentlyObservedSnapshot=true;
  }else{snapshots=p.snapshots;anchor=p.nextHeader;}
  steps.push(step);
 }
 return {schemaVersion:1,status:'covered_historical_fields_reconciled',sourceLiveArchiveSHA256:LIVE_SHA,sourceLogDeclarationSHA256:logs.declarationSHA256,
  anchorBlock:scopeAttempts[0].head.number,finalBlock:anchor.number,projectedBlocks:steps.length,observedLogCount,matchedPools,comparedPools,steps,
  actualNonemptyEventTransitionsVerified:false,providerCompletenessProven:false,currentVerified:false,executable:false,
  notice:'Fixed exact-scoped provider log observations, all empty, reconciled covered amount-state fields against independently acquired historical block snapshots. No nonempty event transition was observed, no current state or complete-log proof, no profitability or executable decision.'};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{requireEvidence(process.argv.length===2);console.log(JSON.stringify(await replayPinnedDelta(),null,2));}catch{console.error('Fixed V3 delta reconciliation unavailable');process.exitCode=1;}
}

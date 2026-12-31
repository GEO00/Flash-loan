// Fixed loaded-state CPU research; no network, no live opportunity.
import fs from 'node:fs';import {createHash} from 'node:crypto';import {pathToFileURL} from 'node:url';import {performance} from 'node:perf_hooks';
import {reconcileDualState} from './v3-dual-state-replay.mjs';import {readDualStateEvidence} from './v3-dual-state-archive.mjs';import {readPinnedExactComparison,EXACT_RESULT_SHA} from './v3-dual-exact-log-trial.mjs';
import {projectV3AmountState,v3ReceiptSHA256} from './v3-state-delta.mjs';import {searchLocalRoutes} from './local-route-search.mjs';
const root=new URL('../docs/evidence/',import.meta.url),prefix='base-2026-12-31-v3-dual-projection-benchmark-';
const sha=x=>createHash('sha256').update(x).digest('hex'),eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const ensure=(v,r)=>{if(!v)throw Error(r)};
export const DECLARATION_SHA='9b409ba7b7067e3ebbc17dd019e767ee38c05b1ea34a2ed3ca6ca15e7c02c41a';
const raw=fs.readFileSync(new URL(prefix+'declaration.json',root));ensure(sha(raw)===DECLARATION_SHA,'declaration_changed');const d=JSON.parse(raw);
const quantiles=rows=>{const a=[...rows].sort((x,y)=>x-y);return {min:a[0],median:a[Math.ceil(a.length/2)-1],p95:a[Math.ceil(.95*a.length)-1],max:a.at(-1)}};
export async function loadBenchmark(){
 const state=await reconcileDualState(),exact=await readPinnedExactComparison();
 const pinned=readDualStateEvidence('base-2026-12-31-v3-dual-state-reconciliation.json');
 ensure(sha(pinned)===d.stateReconciliationRawSHA256&&eq(state,JSON.parse(pinned))&&EXACT_RESULT_SHA===d.exactLogResultRawSHA256,'reconciliation_source_mismatch');
 ensure(state.coveredFieldsVerified===true&&state.currentVerified===false&&state.executable===false&&state.selected===d.selectedBlock&&state.receiptLogCount===3,'state_scope_mismatch');
 const row=exact.journal.find(r=>r.method==='eth_getLogs'&&r.params[0].blockHash===state.observed[1][0].block.hash);ensure(row?.result?.length===3,'receipt_scope_mismatch');
 const receipt={method:row.method,params:row.params,result:row.result,callerAttested:true};receipt.receiptSHA256=v3ReceiptSHA256(receipt);ensure(receipt.receiptSHA256===state.receiptSHA256,'receipt_digest_mismatch');
 const options={amountsUsdcUnits:d.principalUsdcUnits,maxHops:d.maxHops,maximumPaths:d.maximumPaths,maximumQuoteCalls:d.maximumQuoteCalls};
 const anchor=state.observed[0],post=state.observed[1];
 const run=()=>{
  const projection=projectV3AmountState({snapshots:anchor,anchorHeader:anchor[0].block,nextHeader:post[0].block,receipt});
  ensure(projection.status==='predicted_requires_independent_snapshot_verification'&&projection.currentVerified===false&&projection.executable===false,'projection_failed');
  return {projection,quotes:searchLocalRoutes({snapshots:projection.snapshots,...options})};
 };
 const independent=searchLocalRoutes({snapshots:post,...options}),prior=searchLocalRoutes({snapshots:anchor,...options});
 const baseline=run();
 ensure(eq(baseline.projection,state.projection)&&eq(baseline.quotes,independent)&&baseline.quotes.rows.length===4&&baseline.quotes.rows.every(r=>r.status==='local_amount_estimate_only'&&r.executable===false),'local_comparison_failed');
 return {run,baseline,prior,independent};
}
export async function measureBenchmark(){
 const {run,baseline,prior,independent}=await loadBenchmark();
 for(let i=0;i<d.warmups;i++)ensure(eq(run(),baseline),'warmup_changed');
 const timings=[];
 for(let i=0;i<d.timedIterations;i++){
  const t=performance.now(),result=run();const us=Math.round((performance.now()-t)*1000);ensure(eq(result,baseline),'iteration_changed');timings.push(us);
 }
 return {schemaVersion:1,declarationSHA256:DECLARATION_SHA,selectedBlock:d.selectedBlock,source:d.purpose,nodeVersion:process.version,iterations:timings.length,warmups:d.warmups,loadedProjectionPlusFourRoutesMicroseconds:quantiles(timings),timingsMicroseconds:timings,prior:prior.rows,projected:baseline.quotes.rows,independentlyObservedStateLocalRows:independent.rows,localRowsMatched:4,localGrossPositive:baseline.quotes.rows.filter(r=>BigInt(r.grossUsdcUnits)>0n).length,currentVerified:false,providerCompletenessProven:false,actualQuoterCompared:false,executable:false,notice:'Historical CPU-only benchmark, preloaded exact logs and independently rechecked block snapshots. No measured network/state acquisition, live freshness, actual quoter, loan availability, net, candidate or trade.'};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{ensure(process.argv.length===2,'no_arguments');const dest=new URL(prefix+'result.json',root);ensure(!fs.existsSync(dest),'benchmark_already_retained');const result=await measureBenchmark();fs.writeFileSync(dest,JSON.stringify(result,null,2)+'\n',{flag:'wx'});console.log(JSON.stringify({iterations:result.iterations,microseconds:result.loadedProjectionPlusFourRoutesMicroseconds,localRowsMatched:result.localRowsMatched,localGrossPositive:result.localGrossPositive}));}catch{console.error('Fixed projection benchmark unavailable');process.exitCode=1;}
}

export const RESULT_SHA='a82fc31d37312587a3c8f506fe1ccf2dc72101f4461ddf1cd7b2614aadb534a6';
export async function verifyPinnedBenchmark(){
 const raw=fs.readFileSync(new URL(prefix+'result.json',root));ensure(sha(raw)===RESULT_SHA,'benchmark_digest_mismatch');
 const a=JSON.parse(raw),{baseline,prior,independent}=await loadBenchmark();
 ensure(a.declarationSHA256===DECLARATION_SHA&&a.selectedBlock===d.selectedBlock&&a.iterations===d.timedIterations&&a.warmups===d.warmups
  &&Array.isArray(a.timingsMicroseconds)&&a.timingsMicroseconds.length===d.timedIterations&&a.timingsMicroseconds.every(t=>Number.isSafeInteger(t)&&t>=0)
  &&eq(quantiles(a.timingsMicroseconds),a.loadedProjectionPlusFourRoutesMicroseconds)&&eq(a.prior,prior.rows)&&eq(a.projected,baseline.quotes.rows)&&eq(a.independentlyObservedStateLocalRows,independent.rows)
  &&a.localRowsMatched===4&&a.localGrossPositive===baseline.quotes.rows.filter(r=>BigInt(r.grossUsdcUnits)>0n).length&&a.currentVerified===false&&a.providerCompletenessProven===false&&a.actualQuoterCompared===false&&a.executable===false,'benchmark_replay_mismatch');
 return a;
}

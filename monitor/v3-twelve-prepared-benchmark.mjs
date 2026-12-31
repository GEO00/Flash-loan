// Fixed historical CPU-only benchmark. No RPC, runtime activation or opportunity.
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {loadPinnedTwelveInputs,PARITY_RAW_SHA} from './v3-reviewed-pinned-parity-v3.mjs';
import {searchReviewedV3} from './v3-reviewed-graph-v3.mjs';
import {searchPreparedReviewedV4} from './v3-reviewed-graph-v4.mjs';
const root=new URL('../',import.meta.url);
const prefix='docs/evidence/base-2026-12-31-v3-twelve-prepared-benchmark-';
const sha=x=>createHash('sha256').update(x).digest('hex');
const ensure=(ok,why)=>{if(!ok)throw Error(why);};
export const DECLARATION_SHA='ac0b3304b21500a5adb165f1a7115321f8a318e9cd94251eaa73b33e45cca16b';
const bytes=fs.readFileSync(new URL(prefix+'declaration.json',root));
ensure(sha(bytes)===DECLARATION_SHA,'declaration_changed');
const d=JSON.parse(bytes);
function verifySources(){
  ensure(d.frozenParityRawSHA256===PARITY_RAW_SHA,'parity_anchor_changed');
  for(const [p,h] of Object.entries(d.sourceSHA256))ensure(sha(fs.readFileSync(new URL(p,root)))===h,'frozen_benchmark_source_changed');
}
const canonical=x=>JSON.stringify(x);
export const quantiles=rows=>{
  ensure(Array.isArray(rows)&&rows.length===d.timedPairs&&rows.every(x=>Number.isSafeInteger(x)&&x>=0),'timing_rows_invalid');
  const xs=[...rows].sort((a,b)=>a-b);return {min:xs[0],median:xs[Math.ceil(xs.length/2)-1],p95:xs[Math.ceil(.95*xs.length)-1],max:xs.at(-1)};
};
const millis=(begin,end)=>Number((end-begin+500n)/1000n); // integer microseconds
const order=(i)=>i%2===0?['v3','v4']:['v4','v3'];
export async function loadComparison(){
  verifySources();
  const {entries,withheld}=await loadPinnedTwelveInputs();
  ensure(entries.length===d.poolCount&&withheld.length===0,'archive_state_missing');
  const f={v3:()=>searchReviewedV3({entries}),v4:()=>searchPreparedReviewedV4({entries})};
  const v3=f.v3(),v4=f.v4();
  ensure(canonical(v3)===canonical(v4),'prepared_graph_mismatch');
  const c=v3.coverage;
  ensure(c.plannedRows===d.plannedRows&&c.retainedRows===d.plannedRows&&c.quotedRows===d.expectedExactRows&&c.withheldRows===d.expectedWithheldRows&&c.uniqueQuoteCalls===d.expectedUniqueQuoteCalls&&c.cacheHits===d.expectedCacheHits&&c.unsearchedRows===0&&c.withheldBudgetRows===0&&v3.currentVerified===false&&v3.executable===false,'historical_graph_changed');
  return {f,graphJSON:canonical(v3),graphSHA256:sha(canonical(v3)),coverage:c};
}
export async function measurePreparedBenchmark(){
  const {f,graphJSON,graphSHA256,coverage}=await loadComparison();
  const run=version=>{
    const start=process.hrtime.bigint(),graph=f[version](),end=process.hrtime.bigint();
    // Comparison and serialization intentionally outside timed interval.
    ensure(canonical(graph)===graphJSON,'timed_graph_changed');return millis(start,end);
  };
  for(let i=0;i<d.warmupsPerArm;i++)for(const arm of order(i))run(arm);
  const pairs=[];
  for(let i=0;i<d.timedPairs;i++){
    const arms=order(i),values={};
    for(const arm of arms)values[arm]=run(arm);
    pairs.push({index:i,order:arms,v3us:values.v3,v4us:values.v4});
  }
  return {schemaVersion:1,declarationSHA256:DECLARATION_SHA,source:d.purpose,block:d.block,nodeVersion:process.version,platform:process.platform,arch:process.arch,warmupsPerArm:d.warmupsPerArm,timedPairs:d.timedPairs,graphSHA256,coverage,pairs,
    v3Microseconds:quantiles(pairs.map(x=>x.v3us)),v4Microseconds:quantiles(pairs.map(x=>x.v4us)),
    equalEntireGraphs:2*d.timedPairs,actualHistoricalQuoteParityRows:coverage.quotedRows,executionEligible:false,currentVerified:false,network:false,executable:false,
    notice:'Loaded CPU timings only, include snapshot preparation, exclude archive decode and network, no current head, borrow, profit, transaction or latency guarantee.'};
}
export async function validateBenchmarkRecord(record){
  const {graphSHA256,coverage}=await loadComparison();
  ensure(record.schemaVersion===1&&record.declarationSHA256===DECLARATION_SHA&&record.source===d.purpose&&record.block===d.block&&record.warmupsPerArm===d.warmupsPerArm&&record.timedPairs===d.timedPairs&&record.graphSHA256===graphSHA256&&canonical(record.coverage)===canonical(coverage),'benchmark_record_scope');
  ensure(Array.isArray(record.pairs)&&record.pairs.length===d.timedPairs&&record.pairs.every((p,i)=>p.index===i&&canonical(p.order)===canonical(order(i)))&&canonical(quantiles(record.pairs.map(x=>x.v3us)))===canonical(record.v3Microseconds)&&canonical(quantiles(record.pairs.map(x=>x.v4us)))===canonical(record.v4Microseconds),'benchmark_record_pairs');
  ensure(record.equalEntireGraphs===2*d.timedPairs&&record.actualHistoricalQuoteParityRows===coverage.quotedRows&&record.currentVerified===false&&record.executionEligible===false&&record.network===false&&record.executable===false,'benchmark_record_eligibility');
  return record;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  try{
    ensure(process.argv.length===2,'fixed_benchmark_no_arguments');
    const dest=new URL(prefix+'result.json',root);ensure(!fs.existsSync(dest),'benchmark_already_retained');
    const result=await measurePreparedBenchmark();fs.writeFileSync(dest,JSON.stringify(result,null,2)+'\n',{flag:'wx'});
    console.log(JSON.stringify({pairs:result.timedPairs,v3Microseconds:result.v3Microseconds,v4Microseconds:result.v4Microseconds,graphSHA256:result.graphSHA256,coverage:result.coverage}));
  }catch{console.error('Fixed prepared benchmark unavailable');process.exitCode=1;}
}

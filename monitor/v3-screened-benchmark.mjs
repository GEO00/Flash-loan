// Fixed paired loaded CPU benchmark of DIFFERENT research work; no RPC.
// Full arm calculates all bounded routes; screen arm conditionally excludes
// nonpositive gross ceilings and retains null returns for those rows.
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {loadPinnedTwelveInputs,PARITY_RAW_SHA} from './v3-reviewed-pinned-parity-v3.mjs';
import {searchScopedPreparedV4} from './v3-reviewed-prepared-safe.mjs';
import {searchScreenedHistorical} from './v3-screened-research.mjs';
const root=new URL('../',import.meta.url),prefix='docs/evidence/base-2026-12-31-v3-screened-benchmark-';
const sha=x=>createHash('sha256').update(x).digest('hex'),eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const ensure=(ok,why)=>{if(!ok)throw Error(why);};
export const DECLARATION_SHA='ec61a1b645a76d759e1af15c2016805514c6e7c1965f24a049082293aa3b7e5b';
const raw=fs.readFileSync(new URL(prefix+'declaration.json',root));ensure(sha(raw)===DECLARATION_SHA,'screen_declaration_tampered');
const d=JSON.parse(raw),key=r=>[r.principalUnits,...r.poolIds].join('|'),order=i=>i%2===0?['full','screen']:['screen','full'];
const qtls=a=>{ensure(a.length===d.timedPairs&&a.every(n=>Number.isSafeInteger(n)&&n>=0),'bad_timing_rows');const b=[...a].sort((x,y)=>x-y);return {min:b[0],median:b[Math.ceil(.5*b.length)-1],p95:b[Math.ceil(.95*b.length)-1],max:b.at(-1)};};
export async function loadScreenBenchmark(){
  for(const [p,h]of Object.entries(d.sourceSHA256))ensure(sha(fs.readFileSync(new URL(p,root)))===h,'screen_source_changed');
  ensure(d.frozenParityRawSHA256===PARITY_RAW_SHA,'screen_parity_anchor_changed');
  const {entries,withheld,direct}=await loadPinnedTwelveInputs();ensure(entries.length===d.poolCount&&withheld.length===0,'screen_state_scope');
  const f={full:()=>searchScopedPreparedV4({entries}),screen:()=>searchScreenedHistorical({entries})},full=f.full(),screen=f.screen();
  ensure(full.coverage.retainedRows===d.plannedRows&&full.coverage.quotedRows===d.fullRows&&full.coverage.withheldRows===d.fullWithheldRows&&full.coverage.uniqueQuoteCalls===d.fullUniqueQuoteCalls,'full_baseline_changed');
  ensure(screen.coverage.retainedRows===d.plannedRows&&screen.coverage.conditionallyScreenedRows===d.screenedRows&&screen.coverage.nonscreenedRows===d.inconclusiveRows&&screen.coverage.uniqueQuoteCalls===d.screenedPipelineUniqueQuoteCalls&&screen.coverage.localWithheldRows===d.screenedPipelineWithheldRows,'screen_baseline_changed');
  const m=new Map(full.rows.map(r=>[key(r),r])),dm=new Map(direct.rows.map(r=>[key(r),r]));
  for(const r of screen.rows){
    const a=m.get(key(r)),b=dm.get(key(r));ensure(a&&b&&r.currentVerified===false&&r.executable===false,'screen_row_identity');
    if(r.status==='historical_conditionally_screened_not_quoted'){
      ensure(r.returnedUnits===null&&r.grossUsdcUnits===null&&r.legs.length===0&&BigInt(r.grossUpperUsdcUnits)<=0n,'screened_return_fabricated');
      if(b.returnedUnits!==null)ensure(BigInt(b.grossUsdcUnits)<=BigInt(r.grossUpperUsdcUnits),'observed_bound_violation');
    }else ensure(r.status===a.status&&r.returnedUnits===a.returnedUnits&&r.grossUsdcUnits===a.grossUsdcUnits&&r.legs.length===a.legs.length,'unscreened_result_changed');
  }
  const graphs={full:JSON.stringify(full),screen:JSON.stringify(screen)};
  return {f,graphs,digests:{full:sha(graphs.full),screen:sha(graphs.screen)},coverages:{full:full.coverage,screen:screen.coverage}};
}
export async function measureScreenBenchmark(){
  const {f,graphs,digests,coverages}=await loadScreenBenchmark();
  function run(arm){
    const t=process.hrtime.bigint(),g=f[arm](),elapsed=process.hrtime.bigint()-t;
    ensure(JSON.stringify(g)===graphs[arm],'screen_timed_output_changed');return Number((elapsed+500n)/1000n);
  }
  for(let i=0;i<d.warmupsPerArm;i++)for(const a of order(i))run(a);
  const pairs=[];for(let i=0;i<d.timedPairs;i++){
    const arms=order(i),t={};for(const a of arms)t[a]=run(a);
    pairs.push({index:i,order:arms,fullUs:t.full,screenUs:t.screen});
  }
  return {schemaVersion:1,declarationSHA256:DECLARATION_SHA,source:d.purpose,block:d.block,nodeVersion:process.version,warmupsPerArm:d.warmupsPerArm,timedPairs:d.timedPairs,digests,coverages,pairs,fullMicroseconds:qtls(pairs.map(p=>p.fullUs)),screenMicroseconds:qtls(pairs.map(p=>p.screenUs)),timedOutputsIndividuallyMatched:2*d.timedPairs,currentVerified:false,network:false,executable:false,
    notice:'Loaded historical CPU only, includes all per-search preparation, distinct work, not measured RPC/network savings, quote coverage, live opportunity or realized profit. Screen conditionally declines exact calculation; unknown and screened returns remain null.'};
}
export async function validateScreenBenchmark(a){
  const {digests,coverages}=await loadScreenBenchmark();
  ensure(a.schemaVersion===1&&a.declarationSHA256===DECLARATION_SHA&&a.source===d.purpose&&a.block===d.block&&a.warmupsPerArm===d.warmupsPerArm&&a.timedPairs===d.timedPairs&&eq(a.digests,digests)&&eq(a.coverages,coverages),'screen_record_scope');
  ensure(Array.isArray(a.pairs)&&a.pairs.length===d.timedPairs&&a.pairs.every((p,i)=>p.index===i&&eq(p.order,order(i)))&&eq(qtls(a.pairs.map(p=>p.fullUs)),a.fullMicroseconds)&&eq(qtls(a.pairs.map(p=>p.screenUs)),a.screenMicroseconds),'screen_record_timing');
  ensure(a.timedOutputsIndividuallyMatched===2*d.timedPairs&&a.currentVerified===false&&a.network===false&&a.executable===false,'screen_record_eligibility');
  return a;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  try{
    ensure(process.argv.length===2,'fixed_screen_benchmark_no_arguments');const dest=new URL(prefix+'result.json',root);ensure(!fs.existsSync(dest),'screen_benchmark_already_retained');
    const r=await measureScreenBenchmark();fs.writeFileSync(dest,JSON.stringify(r,null,2)+'\n',{flag:'wx'});
    console.log(JSON.stringify({timedPairs:r.timedPairs,digests:r.digests,fullMicroseconds:r.fullMicroseconds,screenMicroseconds:r.screenMicroseconds,coverages:r.coverages}));
  }catch{console.error('Fixed screened CPU benchmark unavailable');process.exitCode=1;}
}

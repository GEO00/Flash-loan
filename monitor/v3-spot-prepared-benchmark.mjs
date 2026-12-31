// Offline predeclared balanced-order loaded CPU timing; no runtime activation.
import fs from 'node:fs';import {createHash} from 'node:crypto';import {pathToFileURL} from 'node:url';
import {loadPinnedTwelveInputs,PARITY_RAW_SHA} from './v3-reviewed-pinned-parity-v3.mjs';
import {boundReviewedV3Routes} from './v3-spot-bound.mjs';
import {boundPreparedV3Routes} from './v3-spot-bound-prepared-v2.mjs';
import {searchReviewedV3} from './v3-reviewed-graph-v3.mjs';
import {searchPreparedReviewedV4} from './v3-reviewed-graph-v4.mjs';
const root=new URL('../',import.meta.url),prefix='docs/evidence/base-2026-12-31-v3-spot-prepared-benchmark-',sha=x=>createHash('sha256').update(x).digest('hex'),ensure=(ok,r)=>{if(!ok)throw Error(r)};
export const DECLARATION_SHA='078946586ef0ffc136839f7f5fac27cab44f6c15d98e768e2ee8ffe364d494ef';
const bytes=fs.readFileSync(new URL(prefix+'declaration.json',root));ensure(sha(bytes)===DECLARATION_SHA,'declaration_changed');const D=JSON.parse(bytes);
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function validateSources(){ensure(PARITY_RAW_SHA===D.parityRawSHA256,'parity_changed');for(const [p,h]of Object.entries(D.sourceSHA256))ensure(sha(fs.readFileSync(new URL(p,root)))===h,'source_changed');}
function stats(values){ensure(values.length===D.timedRounds&&values.every(x=>Number.isSafeInteger(x)&&x>=0),'invalid_timings');const s=[...values].sort((a,b)=>a-b);return {min:s[0],median:s[Math.ceil(s.length/2)-1],p95:s[Math.ceil(s.length*.95)-1],max:s.at(-1)};}
async function load(){
 validateSources();const {entries,withheld}=await loadPinnedTwelveInputs();ensure(entries.length===12&&withheld.length===0,'state_scope');
 const f={spotV1:()=>boundReviewedV3Routes({entries}),spotPrepared:()=>boundPreparedV3Routes({entries}),graphV3:()=>searchReviewedV3({entries}),graphV4:()=>searchPreparedReviewedV4({entries})};
 const spot=f.spotV1(),graph=f.graphV3(),spotJSON=JSON.stringify(spot),graphJSON=JSON.stringify(graph);
 ensure(spot.coverage.retainedRows===D.expectedRows&&spot.coverage.nonpositiveCeilings===D.expectedNonpositiveCeilings&&spot.coverage.positiveInconclusiveCeilings===D.expectedInconclusive&&spot.currentVerified===false&&spot.executable===false&&graph.currentVerified===false&&graph.executable===false,'coverage_mismatch');
 ensure(JSON.stringify(f.spotPrepared())===spotJSON&&JSON.stringify(f.graphV4())===graphJSON,'result_mismatch');
 return {f,spotJSON,graphJSON,spotCoverage:spot.coverage,graphCoverage:graph.coverage};
}
export async function measure(){
 const {f,spotJSON,graphJSON,spotCoverage,graphCoverage}=await load();
 const run=arm=>{const t=process.hrtime.bigint(),r=f[arm](),end=process.hrtime.bigint();ensure(JSON.stringify(r)===(arm.startsWith('spot')?spotJSON:graphJSON),'timed_output_changed');return Number((end-t+500n)/1000n);};
 for(let i=0;i<D.warmupRounds;i++)for(const arm of D.orders[i%D.orders.length])run(arm);
 const rounds=[];
 for(let i=0;i<D.timedRounds;i++){const order=D.orders[i%D.orders.length],us={};for(const arm of order)us[arm]=run(arm);rounds.push({i,order,us});}
 const arms=Object.fromEntries(Object.keys(f).map(a=>[a,stats(rounds.map(r=>r.us[a]))]));
 return {schemaVersion:1,declarationSHA256:DECLARATION_SHA,nodeVersion:process.version,platform:process.platform,arch:process.arch,spotResultSHA256:sha(spotJSON),graphResultSHA256:sha(graphJSON),spotCoverage,graphCoverage,rounds,arms,warmupRounds:D.warmupRounds,timedRounds:D.timedRounds,exactOutputsVerified:4*D.timedRounds,network:false,currentVerified:false,executable:false,notice:D.timing};
}
export async function validateRecord(r){
 const {spotJSON,graphJSON,spotCoverage,graphCoverage}=await load();
 ensure(r.declarationSHA256===DECLARATION_SHA&&r.spotResultSHA256===sha(spotJSON)&&r.graphResultSHA256===sha(graphJSON)&&eq(r.spotCoverage,spotCoverage)&&eq(r.graphCoverage,graphCoverage)&&r.rounds.length===D.timedRounds&&r.rounds.every((x,i)=>x.i===i&&eq(x.order,D.orders[i%D.orders.length]))&&r.exactOutputsVerified===4*D.timedRounds&&r.currentVerified===false&&r.executable===false&&r.network===false,'record_scope');
 for(const arm of D.orders[0])ensure(eq(stats(r.rounds.map(x=>x.us[arm])),r.arms[arm]),'timing_summary_mismatch');return r;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){try{ensure(process.argv.length===2,'no_arguments');const dest=new URL(prefix+'result.json',root);ensure(!fs.existsSync(dest),'already_retained');const result=await measure();fs.writeFileSync(dest,JSON.stringify(result,null,2)+'\n',{flag:'wx'});console.log(JSON.stringify({arms:result.arms,exactOutputsVerified:result.exactOutputsVerified}));}catch{console.error('Prepared spot timing unavailable');process.exitCode=1;}}

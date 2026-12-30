// Fixed offline benchmark of recorded evidence validation, not route search,
// on-chain quote speed, provider throughput or execution readiness.
import {performance} from 'node:perf_hooks';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {readBoundedTriangleJson} from './triangle-analysis.mjs';
import {analyzeSixFamilyArchive} from './triangle-six-family-analysis.mjs';

const SIX=new URL('../docs/evidence/base-2026-12-30-six-family-result.json',import.meta.url);
const OLD=new URL('../docs/evidence/base-2026-12-30-triangle-result.json',import.meta.url);
const DECL=new URL('../docs/evidence/base-2026-12-30-six-family-declaration.json',import.meta.url);
const SHA={
 six:'cf800fc31ab9735fe125bfc387e40511794628bdff726ea3cbfe36d997cd0701',
 baseline:'9964e04c61553901fbcd8feb7244209d9a4690d4f3c1a6a606b3577c7cba7e46',
 declaration:'319c18db3e737188d54e3e0a500936e0db7ace4defa907340e02c677dc418a0c'
};
const fail=()=>{throw Error('Frozen historical benchmark input invalid');};
function epoch(s){if(typeof s!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(s))fail();const n=Date.parse(s);if(!Number.isSafeInteger(n)||new Date(n).toISOString()!==s)fail();return n;}
export function pacingBound(archive,declaration){
 if(declaration?.parallelism!==1||declaration.pacingMsAfterCompletion!==500||declaration.noRetries!==true||
    archive?.declarationSHA256!==SHA.declaration||archive.requestCount!==186||!Array.isArray(archive.requests)||archive.requests.length!==archive.requestCount||
    archive.requests.some(r=>r?.httpStatus!==200||!['eth_chainId','eth_getBlockByNumber','eth_call'].includes(r.method)))fail();
 const start=epoch(archive.startedAt),finish=epoch(archive.finishedAt);
 const starts=archive.requests.map(r=>epoch(r.startedAt));
 const gaps=starts.slice(1).map((v,i)=>v-starts[i]);
 const elapsed=finish-start,pacingLowerBound=(starts.length-1)*declaration.pacingMsAfterCompletion;
 if(elapsed!==123214||starts[0]<start||starts.at(-1)>finish||gaps.some(g=>g<500)||elapsed<pacingLowerBound)fail();
 return {requestCount:starts.length,elapsedMs:elapsed,mandatoryPacingLowerBoundMs:pacingLowerBound,
   unallocatedRemainderUpperBoundMs:elapsed-pacingLowerBound,
   pacingFractionLowerBound:pacingLowerBound/elapsed,
   note:'Pacing lower bound is 185 required intervals of 500 ms. Remainder includes RPC transport, response handling, search, scheduling and timer overshoot; not isolated network or compute time.'};
}
async function load(){
 const [six,baseline,declaration]=await Promise.all([readBoundedTriangleJson(SIX),readBoundedTriangleJson(OLD),readBoundedTriangleJson(DECL)]);
 if(six.inputSHA256!==SHA.six||baseline.inputSHA256!==SHA.baseline||declaration.inputSHA256!==SHA.declaration)fail();
 return {six:six.value,baseline:baseline.value,declaration:declaration.value};
}
function validate(six,baseline){
 const result=analyzeSixFamilyArchive(six,baseline);
 if(result.sample.status!=='analyzed'||result.comparison.status!=='compared'||result.executable!==false||
   result.sample.validQuoted!==32||result.comparison.exactRepeated!==30||result.comparison.unseenPaths!==2||
   result.comparison.samePathDifferentFlow!==0||result.sample.positiveCounts.grossUsdcUnits.positive!==0)fail();
 return createHash('sha256').update(JSON.stringify(result)).digest('hex');
}
const stats=values=>{const sorted=[...values].sort((a,b)=>a-b);return {samples:values,medianMs:sorted[Math.floor(sorted.length/2)],minMs:sorted[0],maxMs:sorted.at(-1)};};
export async function benchmarkFrozenArchive(){
 const source=await load(),bound=pacingBound(source.six,source.declaration),expected=validate(source.six,source.baseline);
 const pure=[],combined=[];
 // One untimed validation per lane, then alternate order over five
 // pairs to reduce warm-up/order bias. Do not subtract independent wall
 // times as a decomposition of local I/O or graph search.
 const warm=await load();if(validate(warm.six,warm.baseline)!==expected)fail();
 const measurePure=()=>{const t=performance.now();const digest=validate(source.six,source.baseline);const elapsed=performance.now()-t;if(digest!==expected)fail();pure.push(elapsed);};
 const measureCombined=async()=>{const t=performance.now();const x=await load();const digest=validate(x.six,x.baseline);const elapsed=performance.now()-t;if(digest!==expected)fail();combined.push(elapsed);};
 for(let i=0;i<5;i++){if(i%2===0){measurePure();await measureCombined();}else{await measureCombined();measurePure();}}
 return {mode:'offline_recorded_archive_validation_benchmark',observedAt:new Date().toISOString(),sourceSHA256:SHA,analysisResultSHA256:expected,
   measurements:{analysisAndResultHash:stats(pure),readParseHashAnalysisAndResultHash:stats(combined)},historicalAcquisition:bound,
   measurementOrder:'five alternating pairs after one untimed validation per lane',nodeVersion:process.version,executable:false,notice:'Fixed local replay of completed historical graph evidence only; no RPC, discovery, new quotes, graph search, fee measurement, or proof of real-time execution. Host load/cache/scheduling affect observed wall times.'};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{if(process.argv.length!==2)fail();console.log(JSON.stringify(await benchmarkFrozenArchive(),null,2));}
 catch(e){console.error('Offline benchmark unavailable:',e.message);process.exitCode=1;}
}

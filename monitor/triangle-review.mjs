// Fixed public-history evidence summary. No network, no arbitrary file path
// from HTTP, no prices generated, no trade or live opportunity projection.
import {open} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {analyzeSixFamilyArchive} from './triangle-six-family-analysis.mjs';
import {analyzeTriangleArchive} from './triangle-analysis.mjs';
import {TRIANGLE_INTERMEDIATES} from './triangle-assets.mjs';
import {BASE} from './scanner.mjs';
const LIMIT=4*1024*1024;
const PIN='77189766',HASH='0x2dc52ed7d37dc820ef69f7b2cf5bf65bced2ab52a5e02f39ce05476bf7e183b0',TIME='2026-12-30T10:58:48.000Z';
const FILES=Object.freeze([
 {name:'base-2026-12-30-triangle-result.json',sha:'9964e04c61553901fbcd8feb7244209d9a4690d4f3c1a6a606b3577c7cba7e46'},
 {name:'base-2026-12-30-expanded-triangle-0-result.json',sha:'59ff2a723ee5d184535c19c5fb0029752cfc41947e5ceb512ebbd9d7bc349c36'}
]);
const SIX_FILE=Object.freeze({name:'base-2026-12-30-six-family-result.json',sha:'cf800fc31ab9735fe125bfc387e40511794628bdff726ea3cbfe36d997cd0701'});
const fail=()=>{throw Error('Historical triangle review evidence invalid or unavailable');};
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const signed=x=>typeof x==='string'&&/^-?(?:0|[1-9][0-9]{0,77})$/.test(x);
function max(rows,k){
 const values=rows.map(x=>x[k]).filter(x=>x!==null);
 if(values.some(x=>!signed(x)))fail();
 return values.length?values.reduce((a,b)=>BigInt(a)>=BigInt(b)?a:b):null;
}
async function readFixed(file){
 const fd=await open(new URL('../docs/evidence/'+file.name,import.meta.url),'r');
 try{
  const st=await fd.stat();if(!st.isFile()||st.size>LIMIT)fail();
  const bytes=Buffer.alloc(LIMIT+1);let used=0;
  while(used<bytes.length){const r=await fd.read(bytes,used,bytes.length-used,null);if(!r.bytesRead)break;used+=r.bytesRead;}
  const data=bytes.subarray(0,used);
  if(used>LIMIT||createHash('sha256').update(data).digest('hex')!==file.sha)fail();
  return JSON.parse(data.toString('utf8'));
 }finally{await fd.close();}
}
function requestFields(s){return {label:s.intermediates.join(' / '),amountUsdc:s.amount};}
function unavailable(req,source){
 return {...requestFields(req),status:'unavailable',possibleCycles:null,prunedCycles:null,blockedCycles:null,
  attemptedClosures:null,quotedCycles:0,failedClosures:null,bestGrossUsdcUnits:null,bestNetUsdcUnits:null,
  counterfactualZeroFeeWithGasUnits:null,bestPath:null,originalAssessmentMismatchCount:0,source};
}
const symbols=new Map([[BASE.usdc.toLowerCase(),'USDC'],...Object.entries(TRIANGLE_INTERMEDIATES).map(([k,v])=>[v.address.toLowerCase(),k])]);
function quotedPath(report,best){
 if(!best)return null;
 const raw=report.routes[best.index],tokenOrder=raw?.tokenOrder?.map(a=>symbols.get(a.toLowerCase()));
 if(raw?.status!=='quoted'||!Array.isArray(tokenOrder)||tokenOrder.length!==4||tokenOrder.some(x=>x===undefined)||
    !Array.isArray(raw.legs)||raw.legs.length!==3)fail();
 return {tokenOrder,venueOrder:raw.legs.map(l=>l.venue),poolIds:raw.legs.map(l=>l.address)};
}
function observed(report,analysis,rows,mismatches,source){
 if(!report||report.mode!=='historical'||report.chainId!==8453||report.executable!==false||
    report.block?.number!==PIN||report.block?.hash!==HASH||report.block?.timestamp!==TIME||
    !analysis.coverage||rows.length!==analysis.coverage.quotedCycles||analysis.malformedRows.length)fail();
 const c=analysis.coverage;
 if(c.possibleCycles!==c.unsearchedCycles+c.blockedBeforeClosingCycles+c.attemptedClosures||
    c.attemptedClosures!==c.quotedCycles+c.failedClosures)fail();
 const best=rows.reduce((a,b)=>a===null||BigInt(b.grossUsdcUnits)>BigInt(a.grossUsdcUnits)?b:a,null);
 const row={...requestFields(report.requested),status:report.status==='complete'?'observed_complete':'observed_partial',
  possibleCycles:c.possibleCycles,prunedCycles:c.unsearchedCycles,blockedCycles:c.blockedBeforeClosingCycles,attemptedClosures:c.attemptedClosures,
  quotedCycles:c.quotedCycles,failedClosures:c.failedClosures,bestGrossUsdcUnits:max(rows,'grossUsdcUnits'),
  bestNetUsdcUnits:max(rows,'estimatedNetUsdcUnits'),counterfactualZeroFeeWithGasUnits:max(rows,'zeroFeeWithGas'),
  bestPath:quotedPath(report,best),originalAssessmentMismatchCount:mismatches,source};
 return {row,grossPositive:rows.filter(x=>BigInt(x.grossUsdcUnits)>0n).length};
}
function buildPrevious(archive,source){
 const previous=analyzeTriangleArchive(archive);
 if(previous.samples.length!==3||previous.summary.malformedReports||previous.summary.malformedRows||previous.summary.assessmentMismatches)fail();
 return previous.samples.map((sample,index)=>{
  const recorded=archive.samples[index];
  if(sample.status==='unavailable_report'&&recorded.report===null)return {row:unavailable(recorded.requested,source),grossPositive:0};
  if(sample.status!=='analyzed')fail();
  const rows=sample.outcomes.map(x=>({index:x.index,grossUsdcUnits:x.grossUsdcUnits,estimatedNetUsdcUnits:x.afterObservedAaveFeeAndGasReserveUnits,zeroFeeWithGas:x.counterfactualZeroLoanFeeWithGasReserveUnits}));
  return observed(recorded.report,sample,rows,0,source);
 });
}
function buildExpanded(archive,source){
 const analysis=analyzeTriangleArchive(archive).samples[0];
 if(analysis.status!=='assessment_mismatch'||analysis.malformedRows.length||analysis.assessmentMismatches.length!==22||
    archive.reclassification?.rows?.length!==22||!archive.report?.routes)fail();
 // The archive independently preserves the original withheld results.
 // The current gate's exact reclassification must agree with the recorded
 // correction for every route; mismatch remains visible as an audit count.
 const rows=analysis.assessmentMismatches.map(m=>{
  const old=archive.reclassification.rows.find(x=>x.routeIndex===m.index);
  const c=old?.corrected,stored=m.archivedAssessment,current=m.currentAssessment;
  if(!old||old.storedAssessment!==stored.status||!eq(old.storedReasonCodes,stored.reasonCodes)||
     !c||c.executable!==false||c.mode!=='historical'||c.status!==current.status||c.grossUsdcUnits!==current.grossUsdcUnits||
     c.estimatedNetUsdcUnits!==current.estimatedNetUsdcUnits||!eq(c.reasonCodes,current.reasonCodes))fail();
  if(!signed(current.grossUsdcUnits)||!signed(current.estimatedNetUsdcUnits))fail();
  const gas=archive.report.routes[m.index]?.candidateEvidence?.gasReserveUnits;
  if(!signed(gas)||BigInt(gas)<=0n)fail();
  return {index:m.index,grossUsdcUnits:current.grossUsdcUnits,estimatedNetUsdcUnits:current.estimatedNetUsdcUnits,zeroFeeWithGas:String(BigInt(current.grossUsdcUnits)-BigInt(gas))};
 });
 return observed(archive.report,analysis,rows,analysis.assessmentMismatches.length,source);
}
// Separately scoped observation, never added to the original denominator.
// Failure of the optional archive must not invalidate the prior record.
export function buildSixFamilyReview(archive,prior){
 const a=analyzeSixFamilyArchive(archive,prior),s=a.sample,c=a.comparison;
 if(s.status!=='analyzed'||c.status!=='compared'||a.executable!==false||
    s.block.number!==PIN||s.block.hash!==HASH||s.block.timestamp!==TIME||
    !eq(s.requested.intermediates,['WETH','cbBTC'])||s.requested.amount!=='100'||
    c.baselineQuoted!==30||c.exactRepeated!==30||c.unseenPaths!==2||c.samePathDifferentFlow!==0||
    c.v2Quoted!==2||s.validQuoted!==32||s.outcomes.some(o=>BigInt(o.grossUsdcUnits)>=0n)||
    !Array.isArray(archive.requests)||archive.requests.length!==archive.requestCount||
    archive.requestCount!==186||archive.requests.some(r=>r.httpStatus!==200))fail();
 const started=Date.parse(archive.startedAt),finished=Date.parse(archive.finishedAt);
 if(!Number.isSafeInteger(started)||!Number.isSafeInteger(finished)||finished-started!==123214)fail();
 const rows=c.rows.filter(r=>r.category==='not_observed_in_baseline').map(r=>{
  const o=s.outcomes.find(x=>x.index===r.index);
  if(!o||!r.includesV2)fail();
  const bestPath={tokenOrder:r.tokenOrder.map(x=>symbols.get(x.toLowerCase())),
   venueOrder:r.flow.map(x=>x.venue),poolIds:r.poolIds};
  if(bestPath.tokenOrder.some(x=>!x))fail();
  return {bestPath,grossUsdcUnits:o.grossUsdcUnits,netUsdcUnits:o.afterObservedAaveFeeAndGasReserveUnits,
    zeroFeeWithGasUsdcUnits:o.counterfactualZeroLoanFeeWithGasReserveUnits};
 });
 const cov=s.coverage;
 if(cov.possibleCycles!==cov.unsearchedCycles+cov.blockedBeforeClosingCycles+cov.attemptedClosures||
    cov.attemptedClosures!==cov.quotedCycles+cov.failedClosures||rows.length!==2)fail();
 return {mode:'historical_six_family_comparison',graphProfile:a.graphProfile,executable:false,
  blockNumber:PIN,blockTimestamp:TIME,amountUsdc:s.requested.amount,assetPair:s.requested.intermediates,
  elapsedMs:finished-started,requestCount:archive.requestCount,startedAt:archive.startedAt,finishedAt:archive.finishedAt,
  source:SIX_FILE.name,sourceSHA256:SIX_FILE.sha,baselineSource:FILES[0].name,baselineSHA256:FILES[0].sha,
  counts:{possibleCycles:cov.possibleCycles,prunedCycles:cov.unsearchedCycles,blockedCycles:cov.blockedBeforeClosingCycles,
    attemptedClosures:cov.attemptedClosures,quotedCycles:cov.quotedCycles,failedClosures:cov.failedClosures,
    repeated:c.exactRepeated,additional:c.unseenPaths,conflicting:c.samePathDifferentFlow,grossPositive:s.positiveCounts.grossUsdcUnits.positive},
  bestGrossUsdcUnits:max(s.outcomes,'grossUsdcUnits'),bestNetUsdcUnits:max(s.outcomes,'afterObservedAaveFeeAndGasReserveUnits'),
  additionalPaths:rows,notice:'Same historical block and principal; 30 identical paths are repeats, not new observations. Two paths were not observed in the incomplete baseline. Gas is a reserve assumption. No live, exhaustive or executable opportunity.'};
}
async function readSixFamilyReview(prior){
 try{return buildSixFamilyReview(await readFixed(SIX_FILE),prior);}
 catch{return null;}
}
export async function readTriangleReview(){
 const [prior,expanded]=await Promise.all(FILES.map(readFixed));
 const groups=[...buildPrevious(prior,FILES[0].name),buildExpanded(expanded,FILES[1].name)];
 const samples=groups.map(g=>g.row);
 const total={completedSamples:samples.filter(x=>x.status!=='unavailable').length,unavailableSamples:samples.filter(x=>x.status==='unavailable').length,
  quotedCycles:samples.reduce((n,x)=>n+x.quotedCycles,0),grossPositiveCount:groups.reduce((n,g)=>n+g.grossPositive,0)};
 if(total.completedSamples!==3||total.unavailableSamples!==1||total.quotedCycles!==81||total.grossPositiveCount!==0)fail();
 const sixFamily=await readSixFamilyReview(prior);
 return {mode:'historical_triangle_review',sixFamily,chainId:8453,blockNumber:PIN,blockTimestamp:TIME,samples,total,executable:false,
 notice:'Historical exact quotes only, not live, not exhaustive, not atomic settlement. No gross-positive quote in these recorded samples. Gas reserve is an assumption; zero-fee value is a sensitivity estimate, not verified loan eligibility. Original gate mismatch remains visible.'};
}

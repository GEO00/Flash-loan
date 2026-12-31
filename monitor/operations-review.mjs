// Historical operations-console read model. The operator view must never
// reinterpret quote observations as trades, live signals or realized return.
// All source files are fixed, local and independently SHA-bound.
import {open} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {readTriangleReview} from './triangle-review.mjs';
import {readResearchProgress} from './operations-research-progress.mjs';

const AS_OF_COMMIT='869ffe4ea35aea6e228a4baa70d7ba5c030e3d95';
const SOURCE_TREE='616fd03d514c69de128d9081033269405a58858b';
const LIMIT=4*1024*1024;
const SOURCES=Object.freeze([
 {name:'base-2026-12-30-triangle-result.json',sha:'9964e04c61553901fbcd8feb7244209d9a4690d4f3c1a6a606b3577c7cba7e46'},
 {name:'base-2026-12-30-expanded-triangle-0-result.json',sha:'59ff2a723ee5d184535c19c5fb0029752cfc41947e5ceb512ebbd9d7bc349c36'},
 {name:'base-2026-12-30-six-family-result.json',sha:'cf800fc31ab9735fe125bfc387e40511794628bdff726ea3cbfe36d997cd0701'},
 {name:'base-2026-12-30-expanded-triangle-1-result.json',sha:'bfa39fdcc188c7e2ae3c168b8e15468b0f5bbba572fd72c69fb8a9b2039edc46'}
].map(Object.freeze));
const sha=b=>createHash('sha256').update(b).digest('hex');
const requireEvidence=(ok)=>{if(!ok)throw Error('Historical operations review evidence invalid or unavailable');};
const units=x=>typeof x==='string'&&/^(?:0|[1-9][0-9]{0,77})$/.test(x);
const signed=x=>typeof x==='string'&&/^-?(?:0|[1-9][0-9]{0,77})$/.test(x);
const sourceSnapshotSha=sha(JSON.stringify(SOURCES));

async function readFixed(source){
 const fd=await open(new URL('../docs/evidence/'+source.name,import.meta.url),'r');
 try{
  const st=await fd.stat();
  requireEvidence(st.isFile()&&st.size<=LIMIT);
  const bytes=Buffer.alloc(LIMIT+1);
  let size=0;
  while(size<bytes.length){
   const r=await fd.read(bytes,size,bytes.length-size,null);
   if(!r.bytesRead)break;
   size+=r.bytesRead;
  }
  const data=bytes.subarray(0,size);
  requireEvidence(size<=LIMIT&&sha(data)===source.sha);
  return JSON.parse(data.toString('utf8'));
 }finally{await fd.close();}
}

// Count exact ordered path + principal observations independently of the
// summary denominators. A path at two sizes is two observations, not two
// distinct routes. A matching repeated path/size may not disagree on output.
function auditReports(reports,review){
 const all=new Map();
 let count=0,repeats=0;
 const fees=new Set(),gas=new Set();
 for(const report of reports){
  requireEvidence(report?.mode==='historical'&&report.chainId===8453&&report.executable===false&&
   report.block?.number===review.blockNumber&&report.block?.timestamp===review.blockTimestamp&&
   report.loanAvailability?.provider==='Aave V3'&&report.loanAvailability?.feeReferenceStatus==='observed');
  const lender=report.loanAvailability.feeBasisPoints;
  requireEvidence(units(lender));
  fees.add(lender);
  for(const row of report.routes.filter(x=>x.status==='quoted')){
   const e=row.candidateEvidence;
   requireEvidence(units(row.principalUnits)&&BigInt(row.principalUnits)>0n&&units(row.returnedUnits)&&
    e?.mode==='historical'&&e?.source==='pinned_read_only_quotes'&&e?.principalUnits===row.principalUnits&&e.returnedUnits===row.returnedUnits&&
    e.block?.number===report.block.number&&e.block.hash===report.block.hash&&
    e.loanFeeReference?.status==='observed'&&e.loanFeeReference.provider==='Aave V3'&&e.loanFeeReference.basisPoints===lender&&
    e.gasBasis?.kind==='explicit_reserve'&&units(e.gasReserveUnits)&&e.gasBasis.amountUnits===e.gasReserveUnits&&
    row.tokenOrder?.length===4&&row.legs?.length===3);
   gas.add(e.gasReserveUnits);
   const key=JSON.stringify([report.block.hash,row.principalUnits,row.tokenOrder.map(x=>x.toLowerCase()),row.legs.map(l=>[l.venue,l.address.toLowerCase()])]);
   const gross=BigInt(row.returnedUnits)-BigInt(row.principalUnits);
   const flow=JSON.stringify(row.legs.map(l=>[l.amountInUnits,l.amountOutUnits]));
   if(all.has(key)){
    requireEvidence(all.get(key).gross===gross&&all.get(key).flow===flow);
    repeats++;
   }else all.set(key,{gross,flow});
   count++;
  }
 }
 requireEvidence(fees.size===1&&gas.size===1);
 return {quotedPathSizeObservations:all.size,positiveGross:[...all.values()].filter(x=>x.gross>0n).length,rawQuotedPathSizeReceipts:count,
  repeatedPathSizeReceipts:repeats,observedLenderFeeBps:[...fees][0],assumedGasReserveUsdcUnits:[...gas][0]};
}

export async function readOperationsReview(){
 const [review,archives,researchProgress]=await Promise.all([readTriangleReview(),Promise.all(SOURCES.map(readFixed)),readResearchProgress()]);
 requireEvidence(review.mode==='historical_triangle_review'&&review.executable===false&&review.chainId===8453&&
   review.total.completedSamples===3&&review.total.unavailableSamples===1&&review.total.quotedCycles===81&&
   Array.isArray(review.samples)&&review.samples.length===4&&review.sixFamily?.counts.repeated===30&&
   review.sixFamily?.counts.additional===2&&review.sixFamily?.counts.conflicting===0&&review.expandedAsset?.counts.quotedCycles===21);
 const [prior,cbeth,six,wsteth]=archives;
 const baselineReports=prior.samples.map(s=>s.report).filter(Boolean);
 requireEvidence(baselineReports.length===2&&prior.samples.length===3);
 const reports=[...baselineReports,cbeth.report,six.report,wsteth.report];
 const audit=auditReports(reports,review);
 const expectedPositive=review.total.grossPositiveCount+review.sixFamily.counts.grossPositive+review.expandedAsset.counts.grossPositive;
 requireEvidence(audit.quotedPathSizeObservations===review.total.quotedCycles+review.sixFamily.counts.additional+review.expandedAsset.counts.quotedCycles&&
  audit.repeatedPathSizeReceipts===review.sixFamily.counts.repeated&&audit.rawQuotedPathSizeReceipts===134&&
  audit.positiveGross===expectedPositive&&audit.positiveGross===0&&audit.observedLenderFeeBps==='5'&&audit.assumedGasReserveUsdcUnits==='50000');
 const samples=review.samples.map(sample=>{
  requireEvidence(typeof sample.label==='string'&&typeof sample.amountUsdc==='string'&&Number.isSafeInteger(sample.quotedCycles)&&sample.quotedCycles>=0&&
   (sample.status==='unavailable'?sample.quotedCycles===0&&sample.bestGrossUsdcUnits===null&&sample.bestNetUsdcUnits===null:
    signed(sample.bestGrossUsdcUnits)&&signed(sample.bestNetUsdcUnits)&&sample.quotedCycles>0));
  return {
   label:sample.label,amountUsdc:sample.amountUsdc,quotedCycles:sample.quotedCycles,
   bestGrossUsdcUnits:sample.bestGrossUsdcUnits,bestNetUsdcUnits:sample.bestNetUsdcUnits,
   status:sample.status,source:sample.source,bestPath:sample.bestPath,
   counterfactualZeroFeeWithGasUnits:sample.counterfactualZeroFeeWithGasUnits,
   originalAssessmentMismatchCount:sample.originalAssessmentMismatchCount,
   possibleCycles:sample.possibleCycles,attemptedClosures:sample.attemptedClosures,
   failedClosures:sample.failedClosures,prunedCycles:sample.prunedCycles,blockedCycles:sample.blockedCycles
  };
 });

 return {
  mode:'historical_operations_review',executable:false,chainId:review.chainId,
  blockNumber:review.blockNumber,blockTimestamp:review.blockTimestamp,
  sourceSnapshotSha,sourceArchives:SOURCES.map(s=>({...s})),
  counts:{
   quotedPathSizeObservations:audit.quotedPathSizeObservations,positiveGross:audit.positiveGross,
   executedTradesInResearch:0,completedReports:reports.length,completedSamples:reports.length,
   baselineCompletedSamples:review.total.completedSamples,baselineQuotedPathSizeObservations:review.total.quotedCycles,
   unavailableSamples:review.total.unavailableSamples,
   rawQuotedPathSizeReceipts:audit.rawQuotedPathSizeReceipts,repeatedPathSizeReceipts:audit.repeatedPathSizeReceipts
  },
  samples,sixFamily:review.sixFamily,expandedAsset:review.expandedAsset,researchProgress,
  observedLenderFeeBps:audit.observedLenderFeeBps,
  assumedGasReserveUsdcUnits:audit.assumedGasReserveUsdcUnits,
  actualGasMeasured:false,actualExecutionVerified:false,
  metrics:{
   realizedProfit:null,successRate:null,roi:null,mevSavings:null,tradingVolume:null,
   liquidity:null,marketDepth:null,aiAccuracy:null
  },
  testCounts:{monitor:302,localEvm:69,legacy:16,total:387,asOfCommit:AS_OF_COMMIT,sourceTree:SOURCE_TREE},
  notice:'Historical quote observations for a fixed Base block, not live trading opportunities, executed volume or realized profit. 30 repeated path/size receipts are excluded from the 104 distinct observations; coverage is bounded and incomplete. Loan fee is observed Aave V3 at that block; gas reserve is an assumption. No actual execution or gas measurement, no independent security release approval. Test counts describe the verified source checkpoint only, not a production readiness claim.'
 };
}

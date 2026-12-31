// Offline same-head saturation screen. No network calls, quotes or execution.
import {pathToFileURL} from 'node:url';
import {readVerifiedEvidence} from './weth-depth-shock-runner.mjs';
import {analyzeMixedDepth} from './weth-depth-size-ceiling.mjs';
const root=new URL('../docs/evidence/',import.meta.url);
const prefix='base-2026-12-31-weth-depth-shock-';
const ok=v=>{if(!v)throw Error('Historical mixed depth replay unavailable');};
export const DEPTH_SIZE_SOURCE=Object.freeze({
 result:'e3c78574bff1618ea96e2e005db3ae862faa4bf1707bf4731f70900d58c4ec6a',
 resultRaw:'1866d4cd5dac1e71cac988f0cb8e49fc9366ce53e184a4674513a2176c45ed31',
 journal:'a10e39400f8033e88d4ee806bb115fd3ac3859ed9e3656ec0830e55c045add32',
 journalRaw:'5ff5e813b803e06dce2f72c79def597af77d7f9b693be722dc15b8223c0be496',
 declaration:'3f9c306483735b0b936bf2cfb0f9dc8f3e9e1671c2ba26f1b23e4beeaf6d37ff'
});
export async function readWethDepthSizeEvidence(){
 const a=await readVerifiedEvidence(new URL(prefix+'result.json.gz',root),DEPTH_SIZE_SOURCE.result,DEPTH_SIZE_SOURCE.resultRaw,
  new URL(prefix+'journal.jsonl.gz',root),DEPTH_SIZE_SOURCE.journal,DEPTH_SIZE_SOURCE.journalRaw);
 ok(a.sourceType==='actual_historical_depth_identity_only'&&a.status==='observed_depth_identity_only'&&
  a.declarationSHA256===DEPTH_SIZE_SOURCE.declaration&&a.failure===null&&a.requests===93&&a.coverage.completeHeads===2&&
  a.coverage.plannedRows===8&&a.actualAeroFeeUnknown===true&&a.exactQuoteAttempted===false&&a.executable===false);
 const domain=['10000000','5000000000']; // predeclared research domain 10..5000 nominal native USDC
 const principalUnits=['1000000000','5000000000']; // unchanged direct-row sizes
 const blocks=a.blocks.map(b=>{
  const o=b.observation;
  ok(b.canonicalRecheckMatched===true&&b.status==='historical_depth_identity_observed'&&o&&
    o.depthBlockers.length===0&&o.actualAeroFeeUnknown===true&&o.sourceBytecodeEquivalent===false&&
    o.currentVerified===false&&o.executable===false&&o.loanAvailability==='unknown');
  const cases=['UNI_AERO','AERO_UNI'].map(order=>analyzeMixedDepth({
    scope:'same_hash_verified_identity_conditional_zero_basic_fee',headHash:b.head.hash, tokenOrder:['WETH18','nativeUSDC6'],
    sqrtPriceX96:o.uniSqrtPriceX96,reserve0:o.aeroStoredReserves.reserve0,reserve1:o.aeroStoredReserves.reserve1,
    feePips:500,premiumReferenceBps:o.premiumReferenceBps,assumedReserveUsdcUnits:'50000',domain,principalUnits,order,
    actualAeroFeeUnknown:true,sourceBytecodeEquivalent:false,exactQuoteAttempted:false,currentVerified:false,executable:false
  }));
  // Same eight predeclared rows. Tightened saturation cannot exceed prior
  // linear gross bound; a disagreement is a blocker, not a replacement row.
  for(const c of cases)for(const row of c.cases[0].rows){
    const old=b.rows.find(r=>r.order===c.order&&r.principalUnits===row.principalUnits);
    ok(old&&BigInt(row.conditionalReturnedUpperUsdcUnits)<=BigInt(old.returnedUpperUnits));
  }
  return {head:b.head,observation:o,cases};
 });
 const coverage={};for(const scenario of ['gross_zero_basic_fee','historical_loan_reference_only','reference_plus_assumed_reserve']){
  const cases=blocks.flatMap(x=>x.cases).map(c=>c.cases.find(x=>x.name===scenario));
  const rows=cases.flatMap(c=>c.rows);
  coverage[scenario]={plannedRows:rows.length,conditionallyExcluded:rows.filter(r=>r.status==='conditional_excluded').length,
   conditionalInconclusive:rows.filter(r=>r.status==='conditional_inconclusive').length,withheld:0,
   allSizeConditionalExcludedDirections:cases.filter(c=>c.necessaryPositiveInterval===null).length};
 }
 return {schemaVersion:1,sourceType:'offline_conditional_mixed_depth_saturation_replay',sources:DEPTH_SIZE_SOURCE,
  blocks,domain,principalUnits,coverage,actualQuoteAttempted:false,actualAeroFeeUnknown:true,actualConsumedInputVerified:false,
  actualExecutionGasUsdcUnits:null,loanAvailability:'unknown',currentVerified:false,candidateEligible:false,executable:false,
  notice:'Same-head zero-Basic-fee constant-product and monotone fixed-fee V3 marginal assumptions only. Intervals necessary, not attainable returns, optimal sizes, actual fees or funding. No provider call.'};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{ok(process.argv.length===2);console.log(JSON.stringify(await readWethDepthSizeEvidence(),null,2));}
 catch{console.error('Historical mixed depth replay unavailable');process.exitCode=1;}
}

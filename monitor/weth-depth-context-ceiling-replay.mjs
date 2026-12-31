// Offline historical evidence only: replays both sealed context collectors
// before applying observed amount-specific fee as an explicit scenario.
import {pathToFileURL} from 'node:url';
import {readWethDepthSizeEvidence} from './weth-depth-size-replay.mjs';
import {readVerifiedEvidence} from './weth-depth-fee-context-runner.mjs';
import {analyzeContextualAeroFirstFee} from './weth-depth-size-ceiling.mjs';
const root=new URL('../docs/evidence/',import.meta.url), p='base-2026-12-31-weth-depth-fee-context-';
const ok=v=>{if(!v)throw Error('Historical contextual fee replay unavailable');};
export const FEE_CONTEXT_SOURCE=Object.freeze({
 result:'a3c73583844d4f8e6250bea93e3487a78b636472abb6bac47f72bebcb9106487',
 resultRaw:'c8a8b1f203f6639580aa6697af3abc2359b05edbb27fde2cac6afc34fcdce2c2',
 journal:'c6f7697abf47863a80e462efc3b9554fce53c06198bf072d9c2ca1542e2cdd35',
 journalRaw:'a2ccca1f85370064efe1e82887967f53f59a86601cbee4c52412442237a98abc',
 declaration:'842400cd1fd60d842a34ceace3ea2f80cd5676b183a1b3fe59b123cefdd48748'
});
export async function readWethDepthContextCeiling(){
 const [d,f]=await Promise.all([readWethDepthSizeEvidence(),readVerifiedEvidence(new URL(p+'result.json.gz',root),
  FEE_CONTEXT_SOURCE.result,FEE_CONTEXT_SOURCE.resultRaw,new URL(p+'journal.jsonl.gz',root),FEE_CONTEXT_SOURCE.journal,FEE_CONTEXT_SOURCE.journalRaw)]);
 ok(f.declarationSHA256===FEE_CONTEXT_SOURCE.declaration&&f.sourceType==='actual_historical_contextual_fee_only'&&
  f.status==='observed_contextual_fee_only'&&f.failure===null&&f.requests===39&&f.coverage.plannedContexts===2&&
  f.coverage.observedContexts===2&&f.coverage.observedFeeGetters===6&&f.coverage.retainedExclusions===6&&
  f.actualEffectiveExecutionFeeVerified===false&&f.exactQuoteAttempted===false&&f.executable===false);
 const rows=f.blocks.map(fee=>{
  const b=d.blocks.find(b=>b.head.hash===fee.head.hash);
  ok(b&&fee.context.amountIn1Units==='1000000000'&&fee.context.pool?.toLowerCase()==='0x800eb395b577b234c5065c8e0ccb0f3a1401b2c2');
  const zero=b.cases.find(c=>c.order==='AERO_UNI')?.cases.at(-1)?.rows.find(r=>r.principalUnits==='1000000000');
  ok(zero?.status==='conditional_inconclusive');
  const o=b.observation, row=analyzeContextualAeroFirstFee({
    scope:'same_hash_verified_identity_conditional_zero_basic_fee',headHash:b.head.hash,
    order:'AERO_UNI',sqrtPriceX96:o.uniSqrtPriceX96,reserve0:o.aeroStoredReserves.reserve0,
    reserve1:o.aeroStoredReserves.reserve1,feePips:500,premiumReferenceBps:o.premiumReferenceBps,
    assumedReserveUsdcUnits:'50000',actualAeroFeeUnknown:true,sourceBytecodeEquivalent:false,
    exactQuoteAttempted:false,currentVerified:false,executable:false},fee);
  ok(BigInt(row.conditionalAfterAssumedReserveUpperUsdcUnits)<=BigInt(zero.conditionalAfterScenarioUpperUsdcUnits));
  return {head:b.head,priorZeroContextAfterReserveUpperUsdcUnits:zero.conditionalAfterScenarioUpperUsdcUnits,...row};
 });
 return {schemaVersion:1,sourceType:'offline_context_specific_nominal_fee_ceiling',sources:{depth:d.sources,fee:FEE_CONTEXT_SOURCE},
  plannedPriorRows:8,priorConditionallyExcludedRows:6,observedContextRows:rows.length,
  contextConditionallyExcludedRows:rows.filter(r=>r.status==='conditional_context_gross_excluded').length,
  contextConditionallyInconclusiveRows:rows.filter(r=>r.status==='conditional_context_gross_inconclusive').length,
  rows,actualEffectiveExecutionFeeVerified:false,actualQuoteAttempted:false,actualConsumedInputVerified:false,
  actualExecutionGasUsdcUnits:null,loanAvailability:'unknown',currentVerified:false,candidateEligible:false,executable:false,
  notice:'Two exact $1000 same-hash observed sender-argument fee contexts only. No fee transfer to another amount/head, actual quote, execution fee, unit consumption, funding or realized return. Prior six conditional exclusions remain separate.'};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{ok(process.argv.length===2);console.log(JSON.stringify(await readWethDepthContextCeiling(),null,2));}
 catch{console.error('Historical contextual fee replay unavailable');process.exitCode=1;}
}

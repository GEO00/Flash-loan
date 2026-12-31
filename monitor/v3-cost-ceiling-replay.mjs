// Historical research only. A cost *scenario* is not a proven floor for
// actual transaction costs. No executable result can originate here.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {pathToFileURL} from 'node:url';
import {readVerifiedEvidence,RESULT_SHA} from './v3-12pool-direct.mjs';
import {aavePremiumBounds} from './costs.mjs';
import {comparePinnedSpotBounds} from './v3-spot-bound-replay.mjs';

const sha=x=>createHash('sha256').update(x).digest('hex');
const ensure=(ok,r)=>{if(!ok)throw Error(r)};
const directory=new URL('../docs/evidence/',import.meta.url);
const planPath=new URL('base-2026-12-31-v3-cost-ceiling-plan.json',directory);
const spotPath=new URL('base-2026-12-31-v3-12pool-spot-bound.json.gz',directory);
const PLAN_SHA='72b3e5c1f28d3db24874d9c4c41093ca5e47dc465a777c0297c3b1ad1ef97311';
const SPOT_SHA='f390520b8612b640d00d2ab90bddb2c25b7a338efc9a4c13641f887b458be892';
const SPOT_GZIP_SHA='08fd6971dc2a3de5c4a130c16fa8eaaf1108d4c860dbe914fddecd4795e0ec5c';
const canonical=x=>typeof x==='string'&&/^(?:0|-?[1-9][0-9]*)$/.test(x)&&x.length<=79;
const integer=x=>{ensure(canonical(x),'invalid_integer');return BigInt(x);};
const key=r=>[r.principalUnits,...r.poolIds].join('|');
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
export function conditionalCostCeiling({grossUpperUnits,grossObservedUnits,principalUnits,feeBps,gasReserveUnits}){
  const principal=integer(principalUnits),fee=integer(feeBps),budget=integer(gasReserveUnits);
  ensure(principal>0n&&fee>=0n&&budget>=0n,'invalid_scenario_inputs');
  const premium=aavePremiumBounds(principal,fee);ensure(premium.legacyHalfUp===premium.ceil,'fee_rounding_not_exact');
  const hurdle=premium.ceil+budget;
  const bound=grossUpperUnits===null?null:integer(grossUpperUnits)-hurdle;
  const direct=grossObservedUnits===null?null:integer(grossObservedUnits)-hurdle;
  return {scenarioHurdleUnits:String(hurdle),conditionalUpperNetUnits:bound===null?null:String(bound),
    directScenarioNetUnits:direct===null?null:String(direct),
    conditionalStatus:bound===null?'withheld':bound<=0n?'nonpositive_under_scenario':'inconclusive_positive_ceiling',
    comparison:direct===null?'direct_unavailable':bound===null?'bound_withheld':direct<=bound?'within_conditional_bound':'bound_violation',
    candidateEligible:false,currentVerified:false,executable:false};
}
export async function replayPinnedCostCeilings(){
  const planBytes=readFileSync(planPath),gz=readFileSync(spotPath);
  ensure(sha(planBytes)===PLAN_SHA&&sha(gz)===SPOT_GZIP_SHA,'archive_digest_mismatch');
  const plan=JSON.parse(planBytes),raw=gunzipSync(gz,{maxOutputLength:1514346});
  ensure(sha(raw)===SPOT_SHA&&plan.sourceSpotBoundRawSHA256===SPOT_SHA&&plan.sourceDirectRawSHA256===RESULT_SHA,'archive_scope_mismatch');
  const spot=JSON.parse(raw),actualSpotReplay=await comparePinnedSpotBounds(),direct=await readVerifiedEvidence();
  ensure(same(spot,actualSpotReplay),'spot_replay_mismatch');
  ensure(spot.sourceDirectRawSHA256===RESULT_SHA&&same(spot.head,direct.head)&&same(direct.head,direct.loanReference.head)&&direct.canonicalRecheckMatched===true&&direct.currentVerified===false&&spot.currentVerified===false,'head_or_scope_mismatch');
  ensure(direct.loanReference.reference.feeBasisPoints==='5'&&direct.loanReference.reference.feeReferenceStatus==='observed'&&direct.gasReserveUsdcUnits==='50000','scenario_source_mismatch');
  const byKey=new Map(direct.rows.map(r=>[key(r),r]));
  ensure(byKey.size===plan.expectedRows&&spot.rows.length===plan.expectedRows&&new Set(spot.rows.map(key)).size===plan.expectedRows,'route_denominator_mismatch');
  const rows=spot.rows.map(s=>{
    const d=byKey.get(key(s));ensure(d&&d.grossUsdcUnits===s.directGrossUsdcUnits&&d.returnedUnits===s.directReturnedUnits,'independent_direct_row_mismatch');
    if(s.bound.grossUpperUsdcUnits!==null)ensure(integer(s.bound.returnedUpperUnits)-integer(s.principalUnits)===integer(s.bound.grossUpperUsdcUnits),'bound_arithmetic_mismatch');
    const scenarios=Object.fromEntries(plan.scenarios.map(p=>[p.id,conditionalCostCeiling({grossUpperUnits:s.bound.grossUpperUsdcUnits,grossObservedUnits:d.grossUsdcUnits,principalUnits:s.principalUnits,feeBps:p.loanFeeBasisPoints,gasReserveUnits:p.assumedGasReserveUsdcUnits})]));
    ensure(scenarios.aave_reference_fee_only.directScenarioNetUnits===d.estimatedFeeOnlyUsdcUnits&&scenarios.aave_reference_fee_and_assumed_budget.directScenarioNetUnits===d.estimatedAfterAssumedGasReserveUsdcUnits,'independent_fee_arithmetic_mismatch');
    return {principalUnits:s.principalUnits,poolIds:s.poolIds,scenarios};
  });
  const summary=Object.fromEntries(plan.scenarios.map(p=>{const a=rows.map(r=>r.scenarios[p.id]);return [p.id,{rows:a.length,nonpositive:a.filter(r=>r.conditionalStatus==='nonpositive_under_scenario').length,inconclusive:a.filter(r=>r.conditionalStatus==='inconclusive_positive_ceiling').length,withheld:a.filter(r=>r.conditionalStatus==='withheld').length,directUnavailable:a.filter(r=>r.comparison==='direct_unavailable').length,violations:a.filter(r=>r.comparison==='bound_violation').length}];}));
  ensure(Object.values(summary).every(r=>r.violations===0),'conditional_cost_bound_violation');
  return {schemaVersion:1,head:spot.head,planSHA256:PLAN_SHA,sourceSpotBoundRawSHA256:SPOT_SHA,sourceDirectRawSHA256:RESULT_SHA,loanReference:direct.loanReference,gasBasis:direct.gasBasis,summary,rows,candidateEligible:false,currentVerified:false,executable:false,notice:'Retrospective conditional scenario ceilings, not measured gas cost, actual return, lender availability, current opportunity or execution. All zero-fee scenarios are counterfactuals.'};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  try{ensure(process.argv.length===2,'unexpected_arguments');console.log(JSON.stringify(await replayPinnedCostCeilings(),null,2));}catch(e){console.error('Cost ceiling replay unavailable:',e.message);process.exitCode=1;}
}

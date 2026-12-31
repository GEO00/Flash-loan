import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {conditionalCostCeiling,replayPinnedCostCeilings} from '../v3-cost-ceiling-replay.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex');
const base={grossUpperUnits:'55000',grossObservedUnits:'10000',principalUnits:'10000000',feeBps:'5',gasReserveUnits:'50000'};
test('exact cost scenario handles equality without implying positive executable return',()=>{
 const r=conditionalCostCeiling(base);
 assert.deepEqual(r,{scenarioHurdleUnits:'55000',conditionalUpperNetUnits:'0',directScenarioNetUnits:'-45000',conditionalStatus:'nonpositive_under_scenario',comparison:'within_conditional_bound',candidateEligible:false,currentVerified:false,executable:false});
 assert.equal(conditionalCostCeiling({...base,grossUpperUnits:'55001'}).conditionalStatus,'inconclusive_positive_ceiling');
 assert.equal(conditionalCostCeiling({...base,grossObservedUnits:'55001'}).comparison,'bound_violation');
});
test('withheld amounts remain withheld, exact fees only, malformed inputs fail',()=>{
 assert.equal(conditionalCostCeiling({...base,grossUpperUnits:null}).conditionalStatus,'withheld');
 assert.equal(conditionalCostCeiling({...base,grossObservedUnits:null}).comparison,'direct_unavailable');
 assert.throws(()=>conditionalCostCeiling({...base,principalUnits:'10000001'}),/fee_rounding_not_exact/);
 assert.throws(()=>conditionalCostCeiling({...base,gasReserveUnits:'-1'}),/invalid_scenario/);
 assert.throws(()=>conditionalCostCeiling({...base,grossUpperUnits:'1e6'}),/invalid_integer/);
});
test('all 304 actual historical rows including unavailable compare against cost scenario ceilings',async()=>{
 const gz=readFileSync(new URL('../../docs/evidence/base-2026-12-31-v3-cost-ceiling-result.json.gz',import.meta.url)),raw=gunzipSync(gz,{maxOutputLength:579185});
 assert.equal(gz.length,15775);assert.equal(raw.length,579185);
 assert.equal(sha(gz),'ab4e7aef6cfcc5148f82c91fa2f9450c10f06a012ef105de662ccf69bdfdef39');
 assert.equal(sha(raw),'b64fcae837c134906c00989f82f7389a04dcd6c8359af93144e395b92a3f9af3');
 const out=await replayPinnedCostCeilings();assert.deepEqual(out,JSON.parse(raw));
 assert.deepEqual(Object.values(out.summary).map(s=>[s.rows,s.nonpositive,s.inconclusive,s.withheld,s.directUnavailable,s.violations]),[[304,266,38,0,16,0],[304,266,38,0,16,0],[304,285,19,0,16,0],[304,285,19,0,16,0]]);
 assert.equal(out.executable,false);assert.equal(out.rows.filter(r=>r.scenarios.aave_reference_fee_and_assumed_budget.conditionalStatus==='inconclusive_positive_ceiling').every(r=>r.principalUnits==='1000000000'),true);
});

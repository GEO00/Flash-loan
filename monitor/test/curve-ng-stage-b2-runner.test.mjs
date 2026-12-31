import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {declaration as plan,B2_ABI} from '../curve-ng-stage-b2-plan.mjs';
import {acquire,declarationBytes,replayEvidence,transport,validateJournal} from '../curve-ng-stage-b2-runner.mjs';
const D=plan(),A=JSON.parse(gunzipSync(readFileSync(new URL('../../docs/evidence/base-2026-12-31-curve-ng-stage-b1-result.json.gz',import.meta.url))));
const encode=(fn,args)=>B2_ABI.encodeFunctionResult(fn,args);
function fixture(){
 return D.schedule.map((s,k)=>{
 const slot=D.slots[s.row];let result;
 if(s.role==='chain')result='0x2105';
 else if(s.role.endsWith('_header'))result=A.journal.find(r=>r.method==='eth_getBlockByNumber').result;
 else if(s.method==='eth_getCode')result=s.role==='token_runtime_observation'?'0x6000':A.journal.find(r=>r.method==='eth_getCode'&&r.params[0].toLowerCase()===s.address.toLowerCase()).result;
 else if(s.role==='pointer')result=encode(s.fn,[s.address]);
 else if(s.role==='token_precision')result=encode(s.fn,[s.token.decimals]);
 else if(s.role==='coin_count')result=encode(s.fn,[2]);
 else if(s.role==='ordered_coin')result=encode(s.fn,[s.address]);
 else if(s.role==='pool_observation')result=encode(s.fn,[{'A_precise()':10000,'fee()':1000000,'offpeg_fee_multiplier()':10000000000,'admin_fee()':5000000000,'get_balances()':[100,200],'stored_rates()':[10n**30n,10n**30n]}[s.fn]]);
 else if(s.role==='factory_balance_crosscheck')result=encode(s.fn,[[100,200]]);
 else if(s.role==='factory_admin_balance_observation')result=encode(s.fn,[[1,2]]);
 else if(s.role==='factory_fee_crosscheck')result=encode(s.fn,[1000000,5000000000]);
 else if(s.role==='token_holding_observation')result=encode(s.fn,[s.index===0?101:203]);
 else throw Error('unexpected');
 return {id:k+1,method:s.method,params:s.params,startedAt:new Date(k*525).toISOString(),finishedAt:new Date(k*525).toISOString(),result};
 });
}
async function run(j){let n=0,t=0;const a=await acquire(async req=>{const r=j[n++];assert.equal(req.id,r.id);return r.error?{error:r.error}:{result:r.result};},{now:()=>t,wait:async n=>{t+=n;}});return {a,n};}
test('all 74 synthetic observations including raw holdings surplus remains unallocated; four withheld retained; exact replay frozen declaration',async()=>{
 const {a,n}=await run(fixture());assert.equal(n,74);assert.equal(a.rows.length,8);assert.equal(a.status,'synthetic_observed_reserve_configuration_only');assert.equal(a.canonicalRecheckMatched,true);assert.equal(a.failure,null);
 assert.equal(a.rows.filter(r=>r.status==='withheld_nonstandard_asset_type').length,4);
 const eligible=a.rows.filter(r=>r.status==='reserve_configuration_getters_observed_requires_source_review');assert.equal(eligible.length,4);
 assert.ok(eligible.every(r=>r.accounting[0].classification==='observed_equal'&&r.accounting[1].classification==='unallocated_difference'&&r.accounting[1].observedMinusReportedAccounted==='1'&&r.accounting.every(x=>x.usableLiquidityInferred===null)&&r.amplificationAssessment===null&&!r.reservesVerified&&!r.candidateEligible));
 assert.deepEqual(replayEvidence(a),a);
 assert.deepEqual(declarationBytes(),readFileSync(new URL('../../docs/evidence/base-2026-12-31-curve-ng-stage-b2-runner-declaration.json',import.meta.url)));
 await assert.rejects(()=>acquire(()=>{},{fixture:false}),/explicit_fixture_or_cli_mode_required/);
});
test('runtime, ordered coin, invalid array and provider failure terminate with no hidden rows; exact pacing and scope',async()=>{
 for(const [role,mutate,reason] of [
 ['pool_runtime_recheck',r=>r.result='0x6001','runtime_fingerprint_changed'],
 ['ordered_coin',r=>r.result=encode('coins',['0x'+'9'.repeat(40)]),'ordered_coin_changed'],
 ['factory_admin_balance_observation',r=>r.result=encode('get_admin_balances',[[1]]),'invalid_array_shape'],
 ['factory_fee_crosscheck',r=>{delete r.result;r.error='provider_rpc_error';},'receipt_unavailable']
 ]){
  const j=fixture(),k=D.schedule.findIndex(s=>s.role===role);mutate(j[k]);const {a,n}=await run(j);assert.equal(n,k+1);assert.equal(a.failure.reason,reason);assert.equal(a.rows.length,8);assert.equal(a.canonicalRecheckMatched,false);assert.deepEqual(replayEvidence(a),a);
 }
 const j=fixture();j[1].params=[];assert.throws(()=>validateJournal(j),/receipt_scope_mismatch/);
});
test('wellformed accounting, rates, fee conflicts withhold only affected rows, preserve raw values and completed denominator',()=>{
 const j=fixture();
 const change=(role,row,fn,args,index)=>{const k=D.schedule.findIndex(s=>s.role===role&&s.row===row&&(!fn||s.fn===fn)&&(index===undefined||s.index===index));j[k].result=encode(D.schedule[k].fn,args);};
 change('token_holding_observation',0,'balanceOf',[99],0);
 change('pool_observation',1,'stored_rates()',[[1,10n**30n]]);
 change('factory_balance_crosscheck',2,null,[[101,200]]);
 change('factory_fee_crosscheck',3,null,[1000001,5000000000]);
 const p=validateJournal(j);assert.equal(p.canonicalRecheckMatched,true);assert.deepEqual(p.rows.slice(0,4).map(r=>r.reasonCodes),[['raw_holding_below_reported_accounted_balance'],['standard_rate_multiplier_conflict'],['factory_pool_balance_conflict'],['factory_pool_fee_conflict']]);assert.ok(p.rows.slice(0,4).every(r=>r.status==='withheld_observation_conflict'&&r.accounting.every(x=>x.usableLiquidityInferred===null)));
});
test('transport exact endpoint/order and no optional error continuation',async()=>{
 assert.throws(()=>transport('https://example.org/v2/key'),/endpoint_not_approved/);
 let calls=0;const t=transport('https://base-mainnet.g.alchemy.com/v2/fixture-secret',{fetchFn:async()=>{calls++;return new Response(JSON.stringify({jsonrpc:'2.0',id:1,error:{code:3,message:'execution reverted',data:'0x'}}));}});
 assert.deepEqual(await t({jsonrpc:'2.0',id:1,method:D.schedule[0].method,params:D.schedule[0].params}),{error:'provider_rpc_error'});await assert.rejects(()=>t({jsonrpc:'2.0',id:2,method:D.schedule[1].method,params:D.schedule[1].params}),/request_scope_mismatch/);assert.equal(calls,1);
});

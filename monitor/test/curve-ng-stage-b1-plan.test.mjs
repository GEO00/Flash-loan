import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {declaration,declarationBytes,B1_ABI,validateSyntheticJournal} from '../curve-ng-stage-b1-plan.mjs';
const A=JSON.parse(gunzipSync(readFileSync(new URL('../../docs/evidence/base-2026-12-31-curve-ng-registry-discovery-result.json.gz',import.meta.url)))),D=declaration(),zero='0x'+'0'.repeat(40);
const encode=(fn,args)=>B1_ABI.encodeFunctionResult(fn,args);
function fixture({metaRow=-1,unknownRow=-1}={}){
 return D.schedule.map((s,k)=>{const slot=D.slots[s.row],isMeta=s.row!==undefined&&s.row===metaRow,unknown=s.row!==undefined&&s.row===unknownRow;
 let result,error;
 if(s.role==='chain')result='0x2105';
 else if(s.role.endsWith('_header'))result=A.journal.find(r=>r.role===s.role).result;
 else if(s.role==='role_runtime')result=A.journal.find(r=>r.id===A.runtimes.find(x=>x.role===s.contractRole).receiptJournalId).result;
 else if(s.role==='pool_runtime')result='0x6000';
 else if(s.role==='factory_pointer')result=encode(s.fn,[s.address]);
 else if(s.role==='precision')result=encode(s.fn,[s.token.decimals]);
 else if(s.role==='lookup_recheck')result=encode(s.fn,[slot.poolAddress]);
 else if(s.role==='indices')result=encode(s.fn,s.direction?[1,0,true]:[0,1,true]);
 else {
 const coins=[slot.token0,slot.token1,...(unknown?['0x'+'9'.repeat(40)]:[])];
 const value={get_base_pool:isMeta?'0x'+'a'.repeat(40):zero,get_n_coins:coins.length,get_coins:coins,get_decimals:isMeta?[6,18,0,0,0,0,0,0]:coins.map(()=>6),get_implementation_address:isMeta?D.contracts.metaImplementation:D.contracts.plainImplementation,is_meta:isMeta,get_pool_asset_types:coins.map(()=>0)}[s.fn];
 if(isMeta&&s.fn==='get_pool_asset_types')error='execution_reverted';else result=encode(s.fn,[value]);
 }
 return {id:k+1,method:s.method,params:s.params,startedAt:new Date(k*525).toISOString(),finishedAt:new Date(k*525).toISOString(),...(error?{error}:{result})};
 });
}
test('manifest exactly 101 reads, 8 archived pools, no data-derived calls, frozen bytes',()=>{
 assert.equal(D.schedule.length,101);assert.equal(D.slots.length,8);assert.equal(new Set(D.slots.map(s=>s.poolAddress)).size,8);
 assert.equal(D.schedule.filter(s=>s.role==='pool_runtime').length,8);assert.equal(D.schedule.filter(s=>s.role==='indices').length,16);
 assert.equal(D.schedule.some(s=>/quote|exchange/.test(s.fn??'')),false);
 assert.deepEqual(declarationBytes(),readFileSync(new URL('../../docs/evidence/base-2026-12-31-curve-ng-stage-b1-declaration.json',import.meta.url)));
});
test('synthetic full cohort, true plain flag accepted by direct ordered indices, multiasset unknown withheld, optional meta reverted',()=>{
 const r=validateSyntheticJournal(fixture({metaRow:0,unknownRow:1}));assert.equal(r.status,'synthetic_identity_review_complete');assert.equal(r.rows.length,8);
 assert.equal(r.rows[0].status,'withheld_identity_or_asset_scope');assert.ok(r.rows[0].reasonCodes.includes('metapool_withheld'));assert.deepEqual(r.rows[0].unavailableFields,['get_pool_asset_types']);
 assert.ok(r.rows[1].reasonCodes.includes('unreviewed_coin_or_precision_mismatch'));assert.equal(r.rows[2].status,'plain_identity_observed_requires_reserve_and_source_review');assert.ok(r.rows.every(x=>!x.executable&&!x.candidateEligible));
});
test('mutants preserve denominator and reject changes, no continuation after failure',()=>{
 let j=fixture();const k=D.schedule.findIndex(s=>s.role==='lookup_recheck');j[k].result=encode('find_pool_for_coins',[zero]);
 assert.throws(()=>validateSyntheticJournal(j),/receipt_after_failure/);
 const out=validateSyntheticJournal(j.slice(0,k+1));assert.equal(out.failure.reason,'lookup_changed');assert.equal(out.rows.length,8);assert.ok(out.rows.every(x=>x.status!=='plain_identity_observed_requires_reserve_and_source_review'));
 j=fixture();j[2].result='0x6000';assert.equal(validateSyntheticJournal(j.slice(0,3)).failure.reason,'role_runtime_changed');
 j=fixture();j[2].params=[];assert.throws(()=>validateSyntheticJournal(j),/receipt_scope_mismatch/);
 j=fixture();j[2].startedAt=j[1].finishedAt;assert.throws(()=>validateSyntheticJournal(j),/receipt_time_or_pace/);
 j=fixture();const x=D.schedule.findIndex(s=>s.role==='indices');j[x].result=encode('get_coin_indices',[1,0,true]);assert.ok(validateSyntheticJournal(j).rows[0].reasonCodes.includes('ordered_indices_not_reconciled'));
 j=fixture();const a=D.schedule.findIndex(s=>s.fn==='get_pool_asset_types');delete j[a].result;j[a].error='execution_reverted';assert.equal(validateSyntheticJournal(j.slice(0,a+1)).failure.reason,'receipt_unavailable');
});

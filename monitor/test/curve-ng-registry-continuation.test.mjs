import test from 'node:test';import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';import {gunzipSync} from 'node:zlib';import {createHash} from 'node:crypto';
import {Interface,ZeroAddress} from 'ethers';
import {declaration,declarationBytes,validateJournal} from '../curve-ng-registry-continuation.mjs';
const d=declaration(),sha=b=>createHash('sha256').update(b).digest('hex'),dir=new URL('../../docs/evidence/',import.meta.url);
const a=JSON.parse(gunzipSync(readFileSync(new URL('base-2026-12-31-curve-ng-registry-discovery-result.json.gz',dir))));
const abi=new Interface(['function find_pool_for_coins(address,address,uint256) view returns(address)']);
const new1='0x'+'11'.repeat(20),new2='0x'+'22'.repeat(20);
function fixture(){
 const addresses=[ZeroAddress,new1,d.priorRows[0].poolAddress,new1,new2,ZeroAddress,d.priorRows[5].poolAddress,ZeroAddress];
 return d.schedule.map((s,i)=>{
  const result=s.role==='lookup'?abi.encodeFunctionResult('find_pool_for_coins',[addresses[s.index-4]]):
   a.journal.find(r=>r.method===s.method&&JSON.stringify(r.params)===JSON.stringify(s.params)).result;
  return {id:i+1,method:s.method,params:structuredClone(s.params),startedAt:new Date(1700000000000+i*540).toISOString(),result,finishedAt:new Date(1700000000000+i*540+15).toISOString()};
 });
}
test('18 fixed same-head reads preserve both original denominators and no quote/dynamic target',()=>{
 const frozen=readFileSync(new URL('base-2026-12-31-curve-ng-registry-continuation-declaration.json',dir));
 assert.ok(frozen.equals(declarationBytes()));assert.equal(sha(frozen),'7f650d1ea2e35d05eecde6667e947f6a837e93d9fa734272b0a0ac2851efeca3');
 assert.equal(d.priorRows.length,8);assert.equal(d.newSlotCount,8);assert.equal(d.schedule.length,18);
 assert.deepEqual(d.schedule.filter(s=>s.role==='lookup').map(s=>[s.pair,s.index]),Array.from({length:8},(_,i)=>['USDC/USDbC',i+4]));
 assert.deepEqual(d.priorRows.slice(0,4).map(r=>r.observedHoldings.map(x=>x.units)),[['1015296','985246'],['0','0'],['103032','97007'],['99965','108045']]);
 assert.equal(d.priorRows.filter(r=>r.resourceTriage==='withheld_nonstandard_asset_type').length,4);
 for(const s of d.schedule){if(s.method==='eth_call'){assert.equal(s.params[0].to.toLowerCase(),d.roles.factory);assert.equal(s.params[1],d.head.hash);}}
 assert.equal(d.registryExhaustive,false);assert.equal(d.quoteAttempted,false);assert.equal(d.networkAllowed,false);
});
test('synthetic zero does not terminate; duplicate original and continuation retain per-slot scope',()=>{
 const r=validateJournal(fixture());assert.equal(r.sourceType,'offline_journal_projection');assert.equal(r.status,'complete_lookup_projection');
 assert.deepEqual(r.coverage,{priorSlots:8,newSlots:8,newUniqueNonzero:2,duplicatePrior:2,duplicateContinuation:1,zero:3,unknown:0,notAttempted:0,withheld:0});
 assert.deepEqual(r.newRows.map(x=>x.status),['zero_lookup_observed','new_nonzero_lookup_observed','duplicate_prior_lookup_observed','duplicate_continuation_lookup_observed','new_nonzero_lookup_observed','zero_lookup_observed','duplicate_prior_lookup_observed','zero_lookup_observed']);
 assert.deepEqual(r.newRows[3].duplicateScope,{pair:'USDC/USDbC',index:5});assert.deepEqual(r.newRows[6].duplicateScope,{pair:'USDC/EURC',index:1});
 assert.equal(r.poolRuntimeVerified,false);assert.equal(r.registryMembershipVerified,false);assert.equal(r.executable,false);
});
test('scope, pacing, runtime, pointer, malformed lookup and recheck failures withhold or reject',()=>{
 let j=fixture();j[9].params[0].to=new1;assert.throws(()=>validateJournal(j),/receipt_scope/);
 j=fixture();j[9].startedAt=j[8].finishedAt;assert.throws(()=>validateJournal(j),/receipt_pace/);
 j=fixture();j[2].result='0x01';assert.throws(()=>validateJournal(j),/receipt_after_failure/);
 assert.equal(validateJournal(j.slice(0,3)).failure,'runtime_changed');
 j=fixture();j[7].result=abi.encodeFunctionResult('find_pool_for_coins',[new1]);assert.equal(validateJournal(j.slice(0,8)).failure,'pointer_changed');
 j=fixture();j[10].result='0x01';const p=validateJournal(j.slice(0,11));assert.equal(p.failure,'invalid_abi');assert.equal(p.coverage.unknown,1);assert.equal(p.coverage.withheld,1);assert.equal(p.coverage.notAttempted,6);
 j=fixture();j[17].result={...j[17].result,hash:'0x'+'f'.repeat(64)};const x=validateJournal(j);assert.equal(x.canonicalRecheckMatched,false);assert.equal(x.coverage.withheld,8);
 j=fixture();delete j[10].result;j[10].error='provider_rpc_error';assert.throws(()=>validateJournal(j),/receipt_after_failure/);
 assert.equal(validateJournal(j.slice(0,11)).failure,'provider_rpc_error');
});

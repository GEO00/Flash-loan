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

import {acquire,declarationBytes as runnerDeclarationBytes,replayEvidence,transport} from '../curve-ng-stage-b1-runner.mjs';
async function run(j){let t=0,reads=0;const a=await acquire(async req=>{const r=j[reads++];assert.equal(req.id,r.id);return r.error?{error:r.error,...(r.error==='execution_reverted'?{providerError:{code:3,message:'execution reverted',data:'0x'}}:{})}:{result:r.result};},{now:()=>t,wait:async n=>{t+=n;}});return {a,reads};}
test('complete synthetic runner replays all 101 rows, mandatory manifest and fixture-only injection',async()=>{
 const {a,reads}=await run(fixture({metaRow:0,unknownRow:1}));assert.equal(reads,101);assert.equal(a.status,'synthetic_observed_identity_only');assert.equal(a.rows.length,8);assert.equal(a.canonicalRecheckMatched,true);assert.deepEqual(replayEvidence(a),a);
 assert.deepEqual(runnerDeclarationBytes(),readFileSync(new URL('../../docs/evidence/base-2026-12-31-curve-ng-stage-b1-runner-declaration.json',import.meta.url)));
 await assert.rejects(()=>acquire(()=>{}, {fixture:false}),/explicit_fixture_or_cli_mode_required/);
});
test('generic failure in optional meta slot stops without retry; empty EVM revert proof required',async()=>{
 const j=fixture({metaRow:0}),k=D.schedule.findIndex(s=>s.fn==='get_pool_asset_types');j[k].error='provider_rpc_error';
 const {a,reads}=await run(j);assert.equal(reads,k+1);assert.equal(a.status,'synthetic_partial_or_unavailable');assert.equal(a.rows.length,8);assert.equal(a.canonicalRecheckMatched,false);assert.deepEqual(replayEvidence(a),a);
 const f=await run(fixture({metaRow:0}));const altered=structuredClone(f.a);delete altered.journal[k].providerError;assert.throws(()=>replayEvidence(altered),/invalid_safe_error/);
});
test('transport rejects arbitrary endpoint and request scope, generic and optional errors distinct',async()=>{
 assert.throws(()=>transport('https://example.org/v2/key'),/endpoint_not_approved/);
 let reads=0;const t=transport('https://base-mainnet.g.alchemy.com/v2/fixture-secret',{fetchFn:async()=>{reads++;return new Response(JSON.stringify({jsonrpc:'2.0',id:1,error:{code:-32000,message:'execution reverted',data:'0x'}}));}});
 assert.deepEqual(await t({jsonrpc:'2.0',id:1,method:D.schedule[0].method,params:D.schedule[0].params}),{error:'provider_rpc_error'});
 await assert.rejects(()=>t({jsonrpc:'2.0',id:2,method:D.schedule[1].method,params:D.schedule[1].params}),/request_scope_mismatch/);assert.equal(reads,1);
 const q=transport('https://base-mainnet.g.alchemy.com/v2/fixture-secret',{fetchFn:async()=>{throw Error('must not be called');}});await assert.rejects(()=>q({jsonrpc:'2.0',id:1,method:'eth_sendRawTransaction',params:[]}),/request_scope_mismatch/);
});

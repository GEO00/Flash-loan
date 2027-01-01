import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {AbiCoder} from 'ethers';
import {buildAeroFirstCrossPoolStateManifest,digestAeroFirstCrossPoolStateManifest,inspectOfflineCrossPoolReadResponse,replayAeroFirstCrossPoolStateJournal} from '../aero-first-cross-pool-state-plan.mjs';
const manifest=buildAeroFirstCrossPoolStateManifest(),coder=AbiCoder.defaultAbiCoder();
const by=(role,anchor='P')=>manifest.requests.find(r=>r.anchor===anchor&&r.role===role);
const journal=(id,value,{error=false,ms=(id-1)*545}={})=>{
 const {anchor,role,method,params}=manifest.requests[id-1];
 return {id,anchor,role,method,params:structuredClone(params),startedAt:new Date(Date.UTC(2026,0,1)+ms).toISOString(),finishedAt:new Date(Date.UTC(2026,0,1)+ms).toISOString(),[error?'error':'result']:value};
};
const actual=k=>JSON.parse(gunzipSync(readFileSync(new URL('../../docs/evidence/base-2026-12-31-'+k+'-result.json.gz',import.meta.url))));
const rawByRole=(row,source)=>source.journal.find(x=>x.method==='eth_call'&&x.params[0].to.toLowerCase()===row.params[0].to&&x.params[0].data.toLowerCase()===row.params[0].data);
test('exact immutable 63-request hypothetical schedule, ordered fixed selectors and only eight targets',()=>{
 const m=manifest,requests=m.requests;
 assert.ok(Object.isFrozen(m)&&Object.isFrozen(requests)&&Object.isFrozen(requests[31].params[1])&&Object.isFrozen(m.runtimePins));
 assert.equal(buildAeroFirstCrossPoolStateManifest(),m);
 assert.match(digestAeroFirstCrossPoolStateManifest(),/^[a-f0-9]{64}$/);
 assert.equal(m.status,'offline_proposal_not_authorized');
 assert.deepEqual(m.window,{startUtc:null,endUtc:null,kind:'placeholder_not_authority'});
 assert.equal(m.modeledComputeUnits,1492);
 assert.equal(requests.length,63);assert.deepEqual(requests.map(r=>r.id),Array.from({length:63},(_,i)=>i+1));
 assert.deepEqual([1,2,3,62,63].map(i=>[requests[i-1].method,requests[i-1].anchor,requests[i-1].role]),[['eth_chainId',null,'chain'],['eth_getBlockByNumber','P','pre_header'],['eth_getBlockByNumber','E','pre_header'],['eth_getBlockByNumber','P','post_header'],['eth_getBlockByNumber','E','post_header']]);
 const p=requests.slice(3,32),e=requests.slice(32,61);
 assert.deepEqual(p.map(r=>r.role),['runtime_BF','runtime_BI','runtime_B','runtime_CF','runtime_CI','runtime_C','runtime_T0','runtime_T1','t0_decimals','t1_decimals','basic_implementation','basic_lookup','basic_factory_membership','basic_factory','basic_type','basic_metadata','basic_reserves','cl_implementation','cl_lookup','cl_factory_membership','cl_factory','cl_token0','cl_token1','cl_tick_spacing','cl_default_hook','cl_raw_hook_override','cl_resolved_hook','cl_slot0','cl_liquidity']);
 assert.deepEqual(p.map(r=>r.role),e.map(r=>r.role));
 assert.equal(p.filter(r=>r.method==='eth_getCode').length,8);
 assert.equal(p.filter(r=>r.method==='eth_call').length,21);
 const addresses=new Set(Object.values(m.runtimePins).map(r=>r.address));
 assert.equal(addresses.size,8);
 for(const r of [...p,...e]){
  assert.deepEqual(r.params[1],{blockHash:m.anchors[r.anchor].hash,requireCanonical:true});
  if(r.method==='eth_getCode')assert.ok(addresses.has(r.params[0]));
  else{assert.ok(addresses.has(r.params[0].to));assert.deepEqual(Object.keys(r.params[0]).sort(),['data','to']);assert.equal(r.params[0].data.slice(0,10),r.expected.selector);}
 }
 assert.equal(by('cl_lookup').expected.function,'getPool(address,address,int24)');
 assert.equal(by('cl_lookup').params[0].data,'0x28af8d0b'+coder.encode(['address','address','int24'],[m.runtimePins.T0.address,m.runtimePins.T1.address,100]).slice(2));
 assert.equal(by('basic_lookup').params[0].data,'0x531aa03e'+coder.encode(['address','address'],[m.runtimePins.T0.address,m.runtimePins.T1.address]).slice(2));
 assert.equal(m.hookAddressIsNotRequestTarget,true);assert.ok(!addresses.has(m.comparisonHookAddress));
 assert.deepEqual(m.selectedEvents.map(r=>[r.blockNumber,r.transactionIndex,r.logIndex]),[['77556266','2','6'],['77556267','5','15'],['77556267','9','31'],['77556267','14','48']]);
 assert.equal(m.lastEventCLTuple.sqrtPriceX96,'52212721024805382867935');
});
test('isolated fixed code and call decoders reproduce actual prior endpoint bytes, not any new-anchor observation',()=>{
 const registry=actual('aero-token-registry'),identity=actual('aero-token-pool-identity'),basic=actual('aero-token-basic-fee-aware'),cl=actual('aero-active-cl-state');
 for(const [alias,p] of Object.entries(manifest.runtimePins)){
  const r=(p.archive==='identity'?identity:registry).journal.find(r=>r.id===p.originId);
  const result=inspectOfflineCrossPoolReadResponse(by('runtime_'+alias).id,r.result);
  assert.equal(result.fixtureInspectionOnly,true);assert.equal(result.value.sha256,p.sha256);assert.equal(result.value.keccak,p.keccak);
 }
 let counts=0;
 for(const row of manifest.requests.slice(11,32)){
  const r=[registry,identity,basic,cl].map(s=>rawByRole(row,s)).find(Boolean);
  assert.ok(r,row.role+' archived getter missing');
  const inspected=inspectOfflineCrossPoolReadResponse(row.id,r.result);
  assert.equal(inspected.fixtureInspectionOnly,true);
  assert.equal(inspected.actualNewStateObserved,false);
  counts++;
 }
 assert.equal(counts,21);
});
test('fixed isolated decoder rejects dirty bool/signed/address padding, wrong binding, slot0 invalid and changed code',()=>{
 const inspect=(role,raw)=>inspectOfflineCrossPoolReadResponse(by(role).id,raw);
 assert.throws(()=>inspect('basic_factory_membership',coder.encode(['uint256'],[2])),/abi_noncanonical/);
 assert.throws(()=>inspect('cl_tick_spacing','0x'+'ff'.repeat(29)+'000064'),/abi_noncanonical/);
 assert.throws(()=>inspect('basic_factory','0x'+'ff'.repeat(12)+manifest.runtimePins.BF.address.slice(2)),/abi_noncanonical/);
 assert.throws(()=>inspect('t0_decimals',coder.encode(['uint8'],[6])),/getter_binding/);
 assert.throws(()=>inspect('t0_decimals','0x00'),/abi_length/);
 assert.throws(()=>inspect('cl_slot0',coder.encode(['uint160','int24','uint16','uint16','uint16','bool'],[2n**96n,0,0,1,1,false])),/slot0_invalid/);
 assert.throws(()=>inspect('cl_slot0',coder.encode(['uint160','int24','uint16','uint16','uint16','bool'],[2n**96n,4,0,1,1,true])),/slot0_invalid/);
 assert.throws(()=>inspect('runtime_B','0x'+'00'.repeat(45)),/runtime_digest/);
 assert.throws(()=>inspectOfflineCrossPoolReadResponse(2,{}),/unsupported_isolated_read/);
 assert.equal(inspect('cl_liquidity',coder.encode(['uint128'],[0])).value[0],'0'); // shape valid, fixture only
});
test('partial supplied journal fails closed and rejects foreign scope, unavailable header or unrecognized error body',()=>{
 const r=rows=>replayAeroFirstCrossPoolStateJournal(manifest,rows);
 const empty=r([]);assert.equal(empty.failure.reason,'fixed_acquisition_incomplete');assert.equal(empty.failure.id,1);
 const one=r([journal(1,'0x2105')]);assert.equal(one.validatedRows,1);assert.equal(one.failure.id,2);assert.equal(one.failure.reason,'fixed_acquisition_incomplete');assert.equal(one.projection,null);
 assert.equal(r([journal(1,'0x1')]).failure.reason,'wrong_chain');
 assert.equal(r([journal(1,'0x2105'),journal(2,'canonical_form_rejected',{error:true})]).failure.reason,'canonical_form_rejected');
 const untrusted=r([journal(1,'https://example.invalid/sensitive',{error:true})]);assert.equal(untrusted.failure.reason,'unrecognized_error_code');assert.ok(!JSON.stringify(untrusted).includes('sensitive'));
 const last=actual('aero-token-pool-identity').journal.find(j=>j.method==='eth_getBlockByNumber').result;
 const foreign=r([journal(1,'0x2105'),journal(2,last)]);assert.equal(foreign.failure.reason,'header_binding');
 const relabeled={...last,hash:manifest.anchors.P.hash,number:manifest.anchors.P.numberHex};
 assert.equal(r([journal(1,'0x2105'),journal(2,relabeled)]).failure.reason,'header_reconstruction');
 assert.equal(r([journal(1,'0x2105'),journal(2,last,{ms:1})]).failure.reason,'journal_timing');
 const drift=journal(1,'0x2105');drift.params=['latest'];assert.equal(r([drift]).failure.reason,'journal_scope');
 assert.throws(()=>replayAeroFirstCrossPoolStateJournal({...manifest,ownerApproved:true},[]),/manifest_mismatch/);
 const suffix=r([journal(1,'0x1'),journal(2,last)]);assert.equal(suffix.failure.reason,'wrong_chain');assert.equal(suffix.trailingRowsAfterTerminalFailure,1);
 for(const q of [empty,one,foreign,suffix]){assert.equal(q.actualOriginProven,false);assert.equal(q.canonicalRecheckMatched,false);assert.equal(q.projection,null);assert.equal(q.networkAuthorized,false);assert.equal(q.profitDetermined,false);}
});
test('caller-supplied manifest and journal require bounded plain JSON data before serialization',()=>{
 let invoked=0;
 const badManifest=structuredClone(manifest);Object.defineProperty(badManifest,'extra',{enumerable:true,get(){invoked++;return 1}});
 assert.throws(()=>replayAeroFirstCrossPoolStateJournal(badManifest,[]),/manifest_json_data/);
 const hidden=journal(1,'0x2105');Object.defineProperty(hidden,'hidden',{value:1});
 assert.throws(()=>replayAeroFirstCrossPoolStateJournal(manifest,[hidden]),/journal_json_data/);
 const hooked=journal(1,'0x2105');hooked.toJSON=()=>{invoked++;return {}};
 assert.throws(()=>replayAeroFirstCrossPoolStateJournal(manifest,[hooked]),/journal_json_data/);
 const accessor=journal(1,'0x2105');Object.defineProperty(accessor,'result',{enumerable:true,get(){invoked++;return '0x2105'}});
 assert.throws(()=>replayAeroFirstCrossPoolStateJournal(manifest,[accessor]),/journal_json_data/);
 const symbol=journal(1,'0x2105');symbol[Symbol('hidden')]=1;
 assert.throws(()=>replayAeroFirstCrossPoolStateJournal(manifest,[symbol]),/journal_json_data/);
 const proxy=new Proxy(journal(1,'0x2105'),{ownKeys(){invoked++;return []}});
 assert.throws(()=>replayAeroFirstCrossPoolStateJournal(manifest,[proxy]),/journal_json_data/);
 const hole=Array(1);assert.throws(()=>replayAeroFirstCrossPoolStateJournal(manifest,hole),/journal_json_data/);
 const extra=[journal(1,'0x2105')];extra.extra=1;assert.throws(()=>replayAeroFirstCrossPoolStateJournal(manifest,extra),/journal_json_data/);
 assert.throws(()=>replayAeroFirstCrossPoolStateJournal(manifest,[journal(1,-0)]),/journal_json_data/);
 assert.throws(()=>replayAeroFirstCrossPoolStateJournal(manifest,[journal(1,{a:{b:undefined}})]),/journal_json_data/);
 assert.equal(invoked,0);
 assert.throws(()=>inspectOfflineCrossPoolReadResponse({valueOf(){invoked++;return 4}},'0x00'),/unsupported_isolated_read/);
 assert.equal(invoked,0);
});

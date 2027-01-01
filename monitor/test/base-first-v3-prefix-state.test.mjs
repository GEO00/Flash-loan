import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {AbiCoder, id} from 'ethers';
import {buildManifest,bytes,sha,verifyPrior,normalizeJournalEntry,classifyRpcEnvelope,projectJournal,replay,nextRequest,PREFIX,START} from '../base-first-v3-prefix-state.mjs';
const ABI=AbiCoder.defaultAbiCoder(),enc=(types,v)=>ABI.encode(types,v),base=Date.parse(START)+1000;
const at=i=>new Date(base+i*1250).toISOString();
const m=buildManifest(),prior=verifyPrior(),x=prior.conditional;
const make=()=>m.requests.map((s,i)=>{
 const a=s.anchor,c=x.conditionalTwoStepBothModes;
 let result;
 if(s.kind==='chain')result='0x2105';
 else if(s.kind==='header')result=prior.headers[a];
 else if(s.kind==='slot0')result=enc(['uint160','int24','uint16','uint16','uint16','uint8','bool'],[a==='parent'?c.start.min:x.observedEndPrice,a==='parent'?x.conditionalContinuousExactOutput.startingTick:x.observedEndTick,0,1,1,0,true]);
 else if(s.kind==='liquidity')result=enc(['uint128'],[x.observedLiquidity]);
 else if(s.kind==='bitmap')result=enc(['uint256'],[0]);
 else result=enc(['uint128','int128','uint256','uint256','int56','uint160','uint32','bool'],[0,0,0,0,0,0,0,false]);
 return normalizeJournalEntry(s,{kind:'result',result},at(i),at(i));
});
const project=j=>projectJournal(j,{fixture:true,startedAt:at(0),finishedAt:j.at(-1)?.finishedAt??at(0)});
const mutate=(role,result)=>{const j=make();j.find(r=>r.role===role).result=result;return j};
test('exact frozen approved manifest 19 immutable read-only origins with signed selectors and both canonical hashes',()=>{
 assert.deepEqual(bytes(m),readFileSync(new URL('../../docs/evidence/'+PREFIX+'manifest.json',import.meta.url)));
 assert.equal(m.requests.length,19);assert.equal(m.requests.filter(r=>r.method==='eth_call').length,14);
 assert.deepEqual(m.requests.map(r=>r.id),Array.from({length:19},(_,i)=>i+1));
 for(const [a,b] of Object.entries(m.anchors)){
  const rs=m.requests.filter(r=>r.anchor===a);
  assert.equal(rs.length,9);
  for(const r of rs.filter(r=>r.method==='eth_call')){
   assert.deepEqual(r.params[1],{blockHash:b.hash,requireCanonical:true});assert.equal(r.params[0].to,m.pool);
   const signature=r.kind==='bitmap'?'tickBitmap(int16)':r.kind==='tick'?'ticks(int24)':r.kind+'()';
   assert.equal(r.params[0].data.slice(0,10),id(signature).slice(0,10));
   if(r.kind==='bitmap')assert.equal(ABI.decode(['int16'],'0x'+r.params[0].data.slice(10))[0],BigInt(r.word));
   if(r.kind==='tick')assert.equal(ABI.decode(['int24'],'0x'+r.params[0].data.slice(10))[0],BigInt(r.tick));
  }
 }
 assert.equal(prior.target.logIndex,84);assert.equal(prior.target.transactionHash,m.transactionHash);
});
test('fixture exact branch compatibility requires both endpoints and remains strictly nonexecution',()=>{
 const j=make(),a=project(j);assert.equal(a.failure,null);assert.equal(a.fixture,true);
 assert.equal(a.projection.conditionalTwoStepBranch.branchEndpointCompatible,true);
 assert.equal(a.projection.actualHistoricalEndpointGetterEvidence,false);assert.equal(a.projection.fixtureGetterValues,true);
 assert.deepEqual(a.projection.anchors.parent.ticks.map(t=>[t.word,t.bit]),[[-119,254],[-119,255],[-118,0]]);
 assert.deepEqual(replay(a),a);assert.equal(a.manifestSHA256,sha(bytes(m)));
 for(const k of ['transactionPrestateVerified','fullStateVerified','profitDetermined','candidateEligible','executable','storageProofVerified'])assert.equal(a.projection[k],false);
});
test('changed state, initialized tick, changed unrelated bitmap bit withhold conditional branch; contradictions fail closed',()=>{
 const price=BigInt(x.conditionalTwoStepBothModes.start.min)-100n;
 const j=mutate('parent_slot0',enc(['uint160','int24','uint16','uint16','uint16','uint8','bool'],[price,x.conditionalContinuousExactOutput.startingTick,0,1,1,0,true]));
 assert.equal(project(j).projection.conditionalTwoStepBranch.branchEndpointCompatible,false);
 const other=mutate('parent_bitmap_-119',enc(['uint256'],[1]));assert.equal(project(other).projection.conditionalTwoStepBranch.branchEndpointCompatible,false);
 const b=1n<<254n,init=mutate('parent_bitmap_-119',enc(['uint256'],[b]));
 assert.equal(project(init).failure,'endpoint_reconciliation_failed');
 init.find(r=>r.role==='parent_tick_-302100').result=enc(['uint128','int128','uint256','uint256','int56','uint160','uint32','bool'],[1,1,0,0,0,0,0,true]);
 assert.equal(project(init).projection.conditionalTwoStepBranch.branchEndpointCompatible,false);
});
test('partial, altered header/params/time or malformed ABI cannot advance; provider errors are safely redacted',()=>{
 const j=make(),partial=j.slice(0,4);assert.deepEqual(nextRequest(partial,at(0),at(4)),m.requests[4]);assert.equal(project(partial).projection,null);
 const badHeader=structuredClone(j[1]);badHeader.result.timestamp='0x1';const q=[j[0],badHeader];
 assert.equal(nextRequest(q,at(0),at(2)),null);assert.equal(project(q).failure,'invalid_header_result');
 const invalidFee=mutate('parent_slot0',enc(['uint160','int24','uint16','uint16','uint16','uint8','bool'],[x.conditionalTwoStepBothModes.start.min,x.conditionalContinuousExactOutput.startingTick,0,1,1,3,true])).slice(0,4);assert.equal(project(invalidFee).failure,'invalid_slot0_result');
 const invalidTick=mutate('parent_tick_-302100',enc(['uint128','int128','uint256','uint256','int56','uint160','uint32','bool'],[0,0,1,0,0,0,0,false])).slice(0,8);assert.equal(project(invalidTick).failure,'invalid_tick_result');
 const bad=mutate('parent_slot0','0x00').slice(0,4);assert.equal(nextRequest(bad,at(0),at(4)),null);assert.equal(project(bad).failure,'invalid_slot0_result');
 const wrong=structuredClone(j.slice(0,4));wrong[3].params[1].requireCanonical=false;assert.throws(()=>project(wrong));
 assert.throws(()=>nextRequest(j.slice(0,1),at(0),at(0)));
 const resp=classifyRpcEnvelope({id:4,jsonrpc:'2.0',error:{code:-32602,message:'unsupported'}},m.requests[3]);
 const er=normalizeJournalEntry(m.requests[3],resp,at(3),at(3));assert.equal(er.error,'provider_rpc_error');assert.ok(!('rpcError' in er));
 assert.equal(project([...j.slice(0,3),er]).status,'partial_withheld');assert.equal(nextRequest([...j.slice(0,3),er],at(0),at(4)),null);
});

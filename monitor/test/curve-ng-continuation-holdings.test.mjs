import test from 'node:test';import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from 'node:fs';import {tmpdir} from 'node:os';import {join} from 'node:path';
import {gunzipSync,gzipSync} from 'node:zlib';import {createHash} from 'node:crypto';import {Interface} from 'ethers';
import {declaration as plan,declarationBytes as planBytes,validateJournal} from '../curve-ng-continuation-holdings.mjs';
import {declaration,declarationBytes,acquire,transport,replayEvidence,readVerifiedEvidence} from '../curve-ng-continuation-holdings-runner.mjs';
const p=plan(),d=declaration(),dir=new URL('../../docs/evidence/',import.meta.url),sha=b=>createHash('sha256').update(b).digest('hex');
const b=JSON.parse(gunzipSync(readFileSync(new URL('base-2026-12-31-curve-ng-stage-b2-result.json.gz',dir))));
const abi=new Interface(['function balanceOf(address) view returns(uint256)']);
const req=i=>({jsonrpc:'2.0',id:i+1,method:d.schedule[i].method,params:structuredClone(d.schedule[i].params)});
const holding=[['0','10000000'],['9999999','10000000'],['10000000','10000000'],['10000001','10000002'],['1000000000','0'],['0','0'],['10000000','10000000000'],['999999999999999999999999','10000000']];
const result=s=>s.role==='holding'?abi.encodeFunctionResult('balanceOf',[holding[s.index-4][p.tokens.findIndex(t=>t.address===s.token)]]):
 b.journal.find(r=>r.method===s.method&&JSON.stringify(r.params)===JSON.stringify(s.params)).result;
const clock=()=>{let ms=1700000000000;return {now:()=>ms,wait:async t=>{ms+=t;}}};
test('immutable 23 read holdings schedule targets only two known token contracts and all 8 fixed lookup parameters',()=>{
 const pf=readFileSync(new URL('base-2026-12-31-curve-ng-continuation-holdings-declaration.json',dir)),rf=readFileSync(new URL('base-2026-12-31-curve-ng-continuation-holdings-runner-declaration.json',dir));
 assert.ok(pf.equals(planBytes()));assert.equal(sha(pf),'8900848ae134ab0bd43e4a3fbee6c406d65968a20fb89a74ac06bcd3c65f4ab3');assert.ok(rf.equals(declarationBytes()));assert.equal(sha(rf),'cd83088c5a4a57bd11b86e91359bb93d91eb0c70d269c46f3eeaf23a053d7254');
 assert.equal(p.schedule.length,23);assert.equal(p.slots.length,8);assert.equal(p.schedule.filter(s=>s.role==='holding').length,16);
 for(const s of p.schedule.filter(s=>s.method==='eth_call'||s.method==='eth_getCode')){
  assert.ok(p.tokens.some(t=>t.address.toLowerCase()===(s.method==='eth_call'?s.params[0].to:s.params[0]).toLowerCase()));
  assert.equal(s.params[1],p.head.hash);
  if(s.role==='holding')assert.equal(abi.decodeFunctionData('balanceOf',s.params[0].data)[0].toLowerCase(),p.slots[s.index-4].poolAddress);
 }
 assert.equal(p.reservesVerified,false);assert.equal(p.registryMembershipVerified,false);assert.equal(p.networkAllowed,false);
});
test('synthetic fixture holdings retain zeros and threshold classification without inferred liquidity, gzip replay exact',async()=>{
 const j=[],r=await acquire(async q=>({result:result(p.schedule[q.id-1])}),{...clock(),onJournal:x=>j.push(x)});
 assert.equal(r.sourceType,'synthetic_transport_fixture');assert.equal(r.status,'observed_token_holdings_only');assert.equal(r.requests,23);
 assert.deepEqual(r.projection.rows.map(x=>x.holdings.map(h=>h.units)),holding);
 assert.deepEqual(r.projection.coverage,{plannedAddresses:8,plannedHoldingReads:16,observedAddresses:8,minimumHoldingsMet:4,belowMinimum:4,withheld:0});
 assert.deepEqual(r.projection.rows.map(x=>x.resourceTriage),holding.map(x=>x.every(v=>BigInt(v)>=10000000n)?'minimum_holdings_met_requires_identity_review':'below_minimum_nominal_holding_threshold'));
 assert.equal(r.projection.reservesVerified,false);assert.equal(r.projection.usableLiquidityInferred,false);assert.equal(r.executable,false);assert.deepEqual(replayEvidence(r,j),r);
 const t=mkdtempSync(join(tmpdir(),'curve-holdings-fixture-'));
 try{const rb=Buffer.from(JSON.stringify(r,null,2)+'\n'),jb=Buffer.from(j.map(x=>JSON.stringify(x)+'\n').join('')),rz=gzipSync(rb),jz=gzipSync(jb),rp=join(t,'r.gz'),jp=join(t,'j.gz');
  writeFileSync(rp,rz);writeFileSync(jp,jz);assert.deepEqual(readVerifiedEvidence(rp,sha(rz),jp,sha(jz),sha(rb),sha(jb)),r);
  assert.throws(()=>readVerifiedEvidence(rp,sha(rz),jp,sha(jz),sha(rb),'0'.repeat(64)),/raw_digest/);
 }finally{rmSync(t,{recursive:true,force:true});}
});
test('strict fake transport scope, runtime, precision, missing header and failed holding read remain withheld',async()=>{
 let calls=0;const endpoint='https://base-mainnet.g.alchemy.com/v2/OFFLINE_TEST_KEY',rpc=transport(endpoint,{fetchFn:async(_,o)=>{
  calls++;const q=JSON.parse(o.body);assert.deepEqual(q,req(calls-1));return new Response(JSON.stringify({jsonrpc:'2.0',id:q.id,result:result(p.schedule[q.id-1])}));}});
 const forged=req(0);forged.method='eth_getLogs';await assert.rejects(rpc(forged),/request_scope/);assert.equal(calls,0);
 const r=await acquire(rpc,clock());assert.equal(calls,23);assert.equal(r.requests,23);await assert.rejects(rpc(req(22)),/request_scope/);
 await assert.rejects(acquire(async()=>{throw Error('not permitted');},{fixture:false}),/not_authorized/);
 let j=structuredClone(r.journal);j[2].result='0x01';assert.equal(validateJournal(j.slice(0,3)).failure,'token_runtime_changed');
 j=structuredClone(r.journal);j[3].result=abi.encodeFunctionResult('balanceOf',[18]);assert.equal(validateJournal(j.slice(0,4)).failure,'precision_changed');
 j=structuredClone(r.journal);j[6].params[0].to=p.slots[0].poolAddress;assert.throws(()=>validateJournal(j),/receipt_scope/);
 j=structuredClone(r.journal);j[22].result={...j[22].result,hash:'0x'+'f'.repeat(64)};let x=validateJournal(j);assert.equal(x.coverage.observedAddresses,0);assert.equal(x.coverage.withheld,8);assert.equal(x.coverage.minimumHoldingsMet,0);
 j=structuredClone(r.journal);delete j[7].result;j[7].error='provider_rpc_error';x=validateJournal(j.slice(0,8));assert.equal(x.failure,'provider_rpc_error');assert.equal(x.rows[0].holdings[1].units,null);assert.equal(x.coverage.observedAddresses,0);
 assert.throws(()=>validateJournal(j),/receipt_after_failure/);
});

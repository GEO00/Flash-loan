import test from 'node:test';
import assert from 'node:assert/strict';
import {buildManifest,bytes,sha,observe,replay,verifyPrior,validateIdentityResult,START,END} from '../base-parent-usdc-identity.mjs';
import {mockTransport,validateIdentityScope} from '../base-parent-usdc-identity-runner.mjs';
const m=buildManifest(),h=verifyPrior().header,word='0x'+'0'.repeat(24)+m.implementation.slice(2);
const admin='0x'+'0'.repeat(24)+'1'.repeat(40);
function fake(values,overrides={}){
 let time=Date.parse(START)+1;const calls=[];
 return {calls,opts:{m,approvedSHA:sha(bytes(m)),now:()=>time,wait:async ms=>{time+=ms},...overrides},rpc:async r=>{calls.push(r);return {kind:'result',result:values[r.id-1]}}};
}
test('fixed 6-origin canonical parent plan, historical proxy prior, exact static pins',()=>{
 assert.equal(m.requests.length,6);assert.equal(m.requests[4].params[0],m.implementation);assert.equal(m.parentProxyRuntimeVerifiedFromPriorArchive,true);
 for(const r of m.requests.slice(2,5))assert.deepEqual(r.params.at(-1),{blockHash:m.parent.hash,requireCanonical:true});
 assert.equal(m.executable,false);assert.equal(m.tokenTransferBehaviorVerified,false);
 assert.equal(m.legacySlots.implementation,'0x7050c9e0f4ca769c69bd3a8ef740bc37934f8e2c036e5a723fd8ee048ed3f8c3');
 assert.equal(validateIdentityScope(m),true);const x=structuredClone(m);x.requests[4].params[0]='0x'+'a'.repeat(40);assert.equal(validateIdentityScope(x),false);
});
test('mismatched implementation retained raw and terminates before arbitrary code or admin reads',async()=>{
 const f=fake(['0x2105',h,admin]);const a=await observe(f.rpc,f.opts);
 assert.equal(a.requests,3);assert.equal(a.failure.reason,'implementation_slot_mismatch');assert.equal(a.journal[2].result,admin);assert.equal(a.projection.projectionRows,null);assert.deepEqual(replay(a),a);
 const x=structuredClone(a);x.journal[2].result=word;assert.throws(()=>replay(x));
});
test('valid exact implementation and admin, malformed runtime stops without final header or projection',async()=>{
 const f=fake(['0x2105',h,word,admin,'0x01']);const a=await observe(f.rpc,f.opts);
 assert.equal(a.requests,5);assert.equal(a.failure.reason,'runtime_mismatch');assert.equal(a.projection.projectionRows,null);
 assert.equal(validateIdentityResult(3,word).implementation,m.implementation);assert.equal(validateIdentityResult(4,admin).admin,'0x'+'1'.repeat(40));
 assert.throws(()=>validateIdentityResult(4,'0x'+'0'.repeat(64)),/admin_slot_invalid/);
 assert.deepEqual(replay(a),a);assert.equal(a.executable,false);assert.equal(a.tokenBalancesVerified,false);
});
test('invalid prior header, expired and changed approval withhold origins',async()=>{
 const bad={...h,number:'0x1'};let f=fake(['0x2105',bad]);let a=await observe(f.rpc,f.opts);assert.equal(a.failure.reason,'header_identity_mismatch');assert.equal(a.requests,2);
 f=fake([],{now:()=>Date.parse(END)});await assert.rejects(observe(f.rpc,f.opts),/start_window_closed/);assert.equal(f.calls.length,0);
 f=fake([],{approvedSHA:'x'});await assert.rejects(observe(f.rpc,f.opts),/manifest_scope/);assert.equal(f.calls.length,0);
});
test('independent transport rejects altered scope and never advances after mismatched implementation',async()=>{
 let t=Date.parse(START)+1,seen=[];
 const fetcher=async (_url,opts)=>{const r=JSON.parse(opts.body);seen.push(r);return new Response(JSON.stringify({jsonrpc:'2.0',id:r.id,result:['0x2105',h,admin][r.id-1]}));};
 const rpc=mockTransport('https://base-mainnet.g.alchemy.com/v2/fixtureKeyReadOnly',m,{fetcher,now:()=>t});
 const req=i=>{const r=m.requests[i-1];return {jsonrpc:'2.0',id:r.id,method:r.method,params:r.params};};
 await rpc(req(1));t+=1200;await rpc(req(2));t+=1200;await rpc(req(3));t+=1200;await assert.rejects(rpc(req(4)),/fixed_scope_refused/);assert.equal(seen.length,3);
});

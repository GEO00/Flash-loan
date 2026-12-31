import test from 'node:test';
import assert from 'node:assert/strict';
import {EventEmitter} from 'node:events';
import {fixture,replayArchive} from '../v3-dual-subscription.mjs';
const hh=n=>'0x'+n.toString(16).padStart(64,'0');
class Fake extends EventEmitter{
 constructor({gap=false}={}){super();this.gap=gap;queueMicrotask(()=>this.emit('open'));}
 emitMessage(m){queueMicrotask(()=>this.emit('message',Buffer.from(JSON.stringify({jsonrpc:'2.0',...m}))));}
 send(x){const m=JSON.parse(x);if(m.id===1)this.emitMessage({id:1,result:'0x2105'});
 if(m.id===2)this.emitMessage({id:2,result:'0xa'});
 if(m.id===3){this.emitMessage({id:3,result:'0xb'});for(let i=1;i<=6;i++){const n=this.gap&&i===2?3:i;this.emitMessage({method:'eth_subscription',params:{subscription:'0xa',result:{hash:hh(n+1),parentHash:hh(n),number:'0x'+n.toString(16),timestamp:'0x1'}}});}
 this.emitMessage({method:'eth_subscription',params:{subscription:'0xb',result:{address:'0x72ab388e2e2f6facef59e3c3fa2c4e29011c2d38',blockHash:hh(2),blockNumber:'0x1',transactionHash:hh(999),logIndex:'0x0',transactionIndex:'0x0',removed:false,topics:[],data:'0x'}}});}
 if(m.id>=4)this.emitMessage({id:m.id,result:true});} terminate(){}
}
test('fixture captures six contiguous selected heads, late log, exact controls and raw journal replay',async()=>{const a=await fixture(()=>new Fake());assert.equal(a.status,'observed');assert.equal(a.sourceType,'synthetic_transport_fixture');assert.equal(a.projection.selected.length,6);assert.equal(a.projection.requests,5);assert.equal(a.projection.selected[0].observedLogCount,1);assert.equal(a.projection.logs[0].duringTeardown,true);assert.equal(a.projection.selected[0].headerBloom.status,'unavailable');assert.deepEqual(replayArchive(a),a.projection);assert.equal(a.projection.providerLogCompletenessProven,false);});
test('gap ends selection without cherry picking, notifications retained during teardown',async()=>{const a=await fixture(()=>new Fake({gap:true}));assert.equal(a.status,'partial_or_unavailable');assert.equal(a.projection.selected.length,1);assert.equal(a.projection.continuityBreak,'gap');assert.equal(a.projection.bothUnsubscribed,true);assert.deepEqual(replayArchive(a),a.projection);});
test('mutated projection, request scope, receipt time and declaration rejected',async()=>{const a=await fixture(()=>new Fake());for(const mutate of [r=>r.projection.selected.pop(),r=>r.journal[0].raw='{"jsonrpc":"2.0","id":1,"method":"eth_call","params":[]}',r=>r.journal[0].elapsedMs=-1,r=>r.declaration.addresses.pop()]){const b=structuredClone(a);mutate(b);assert.throws(()=>replayArchive(b));}});
test('immutable actual dual-stream receipt replays six selected heads and twelve notifications',async()=>{
 const {readArchive}=await import('../v3-dual-subscription.mjs');
 const url=new URL('../../docs/evidence/base-2026-12-31-v3-dual-subscription-result.json',import.meta.url);
 const a=readArchive(url,'8b41b35a0565fa413fdb64c4eee6e9f3079a5939e8c3f42253812994fac4b778');
 assert.equal(a.sourceType,'actual_dedicated_subscription');assert.equal(a.status,'observed');assert.equal(a.projection.bothUnsubscribed,true);
 assert.deepEqual(a.projection.selected.map(h=>[h.number,h.observedLogCount]),[['77474370',0],['77474371',3],['77474372',0],['77474373',3],['77474374',2],['77474375',4]]);
 assert.equal(a.projection.selected.filter(h=>h.headerBloom.headerHashReconstructed).length,6);
 assert.equal(a.projection.logs.filter(l=>l.duringTeardown).length,4);assert.equal(a.projection.logs.filter(l=>l.duplicate||l.removed).length,0);
 assert.equal(a.projection.selected.some(h=>h.bloomContradiction),false);assert.equal(a.executable,false);
 assert.throws(()=>readArchive(url,'0'.repeat(64)),/archive_digest_mismatch/);
});

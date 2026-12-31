import test from 'node:test';
import assert from 'node:assert/strict';
import {EventEmitter} from 'node:events';
import {readFileSync} from 'node:fs';
import {fixture,replayArchive,declaration} from '../cross-family-temporal-stream.mjs';
import {reconstructHeaderHash} from '../header-log-bloom.mjs';
const dual=JSON.parse(readFileSync(new URL('../../docs/evidence/base-2026-12-31-v3-dual-subscription-result.json',import.meta.url)));
const template=dual.journal.map(r=>JSON.parse(r.raw)).find(m=>m.params?.result?.parentHash).params.result;
const D=declaration();
const hh=n=>'0x'+n.toString(16).padStart(64,'0');
class Fake extends EventEmitter{
 constructor({remove=false,gap=false}={}){super();this.remove=remove;this.gap=gap;queueMicrotask(()=>this.emit('open'));}
 msg(m){queueMicrotask(()=>this.emit('message',Buffer.from(JSON.stringify({jsonrpc:'2.0',...m}))));}
 send(x){const m=JSON.parse(x);if(m.id===1)this.msg({id:1,result:'0x2105'});
 if(m.id===2)this.msg({id:2,result:'0xa'});
 if(m.id===3){assert.deepEqual(m.params,['logs',{address:D.addresses}]);this.msg({id:3,result:'0xb'});let parent=hh(501),firstLog;
  for(let i=0;i<10;i++){const h={...template,number:'0x'+(1000+i+(this.gap&&i>1?1:0)).toString(16),parentHash:parent,logsBloom:'0x'+'f'.repeat(512)};h.hash=reconstructHeaderHash(h);parent=h.hash;
   this.msg({method:'eth_subscription',params:{subscription:'0xa',result:h}});
   if([2,4,8].includes(i)){const l={address:D.addresses[i%5],blockHash:h.hash,blockNumber:h.number,transactionHash:hh(2000+i),logIndex:'0x0',transactionIndex:'0x0',removed:false,topics:[],data:'0x'};firstLog??=l;this.msg({method:'eth_subscription',params:{subscription:'0xb',result:l}});}
  }
  if(this.remove)this.msg({method:'eth_subscription',params:{subscription:'0xb',result:{...firstLog,removed:true}}});
 }
 if(m.id>=4)this.msg({id:m.id,result:true});}
 terminate(){}
}
test('synthetic fixed stream captures 10 exact headers, 5 controls, picks first two nonempty chronological heads',async()=>{
 const a=await fixture(()=>new Fake());assert.equal(a.status,'observed');assert.equal(a.sourceType,'synthetic_transport_fixture');assert.equal(a.projection.requests,5);assert.equal(a.projection.selected.length,10);assert.equal(a.selection.status,'selected_two_historical_anchors');assert.deepEqual(a.selection.anchors.map(x=>x.head.number),['1002','1004']);await replayArchive(a);assert.equal(a.selection.providerLogCompletenessProven,false);
});
test('removal retains original two anchors but withholds; gap refuses selection',async()=>{
 const a=await fixture(()=>new Fake({remove:true}));assert.equal(a.selection.status,'partial_or_withheld');assert.equal(a.selection.anchors[0].status,'withheld_removed_log');assert.equal(a.selection.anchors[1].head.number,'1004');await replayArchive(a);
 const b=await fixture(()=>new Fake({gap:true}));assert.equal(b.selection.status,'withheld_continuity_break');await replayArchive(b);
});
test('raw journal or selected anchor tampering fails replay',async()=>{const a=await fixture(()=>new Fake());for(const mutate of [b=>b.journal[0].raw='{"jsonrpc":"2.0","id":1,"method":"eth_call","params":[]}',b=>b.selection.anchors.pop(),b=>b.projection.selected.pop()]){const b=structuredClone(a);mutate(b);await assert.rejects(replayArchive(b))}});
test('actual immutable five-pool stream replays earliest two nonempty heads, ten headers and six logs',async()=>{
 const {readArchive}=await import('../cross-family-temporal-stream.mjs');const {gunzipSync}=await import('node:zlib');const {createHash}=await import('node:crypto');
 const path=new URL('../../docs/evidence/base-2026-12-31-cross-family-temporal-stream-result.json.gz',import.meta.url),raw=gunzipSync(readFileSync(path),{maxOutputLength:180553});
 assert.equal(raw.length,180553);assert.equal(createHash('sha256').update(raw).digest('hex'),'70b271b9fac99ab3060847394cc94f01a69b24ab62934feef178acda1beb74f6');
 const a=await readArchive(path,'709a3275666f7573f057cd498277535992eee194554babea7b94688a5c4e3637');
 assert.equal(a.sourceType,'actual_dedicated_subscription');assert.equal(a.status,'observed');assert.equal(a.projection.bothUnsubscribed,true);assert.equal(a.projection.selected.length,10);assert.equal(a.projection.logs.length,6);assert.equal(a.projection.requests,5);
 assert.deepEqual(a.selection.anchors.map(x=>[x.head.number,x.observedUniquePositiveLogCount]),[['77486951',1],['77486952',3]]);
 assert(a.projection.headers.every(h=>h.headerBloom.headerHashReconstructed));assert(a.projection.logs.every(l=>!l.duplicate&&!l.removed));assert.equal(a.selection.providerLogCompletenessProven,false);assert.equal(a.executable,false);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeHead,analyzeHeadReceipts} from '../canonical-head-sample.mjs';
const h=n=>'0x'+n.toString(16).padStart(64,'0');
const header=(n,parent=n-1,hash=n)=>({number:'0x'+n.toString(16),hash:h(hash),parentHash:h(parent),timestamp:'0x64'});
const r=(n,t,parent=n-1,hash=n)=>({...normalizeHead(header(n,parent,hash)),elapsedMs:t,receivedWallMs:100000+t});
test('sample analyzes actual receipt order without equating block timestamp with network latency',()=>{
 const a=analyzeHeadReceipts([r(2,0),r(3,200),r(3,210),r(5,600),r(6,800,99),r(4,900)]);
 assert.equal(a.received,6);assert.equal(a.contiguous,1);assert.equal(a.duplicates,1);assert.equal(a.gaps,1);assert.equal(a.conflicts,1);assert.equal(a.reordered,1);
 assert.deepEqual(a.interArrivalMs,{min:10,p50:200,p95:390,max:390});
 assert.equal(a.oldQuoteEligibility,false);assert.equal(a.poolLogCompleteness,null);assert.equal(a.executable,false);
 assert.match(a.timestampLimit,/not a one-way/);
});
test('normalizer rejects missing, invalid or contradictory identity and times',()=>{
 for(const v of [null,{...header(2),number:'0x02'},{...header(2),parentHash:h(2)},{...header(2),timestamp:'0x0'},{...header(2),hash:'0xdead'}])assert.throws(()=>normalizeHead(v),/malformed_head/);
 assert.throws(()=>analyzeHeadReceipts([r(2,20),r(3,10)]),/nonmonotonic/);
 assert.throws(()=>analyzeHeadReceipts(Array(41).fill(r(2,0))),/invalid_sample_size/);
 assert.throws(()=>analyzeHeadReceipts([{...r(2,0),receivedWallMs:null}]),/invalid_receipt/);
 assert.equal(analyzeHeadReceipts([{...r(2,0),receivedWallMs:250000}]).staleOrFutureTimestamp,1);
 assert.equal(analyzeHeadReceipts([]).interArrivalMs,null);
});

test('actual 40-head Alchemy sample recomputes exact observed cadence and retains no proof of quote eligibility',async()=>{
 const {readFile}=await import('node:fs/promises');const {createHash}=await import('node:crypto');
 const b=await readFile(new URL('../../docs/evidence/base-2026-12-31-alchemy-head-sample.json',import.meta.url));
 assert.equal(createHash('sha256').update(b).digest('hex'),'b8386ae8fc8051d724384c54536699ff10172e6aea8ac531af3d4031b54f8075');
 const a=JSON.parse(b);assert.equal(a.status,'observed');assert.equal(a.chainId,8453);
 assert.equal(a.unsubscribed,true);assert.equal(a.reason,null);assert.equal(a.provider,'alchemy_base_mainnet_api_key');
 assert.deepEqual(a.declaration,{count:40,deadlineMs:30000,unsubscribeDeadlineMs:3000,retries:0});
 assert.equal(a.receipts[0].number,'77428676');assert.equal(a.receipts.at(-1).number,'77428715');
 assert.equal(a.analysis.contiguous,39);assert.equal(a.analysis.gaps,0);
 assert.deepEqual(analyzeHeadReceipts(a.receipts),a.analysis);
 assert.deepEqual(a.analysis.interArrivalMs,{min:56,p50:200,p95:234,max:304});
 assert.equal(a.executable,false);assert.equal(a.analysis.poolLogCompleteness,null);
});

test('fixed transport sends only chain identity, newHeads and unsubscribe; failure does not retry',async()=>{
 const {sampleHeads}=await import('../canonical-head-sample.mjs');
 const {EventEmitter}=await import('node:events');
 class Fake extends EventEmitter {
  constructor(bad=false){super();this.bad=bad;this.sent=[];this.readyState=1;queueMicrotask(()=>this.emit('open'));}
  emitMessage(m){this.emit('message',Buffer.from(JSON.stringify({jsonrpc:'2.0',...m}))); }
  send(b){
   const m=JSON.parse(b);this.sent.push(m);
   queueMicrotask(()=>{
    if(m.id===1)this.emitMessage({id:1,result:'0x2105'});
    else if(m.id===2){this.emitMessage({id:2,result:'0x123'});for(let n=2;n<=41;n++){
      const raw=this.bad&&n===4?{...header(n),hash:'invalid'}:{...header(n),timestamp:'0x'+Math.floor(Date.now()/1000).toString(16)};
      this.emitMessage({method:'eth_subscription',params:{subscription:'0x123',result:raw}});
    }}
    else if(m.id===3)this.emitMessage({id:3,result:true});
   });
  }
  terminate(){this.readyState=3;this.emit('close');}
 }
 for(const bad of [false,true]){
  let socket,created=0;
  const a=await sampleHeads('wss://base-mainnet.g.alchemy.com/v2/synthetic-test-key',{socketFactory:()=>{created++;return socket=new Fake(bad);}});
  assert.equal(created,1);assert.deepEqual(socket.sent.map(m=>[m.method,m.params]),[['eth_chainId',[]],['eth_subscribe',['newHeads']],['eth_unsubscribe',['0x123']]]);
  assert.equal(a.unsubscribed,true);assert.equal(a.receipts.length,bad?2:40);
  assert.equal(a.status,bad?'unavailable':'observed');assert.equal(a.reason,bad?'malformed_head':null);
  assert.equal(JSON.stringify(a).includes('synthetic-test-key'),false);
 }
 await assert.rejects(sampleHeads('wss://other.example/v2/nope',{socketFactory:()=>{throw Error('should not connect');}}),/dedicated_endpoint_required/);
});

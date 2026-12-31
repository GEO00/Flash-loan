import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {readFixedPath,classifyFreshness,sampleEventQuote} from '../event-quote-freshness.mjs';
const bytes=readFileSync(new URL('../../docs/evidence/base-2026-12-31-event-quote-result.json',import.meta.url));
const a=JSON.parse(bytes);
const sha=b=>createHash('sha256').update(b).digest('hex');
test('actual event-triggered quote receipts replay all exact-hash calls, prices and supersession',async()=>{
 assert.equal(sha(bytes),'3769b5622edbe02592c3cbfae4e44ac5ff3227b6be7bed2cc10481b59d02936d');
 assert.equal(a.declarationSHA256,'ce682eb4e87b81a05bce3f448be7efeb95f35c7283a66a95363959a311b9894d');
 assert.equal(a.status,'observed');assert.equal(a.chainId,8453);assert.equal(a.unsubscribed,true);assert.equal(a.requests,27);
 assert.equal(a.heads.length,9);assert.equal(a.attempts.length,3);assert.equal(a.journal.length,24);
 for(let i=1;i<a.heads.length;i++){const p=a.heads[i-1],h=a.heads[i];assert.equal(BigInt(h.number),BigInt(p.number)+1n);assert.equal(h.parentHash,p.hash);assert.ok(h.elapsedMs>=p.elapsedMs);}
 let prior=-1;
 for(const t of a.attempts){
  assert.deepEqual(t.head,a.heads.find(h=>h.elapsedMs>prior));prior=t.completedElapsedMs;
  let cursor=0;const rows=a.journal.filter(r=>r.attempt===t.index);
  assert.equal(rows.length,8);
  const quote=await readFixedPath(t.head,async(method,params)=>{
   const r=rows[cursor++];assert.equal(method,r.method);assert.deepEqual(params,r.params);
   assert.ok(r.finishedElapsedMs>=r.startedElapsedMs&&r.startedElapsedMs>=t.triggerElapsedMs&&r.finishedElapsedMs<=t.completedElapsedMs);
   if(method==='eth_call')assert.equal(params[1],t.head.hash);
   return structuredClone(r.result);
  });
  assert.equal(cursor,8);assert.deepEqual(quote,t.quote);
  assert.equal(quote.grossUsdcUnits,'-1126');assert.equal(quote.estimatedNetUsdcUnits,'-56126');
  assert.equal(t.durationMs,t.completedElapsedMs-t.triggerElapsedMs);
  const latest=a.heads.filter(h=>h.elapsedMs<=t.completedElapsedMs).at(-1);
  assert.equal(latest.number,t.latestHeadAtCompletion);
  assert.equal(classifyFreshness(t.head,latest,true,true),'superseded_by_observed_head');
  assert.equal(t.freshness,'superseded_by_observed_head');
 }
 assert.deepEqual(a.attempts.map(t=>t.durationMs),[535,484,484]);
});
test('unavailable or changed factory, malformed ABI, recheck mismatch cannot yield a quote',async()=>{
 const t=a.attempts[0],rows=a.journal.filter(r=>r.attempt===0);
 for(const [changed,newResult,exp] of [[0,'0x'+'0'.repeat(64),/registration_changed/],[2,'0x',/invalid_contract_result/],[7,{...rows[7].result,hash:'0x'+'f'.repeat(64)},/canonical_recheck_mismatch/],[7,{...rows[7].result,timestamp:'0x'+(BigInt(rows[7].result.timestamp)+1n).toString(16)},/canonical_recheck_mismatch/]]){
  let i=0;await assert.rejects(readFixedPath(t.head,async()=>{const n=i++;return n===changed?newResult:rows[n].result;}),exp);
  if(changed!==7)assert.equal(i,5);else assert.equal(i,8);
 }
 assert.equal(classifyFreshness(t.head,t.head,true,true),'same_latest_observed_head');
 assert.equal(classifyFreshness(t.head,t.head,true,false),'unavailable');
 assert.equal(classifyFreshness(t.head,t.head,false,true),'unavailable');
 await assert.rejects(sampleEventQuote('wss://unapproved.example/v2/fixture',{socketFactory:()=>{throw Error('must not connect');}}),/dedicated_endpoint_required/);
});

test('transport fixture keeps one path in flight, stops on provider error, unsubscribes; never sends transactions',async()=>{
 const {EventEmitter}=await import('node:events');
 // Use contiguous synthetic identities for this transport-only fixture,
 // reusing the actual fixed-path ABI bytes on each selected head.
 const fixtureEpoch=Math.floor(Date.now()/1000);
 const rawHead=(n)=>({number:'0x'+(100+n).toString(16),hash:'0x'+(100+n).toString(16).padStart(64,'0'),parentHash:'0x'+(99+n).toString(16).padStart(64,'0'),timestamp:'0x'+fixtureEpoch.toString(16)});
 class FakeSocket extends EventEmitter {
  constructor({fail}){super();this.fail=fail;this.calls=[];this.data=0;this.readyState=1;this.timers=[];queueMicrotask(()=>this.emit('open'));}
  msg(m){this.emit('message',Buffer.from(JSON.stringify({jsonrpc:'2.0',...m})));}
  send(b){const m=JSON.parse(b);this.calls.push(m);queueMicrotask(()=>{
   if(m.method==='eth_chainId')this.msg({id:m.id,result:'0x2105'});
   else if(m.method==='eth_subscribe'){this.msg({id:m.id,result:'0x123'});
    this.queueHead(0);
   }else if(m.method==='eth_unsubscribe')this.msg({id:m.id,result:true});
   else{
    const i=this.data++,n=i%8,k=Math.floor(i/8);const rows=a.journal.filter(r=>r.attempt===0);
    if(this.fail&&i===0)this.msg({id:m.id,error:{code:-32005,message:'sensitive provider text omitted'}});
    else {this.msg({id:m.id,result:n===7?rawHead(k):rows[n].result});if(n===7&&k<2)this.queueHead(k+1);}
   }
  });}
  queueHead(i){this.timers.push(setImmediate(()=>this.msg({method:'eth_subscription',params:{subscription:'0x123',result:rawHead(i)}})));}
  terminate(){this.readyState=3;for(const t of this.timers)clearImmediate(t);this.emit('close');}
 }
 for(const fail of [false,true]){
  let s;const r=await sampleEventQuote('wss://base-mainnet.g.alchemy.com/v2/test-fixture-key',{socketFactory:()=>s=new FakeSocket({fail})});
  assert.equal(r.unsubscribed,true);
  assert.ok(s.calls.every(c=>['eth_chainId','eth_subscribe','eth_call','eth_getBlockByNumber','eth_unsubscribe'].includes(c.method)));
  assert.equal(JSON.stringify(r).includes('test-fixture-key'),false);
  assert.equal(JSON.stringify(r).includes('sensitive provider text'),false);
  if(fail){assert.equal(r.reason,'provider_rpc_error');assert.equal(r.attempts.length,1);assert.equal(r.attempts[0].freshness,'unavailable');assert.equal(r.requests,8);}
  else{assert.equal(r.status,'observed');assert.equal(r.requests,27);assert.equal(r.attempts.length,3);assert.ok(r.attempts.every(t=>t.freshness==='same_latest_observed_head'&&!t.quote.executable));}
 }
});

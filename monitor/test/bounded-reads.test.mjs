import test from 'node:test';
import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {createBoundedReads} from '../bounded-reads.mjs';
const delay=ms=>new Promise(r=>setTimeout(r,ms));
const callParams=[{to:'0x'+'11'.repeat(20),data:'0x1234'},'0x1'];
test('concurrent reservations cannot overspend budget or final identity checks',async()=>{
 let active=0,peak=0;const methods=[];
 const {read,stats}=createBoundedReads({maxRpc:7,parallelism:2,paceMs:0,rpc:async(m)=>{methods.push(m);active++;peak=Math.max(peak,active);await delay(5);active--;return m;}});
 const outcomes=await Promise.allSettled(Array.from({length:20},()=>read('eth_call',callParams)));
 assert.equal(outcomes.filter(x=>x.status==='fulfilled').length,5);
 assert.equal(peak,2);assert.equal(stats().calls,5);assert.equal(stats().budgetExhausted,true);
 await read('eth_getBlockByNumber',['0x1',false],true);await read('eth_getBlockByNumber',['latest',false],true);
 assert.equal(stats().calls,7);assert.equal(stats().started,7);assert.equal(methods.length,7);
 await assert.rejects(read('eth_getBlockByNumber',['latest',false],true));
 await assert.rejects(read('eth_call',callParams));
});
test('global pacing applies to every start and no automatic retry on error',async()=>{
 const times=[];let n=0;
 const {read,stats}=createBoundedReads({maxRpc:20,parallelism:2,paceMs:20,rpc:async()=>{times.push(performance.now());const k=++n;await delay(45);if(k===2)throw Error('unavailable');return k;}});
 const outcomes=await Promise.allSettled(Array.from({length:5},()=>read('eth_call',callParams)));
 assert.equal(outcomes.filter(x=>x.status==='rejected').length,1);
 assert.equal(n,5);assert.equal(stats().peak,2);
 for(let i=1;i<times.length;i++)assert.ok(times[i]-times[i-1]>=18);
});
test('reject write, mutable latest eth_call, transaction fields, early final, unknown configuration',async()=>{
 let n=0;const {read}=createBoundedReads({maxRpc:10,parallelism:2,paceMs:0,rpc:async()=>{n++;await delay(10);return null;}});
 for(const [method,params] of [['eth_sendRawTransaction',['0x1234']],['eth_call',[callParams[0],'latest']],['eth_call',[{...callParams[0],from:'0x'+'11'.repeat(20)},'0x1']],['eth_call',[{...callParams[0],data:['0x12']},'0x1']],['eth_getBlockByNumber',['latest',true]]])await assert.rejects(read(method,params));
 assert.equal(n,0);
 const pending=read('eth_call',callParams);await assert.rejects(read('eth_getBlockByNumber',['latest',false],true));await pending;
 assert.equal(n,1);
 assert.throws(()=>createBoundedReads({maxRpc:10,parallelism:3,paceMs:0,rpc:async()=>null}));
});
test('provider rate limit opens circuit, drops queued work, stops before final recheck',async()=>{
 let n=0;const {read,stats}=createBoundedReads({maxRpc:20,parallelism:2,paceMs:20,rpc:async()=>{n++;throw Error('Base RPC HTTP 429');}});
 const results=await Promise.allSettled(Array.from({length:10},()=>read('eth_call',callParams)));
 assert.equal(n,1);assert.equal(results.every(x=>x.status==='rejected'),true);
 assert.equal(stats().circuit,'provider_rate_or_service_limit');
 await assert.rejects(read('eth_getBlockByNumber',['latest',false],true),/scan stopped/);assert.equal(n,1);
});
test('two transport failures fail closed, ordinary quote reversion is not a rate-limit circuit',async()=>{
 let n=0;const {read,stats}=createBoundedReads({maxRpc:20,parallelism:1,paceMs:0,rpc:async()=>{n++;throw Error(n===1?'RPC eth_call failed or returned mismatched response':'Base RPC unreachable or timed out');}});
 for(let i=0;i<4;i++)await assert.rejects(read('eth_call',callParams));
 assert.equal(n,3);assert.equal(stats().circuit,'repeated_transport_failure');
});

test('pacing survives a synchronous delay before transport enters its own request start',async()=>{
 const times=[];let n=0;
 const {read,stats}=createBoundedReads({maxRpc:10,parallelism:2,paceMs:20,rpc:async()=>{
  if(++n===1){const end=performance.now()+35;while(performance.now()<end){}}
  times.push(performance.now());await delay(45);return n;
 }});
 await Promise.all([read('eth_call',callParams),read('eth_call',callParams)]);
 assert.equal(stats().started,2);assert.equal(times.length,2);
 assert.ok(times[1]-times[0]>=20,'observed invocation spacing compressed after synchronous stall');
});

test('synchronous reentrant reservation waits for the transport entry to return',async()=>{
 let read,second,n=0;const times=[];
 ({read}=createBoundedReads({maxRpc:10,parallelism:2,paceMs:20,rpc:async()=>{
  if(++n===1){
   const end=performance.now()+35;while(performance.now()<end){}
   second=read('eth_call',callParams);
   assert.equal(n,1,'reentrant reservation started inside previous invocation');
  }
  times.push(performance.now());await delay(45);
 }}));
 await read('eth_call',callParams);await second;
 assert.equal(n,2);assert.ok(times[1]-times[0]>=20);
});

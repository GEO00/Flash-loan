import test from 'node:test';
import assert from 'node:assert/strict';
import {EventEmitter} from 'node:events';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {sampleV3LiveStateFixture,sampleV3LiveState,buildV3LiveTrialDeclaration} from '../v3-live-state-trial.mjs';
import {normalizeHead} from '../canonical-head-sample.mjs';

const MULTICALL='0x091e99cb1C49331a94dD62755D168E941AbD0693';
const POOLS=['0x29ed55b18af0add137952cb3e29fb77b32fce426','0x06959273e9a65433de71f5a452d529544e07ddd0'];
const TOKENS=['0x833589fcd6edb6e08f4c7c32d4f71b54bda02913','0xd9aaec86b65d86f6a7b5b1b0c42ffa531710b6ca'];
const rawHead=(n)=>({number:'0x'+n.toString(16),hash:'0x'+n.toString(16).padStart(64,'0'),parentHash:'0x'+(n-1).toString(16).padStart(64,'0'),timestamp:'0x'+Math.floor(Date.now()/1000).toString(16)});
const tag=h=>'0x'+BigInt(h.number).toString(16);
const eq=(a,b)=>a.number===b.number&&a.hash===b.hash&&a.parentHash===b.parentHash&&a.timestampSeconds===b.timestampSeconds;
function resultFor(head){return {state:{synthetic:true,snapshots:[],executable:false},codeHash:'0x'+'a'.repeat(64),search:{block:{number:head.number,hash:head.hash,parentHash:head.parentHash,timestampSeconds:head.timestampSeconds},
 rows:POOLS.map((p,i)=>({tokenOrder:[TOKENS[0],TOKENS[1],TOKENS[0]],poolIds:[p,POOLS[1-i]],principalUnits:'10000000',status:'local_amount_estimate_only',legs:[],returnedUnits:'10000001',grossUsdcUnits:'1',estimatedNetUsdcUnits:null,executable:false})),
 coverage:{distinctPoolPaths:2,possiblePathSizeRows:2,attemptedRows:2,unsearchedRows:0},executable:false},canonicalRecheckMatched:true,executable:false};}
async function acquire(head,rpc){
 await Promise.all([rpc('eth_getCode',[MULTICALL,head.hash]),rpc('eth_call',[{to:MULTICALL,data:'0x1234',gas:'0xe4e1c0'},head.hash])]);
 const check=normalizeHead(await rpc('eth_getBlockByNumber',[tag(head),false]));
 assert.ok(eq(check,head));return resultFor(head);
}
class FakeSocket extends EventEmitter{
 constructor({stale=false,providerError=false,gap=false,recheckMismatch=false}={}){super();this.stale=stale;this.providerError=providerError;this.gap=gap;this.recheckMismatch=recheckMismatch;this.calls=[];this.head=100;this.selectedHeads=new Map();this.readyState=1;queueMicrotask(()=>this.emit('open'));}
 message(m){if(this.readyState===1)this.emit('message',Buffer.from(JSON.stringify({jsonrpc:'2.0',...m})));}
 emitHead(n=this.head){this.head=n;const h=rawHead(n);this.selectedHeads.set(h.number,h);this.message({method:'eth_subscription',params:{subscription:'0x123',result:h}});}
 send(b){const m=JSON.parse(b);this.calls.push(m);queueMicrotask(()=>{
  if(m.method==='eth_chainId'){this.message({id:m.id,result:'0x2105'});return;}
  if(m.method==='eth_subscribe'){this.message({id:m.id,result:'0x123'});setImmediate(()=>this.emitHead());return;}
  if(m.method==='eth_unsubscribe'){this.message({id:m.id,result:true});return;}
  if(m.method==='eth_getCode'){if(this.gap)this.emitHead(this.head+2);else if(this.stale)this.emitHead(this.head+1);this.message({id:m.id,result:'0x1234'});return;}
  if(m.method==='eth_call'){if(this.providerError)this.message({id:m.id,error:{message:'sensitive provider detail omitted'}});else this.message({id:m.id,result:'0x1234'});return;}
  if(m.method==='eth_getBlockByNumber'){const h=this.selectedHeads.get(m.params[0]);assert.ok(h);this.message({id:m.id,result:this.recheckMismatch?{...h,hash:'0x'+'f'.repeat(64)}:h});
   setImmediate(()=>{if(this.readyState===1)this.emitHead(this.head+1);});return;
  }
  throw Error('unexpected_method');
 });}
 terminate(){this.readyState=3;this.emit('close');}
}

test('synthetic scheduler completes exactly three idle-triggered attempts and stays within 12 origin reads',async()=>{
 for(const stale of [false,true]){
  let socket;
  const r=await sampleV3LiveStateFixture({socketFactory:(url,opts)=>{assert.equal(url.hostname,'fixture.invalid');assert.equal(opts.followRedirects,false);return socket=new FakeSocket({stale});},acquire});
  assert.equal(r.sourceType,'synthetic_transport_fixture');assert.equal(r.status,'observed');assert.equal(r.requests,12);assert.equal(r.unsubscribed,true);
  assert.equal(r.journal.length,9);assert.equal(r.attempts.length,3);assert.equal(r.heads.length,stale?6:3);
  assert.deepEqual(r.attempts.map(a=>a.head.number),stale?['100','102','104']:['100','101','102']);
  assert.equal(socket.calls.filter(c=>c.method==='eth_call').length,3);assert.equal(socket.calls.filter(c=>c.method==='eth_getCode').length,3);assert.equal(socket.calls.filter(c=>c.method==='eth_getBlockByNumber').length,3);
  assert.equal(r.positiveCandidates,0);assert.equal(r.executable,false);
  for(const a of r.attempts){assert.equal(a.freshness,stale?'superseded_by_observed_head':'same_latest_observed_head');assert.equal(a.rows.length,2);assert.ok(a.rows.every(x=>x.decision===(stale?'superseded_by_observed_head':'local_amount_estimate_only')&&x.estimatedNetUsdcUnits===null&&x.loanAvailability.status==='unknown'&&!x.candidateEligible&&!x.executable));}
 }
});
test('provider error, stream gap or mismatched recheck leaves unavailable, stops, unsubscribes, never promotes stale candidate',async()=>{
 for(const [options,reason,cap] of [[{providerError:true},'provider_rpc_error',5],[{gap:true},'noncontiguous_or_stale_header',5],[{recheckMismatch:true},'state_decode_or_local_search_unavailable',6]]){
  let socket;const r=await sampleV3LiveStateFixture({socketFactory:()=>socket=new FakeSocket(options),acquire});
  assert.equal(r.status,'unavailable_or_partial');assert.equal(r.reason,reason);assert.ok(r.requests<=cap);assert.equal(r.attempts.length,1);
  assert.equal(r.attempts[0].freshness,'unavailable');assert.equal(r.attempts[0].rows,null);assert.equal(r.unsubscribed,true);assert.equal(r.positiveCandidates,0);
  assert.ok(socket.calls.every(c=>['eth_chainId','eth_subscribe','eth_unsubscribe','eth_getCode','eth_call','eth_getBlockByNumber'].includes(c.method)));
  assert.equal(JSON.stringify(r).includes('sensitive provider detail'),false);
 }
});
test('scope guard prevents repeated reads or any unlisted method even from fixture acquisition',async()=>{
 for(const duplicate of [false,true]){
  let socket;
  const r=await sampleV3LiveStateFixture({socketFactory:()=>socket=new FakeSocket(),acquire:async(h,rpc)=>{
   if(duplicate){await rpc('eth_getCode',[MULTICALL,h.hash]);await rpc('eth_getCode',[MULTICALL,h.hash]);}
   else await rpc('eth_sendRawTransaction',['0x1234']);
  }});
  assert.equal(r.reason,'fixed_live_read_scope_refused');assert.equal(r.unsubscribed,true);assert.equal(r.attempts[0].rows,null);
  assert.equal(socket.calls.filter(x=>x.method==='eth_getCode').length,duplicate?1:0);
  assert.equal(socket.calls.some(x=>x.method==='eth_sendRawTransaction'),false);
 }
});
test('actual historical parity verifier constructs fixed declaration, altered/absent declaration or invalid endpoint cannot connect',async()=>{
 const d=await buildV3LiveTrialDeclaration();
 assert.equal(d.historicalParity.stateGettersMatched,84);assert.equal(d.historicalParity.amountLegsMatched,6);assert.equal(d.historicalParity.sourceBytecodeEquivalence,false);
 assert.equal(d.scope.principalUsdcUnits,'10000000');assert.equal(d.scope.subcallCount,28);assert.equal(d.bounds.maxRpcRequestsIncludingSubscription,12);
 assert.equal(d.sourceSHA256.liveTrial,createHash('sha256').update(readFileSync(new URL('../v3-live-state-trial.mjs',import.meta.url))).digest('hex'));
 let created=0;const socketFactory=()=>{created++;throw Error('must_not_connect');};
 await assert.rejects(sampleV3LiveState('wss://invalid.example/v2/foo',{expectedDeclarationSHA256:'f'.repeat(64),socketFactory}),/dedicated_endpoint_required/);
 await assert.rejects(sampleV3LiveState('wss://base-mainnet.g.alchemy.com/v2/synthetic-test-key',{expectedDeclarationSHA256:'f'.repeat(64),socketFactory}));
 assert.equal(created,0);
});

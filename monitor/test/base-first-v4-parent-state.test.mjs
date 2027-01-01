// Explicit synthetic storage values; real pinned prior header/code are only fixtures,
// never a fresh parent state observation or a local settlement.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';import {join} from 'node:path';
import {gzipSync} from 'node:zlib';
import {AbiCoder,keccak256,toBeHex} from 'ethers';
import {buildManifest,verifyPrior,projectJournal,nextRequest,replay,START,WORDS,SWAP_INPUT,PRIOR_NOMINAL_OUTPUT,bytes,journalBytes} from '../base-first-v4-parent-state.mjs';
import {mockCollect,mockTransport,readVerifiedEvidence,validateParentScope} from '../base-first-v4-parent-state-runner.mjs';
import {sqrtPriceAtTick,tickAtSqrtPrice} from '../v3-local-quote.mjs';
const m=buildManifest(),p=verifyPrior(),Q=1n<<96n,L=394797514500911613n,G=BigInt(SWAP_INPUT),D=1000000n;
const ceil=(a,b)=>(a+b-1n)/b,output=x=>{const n=L*Q,net=G*(D-100n)/D;return L*(x-ceil(n*x,n+net*x))/Q;};
let l=sqrtPriceAtTick(-302080),h=sqrtPriceAtTick(-302050);
while(l<h){const q=(l+h)>>1n;if(output(q)>=BigInt(PRIOR_NOMINAL_OUTPUT))h=q;else l=q+1n;}
const PR=l,T=tickAtSqrtPrice(PR);assert.equal(output(PR),BigInt(PRIOR_NOMINAL_OUTPUT));
const packed=(price=PR,tick=T,lp=100n,proto=0n)=>toBeHex(price|(BigInt.asUintN(24,BigInt(tick))<<160n)|(proto<<184n)|(lp<<208n),32);
const raw={chain:'0x2105',header:p.header,code:p.managerCode,slot0:packed(),liquidity:toBeHex(L,32),bitmap:toBeHex(0,32),hookStart:toBeHex(1792580400n,32)};
const sha=b=>createHash('sha256').update(b).digest('hex');
const at=i=>new Date(Date.parse(START)+i).toISOString();
function journal(mut=(r,v)=>v){
 return m.requests.map((r,i)=>({...Object.fromEntries(['id','role','method','params'].map(k=>[k,r[k]])),startedAt:at(i*1201),finishedAt:at(i*1201+1),result:mut(r,raw[r.kind])}));
}
function project(j=journal()){return projectJournal(j,{fixture:true,startedAt:at(0),finishedAt:at(12000)});}
test('exact eight immutable parent origins, witnessed mapping keys and previous-event word derivation',()=>{
 assert.equal(m.requests.length,8);assert.equal(m.priorEmittedV4.tick,-302070);
 assert.deepEqual(m.requests.map(x=>x.method),['eth_chainId','eth_getBlockByNumber',...Array(5).fill('eth_getStorageAt'),'eth_getBlockByNumber']);
 assert.deepEqual(WORDS,[-1180,-1181]);assert.ok(validateParentScope(m));assert.ok(!validateParentScope({...m,requests:m.requests.slice(0,7)}));
 for(const r of m.requests.filter(r=>['eth_getStorageAt'].includes(r.method)))assert.deepEqual(r.params.at(-1),{blockHash:m.parent.hash,requireCanonical:true});
 const k=(t,v,s)=>keccak256(AbiCoder.defaultAbiCoder().encode([t,'uint256'],[v,s])),base=BigInt(k('bytes32',m.poolId,6));
 assert.equal(m.scope.fixedSlots.slot0,toBeHex(base,32));assert.equal(m.scope.fixedSlots.liquidity,toBeHex(base+3n,32));
 for(const w of WORDS)assert.equal(m.scope.bitmapKeys[w],k('int16',w,base+5n));
 assert.equal(m.scope.fixedSlots.hookStart,k('bytes32',m.poolId,2));
});
test('synthetic exact one-word conditional match never becomes local path admission',()=>{
 const a=project();assert.equal(a.failure,null);assert.equal(a.fixture,true);assert.equal(a.projection.path.strictOneWordNoCrossing,true);assert.equal(a.projection.path.conditionalNominal.priorNominalMatches,true);assert.equal(a.projection.path.conditionalLocalStoragePathCompatible,true);assert.equal(a.projection.localStoragePathCompatible,false);assert.equal(a.projection.actualHistoricalParentStorageEvidence,false);
 assert.equal(a.executable,false);assert.equal(a.transactionPrestateVerified,false);assert.deepEqual(replay(a),a);
});
test('unknown word, initialized bit reached, start guard mismatch, and prior nominal mismatch withhold',()=>{
 let price=sqrtPriceAtTick(-302337)+1n;
 for(const [mut,reason] of [
  [(r,v)=>r.kind==='slot0'?packed(price,tickAtSqrtPrice(price)):v,'parent_tick_outside_declared_words'],
  [(r,v)=>r.kind==='slot0'?packed(sqrtPriceAtTick(T),T):r.kind==='bitmap'&&r.word===Math.floor(T/256)?toBeHex(1n<<BigInt(T-Math.floor(T/256)*256),32):v,'starting_boundary_or_overflow_fallback_required'],
  [(r,v)=>r.kind==='hookStart'?toBeHex(0,32):v,'hook_start_guard_mismatch'],
  [(r,v)=>r.kind==='liquidity'?toBeHex(L*2n,32):v,'historical_nominal_mismatch']
 ]){
  const a=project(journal(mut));assert.equal(a.failure,null);assert.equal(a.projection.localStoragePathCompatible,false);assert.equal(a.projection.path.withheldReason,reason);
 }
});
test('malformed result stops, and arbitrary changed key/anchor or extra origin refused',()=>{
 const j=journal();const first=j.slice(0,3);first[2].result='0x0';assert.equal(nextRequest(first,at(0),at(12000)),null);assert.equal(project(first).failure,'invalid_slot0_result');
 const bad=structuredClone(j);bad[5].params[1]='0x'+'ab'.repeat(32);assert.throws(()=>project(bad));
 const wrong=structuredClone(j);wrong[5].params[2].blockHash='0x'+'ab'.repeat(32);assert.throws(()=>project(wrong));assert.throws(()=>project([...j,j[0]]));
});
test('fixture reader rejects actual-only and tampered projected local admission',()=>{
 const a=project(),d=mkdtempSync(join(tmpdir(),'v4-parent-fixture-'));
 try{const r=bytes(a),j=journalBytes(a.journal),rg=gzipSync(r),jg=gzipSync(j),rp=join(d,'r.gz'),jp=join(d,'j.gz');writeFileSync(rp,rg);writeFileSync(jp,jg);assert.throws(()=>readVerifiedEvidence(rp,sha(rg),sha(r),jp,sha(jg),sha(j)),/fixture_archive_refused/);}finally{rmSync(d,{force:true,recursive:true});}
 const tamper=structuredClone(a);tamper.projection.localStoragePathCompatible=true;assert.throws(()=>replay(tamper));
});
test('mock transport exact 8 reads, no arbitrary configured method or credential echo',async()=>{
 let t=Date.parse(START),calls=0;const endpoint='https://base-mainnet.g.alchemy.com/v2/DUMMY_ONLY_test_secret',opts={now:()=>t,wait:async ms=>{t+=ms;},fetcher:async(url,o)=>{calls++;const r=JSON.parse(o.body);assert.deepEqual(r,Object.fromEntries(['jsonrpc','id','method','params'].map(k=>[k,k==='jsonrpc'?'2.0':m.requests[r.id-1][k]])));t++;return new Response(JSON.stringify({jsonrpc:'2.0',id:r.id,result:raw[m.requests[r.id-1].kind]}));}};
 const a=await mockCollect(endpoint,m,opts);assert.equal(calls,8);assert.equal(a.failure,null);assert.equal(a.fixture,true);assert.equal(a.projection.localStoragePathCompatible,false);
 const blocked=mockTransport(endpoint,m,{...opts,fetcher:async()=>{throw Error('must not fetch');}});await assert.rejects(()=>blocked({jsonrpc:'2.0',id:1,method:'eth_sendRawTransaction',params:[]}),/fixed_scope_refused/);
 let hit=0;const echo=mockTransport(endpoint,m,{now:()=>Date.parse(START),fetcher:async()=>{hit++;return new Response(JSON.stringify({jsonrpc:'2.0',id:1,result:'DUMMY_ONLY_test_secret'}));}});await assert.rejects(()=>echo({jsonrpc:'2.0',id:1,method:'eth_chainId',params:[]}),/credential_echo_refused/);assert.equal(hit,1);
});

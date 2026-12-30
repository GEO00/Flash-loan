import test from 'node:test';
import assert from 'node:assert/strict';
import {createHistoricalReadCache} from '../historical-read-cache.mjs';

const NOW=Date.parse('2026-12-30T10:00:03.000Z');
const OLD=NOW/1000-3600;
const TAG='0x64',TAG2='0x65';
const A='0x'+'ab'.repeat(20),B='0x'+'cd'.repeat(20),D='0xabcdef10';
const word=n=>'0x'+BigInt(n).toString(16).padStart(64,'0');
const header=(n,seconds,byte)=>({number:'0x'+BigInt(n).toString(16),
  timestamp:'0x'+BigInt(seconds).toString(16),hash:'0x'+byte.repeat(32)});
const TARGET=header(100,OLD,'12'),TARGET2=header(101,OLD+2,'34');
const HEAD=header(300,NOW/1000-3,'ab');

function fixture(opts={}){
  const calls=[];
  const state={chain:'0x2105',head:structuredClone(HEAD),
    pinned:{[TAG]:structuredClone(TARGET),[TAG2]:structuredClone(TARGET2)},call:()=>word(42)};
  const rpc=async(method,params)=>{
    calls.push([method,structuredClone(params)]);
    if(method==='eth_chainId')return state.chain;
    if(method==='eth_getBlockByNumber')return structuredClone(params[0]==='latest'?state.head:state.pinned[params[0]]);
    assert.equal(method,'eth_call');
    return state.call(params, calls);
  };
  return {calls,state,rpc,cache:createHistoricalReadCache({rpc,now:()=>NOW,...opts})};
}
async function start(scope,tag=TAG){
  assert.equal(await scope.rpc('eth_chainId',[]),'0x2105');
  await scope.rpc('eth_getBlockByNumber',['latest',false]);
  await scope.rpc('eth_getBlockByNumber',[tag,false]);
}
const quote=(scope,to=A,data=D,tag=TAG)=>scope.rpc('eth_call',[{to,data},tag]);
async function finish(scope,tag=TAG){
  await scope.rpc('eth_getBlockByNumber',[tag,false]);
  await scope.rpc('eth_getBlockByNumber',['latest',false]);
  return scope.end();
}

test('same exact pinned response reused only after fresh per-scan target check; all five metadata reads forward',async()=>{
  const f=fixture();const one=f.cache.begin('100');
  await start(one);assert.equal(await quote(one),word(42));
  assert.equal(f.cache.stats().stagedEntries,1);assert.equal(f.cache.stats().committedEntries,0);
  const first=await finish(one);
  assert.equal(first.originReads,6);assert.equal(first.originEthCalls,1);
  assert.equal(f.cache.stats().committedEntries,1);
  const two=f.cache.begin('100');
  await start(two);assert.deepEqual(f.calls.slice(-3).map(c=>c[0]),['eth_chainId','eth_getBlockByNumber','eth_getBlockByNumber']);
  const oldLength=f.calls.length;
  assert.equal(await quote(two,A.toUpperCase().replace('0X','0x'),D.toUpperCase().replace('0X','0x')),word(42));
  assert.equal(f.calls.length,oldLength);
  const second=await finish(two);
  assert.equal(second.logicalReads,6);assert.equal(second.originReads,5);assert.equal(second.cacheHits,1);
  assert.equal(f.calls.filter(c=>c[0]==='eth_getBlockByNumber').length,8);
  assert.equal(f.cache.stats().originEthCalls,1);assert.equal(f.cache.stats().scansCommitted,2);
  assert.equal(f.cache.stats().active,false);
});
test('cache key isolates target hash, destination and calldata exact bytes, and independent endpoint/invocation',async()=>{
  const f=fixture();const a=f.cache.begin('100');
  await start(a);assert.equal(await quote(a),word(42));await finish(a);
  f.state.call=()=>word(99);
  const b=f.cache.begin('101');await start(b,TAG2);
  assert.equal(await quote(b,A,D,TAG2),word(99));await finish(b,TAG2);
  const c=f.cache.begin('100');await start(c);
  assert.equal(await quote(c),word(42));
  assert.equal(await quote(c,B),word(99));assert.equal(await quote(c,A,'0xabcdef11'),word(99));await finish(c);
  assert.equal(f.cache.stats().committedEntries,4);
  const independent=fixture();independent.state.call=()=>word(7);
  const d=independent.cache.begin('100');await start(d);assert.equal(await quote(d),word(7));await finish(d);
  assert.equal(independent.cache.stats().cacheHits,0);
});
test('successful repeated staged read within a scope can be reused, but aborted/incomplete scan never promotes it',async()=>{
  const f=fixture();const one=f.cache.begin('100');await start(one);
  await quote(one);await quote(one);assert.equal(one.stats().cacheHits,1);
  assert.throws(()=>one.end(),/final block and head checks/);
  assert.equal(one.abort(),true);assert.equal(one.abort(),false);
  assert.equal(f.cache.stats().committedEntries,0);assert.equal(f.cache.stats().stagedEntries,0);
  const two=f.cache.begin('100');await start(two);await quote(two);assert.equal(two.stats().originEthCalls,1);
  await finish(two);assert.equal(f.cache.stats().committedEntries,1);
});
test('pinned final target alone is insufficient: following latest header must also reach origin',async()=>{
  const f=fixture(),s=f.cache.begin('100');await start(s);await quote(s);
  await s.rpc('eth_getBlockByNumber',[TAG,false]);assert.throws(()=>s.end(),/final block and head checks/);
  assert.equal(f.cache.stats().committedEntries,0);
  await s.rpc('eth_getBlockByNumber',['latest',false]);s.end();
  assert.equal(f.cache.stats().committedEntries,1);
});
test('canonical start required; wrong methods and malformed requests cannot reach origin',async()=>{
  for(const invalid of ['0x64','0100','+100',100,0,'0','9007199254740992','',null]){
    const f=fixture();assert.throws(()=>f.cache.begin(invalid));assert.equal(f.calls.length,0);
  }
  const first=fixture(),premature=first.cache.begin('100');
  await assert.rejects(quote(premature),/unpinned/);assert.equal(first.calls.length,0);premature.abort();
  for(const [method,params] of [
    ['eth_sendRawTransaction',['0x01']],['eth_getTransactionReceipt',['0x'+'11'.repeat(32)]],
    ['eth_call',[{to:A,data:D},'latest']],['eth_call',[{to:A,data:D},'0x064']],
    ['eth_call',[{to:A,data:D},{blockHash:TARGET.hash}]],
    ['eth_call',[{to:A,data:D,from:B},TAG]],['eth_call',[{to:A,data:D,value:'0x0'},TAG]],
    ['eth_call',[{to:A,data:D},TAG,{}]],['eth_call',[{to:A,data:'0xabc'},TAG]],
    ['eth_call',[{to:'0x'+'00'.repeat(20),data:D},TAG]],
    ['eth_getBlockByNumber',[TAG,true]],['eth_getBlockByNumber',['0X64',false]],
    ['eth_chainId',[]],['eth_getBlockByNumber',['latest',false]]
  ]){
    const f=fixture(),s=f.cache.begin('100');await start(s);
    const calls=f.calls.length;await assert.rejects(s.rpc(method,params));
    assert.equal(f.calls.length,calls,method+' '+JSON.stringify(params));
    await assert.rejects(quote(s),/scope failed/);s.abort();
  }
});
test('strict successful ABI-word results only; failures/malformed responses are never cached or silently retried',async()=>{
  const f=fixture(),s=f.cache.begin('100');await start(s);
  for(const bad of [null,123,{result:word(1)},'0x','0x01','0xabc','0X'+word(1).slice(2),
    '0x'+'gg'.repeat(32),'0x'+'00'.repeat(32)+'00','0x'+'00'.repeat(300001)]){
    f.state.call=()=>bad;
    await assert.rejects(quote(s),/Invalid pinned eth_call response/);
    assert.equal(f.cache.stats().stagedEntries,0);
  }
  const err=Error('Base RPC HTTP 429');f.state.call=()=>{throw err;};
  await assert.rejects(quote(s),error=>error===err);
  assert.equal(s.stats().failedOriginReads,1);
  assert.equal(s.stats().cacheHits,0);assert.equal(f.cache.stats().stagedEntries,0);
  f.state.call=()=>word(0);assert.equal(await quote(s),word(0));await finish(s);
  assert.equal(f.cache.stats().committedEntries,1);
});
test('entry/byte budgets are bounded without evicting or suppressing valid uncached results',async()=>{
  for(const opts of [{maxEntries:1},{maxBytes:200}]){
    const f=fixture(opts),s=f.cache.begin('100');await start(s);
    await quote(s);await quote(s,B);
    assert.equal(s.stats().originEthCalls,2);
    assert.equal(f.cache.stats().stagedEntries,1);
    assert.equal(s.stats().capacitySkips,1);
    await finish(s);
    const t=f.cache.begin('100');await start(t);await quote(t);await quote(t,B);
    assert.equal(t.stats().cacheHits,1);assert.equal(t.stats().originEthCalls,1);assert.equal(t.stats().capacitySkips,1);
    await finish(t);
    assert.equal(f.cache.stats().committedEntries,1);
  }
  const tiny=fixture({maxBytes:1}),s=tiny.cache.begin('100');await start(s);
  assert.equal(await quote(s),word(42));await finish(s);
  assert.equal(tiny.cache.stats().committedEntries,0);
  assert.equal(tiny.cache.stats().capacitySkips,1);
});
test('scope and logical read budget reserve final two metadata checks',async()=>{
  const f=fixture({maxScans:1,maxReadsPerScan:6}),s=f.cache.begin('100');await start(s);
  assert.throws(()=>f.cache.begin('100'),/sequential/);
  await quote(s);await assert.rejects(quote(s,B),/read budget exhausted/);
  assert.equal(s.stats().logicalReads,4);const summary=await finish(s);
  assert.equal(summary.logicalReads,6);assert.equal(summary.originReads,6);
  assert.throws(()=>f.cache.begin('100'),/scan budget exhausted/);
});
test('detect conflicting target hash, timestamp or number on final check; clear committed/staged and poison campaign',async()=>{
  for(const patch of [{hash:'0x'+'99'.repeat(32)},{timestamp:TARGET2.timestamp},{number:TAG2}]){
    const f=fixture(),a=f.cache.begin('100');await start(a);await quote(a);await finish(a);
    const b=f.cache.begin('100');await start(b);await quote(b,B);
    f.state.pinned[TAG]={...TARGET,...patch};
    await assert.rejects(b.rpc('eth_getBlockByNumber',[TAG,false]),/poisoned/);
    assert.equal(f.cache.stats().committedEntries,0);
    assert.equal(f.cache.stats().stagedEntries,0);assert.equal(f.cache.stats().poisoned,true);
    await assert.rejects(quote(b),/poisoned/);b.abort();
    assert.throws(()=>f.cache.begin('100'),/poisoned/);
  }
});
test('same target from earlier aborted scan is observed identity; later hash conflict poisons before any hit',async()=>{
  const f=fixture(),a=f.cache.begin('100');await start(a);await quote(a);a.abort();
  f.state.pinned[TAG]={...TARGET,hash:'0x'+'dd'.repeat(32)};
  const b=f.cache.begin('100');
  await b.rpc('eth_chainId',[]);await b.rpc('eth_getBlockByNumber',['latest',false]);
  await assert.rejects(b.rpc('eth_getBlockByNumber',[TAG,false]),/conflicting_block_identity/);
  assert.equal(b.stats().originEthCalls,0);b.abort();
  assert.throws(()=>f.cache.begin('100'),/poisoned/);
});
test('wrong chain, stale/future/malformed heads, incorrect target and nonhistorical target fail closed',async()=>{
  const f=fixture();f.state.chain='0x1';const s=f.cache.begin('100');
  await assert.rejects(s.rpc('eth_chainId',[]),/unexpected_chain/);s.abort();
  for(const patch of [
    {number:'0x012c'},{number:'300'},{number:'0X12c'},{hash:'0x'+'00'.repeat(32)},
    {timestamp:'0x0'},{timestamp:header(300,NOW/1000-121,'ab').timestamp},
    {timestamp:header(300,NOW/1000+16,'ab').timestamp}
  ]){
    const g=fixture();g.state.head={...HEAD,...patch};const t=g.cache.begin('100');
    await t.rpc('eth_chainId',[]);
    await assert.rejects(t.rpc('eth_getBlockByNumber',['latest',false]),/poisoned/);
    assert.equal(g.cache.stats().committedEntries,0);t.abort();
  }
  for(const target of [{...TARGET,number:TAG2},{...TARGET,timestamp:header(100,NOW/1000+1,'12').timestamp}]){
    const g=fixture();g.state.pinned[TAG]=target;const t=g.cache.begin('100');
    await t.rpc('eth_chainId',[]);await t.rpc('eth_getBlockByNumber',['latest',false]);
    await assert.rejects(t.rpc('eth_getBlockByNumber',[TAG,false]),/poisoned/);t.abort();
  }
  const h=fixture(),u=h.cache.begin('100');await start(u);
  await u.rpc('eth_getBlockByNumber',[TAG,false]);
  h.state.head=header(299,NOW/1000-4,'77');
  await assert.rejects(u.rpc('eth_getBlockByNumber',['latest',false]),/final_head_regressed/);u.abort();
});
test('parallel identical misses are not promise-cached; contradictory successful words poison the campaign',async()=>{
  const f=fixture(),s=f.cache.begin('100');await start(s);
  let i=0;const releases=[];
  f.state.call=()=>new Promise(resolve=>{const n=++i;releases.push(()=>resolve(word(n)));});
  const a=quote(s),b=quote(s);
  assert.equal(s.stats().originEthCalls,2);assert.equal(s.stats().cacheHits,0);
  releases[0]();assert.equal(await a,word(1));assert.equal(f.cache.stats().stagedEntries,1);
  releases[1]();await assert.rejects(b,/conflicting_pinned_call_result/);
  assert.equal(f.cache.stats().stagedEntries,0);assert.equal(f.cache.stats().poisoned,true);s.abort();
});
test('aborting in-flight work discards late success and blocks new scan scope until origin drains',async()=>{
  const f=fixture(),s=f.cache.begin('100');await start(s);
  let resolve;
  f.state.call=()=>new Promise(r=>{resolve=r;});
  const pending=quote(s);s.abort();
  assert.throws(()=>f.cache.begin('100'),/sequential/);
  resolve(word(123));await assert.rejects(pending,/scope closed/);
  assert.equal(f.cache.stats().active,false);assert.equal(f.cache.stats().committedEntries,0);
  const next=f.cache.begin('100');await start(next);
  f.state.call=()=>word(17);assert.equal(await quote(next),word(17));await finish(next);
  assert.equal(next.stats().cacheHits,0);
});
test('no final check while a quote is in flight; no late result may populate cache',async()=>{
  const f=fixture(),s=f.cache.begin('100');await start(s);
  let resolve;f.state.call=()=>new Promise(r=>{resolve=r;});const pending=quote(s);
  await assert.rejects(s.rpc('eth_getBlockByNumber',[TAG,false]),/Unexpected historical metadata/);
  resolve(word(42));await assert.rejects(pending,/scope failed/);
  assert.throws(()=>s.end(),/scope failed/);s.abort();assert.equal(f.cache.stats().stagedEntries,0);
});
test('close erases cache and permanently blocks reuse of endpoint invocation',async()=>{
  const f=fixture(),s=f.cache.begin('100');await start(s);await quote(s);await finish(s);
  assert.equal(f.cache.close(),true);assert.equal(f.cache.close(),false);
  assert.equal(f.cache.stats().committedEntries,0);assert.equal(f.cache.stats().committedBytes,0);
  assert.throws(()=>f.cache.begin('100'),/closed/);
  await assert.rejects(quote(s),/closed/);
});

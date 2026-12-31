// Synthetic faults/fixtures plus actual archive replay. Historical scope only.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {REVIEWED_V3 as P} from '../v3-reviewed-profile-v3.mjs';
import {sqrtPriceAtTick} from '../v3-local-quote.mjs';
import {quoteReviewedV3} from '../v3-reviewed-quote-v3.mjs';
import {prepareReviewedV4} from '../v3-reviewed-quote-v4.mjs';
import {searchReviewedV3} from '../v3-reviewed-graph-v3.mjs';
import {searchPreparedReviewedV4} from '../v3-reviewed-graph-v4.mjs';
import {loadPinnedTwelveInputs} from '../v3-reviewed-pinned-parity-v3.mjs';
const fixture=(p)=>{
  const spacing=p.priorTickSpacing??(p.feePips===100?1:10);
  const snapshot={poolAddress:p.poolId,venue:p.venue,token0:p.token0,token1:p.token1,feePips:String(p.feePips),tickSpacing:spacing,sqrtPriceX96:String(sqrtPriceAtTick(-spacing)),tick:-spacing,liquidity:String(10n**20n+BigInt('0x'+p.poolId.slice(2,10))),lmPool:null,block:{...P.targetHead},bitmapWords:[{word:0,bitmap:'0',ticks:[]},{word:-1,bitmap:'0',ticks:[]}]};
  const observation={callerAttested:true,metadataReceiptSHA256:'a'.repeat(64),stateReceiptSHA256:'b'.repeat(64),block:{...P.targetHead},poolId:p.poolId,registeredPool:p.poolId,factory:p.factory,venue:p.venue,token0:p.token0,token1:p.token1,feePips:p.feePips,metadataRuntimeHash:'0x'+'c'.repeat(64),stateRuntimeHash:'0x'+'c'.repeat(64),precision:[...p.precision],tickSpacing:spacing,factoryTickSpacing:null};
  return {snapshot,observation};
};
const read=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8');
test('V4 math and full validator are byte-identical to frozen V3; only preparation changes',()=>{
  const a=read('v3-reviewed-quote-v3.mjs'),b=read('v3-reviewed-quote-v4.mjs');
  for(const [start,endA,endB] of [['function validateSnapshot','export function quoteReviewedV3','function unavailable'],['const inputToken=address(tokenIn);','  }catch(error){','  }catch(error){']]){
    assert.equal(a.slice(a.indexOf(start),a.indexOf(endA,a.indexOf(start))),b.slice(b.indexOf(start),b.indexOf(endB,b.indexOf(start))));
  }
});
test('synthetic prepared state equals V3 across directions, sizes, malformed inputs, caps and missing coverage',()=>{
  for(const p of P.pools){
    const f=fixture(p),prepared=prepareReviewedV4(f);
    assert.equal(prepared.status,'prepared_historical_only');assert.equal(prepared.executable,false);assert.ok(Object.isFrozen(prepared));
    for(const tokenIn of [p.token0,p.token1,'0x'+'f'.repeat(40),'not a token']){
      for(const amountInUnits of ['1','10000','1000000000000','100000000000000000000000000','0','-1','1e9']){
        for(const maxSteps of [1,64,257]){
          const q={tokenIn,amountInUnits,maxSteps};assert.deepEqual(prepared.quote(q),quoteReviewedV3({...f,...q}));
        }
      }
    }
    assert.equal(prepared.quote(null).reasonCodes[0],'invalid_quote_input');
  }
});
test('malformed metadata, bitmap, spacing, crossing and stale identity cannot prepare a valid state',()=>{
  const f=fixture(P.pools[0]),q={tokenIn:f.snapshot.token0,amountInUnits:'10000'};
  for(const change of [
    {observation:undefined},
    {observation:{...f.observation,stateRuntimeHash:'0x'+'d'.repeat(64)}},
    {snapshot:{...f.snapshot,block:{...f.snapshot.block,number:'77474372'}}},
    {snapshot:{...f.snapshot,bitmapWords:[{word:-1,bitmap:'1',ticks:[]}]}},
    {snapshot:{...f.snapshot,liquidity:'0'}},
    {snapshot:{...f.snapshot,tickSpacing:0}},
    {snapshot:{...f.snapshot,bitmapWords:[{word:-1,bitmap:'1',ticks:[{tick:-256*f.snapshot.tickSpacing,liquidityGross:'10',liquidityNet:'11'}]}]}}
  ]){
    const args={...f,...change},out=prepareReviewedV4(args);
    assert.equal(out.status,'unavailable');assert.deepEqual(out.quote(q),quoteReviewedV3({...args,...q}));
    assert.notEqual(out.quote(q),out.quote(q)); // fresh result; no mutable cached failure
  }
  assert.equal(prepareReviewedV4(null).status,'unavailable');
});
test('preparation owns private data, repeated quotes do not consume liquidity and reprepare reflects mutations',()=>{
  const f=fixture(P.pools[0]),q={tokenIn:f.snapshot.token0,amountInUnits:'10000'},p=prepareReviewedV4(f),before=p.quote(q);
  f.snapshot.liquidity='0';f.snapshot.bitmapWords[1].bitmap='1';f.snapshot.block.hash='0x'+'f'.repeat(64);f.observation.stateRuntimeHash='0x'+'d'.repeat(64);
  assert.deepEqual(p.quote(q),before);assert.equal(prepareReviewedV4(f).status,'unavailable');
  const fresh=fixture(P.pools[0]);fresh.snapshot.liquidity='100000';const newPrepared=prepareReviewedV4(fresh);
  assert.deepEqual(newPrepared.quote(q),quoteReviewedV3({...fresh,...q}));assert.equal(prepareReviewedV4(fresh).status,'prepared_historical_only');
});
test('complete, missing, malformed, metadata-withheld and quote-budget graph cases retain exact V3 semantics',()=>{
  const entries=P.pools.map(fixture);
  for(const args of [
    {entries},
    {entries:entries.slice(0,1)},
    {entries:[]},
    {entries:entries.map((e,i)=>i===0?{snapshot:e.snapshot}:e)},
    {entries:entries.map((e,i)=>i===1?{...e,snapshot:{...e.snapshot,liquidity:'0'}}:e)},
    ...[1,8,40,864].map(maximumQuoteCalls=>({entries,maximumQuoteCalls}))
  ])assert.deepEqual(searchPreparedReviewedV4(args),searchReviewedV3(args));
  for(const args of [{entries:[entries[0],entries[0]]},{entries,maximumQuoteCalls:865},{entries:[{snapshot:{...entries[0].snapshot,block:{...P.targetHead,number:'1'}}}]}]){
    assert.throws(()=>searchPreparedReviewedV4(args),/invalid_reviewed_graph_scope/);
  }
});
test('all actual 304 retained local graph rows, reasons, amounts, budgets and scope match archival V3',async()=>{
 const {entries,withheld}=await loadPinnedTwelveInputs();assert.equal(entries.length,12);assert.equal(withheld.length,0);
 const previous=searchReviewedV3({entries}),prepared=searchPreparedReviewedV4({entries});
 assert.deepEqual(prepared,previous);assert.equal(prepared.rows.length,304);assert.equal(prepared.coverage.quotedRows,204);assert.equal(prepared.coverage.withheldRows,100);
 assert.equal(prepared.coverage.uniqueQuoteCalls,287);assert.equal(prepared.coverage.cacheHits,479);
 assert.equal(prepared.currentVerified,false);assert.equal(prepared.executable,false);
});

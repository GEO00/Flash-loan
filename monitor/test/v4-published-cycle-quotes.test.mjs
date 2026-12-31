import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {V4_QUOTER_ABI as ABI, V4_QUOTER} from '../v4-quote-study.mjs';
import {MANAGER} from '../v4-quoter-identity.mjs';
import {buildManifest,observe,replay,sha,bytes,START,quoteSpec,decodeQuote,expectedOuterLiquidityRevert,classifyRpcEnvelope,nextRequest} from '../v4-published-cycle-quotes.mjs';
const archive=n=>JSON.parse(gunzipSync(readFileSync(new URL('../../docs/evidence/'+n,import.meta.url))));
const state=archive('base-2026-12-31-v4-published-cycle-state-result.json.gz'),identity=archive('base-2026-12-31-v4-quoter-identity-result.json.gz');
const code=identity.journal.find(x=>x.role==='quoter_code').result;
const enc=(n,g=1000n)=>ABI.encodeFunctionResult('quoteExactInputSingle',[BigInt(n),g]);
function run(m,mutate){
 let time=Date.parse(START)+1,calls=0;
 const rpc=async r=>{
  calls++;let x;
  if(r.method==='eth_chainId')x='0x2105';
  else if(r.method==='eth_getBlockByNumber')x=state.journal.find(j=>j.method===r.method&&j.params[0]===r.params[0]).result;
  else if(r.method==='eth_getCode')x=code;
  else if(r.params[0].data==='0xdc4c90d3')x='0x'+'0'.repeat(24)+MANAGER.slice(2);
  else {const [p]=ABI.decodeFunctionData('quoteExactInputSingle',r.params[0].data);x=enc(p.exactAmount+1n)}
  const result={kind:'result',result:structuredClone(x)};
  return mutate?mutate(r,result):result;
 };
 return observe(rpc,{m,approvedSHA:sha(bytes(m)),fixture:true,now:()=>time,wait:async ms=>{time+=ms}}).then(a=>({a,calls}));
}
test('fixed 12 rows, native zero hook exact calldata and chained amount directions',()=>{
 const m=buildManifest();assert.equal(m.rows.length,12);assert.equal(m.preGates.length,7);assert.equal(m.postGates.length,2);
 for(const row of m.rows){for(let i=0;i<3;i++){const q=quoteSpec(row.rowId,i,i===0?null:'123');assert.deepEqual(Object.keys(q.params[0]).sort(),['data','gas','to']);assert.equal(q.params[0].to,V4_QUOTER);const [p]=ABI.decodeFunctionData('quoteExactInputSingle',q.params[0].data);assert.equal(p.zeroForOne,i===1);assert.equal(p.exactAmount,BigInt(i===0?row.principalUnits:'123'));assert.equal(p.poolKey.hooks,'0x'+'0'.repeat(40));assert.equal(p.hookData,'0x')}}
 assert.throws(()=>quoteSpec('parent:25000',1,'1000000000000000001'),/quote_amount_invalid/);assert.throws(()=>quoteSpec('parent:25000',0,'1'),/quote_scope_invalid/);
});
test('45-call synthetic end-to-end chain, per-call gas separate, exact replay',async()=>{
 const m=buildManifest(),{a,calls}=await run(m);assert.equal(calls,45);assert.equal(a.status,'observed_v4_published_cycle_nominal_quotes');assert.equal(a.sourceType,'synthetic_transport_fixture');assert.equal(a.completedRows,12);assert.equal(a.projection.positiveGrossRows,12);assert.equal(a.projection.positiveIllustrativeAfterCostRows,0);
 const r=a.projection.rows[0];assert.equal(r.legs[1].amountInUnits,r.legs[0].outputUnits);assert.equal(r.legs[2].amountInUnits,r.legs[1].outputUnits);assert.equal(r.costProjection.grossDeltaUnits,'3');assert.equal(a.actualProfitDetermined,false);assert.deepEqual(replay(a,m),a);
});
test('liquidity error skips exact row only, no replacement, terminal reconciled',async()=>{
 const m=buildManifest(),pool=m.rows[0].order[0],{a,calls}=await run(m,(r,x)=>r.id===8?{kind:'not_enough_liquidity',error:{code:3,data:expectedOuterLiquidityRevert(pool)}}:x);
 assert.equal(calls,43);assert.equal(a.explicitNotEnoughLiquidityCount,1);assert.equal(a.completedRows,11);assert.equal(a.projection.rows[0].status,'explicit_pool_liquidity_revert');assert.equal(a.projection.rows[0].legs.length,1);
 assert.throws(()=>classifyRpcEnvelope({jsonrpc:'2.0',id:8,error:{code:3,message:'execution reverted',data:'0x7a5ed734'+pool.slice(2)}},{id:8,role:'quote',poolId:pool}),/provider_direct_inner_error_unverified/);
});
test('invalid nominal output and terminal header mutation withhold everything',async()=>{
 const m=buildManifest(),r=await run(m,(q,x)=>q.id===8?{kind:'result',result:enc(0n)}:x);assert.equal(r.calls,8);assert.equal(r.a.failure.reason,'invalid_nominal_quote');assert.equal(r.a.projection,null);
 const t=await run(m,(q,x)=>q.id===45?{kind:'result',result:{...x.result,hash:'0x'+'11'.repeat(32)}}:x);assert.equal(t.calls,45);assert.equal(t.a.projection,null);assert.equal(t.a.failure.reason,'header_mismatch');assert.deepEqual(replay(t.a,m),t.a);
 assert.throws(()=>decodeQuote(enc(1000000000000000001n),0),/invalid_nominal_quote/);assert.throws(()=>decodeQuote(enc(1n,0n),1),/invalid_nominal_quote/);
});

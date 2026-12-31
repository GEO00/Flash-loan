// Synthetic math vectors; actual pool labels and fixed block identity are
// scope fixtures only. Prices/liquidity/ticks are deliberately NOT chain data.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {quoteLocalV3,sqrtPriceAtTick} from '../v3-local-quote.mjs';
import {quoteLocalV3V2} from '../v3-local-quote-v2.mjs';
const D=JSON.parse(readFileSync(new URL('../../docs/evidence/base-2026-12-31-v3-four-pool-quote-declaration.json',import.meta.url)));
const Q=1n<<96n,L=1000000000000n,ceil=(a,b)=>(a+b-1n)/b;
function snapshot(i,over={}){
 const p=D.pools[i],spacing=p.feePips===100?1:10;
 return {poolAddress:p.poolId,venue:p.venue,token0:p.token0,token1:p.token1,feePips:String(p.feePips),tickSpacing:spacing,sqrtPriceX96:String(Q),tick:0,liquidity:String(L),lmPool:null,block:D.head,bitmapWords:[{word:-1,bitmap:'0',ticks:[]},{word:0,bitmap:'0',ticks:[]}],...over};
}
const quote=(s,a='10000',tokenIn=s.token0)=>quoteLocalV3V2({snapshot:s,tokenIn,amountInUnits:a});
test('synthetic 500-pip exact fee rounding and two-direction independent rational vector',()=>{
 for(const i of [2,3]){
  const s=snapshot(i),net=9995n,down=ceil(L*Q*Q,L*Q+net*Q),up=Q+net*Q/L;
  for(const [token,price,out] of [[s.token0,down,L*(Q-down)/Q],[s.token1,up,L*Q*(up-Q)/(up*Q)]]){
   const q=quote(s,'10000',token);assert.equal(q.status,'quoted',JSON.stringify(q));assert.equal(q.amountOutUnits,String(out));assert.equal(q.finalSqrtPriceX96,String(price));assert.equal(q.consumedInputUnits,'10000');assert.equal(q.initializedTicksCrossed,0);assert.equal(q.executable,false);
  }
 }
});
test('synthetic 100-pip scope preserves v1 outputs, no widened arbitrary scope',()=>{
 for(const i of [0,1])for(const token of [snapshot(i).token0,snapshot(i).token1]){
  const s=snapshot(i),args={snapshot:s,tokenIn:token,amountInUnits:'10000'};assert.deepEqual(quoteLocalV3V2(args),quoteLocalV3(args));
 }
 for(const s of [snapshot(2,{poolAddress:'0x'+'9'.repeat(40)}),snapshot(2,{venue:'uniswap-v3'}),snapshot(2,{tickSpacing:1}),snapshot(2,{feePips:'100'}),snapshot(0,{tickSpacing:10}),snapshot(0,{block:{...D.head,number:'77474372'}}),snapshot(2,{block:{...D.head,parentHash:'0x'+'9'.repeat(64)}}),snapshot(2,{token0:'0x'+'1'.repeat(40)})]){
  assert.equal(quote(s).status,'unavailable',JSON.stringify(s));
 }
});
test('frozen v1 arithmetic and graph source hashes unchanged',()=>{
 const sha=name=>createHash('sha256').update(readFileSync(new URL('../'+name,import.meta.url))).digest('hex');
 assert.equal(sha('v3-local-quote.mjs'),'8c4136f8d4f3071f138c0e4dfb2d0af82b1b9b7ec5c4c28593e00b6bc6e7c15b');assert.equal(sha('local-route-search.mjs'),'8d42554b9f07384a795f8feca492aa41c46fc491081588d5790a8f1df4d0e403');
});
test('synthetic 500-pip spacing10 crossing with independent integer deltas and two signed liquidity changes',()=>{
 const s=snapshot(2,{liquidity:'1000000',bitmapWords:[
  {word:-1,bitmap:String(1n<<255n),ticks:[{tick:-10,liquidityGross:'200000',liquidityNet:'200000'}]},
  {word:0,bitmap:'2',ticks:[{tick:10,liquidityGross:'200000',liquidityNet:'200000'}]}
 ]});
 const fee=n=>ceil(n*500n,999500n);
 for(const down of [true,false]){
  const p=sqrtPriceAtTick(down?-10:10),l=1000000n,nextL=down?800000n:1200000n;
  const firstIn=down?ceil(l*Q*(Q-p),p*Q):ceil(l*(p-Q),Q);
  const firstOut=down?l*(Q-p)/Q:l*Q*(p-Q)/(p*Q);
  const remaining=1000n-firstIn-fee(firstIn),usable=remaining*999500n/1000000n;
  const end=down?ceil(nextL*Q*p,nextL*Q+usable*p):p+usable*Q/nextL;
  const secondOut=down?nextL*(p-end)/Q:nextL*Q*(end-p)/(end*p);
  const q=quote(s,'1000',down?s.token0:s.token1);
  assert.equal(q.status,'quoted',JSON.stringify(q));assert.equal(q.amountOutUnits,String(firstOut+secondOut));assert.equal(q.finalSqrtPriceX96,String(end));assert.equal(q.initializedTicksCrossed,1);
 }
 const missing={...s,bitmapWords:s.bitmapWords.slice(0,1)};assert.deepEqual(quote(missing,'1000',s.token1).reasonCodes,['unknown_bitmap_word']);
});
test('v2 exact arithmetic implementation body is identical to frozen v1 outside scope validation and shared tick math',()=>{
 const v1=readFileSync(new URL('../v3-local-quote.mjs',import.meta.url),'utf8'),v2=readFileSync(new URL('../v3-local-quote-v2.mjs',import.meta.url),'utf8');
 assert.equal(v1.slice(v1.indexOf('function bitmapAt')).replace('export function quoteLocalV3(args={})','export function quoteLocalV3V2(args={})'),v2.slice(v2.indexOf('function bitmapAt')));
 assert.equal(v1.slice(v1.indexOf('function wordPosition'),v1.indexOf('function bitmapAt')).replace("  check(fee===100n,'unsupported_fee_tier');","  check(snapshotInScope(s),'fixed_v2_pool_scope_mismatch');"),v2.slice(v2.indexOf('function wordPosition'),v2.indexOf('function bitmapAt')));
});
test('fixed four-pool graph retains 24 ordered paths, same-venue cross-tier, exact chained input, missing snapshots',async()=>{
 const {searchLocalRoutesV2}=await import('../local-route-search-v2.mjs');
 const ss=[0,1,2,3].map(i=>snapshot(i,{liquidity:String(10n**20n)}));
 const result=searchLocalRoutesV2({snapshots:ss});assert.equal(result.rows.length,24);assert.ok(result.coverage.uniqueQuoteCalls<=32);assert.equal(result.coverage.uniqueQuoteCalls+result.coverage.cacheHits,48);assert.equal(result.coverage.quotedRows,24);
 assert.equal(result.rows.filter(r=>r.venues[0]===r.venues[1]).length,8);
 for(const [i,r] of result.rows.entries()){
  assert.deepEqual(r.poolIds,D.rows[i].poolIds);assert.equal(r.principalUnits,D.rows[i].principalUnits);assert.equal(r.legs[1].amountInUnits,r.legs[0].amountOutUnits);assert.equal(r.returnedUnits,r.legs[1].amountOutUnits);assert.equal(r.estimatedNetUsdcUnits,null);assert.equal(r.executable,false);assert.equal(r.candidateEligible,false);
 }
 const partial=searchLocalRoutesV2({snapshots:ss.slice(0,2)});assert.equal(partial.rows.length,24);assert.equal(partial.coverage.quotedRows,4);assert.equal(partial.coverage.unavailableRows,20);
 assert.throws(()=>searchLocalRoutesV2({snapshots:[ss[0],ss[0]]}));assert.throws(()=>searchLocalRoutesV2({snapshots:[{...ss[0],tickSpacing:10}]}));
});

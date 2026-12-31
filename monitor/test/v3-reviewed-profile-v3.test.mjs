// Synthetic metadata and synthetic prices/liq/bitmap. Actual addresses
// and exact block labels define scope only; NOT an actual chain observation.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {REVIEWED_V3 as P,assessReviewedV3Input} from '../v3-reviewed-profile-v3.mjs';
import {quoteReviewedV3} from '../v3-reviewed-quote-v3.mjs';
import {quoteLocalV3} from '../v3-local-quote.mjs';
import {quoteLocalV3V2} from '../v3-local-quote-v2.mjs';
const Q=1n<<96n;
const fixture=(p,spacing=p.priorTickSpacing??(p.feePips===100?1:10))=>{
 const snapshot={poolAddress:p.poolId,venue:p.venue,token0:p.token0,token1:p.token1,feePips:String(p.feePips),tickSpacing:spacing,sqrtPriceX96:String(Q),tick:0,liquidity:String(10n**20n+BigInt('0x'+p.poolId.slice(2,10))),lmPool:null,block:P.targetHead,bitmapWords:[{word:0,bitmap:'0',ticks:[]},{word:-1,bitmap:'0',ticks:[]}]};
 const observation={callerAttested:true,metadataReceiptSHA256:'a'.repeat(64),stateReceiptSHA256:'b'.repeat(64),block:P.targetHead,poolId:p.poolId,registeredPool:p.poolId,factory:p.factory,venue:p.venue,token0:p.token0,token1:p.token1,feePips:p.feePips,metadataRuntimeHash:'0x'+'c'.repeat(64),stateRuntimeHash:'0x'+'c'.repeat(64),precision:p.precision,tickSpacing:spacing,factoryTickSpacing:null};
 return {snapshot,observation};
};
const quote=f=>quoteReviewedV3({...f,tokenIn:f.snapshot.token0,amountInUnits:'10000'});
test('fixed scope and exact integer parity with archival v1/v2 on equivalent covered synthetic state',()=>{
 assert.equal(P.pools.length,12);assert.equal(P.paths.length,152);assert.equal(P.rows.length,304);assert.equal(P.expectedQuoteLegOccurrences,864);
 const wethUsdc=P.pools.filter(p=>p.precision.join(',')==='18,6');let v2=0,v1=0;
 for(const p of wethUsdc){const f=fixture(p),args={snapshot:f.snapshot,tokenIn:f.snapshot.token0,amountInUnits:'10000'};
 assert.deepEqual(quote(f),quoteLocalV3V2(args));v2++;if(p.feePips===100){assert.deepEqual(quote(f),quoteLocalV3(args));v1++;}}
 assert.equal(v2,4);assert.equal(v1,2);
 const unknown=P.pools.find(p=>p.precision.join(',')==='6,8'&&p.feePips===500);const f=fixture(unknown,7);
 assert.equal(assessReviewedV3Input(f.snapshot,f.observation),null);assert.equal(quote(f).status,'quoted'); // synthetic getter 7, no assumed tier spacing
});
test('missing/unknown exact getter metadata, cross-pool, runtime, precision, spacing and block mismatch abstain',()=>{
 const p=P.pools.find(p=>p.priorTickSpacing===null),f=fixture(p);
 for(const [o,reason] of [[undefined,'independent_metadata_missing'],[{...f.observation,tickSpacing:null},'fee_spacing_unverified_or_mismatch'],[{...f.observation,factoryTickSpacing:99},'factory_spacing_unverified_or_mismatch'],[{...f.observation,poolId:P.pools.find(q=>q!==p).poolId},'metadata_identity_mismatch'],[{...f.observation,precision:[99,99]},'metadata_precision_mismatch'],[{...f.observation,stateRuntimeHash:'0x'+'d'.repeat(64)},'metadata_runtime_mismatch'],[{...f.observation,block:{...P.targetHead,number:'77474372'}},'metadata_identity_mismatch']]){
  const q=quote({...f,observation:o});assert.equal(q.status,'unavailable');assert.deepEqual(q.reasonCodes,[reason]);
 }
 assert.equal(quote({...f,snapshot:{...f.snapshot,block:{...P.targetHead,number:'77474372'}}}).status,'unavailable');
});
test('frozen arithmetic references unchanged',()=>{
 const sha=name=>createHash('sha256').update(readFileSync(new URL('../'+name,import.meta.url))).digest('hex');
 assert.equal(sha('v3-local-quote.mjs'),'8c4136f8d4f3071f138c0e4dfb2d0af82b1b9b7ec5c4c28593e00b6bc6e7c15b');
 assert.equal(sha('v3-local-quote-v2.mjs'),'a9423e23b8234f524e328109d691fa0b8456391d124aefd3881f29bf3a67af2a');
});
test('synthetic graph retains all 304 rows and every route, including >64; exact chaining, same-venue distinct pools, explicit caps',async()=>{
 const {searchReviewedV3}=await import('../v3-reviewed-graph-v3.mjs');
 const entries=P.pools.map(p=>fixture(p)),result=searchReviewedV3({entries});
 assert.equal(result.rows.length,304);assert.equal(result.coverage.quotedRows,304);assert.equal(result.coverage.unsearchedRows,0);
 assert.equal(result.coverage.uniqueQuoteCalls+result.coverage.cacheHits,864);
 for(let i=0;i<304;i++){
  const r=result.rows[i],expected=P.rows[i];assert.deepEqual(r.poolIds,expected.poolIds);assert.equal(r.principalUnits,expected.principalUnits);assert.equal(r.legs.length,expected.poolIds.length);
  assert.equal(new Set(r.poolIds).size,r.poolIds.length);assert.equal(r.legs[0].amountInUnits,r.principalUnits);
  for(let j=1;j<r.legs.length;j++)assert.equal(r.legs[j].amountInUnits,r.legs[j-1].amountOutUnits);
  assert.equal(r.returnedUnits,r.legs.at(-1).amountOutUnits);assert.equal(r.estimatedNetUsdcUnits,null);assert.equal(r.candidateEligible,false);
 }
 const limited=searchReviewedV3({entries,maximumQuoteCalls:1});assert.equal(limited.rows.length,304);assert.equal(limited.coverage.uniqueQuoteCalls,1);assert.ok(limited.coverage.unsearchedRows>0);assert.equal(limited.coverage.quotedRows+limited.coverage.withheldRows+limited.coverage.withheldBudgetRows+limited.coverage.unsearchedRows,304);
 const incomplete=searchReviewedV3({entries:entries.slice(0,1)});assert.equal(incomplete.rows.length,304);assert.equal(incomplete.coverage.withheldRows,304);assert.equal(incomplete.coverage.uniqueQuoteCalls,0);
 const unverified=searchReviewedV3({entries:entries.map((f,i)=>i===0?{snapshot:f.snapshot}:f)});assert.ok(unverified.coverage.withheldRows>0);assert.ok(unverified.rows.every(r=>r.status!=='local_amount_estimate_only'||!r.poolIds.includes(entries[0].snapshot.poolAddress)));
 assert.throws(()=>searchReviewedV3({entries:[entries[0],entries[0]]}));assert.throws(()=>searchReviewedV3({entries,maximumQuoteCalls:865}));
});
test('v3 byte-for-byte mathematical body is unchanged relative to v2, aside from profile input plumbing',()=>{
 const v2=readFileSync(new URL('../v3-local-quote-v2.mjs',import.meta.url),'utf8'),v3=readFileSync(new URL('../v3-reviewed-quote-v3.mjs',import.meta.url),'utf8');
 assert.equal(v2.slice(v2.indexOf('function bitmapAt')).replace('export function quoteLocalV3V2(args={})','export function quoteReviewedV3(args={})').replace('const {snapshot,tokenIn,amountInUnits,maxSteps=64}=args;','const {snapshot,observation,tokenIn,amountInUnits,maxSteps=64}=args;').replace('const state=validateSnapshot(snapshot);','const state=validateSnapshot(snapshot,observation);'),v3.slice(v3.indexOf('function bitmapAt')));
});

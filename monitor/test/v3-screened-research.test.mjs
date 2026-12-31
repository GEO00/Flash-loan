import test from 'node:test';
import assert from 'node:assert/strict';
import {REVIEWED_V3 as P} from '../v3-reviewed-profile-v3.mjs';
import {sqrtPriceAtTick} from '../v3-local-quote.mjs';
import {loadPinnedTwelveInputs} from '../v3-reviewed-pinned-parity-v3.mjs';
import {searchScopedPreparedV4} from '../v3-reviewed-prepared-safe.mjs';
import {searchScreenedHistorical} from '../v3-screened-research.mjs';
const key=r=>[r.principalUnits,...r.poolIds].join('|');
const synthetic=(p,i)=>{
  const spacing=p.priorTickSpacing??(p.feePips===100?1:10),tick=(i%2===0?1:-1)*spacing*120,w=Math.floor(tick/spacing/256);
  const snapshot={poolAddress:p.poolId,venue:p.venue,token0:p.token0,token1:p.token1,feePips:String(p.feePips),tickSpacing:spacing,sqrtPriceX96:String(sqrtPriceAtTick(tick)),tick,liquidity:String(10n**24n),lmPool:null,block:{...P.targetHead},bitmapWords:[w-1,w,w+1].map(word=>({word,bitmap:'0',ticks:[]}))};
  const observation={callerAttested:true,metadataReceiptSHA256:'a'.repeat(64),stateReceiptSHA256:'b'.repeat(64),block:{...P.targetHead},poolId:p.poolId,registeredPool:p.poolId,factory:p.factory,venue:p.venue,token0:p.token0,token1:p.token1,feePips:p.feePips,metadataRuntimeHash:'0x'+'c'.repeat(64),stateRuntimeHash:'0x'+'c'.repeat(64),precision:[...p.precision],tickSpacing:spacing,factoryTickSpacing:null};
  return {snapshot,observation};
};
test('actual bounded historical comparison preserves 304 rows with nulls for 266 screened, evaluates 38 inconclusive and rejects current admission',async()=>{
 const {entries,direct}=await loadPinnedTwelveInputs(),result=searchScreenedHistorical({entries}),full=searchScopedPreparedV4({entries}),byDirect=new Map(direct.rows.map(r=>[key(r),r])),byFull=new Map(full.rows.map(r=>[key(r),r]));
 assert.deepEqual(result.coverage,{plannedRows:304,retainedRows:304,conditionallyScreenedRows:266,boundPositiveInconclusiveRows:38,boundWithheldRows:0,nonscreenedRows:38,localQuotedRows:0,localWithheldRows:38,withheldBudgetRows:0,unsearchedBudgetRows:0,preparedPoolCount:1,uniqueQuoteCalls:2,maximumQuoteCalls:864,cacheHits:36});
 let screenedDirect=0,screenedDirectUnavailable=0,uncertainDirect=0,uncertainUnavailable=0;
 for(const row of result.rows){
  const d=byDirect.get(key(row)),f=byFull.get(key(row));assert.ok(d&&f);assert.equal(row.candidateEligible,false);assert.equal(row.executable,false);
  if(row.status==='historical_conditionally_screened_not_quoted'){
   assert.ok(BigInt(row.grossUpperUsdcUnits)<=0n);assert.equal(row.legs.length,0);assert.equal(row.returnedUnits,null);assert.equal(row.grossUsdcUnits,null);
   if(d.returnedUnits!==null){screenedDirect++;assert.ok(BigInt(d.grossUsdcUnits)<=BigInt(row.grossUpperUsdcUnits));}else screenedDirectUnavailable++;
  }else{
   assert.equal(row.boundStatus,'inconclusive_positive_ceiling');assert.equal(row.status,f.status);assert.equal(row.returnedUnits,f.returnedUnits);assert.equal(row.grossUsdcUnits,f.grossUsdcUnits);
   assert.equal(row.legs.length,f.legs.length);for(let i=0;i<row.legs.length;i++)for(const k of ['poolId','tokenIn','tokenOut','amountInUnits','amountOutUnits','reasonCodes','status','finalSqrtPriceX96','initializedTicksCrossed'])assert.deepEqual(row.legs[i][k],f.legs[i][k]);
   if(d.returnedUnits!==null){uncertainDirect++;assert.ok(BigInt(d.grossUsdcUnits)<0n);}else uncertainUnavailable++;
  }
 }
 assert.deepEqual([screenedDirect,screenedDirectUnavailable,uncertainDirect,uncertainUnavailable],[254,12,34,4]);
 assert.equal(result.currentVerified,false);assert.equal(result.candidateEligible,false);
});
test('synthetic possible positive output remains local estimate only, never an executable candidate',()=>{
 const entries=P.pools.map(synthetic),r=searchScreenedHistorical({entries}),full=searchScopedPreparedV4({entries}),f=new Map(full.rows.map(x=>[key(x),x]));
 assert.ok(r.coverage.conditionallyScreenedRows>0);assert.ok(r.coverage.localQuotedRows>0);
 const estimates=r.rows.filter(x=>x.status==='local_amount_estimate_only');assert.ok(estimates.some(x=>BigInt(x.grossUsdcUnits)>0n));
 for(const x of estimates){assert.equal(x.returnedUnits,f.get(key(x)).returnedUnits);assert.equal(x.candidateEligible,false);assert.equal(x.executable,false);}
});
test('missing/invalid scope, unknown evidence and quote budgets cannot silently disappear',()=>{
 const entries=P.pools.map(synthetic);
 const empty=searchScreenedHistorical({entries:[]});
 assert.equal(empty.coverage.conditionallyScreenedRows,0);assert.equal(empty.coverage.boundWithheldRows,304);assert.equal(empty.coverage.localWithheldRows,304);assert.equal(empty.coverage.uniqueQuoteCalls,0);
 const missingMetadata=searchScreenedHistorical({entries:entries.map((f,i)=>i===0?{snapshot:f.snapshot}:f)});
 assert.ok(missingMetadata.coverage.boundWithheldRows>0);assert.ok(missingMetadata.rows.filter(r=>r.poolIds.includes(entries[0].snapshot.poolAddress)).every(r=>r.boundStatus==='withheld'&&r.returnedUnits===null));
 const limited=searchScreenedHistorical({entries,maximumQuoteCalls:1});
 assert.equal(limited.coverage.uniqueQuoteCalls,1);assert.ok(limited.coverage.unsearchedBudgetRows+limited.coverage.withheldBudgetRows>0);assert.equal(limited.rows.length,304);
 for(const bad of [{entries:[entries[0],entries[0]]},{entries,maximumQuoteCalls:865},{entries:[{snapshot:{...entries[0].snapshot,block:{...P.targetHead,number:'1'}}}]}])assert.throws(()=>searchScreenedHistorical(bad),/invalid_screened_scope/);
});

// Synthetic attribution/denominator and fail-closed comparison tests;
// using same model to construct fixture is NOT arithmetic parity proof.
import test from 'node:test';import assert from 'node:assert/strict';
import {REVIEWED_V3 as P} from '../v3-reviewed-profile-v3.mjs';
import {searchReviewedV3} from '../v3-reviewed-graph-v3.mjs';
import {compareReviewedTwelve} from '../v3-reviewed-parity-v3.mjs';
const Q=1n<<96n;
const entries=P.pools.map(p=>{
 const spacing=p.priorTickSpacing??(p.feePips===100?1:10),snapshot={poolAddress:p.poolId,venue:p.venue,token0:p.token0,token1:p.token1,feePips:String(p.feePips),tickSpacing:spacing,sqrtPriceX96:String(Q),tick:0,liquidity:String(10n**20n+BigInt('0x'+p.poolId.slice(2,10))),lmPool:null,block:P.targetHead,bitmapWords:[{word:0,bitmap:'0',ticks:[]},{word:-1,bitmap:'0',ticks:[]}]};
 const observation={callerAttested:true,metadataReceiptSHA256:'a'.repeat(64),stateReceiptSHA256:'b'.repeat(64),block:P.targetHead,poolId:p.poolId,registeredPool:p.poolId,factory:p.factory,venue:p.venue,token0:p.token0,token1:p.token1,feePips:p.feePips,metadataRuntimeHash:'0x'+'c'.repeat(64),stateRuntimeHash:'0x'+'c'.repeat(64),precision:p.precision,tickSpacing:spacing,factoryTickSpacing:null};
 return {snapshot,observation};
});
const graph=searchReviewedV3({entries});
const fixture=()=>({status:'observed',head:P.targetHead,currentVerified:false,executable:false,rows:graph.rows.map(r=>({principalUnits:r.principalUnits,poolIds:r.poolIds,status:'quoted_historical_only',legs:r.legs.map(l=>({...l,sqrtPriceX96After:l.finalSqrtPriceX96})),returnedUnits:r.returnedUnits,grossUsdcUnits:r.grossUsdcUnits,executable:false}))});
test('synthetic every row/unique leg retained and local missing pool cannot disappear from denominator',()=>{
 const a=fixture(),full=compareReviewedTwelve({archive:a,entries});
 assert.equal(full.coverage.retainedRows,304);assert.equal(full.coverage.rows.exact,304);
 assert.equal(full.coverage.directUniqueQuotedLegs,full.coverage.uniqueLegs.exact);
 const partial=compareReviewedTwelve({archive:a,entries:entries.slice(1)});
 assert.equal(partial.coverage.retainedRows,304);assert.ok(partial.coverage.rows.local_withheld>0);assert.equal(partial.coverage.rows.exact+partial.coverage.rows.local_withheld,304);
 assert.equal(partial.executable,false);
});
test('synthetic direct quote unavailable retained separately, no numeric inference from local model',()=>{
 const a=fixture(),first=a.rows[0].legs[0];
 let n=0;for(const row of a.rows){
  const l=row.legs[0];if(l.poolId===first.poolId&&l.tokenIn===first.tokenIn&&l.amountInUnits===first.amountInUnits){
   row.legs=[{poolId:l.poolId,venue:l.venue,feePips:l.feePips,tokenIn:l.tokenIn,tokenOut:l.tokenOut,amountInUnits:l.amountInUnits,status:'unavailable',reason:'clipped_price_limit_quote'}];row.status='quote_unavailable';row.returnedUnits=row.grossUsdcUnits=null;n++;
  }
 }
 const out=compareReviewedTwelve({archive:a,entries});assert.equal(out.coverage.rows.direct_unavailable,n);assert.equal(out.coverage.directUniqueUnavailableLegs,1);
 assert.equal(out.coverage.unavailableLegs.localQuoteWithoutDirectReference,1);assert.equal(out.currentVerified,false);
});
test('synthetic tampering scope, raw chain, or conflicting direct quote fails closed',()=>{
 for(const change of [a=>a.rows.splice(0,1),a=>a.rows[0].legs[0].tokenIn=P.assets[1].address,a=>a.rows[0].legs[1].amountInUnits='1',a=>a.rows[0].legs[0].sqrtPriceX96After='1234']){
  const a=fixture();change(a);assert.throws(()=>compareReviewedTwelve({archive:a,entries}));
 }
});

// Synthetic fixtures only, plus independent frozen actual replay below.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {REVIEWED_V3 as P} from '../v3-reviewed-profile-v3.mjs';
import {sqrtPriceAtTick} from '../v3-local-quote.mjs';
import {boundReviewedV3Leg,boundReviewedV3Routes} from '../v3-spot-bound.mjs';
import {prepareScopedV3SpotBound,boundPreparedV3Routes} from '../v3-spot-bound-prepared-v2.mjs';
import {loadPinnedTwelveInputs} from '../v3-reviewed-pinned-parity-v3.mjs';
const sha=b=>createHash('sha256').update(b).digest('hex');
const fixture=(p,tick=0)=>{const spacing=p.feePips===100?1:10;return {snapshot:{poolAddress:p.poolId,venue:p.venue,token0:p.token0,token1:p.token1,feePips:String(p.feePips),tickSpacing:spacing,tick,sqrtPriceX96:String(sqrtPriceAtTick(tick)),liquidity:'1000000',lmPool:null,block:{...P.targetHead},bitmapWords:[{word:-1,bitmap:'0',ticks:[]},{word:0,bitmap:'0',ticks:[]}]},observation:{callerAttested:true,metadataReceiptSHA256:'a'.repeat(64),stateReceiptSHA256:'b'.repeat(64),block:{...P.targetHead},poolId:p.poolId,registeredPool:p.poolId,factory:p.factory,venue:p.venue,token0:p.token0,token1:p.token1,feePips:p.feePips,metadataRuntimeHash:'0x'+'c'.repeat(64),stateRuntimeHash:'0x'+'c'.repeat(64),precision:[...p.precision],tickSpacing:spacing,factoryTickSpacing:null}}};
const args=(f,t=f.snapshot.token0,n='10000')=>({poolId:f.snapshot.poolAddress,block:{...f.snapshot.block},metadataReceiptSHA256:f.observation.metadataReceiptSHA256,stateReceiptSHA256:f.observation.stateReceiptSHA256,tokenIn:t,amountInUnits:n});
test('synthetic full output equivalence, fee floors, unknown bitmap liquidity and invalid input precedence',()=>{
 const entries=P.pools.map((p,i)=>fixture(p,i%2?10:0));assert.deepEqual(boundPreparedV3Routes({entries}),boundReviewedV3Routes({entries}));
 for(const f of entries){for(const t of [f.snapshot.token0,f.snapshot.token1])for(const n of ['0','1','10000','100000000000000000000','bad']){
  const v1=boundReviewedV3Leg({...f,tokenIn:t,amountInUnits:n}),v2=prepareScopedV3SpotBound(f).bound(args(f,t,n));assert.deepEqual(v2,v1);
 }}
 const f=entries[0];f.snapshot.bitmapWords=[{word:0,bitmap:'0',ticks:[]}];f.snapshot.liquidity='0';
 assert.deepEqual(prepareScopedV3SpotBound(f).bound(args(f)),boundReviewedV3Leg({...f,tokenIn:f.snapshot.token0,amountInUnits:'10000'}));
 const bad=fixture(P.pools[0]);bad.snapshot.tick=8;
 for(const n of ['bad','10000'])assert.deepEqual(prepareScopedV3SpotBound(bad).bound(args(bad,bad.snapshot.token0,n)),boundReviewedV3Leg({...bad,tokenIn:bad.snapshot.token0,amountInUnits:n}));
});
test('synthetic prepared provenance is immutable, all rebinds fail, mutation requires fresh search',()=>{
 const f=fixture(P.pools[0]),binding=args(f),prepared=prepareScopedV3SpotBound(f),before=prepared.bound(binding);
 assert.ok(Object.isFrozen(prepared));assert.ok(Object.isFrozen(prepared.block));
 f.snapshot.sqrtPriceX96=String(sqrtPriceAtTick(100));f.snapshot.tick=100;f.snapshot.block.hash='0x'+'9'.repeat(64);f.observation.metadataReceiptSHA256='d'.repeat(64);f.observation.precision[0]=99;
 assert.deepEqual(prepared.bound(binding),before);
 for(const b of [{...binding,poolId:P.pools[1].poolId},{...binding,block:{...binding.block,hash:'0x'+'9'.repeat(64)}},{...binding,stateReceiptSHA256:'d'.repeat(64)},{...binding,metadataReceiptSHA256:'e'.repeat(64)},{...binding,amountInUnits:'10000',sqrtPriceX96:'1'}]){
  assert.equal(prepared.bound(b).status,'withheld');assert.equal(prepared.bound(b).amountOutUpperUnits,null);
 }
 assert.equal(prepareScopedV3SpotBound(f).status,'withheld');
 const missing=fixture(P.pools[1]);missing.observation=undefined;
 assert.equal(prepareScopedV3SpotBound(missing).bound({}).reason,'independent_metadata_missing');
});
test('frozen actual 304 rows and every 341 quoted plus four unavailable direct leg bounds equal prepared V2',async()=>{
 const {entries,withheld}=await loadPinnedTwelveInputs();assert.equal(withheld.length,0);
 const packed=readFileSync(new URL('../../docs/evidence/base-2026-12-31-v3-12pool-spot-bound.json.gz',import.meta.url));assert.equal(sha(packed),'08fd6971dc2a3de5c4a130c16fa8eaaf1108d4c860dbe914fddecd4795e0ec5c');const raw=gunzipSync(packed,{maxOutputLength:1514346});assert.equal(sha(raw),'f390520b8612b640d00d2ab90bddb2c25b7a338efc9a4c13641f887b458be892');const saved=JSON.parse(raw);
 const v1=boundReviewedV3Routes({entries}),v2=boundPreparedV3Routes({entries});assert.deepEqual(v2,v1);assert.deepEqual(v2.rows,saved.rows.map(r=>r.bound));
 const prepared=new Map(entries.map(f=>[f.snapshot.poolAddress.toLowerCase(),{f,p:prepareScopedV3SpotBound(f)}]));
 assert.equal(saved.independentQuotedLegs.length,341);assert.equal(saved.directUnavailableLegs.length,4);
 for(const l of [...saved.independentQuotedLegs,...saved.directUnavailableLegs]){const {f,p}=prepared.get(l.direct.poolId);assert.deepEqual(p.bound(args(f,l.direct.tokenIn,l.direct.amountInUnits)),l.bound);}
 assert.equal(v2.currentVerified,false);assert.equal(v2.executable,false);assert.equal(v2.candidateEligible,false);
});

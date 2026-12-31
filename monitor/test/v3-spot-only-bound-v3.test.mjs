import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {Interface} from 'ethers';
import {REVIEWED_V3 as P} from '../v3-reviewed-profile-v3.mjs';
import {sqrtPriceAtTick} from '../v3-local-quote.mjs';
import {spotSlot0ReceiptSHA256,prepareSpotOnlyV3,boundSpotOnlyV3Routes} from '../v3-spot-only-bound-v3.mjs';
import {comparePinnedSpotOnlyV3} from '../v3-spot-only-bound-replay-v3.mjs';
const sha=b=>createHash('sha256').update(b).digest('hex');
const iface=p=>new Interface([p.venue==='pancakeswap-v3'?'function slot0() view returns(uint160,int24,uint16,uint16,uint16,uint32,bool)':'function slot0() view returns(uint160,int24,uint16,uint16,uint16,uint8,bool)']);
function synthetic(p,tick=0){
 const i=iface(p),price=sqrtPriceAtTick(tick),slot0Receipt={id:1,method:'eth_call',params:[{to:p.poolId,data:i.encodeFunctionData('slot0')},P.targetHead.hash],result:i.encodeFunctionResult('slot0',[price,tick,0,1,1,0,true])};
 return {chainId:8453,poolId:p.poolId,venue:p.venue,token0:p.token0,token1:p.token1,feePips:p.feePips,tickSpacing:p.priorTickSpacing??(p.feePips===500?10:1),sqrtPriceX96:String(price),tick,block:{...P.targetHead},precision:[...p.precision],registeredPool:p.poolId,factory:p.factory,metadataRuntimeHash:'0x'+'a'.repeat(64),stateRuntimeHash:'0x'+'a'.repeat(64),metadataReceiptSHA256:'b'.repeat(64),stateReceiptSHA256:'c'.repeat(64),slot0ReceiptSHA256:spotSlot0ReceiptSHA256(slot0Receipt),slot0Receipt,factoryTickSpacing:null,sourceType:'independent_historical_spot_projection',callerAttested:true};
}
const callArgs=s=>({poolId:s.poolId,block:{...s.block},metadataReceiptSHA256:s.metadataReceiptSHA256,stateReceiptSHA256:s.stateReceiptSHA256,slot0ReceiptSHA256:s.slot0ReceiptSHA256,tokenIn:s.token0,amountInUnits:'10000'});
test('synthetic exact raw slot0 contract without liquidity or bitmap provides conditional ceiling, not amount quote',()=>{
 const spots=P.pools.map(p=>synthetic(p));const r=boundSpotOnlyV3Routes({spots});assert.equal(r.rows.length,304);assert.equal(r.coverage.nonpositiveCeilings,304);
 for(const s of spots){const p=prepareSpotOnlyV3(s),b=p.bound(callArgs(s));assert.equal(p.status,'prepared_historical_spot_only');assert.equal(b.amountOutUpperUnits,String(10000n*(1000000n-BigInt(s.feePips))/1000000n));assert.equal(b.executable,false);assert.equal(b.currentVerified,false);assert.equal(b.candidateEligible,false);}
 assert.equal(boundSpotOnlyV3Routes({spots:[]}).coverage.withheld,304);
});
test('synthetic mutation rejects wrong chain/head/pool/precision/runtime/fees/receipt, fabricated bitmap and prior-attested mismatch',()=>{
 const s=synthetic(P.pools[0]),base=callArgs(s),mutations=[
  {...s,chainId:1},{...s,block:{...s.block,hash:'0x'+'d'.repeat(64)}},{...s,factory:P.pools[1].poolId},{...s,registeredPool:P.pools[1].poolId},
  {...s,precision:[99,99]},{...s,stateRuntimeHash:'0x'+'d'.repeat(64)},{...s,feePips:3000},{...s,metadataReceiptSHA256:'0'.repeat(64)},
  {...s,callerAttested:false},{...s,bitmapWords:[]},{...s,liquidity:'1'},{...s,sqrtPriceX96:'1'},{...s,tick:s.tick+1},
  {...s,slot0Receipt:{...s.slot0Receipt,id:2}},{...s,slot0ReceiptSHA256:'e'.repeat(64)}
 ];
 for(const m of mutations){const r=prepareSpotOnlyV3(m);assert.equal(r.status,'withheld',JSON.stringify(m));assert.equal(r.bound(base).amountOutUpperUnits,null);}
 const changed=structuredClone(s);changed.slot0Receipt.params[0].to=P.pools[1].poolId;changed.slot0ReceiptSHA256=spotSlot0ReceiptSHA256(changed.slot0Receipt);assert.equal(prepareSpotOnlyV3(changed).status,'withheld');
 const unlocked=structuredClone(s);unlocked.slot0Receipt.result=iface(P.pools[0]).encodeFunctionResult('slot0',[BigInt(s.sqrtPriceX96),s.tick,0,1,1,0,false]);unlocked.slot0ReceiptSHA256=spotSlot0ReceiptSHA256(unlocked.slot0Receipt);assert.equal(prepareSpotOnlyV3(unlocked).status,'withheld');
 const p=prepareSpotOnlyV3(s),before=p.bound(base);s.sqrtPriceX96='1';s.block.hash='0x'+'e'.repeat(64);s.metadataReceiptSHA256='f'.repeat(64);assert.deepEqual(p.bound(base),before);
 assert.equal(p.bound({...base,slot0ReceiptSHA256:'f'.repeat(64)}).amountOutUpperUnits,null);
 assert.equal(p.bound({...base,block:s.block}).amountOutUpperUnits,null);
});
test('actual independent archives reconstruct 12 slot0 receipts and exactly match all 304 frozen ceilings without bitmap or liquidity input',async()=>{
 const gz=readFileSync(new URL('../../docs/evidence/base-2026-12-31-v3-spot-only-bound-v3.json.gz',import.meta.url));assert.equal(gz.length,24478);assert.equal(sha(gz),'a2d153d8c4e0c78fd7ea4d89f51f903f98138a8343ebfc957d3037857be0d31e');
 const raw=gunzipSync(gz,{maxOutputLength:874011});assert.equal(raw.length,874011);assert.equal(sha(raw),'16fdb1ddb1c933a86b6a77e1c1ef881b416ab1f7282aab6d4809732ff9745135');
 const result=await comparePinnedSpotOnlyV3();assert.deepEqual(result,JSON.parse(raw));
 assert.equal(result.spots.length,12);assert.equal(result.slot0Origins.length,12);assert.equal(result.matchedFrozenBoundRows,304);assert.equal(result.bounds.coverage.nonpositiveCeilings,266);assert.equal(result.bounds.coverage.positiveInconclusiveCeilings,38);
 assert.equal(result.bitmapInputs,0);assert.equal(result.liquidityInputs,0);assert.ok(result.spots.every(s=>!Object.hasOwn(s,'bitmapWords')&&!Object.hasOwn(s,'liquidity')));assert.equal(result.actualNewSpotOnlyReads,0);
 assert.equal(result.currentVerified,false);assert.equal(result.executable,false);
});

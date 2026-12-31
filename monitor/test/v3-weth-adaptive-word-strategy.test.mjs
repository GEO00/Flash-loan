import test from 'node:test';
import assert from 'node:assert/strict';
import {Interface} from 'ethers';
import {sqrtPriceAtTick} from '../v3-local-quote.mjs';
import {deriveWethAdaptiveWordPlan,assessWethAdaptiveFee500Interior} from '../v3-weth-adaptive-word-strategy.mjs';
const WETH='0x4200000000000000000000000000000000000006',USDC='0x833589fcd6edb6e08f4c7c32d4f71b54bda02913',U100='0xb4cb800910b228ed3d0834cf79d697127bbb00e5',U500='0xd0b53d9277642d899df5c87a3966a349a798f224';
const ABI=new Interface(['function tickBitmap(int16) view returns(uint256)','function getPopulatedTicksInWord(address,int16) view returns((int24 tick,int128 liquidityNet,uint128 liquidityGross)[])']);
const noProof=(x)=>{for(const key of ['currentVerified','transportOriginVerified','providerCompletenessProven','callSuccessVerified','tickStateCompleteVerified','amountQuoteComputed','candidateEligible','executable','networkAuthorized'])assert.equal(x[key],false,key);};
const head=(n=1)=>({number:String(80000000+n),hash:'0x'+String(n).padStart(64,'0'),parentHash:'0x'+String(n+8).padStart(64,'0'),timestampSeconds:1799000000});
// Deliberately fabricated phase A spots and provider-head identities: never
// actual pool observations, quote outputs, or real implementation benchmarks.
function phase({t0=-201001,t1=-201101,L1='9000000000000000000',n=1}={}){
 const h=head(n);
 return {sourceType:'offline_caller_phase_a_only',head:h,latestObservedHead:h,snapshots:[[U100,t0,1,100,'9000000000000000000'],[U500,t1,10,500,L1]].map(([poolAddress,tick,tickSpacing,feePips,liquidity])=>({poolAddress,venue:'uniswap-v3',token0:WETH,token1:USDC,feePips:String(feePips),tickSpacing,sqrtPriceX96:String(sqrtPriceAtTick(tick)),tick,liquidity,lmPool:null,block:h}))};
}
function observe(p,bitmap='0',patch={}){
 const plan=deriveWethAdaptiveWordPlan(p);
 assert.equal(plan.status,'offline_word_plan_only');
 return assessWethAdaptiveFee500Interior({phaseA:p,bitmapObservation:{sourceType:'offline_caller_phase_b_only',head:p.head,planSHA256:plan.planSHA256,poolAddress:U500,word:plan.plan.fee500BitmapOnlyWord,bitmap,...patch}});
}
test('negative floor and current spot-derived bounded seven children; no fee500 lens, no prior historical anchors',()=>{
 const p=phase(),d=deriveWethAdaptiveWordPlan(p),r=d.plan;
 assert.equal(d.status,'offline_word_plan_only');noProof(d);
 assert.equal(r.childrenCount,7);assert.equal(r.children.reduce((n,x)=>n+x.gasLimit,0),r.gasCapSum);
 const w100=Math.floor(p.snapshots[0].tick/256),w500=Math.floor(Math.floor(p.snapshots[1].tick/10)/256);
 assert.deepEqual(r.fee100CompleteWords,[w100-1,w100,w100+1]);assert.equal(r.fee500BitmapOnlyWord,w500);
 assert.deepEqual(r.children.filter(c=>c.function==='getPopulatedTicksInWord').map(c=>[ABI.decodeFunctionData(c.function,c.callData)[0].toLowerCase(),Number(ABI.decodeFunctionData(c.function,c.callData)[1])]),r.fee100CompleteWords.map(w=>[U100,w]));
 assert.equal(r.children.filter(c=>c.target===U500).length,1);assert.equal(r.children.at(-1).callData,ABI.encodeFunctionData('tickBitmap',[w500]));
 const changed=deriveWethAdaptiveWordPlan(phase({t0:-198000,t1:-198000,n:2}));assert.notEqual(changed.planSHA256,d.planSHA256);assert.notEqual(changed.plan.fee500BitmapOnlyWord,w500);
 assert.deepEqual(r.principalsUsdcUnits,['10000000','1000000000']);assert.equal(d.rows.length,0);
});
test('strict context; mismatched head, scope, forged current or arbitrary future output field withheld',()=>{
 for(const mutate of [p=>p.latestObservedHead=head(2),p=>p.sourceType='provider_verified_current',p=>p.snapshots[1].feePips='3000',p=>p.snapshots[1].block=head(2),p=>p.futureAmountOutUnits='1000000000',p=>p.snapshots[0].tick+=3,p=>p.snapshots[1].liquidity='0']){
  const p=phase();mutate(p);const r=deriveWethAdaptiveWordPlan(p);assert.equal(r.status,'withheld');assert.equal(r.plan,null);noProof(r);
 }
 const p=phase();for(const patch of [{planSHA256:'0'.repeat(64)},{head:head(2)},{word:0},{bitmap:'0x01'},{bitmap:String(1n<<256n)},{poolAddress:U100}]){
  const r=observe(p,'0',patch);assert.equal(r.status,'withheld');assert.deepEqual(r.rows,[]);noProof(r);
 }
});
test('interior uses fixed USDC principal or conservative upper WETH bound from fee100 phase A price only',()=>{
 const p=phase(),a=BigInt(p.snapshots[0].sqrtPriceX96),r=observe(p);
 assert.equal(r.status,'offline_conditional_coverage_research_only');assert.equal(r.rows.length,4);noProof(r);
 assert.ok(r.rows.every(x=>x.status==='conditional_interior_bound_only'));
 for(const x of r.rows){const n=BigInt(x.principalUsdcUnits),bound=(n*(1n<<192n)+a*a-1n)/(a*a);
  assert.equal(x.inputBoundUnits,x.fee500Position===2?String(bound):String(n));
  assert.equal(x.fee500TokenIn,x.fee500Position===2?WETH:USDC);
  assert.equal(x.quoteEligible,false);assert.equal(x.returnedUnits,null);assert.equal(x.grossUsdcUnits,null);noProof(x);
 }
 assert.equal(r.fee500TickNetKnown,false);assert.equal(r.fee100TickLensResultsVerified,false);
});
test('known next initialized boundary crossing, unknown word and initial exact boundary all abstain',()=>{
 // Low active liquidity and a nearby known initialized tick cause a predicted
 // size to touch/cross it; no tick-net data is requested or extrapolated.
 const p=phase({L1:'1000000000000000'}),compressed=Math.floor(p.snapshots[1].tick/10),w=Math.floor(compressed/256),mask=(1n<<BigInt(compressed-w*256))|(1n<<BigInt(compressed-w*256+1));
 const r=observe(p,String(mask));assert.ok(r.rows.some(x=>x.reason==='tick_or_word_boundary_reached_or_crossed'));
 const unknown=observe(phase({t1:-199690})); // compressed -19969, bit255, upward next word unknown
 assert.ok(unknown.rows.filter(x=>x.fee500Position===1).every(x=>x.reason==='adjacent_word_required'));
 const edge=phase({t1:-201100}),c=Math.floor(edge.snapshots[1].tick/10),b=c-Math.floor(c/256)*256;
 const equality=observe(edge,String(1n<<BigInt(b)));assert.ok(equality.rows.filter(x=>x.fee500Position===2).every(x=>x.reason==='initial_price_not_strictly_inside_word_segment'));
 for(const x of [...r.rows,...unknown.rows,...equality.rows]){assert.equal(x.returnedUnits,null);noProof(x);}
});

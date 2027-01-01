// Actual historical endpoint forward arithmetic, not transaction-local state,
// executable quote, actual fee transfer, mode identification or replay.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {readVerifiedEvidence} from './base-first-v3-prefix-state-runner.mjs';
import {sqrtPriceAtTick,tickAtSqrtPrice} from './v3-local-quote.mjs';
const E='../docs/evidence/',P='base-2027-01-01-first-v3-prefix-state-';
const SHA=Object.freeze({manifest:'a27c5a37a26af3885e3f4abf391bf64be9baaaac33392e2639bbf0de7a2733d0',rg:'5d9850e83d3f5ed683ceab80b781a86f47181d094b04aec0c3c86520b7a92d02',rr:'c25a4891f4097a0aad7421b166a1e422f177206950e1604b4fdd50ec758a4690',jg:'aeb698a92eb38ba14c0aaa47c7fa9dd174f52ee80ea5e1817d06c3eab3741466',jr:'c38ffec519b396af85d9d956540b2f3f0b835d16570d969bd1a9ab9065badd24'});
const SOURCE_PINS=Object.freeze({'./base-first-v3-prefix-state.mjs':'afb2b770c3141f569797f11804b5394ec838f2391f420694cb95238eab4ee025','./base-first-v3-prefix-state-runner.mjs':'9c56672b138073e9093072110a8b0ddc8e31425e3993a64628366bba9acf6459','./v3-local-quote.mjs':'8c4136f8d4f3071f138c0e4dfb2d0af82b1b9b7ec5c4c28593e00b6bc6e7c15b'});
const A={parent:'0x35b7981f2252d859831bcd44b0f58a16e8720250467d1b1d4a280bd7df93e980',event:'0x262870fd925eddbf72fb91426f0260b807b37f4ad3bffd070bc330290888eaa1'};
const TX='0x7e4ecb1d12a18d85e61112207e07d7a03c2ad08851ea9397180875f434c19891';
const Q=1n<<96n,F=1000000n,FEE=500n,MAX256=(1n<<256n)-1n,MAX255=(1n<<255n)-1n,MAX160=(1n<<160n)-1n,MAX128=(1n<<128n)-1n,SPACING=10;
const TICKS=[-302100,-302090,-302080],WORDS=[-119,-118];
const FLAGS=Object.freeze({transactionBodyRootVerified:false,transactionPrestateVerified:false,fullStateVerified:false,completeBitmapObserved:false,allTicksObserved:false,unloggedChangesRuledOut:false,actualHistoricalCallModeVerified:false,observedProtocolFeeTransferVerified:false,actualFeeSplitVerified:false,tokenBalancesVerified:false,permissionlessSettlementVerified:false,allInProfitVerified:false,profitDetermined:false,candidateEligible:false,currentVerified:false,executionAdmitted:false,executable:false});
const ok=(v,r)=>{if(!v)throw Error(r)},eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),sha=x=>createHash('sha256').update(x).digest('hex');
const str=x=>String(x),ceil=(n,d)=>{ok(n>=0n&&d>0n,'arithmetic_domain');return n===0n?0n:1n+(n-1n)/d};
function uint(x,max=MAX256){ok(typeof x==='string'&&/^(?:0|[1-9][0-9]{0,77})$/.test(x),'uint_shape');const n=BigInt(x);ok(n<=max,'uint_bound');return n;}
function negativeMagnitude(x){ok(typeof x==='string'&&/^-[1-9][0-9]{0,77}$/.test(x),'signed_output_shape');return uint(x.slice(1),MAX255);}
function pos(t){const compressed=Math.floor(t/SPACING),word=Math.floor(compressed/256);return {word,bit:compressed-word*256};}
function getWord(bitmap,w){ok(WORDS.includes(w)&&Object.hasOwn(bitmap,String(w)),'unobserved_word');return uint(bitmap[w]);}
function nextUp(bitmap,t){
 const compressed=Math.floor(t/SPACING)+1,w=Math.floor(compressed/256),b=compressed-w*256,bm=getWord(bitmap,w);
 for(let k=b;k<=255;k++)if(bm&(1n<<BigInt(k)))return {tick:(w*256+k)*SPACING,initialized:true,word:w,bit:k};
 return {tick:(w*256+255)*SPACING,initialized:false,word:w,bit:255};
}
function endpoint(a,anchor){
 ok(a&&a.blockHash===A[anchor]&&a.scope==='exact_historical_block_end_not_transaction_prestate'&&a.slot0?.unlocked===true,'anchor_scope');
 // Exact observed feeProtocol 0x44, a divisor of 4 for both token sides.
 // Never interpret this as another proportional fee added to 500 pips.
 ok(a.slot0.feeProtocol===68,'unexpected_fee_protocol');
 const price=uint(a.slot0.sqrtPriceX96,MAX160),liquidity=uint(a.liquidity,MAX128),tick=a.slot0.tick;
 ok(liquidity>0n&&tickAtSqrtPrice(price)===tick,'endpoint_tick_liquidity');
 ok(a.bitmap&&Object.keys(a.bitmap).length===2,'bitmap_scope');
 for(const w of WORDS)getWord(a.bitmap,w);
 ok(Array.isArray(a.ticks)&&eq(a.ticks.map(t=>t.tick),TICKS),'tick_scope');
 for(const row of a.ticks){
  const {word,bit}=pos(row.tick),set=(getWord(a.bitmap,word)&(1n<<BigInt(bit)))!==0n;
  ok(row.word===word&&row.bit===bit&&row.bitSet===set&&row.initialized===set,'tick_bitmap_disagreement');
  // This fixed partial study does not permit initialized crossings; if
  // one of the three selected records changed, fail closed.
  ok(!set&&row.liquidityGross==='0'&&row.liquidityNet==='0'&&row.feeGrowthOutside0X128==='0'&&row.feeGrowthOutside1X128==='0'&&row.tickCumulativeOutside==='0'&&row.secondsPerLiquidityOutsideX128==='0'&&row.secondsOutside===0,'initialized_or_nonzero_tick');
 }
 return {price,liquidity,tick,bitmap:a.bitmap,protocolDivisor:BigInt(a.slot0.feeProtocol>>4)};
}
// Narrow upward amount loop, token1 input / token0 output, source equations
// shared with v3-local-quote.mjs (SqrtPriceMath, SwapMath, TickBitmap).
// The generic engine correctly requires fully hydrated bitmap snapshots;
// this observer consumes only known words and refuses initialized crossings
// without claiming a generic quote or broadening the engine's admission.
function mode(p,t,exactIn){
 const L=p.liquidity,d0=(a,b)=>{ok(b>=a&&a>0n,'price_direction');return L*Q*(b-a)/(a*b)},d1=(a,b)=>{ok(b>=a,'price_direction');return ceil(L*(b-a),Q)};
 let price=p.price,tick=p.tick,left=exactIn?t.gross:t.out,net=0n,fees=0n,protocol=0n,out=0n;
 const steps=[];
 while(left>0n){
  ok(steps.length<2,'step_scope');
  const next=nextUp(p.bitmap,tick),target=sqrtPriceAtTick(next.tick);
  ok(target>price,'target_direction');const maxIn=d1(price,target),maxOut=d0(price,target);
  let ending;
  if(exactIn){
   const usable=left*(F-FEE)/F;
   ending=usable>=maxIn?target:price+usable*Q/L;
  }else{
   if(left>=maxOut)ending=target;
   else {const product=left*price;ok(product<=MAX256&&product<L*Q,'sqrt_output_domain');ending=ceil((L*Q)*price,L*Q-product);}
  }
  ok(ending>=price&&ending<=target&&ending<=MAX160,'ending_range');
  const reached=ending===target,input=d1(price,ending),rawOut=d0(price,ending),output=!exactIn&&rawOut>left?left:rawOut;
  const fee=exactIn&&!reached?left-input:ceil(input*FEE,F-FEE);
  ok(fee>=0n&&output>0n&&input>0n&&(exactIn?input+fee<=left:output<=left),'step_amount');
  const pf=fee/p.protocolDivisor; // Solidity floor division per step; LP fee remainder.
  const endTick=tickAtSqrtPrice(ending);
  // Never reach or pass an initialized boundary with absent liquidityNet;
  // the actual second word's next initialized tick is beyond termination.
  ok(!reached||!next.initialized,'initialized_boundary_reached');
  steps.push({startPrice:str(price),startTick:tick,nextBoundary:next,targetPrice:str(target),endingPrice:str(ending),endTick,reached,netInput:str(input),totalFee:str(fee),protocolFee:str(pf),lpFee:str(fee-pf),grossInput:str(input+fee),unclampedOutput:str(rawOut),output:str(output)});
  left-=exactIn?input+fee:output;net+=input;fees+=fee;protocol+=pf;out+=output;price=ending;tick=endTick;
 }
 ok(steps.length===2&&steps[0].reached&&steps[0].nextBoundary.tick===-302090&&!steps[0].nextBoundary.initialized&&!steps[1].reached&&steps[1].nextBoundary.initialized&&steps[1].nextBoundary.tick===-301920,'unexpected_step_path');
 const difference={grossInput:str(net+fees-t.gross),output:str(out-t.out),sqrtPriceX96:str(price-t.price),tick:tick-t.tick,liquidity:str(L-t.liquidity)};
 ok(Object.values(difference).every(v=>v==='0'||v===0),'terminal_parity_mismatch');
 return {mode:exactIn?'conditional_exact_input':'conditional_exact_output',specifiedAmountRaw:str(exactIn?t.gross:t.out),netInput:str(net),totalFee:str(fees),modeledProtocolFee:str(protocol),modeledLPFee:str(fees-protocol),grossInput:str(net+fees),output:str(out),finalSqrtPriceX96:str(price),finalTick:tick,finalLiquidity:str(L),remainingSpecifiedRaw:str(left),initializedTicksCrossed:0,steps,difference};
}
function project(p,actual){
 ok(p&&p.rootVerifiedPriorReceiptPrefix===true&&p.conditionalTwoStepBranch?.branchEndpointCompatible===true,'prior_projection_scope');
 const a=endpoint(p.anchors?.parent,'parent'),e=endpoint(p.anchors?.event,'event'),t=p.target;
 ok(t?.transactionHash===TX&&t.index===47&&t.logIndex===84,'target_scope');
 for(const w of WORDS)ok(getWord(a.bitmap,w)===getWord(e.bitmap,w),'endpoint_bitmap_changed');
 const observed={gross:uint(t.amount1,MAX255),out:negativeMagnitude(t.amount0),price:uint(t.sqrtPriceX96,MAX160),tick:t.tick,liquidity:uint(t.liquidity,MAX128)};
 ok(observed.gross>0n&&observed.out>0n&&observed.price===e.price&&observed.tick===e.tick&&observed.liquidity===e.liquidity&&a.liquidity===e.liquidity,'emitted_endpoint_mismatch');
 const modes=[mode(a,observed,true),mode(a,observed,false)];
 ok(eq(modes[0].steps,modes[1].steps),'mode_parity_difference');
 return {schemaVersion:1,sourceType:actual?'actual_archived_v3_endpoint_conditional_forward_parity':'synthetic_fixture_forward_parity',actualArchiveVerified:actual,fixture:!actual,archivePins:actual?{...SHA}:null,sourcePins:actual?{...SOURCE_PINS}:null,transactionHash:TX,transactionIndex:47,eventLogIndex:84,anchorHashes:{...A},pool:'0xe1bfc5ada1125718b53b2affc638ba9981f6070f',inputToken:'USDC',outputToken:'AXIS',direction:'token1_up',feePips:500,tickSpacing:SPACING,feeProtocolByte:68,conditionalDirectionalProtocolFeeDivisor:4,modeledFeeSplitOnly:true,observedParent:{price:str(a.price),tick:a.tick,liquidity:str(a.liquidity),bitmap:{...a.bitmap}},target:{...t},modes,bothModesCompatible:true,exactHistoricalModeIdentified:false,newRpcRequests:0,...FLAGS,notice:'Two modes reproduce emitted amounts and terminal tuple using two actual block-end bitmap words and observed parent tuple. Arithmetic assumes no unobserved transaction-time mutations or price-limit effects. Modeled fee split is a source-conditional per-step floor, not observed transfers. No full state, transaction prestate, historical call mode, settlement, execution, profit or current status established.'};
}
// Explicit fixture seam: actual archive status is always false here.
export function projectForwardParityFixture(p){return project(p,false);}
export function readPinnedForwardParityProjection(){
 for(const [path,digest] of Object.entries(SOURCE_PINS))ok(sha(readFileSync(new URL(path,import.meta.url)))===digest,'source_digest');
 const f=n=>new URL(E+P+n,import.meta.url);
 ok(sha(readFileSync(f('manifest.json')))===SHA.manifest,'manifest_digest');
 const a=readVerifiedEvidence(f('result.json.gz'),SHA.rg,SHA.rr,f('journal.jsonl.gz'),SHA.jg,SHA.jr);
 ok(a.manifestSHA256===SHA.manifest&&a.fixture===false&&a.status==='complete_historical_observation'&&a.failure===null&&a.requests===19&&a.projection.actualHistoricalEndpointGetterEvidence===true,'actual_archive_scope');
 return a.projection;
}
export function buildFirstV3PrefixForwardParity(){return project(readPinnedForwardParityProjection(),true);}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)console.log(JSON.stringify(buildFirstV3PrefixForwardParity(),null,2));

// Actual emitted tuples, conditional integer arithmetic only. No RPC/replay of
// signed transactions, no inference of call mode or full transaction prestate.
import {AbiCoder} from 'ethers';import {pathToFileURL} from 'node:url';
import {readSevenTransferObservations} from './base-seven-candidate-transfer-observations.mjs';
import {readVerifiedEvidence as readIdentity} from './candidate-first-historical-identity-runner.mjs';
import {conditionalStartPriceInterval} from './base-transaction-pool-event-analysis.mjs';
import {computeV4ExactInputStep} from './v4-local-exact-step.mjs';
import {sqrtPriceAtTick,tickAtSqrtPrice} from './v3-local-quote.mjs';
const p=new URL('../docs/evidence/',import.meta.url),prefix='base-2026-12-31-first-candidate-historical-identity-',Q=1n<<96n,F=1000000n;
const ok=(v,r)=>{if(!v)throw Error(r)},ceil=(a,b)=>(a+b-1n)/b;
const abs=x=>x<0n?-x:x,abi=AbiCoder.defaultAbiCoder();
function decode(types,data){const v=abi.decode(types,data);ok(abi.encode(types,v).toLowerCase()===data.toLowerCase(),'noncanonical_event');return Array.from(v);}
function interval(lo,hi){ok(lo<=hi,'empty_interval');return {min:String(lo),max:String(hi),count:String(hi-lo+1n)};}
const fee=(amount,pips)=>ceil(amount*pips,F-pips);
function v3ContinuousInput({gross,output,ending,L,pips}){
 const usable=gross*(F-pips)/F,start=ending-usable*Q/L,A=L*Q;ok(start>0n&&start<ending,'invalid_input');
 const modeled=A*(ending-start)/(ending*start);
 return {usable:String(usable),startingPrice:String(start),startingTick:tickAtSqrtPrice(start),modeledOutput:String(modeled),observedOutput:String(output),difference:String(modeled-output),matches:modeled===output};
}
// Conditional exact-output inversion, price going up, token0 output.
// This is a continuous-curve equation only, not a claim that the actual V3
// loop executed a single step. Mandatory bitmap-word bounds can split it.
function v3ContinuousOutput({output,ending,L,pips}){
 const A=L*Q,lo=(ending-1n)*A/(A+(ending-1n)*output)+1n,hi=ending*A/(A+ending*output);ok(lo===hi,'nonunique_continuous_output');
 const x=lo,net=ceil(L*(ending-x),Q),feeUnits=fee(net,pips);
 const compressed=Math.floor(tickAtSqrtPrice(x)/10)+1,word=Math.floor(compressed/256),mandatoryTick=(word*256+255)*10;
 return {start:interval(lo,hi),startingTick:tickAtSqrtPrice(x),endTick:tickAtSqrtPrice(ending),netInput:String(net),fee:String(feeUnits),grossInput:String(net+feeUnits),mandatoryFirstWordMaximumTick:mandatoryTick,singleActualLoopStepCompatible:tickAtSqrtPrice(ending)<=mandatoryTick};
}
function v3TwoStepOutput({output,ending,L,pips,boundaryTick}){
 const A=L*Q,B=sqrtPriceAtTick(boundaryTick);ok(B<ending,'boundary_invalid');
 // Second step ending price rounds upward. Invert admissible amountOut.
 const o2lo=A*(ending-1n-B)/(B*(ending-1n))+1n,o2hi=A*(ending-B)/(B*ending);ok(o2lo===o2hi&&o2lo>0n&&o2lo<output,'second_step_nonunique');
 const o2=o2lo,o1=output-o2;
 // First step stops at fixed mandatory word boundary. Floor token0 delta.
 const lo=A*B/(A+(o1+1n)*B)+1n,hi=A*B/(A+o1*B);ok(hi-lo===1n,'first_step_interval_unexpected');
 const steps=[];for(const x of [lo,hi]){
  const n1=ceil(L*(B-x),Q),n2=ceil(L*(ending-B),Q),f1=fee(n1,pips),f2=fee(n2,pips);
  ok(A*(B-x)/(B*x)===o1&&A*(ending-B)/(ending*B)===o2,'step_outputs_inconsistent');
  const gross=n1+f1+n2+f2,remaining=gross-(n1+f1),usable=remaining*(F-pips)/F;
  // Under the same hypothetical word-boundary path, ordinary exact-input can
  // also finish the first full step and the second partial step.
  const exactInSecondEnding=B+usable*Q/L;
  ok(exactInSecondEnding===ending&&usable===n2,'two_step_input_compatibility');
  steps.push({start:String(x),grossInput:String(gross),first:{input:String(n1),fee:String(f1),output:String(o1)},second:{input:String(n2),fee:String(f2),output:String(o2)},conditionalExactInputSecondEnding:String(exactInSecondEnding),bothExactInputAndExactOutputCompatible:true});
 }
 return {start:interval(lo,hi),boundaryTick,boundaryPrice:String(B),steps,conditionalUnobservedTicksMustNotBeInitialized:[-302100,-302090,-302080],completeBitmapObserved:false};
}
export function buildFirstCandidateConditionalPreprice(){
 const ident=readIdentity(new URL(prefix+'result.json.gz',p),'3446ce96e34b88c22ef0b7ff0ed566494b33b361c894e4d49f26ca7ac75691eb','75adda0cde4363a37e0668fe7f3b237a8032d500c30934916adfdad6782deb20',new URL(prefix+'journal.jsonl.gz',p),'71ec0775d16f3c0dc9e5a7d9d19e6338b22cf75191e52091cafbb5883e3d501c','3703f0d4bdeaea6cc9e2dedb4fc1fc2f402e1a5abdb40f1178bb831d4d0589bc');
 const g=ident.projection.projectionRows, row=readSevenTransferObservations().rows[0];ok(ident.requests===25&&ident.failure===null&&ident.projection.canonicalRecheckMatched&&row.transactionHash==='0x7e4ecb1d12a18d85e61112207e07d7a03c2ad08851ea9397180875f434c19891'&&row.blockHash===g.pre_header.hash&&g.pool_fee.decoded==='500'&&g.pool_tickSpacing.decoded==='10'&&g.hook_started.decoded===true,'historical_identity_mismatch');
 const v4=row.otherLogs.find(x=>x.index===80),v3=row.otherLogs.find(x=>x.index===84);ok(v4.topics[1]===g.hook_key_hash.decoded&&v3.emitter===g.factory_registration.decoded&&row.otherLogs.length===2,'target_event_mismatch');
 const a=decode(['int128','int128','uint160','uint128','int24','uint24'],v4.data),b=decode(['int256','int256','uint160','uint128','int24'],v3.data);
 const [a0,a1,y4,L4,t4,p4]=a,[b0,b1,y3,L3,t3]=b;ok(a0<0n&&a1>0n&&b0===a0&&b1>0n&&p4===100n,'unexpected_direction_or_fee');
 const in4=-a0,out4=a1,usable4=in4*(F-p4)/F, bound4=conditionalStartPriceInterval({direction:'zeroForOne',liquidity:String(L4),finalPrice:String(y4),usableInput:String(usable4),output:String(out4)});
 ok(bound4.integerCount==='1','v4_inverse_nonunique');const x4=BigInt(bound4.minimumSqrtPriceX96), tStart4=tickAtSqrtPrice(x4);ok(tStart4===Number(t4)&&x4>y4,'v4_cell_mismatch');
 const step4=computeV4ExactInputStep({sqrtPriceCurrentX96:String(x4),sqrtPriceTargetX96:String(sqrtPriceAtTick(Number(t4))),liquidity:String(L4),remainingInputUnits:String(in4),lpFeePips:100,protocolFeePips:0});ok(step4.sqrtPriceNextX96===String(y4)&&step4.amountOutUnits===String(out4),'v4_step_mismatch');
 const v4ExactOutStart=y4+ceil(out4*Q,L4),v4ExactOutNet=ceil(L4*Q*(v4ExactOutStart-y4),v4ExactOutStart*y4),v4ExactOutGross=v4ExactOutNet+fee(v4ExactOutNet,p4);ok(v4ExactOutGross!==in4,'v4_exact_out_unexpected_match');
 const params3={gross:b1,output:-b0,ending:y3,L:L3,pips:500n},singleIn=v3ContinuousInput(params3),singleOut=v3ContinuousOutput(params3),twoOut=v3TwoStepOutput({...params3,boundaryTick:singleOut.mandatoryFirstWordMaximumTick});
 ok(!singleIn.matches&&singleOut.grossInput===String(b1)&&!singleOut.singleActualLoopStepCompatible&&twoOut.steps.every(x=>x.grossInput===String(b1)),'conditional_arithmetic_mismatch');
 return {sourceType:'actual_archived_candidate_event_conditional_preprice_arithmetic',transactionHash:row.transactionHash,blockHash:row.blockHash,v4:{eventLogIndex:80,observedInput:String(in4),observedOutput:String(out4),observedEndPrice:String(y4),observedLiquidity:String(L4),observedEndTick:Number(t4),conditionalExactInputStart:bound4,conditionalStartTick:tStart4,conditionalForwardStep:step4,oneTickCell:true,alternateConditionalExactOutput:{startingPrice:String(v4ExactOutStart),grossInput:String(v4ExactOutGross),differenceFromObservedInput:String(in4-v4ExactOutGross),matches:false}},v3:{eventLogIndex:84,observedInput:String(b1),observedOutput:String(-b0),observedEndPrice:String(y3),observedLiquidity:String(L3),observedEndTick:Number(t3),conditionalContinuousExactInput:singleIn,conditionalContinuousExactOutput:singleOut,conditionalTwoStepBothModes:twoOut},assumptions:'Hypothetical ordinary exact-in or exact-out source math, observed end active liquidity treated as constant, no price-limit stop, exact directional fees, no unobserved initialized crossing or state mutation. V4 block-end hook identity/state observed, but not transaction time; zero protocol fee assumed. V3 continuous exact-output arithmetic crosses mandatory word boundary and is not actual single loop step; two-step examples of BOTH modes require specific unobserved bitmap conditions. No call mode inference.',transactionPrestateVerified:false,actualHistoricalCallModeVerified:false,completeBitmapObserved:false,settlementVerified:false,profitVerified:false,currentVerified:false,candidateEligible:false,executable:false};
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)console.log(JSON.stringify(buildFirstCandidateConditionalPreprice(),null,2));

// Source-derived integer arithmetic for the separately reviewed Aero StablePool.
// No RPC, fee inference, route eligibility, token transfer or executable quote.
const MAX=(1n<<256n)-1n,WAD=10n**18n,BPS=10000n,MAX_ASSUMED_FEE=2000n,ITERATIONS=255;
const require=(b,msg)=>{if(!b)throw Error(msg);};
function uint(x,label,positive=false){require(typeof x==='bigint'&&x>=0n&&x<=MAX&&(!positive||x>0n),'invalid_uint256:'+label);return x;}
function add(x,y){return uint(x+y,'addition');}
function sub(x,y){return uint(x-y,'subtraction');}
function mul(x,y){return uint(x*y,'checked_multiplication');}
function div(x,y){require(y!==0n,'division_by_zero');return x/y;}
function mulDiv(x,y,z){ // Solidity Math.mulDiv: 512-bit product; checked 256-bit quotient.
 uint(x,'muldiv_x');uint(y,'muldiv_y');uint(z,'muldiv_denominator');
 require(z!==0n,'division_by_zero');return uint(x*y/z,'muldiv_quotient');
}
function ceilDiv(x,y){require(y!==0n,'division_by_zero');return x===0n?0n:1n+(x-1n)/y;}
function decimalScale(x){uint(x,'decimal_scale',true);let n=x;while(n>1n&&n%10n===0n)n/=10n;require(n===1n,'invalid_decimal_scale');return x;}
const scale=(x,d)=>div(mul(x,WAD),d);
const f=(x,y)=>mulDiv(mulDiv(x,y,WAD),add(mulDiv(x,x,WAD),mulDiv(y,y,WAD)),WAD);
const derivative=(x,y)=>add(mulDiv(mul(3n,x),mulDiv(y,y,WAD),WAD),mulDiv(mulDiv(x,x,WAD),x,WAD));

export function stableCurveInvariant({reserve0,reserve1,scale0,scale1}={}){
 uint(reserve0,'reserve0');uint(reserve1,'reserve1');decimalScale(scale0);decimalScale(scale1);
 return f(scale(reserve0,scale0),scale(reserve1,scale1));
}
// Independent port of integer Newton iteration with the source's exact
// strict adjacent-value checks. Returns only when the original loop would;
// no bisection fallback or unbounded iteration.
export function solveStableY({x,targetK,initialY}={}){
 uint(x,'normalized_x');uint(targetK,'target_k');uint(initialY,'normalized_y');
 let y=initialY;const diagnostics={upwardSteps:0,downwardSteps:0,unitUpSteps:0,unitDownSteps:0};
 for(let i=0;i<ITERATIONS;i++){
  const k=f(x,y),below=k<targetK;
  const difference=below?targetK-k:k-targetK;
  let step=mulDiv(difference,WAD,derivative(x,y));
  if(step===0n){
   if(below){
    const next=add(y,1n);
    if(f(x,next)>targetK)return Object.freeze({y:next,iterations:i+1,termination:'next_unit_above_target',...diagnostics});
    diagnostics.unitUpSteps++;step=1n;
   }else{
    if(k===targetK)return Object.freeze({y,iterations:i+1,termination:'exact_target',...diagnostics});
    if(f(x,sub(y,1n))<targetK)return Object.freeze({y,iterations:i+1,termination:'minimum_y_above_target',...diagnostics});
    diagnostics.unitDownSteps++;step=1n;
   }
  }
  if(below){y=add(y,step);diagnostics.upwardSteps++;}
  else {y=sub(y,step);diagnostics.downwardSteps++;}
 }
 throw Error('CannotCalculateY');
}
function state(args){
 const {reserve0,reserve1,scale0,scale1}=args;
 uint(reserve0,'reserve0',true);uint(reserve1,'reserve1',true);decimalScale(scale0);decimalScale(scale1);
 const normalized0=scale(reserve0,scale0),normalized1=scale(reserve1,scale1),targetK=f(normalized0,normalized1);
 require(normalized0>0n&&normalized1>0n&&targetK>0n,'unsupported_zero_normalized_invariant'); // conservative adapter gate, not an inferred on-chain state
 return{reserve0,reserve1,scale0,scale1,normalized0,normalized1,targetK};
}
const flags=Object.freeze({actualQuote:false,feeContextVerified:false,actualConsumedInputVerified:false,tokenBehaviorVerified:false,reserveStateVerified:false,executionEligible:false,quoteEligible:false,candidateEligible:false,profitDetermined:false});
export function stableExactInputArithmetic({reserve0,reserve1,scale0,scale1,tokenInIndex,grossInput,assumedFeeBps}={}){
 const s=state({reserve0,reserve1,scale0,scale1});
 require(tokenInIndex===0||tokenInIndex===1,'explicit_token_index_required');
 uint(grossInput,'gross_input',true);uint(assumedFeeBps,'explicit_assumed_fee_bps');
 require(assumedFeeBps<=MAX_ASSUMED_FEE,'outside_reviewed_fee_bound');
 // Fee is floored in raw input units before decimal normalization.
 const feeUnits=div(mul(grossInput,assumedFeeBps),BPS),netInputUnits=sub(grossInput,feeUnits);
 const in0=tokenInIndex===0, reserveIn=in0?reserve0:reserve1,reserveOut=in0?reserve1:reserve0,scaleIn=in0?scale0:scale1,scaleOut=in0?scale1:scale0;
 const normIn=in0?s.normalized0:s.normalized1,normOut=in0?s.normalized1:s.normalized0;
 const normalizedNetInput=scale(netInputUnits,scaleIn),x=add(normIn,normalizedNetInput);
 const result=solveStableY({x,targetK:s.targetK,initialY:normOut});
 const formulaOutputUnits=div(mul(sub(normOut,result.y),scaleOut),WAD);
 // Source view result and conditional swap invariant are separate. A future
 // actual transfer can differ; no quote/settlement status follows.
 let postFeeInvariant=null,conditionalSwapInvariantPass=null,conditionalSwapArithmeticStatus='zero_output_would_not_swap';
 if(formulaOutputUnits>0n){
  require(formulaOutputUnits<reserveOut,'insufficient_liquidity');
  add(reserveIn,grossInput); // source swap's gross received-balance scenario
  const newIn=add(reserveIn,netInputUnits),newOut=sub(reserveOut,formulaOutputUnits);
  postFeeInvariant=in0?stableCurveInvariant({reserve0:newIn,reserve1:newOut,scale0,scale1}):stableCurveInvariant({reserve0:newOut,reserve1:newIn,scale0,scale1});
  conditionalSwapInvariantPass=postFeeInvariant>=s.targetK;
  conditionalSwapArithmeticStatus=conditionalSwapInvariantPass?'conditional_invariant_pass_only':'conditional_invariant_failure';
 }
 return Object.freeze({scope:'offline_stable_assumed_fee_exact_input_arithmetic',...s,tokenInIndex,grossInput,assumedFeeBps,feeUnits,netInputUnits,normalizedNetInput,formulaOutputUnits,solver:result,postFeeInvariant,conditionalSwapInvariantPass,conditionalSwapArithmeticStatus,...flags});
}
// Exact-output source curve inverse only (net input, excluding dynamic exact-
// output fee-quoter adapter). No fee conversion inferred.
export function stableNetInputForOutputArithmetic({reserve0,reserve1,scale0,scale1,tokenOutIndex,outputUnits}={}){
 const s=state({reserve0,reserve1,scale0,scale1});
 require(tokenOutIndex===0||tokenOutIndex===1,'explicit_token_index_required');uint(outputUnits,'raw_output',true);
 const out0=tokenOutIndex===0,scaleOut=out0?scale0:scale1,scaleIn=out0?scale1:scale0;
 const normalizedOutReserve=out0?s.normalized0:s.normalized1,normalizedInReserve=out0?s.normalized1:s.normalized0;
 const normalizedOutput=ceilDiv(mul(outputUnits,WAD),scaleOut);
 require(normalizedOutput<normalizedOutReserve,'insufficient_liquidity');
 const result=solveStableY({x:sub(normalizedOutReserve,normalizedOutput),targetK:s.targetK,initialY:normalizedInReserve});
 const netInputRequiredUnits=ceilDiv(mul(sub(result.y,normalizedInReserve),scaleIn),WAD);
 return Object.freeze({scope:'offline_stable_curve_net_input_excludes_dynamic_exact_output_fee',...s,tokenOutIndex,outputUnits,normalizedOutput,netInputRequiredUnits,grossInputRequiredUnits:null,solver:result,...flags});
}

// Offline source-derived arithmetic only. This is deliberately not a venue,
// RPC client, actual quote, profit estimator, or admissible route candidate.
// See docs/AERO_UPGRADE_RESEARCH.md for the matched official source and limits.
const U256=(1n<<256n)-1n, BPS=10000n, MAX_TOTAL_FEE=2000n;
function integer(v,label,allowZero=false){
 if(typeof v!=='bigint'||v<0n||(!allowZero&&v===0n)||v>U256)throw Error('Invalid uint256 '+label);
 return v;
}
function mul(a,b,label){if(a!==0n&&b>U256/a)throw Error('uint256 overflow '+label);return a*b;}
function add(a,b,label){if(b>U256-a)throw Error('uint256 overflow '+label);return a+b;}

/**
 * Arithmetic for an assumed one-sided, exactly received input at unchanged
 * reserves and assumed TOTAL fee. No state, token, caller, fee, balance,
 * liquidity or execution verification. No graph or candidate consumes this.
 */
export function volatileInputArithmetic({reserve0,reserve1,tokenInIndex,grossInput,feeBps}={}){
 integer(reserve0,'reserve0');integer(reserve1,'reserve1');integer(grossInput,'grossInput');integer(feeBps,'feeBps',true);
 if(feeBps>MAX_TOTAL_FEE)throw Error('Total fee outside source ceiling');
 if(tokenInIndex!==0&&tokenInIndex!==1)throw Error('Explicit token index required');
 const [reserveIn,reserveOut]=tokenInIndex===0?[reserve0,reserve1]:[reserve1,reserve0];
 // Basic swap uses whole-token-unit fee flooring, not fractional scaled
 // input. Reject uint256 arithmetic that Solidity checked math cannot hold.
 const fee=mul(grossInput,feeBps,'fee numerator')/BPS;
 const netInput=grossInput-fee;
 // Actual swaps must hold the whole received input before fee removal.
 add(reserveIn,grossInput,'gross balance');
 const denominator=add(reserveIn,netInput,'adjusted reserve');
 const output=mul(netInput,reserveOut,'output numerator')/denominator;
 if(output>=reserveOut)throw Error('Strict reserve-out bound violated');
 const oldK=mul(reserveIn,reserveOut,'prior invariant');
 const remaining=reserveOut-output;
 const newK=mul(denominator,remaining,'post-fee invariant');
 if(newK<oldK)throw Error('Invariant violated');
 // Arbitrary-precision mathematical alternate for comparing rounding only;
 // NOT a Uniswap quote, calldata, observed reserve or execution result.
 const scaled=grossInput*(BPS-feeBps);
 const fractionalOutput=scaled*reserveOut/(reserveIn*BPS+scaled);
 if(output<fractionalOutput)throw Error('Rounding relationship violated');
 return Object.freeze({
  scope:'offline_assumed_exact_input_arithmetic',tokenInIndex,reserveIn,reserveOut,grossInput,assumedTotalFeeBps:feeBps,
  feeUnits:fee,netInputUnits:netInput,formulaOutputUnits:output,priorInvariant:oldK,postFeeInvariant:newK,
  mathematicalFractionalFeeOutputUnits:fractionalOutput,roundingDeltaUnits:output-fractionalOutput,
  arithmeticStatus:output===0n?'zero_output':'positive_arithmetic_only',
  actualQuote:false,feeContextVerified:false,balanceVerified:false,reserveStateVerified:false,
  executionEligible:false,profitDetermined:false
 });
}

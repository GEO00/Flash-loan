// Offline conditional model only. Uses actual pinned archive coordinates,
// not actual measured fees, quotes, execution, or profit.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {sqrtPriceAtTick,tickAtSqrtPrice} from './v3-local-quote.mjs';
import {buildAeroFirstCrossPoolStateManifest,replayAeroFirstCrossPoolStateJournal} from './aero-first-cross-pool-state-plan.mjs';
const ok=(b,r)=>{if(!b)throw Error(r)};
const sha=b=>createHash('sha256').update(b).digest('hex');
const Q=1n<<96n;
const gcd=(a,b)=>{a=a<0n?-a:a;b=b<0n?-b:b;while(b)[a,b]=[b,a%b];return a||1n};
const R=(n,d=1n)=>{ok(d!==0n,'zero_denominator');if(d<0n){n=-n;d=-d}const c=gcd(n,d);return {n:n/c,d:d/c}};
const add=(a,b)=>R(a.n*b.d+b.n*a.d,a.d*b.d), sub=(a,b)=>R(a.n*b.d-b.n*a.d,a.d*b.d),
 mul=(a,b)=>R(a.n*b.n,a.d*b.d), div=(a,b)=>R(a.n*b.d,a.d*b.n), sq=a=>mul(a,a),
 cmp=(a,b)=>{const x=a.n*b.d-b.n*a.d;return x>0n?1:x<0n?-1:0};
const one=R(1n),zero=R(0n), floor=a=>{ok(a.n>=0n,'nonnegative_floor');return a.n/a.d},
 ceil=a=>{ok(a.n>=0n,'nonnegative_ceil');return (a.n+a.d-1n)/a.d},
 fmt=a=>({numerator:a.n.toString(),denominator:a.d.toString()});
function firstTrue(hi,pred){ok(hi>=0n&&pred(hi),'binary_upper_not_true');let lo=-1n;while(hi-lo>1n){const m=(lo+hi)/2n;if(pred(m))hi=m;else lo=m}return hi;}
function curve(g,h,boundary,tailSlope){
 ok(cmp(g,one)>0&&cmp(h,zero)>0&&cmp(boundary,zero)>0&&cmp(tailSlope,one)<0,'model_domain');
 const slopeDeficit=x=>sub(sq(add(one,mul(h,x))),g); // sign of 1 - f'(x)
 ok(cmp(slopeDeficit(boundary),zero)>0,'optimizer_not_inside_first_possible_boundary');
 // Exact derivative sign binary search, not a float/sqrt approximation.
 const next=firstTrue(ceil(boundary),q=>cmp(slopeDeficit(R(q)),zero)>=0);
 const qFloor=cmp(slopeDeficit(R(next)),zero)===0?next:next-1n;
 ok(qFloor>=0n,'optimizer_floor');
 // f(q)-q <= m <=> h*q² +(1+h*m-g)*q+m >=0 for q>=0.
 // If the linear coefficient is nonnegative this is automatic; otherwise
 // the discriminant must be nonpositive. This proves a continuous ceiling
 // without approximate square roots and therefore bounds integer input/output.
 const cert=m=>{const c=sub(sub(g,one),mul(h,R(m)));return cmp(c,zero)<=0?1:cmp(mul(R(4n*m),h),sq(c));};
 let hi=1n;while(cert(hi)<0)hi*=2n;
 const ceiling=firstTrue(hi,m=>cert(m)>=0);
 const integerGainUpper=cert(ceiling)===0?ceiling:ceiling-1n;
 // Beyond earliest possible tick: even with arbitrary later liquidity,
 // conventional monotonic CL marginal is <= boundary marginal. Composing
 // with nonincreasing Basic marginal gives route slope <= tailSlope<1.
 return {firstPossibleBoundaryPrincipal:fmt(boundary),optimizerPrincipalFloorUnits:qFloor.toString(),
  optimizerPrincipalCeilUnits:next.toString(),continuousProfitCeilUnits:ceiling.toString(),
  integerProfitUpperUnits:integerGainUpper.toString(),firstPossibleBoundaryTailSlopeUpper:fmt(tailSlope),
  derivativeBelowOneAtBoundary:true,globalConditionalBound:true,curveG:fmt(g),curveH:fmt(h)};
}
function endpoint(state){
 const m=state.basic.metadata,c=state.cl,X=BigInt(m.reserve0),Y=BigInt(m.reserve1),S=BigInt(c.sqrtPriceX96),L=BigInt(c.activeLiquidity),tick=Number(c.tick);
 ok(X>0n&&Y>0n&&S>0n&&L>0n&&c.unlocked===true&&m.scale0==='1000000000000000000'&&m.scale1==='1000000','observed_coordinate_domain');
 ok(tickAtSqrtPrice(S)===tick,'tick_ratio_mismatch');
 const spacing=100,upperTick=(Math.floor(tick/spacing)+1)*spacing,B=sqrtPriceAtTick(upperTick),lowerTick=Math.floor(tick/spacing)*spacing;
 ok(B>S,'boundary_direction');
 const x=R(L*Q,S),y=R(L*S,Q),pB=R(Y,X),g=div(mul(pB,x),y),cutoff=mul(R(10000n),div(sub(g,one),g));
 const tailSlope=R(Y*Q*Q,X*B*B), hU=div(add(R(X),x),mul(R(X),y)),hA=div(add(y,R(Y)),mul(y,R(X)));
 const v=R(L*(B-S),Q);ok(cmp(v,R(Y))<0,'boundary_beyond_basic_reserves');
 const boundaryA=div(mul(R(X),v),sub(R(Y),v));
 const cutoff28=mul(g,R(9972n,10000n));ok(cmp(cutoff28,one)<0&&cmp(pB,one)<0,'fee_threshold_unproven');
 // Floor fee on Basic token0 input: net < (1-f)*gross+1 raw unit.
 // USDC start: output < g*(1-f)*u+pB < u+1 => integer <=u.
 // AERO start: output < g*(1-f)*a+g; at or beyond
 // ceil((g-1)/(1-g*(1-f))) it is <a+1. Below that threshold Basic output is zero because
 // pB*a<1, even if fee is zero, hence no positive intermediate.
 const deficit=sub(one,cutoff28), dustThreshold=ceil(div(sub(g,one),deficit));
 ok(cmp(mul(pB,R(dustThreshold)),one)<0,'rounding_dust_overlap_unproven');
 return {anchor:state.header,observed:{reserve0:X.toString(),reserve1:Y.toString(),sqrtPriceX96:S.toString(),activeLiquidity:L.toString(),tick:tick.toString()},
  conditionalTickSpacing:spacing,firstPossibleUpperTick:upperTick,firstPossibleUpperSqrtPriceX96:B.toString(),firstPossibleLowerTick:lowerTick,
  rawCoordinateProduct:fmt(g),marginalProportionalLossCutoffBps:fmt(cutoff),
  favorableUSDCStart:curve(g,hU,v,tailSlope),favorableAEROStart:curve(g,hA,boundaryA,tailSlope),
  unfavorableReverseProduct:fmt(div(one,g)),reverseNoPositiveIntegerGainInOrdinaryModel:true,
  conditionalBasicFeeFloorAtLeast28Bps:{feeActuallyObservedAtThisAnchor:false,
   feeAdjustedMarginalProduct:fmt(cutoff28),rawBasicYPerX:fmt(pB),aeroDustThresholdUnits:dustThreshold.toString(),
   noPositiveIntegerReturnBothStartingTokensUnderOrdinaryModel:true}};
}
export function analyzeAeroFirstCrossPoolEconomicBound(){
 const archive=new URL('../docs/evidence/base-2027-01-01-aero-first-cross-pool-state-actual-journal.jsonl',import.meta.url),raw=readFileSync(archive);
 const journalSHA='3228e4fc5ea6b798d794eaba89cf8095f9927eeda002eb378f8ba9823a60cecd',
  scopeSHA='dd0f06ad3e331af4d1b47a857333085c29ac8c65fff3329b89bb40583cd41ec0';
 ok(sha(raw)===journalSHA,'actual_journal_digest');
 ok(sha(readFileSync(new URL('./v3-local-quote.mjs',import.meta.url)))==='8c4136f8d4f3071f138c0e4dfb2d0af82b1b9b7ec5c4c28593e00b6bc6e7c15b','tick_math_reference_digest');
 ok(sha(readFileSync(new URL('./aero-first-cross-pool-state-plan.mjs',import.meta.url)))==='c24d3e5edfae68b15bba73109c38b7972d7df13ca53db579de53be4a65cf148f','archive_replay_source_digest');
 const j=raw.toString('utf8').trimEnd().split('\n').map(x=>{const y=JSON.parse(x);ok(JSON.stringify(y)===x,'journal_row_encoding');return y});
 const p=replayAeroFirstCrossPoolStateJournal(buildAeroFirstCrossPoolStateManifest(),j);
 ok(p.manifestSHA256===scopeSHA&&p.journalSHA256===journalSHA&&p.validatedRows===63&&p.canonicalRecheckMatched===true&&p.failure===null,'archive_reconciliation');
 ok(p.projection.ECLLastReturnedEventReconciliation.matches===true,'event_reconciliation');
 return {scope:'conditional_ordinary_no_hook_no_token_effects_zero_fees_curve_ceiling',journalSHA256:journalSHA,manifestSHA256:scopeSHA,archivedRows:63,
  units:{AERO:'18 decimals',USDC:'6 decimals'},P:endpoint(p.projection.P),E:endpoint(p.projection.E),
  assumptions:['standard constant-product Basic and conventional monotonic CL marginal prices','standard tick grid and existing active liquidity stays fixed before earliest possible boundary','full one-sided input and ordinary down-rounded output','no positive hook, rebate, token or settlement effects','zero financing, gas and all other costs; 28bps scenario assumes Basic fee floor for every input and nonnegative CL fees'],
  limitations:['Aero full source/linked runtime semantics and effective fee not established','no observed complete depth or actual input consumption','block-end data only; no persistence, transaction prestate or inclusion'],
  actualFeeVerified:false,actualQuote:false,actualOpportunity:false,profitDetermined:false,executionEligible:false,newRpcRequests:0};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)console.log(JSON.stringify(analyzeAeroFirstCrossPoolEconomicBound(),null,2));

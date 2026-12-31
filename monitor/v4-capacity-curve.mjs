// Offline historical research only: exact rational diagnostics and bounded observed search.
// Never promotes a nominal quote to a fill, future price, or executable opportunity.
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {replay as replayState} from './v4-published-cycle-state.mjs';
import {replay as replayQuotes, ROWS} from './v4-published-cycle-quotes.mjs';
import {replay as replayCost} from './v4-published-cost-reference.mjs';

const Q96=1n<<96n,Q192=Q96**2n,P=1000000n;
const check=(x,r)=>{if(!x)throw Error(r)};
const uint=x=>{check(typeof x==='string'&&/^(0|[1-9][0-9]{0,77})$/.test(x),'invalid_integer');return BigInt(x)};
const signed=x=>{check(typeof x==='string'&&/^(0|-?[1-9][0-9]{0,77})$/.test(x),'invalid_integer');return BigInt(x)};
const gcd=(a,b)=>{a=a<0n?-a:a;while(b)[a,b]=[b,a%b];return a};
const rat=(n,d)=>{check(d>0n,'invalid_denominator');let g=gcd(n,d);return {numerator:String(n/g),denominator:String(d/g)}};
const ceil=(n,d)=>{check(n>=0n&&d>0n,'invalid_ceil');return n===0n?0n:(n-1n)/d+1n};
const hexHash=x=>typeof x==='string'&&/^0x[0-9a-f]{64}$/.test(x);
const sha=x=>createHash('sha256').update(x).digest('hex');
const PINS=Object.freeze({
 state:['base-2026-12-31-v4-published-cycle-state-','0a2da7d5cf83d12bfaa31fff845248982812a8cf9d940fce72a4d440e6e29367','d37d84812b2359fa8644b9ab11ebaac952a42ae5a5e2cec1cb2166fddd5ba019','1508465bb87f06eb383f6762827c178c17e064210dee695c64d5e4fff3f783c0','55f4c2d85bb980da148d5b1959735e3d0e8735d09a099b6252e5ac6801be8265','3dd36d4f50bd0c634ddbaff4eb822441e4a863c14dde9f6a1ecc6e7f077f9c1d'],
 quote:['base-2026-12-31-v4-published-cycle-quotes-','086ce5b991cdf08b5221f225c5f5eaa0904111609fce356047edfdf960820b8f','14a377ca2ddb8ee071e375227be1f5cb3b126709b7df1d3c584837353c499326','3ec6a2539150bb3f0dd868eaf2e1979572bf7bbfdca6ae249c1acd4ab86677a4','1aa8175d9899490196d759796d0280cd2fd01cd1ec729a01b9d75c5cc68eeeef','50259b815d59113933c9728b4463da5f25a9e33f1f78bd4c61e5a12a94432ec6'],
 cost:['base-2026-12-31-v4-published-cost-reference-','8adb3d3adbff8b61fbd5ad3387b27526552ae6995c5ed02d3d07262213fbe010','8a35307a92a03eafbd8aa15fa8e80f4b5315c765b6b659a614a7b8b201fbca45','9758ec2cac1ee3d4cd84f9b1830eb88a4ee47db235d0c42c6207700fcf9470dd','8ab2587e47398cf92b5b5c6080fc4f61d2e7d8f85e0cabca793db564db248cd1','78f9f9f10e6dfa0ed679fc3871536a8adecc09690b5cd2c3b20f0c17850eb788']
});
function load(pin,replay){
 const [prefix,mh,rzh,rh,jzh,jh]=pin,read=n=>readFileSync(new URL('../docs/evidence/'+prefix+n,import.meta.url));
 const m=read('manifest.json'),rz=read('result.json.gz'),jz=read('journal.jsonl.gz');
 check(sha(m)===mh&&sha(rz)===rzh&&sha(jz)===jzh,'archive_pin');
 const r=gunzipSync(rz,{maxOutputLength:12*1024*1024}),j=gunzipSync(jz,{maxOutputLength:6*1024*1024});
 check(sha(r)===rh&&sha(j)===jh,'archive_pin');
 return replay(JSON.parse(r),JSON.parse(m),j.toString().trimEnd().split('\n').map(JSON.parse));
}
// Archived Manager ProtocolFeeLibrary: directional protocol fee + LP fee - overlap (floor).
export function v4CombinedFeePips(lp,protocol){
 check(Number.isInteger(lp)&&lp>=0&&lp<=1000000&&Number.isInteger(protocol)&&protocol>=0&&protocol<=1000,'invalid_fee');
 const l=BigInt(lp),p=BigInt(protocol);return Number(p+l-p*l/P);
}
// Decimal scaling must be explicit. Raw ratio is out atomic units per in atomic unit.
export function legDiagnostics({amountInUnits,outputUnits,sqrtPriceX96,liquidity,zeroForOne,lpFeePips,protocolFeePips,inputDecimals,outputDecimals}){
 const a=uint(amountInUnits),b=uint(outputUnits),s=uint(sqrtPriceX96),l=uint(liquidity);
 check(a>0n&&b>0n&&s>0n&&s<(1n<<160n)&&l>0n&&l<(1n<<128n)&&typeof zeroForOne==='boolean','invalid_state');
 check([inputDecimals,outputDecimals].every(x=>Number.isInteger(x)&&x>=0&&x<=36),'invalid_decimals');
 const n=zeroForOne?s*s:Q192,d=zeroForOne?Q192:s*s;
 const fee=v4CombinedFeePips(lpFeePips,protocolFeePips),f=BigInt(fee),fn=a*n*(P-f),fd=d*P;
 check(fn>0n,'no_marginal_output');
 const vn=zeroForOne?l*Q96:l*s,vd=zeroForOne?s:Q96;
 return {inputDecimals,outputDecimals,zeroForOne,lpFeePips,protocolFeePips,combinedFeePips:fee,
   marginalPriceWholeTokens:rat(n*10n**BigInt(inputDecimals),d*10n**BigInt(outputDecimals)),
   observedPriceWholeTokens:rat(b*10n**BigInt(inputDecimals),a*10n**BigInt(outputDecimals)),
   feeFreeMarginalOutputUnits:rat(a*n,d),feeAdjustedMarginalOutputUnits:rat(fn,fd),
   marginalFeePenaltyOutputUnits:rat(a*n*f,d*P),
   // Residual is not pure price impact: integer rounding, unknown fill/tick crossing all included.
   feeAdjustedOutputShortfallUnits:rat(fn-b*fd,fd),feeAdjustedOutputShortfallPpm:rat((fn-b*fd)*P,fn),
   totalOutputShortfallPpm:rat((a*n-b*d)*P,a*n),
   activeLiquidityUnits:String(l),virtualInputReserveUnits:rat(vn,vd),
   inputOverVirtualReservePpm:rat(a*vd*P,vn),tickCoverageComplete:false,actualConsumedInputUnits:null};
}
export function costSensitivity(principalUnits,grossUnits,receiptSubsetReferenceUnits){
 const p=uint(principalUnits),g=signed(grossUnits),r=uint(receiptSubsetReferenceUnits),f=ceil(p*5n,10000n);
 return {loanReference5BpsUnits:String(f),originalReceiptSubsetReferenceUnits:String(r),zeroFinancingBeforeReceiptSubsetUnits:String(g),fiveBpsBeforeReceiptSubsetUnits:String(g-f),zeroFinancingMinusReceiptSubsetUnits:String(g-r),fiveBpsMinusReceiptSubsetUnits:String(g-f-r),zeroFinancingMinusIllustrative50000Units:String(g-50000n),fiveBpsMinusIllustrative50000Units:String(g-f-50000n),actualAllInCostUnits:null,actualNetUnits:null};
}
// Exact finite search only, never borrows an observation across a head or a decision timestamp.
export function optimizeObserved(rows,{blockHash,asOf,objective='fiveBpsMinusReceiptSubsetUnits',plannedSizes=[]}){
 check(hexHash(blockHash)&&typeof asOf==='string'&&Number.isFinite(Date.parse(asOf))&&Array.isArray(rows)&&Array.isArray(plannedSizes),'invalid_search_scope');
 check(['zeroFinancingBeforeReceiptSubsetUnits','fiveBpsBeforeReceiptSubsetUnits','zeroFinancingMinusReceiptSubsetUnits','fiveBpsMinusReceiptSubsetUnits'].includes(objective),'invalid_objective');
 const needsCost=objective.endsWith('MinusReceiptSubsetUnits');
 const available=rows.filter(r=>r.blockHash===blockHash&&Number.isFinite(Date.parse(r.observedAt))&&Date.parse(r.observedAt)<=Date.parse(asOf)&&(!needsCost||(Number.isFinite(Date.parse(r.costObservedAt))&&Date.parse(r.costObservedAt)<=Date.parse(asOf))));
 check(new Set(available.map(r=>r.principalUnits)).size===available.length,'duplicate_size');
 available.forEach(r=>{check(uint(r.principalUnits)>0n,'invalid_size');if(r.status==='observed_nominal_three_leg')signed(r.sensitivity[objective])});
 const valid=available.filter(r=>r.status==='observed_nominal_three_leg').sort((a,b)=>{
   const v=signed(b.sensitivity[objective])-signed(a.sensitivity[objective]);return v>0n?1:v<0n?-1:uint(a.principalUnits)<uint(b.principalUnits)?-1:1});
 const unavailable=plannedSizes.map(s=>{uint(s);const r=available.find(x=>x.principalUnits===s);return r&&r.status==='observed_nominal_three_leg'?null:{principalUnits:s,reason:r?r.status:'not_observed_by_cutoff'}}).filter(Boolean);
 return {objective,bestObserved:valid.length?{principalUnits:valid[0].principalUnits,objectiveUnits:valid[0].sensitivity[objective]}:null,observedSamples:valid.length,plannedSamples:plannedSizes.length,unavailable,continuousOptimum:null,coverageComplete:false};
}
// Proposal only: integer midpoints adjacent to the best point, fixed cap, no quote promotion.
export function proposeAdaptiveSizes(rows,{blockHash,asOf,budget=4}){
 check(Number.isInteger(budget)&&budget>=0&&budget<=8,'invalid_budget');
 const rank=optimizeObserved(rows,{blockHash,asOf});
 if(!rank.bestObserved)return {proposals:[],reason:'no_observed_sample',observedQuoteCount:0};
 const seen=rows.filter(r=>r.blockHash===blockHash&&Number.isFinite(Date.parse(r.observedAt))&&Date.parse(r.observedAt)<=Date.parse(asOf));
 const points=seen.filter(r=>r.status==='observed_nominal_three_leg').map(r=>uint(r.principalUnits)).sort((a,b)=>a<b?-1:1),best=uint(rank.bestObserved.principalUnits),i=points.indexOf(best);
 const brackets=[[points[i-1],best],[best,points[i+1]]].filter(([a,b])=>a!==undefined&&b!==undefined&&b-a>1n);
 const proposals=brackets.slice(0,budget).map(([a,b])=>({principalUnits:String((a+b)/2n),bracket:[String(a),String(b)],status:'not_observed_proposal_only'})).filter(p=>!seen.some(r=>r.principalUnits===p.principalUnits));
 return {proposals,reason:'local_refinement_only_no_global_optimum_claim',observedQuoteCount:0};
}
export function localOptimizerGate(){
 return {status:'blocked',reason:['v4_complete_tick_bitmap_and_liquidity_net_coverage_missing','v4_protocol_specific_exact_input_step_and_crossing_engine_not_independently_validated','nominal_consumed_input_and_settlement_not_verified'],localFiniteQuote:null,continuousOptimum:null};
}
export function buildCapacityCurve(){
 const s=load(PINS.state,replayState),q=load(PINS.quote,replayQuotes),c=load(PINS.cost,replayCost);
 check(s.requests===43&&q.requests===45&&c.requests===17&&[s,q,c].every(x=>x.failure===null&&x.projection.canonicalRecheckMatched)&&s.projection.fixture===false&&q.projection.fixture===false,'incomplete_evidence');
 check(q.projection.rows.length===12&&q.projection.completedRows===12,'incomplete_samples');
 const rows=q.projection.rows.map((r,i)=>{
   const expected=ROWS[i],h=s.projection.headViews[r.headRole],ref=c.projection.rows.find(x=>x.headRole===r.headRole);
   check(r.rowId===expected.rowId&&r.principalUnits===expected.principalUnits&&r.legs.length===3&&ref?.blockHash===h.head.hash&&q.heads[r.headRole].hash===h.head.hash&&ref.originalReceiptGasSubsetWei==='367961741176','scope_mismatch');
   let input=r.principalUnits;
   const legs=r.legs.map((leg,k)=>{
     const pool=h.keys.find(x=>x.key.poolId===leg.poolId),st=pool?.state;
     check(leg.legIndex===k&&leg.poolId===expected.order[k]&&leg.amountInUnits===input&&leg.status==='historical_nominal_simulated_output'&&st.storageViewParity&&pool.key.hooks==='0x'+'0'.repeat(40),'leg_mismatch');
     const z=k===1, inDecimals=[6,18,6][k],outDecimals=[18,6,6][k];
     const diagnostic=legDiagnostics({...leg,sqrtPriceX96:st.sqrtPriceX96,liquidity:st.liquidity,zeroForOne:z,lpFeePips:st.lpFeePips,protocolFeePips:z?st.feeZeroForOnePips:st.feeOneForZeroPips,inputDecimals:inDecimals,outputDecimals:outDecimals});
     input=leg.outputUnits;return {...leg,poolName:pool.key.name,inputAsset:['USDC','native ETH','USDT'][k],outputAsset:['native ETH','USDT','USDC'][k],initialSqrtPriceX96:st.sqrtPriceX96,initialTick:st.tick,diagnostic};
   });
   const gross=String(uint(input)-uint(r.principalUnits));check(gross===r.costProjection.grossDeltaUnits,'gross_mismatch');
   const bottleneck=legs.reduce((a,b)=>{const x=a.diagnostic.feeAdjustedOutputShortfallPpm,y=b.diagnostic.feeAdjustedOutputShortfallPpm;return signed(x.numerator)*uint(y.denominator)>=signed(y.numerator)*uint(x.denominator)?a:b});
   return {rowId:r.rowId,headRole:r.headRole,blockHash:h.head.hash,blockTimestampSeconds:h.head.timestampSeconds,observedAt:q.finishedAt,costObservedAt:c.finishedAt,principalUnits:r.principalUnits,closingOutputUnits:input,grossUnits:gross,status:'observed_nominal_three_leg',legs,sensitivity:costSensitivity(r.principalUnits,gross,ref.originalReceiptGasSubsetReferenceUsdcUnits),largestFeeAdjustedRelativeShortfallLeg:bottleneck.legIndex,actualAllInCostUnits:null,actualNetUnits:null};
 });
 const asOf=[q.finishedAt,c.finishedAt,s.finishedAt].sort().at(-1);
 return {schemaVersion:1,sourceType:'pinned_historical_nominal_capacity_samples',sourcePins:Object.fromEntries(Object.entries(PINS).map(([k,v])=>[k,v[1]])),asOf,rows,headSearch:Object.fromEntries(['parent','event'].map(role=>{
   const blockHash=s.projection.headViews[role].head.hash,plannedSizes=ROWS.filter(r=>r.headRole===role).map(r=>r.principalUnits);
   return [role,{gross:optimizeObserved(rows,{blockHash,asOf,plannedSizes,objective:'zeroFinancingBeforeReceiptSubsetUnits'}),zeroFinancing:optimizeObserved(rows,{blockHash,asOf,plannedSizes,objective:'zeroFinancingMinusReceiptSubsetUnits'}),fiveBps:optimizeObserved(rows,{blockHash,asOf,plannedSizes}),adaptive:proposeAdaptiveSizes(rows,{blockHash,asOf})}];
 })),localOptimizer:localOptimizerGate(),historicalLookbackOnly:true,continuousOptimum:null,currentVerified:false,candidateEligible:false,executable:false,actualProfitVerified:false};
}

import {test,before} from 'node:test';
import assert from 'node:assert/strict';
import {buildCapacityCurve,costSensitivity,legDiagnostics,v4CombinedFeePips,optimizeObserved,proposeAdaptiveSizes,localOptimizerGate} from '../v4-capacity-curve.mjs';
let curve;
before(()=>{curve=buildCapacityCurve()});
test('actual pinned full curve retains all twelve historical nominal rows, 36 legs, no invented all-in',()=>{
 assert.equal(curve.rows.length,12);
 assert.deepEqual(curve.rows.map(r=>r.grossUnits),['189','352','673','680','-1337','-13299','55','85','19','-644','-3967','-18473']);
 assert.equal(curve.rows.reduce((a,r)=>a+r.legs.length,0),36);
 assert.equal(curve.rows.every(r=>r.actualNetUnits===null&&r.actualAllInCostUnits===null&&r.legs.every(l=>l.diagnostic.actualConsumedInputUnits===null&&!l.diagnostic.tickCoverageComplete)),true);
 assert.equal(curve.rows.every(r=>r.sensitivity.originalReceiptSubsetReferenceUnits==='977'&&BigInt(r.sensitivity.zeroFinancingMinusReceiptSubsetUnits)<0n&&BigInt(r.sensitivity.fiveBpsMinusReceiptSubsetUnits)<0n),true);
 assert.equal(curve.actualProfitVerified,false);
});
test('actual bottleneck dominates all raw relative shortfall comparisons, with larger input depth pressure',()=>{
 assert.ok(curve.rows.every(r=>r.largestFeeAdjustedRelativeShortfallLeg===1));
 const ppm=r=>{const x=r.legs[1].diagnostic.feeAdjustedOutputShortfallPpm;return Number(x.numerator)/Number(x.denominator)};
 assert.ok(ppm(curve.rows[0])<558&&ppm(curve.rows[0])>557);
 assert.ok(ppm(curve.rows[5])>21305);
 assert.equal(curve.rows[5].legs[1].simulatedGasUnits,'42312');
});
test('exact directional V4 overlap fee rule, bounds and decimal scale',()=>{
 assert.equal(v4CombinedFeePips(500,999),1499);
 assert.equal(v4CombinedFeePips(999999,1000),1000000);
 for(const [lp,p] of [[-1,0],[0,1001],[0.5,0]])assert.throws(()=>v4CombinedFeePips(lp,p),/invalid_fee/);
 const base={amountInUnits:'1000000',outputUnits:'1000000',sqrtPriceX96:String(1n<<96n),liquidity:'10000000',zeroForOne:true,lpFeePips:0,protocolFeePips:0,inputDecimals:6,outputDecimals:18};
 const a=legDiagnostics(base);
 assert.deepEqual(a.marginalPriceWholeTokens,{numerator:'1',denominator:'1000000000000'});
 assert.deepEqual(a.feeAdjustedOutputShortfallPpm,{numerator:'0',denominator:'1'});
 assert.deepEqual(a.inputOverVirtualReservePpm,{numerator:'100000',denominator:'1'});
 const b=legDiagnostics({...base,sqrtPriceX96:String(2n<<96n),zeroForOne:false});
 assert.deepEqual(b.marginalPriceWholeTokens,{numerator:'1',denominator:'4000000000000'});
 assert.throws(()=>legDiagnostics({...base,inputDecimals:1.2}),/invalid_decimals/);
 assert.throws(()=>legDiagnostics({...base,amountInUnits:'01'}),/invalid_integer/);
});
test('financing uses exact ceiling for sub-unit fees and preserves signed hypothetical costs',()=>{
 assert.deepEqual(costSensitivity('122875','673','977'),{loanReference5BpsUnits:'62',originalReceiptSubsetReferenceUnits:'977',zeroFinancingBeforeReceiptSubsetUnits:'673',fiveBpsBeforeReceiptSubsetUnits:'611',zeroFinancingMinusReceiptSubsetUnits:'-304',fiveBpsMinusReceiptSubsetUnits:'-366',zeroFinancingMinusIllustrative50000Units:'-49327',fiveBpsMinusIllustrative50000Units:'-49389',actualAllInCostUnits:null,actualNetUnits:null});
 assert.equal(costSensitivity('1','-1','1').loanReference5BpsUnits,'1');
 assert.equal(costSensitivity('2000','0','0').loanReference5BpsUnits,'1');
 assert.throws(()=>costSensitivity('1','-0','0'),/invalid_integer/);
});
test('best finite samples by anchor, cannot silently claim continuous optimum',()=>{
 assert.deepEqual(curve.headSearch.parent.gross.bestObserved,{principalUnits:'250000',objectiveUnits:'680'});
 assert.deepEqual(curve.headSearch.parent.fiveBps.bestObserved,{principalUnits:'122875',objectiveUnits:'-366'});
 assert.deepEqual(curve.headSearch.event.fiveBps.bestObserved,{principalUnits:'50000',objectiveUnits:'-917'});
 assert.equal(curve.headSearch.parent.fiveBps.continuousOptimum,null);
 assert.equal(localOptimizerGate().status,'blocked');
 assert.equal(localOptimizerGate().localFiniteQuote,null);
});
test('head isolation and temporal gate refuse use of future quote or future cost observation',()=>{
 const r=curve.rows[0],plannedSizes=['25000','50000'];
 const args={blockHash:r.blockHash,plannedSizes};
 const before=new Date(Date.parse(r.observedAt)-1).toISOString();
 assert.equal(optimizeObserved(curve.rows,{...args,asOf:before,objective:'zeroFinancingBeforeReceiptSubsetUnits'}).observedSamples,0);
 assert.equal(optimizeObserved(curve.rows,{...args,asOf:r.observedAt}).observedSamples,0);
 assert.equal(optimizeObserved(curve.rows,{...args,asOf:r.observedAt,objective:'zeroFinancingBeforeReceiptSubsetUnits'}).observedSamples,6);
 const current=optimizeObserved(curve.rows,{...args,asOf:curve.asOf});
 assert.equal(current.observedSamples,6);
 assert.ok(current.unavailable.length===0);
});
test('missing, failed and duplicate samples remain distinct; adaptive budget gives proposals not quotes',()=>{
 const r=curve.rows[0],opts={blockHash:r.blockHash,asOf:curve.asOf,plannedSizes:['25000','50000','122875']};
 const outcome=optimizeObserved([r,{...curve.rows[1],status:'explicit_pool_liquidity_revert'}],opts);
 assert.deepEqual(outcome.unavailable,[{principalUnits:'50000',reason:'explicit_pool_liquidity_revert'},{principalUnits:'122875',reason:'not_observed_by_cutoff'}]);
 assert.throws(()=>optimizeObserved([r,r],opts),/duplicate_size/);
 const p=proposeAdaptiveSizes(curve.rows,{...opts,budget:1});
 assert.deepEqual(p.proposals,[{principalUnits:'86437',bracket:['50000','122875'],status:'not_observed_proposal_only'}]);
 assert.equal(p.observedQuoteCount,0);
 assert.deepEqual(proposeAdaptiveSizes(curve.rows,{...opts,budget:0}).proposals,[]);
});

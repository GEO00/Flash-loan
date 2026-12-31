import test from 'node:test';
import assert from 'node:assert/strict';
import {toBeHex,AbiCoder} from 'ethers';
import {V4_QUOTE_ROWS,V4_STUDY_SIZES_UNITS,V4_QUOTE_HEAD,V4_QUOTER,V4_QUOTER_ABI,V4_ASSUMPTIONS,v4QuoteSpec,decodeV4QuoteOutput,projectV4QuoteStudy} from '../v4-quote-study.mjs';
import {V4_KEYS,V4_TOKENS} from '../v4-identity-state.mjs';
const w=n=>toBeHex(n,32).slice(2), raw=(out,gas=21000n)=>'0x'+w(out)+w(gas);
const addressWord=a=>a.slice(2).padStart(64,'0');
const row=V4_QUOTE_ROWS[0],other=V4_QUOTE_ROWS[1];
const first=(r=row,result=raw(10n))=>({spec:v4QuoteSpec(r.rowId,0),result});
const second=(r=row,inUnits='10',result=raw(9000n))=>({spec:v4QuoteSpec(r.rowId,1,inUnits),result});

test('sixteen nonadaptive fixed rows with both ordered directions and exact principal grid',()=>{
 assert.deepEqual(V4_STUDY_SIZES_UNITS,['10000','100000','1000000','10000000','12500000','20000000','50000000','100000000']);
 assert.equal(V4_QUOTE_ROWS.length,16);assert.equal(new Set(V4_QUOTE_ROWS.map(r=>r.rowId)).size,16);
 for(let i=0;i<8;i++){
  const [forward,reverse]=V4_QUOTE_ROWS.slice(i*2,i*2+2);
  assert.equal(forward.principalUnits,V4_STUDY_SIZES_UNITS[i]);assert.equal(reverse.principalUnits,forward.principalUnits);
  assert.deepEqual(forward.order,[V4_KEYS[3].poolId,V4_KEYS[2].poolId]);assert.deepEqual(reverse.order,[...forward.order].reverse());
 }
 assert.throws(()=>V4_QUOTE_ROWS.push(row));assert.throws(()=>row.order.reverse());
});
test('exact manual ABI words, fixed gas and exact historical hash',()=>{
 for(const r of V4_QUOTE_ROWS)for(const leg of [0,1]){
  const p=leg===0?null:'54321',key=V4_KEYS.find(k=>k.poolId===r.order[leg]);
  const s=v4QuoteSpec(r.rowId,leg,p), amount=leg===0?r.principalUnits:p;
  // Dynamic outer struct at 32, eight inner fields/words with empty bytes at offset 256.
  const expected='0xaa9d21cb'+w(32n)+addressWord(key.currency0)+addressWord(key.currency1)+w(key.fee)+w(key.tickSpacing)+addressWord(key.hooks)+w(leg===0?1:0)+w(BigInt(amount))+w(256)+w(0);
  assert.deepEqual(s.params,[{to:V4_QUOTER,data:expected,gas:'0x4c4b40'},V4_QUOTE_HEAD.hash]);
  assert.equal(s.amountInUnits,amount);assert.equal(s.inToken,leg===0?V4_TOKENS.USDC:V4_TOKENS.cbBTC);assert.equal(s.outToken,leg===0?V4_TOKENS.cbBTC:V4_TOKENS.USDC);
  const [decoded]=V4_QUOTER_ABI.decodeFunctionData('quoteExactInputSingle',s.params[0].data);assert.equal(decoded.hookData,'0x');assert.equal(decoded.poolKey.hooks,'0x'+'0'.repeat(40));
 }
});
test('reject unsupported rows, invalid legs, wrong first-leg seed and noncanonical chained amounts',()=>{
 assert.throws(()=>v4QuoteSpec('fake',0),/out_of_scope/);assert.throws(()=>v4QuoteSpec(row.rowId,2),/out_of_scope/);
 assert.throws(()=>v4QuoteSpec(row.rowId,0,'1'),/forbidden/);
 for(const x of [null,1,1n,'0','00','01','-1','1e1',' 1','100000001',String(1n<<127n)])assert.throws(()=>v4QuoteSpec(row.rowId,1,x),/out_of_range/);
 assert.equal(v4QuoteSpec(row.rowId,1,'100000000').amountInUnits,'100000000');
});
test('decode canonical positive fixed-width outputs and bounded simulated gas, not receipt fields',()=>{
 assert.deepEqual(decodeV4QuoteOutput(raw(1n,1n),0),{outputUnits:'1',simulatedGasUnits:'1'});
 assert.deepEqual(decodeV4QuoteOutput(raw(100000000n,5000000n),0),{outputUnits:'100000000',simulatedGasUnits:'5000000'});
 assert.equal(decodeV4QuoteOutput(raw((1n<<127n)-1n),1).outputUnits,String((1n<<127n)-1n));
 for(const s of ['0x','0xzz','0xecbd9804'+w(1n),raw(1n)+'00',raw(1n).slice(0,-2),{},null])assert.throws(()=>decodeV4QuoteOutput(s));
 assert.throws(()=>decodeV4QuoteOutput(raw(0n)));assert.throws(()=>decodeV4QuoteOutput(raw(100000001n),0),/cap_exceeded/);assert.throws(()=>decodeV4QuoteOutput(raw(1n<<127n),1));
 for(const gas of [0n,5000001n,1n<<255n])assert.throws(()=>decodeV4QuoteOutput(raw(1n,gas)));
 assert.throws(()=>decodeV4QuoteOutput(raw(1n),3));
});
test('strict ordered prefix projection preserves missing and exact chained integer output',()=>{
 const none=projectV4QuoteStudy([]);assert.equal(none.observedQuoteReads,0);assert.ok(none.rows.every(r=>r.status==='not_observed'));
 const partial=projectV4QuoteStudy([first()]);assert.equal(partial.rows[0].status,'second_leg_not_observed');assert.equal(partial.rows[0].costProjection,null);assert.equal(partial.rows[1].status,'not_observed');
 const full=projectV4QuoteStudy([first(),second()],{quoterIdentityVerified:true});assert.equal(full.rows[0].status,'historical_two_leg_nominal_outputs');assert.equal(full.rows[0].firstLeg.sourceBackedSimulatedFullInputDelta,true);assert.equal(full.rows[0].secondLeg.spec.amountInUnits,'10');
 assert.deepEqual(full.rows[0].costProjection,{closingOutputUnits:'9000',grossDeltaUnits:'-1000',illustrativeLoanFeeUnits:'5',illustrativeAfterLoanDeltaUnits:'-1005',illustrativeGasReserveUsdcUnits:'50000',illustrativeAfterCostsDeltaUnits:'-51005',illustrativeZeroLoanFeeAfterReserveDeltaUnits:'-51000'});
 for(const x of [full,...full.rows,...[full.rows[0].firstLeg,full.rows[0].secondLeg]])assert.notEqual(x.candidateEligible,true),assert.notEqual(x.executable,true),assert.notEqual(x.settledInputVerified,true);
 assert.equal(full.sourceBytecodeEquivalence,false);assert.equal(full.currentVerified,false);assert.equal(full.loanAvailabilityVerified,false);assert.equal(full.assumptions,V4_ASSUMPTIONS);assert.doesNotThrow(()=>JSON.stringify(full));
 assert.equal(projectV4QuoteStudy([first(),second()]).rows[0].firstLeg.sourceBackedSimulatedFullInputDelta,false);
});
test('failure rows remain unavailable and skip second leg without replacing a row or promoting a zero',()=>{
 const denied={spec:v4QuoteSpec(row.rowId,0),error:'rpc_error'};
 const x=projectV4QuoteStudy([denied,first(other)]);assert.equal(x.rows[0].status,'first_leg_unavailable');assert.equal(x.rows[0].firstLeg.outputUnits,null);assert.equal(x.rows[1].status,'second_leg_not_observed');
 for(const bad of ['https://private.endpoint.token',raw(0n),raw(1n,0n),raw(100000001n)]){
  const x=projectV4QuoteStudy([first(row,bad),first(other)]);assert.equal(x.rows[0].status,'first_leg_unavailable');assert.equal(x.rows[0].firstLeg.sourceBackedSimulatedFullInputDelta,false);
  if(!bad.startsWith('0x'))assert.equal(x.rows[0].firstLeg.rawResult,null);
 }
 const y=projectV4QuoteStudy([first(),{spec:v4QuoteSpec(row.rowId,1,'10'),error:'timeout'},first(other)]);assert.equal(y.rows[0].status,'second_leg_unavailable');assert.equal(y.rows[0].costProjection,null);assert.equal(y.rows[1].status,'second_leg_not_observed');
 assert.throws(()=>projectV4QuoteStudy([denied,second()]));assert.throws(()=>projectV4QuoteStudy([first(),first(other)]));
 assert.throws(()=>projectV4QuoteStudy([{spec:v4QuoteSpec(row.rowId,0),error:'https://private.endpoint.token'}]));
});
test('reject wrong targets, stale hash, altered calldata, excessive gas, mismatched chaining, duplicates and extra observation data',()=>{
 const x=first(),clone=()=>structuredClone(x);
 for(const mutate of [s=>s.params[0].to='0x'+'1'.repeat(40),s=>s.params[0].data+='ff',s=>s.params[0].gas='0xffffff',s=>s.params[0].from='0x'+'1'.repeat(40),s=>s.params[1]='latest',s=>s.method='eth_sendTransaction',s=>s.poolId=V4_KEYS[0].poolId,s=>s.amountInUnits='1']){
  const y=clone();mutate(y.spec);assert.throws(()=>projectV4QuoteStudy([y]),/spec_mismatch/);
 }
 assert.throws(()=>projectV4QuoteStudy([x,second(row,'11')]));assert.throws(()=>projectV4QuoteStudy([x,x]));assert.throws(()=>projectV4QuoteStudy([{...x,error:'rpc_error'}]));assert.throws(()=>projectV4QuoteStudy([x],{quoterIdentityVerified:'true'}));assert.throws(()=>projectV4QuoteStudy(Array(33).fill(x)));
});
test('even a positive hypothetical after-cost output never promotes actual profit/eligibility',()=>{
 const x=projectV4QuoteStudy([first(),second(row,'10',raw(100000n))],{quoterIdentityVerified:true});
 assert.equal(x.rows[0].costProjection.illustrativeAfterCostsDeltaUnits,'39995');assert.equal(x.rows[0].costProjection.illustrativeZeroLoanFeeAfterReserveDeltaUnits,'40000');assert.equal(x.rows[0].eligible,false);assert.equal(x.executable,false);assert.equal(x.candidateEligible,false);assert.equal(x.realExecutionFeesVerified,false);assert.equal(x.settledInputVerified,false);
});

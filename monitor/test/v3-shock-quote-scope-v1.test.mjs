import test from 'node:test';
import assert from 'node:assert/strict';
import {SHOCK_QUOTE_SCOPE as S,planShockQuotePreview,compareSyntheticShockQuotes} from '../v3-shock-quote-scope-v1.mjs';
const h=c=>'0x'+c.repeat(64);
function anchor(symbol,number,headHash,parentHash,prevHash,groupIndex=0){
 const p=S.groups.find(g=>g.symbol===symbol).pools[groupIndex];
 return {status:'provisional_observed_trigger',head:{number:String(number),hash:h(headHash),parentHash:h(parentHash),timestampSeconds:1700000000+number},parent:{number:String(number-1),hash:h(parentHash),parentHash:h(prevHash),timestampSeconds:1700000000+number-1},poolId:p.poolId,venue:p.venue,token0:p.token0,token1:p.token1,feePips:p.feePips,trigger:{method:'single_swap',logIndex:'1',transactionHash:h('e'),signedNativeUsdcDeltaUnits:'-1000000000',cumulativeSignedNativeUsdcDeltaUnits:'-1000000000',thresholdUnits:'1000000000'},qualifyingLogIdentities:['synthetic-log-identity']};
}
const selection=(...anchors)=>({status:'synthetic_trigger_fixture',anchors,missingAnchors:2-anchors.length,currentVerified:false,executable:false});
const plan=s=>planShockQuotePreview({selection:s,sourceType:'synthetic_trigger_fixture'});
function q(r,out='9999990'){
 const input=r.principalUnits,mid='1000';
 return {anchorIndex:r.anchorIndex,phase:r.phase,head:r.head,poolIds:r.poolIds,principalUnits:input,sourceType:'synthetic_quote_fixture',status:'quoted',returnedUnits:out,legs:[0,1].map(i=>({status:'quoted',head:r.head,poolId:r.poolIds[i],venue:r.venues[i],feePips:r.fees[i],tokenIn:r.tokenOrder[i],tokenOut:r.tokenOrder[i+1],amountInUnits:i?mid:input,amountOutUnits:i?out:mid}))};
}
test('fixed 14 pool scope, 2(n-1) routes, two sizes/two heads, exact cap 215; no actual authorization',()=>{
 const s=selection(anchor('WETH',100,'a','b','c'),anchor('EURC',200,'d','c','b',1)),p=plan(s);
 assert.equal(S.addresses.length,14);assert.deepEqual(S.groups.map(g=>g.pools.length),[4,4,4,2]);assert.equal(p.rows.length,48);assert.equal(p.coverage.plannedOriginReads,215);assert.equal(p.coverage.quoteAuthorized,false);assert.equal(p.actualQuoteManifestAvailable,false);
 for(const [i,a] of p.anchors.entries()){
  assert.equal(a.expectedPaths,6);assert.equal(a.maximumQuoteViewsPerHead,20);assert.equal(a.fixedReadsPerHead,33);
  assert.equal(new Set(p.rows.filter(r=>r.anchorIndex===i).map(r=>r.poolIds.join('|'))).size,6);
  assert.ok(p.rows.filter(r=>r.anchorIndex===i).every(r=>r.poolIds.includes(a.triggerPoolId)&&new Set(r.poolIds).size===2));
 }
 const small=plan(selection(anchor('USDbC',100,'a','b','c')));
 assert.equal(small.rows.length,8);assert.equal(small.coverage.plannedOriginReads,60);assert.equal(small.anchors[0].fixedReadsPerHead,21);assert.equal(small.anchors[0].maximumQuoteViewsPerHead,8);
 assert.equal(plan(selection()).rows.length,0);assert.equal(plan(selection()).coverage.plannedOriginReads,0);
 assert.deepEqual(plan(s),plan(s));
});
test('withheld or missing parent retains denominator, no replacement; reject trigger, identity, order and authority mutations',()=>{
 const a=anchor('cbBTC',100,'a','b','c'),s=selection({...a,status:'withheld',reason:'removed_trigger'},anchor('USDbC',200,'d','c','b'));
 const p=plan(s);assert.equal(p.rows.length,32);assert.equal(p.rows.filter(r=>r.status==='withheld_anchor').length,24);
 assert.equal(plan(selection({...a,parent:null})).rows.filter(r=>r.status==='withheld_anchor').length,24);
 for(const bad of [{...a,poolId:S.groups[1].pools[1].poolId},{...a,trigger:{...a.trigger,signedNativeUsdcDeltaUnits:'999999999'}},{...a,parent:{...a.parent,hash:h('e')}},{...a,feePips:500}]){
  assert.throws(()=>plan(selection(bad)));
 }
 assert.throws(()=>plan(selection(a,a)));assert.throws(()=>planShockQuotePreview({selection:selection(a),sourceType:'actual_historical_reconciled'}));
 const provisional=planShockQuotePreview({selection:selection(a),sourceType:'provisional_stream_preview'});assert.equal(provisional.sourceReconciled,false);
});
test('synthetic exact paired quote changes, costs separate, unknown baselines never positive claim',()=>{
 const s=selection(anchor('WETH',100,'a','b','c')),p=plan(s),a=p.rows.find(r=>r.phase==='parent'&&r.principalUnits==='10000000'),b=p.rows.find(r=>r.phase==='event'&&r.principalUnits===a.principalUnits&&r.poolIds.join('|')===a.poolIds.join('|'));
 const aQuote=q(a,'9999000'),bQuote=q(b,'10060000'),fees=[a,b].map(r=>({anchorIndex:r.anchorIndex,phase:r.phase,head:r.head,premiumBps:'5',sourceType:'synthetic_premium_reference'}));
 const result=compareSyntheticShockQuotes({selection:s,quotes:[aQuote,bQuote],feeReferences:fees,sourceType:'synthetic_quote_fixture'}),pair=result.pairs.find(r=>r.principalUnits===a.principalUnits&&r.poolIds.join('|')===a.poolIds.join('|'));
 assert.equal(result.rows.length,24);assert.equal(result.pairs.length,12);assert.equal(result.coverage.matchedPairs,1);assert.equal(pair.grossChangeUsdcUnits,'61000');assert.equal(pair.newPositiveGrossFixture,true);assert.equal(pair.parentFeeOnlyEstimateUnits,'-6000');assert.equal(pair.eventFeeOnlyEstimateUnits,'55000');assert.equal(pair.eventAfterAssumedReserveEstimateUnits,'5000');assert.equal(pair.newPositiveAfterAssumedReserveFixture,true);
 const missing=compareSyntheticShockQuotes({selection:s,quotes:[bQuote],sourceType:'synthetic_quote_fixture'}).pairs.find(r=>r.principalUnits===a.principalUnits&&r.poolIds.join('|')===a.poolIds.join('|'));
 assert.equal(missing.grossChangeUsdcUnits,null);assert.equal(missing.newPositiveGrossFixture,null);assert.equal(missing.eventFeeOnlyEstimateUnits,null);
 const failed={...aQuote,status:'unavailable',returnedUnits:null,legs:[{...aQuote.legs[0],status:'unavailable',amountOutUnits:null,reason:'view_unavailable'}]};
 assert.equal(compareSyntheticShockQuotes({selection:s,quotes:[failed,bQuote],sourceType:'synthetic_quote_fixture'}).pairs[0].parentStatus,'quote_unavailable');
 for(const bad of [{...bQuote,head:a.head},{...bQuote,returnedUnits:'1'},{...bQuote,legs:[bQuote.legs[0],{...bQuote.legs[1],amountInUnits:'999'}]}])assert.throws(()=>compareSyntheticShockQuotes({selection:s,quotes:[aQuote,bad],sourceType:'synthetic_quote_fixture'}));
 assert.throws(()=>compareSyntheticShockQuotes({selection:s,quotes:[bQuote],sourceType:'actual_historical_quote'}));
});
test('same block exact first input reuse cannot silently diverge across routes',()=>{
 const s=selection(anchor('EURC',100,'a','b','c')),p=plan(s),r=p.rows.find(r=>r.phase==='parent'&&r.principalUnits==='10000000'),r2=p.rows.find(x=>x.phase===r.phase&&x.principalUnits===r.principalUnits&&x.poolIds[0]===r.poolIds[0]&&x.poolIds[1]!==r.poolIds[1]);assert.ok(r2);
 const a=q(r),b=q(r2);b.legs[0].amountOutUnits='1001';b.legs[1].amountInUnits='1001';
 assert.throws(()=>compareSyntheticShockQuotes({selection:s,quotes:[a,b],sourceType:'synthetic_quote_fixture'}),/conflicting_same_block_leg/);
});

import test from 'node:test';import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';import {gunzipSync} from 'node:zlib';import {Interface} from 'ethers';
import {boundedIntervalPlan,boundedRequestPlan,narrowStateProjection,verifyCorrectedRawResults} from '../v3-weth-two-pool-interval-plan.mjs';
import {quoteBoundedU500Interval} from '../v3-weth-bounded-active-interval.mjs';
import {sqrtPriceAtTick} from '../v3-local-quote.mjs';
const D=boundedIntervalPlan(),WETH='0x4200000000000000000000000000000000000006',USDC='0x833589fcd6edb6e08f4c7c32d4f71b54bda02913';
test('actual failed archive independently replayed and dense counts retained',()=>{
 assert.equal(D.previousAttempt.status,'partial_or_unavailable');assert.equal(D.previousAttempt.requests,9);assert.equal(D.previousAttempt.canonicalRecheckMatched,false);
 const lines=D.rootCauseRows.filter(x=>x.getter==='TickLens');
 assert.deepEqual(lines.map(x=>x.initializedTicks),[32,22,20,121,250,256]);
 assert.deepEqual(lines.map(x=>x.gasUsed),['391979','280672','258937','1364209','2000602','2000616']);
 assert.deepEqual(lines.map(x=>x.success),[true,true,true,true,false,false]);assert.equal(lines[4].resultBytes,0);assert.equal(lines[5].resultBytes,0);
});
test('bounded corrected scope removes dense TickLens and unnecessary U100 lower word',()=>{
 assert.equal(D.plannedOrigins,10);assert.deepEqual(D.phaseCounts,[20,5]);assert.equal(D.removedChildren,7);assert.equal(D.removedTickLens,4);assert.equal(D.nominalChildGas,5500000);
 assert.deepEqual(D.priorObservedSuccessfulSelectedChildren.map(r=>r.id),[2,3,4,5,8]);assert.equal(D.policy.noNetworkHere,true);
 const p=boundedRequestPlan();p[8].params[1]='latest';assert.notEqual(boundedRequestPlan()[8].params[1],'latest');
});
test('archived offline partial-word and no-crossing solver matches 4 routes and 8 legs',()=>{
 assert.equal(D.offlineParity.exactRows,4);assert.equal(D.offlineParity.exactLegs,8);
 assert.deepEqual(D.offlineParity.routeRows.map(r=>r.returnedUnits),['9995039','9992770','998556349','998330185']);
 for(const r of D.offlineParity.routeRows){assert.equal(r.estimatedNetUsdcUnits,null);assert.ok(BigInt(r.grossUsdcUnits)<0n);assert.equal(r.executable,false);const q=r.legs.find(l=>l.interval!==null);assert.equal(q.actualCrossedInitializedTicks,0);assert.equal(q.initializedTicksCrossed,1);assert.deepEqual([q.interval.lowerTick,q.interval.upperTick],[-202260,-202250]);}
});
test('large input, missing active word and missing neighbors fail closed',()=>{
 const {snapshots:[,s],observations:[,o]}=narrowStateProjection();const q=(snapshot,tokenIn,amountInUnits)=>quoteBoundedU500Interval({snapshot,observation:o,tokenIn,amountInUnits});
 for(const token of [WETH,USDC]){const big=q(s,token,'100000000000000000000000000000');assert.equal(big.status,'withheld');assert.equal(big.amountOutUnits,null);assert.equal(big.reasonCodes[0],'initialized_boundary_or_larger_input');}
 const no=q({...s,bitmapWords:[]},USDC,'10000000');assert.equal(no.status,'withheld');
 const empty=q({...s,bitmapWords:[{word:-80,bitmap:'0x'+'0'.repeat(64)}]},USDC,'10000000');assert.equal(empty.reasonCodes[0],'neighboring_initialized_tick_unknown');
 const stale=q({...s,block:{...s.block,number:'1'}},USDC,'10000000');assert.equal(stale.reasonCodes[0],'scope_unverified');
 const atBoundary=q({...s,tick:-202260,sqrtPriceX96:String(sqrtPriceAtTick(-202260))},USDC,'10000000');assert.equal(atBoundary.reasonCodes[0],'starting_at_boundary');
});
test('corrected raw results verifier uses exact same-hash bytes, fixtures never establish provider provenance',()=>{
 const dir=new URL('../../docs/evidence/',import.meta.url),old=JSON.parse(gunzipSync(readFileSync(new URL('base-2026-12-31-v3-weth-two-pool-aggregate-result.json.gz',dir))));
 const a=new Interface(['function multicall((address target,uint256 gasLimit,bytes callData)[] calls) returns(uint256 blockNumber,(bool success,uint256 gasUsed,bytes returnData)[] returnData)']);
 const [n,returns]=a.decodeFunctionResult('multicall',old.journal[8].result);
 // Offline constructed wrapper and duplicate header, not a fresh or real
 // corrected acquisition; used only to exercise raw-result verifier.
 const fixture=old.journal.map(r=>r.result);fixture[8]=a.encodeFunctionResult('multicall',[n,[2,3,4,5,8].map(i=>Array.from(returns[i]))]);fixture.push(fixture[1]);
 const q=verifyCorrectedRawResults(fixture);assert.equal(q.rawChildrenMatched,25);assert.equal(q.exactRows,4);assert.equal(q.providerProvenanceEstablished,false);assert.equal(q.executable,false);
 const wrong=structuredClone(fixture);wrong[9]={...wrong[9],gasUsed:'0x1'};assert.throws(()=>verifyCorrectedRawResults(wrong),/corrected_header_mismatch/);
 const mutated=structuredClone(fixture),[bn,rr]=a.decodeFunctionResult('multicall',mutated[8]),v=rr.map(r=>Array.from(r));v[4][2]='0x12';mutated[8]=a.encodeFunctionResult('multicall',[bn,v]);assert.throws(()=>verifyCorrectedRawResults(mutated),/corrected_child_mismatch/);
});

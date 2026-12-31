import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildPlan,aeroQuoteSpecs,verifyAeroQuote,AERO_ABI} from '../aero-cbbtc-cross-venue-plan.mjs';
import {volatileInputArithmetic} from '../aero-volatile-arithmetic.mjs';
const p=await buildPlan();
test('actual archives replay and fixed exact 16-row scope, 143 cap, no acquisition',()=>{
 const b=readFileSync(new URL('../../docs/evidence/base-2026-12-31-aero-cbbtc-cross-venue-plan.json',import.meta.url),'utf8');
 assert.equal(JSON.stringify(p,null,2)+'\n',b);assert.equal(p.rows.length,16);assert.equal(p.fixedPreQuoteRequests.length,66);assert.equal(p.cap.maxOriginReads,143);
 assert.equal(p.acquisitionAuthorized,false);assert.ok(p.rows.every(r=>r.poolIds.includes(p.aeroContext.poolId)&&new Set(r.poolIds).size===2));
 assert.equal(new Set(p.rows.map(r=>[r.principalUnits,...r.poolIds].join('|'))).size,16);
 assert.equal(p.excludedBasicObservations.length,3);assert.equal(p.v3.length,4);
});
test('six exact source-specific Aero quote/fee contexts and integer parity; mutations withheld',()=>{
 for(const [i,input] of [[0,'10000000'],[1,'20000']]){const t=p.tokens[i].address,s=aeroQuoteSpecs(p,t,input);const actual=volatileInputArithmetic({reserve0:BigInt(p.aeroContext.reserves.reserve0),reserve1:BigInt(p.aeroContext.reserves.reserve1),tokenInIndex:i,grossInput:BigInt(input),feeBps:30n});
 const values=[[30n],[30n,0n,false],[30n,0n,false],[actual.formulaOutputUnits],[actual.formulaOutputUnits],[actual.formulaOutputUnits]];const raw=s.map((sp,j)=>AERO_ABI.encodeFunctionResult(sp.fn,values[j]));
 assert.equal(verifyAeroQuote(p,t,input,raw).outputUnits,String(actual.formulaOutputUnits));assert.equal(verifyAeroQuote(p,t,input,raw).actualConsumedInputVerified,false);
 assert.equal(s[5].params[0].data.slice(0,10),'0x3c5ba2b9');assert.equal(s[1].params[0].data.slice(0,10),'0xdb6b39b4');
 const bad=[...raw];bad[2]=AERO_ABI.encodeFunctionResult('getFee',[31,0,false]);assert.throws(()=>verifyAeroQuote(p,t,input,bad));
 const mismatch=[...raw];mismatch[5]=AERO_ABI.encodeFunctionResult('quoteExactInputSingleV2',[actual.formulaOutputUnits+1n]);assert.throws(()=>verifyAeroQuote(p,t,input,mismatch));
 }
 assert.throws(()=>aeroQuoteSpecs(p,'0x0000000000000000000000000000000000000000','10000000'));assert.throws(()=>aeroQuoteSpecs(p,p.tokens[0].address,'0'));
});

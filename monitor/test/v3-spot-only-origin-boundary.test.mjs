// Document the pure arithmetic boundary independently of source verification.
import test from 'node:test';
import assert from 'node:assert/strict';
import {Interface} from 'ethers';
import {loadPinnedSpotOnlyV3} from '../v3-spot-only-bound-replay-v3.mjs';
import {prepareSpotOnlyV3,spotSlot0ReceiptSHA256} from '../v3-spot-only-bound-v3.mjs';
import {sqrtPriceAtTick} from '../v3-local-quote.mjs';
import {auditRuntimeBoundaries} from '../architecture-policy.mjs';
test('exact receipt hash cannot be changed even if the caller recomputes the row digest',async()=>{
 const {spots}=await loadPinnedSpotOnlyV3(),s=structuredClone(spots[0]);
 s.slot0Receipt.params[1]='0x'+'7'.repeat(64);
 s.slot0ReceiptSHA256=spotSlot0ReceiptSHA256(s.slot0Receipt);
 assert.equal(prepareSpotOnlyV3(s).status,'withheld');
});
test('caller-shaped synthetic price is conditional arithmetic, never provenance or executable evidence',async()=>{
 const {spots}=await loadPinnedSpotOnlyV3(),s=structuredClone(spots[0]);
 const abi=new Interface([`function slot0() view returns(uint160,int24,uint16,uint16,uint16,${s.venue==='pancakeswap-v3'?'uint32':'uint8'},bool)`]);
 const slot=[...abi.decodeFunctionResult('slot0',s.slot0Receipt.result)];
 s.tick+=1;s.sqrtPriceX96=String(sqrtPriceAtTick(s.tick));slot[0]=BigInt(s.sqrtPriceX96);slot[1]=BigInt(s.tick);
 s.slot0Receipt.result=abi.encodeFunctionResult('slot0',slot);s.slot0ReceiptSHA256=spotSlot0ReceiptSHA256(s.slot0Receipt);
 s.metadataRuntimeHash=s.stateRuntimeHash='0x'+'a'.repeat(64);s.metadataReceiptSHA256='b'.repeat(64);s.stateReceiptSHA256='c'.repeat(64);
 const prepared=prepareSpotOnlyV3(s);assert.equal(prepared.status,'prepared_historical_spot_only');
 const hypothetical=prepared.bound({poolId:s.poolId,block:s.block,metadataReceiptSHA256:s.metadataReceiptSHA256,stateReceiptSHA256:s.stateReceiptSHA256,slot0ReceiptSHA256:s.slot0ReceiptSHA256,tokenIn:s.token0,amountInUnits:'10000'});
 assert.equal(hypothetical.status,'conditional_upper_bound');
 assert.equal(hypothetical.candidateEligible,false);assert.equal(hypothetical.currentVerified,false);assert.equal(hypothetical.executable,false);
 // The real frozen receipt and metadata hashes differ. Only the archived
 // replay binds those actually observed sources; caller attestation can't.
 assert.notEqual(s.slot0ReceiptSHA256,spots[0].slot0ReceiptSHA256);
 const audit=auditRuntimeBoundaries();assert.equal(audit.violations.length,0);
 assert.equal(audit.rows.some(r=>r.modules.some(p=>p.includes('v3-spot-only')||p.includes('v3-cost-ceiling'))),false);
});

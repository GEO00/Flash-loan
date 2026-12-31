import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {declaration,declarationBytes,B2_ABI} from '../curve-ng-stage-b2-plan.mjs';
test('sealed actual B1 gives four standard rows, four withheld, exactly 74 fixed historical identity and reserve getter reads',()=>{
 const d=declaration();
 assert.equal(d.slots.length,8);assert.equal(d.slots.filter(s=>s.scheduled&&s.pair==='USDC/USDbC').length,4);assert.equal(d.slots.filter(s=>!s.scheduled&&s.pair==='USDC/EURC').length,4);
 assert.equal(d.schedule.length,74);assert.equal(d.bounds.maxOriginReads,74);
 const eligible=new Set(d.slots.filter(s=>s.scheduled).map(s=>s.poolAddress)),targets=new Set([...Object.values(d.contracts),...d.tokens.map(t=>t.address),...eligible]);
 for(const s of d.schedule){
  if(s.method==='eth_call'){assert.ok(targets.has(s.params[0].to.toLowerCase()));assert.equal(s.params[1],d.head.hash);assert.equal(s.params[0].data.slice(0,10),B2_ABI.getFunction(s.fn).selector);}
  else if(s.method==='eth_getCode'){assert.ok(targets.has(s.params[0].toLowerCase()));assert.equal(s.params[1],d.head.hash);}
  else assert.ok(['eth_chainId','eth_getBlockByNumber'].includes(s.method));
  if(s.row!==undefined)assert.ok(d.slots[s.row].scheduled);
 }
 assert.equal(d.schedule.filter(s=>s.role==='pool_runtime_recheck').length,4);assert.equal(d.schedule.filter(s=>s.role==='token_holding_observation').length,8);
 assert.ok(d.slots.every(s=>!s.candidateEligible&&!s.executable&&!s.sourceBytecodeEquivalent));
 assert.ok(!d.networkAllowed&&!d.quoteAttempted&&!d.reservesVerified&&!d.currentVerified&&!d.executable);
 assert.deepEqual(declarationBytes(),readFileSync(new URL('../../docs/evidence/base-2026-12-31-curve-ng-stage-b2-declaration.json',import.meta.url)));
});

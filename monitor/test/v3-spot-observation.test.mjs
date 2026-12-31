import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Interface} from 'ethers';
import {readPinnedExactComparison} from '../v3-dual-exact-log-trial.mjs';
import {v3ReceiptSHA256} from '../v3-state-delta.mjs';
import {projectV3SpotObservations,reconcileV3SpotObservations} from '../v3-spot-observation.mjs';
import {replayPinnedV3SpotObservations} from '../v3-spot-observation-replay.mjs';
const frozen=JSON.parse(readFileSync(new URL('../../docs/evidence/base-2026-12-31-v3-spot-observation-reconciliation.json',import.meta.url)));
const input=async()=>{const {journal}=await readPinnedExactComparison(),a=frozen.anchor[0].block,b=frozen.independentPost[0].block,r=journal.find(r=>r.method==='eth_getLogs'&&r.params[0].blockHash===b.hash);return {anchors:structuredClone(frozen.anchor),anchorHeader:a,nextHeader:b,receipt:{method:r.method,params:r.params,result:structuredClone(r.result),sourceType:'historical_exact_hash_logs',callerAttested:true,receiptSHA256:v3ReceiptSHA256(r)},independentSnapshots:structuredClone(frozen.independentPost)};};
const rehash=r=>{r.receiptSHA256=v3ReceiptSHA256(r);return r};
test('actual scoped three Swap logs, two independent terminal slot0 matches and next empty not proof',async()=>{
 const a=await replayPinnedV3SpotObservations();assert.deepEqual(a,frozen);
 assert.deepEqual(a.reconciliation.rows.map(r=>r.swapCount),[1,2]);assert.equal(a.reconciliation.comparison.status,'all_observed_terminal_spots_match');
 assert.equal(a.reconciliation.comparison.rows.filter(x=>x.matched).length,2);
 assert.equal(a.followingHeadWithoutIndependentSlot0.eventCount,0);
 assert.ok(a.followingHeadWithoutIndependentSlot0.rows.every(r=>r.status==='withheld'&&r.terminal===null));
 assert.equal(a.spotReadInventory.spotOnlyOriginRows,41);assert.equal(a.spotReadInventory.actualFullPrePostOriginRows,77);assert.equal(a.currentVerified,false);assert.equal(a.executable,false);
});
test('synthetic receipt digest, reordered/duplicate, removed, pending, cross-scope and reorg all withhold',async()=>{
 const f=await input(),mutants=[
  a=>{a.receipt.result.pop()}, // wrong digest
  a=>{a.receipt.result.reverse();rehash(a.receipt)},
  a=>{a.receipt.result.push(a.receipt.result.at(-1));rehash(a.receipt)},
  a=>{a.receipt.result[0].removed=true;rehash(a.receipt)},
  a=>{a.receipt.pending=true},
  a=>{a.nextHeader={...a.nextHeader,pending:true}},
  a=>{a.nextHeader={...a.nextHeader,parentHash:'0x'+'f'.repeat(64)}},
  a=>{a.nextHeader={...a.nextHeader,number:'77474373'}},
  a=>{a.receipt.params[0].address[0]='0x'+'f'.repeat(40);rehash(a.receipt)},
  a=>{a.anchors[0].stateReceiptSHA256='0'.repeat(64)},
 ];
 for(const m of mutants){const x=structuredClone(f);m(x);const r=projectV3SpotObservations(x);assert.equal(r.status,'withheld');assert.ok(r.rows.every(r=>r.terminal===null));assert.equal(r.executable,false);}
});
test('synthetic Mint and Burn alone never carry a previous price; later valid Swap remains observed, unsupported event withholds own pool',async()=>{
 const a=await input(),mint=new Interface(['event Mint(address sender,address indexed owner,int24 indexed tickLower,int24 indexed tickUpper,uint128 amount,uint256 amount0,uint256 amount1)']),burn=new Interface(['event Burn(address indexed owner,int24 indexed tickLower,int24 indexed tickUpper,uint128 amount,uint256 amount0,uint256 amount1)']);
 const owner='0x'+'1'.repeat(40),event=a.receipt.result[0],m=mint.encodeEventLog(mint.getEvent('Mint'),[owner,owner,-202260,-202250,100n,1n,1n]),b=burn.encodeEventLog(burn.getEvent('Burn'),[owner,-202260,-202250,0n,0n,0n]);
 const mintLog={...event,...m},burnLog={...event,...b,logIndex:'0x1f'};
 a.receipt.result=[mintLog,burnLog];rehash(a.receipt);let r=projectV3SpotObservations(a);
 assert.equal(r.rows[0].mintBurnCount,2);assert.equal(r.rows[0].terminal,null);assert.equal(r.rows[1].terminal,null);
 const withSwap=await input();withSwap.receipt.result.splice(0,0,{...mintLog,logIndex:'0x1d'});withSwap.receipt.result.splice(2,0,burnLog);rehash(withSwap.receipt);r=projectV3SpotObservations(withSwap);assert.equal(r.rows[0].swapCount,1);assert.equal(r.rows[0].mintBurnCount,2);assert.equal(r.rows[0].terminal.sqrtPriceX96,frozen.independentPost[0].sqrtPriceX96);
 const f=await input();f.receipt.result[0].topics[0]='0x'+'a'.repeat(64);rehash(f.receipt);r=projectV3SpotObservations(f);
 assert.equal(r.rows[0].reason,'unsupported_or_invalid_pool_event');assert.equal(r.rows[0].terminal,null);assert.equal(r.rows[1].swapCount,2);assert.notEqual(r.rows[1].terminal,null);
});
test('synthetic independent slot0 mismatch and absent evidence cannot promote projected spot',async()=>{
 const f=await input();f.independentSnapshots[0].sqrtPriceX96=f.anchors[0].sqrtPriceX96;f.independentSnapshots[0].tick=f.anchors[0].tick;
 let r=reconcileV3SpotObservations(f);assert.equal(r.comparison.status,'withheld_or_mismatch');assert.equal(r.comparison.rows[0].matched,false);assert.equal(r.currentVerified,false);
 f.independentSnapshots.pop();r=reconcileV3SpotObservations(f);assert.equal(r.comparison.status,'withheld');assert.equal(r.executable,false);
});

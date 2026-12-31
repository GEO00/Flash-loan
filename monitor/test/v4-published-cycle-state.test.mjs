import test from 'node:test';
import assert from 'node:assert/strict';
import {gunzipSync} from 'node:zlib';
import {readFileSync} from 'node:fs';
import {toBeHex} from 'ethers';
import {V4_STATE_ABI as ABI} from '../v4-identity-state.mjs';
import {buildManifest,decodeState,KEYS,observe,replay,sha,bytes,START,nextRequest} from '../v4-published-cycle-state.mjs';
const enc=(fn,v)=>ABI.encodeFunctionResult(fn,v);
function state(k,sqrt=2n**96n,liq=9n){const fee=sqrt?k.fee:0,slot=sqrt+(BigInt(fee)<<208n);return {slot0:enc('getSlot0',[sqrt,0,0,fee]),liquidity:enc('getLiquidity',[liq]),rawSlot0:enc('extsload',[toBeHex(slot,32)]),rawLiquidity:enc('extsload',[toBeHex(liq,32)])}}
test('exact fixed manifest, 43 reads, two historical keys, separate alternative, excluded hook never queried',()=>{
 const m=buildManifest();assert.equal(m.requests.length,43);assert.equal(m.keys.length,3);assert.equal(m.keys[2].history,'predeclared_distinct_hookless_alternative');assert.notEqual(m.keys[2].poolId,m.excludedHistoricalHookedKey.poolId);
 assert.equal(m.requests.filter(x=>x.headRole==='parent').length,19);assert.equal(m.requests.filter(x=>x.headRole==='event').length,19);
 assert.equal(m.requests.some(x=>JSON.stringify(x).includes(m.excludedHistoricalHookedKey.poolId.slice(2))||JSON.stringify(x).includes(m.excludedHistoricalHookedKey.hooks.slice(2))),false);
 assert.equal(m.witness.rawReceiptSwapLogIndexes.length,3);assert.equal(m.quoteAttempted,false);
});
test('positive, zero and zero-active states retained; malformed/missing storage fail closed',()=>{
 for(const k of KEYS){assert.equal(decodeState(k,state(k)).status,'nonzero_state_positive_active_liquidity');assert.equal(decodeState(k,state(k,0n,0n)).status,'zero_state_observed');assert.equal(decodeState(k,state(k,2n**96n,0n)).status,'nonzero_state_zero_active_liquidity')}
 const k=KEYS[0],r=state(k);assert.throws(()=>decodeState(k,{...r,rawSlot0:'0x0'}),/abi_invalid/);assert.throws(()=>decodeState(k,{...r,rawLiquidity:enc('extsload',[toBeHex(10n,32)])}),/storage_view_mismatch/);assert.throws(()=>decodeState(k,{slot0:r.slot0}),/key_out_of_scope/);assert.throws(()=>decodeState({...k,hooks:'0x'+'11'.repeat(20)},r),/key_out_of_scope/);
});
test('actual event header fixture and unproved parent fail closed before code; replay and timing',async()=>{
 const m=buildManifest(),a=JSON.parse(gunzipSync(readFileSync(new URL('../../docs/evidence/base-2026-12-31-published-arb-cases-result.json.gz',import.meta.url)))),event=a.journal.find(x=>x.role==='header_pre'&&x.result.hash===m.heads.event.hash).result;
 let time=Date.parse(START)+1,calls=0;
 const r=await observe(async x=>{calls++;return {kind:'result',result:x.id===1?'0x2105':x.id===2?event:{...event,number:m.heads.parent.numberHex,hash:m.heads.parent.hash}}},{m,approvedSHA:sha(bytes(m)),fixture:true,now:()=>time,wait:async ms=>{time+=ms}});
 assert.equal(calls,3);assert.equal(r.projection,null);assert.equal(r.gates.eventPreMatched,true);assert.equal(r.failure.reason,'header_reconstruction_mismatch');assert.deepEqual(replay(r,m),r);
 const j=structuredClone(r.journal.slice(0,2));j[1].startedAt=j[0].finishedAt;assert.throws(()=>nextRequest(j,r.startedAt,r.finishedAt),/journal_timing/);
});
test('transport failure and altered manifest cannot release state',async()=>{
 const m=buildManifest();let calls=0;const r=await observe(async()=>{calls++;throw Object.assign(Error('http_429'),{safeCode:'http_429'})},{m,approvedSHA:sha(bytes(m)),fixture:true,now:()=>Date.parse(START)+1});
 assert.equal(calls,1);assert.equal(r.projection,null);assert.equal(r.failure.reason,'http_429');
 await assert.rejects(observe(async()=>{throw Error('never')},{m:{...m,chainId:1},approvedSHA:sha(bytes(m)),now:()=>Date.parse(START)}),/manifest_scope/);
});

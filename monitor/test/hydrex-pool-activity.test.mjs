import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {Interface} from 'ethers';
import {START,END,LIMITS,POOLS,TOPICS,buildManifest,observe,replay,sha,bytes,journalBytes,nextRequest,normalizeRange,summarizeRows} from '../hydrex-pool-activity.mjs';
const prior=JSON.parse(gunzipSync(readFileSync(new URL('../../docs/evidence/base-2026-12-31-v4-event-census-result.json.gz',import.meta.url))));
const headers=new Map(prior.journal.filter(x=>['first_pre','last_pre'].includes(x.role)).map(x=>[x.result.number,x.result]));
const ABI=new Interface(['event Swap(address indexed sender,address indexed recipient,int256 amount0,int256 amount1,uint160 price,uint128 liquidity,int24 tick,uint24 overrideFee,uint24 pluginFee)']);
const sender='0x1234567890123456789012345678901234567890',recipient='0x2345678901234567890123456789012345678901',hex=n=>'0x'+BigInt(n).toString(16),hash=n=>'0x'+BigInt(n).toString(16).padStart(64,'0');
const block=77556035;
function event({pool=0,bn=block,bh=hash(111),tx=hash(222),txIndex=0,logIndex=0,a0=100n,a1=-50n,override=0n,plugin=7n}={}){
 const {topics,data}=ABI.encodeEventLog('Swap',[sender,recipient,a0,a1,2n**96n,1000n,0,override,plugin]);
 return {address:POOLS[pool].poolAddress,blockNumber:hex(bn),blockHash:bh,transactionHash:tx,transactionIndex:hex(txIndex),logIndex:hex(logIndex),topics,data,removed:false};
}
const start=Date.parse(START)+1000;
async function run(mutate=(s,v)=>v,t0=start){
 const m=buildManifest(),calls=[];let t=t0;
 const a=await observe(async q=>{
  const s=m.requests[q.id-1];assert.deepEqual(q,{jsonrpc:'2.0',id:s.id,method:s.method,params:s.params});calls.push(q);
  const fixture=s.role==='chain'?'0x2105':s.method==='eth_getBlockByNumber'?headers.get(s.params[0]):[];
  return {kind:'result',result:mutate(s,structuredClone(fixture),ms=>{t+=ms})};
 },{m,approvedSHA:sha(bytes(m)),now:()=>t,wait:ms=>{t+=ms}});
 return {a,m,calls};
}
test('105 exact fixed reads bind all three state-qualified addresses and one deployment-specific Swap topic',()=>{
 const m=buildManifest(),r=m.requests.filter(x=>x.role==='range');
 assert.equal(m.requests.length,105);assert.equal(r.length,100);assert.deepEqual(m.pools.map(x=>x.poolAddress),POOLS.map(x=>x.poolAddress));
 assert.deepEqual(m.topics,TOPICS);assert.equal(TOPICS[0],ABI.getEvent('Swap').topicHash);
 r.forEach((x,i)=>{const p=x.params[0];assert.deepEqual(p.address,POOLS.map(x=>x.poolAddress));assert.deepEqual(p.topics,[[TOPICS[0]]]);assert.equal(Number(BigInt(p.fromBlock)),77556034+10*i);assert.equal(Number(BigInt(p.toBlock)),77556043+10*i)});
 assert.equal(m.requests.at(-1).role,'first_post');assert.equal(m.source.priorState.manifestSHA256,'bf6e646959f412fcb4a137284ec310362ccf888f1ae54c32c649b7a9d696da2c');assert.equal(m.historicalCodeThroughoutWindowVerified,false);
});
test('raw signs and fee fields: classify opposite nonzero pool-accounting deltas, never infer effective fee or convert non-USDC',()=>{
 const rows=normalizeRange([
  event({pool:0,a0:100n,a1:-50n,logIndex:0,override:0n,plugin:7n}),
  event({pool:1,a0:80n,a1:-10n,logIndex:1,override:500n,plugin:0n}),
  event({pool:2,a0:-99n,a1:40n,logIndex:2,override:0n,plugin:9n}),
  event({pool:2,a0:0n,a1:20n,logIndex:3,override:0n,plugin:0n})
 ],77556034,77556043);
 const summary=summarizeRows(rows);
 assert.deepEqual(rows.map(x=>x.direction),['token0_in_token1_out','token0_in_token1_out','token1_in_token0_out','unclassified']);
 assert.deepEqual(rows.map(x=>x.referenceDeltaUnits),['-50','80','-99',null]);assert.ok(rows.every(x=>x.totalEffectiveFeePips===null));
 assert.deepEqual(rows.map(x=>[x.fields.overrideFeePipsRaw,x.fields.pluginFeePipsRaw]),[['0','7'],['500','0'],['0','9'],['0','0']]);
 assert.equal(summary.returnedSwapLogs,4);assert.equal(summary.perPool[0].referenceAccountingOutputAbsUnits,'50');assert.equal(summary.perPool[1].referenceAccountingInputAbsUnits,'80');assert.equal(summary.perPool[2].referenceTokenId,'weth');assert.equal(summary.perPool[2].netClassifiedReferenceUnits,'-99');assert.equal(summary.perPool[2].unclassifiedSwaps,1);assert.equal(summary.perPool[2].selectedAnchor.totalEffectiveFeePips,null);
});
test('deterministic largest absolute per-pool accounting reference movement; ties earliest log, no cross-unit ranking',()=>{
 const r=normalizeRange([event({a1:-100n,logIndex:2}),event({a1:-200n,logIndex:1}),event({a1:-200n,logIndex:0})],77556034,77556043);
 const p=summarizeRows(r).perPool[0];assert.equal(p.selectedAnchor.logIndex,'0');assert.equal(p.selectedAnchor.referenceDeltaUnits,'-200');assert.equal(p.totalEffectiveFeePips,null);
});
test('wrong topic/address, malformed unsigned width, removed or out-of-window log, duplicate and caps fail closed',()=>{
 const e=event(),mutants=[{...e,address:sender},{...e,topics:['0xc42079f94a6350d7e6235f29174924f928cc2ac818eb64fed8004e115fbcca67',...e.topics.slice(1)]},{...e,data:e.data.slice(0,-2)},{...e,data:e.data.slice(0,2+64*5)+'1'+e.data.slice(2+64*5+1)},{...e,removed:true},{...e,blockNumber:hex(77556044)}];
 for(const x of mutants)assert.throws(()=>normalizeRange([x],77556034,77556043),/invalid_event_range/);
 assert.throws(()=>normalizeRange([e,e],77556034,77556043),/event_identity_conflict/);
 assert.throws(()=>normalizeRange(Array.from({length:257},(_,logIndex)=>event({logIndex})),77556034,77556043),/raw_event_cap/);
 assert.throws(()=>normalizeRange(Array(1025).fill(e),77556034,77556043),/invalid_event_range/);
});
test('complete synthetic 105 responses reconcile mixed events, empty pools preserved as zero, no proof of completeness',async()=>{
 const {a,m}=await run((s,v)=>s.id===4?[event({pool:0,logIndex:0,override:0n,plugin:7n}),event({pool:2,logIndex:1})]:v);
 assert.equal(a.status,'observed_historical_hydrex_pool_activity');assert.equal(a.failure,null);assert.equal(a.requests,105);assert.equal(a.projection.returnedSwapLogs,2);assert.equal(a.projection.completedRangeBlocks,1000);assert.equal(a.projection.plannedPoolBlockCells,3000);assert.equal(a.projection.perPool[1].returnedSwapLogs,0);assert.equal(a.projection.perPool[1].selectedAnchor,null);
 assert.equal(a.providerCompletenessProven,false);assert.equal(a.totalFeeVerified,false);assert.equal(a.candidateEligible,false);assert.deepEqual(replay(a,m),a);assert.equal(nextRequest(a.journal,a.startedAt,a.finishedAt),null);
 const b=structuredClone(a);b.projection.perPool[0].returnedSwapLogs=9;assert.throws(()=>replay(b,m),/archive_replay_mismatch/);
});
test('endpoint block hash contradiction and malformed result stop; raw retained but no public counts after terminal recheck failure',async()=>{
 const cases=[[4,()=>[event({bn:77556034})],'event_bloom_mismatch',10],[4,()=>[{}],'invalid_event_range',10],[105,v=>({...v,timestamp:'0x0'}),'header_identity_mismatch',1000]];
 for(const [id,make,reason,retained] of cases){
  const {a,calls}=await run((s,v)=>s.id===id?make(v):v);
  assert.equal(calls.length,id);assert.equal(a.failure.reason,reason);assert.equal(a.projection.returnedSwapLogs,null);assert.equal(a.projection.perPool,null);assert.equal(a.projection.rawRetainedRangeBlocks,retained);assert.equal(a.projection.completedRangeBlocks,0);
 }
});
test('cross-range reused transaction identity rejected; time budget and absolute deadline enforced',async()=>{
 const {a}=await run((s,v)=>s.id===4?[event({bn:77556035})]:s.id===5?[event({bn:77556045,bh:hash(333)})]:v);
 assert.equal(a.requests,5);assert.equal(a.failure.reason,'event_identity_conflict');
 const {a:b,m}=await run((s,v,advance)=>{if(s.id===1)advance(12001);return v});
 assert.equal(b.failure.reason,'transport_time_budget');assert.equal(b.requests,1);
 const c=structuredClone(b);delete c.journal[0].error;c.journal[0].result='0x2105';c.journalSHA256=sha(journalBytes(c.journal));assert.throws(()=>replay(c,m),/journal_success_time_budget/);
 const d=await run((s,v,advance)=>{advance(10);return v},Date.parse(END)-10);assert.equal(d.a.failure.reason,'transport_time_budget');
 const z=await run((s,v)=>s.id===1?'x'.repeat(LIMITS.maxResponseBytes+1):v);assert.equal(z.a.failure.reason,'response_too_large');assert.equal(z.calls.length,1);
});

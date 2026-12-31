import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {declaration,requestPlan,acquire,replayEvidence,AGGREGATE_ABI} from '../v3-temporal-spot-aggregate.mjs';
const D=declaration(),plan=requestPlan(),raw=n=>JSON.parse(gunzipSync(readFileSync(new URL('../../docs/evidence/'+n+'-result.json.gz',import.meta.url))));
const direct=raw('base-2026-12-31-v3-12pool-direct'),cross=raw('base-2026-12-31-cross-family-quote'),aggregate=raw('base-2026-12-31-v3-state-aggregate'),weth=raw('base-2026-12-31-v3-weth-state'),stream=raw('base-2026-12-31-cross-family-temporal-stream'),dual=raw('base-2026-12-31-v3-dual-state-state'),fee500=raw('base-2026-12-31-v3-fee500-state-state'),multi=raw('base-2026-12-31-v3-multipool-state-state');
const codes=new Map([...direct.journal,...cross.journal,...aggregate.journal].filter(r=>r.method==='eth_getCode').map(r=>[r.params[0].toLowerCase(),r.result]));
const headers=new Map([...weth.journal,...direct.journal].filter(r=>r.method==='eth_getBlockByNumber').map(r=>[r.params[0],r.result]));for(const h of stream.projection.headers)headers.set(h.rawHeader.number,h.rawHeader);
const getters=new Map([...direct.journal,...dual.journal,...fee500.journal,...multi.journal].filter(r=>r.method==='eth_call'&&r.params[1]===D.heads[1].hash&&typeof r.result==='string').map(r=>[r.params[0].to.toLowerCase()+'|'+r.params[0].data.toLowerCase(),r.result]));
function fixture({failAt=null,mutateAggregateAt=null,failRuntimeAt=null}={}){
 let now=Date.parse('2026-12-31T00:00:00Z');
 return acquire(async req=>{
  if(req.id===failAt)throw Object.assign(Error('rate_limit'),{safeCode:'http_429'});
  if(req.method==='eth_chainId')return '0x2105';if(req.method==='eth_getBlockByNumber')return headers.get(req.params[0]);
  if(req.method==='eth_getCode')return req.id===failRuntimeAt?'0x6000':codes.get(req.params[0].toLowerCase());
  const h=D.heads.find(h=>h.hash===req.params[1]),[calls]=AGGREGATE_ABI.decodeFunctionData('multicall',req.params[0].data);
  const rows=calls.map(c=>[true,10000,getters.get(c.target.toLowerCase()+'|'+c.callData.toLowerCase())]);
  if(req.id===mutateAggregateAt)rows[0][2]='0x'+'00'.repeat(32);
  return AGGREGATE_ABI.encodeFunctionResult('multicall',[h.number,rows]);
 },{wait:async()=>{now+=520},now:()=>now,fixture:true});
}
test('independent request inventory: 1 chain + 3x(2 headers + 15 code + 4 chunks), exact 88 subcalls',()=>{
 assert.equal(plan.length,64);assert.equal(plan.filter(r=>r.role==='chain').length,1);assert.deepEqual(D.aggregate.chunkSizes,[16,24,24,24]);assert.equal(D.aggregate.subcallsPerHead,88);
 for(const h of D.heads){const p=plan.filter(r=>r.head?.hash===h.hash);assert.equal(p.length,21);assert.equal(p.filter(r=>r.role==='runtime').length,15);assert.equal(p.filter(r=>r.role==='aggregate').length,4);assert.equal(p.filter(r=>r.role.endsWith('header')).length,2);assert(p.filter(r=>r.role==='aggregate').every(r=>r.params[1]===h.hash&&r.params[0].gas==='0xe4e1c0'));}
});
test('complete synthetic transport 64 exact reads, 264 getters, 36 spot observations, only middle raw comparison',async()=>{
 const a=await fixture();assert.equal(a.status,'observed');assert.equal(a.requests,64);assert.deepEqual(a.coverage,{plannedHeads:3,completeHeads:3,plannedPoolHeadRows:36,observedPoolHeadRows:36,plannedSubcalls:264,validatedSubcalls:264,middleIndependentRawMatches:88});assert.deepEqual(a.blocks.map(b=>b.middleDirectComparisonCount),[0,88,0]);assert(a.blocks.every(b=>b.entries.every(e=>!e.observation.currentVerified&&!e.observation.callerAttested&&e.observation.factoryTickSpacing===null&&!e.observation.executable)));assert.equal((await replayEvidence(a)).coverage.observedPoolHeadRows,36);
});
test('middle exact getter mismatch fails closed; no later requests or spot admission',async()=>{const a=await fixture({mutateAggregateAt:39});assert.equal(a.status,'partial_or_unavailable');assert.equal(a.failure.reason,'middle_raw_getter_mismatch');assert.equal(a.requests,39);assert.equal(a.coverage.completeHeads,1);assert.equal((await replayEvidence(a)).requests,39);});
test('runtime mutation and provider error stop without retries; tampered receipt roles/sequence refused',async()=>{
 for(const [opts,reason,n] of [[{failRuntimeAt:3},'runtime_hash_mismatch',3],[{failAt:8},'http_429',8]]){const a=await fixture(opts);assert.equal(a.requests,n);assert.equal(a.failure.reason,reason);assert.equal(a.coverage.completeHeads,0);await replayEvidence(a);const b=structuredClone(a);b.journal[0].role='fake';await assert.rejects(replayEvidence(b));}
});
test('actual retained temporal spot aggregate and independent journal revalidate all 264 getters, 36 rows, exactly 88 middle direct matches',async()=>{
 const {readVerifiedEvidence}=await import('../v3-temporal-spot-aggregate.mjs'),{createHash}=await import('node:crypto'),sha=b=>createHash('sha256').update(b).digest('hex');
 const p=new URL('../../docs/evidence/base-2026-12-31-v3-temporal-spot-aggregate-result.json.gz',import.meta.url),raw=gunzipSync(readFileSync(p),{maxOutputLength:2442118});assert.equal(raw.length,2442118);assert.equal(sha(raw),'a7c28207d5ed4da3ae7efbeb8089467b4d312e5abc10a1d850aed8c96ee3266e');
 const a=await readVerifiedEvidence(p,'5c5ff87b01f28ece32cb8f65f0c5e32ff9afb70279e9af8245a418f6e7085e79');
 const j=gunzipSync(readFileSync(new URL('../../docs/evidence/base-2026-12-31-v3-temporal-spot-aggregate-journal.jsonl.gz',import.meta.url)),{maxOutputLength:2104087});assert.equal(j.length,2104087);assert.equal(sha(j),'459c27914eebe461d924a2114e9a4c1648b6a706afc303b83697910196f8fa59');
 const b=await replayEvidence(a,j.toString('utf8').trim().split('\n').map(JSON.parse));
 assert.equal(a.sourceType,'historical_exact_hash_aggregate_spot');assert.equal(b.status,'observed');assert.equal(b.requests,64);assert.deepEqual(b.coverage,{plannedHeads:3,completeHeads:3,plannedPoolHeadRows:36,observedPoolHeadRows:36,plannedSubcalls:264,validatedSubcalls:264,middleIndependentRawMatches:88});
 assert.deepEqual(b.blocks.map(x=>x.middleDirectComparisonCount),[0,88,0]);assert(b.blocks.every(x=>x.runtimes.length===15&&x.canonicalRecheckMatched&&x.premiumReferenceBps==='5'&&!x.lenderRuntimeVerified&&!x.loanReserveVerified&&x.loanAvailability==='unknown'&&x.actualExecutionGasUsdcUnits===null));
 assert(b.blocks.flatMap(x=>x.entries).every(e=>!e.observation.callerAttested&&!e.observation.currentVerified&&!e.observation.candidateEligible&&!e.observation.executable));assert.equal(b.executable,false);
});

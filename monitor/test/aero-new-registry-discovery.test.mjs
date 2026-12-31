import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {ABI,declaration,decodeEnabledSpacings,discoveryPlan,acquire,replayEvidence} from '../aero-new-registry-discovery.mjs';
const D=declaration(),raw=n=>JSON.parse(gunzipSync(readFileSync(new URL('../../docs/evidence/'+n+'-result.json.gz',import.meta.url))));
const stream=raw('base-2026-12-31-cross-family-temporal-stream'),prior=raw('base-2026-12-31-cross-family-temporal-quote'),header=stream.projection.headers.find(h=>h.hash===D.head.hash).rawHeader,codes=new Map(prior.journal.filter(r=>r.method==='eth_getCode').map(r=>[r.params[0].toLowerCase(),r.result]));
test('five immutable pairs, archived exact new deployment role/ABI scope, 104 cap and no pricing',()=>{
 assert.equal(D.head.number,'77486951');assert.equal(D.pairs.length,5);assert.equal(D.tokens.length,5);assert.equal(D.bounds.maxOriginReads,104);assert.equal(D.bounds.paceMs,525);assert.equal(D.bounds.minimumObservedPaceMs,520);
 assert.equal(D.contracts.cl,'0x9cb220581b91b0c83223012fe69688b92ad07a76');assert.equal(D.contracts.metaquoter,'0x1ddfec5058180c207f55bb77d95acdd0d8227868');assert.equal(D.expectedRuntimeHashes.cl,null);assert.equal(D.sourceEvidence.clRawABIIndependentlyArchived,false);assert.equal(D.executable,false);
});
test('enabled spacing list is decoded canonically, retains full unordered source and sorts all entries; fail closed on excess, duplicate, malformed',()=>{
 const encode=v=>ABI.encodeFunctionResult('tickSpacings',[v]);assert.deepEqual(decodeEnabledSpacings(encode([50,1,200])),{original:[50,1,200],sorted:[1,50,200],count:3});assert.deepEqual(decodeEnabledSpacings(encode([])),{original:[],sorted:[],count:0});
 for(const v of [Array.from({length:17},(_,i)=>i+1),[1,1],[-1],[0]])assert.throws(()=>decodeEnabledSpacings(encode(v)));
 const ok=encode([1]);assert.throws(()=>decodeEnabledSpacings(ok+'0'.repeat(64)));assert.throws(()=>decodeEnabledSpacings('0x'+'0'.repeat(64)+ok.slice(66)));assert.throws(()=>decodeEnabledSpacings('0x'));
});
test('dynamic inventory exact formula and signed selector, no replacement, no unbounded slots',()=>{
 for(const spacings of [[],[1],[1,50,200],Array.from({length:16},(_,i)=>i+1)]){const p=discoveryPlan(spacings);assert.equal(p.length,10+5*spacings.length);assert.equal(p.length+14,24+5*spacings.length);assert(p.every(r=>r.params[1]===D.head.hash));assert(p.filter(r=>r.factoryRole==='cl').every(r=>r.params[0].data.startsWith('0x28af8d0b')));assert(p.filter(r=>r.factoryRole!=='cl').every(r=>r.params[0].data.startsWith('0x531aa03e')));}
 for(const v of [[50,1],[1,1],[-1],Array.from({length:17},(_,i)=>i+1)])assert.throws(()=>discoveryPlan(v));
});
async function fixture({failAt=null}={}){
 let now=Date.parse('2026-12-31T00:00:00Z');return acquire(async req=>{
  if(req.id===failAt)throw Object.assign(Error('rate_limit'),{safeCode:'http_429'});if(req.method==='eth_chainId')return '0x2105';if(req.method==='eth_getBlockByNumber')return header;
  if(req.method==='eth_getCode'){const a=req.params[0].toLowerCase();return codes.get(a)??'0x6000';}
  throw Error('fixture cannot invent runtime preimage');
 },{wait:async()=>{now+=525},now:()=>now,fixture:true});
}
test('synthetic partial provider failure and stable runtime mismatch never expand dynamic scope; raw replay rejects tampering',async()=>{
 for(const [opts,n,why] of [[{failAt:3},3,'http_429'],[{},4,'runtime_hash_mismatch']]){const a=await fixture(opts);assert.equal(a.status,'partial_or_unavailable');assert.equal(a.requests,n);assert.equal(a.failure.reason,why);assert.equal(a.enabled,null);assert.equal(a.coverage.plannedSlots,null);assert.equal(a.coverage.clPlannedSlots,null);assert.equal(a.coverage.basicPlannedSlots,10);assert.equal(a.coverage.attemptedSlots,0);assert.equal(a.canonicalRecheckMatched,false);assert.equal(a.quoteAttempted,false);assert.equal((await replayEvidence(a)).requests,n);const b=structuredClone(a);b.journal[1].params=['latest',false];await assert.rejects(replayEvidence(b,b.journal));}
});
test('actual immutable archive plus independent journal replays all 59 requests, 45 slots and 14 distinct nonzero lookup identities',async()=>{
 const {readVerifiedEvidence}=await import('../aero-new-registry-discovery.mjs'),{createHash}=await import('node:crypto'),sha=b=>createHash('sha256').update(b).digest('hex');
 const result=new URL('../../docs/evidence/base-2026-12-31-aero-new-registry-discovery-result.json.gz',import.meta.url),rawBytes=gunzipSync(readFileSync(result),{maxOutputLength:196354});assert.equal(rawBytes.length,196354);assert.equal(sha(rawBytes),'c0c6e7da9eebda4656e9bdd7c1164251be80842a4aa40ace0eebf8bab16dfaf7');
 const a=await readVerifiedEvidence(result,'8a919f487dc6021e474d449011286cf03232308dd6cd288de5104af37ea11a62');
 const j=gunzipSync(readFileSync(new URL('../../docs/evidence/base-2026-12-31-aero-new-registry-discovery-journal.jsonl.gz',import.meta.url)),{maxOutputLength:151559});assert.equal(j.length,151559);assert.equal(sha(j),'4440d9d139c53591bd18f1916558537c1f750590c53b8c2885145c114d714c25');
 const r=await replayEvidence(a,j.toString('utf8').trim().split('\n').map(JSON.parse));assert.equal(a.sourceType,'historical_exact_hash_registry_discovery');assert.equal(r.status,'observed_registry_only');assert.equal(r.requests,59);assert.equal(r.declaredExactReads,59);assert.deepEqual(r.enabled.sorted,[1,10,50,100,150,200,250]);assert.equal(r.canonicalRecheckMatched,true);assert.deepEqual(r.coverage,{enabledSpacingCount:7,basicPlannedSlots:10,clPlannedSlots:35,plannedSlots:45,attemptedSlots:45,nonzeroLookupRows:14,zeroAddressRows:31,withheldOrUnknownRows:0,distinctNonzeroAddressesObserved:14,allEnabledSlotsObserved:true});
 assert.equal(r.runtimes.filter(x=>x.priorFingerprintMatched===true).length,4);assert.equal(r.runtimes.find(x=>x.role==='cl').priorFingerprintMatched,null);assert.equal(r.lookups.filter(x=>x.poolAddress!==null&&x.factoryRole!=='cl').length,4);assert.equal(r.lookups.filter(x=>x.poolAddress!==null&&x.factoryRole==='cl').length,10);
 assert(r.lookups.every(x=>!x.poolRuntimeVerified&&!x.executable));assert.equal(r.registryMembershipVerified,false);assert.equal(r.quoteAttempted,false);
});
test('synthetic replays of exact retained runtime prefix exercise dynamic over-cap and alias fail-stop, without fabricating real claims',async()=>{
 const a=raw('base-2026-12-31-aero-new-registry-discovery');
 const run=async mode=>{let now=Date.parse('2026-12-31T00:00:00Z');return acquire(async req=>{
  if(req.id<=12)return a.journal[req.id-1].result;
  if(req.id===13)return ABI.encodeFunctionResult('tickSpacings',[mode==='overcap'?Array.from({length:17},(_,i)=>i+1):[50,1]]);
  if(req.method==='eth_getBlockByNumber')return header;
  const address=mode==='alias'?'0x0000000000000000000000000000000000001234':'0x0000000000000000000000000000000000000000';return ABI.encodeFunctionResult('getPool(address,address)',[address]);
 },{wait:async()=>{now+=525},now:()=>now,fixture:true});};
 const over=await run('overcap');assert.equal(over.sourceType,'synthetic_transport_fixture');assert.equal(over.failure.reason,'spacing_count_over_cap');assert.equal(over.requests,13);assert.equal(over.coverage.plannedSlots,null);assert.equal(over.coverage.attemptedSlots,0);await replayEvidence(over);
 const alias=await run('alias');assert.equal(alias.failure.reason,'duplicate_pool_address');assert.equal(alias.requests,15);assert.equal(alias.canonicalRecheckMatched,false);assert.equal(alias.lookups.filter(x=>x.status==='duplicate_identity_conflict').length,2);await replayEvidence(alias);
 const zero=await run('zero');assert.equal(zero.status,'observed_registry_only');assert.equal(zero.requests,34);assert.equal(zero.coverage.zeroAddressRows,20);assert.deepEqual(zero.enabled.original,[50,1]);assert.deepEqual(zero.enabled.sorted,[1,50]);await replayEvidence(zero);
});

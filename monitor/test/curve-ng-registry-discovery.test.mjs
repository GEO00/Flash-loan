import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {ABI,declaration,declarationBytes,acquire,replayEvidence,transport} from '../curve-ng-registry-discovery.mjs';
const d=declaration();
const raw=JSON.parse(gunzipSync(readFileSync(new URL('../../docs/evidence/base-2026-12-31-cross-family-temporal-stream-result.json.gz',import.meta.url))));
const header=raw.projection.headers.find(h=>h.hash===d.head.hash).rawHeader;
const zero='0x0000000000000000000000000000000000000000',a='0x0000000000000000000000000000000000000111',b='0x0000000000000000000000000000000000000222';
async function fixture({failureAt=null,badHeader=false,badPointer=false,invalidAddress=false,samePair=false}={}){
 let time=Date.parse('2026-12-31T05:00:00Z');
 return acquire(async req=>{
  const s=d.schedule[req.id-1];if(req.id===failureAt)throw Object.assign(Error('http_429'),{safeCode:'http_429'});
  if(s.role==='chain')return '0x2105';
  if(s.role==='pre_header'||s.role==='post_header')return badHeader&&s.role==='post_header'?{...header,gasUsed:'0x0'}:header;
  if(s.role==='runtime')return '0x6000';
  if(s.role==='factory_pointer')return ABI.encodeFunctionResult(s.fn,[badPointer&&s.contractRole==='math'?a:s.address]);
  if(s.role==='precision')return ABI.encodeFunctionResult(s.fn,[s.token.decimals]);
  if(s.role==='lookup'){const i=s.index;if(invalidAddress&&s.pair==='USDC/USDbC'&&i===1)return ABI.encodeFunctionResult(s.fn,[d.contracts.factory]);return ABI.encodeFunctionResult(s.fn,[s.pair==='USDC/USDbC'?(i===0?a:i===1&&samePair?a:zero):(i===0?a:i===1?b:zero)]);}
  throw Error('unexpected');
 },{fixture:true,now:()=>time,wait:async()=>{time+=525;}});
}
test('frozen source/deployment commitments, exact two-pair scope, fixed 21 read schedule and no arbitrary targets or quote methods',()=>{
 assert.equal(d.head.number,'77486951');assert.equal(d.head.hash,'0x77586c69cf37d4e95f057d96f39354bafd11830acc39d180f2d3a4a1441130fb');assert.equal(d.bounds.maxOriginReads,21);assert.equal(d.bounds.retries,0);assert.equal(d.pairs.length,2);assert.equal(d.schedule.length,21);
 assert.deepEqual(d.schedule.filter(r=>r.role==='lookup').map(r=>[r.pair,r.index]),[['USDC/USDbC',0],['USDC/USDbC',1],['USDC/USDbC',2],['USDC/USDbC',3],['USDC/EURC',0],['USDC/EURC',1],['USDC/EURC',2],['USDC/EURC',3]]);
 assert(d.schedule.filter(s=>s.method==='eth_call'||s.method==='eth_getCode').every(s=>s.params[1]===d.head.hash));
 assert(d.schedule.every(s=>['eth_chainId','eth_getCode','eth_getBlockByNumber','eth_call'].includes(s.method)));
 assert(d.schedule.filter(s=>s.role==='lookup').every(s=>s.params[0].to.toLowerCase()===d.contracts.factory&&s.fn==='find_pool_for_coins'));
 assert.equal(d.contracts.factory,'0xd2002373543ce3527023c75e7518c274a51ce712');assert.equal(d.quoteAttempted,false);assert.equal(d.sourceBytecodeEquivalence,false);
 assert(readFileSync(new URL('../../docs/evidence/base-2026-12-31-curve-ng-registry-discovery-declaration.json',import.meta.url)).equals(declarationBytes()));
});
test('synthetic complete collector replays exact headers, all indexed rows, duplicate cross-pair identity and zero slots without claiming runtime equivalence',async()=>{
 const r=await fixture();assert.equal(r.sourceType,'synthetic_transport_fixture');assert.equal(r.status,'observed_registry_only');assert.equal(r.requests,21);assert.equal(r.canonicalRecheckMatched,true);assert.equal(r.runtimes.length,5);assert(r.runtimes.every(v=>v.priorFingerprintMatched===null&&v.sourceBytecodeEquivalent===false));
 assert.deepEqual(r.counts,{plannedSlots:8,nonzeroSlots:3,zeroSlots:5,unknownSlots:0,notAttemptedSlots:0,uniqueNonzeroAddresses:2,samePairDuplicateSlots:0,crossPairDuplicateSlots:2});assert.equal(r.registryMembershipVerified,false);assert.equal(r.quoteAttempted,false);assert.equal(r.executable,false);assert.deepEqual(await replayEvidence(r),r);
});
test('same-pair duplicate is retained as duplicate, never promoted to new pool or hidden',async()=>{const r=await fixture({samePair:true});assert.equal(r.counts.nonzeroSlots,4);assert.equal(r.counts.uniqueNonzeroAddresses,2);assert.equal(r.counts.samePairDuplicateSlots,2);assert.equal(r.counts.crossPairDuplicateSlots,1);assert.equal(r.poolRuntimeVerified,false);assert.deepEqual(await replayEvidence(r),r);});
test('fixed provider refusal retains unknown and not attempted rows, fails closed and replay detects raw receipt tampering',async()=>{
 const r=await fixture({failureAt:14});assert.equal(r.status,'partial_or_unavailable');assert.equal(r.requests,14);assert.equal(r.failure.reason,'http_429');assert.equal(r.counts.nonzeroSlots,1);assert.equal(r.counts.unknownSlots,1);assert.equal(r.counts.notAttemptedSlots,6);assert.equal(r.postHeaderMatched,false);assert.deepEqual(await replayEvidence(r),r);
 const tampered=structuredClone(r);tampered.journal[12].params[0].to=d.contracts.views;await assert.rejects(()=>replayEvidence(tampered));
});
test('bad factory pointer, malformed anchor, known-role alias all fail closed; no extra calls or zero inference',async()=>{
 const p=await fixture({badPointer:true});assert.equal(p.failure.reason,'factory_pointer_mismatch');assert.equal(p.counts.notAttemptedSlots,8);assert.equal(p.requests,9);assert.deepEqual(await replayEvidence(p),p);
 const h=await fixture({badHeader:true});assert.equal(h.status,'partial_or_unavailable');assert.equal(h.counts.nonzeroSlots,3);assert.equal(h.postHeaderMatched,false);assert.deepEqual(await replayEvidence(h),h);
 const a=await fixture({invalidAddress:true});assert.equal(a.failure.reason,'lookup_address_aliases_known_contract');assert.equal(a.counts.unknownSlots,1);assert.equal(a.counts.notAttemptedSlots,6);assert.deepEqual(await replayEvidence(a),a);
});
test('transport refuses wrong endpoint and request before any network action',async()=>{
 assert.throws(()=>transport('https://mainnet.base.org'),/endpoint_not_approved/);
 const call=transport('https://base-mainnet.g.alchemy.com/v2/not-a-real-key');
 await assert.rejects(()=>call({jsonrpc:'2.0',id:1,method:'eth_sendRawTransaction',params:['0x']}),/request_scope_mismatch/);
 await assert.rejects(()=>call({jsonrpc:'2.0',id:1,method:'eth_chainId',params:[]}),/request_scope_mismatch/);
});

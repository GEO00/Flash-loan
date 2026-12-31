import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {Interface} from 'ethers';
import {START,END,LIMITS,buildManifest,observe,replay,sha,bytes,journalBytes,nextRequest,classifyRpcEnvelope} from '../aero-token-registry-observation.mjs';

const load=n=>JSON.parse(gunzipSync(readFileSync(new URL('../../docs/evidence/'+n,import.meta.url))));
const v4=load('base-2026-12-31-v4-event-census-result.json.gz'),registry=load('base-2026-12-31-aero-new-registry-discovery-result.json.gz');
const historicalHeader=v4.journal.find(r=>r.role==='last_pre').result;
const spacingRaw=registry.journal.find(r=>r.role==='enabled_spacings').result;
const ABI=new Interface(['function decimals() view returns(uint8)','function tickSpacings() view returns(int24[])','function getPool(address,address) view returns(address)','function getPool(address,address,int24) view returns(address)']);
const word=n=>'0x'+BigInt(n).toString(16).padStart(64,'0'),wordAddr=s=>'0x'+s.slice(2).padStart(64,'0'),pool='0x1234567890123456789012345678901234567890';
const initial=Date.parse(START)+1000;
// All requests below are synthetic fixture transports. Gate bytes come from
// immutable actual prior archives; no current registry results are claimed.
function fixture(s){
 switch(s.role){
 case 'chain':return '0x2105';
 case 'pre_header':case 'post_header':return historicalHeader;
 case 'factory_code':return registry.journal.find(r=>r.role==='runtime'&&r.params[0].toLowerCase()===s.params[0]).result;
 case 'token_code':return '0x6000';
 case 'precision':return word(s.tokenId==='usdc'?6:s.tokenId==='new_aero'?9:18);
 case 'enabled_spacings':return spacingRaw;
 case 'lookup':return word(0);
 default:throw Error('unexpected fixture');
 }
}
async function run(mutate=(s,v)=>v,start=initial){
 const m=buildManifest(),calls=[];let t=start;
 const a=await observe(async q=>{
  const s=m.requests[q.id-1];assert.deepEqual(q,{jsonrpc:'2.0',id:s.id,method:s.method,params:s.params});calls.push(q);
  return {kind:'result',result:mutate(s,structuredClone(fixture(s)),ms=>{t+=ms})};
 },{m,approvedSHA:sha(bytes(m)),now:()=>t,wait:ms=>{t+=ms}});
 return {a,m,calls};
}
test('exact 51 read manifest, modern same-factory controls, canonical selectors, 36 address-qualified slots',()=>{
 const m=buildManifest(),rows=m.requests.filter(r=>r.role==='lookup'),tokens=new Map(m.tokens.map(t=>[t.tokenId,t.address]));
 assert.equal(m.requests.length,51);assert.equal(rows.length,36);assert.equal(new Set(rows.map(r=>r.slotId)).size,36);
 assert.deepEqual(m.enabledSpacingScope,[1,10,50,100,150,200,250]);assert.equal(m.head.number,'77557033');
 assert.notEqual(tokens.get('new_aero'),tokens.get('legacy_aero'));assert.equal(m.limits.minPaceMs,535);
 const pairCounts=new Map();
 for(const r of rows){
  pairCounts.set(r.pairId,(pairCounts.get(r.pairId)||0)+1);
  const f=r.tickSpacing===null?'getPool(address,address)':'getPool(address,address,int24)',args=ABI.decodeFunctionData(f,r.params[0].data);
  assert.deepEqual([String(args[0]).toLowerCase(),String(args[1]).toLowerCase()],[tokens.get(r.tokenId),tokens.get(r.referenceTokenId)].sort());
  assert.equal(r.params[1],m.head.hash);assert.equal(r.params[0].to,r.factoryAddress);
  if(r.tickSpacing!==null)assert.equal(Number(args[2]),r.tickSpacing);
 }
 assert.deepEqual([...pairCounts.values()],[9,9,9,9]);
 assert.deepEqual([...new Set(rows.filter(r=>r.tokenId==='new_aero').map(r=>r.factoryAddress))],[...new Set(rows.filter(r=>r.tokenId==='legacy_aero').map(r=>r.factoryAddress))]);
 assert.equal(m.requests.at(-1).role,'post_header');
 // Caller mutation cannot change the fixed source/configuration.
 m.source.historicalWindow.manifestSHA256='0'.repeat(64);m.tokens[0].address=tokens.get('legacy_aero');
 assert.notEqual(buildManifest().tokens[0].address,tokens.get('legacy_aero'));
 assert.notEqual(buildManifest().source.historicalWindow.manifestSHA256,'0'.repeat(64));
});
test('full synthetic run projects actual getter precision by address, zero/nonzero slots and no eligibility',async()=>{
 const {a,m,calls}=await run((s,v)=>s.id===15?wordAddr(pool):v);
 assert.equal(a.status,'observed_registry_only');assert.equal(a.failure,null);assert.equal(a.requests,51);assert.equal(calls.length,51);
 const p=a.projection;assert.equal(p.nonzeroLookupRows,1);assert.equal(p.zeroAddressRows,35);assert.equal(p.reconciledSlots,36);assert.equal(p.rawRetainedLookupSlots,36);
 assert.deepEqual(p.perToken.map(x=>[x.tokenId,x.nonzeroLookupRows,x.zeroAddressRows]),[['new_aero',1,17],['legacy_aero',0,18]]);
 assert.equal(p.tokens.find(x=>x.tokenId==='new_aero').decimals,9);assert.equal(p.tokens.find(x=>x.tokenId==='legacy_aero').decimals,18);
 assert.equal(p.tokens.find(x=>x.tokenId==='new_aero').expectedDecimals,null);
 assert.ok(p.factories.every(f=>f.priorRuntimeFingerprintMatched&&f.sourceBytecodeEquivalence===false));
 assert.equal(p.lookups[0].poolAddress,pool);assert.equal(p.lookups[1].poolAddress,null);
 assert.equal(a.quoteAttempted,false);assert.equal(a.candidateEligible,false);assert.equal(a.registryMembershipVerified,false);assert.equal(a.tokenBehaviorVerified,false);
 assert.equal(nextRequest(a.journal,a.startedAt,a.finishedAt),null);assert.deepEqual(replay(a,m),a);
 const b=structuredClone(a);b.projection.perToken[0].nonzeroLookupRows=9;assert.throws(()=>replay(b,m),/archive_replay_mismatch/);
});
test('runtime mismatch and unavailable token code stop before lookup, raw evidence retained',async()=>{
 for(const [id,value,reason] of [[3,'0x6000','factory_runtime_mismatch'],[6,'0x','runtime_invalid'],[12,word(18),'precision_mismatch']]){
  const {a,calls}=await run((s,v)=>s.id===id?value:v);
  assert.equal(calls.length,id);assert.equal(a.failure.reason,reason);assert.equal(a.journal.at(-1).result,value);assert.equal(a.projection.lookups,null);assert.equal(a.projection.tokens,null);assert.equal(a.projection.nonzeroLookupRows,null);
 }
});
test('changed, missing, duplicate or noncanonical enabled spacing never changes fixed lookup denominator',async()=>{
 for(const list of [[1,10,50,100,150,200,300],[1,10,50,100,150,200],[1,10,50,100,150,200,200]]){
  const raw=ABI.encodeFunctionResult('tickSpacings',[list]),{a,calls}=await run((s,v)=>s.role==='enabled_spacings'?raw:v);
  assert.equal(calls.length,14);assert.match(a.failure.reason,/spacing_scope_changed|abi_invalid/);assert.equal(a.projection.plannedSlots,36);assert.equal(a.projection.rawRetainedLookupSlots,0);assert.equal(a.projection.enabledSpacings,null);
 }
});
test('same seven spacing values in unordered canonical return are valid without altering request order',async()=>{
 const {a}=await run((s,v)=>s.role==='enabled_spacings'?ABI.encodeFunctionResult('tickSpacings',[[250,1,50,200,10,150,100]]):v);
 assert.equal(a.failure,null);assert.deepEqual(a.projection.enabledSpacings.original,[250,1,50,200,10,150,100]);assert.deepEqual(a.projection.enabledSpacings.sorted,[1,10,50,100,150,200,250]);
});
test('malformed or aliased nonzero pool result across pair/factory slots stops immediately',async()=>{
 const bad=[{id:15,val:'0x01',reason:'abi_invalid'},{id:15,val:wordAddr(buildManifest().tokens[1].address),reason:'invalid_pool_address'},{id:33,val:wordAddr(pool),reason:'pool_address_alias',seed:true}];
 for(const x of bad){
  const {a,calls}=await run((s,v)=>s.id===x.id?x.val:x.seed&&s.id===15?wordAddr(pool):v);
  assert.equal(calls.length,x.id);assert.equal(a.failure.reason,x.reason);assert.equal(a.projection.reconciledSlots,0);assert.equal(a.projection.perToken,null);assert.equal(a.projection.rawRetainedLookupSlots,x.id-14);
  assert.equal(a.journal.at(-1).result,x.val);
 }
});
test('failed terminal header retains raw lookup evidence, never exposes counts, replay rejects tampering',async()=>{
 const {a,m}=await run((s,v)=>s.role==='post_header'?{...v,timestamp:'0x0'}:s.id===15?wordAddr(pool):v);
 assert.equal(a.requests,51);assert.equal(a.failure.reason,'header_identity_mismatch');assert.equal(a.projection.rawRetainedLookupSlots,36);assert.equal(a.projection.reconciledSlots,0);assert.equal(a.projection.nonzeroLookupRows,null);assert.equal(a.projection.lookups,null);
 assert.deepEqual(replay(a,m),a);
 const b=structuredClone(a);b.journal[15].params[1]='0x'+'0'.repeat(64);b.journalSHA256=sha(journalBytes(b.journal));assert.throws(()=>replay(b,m),/journal_scope/);
});
test('time/response bounds and canonical envelope reject late or oversized nominal successes',async()=>{
 const {a,m}=await run((s,v,advance)=>{if(s.id===1)advance(12001);return v});
 assert.equal(a.requests,1);assert.equal(a.failure.reason,'transport_time_budget');
 const b=structuredClone(a);delete b.journal[0].error;b.journal[0].result='0x2105';b.journalSHA256=sha(journalBytes(b.journal));assert.throws(()=>replay(b,m),/journal_success_time_budget/);
 const c=await run((s,v,advance)=>{advance(10);return v},Date.parse(END)-10);assert.equal(c.a.failure.reason,'transport_time_budget');
 const d=await run((s,v)=>s.id===1?'x'.repeat(LIMITS.maxResponseBytes+1):v);assert.equal(d.a.failure.reason,'response_too_large');assert.equal(d.calls.length,1);
 for(const r of [{jsonrpc:'2.0',id:2,result:[]},{jsonrpc:'2.0',id:1,result:[],error:{}},{jsonrpc:'2.0',id:1,error:{code:-1,message:'private'}}])assert.throws(()=>classifyRpcEnvelope(r,{id:1}),/provider_rpc_error/);
});

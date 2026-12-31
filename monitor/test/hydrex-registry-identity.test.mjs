import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {Interface,AbiCoder,keccak256,getCreate2Address} from 'ethers';
import {join} from 'node:path';
import {PREFIX,START,END,LIMITS,buildManifest,observe,replay,bytes,sha,journalBytes,nextRequest,classifyRpcEnvelope,normalizeJournalEntry} from '../hydrex-registry-identity.mjs';

const prior=JSON.parse(gunzipSync(readFileSync(new URL('../../docs/evidence/base-2026-12-31-aero-token-registry-result.json.gz',import.meta.url))));
const header=prior.journal.find(r=>r.role==='pre_header').result;
const ABI=new Interface(['function poolDeployer() view returns(address)','function POOL_INIT_CODE_HASH() view returns(bytes32)','function poolByPair(address,address) view returns(address)']);
const zero='0x'+'0'.repeat(40),word=x=>'0x'+x.slice(2).padStart(64,'0');
const initial=Date.parse(START)+1000;
function expected(s,m,staticCodes={}){
 switch(s.role){
 case 'chain':return '0x2105';
 case 'pre_header':case 'post_header':return header;
 case 'factory_code':return staticCodes.factory??'0x6000';
 case 'deployer_code':return staticCodes.deployer??'0x6000';
 case 'pool_deployer':return word(m.deployer);
 case 'init_code_hash':return m.poolInitCodeHash;
 case 'lookup':return word(s.pairId==='weth_usdc'?s.predictedAddress:zero);
 default:throw Error('unexpected_fixture');
 }
}
async function run({mutate=(s,v)=>v,start=initial,staticCodes={},waitScale=1}={}){
 const m=buildManifest(),calls=[],durable=[];let t=start;
 const a=await observe(async q=>{
  const s=m.requests[q.id-1];assert.deepEqual(q,{jsonrpc:'2.0',id:s.id,method:s.method,params:s.params});calls.push(q);
  return {kind:'result',result:mutate(s,structuredClone(expected(s,m,staticCodes)),ms=>{t+=ms})};
 },{m,approvedSHA:sha(bytes(m)),now:()=>t,wait:ms=>{t+=ms*waitScale},onJournal:r=>durable.push(r)});
 assert.deepEqual(a.journal,durable);
 return {a,m,calls};
}
test('Hydrex exact historical 13-origin default registry manifest pins 3 pairs, both orders and no dynamic address',()=>{
 const m=buildManifest();
 assert.equal(PREFIX,'base-2026-12-31-hydrex-registry-identity-');assert.equal(START,'2026-12-31T09:48:00.000Z');assert.equal(END,'2026-12-31T10:10:00.000Z');
 assert.equal(m.head.number,'77557033');assert.equal(m.limits.maxOriginReads,13);assert.equal(LIMITS.minPaceMs,535);
 assert.deepEqual(m.requests.map(r=>r.role),['chain','pre_header','factory_code','deployer_code','pool_deployer','init_code_hash',...Array(6).fill('lookup'),'post_header']);
 const predicted=['0x82dbe18346a8656dbb5e76f74bf3ae279cc16b29','0x0ba69825c4c033e72309f6ac0bde0023b15cc97c','0x3f9b863ef4b295d6ba370215bcca3785fcc44f44'];
 assert.deepEqual(m.pairs.map(x=>x.predictedAddress),predicted);
 m.pairs.forEach((p,i)=>{
  const rows=m.requests.filter(r=>r.pairId===p.pairId);
  assert.deepEqual(rows.map(r=>r.direction),['forward','reverse']);
  assert.deepEqual(rows.map(r=>[...ABI.decodeFunctionData('poolByPair',r.params[0].data)].map(x=>x.toLowerCase())),[[p.token0,p.token1],[p.token1,p.token0]]);
  assert.equal(getCreate2Address(m.deployer,keccak256(AbiCoder.defaultAbiCoder().encode(['address','address'],[p.token0,p.token1].sort())),m.poolInitCodeHash).toLowerCase(),predicted[i]);
 });
 for(const r of m.requests){
  if(r.method==='eth_call'){assert.equal(r.params[0].to,m.factory);assert.deepEqual(Object.keys(r.params[0]),['to','data']);assert.equal(r.params[1],m.head.hash);}
  else if(r.method==='eth_getCode'){assert.ok([m.factory,m.deployer].includes(r.params[0]));assert.equal(r.params[1],m.head.hash);}
 }
 assert.ok(m.requests.every(r=>!JSON.stringify(r.params).includes(predicted[0])));
 m.pairs[0].predictedAddress=zero;assert.equal(buildManifest().pairs[0].predictedAddress,predicted[0]);
});
test('Hydrex observer stops on wrong chain and malformed or wrong runtime; nothing is silently promoted',async()=>{
 for(const [id,raw,reason] of [[1,'0x1','wrong_chain'],[2,{...header,hash:'0x'+'0'.repeat(64)},'header_identity_mismatch'],[3,'0x','runtime_invalid'],[3,'0x6000','archive_runtime_mismatch']]){
  const {a,m,calls}=await run({mutate:(s,v)=>s.id===id?raw:v});assert.equal(calls.length,id);assert.equal(a.failure.reason,reason);
  assert.equal(a.status,'partial_or_unavailable');assert.equal(a.projection.canonicalRecheckMatched,false);assert.equal(a.projection.pairs,null);assert.equal(a.projection.runtimes,null);assert.equal(a.projection.nonzeroDefaultMappings,null);
  assert.equal(a.projection.rawRetainedLookupReads,0);assert.equal(a.projection.reconciledPairs,0);assert.equal(nextRequest(a.journal,a.startedAt,a.finishedAt),null);assert.deepEqual(replay(a,m),a);
 }
});
test('Hydrex observer rejects altered manifest and closed window before first call, no stale authorization',async()=>{
 const m=buildManifest();m.requests[0].method='eth_getCode';let calls=0;
 await assert.rejects(observe(async()=>{calls++;},{m,approvedSHA:sha(bytes(m)),now:()=>initial}),/manifest_scope/);
 assert.equal(calls,0);
 const original=buildManifest();await assert.rejects(observe(async()=>{calls++;},{m:original,approvedSHA:sha(bytes(original)),now:()=>Date.parse(END)}),/start_window_closed/);
 assert.equal(calls,0);
});
test('Hydrex replay fails reordered receipt, appended evidence after failure and mutated summary',async()=>{
 const {a,m}=await run();
 for(const edit of [x=>{x.projection.nonzeroDefaultMappings=0;},x=>{x.journal[0].method='eth_getCode';x.journalSHA256=sha(journalBytes(x.journal));},x=>{x.journal.push({...x.journal.at(-1),id:4});x.journalSHA256=sha(journalBytes(x.journal));}]){
  const x=structuredClone(a);edit(x);assert.throws(()=>replay(x,m),/archive_replay_mismatch|journal_scope/);
 }
});
test('Hydrex provider envelopes strict, bounded and no arbitrary error details in replay',async()=>{
 const s=buildManifest().requests[0];
 assert.deepEqual(classifyRpcEnvelope({jsonrpc:'2.0',id:1,result:'0x2105'},s),{kind:'result',result:'0x2105'});
 for(const r of [{jsonrpc:'2.0',id:'1',result:'0x2105'},{jsonrpc:'2.0',id:1,error:{code:-1}},{jsonrpc:'2.0',id:1,result:'0x2105',extra:true}])assert.throws(()=>classifyRpcEnvelope(r,s),/provider_rpc_error/);
 assert.throws(()=>normalizeJournalEntry(s,{kind:'result',result:'x'.repeat(LIMITS.maxResponseBytes)},new Date(initial).toISOString(),new Date(initial).toISOString()),/response_too_large/);
 const {a}=await run({mutate:()=>{throw Error('untrusted arbitrary provider response')}});assert.equal(a.failure.reason,'transport_failed');assert.doesNotMatch(JSON.stringify(a),/untrusted arbitrary/);
});
test('Hydrex pacing failure withholds projection, retains no new request after stop',async()=>{
 const {a,calls}=await run({waitScale:0});assert.equal(calls.length,1);assert.equal(a.failure.reason,'fixed_acquisition_incomplete');assert.equal(a.projection.pairs,null);assert.equal(a.projection.rawRetainedLookupReads,0);
});
// Optional real public verifier archive bytes are not copied to this repo.
// Transport replies below remain FIXTURES, not new chain observations.
if(process.env.FLASH_HYDREX_VERIFIER_REFERENCE_DIR){
 const dir=process.env.FLASH_HYDREX_VERIFIER_REFERENCE_DIR,src=JSON.parse(readFileSync(new URL('../../docs/evidence/HYDREX_FACTORY_SOURCE_REFERENCE.json',import.meta.url))),staticCodes={};
 for(const c of src.contracts){
  const b=readFileSync(join(dir,c.role+'.json'));
  assert.equal(sha(b),c.archive.responseSha256);
  const a=JSON.parse(b);staticCodes[c.role]=a.runtimeBytecode.onchainBytecode;
 }
 test('Hydrex full synthetic transport with actual verifier archive bytes reconciles 3 default mappings and preserves all limitations',async()=>{
  const {a,m,calls}=await run({staticCodes});
  assert.equal(calls.length,13);assert.equal(a.status,'observed_default_registry_only');assert.equal(a.failure,null);assert.equal(a.projection.reconciledPairs,3);
  assert.equal(a.projection.rawRetainedLookupReads,6);assert.equal(a.projection.nonzeroDefaultMappings,1);assert.equal(a.projection.zeroDefaultMappings,2);
  assert.equal(a.projection.pairs[0].address,m.pairs[0].predictedAddress);assert.ok(a.projection.pairs.slice(1).every(x=>x.address===null));
  assert.ok(a.projection.runtimes.every(x=>x.archivedRuntimeFingerprintMatched&&x.reciprocalImmutableBindingMatched));
  for(const flag of ['sourceBytecodeEquivalence','poolRuntimeVerified','customRegistryObserved','poolMembershipIndependentlyVerified','feeContextVerified','currentVerified','candidateEligible','executable','quoteAttempted'])assert.equal(a[flag],false);
  assert.deepEqual(replay(a,m),a);
 });
 test('Hydrex exact reciprocal immutable words and full runtime fingerprints are fail-closed',async()=>{
  const flip=(v,n)=>v.slice(0,2+2*n)+(v[2+2*n]==='0'?'1':'0')+v.slice(2+2*n+1);
  for(const [id,off,reason] of [[3,1133,'reciprocal_immutable_mismatch'],[4,276,'reciprocal_immutable_mismatch'],[3,0,'archive_runtime_mismatch'],[4,0,'archive_runtime_mismatch']]){
   const {a,calls}=await run({staticCodes,mutate:(s,v)=>s.id===id?flip(v,off):v});
   assert.equal(calls.length,id);assert.equal(a.failure.reason,reason);assert.equal(a.projection.runtimes,null);assert.equal(a.projection.pairs,null);
  }
 });
 test('Hydrex mismatched factory getters, noncanonical ABI, wrong prediction and both-order asymmetry stop exact read sequence',async()=>{
  for(const [id,raw,reason] of [[5,word(zero),'deployer_binding_mismatch'],[6,'0x'+'0'.repeat(64),'init_code_hash_mismatch'],[7,'0x1'+'0'.repeat(63),'abi_invalid'],[7,word('0x'+'1'.repeat(40)),'mapping_prediction_mismatch'],[8,word(zero),'mapping_asymmetry']]){
   const {a,calls}=await run({staticCodes,mutate:(s,v)=>s.id===id?raw:v});assert.equal(calls.length,id);assert.equal(a.failure.reason,reason);assert.equal(a.projection.pairs,null);assert.equal(a.projection.nonzeroDefaultMappings,null);
  }
 });
 test('Hydrex all-zero default observations are valid only after terminal header; partial raw counts preserved only',async()=>{
  const empty=await run({staticCodes,mutate:(s,v)=>s.role==='lookup'?word(zero):v});
  assert.equal(empty.a.projection.nonzeroDefaultMappings,0);assert.equal(empty.a.projection.zeroDefaultMappings,3);
  const bad=await run({staticCodes,mutate:(s,v)=>s.role==='post_header'?{...v,gasUsed:'0x0'}:v});
  assert.equal(bad.calls.length,13);assert.equal(bad.a.failure.reason,'header_reconstruction_mismatch');assert.equal(bad.a.projection.rawRetainedLookupReads,6);assert.equal(bad.a.projection.nonzeroDefaultMappings,null);assert.equal(bad.a.projection.runtimes,null);assert.equal(bad.a.projection.pairs,null);
 });
}

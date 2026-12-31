import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {AbiCoder,ZeroAddress,encodeBytes32String} from 'ethers';
import {declaration,declarationSHA256,observe,replayEvidence,ABI,decodeSlot0} from '../aero-new-cl-qualification.mjs';
import {privateTransport} from '../aero-new-cl-qualification-runner.mjs';
import {sqrtPriceAtTick} from '../v3-local-quote.mjs';
const d=await declaration(),dir=new URL('../../docs/evidence/',import.meta.url);
const a=JSON.parse(gunzipSync(readFileSync(new URL('base-2026-12-31-aero-new-registry-discovery-result.json.gz',dir))));
const h=a.journal.find(r=>r.role==='pre_header').result;
const code=new Map(a.journal.filter(r=>r.method==='eth_getCode').map(r=>[r.params[0].toLowerCase(),r.result]));
const clone='0x363d3d373d3d3d363d73'+d.contracts.implementation.slice(2)+'5af43d82803e903d91602b57fd5bf3';
const unknown='0x0000000000000000000000000000000000001234',manager='0x0000000000000000000000000000000000004567';
const enc=(s,vals)=>ABI.encodeFunctionResult(s.fn,vals);
function value(s){
 const p=s.slotId?d.selectedSlots.find(x=>x.slotId===s.slotId):null;
 if(s.role==='chain')return '0x2105';if(s.role.endsWith('_header'))return h;
 if(s.role==='runtime')return code.get(s.params[0].toLowerCase())||'0x123456';
 if(s.role==='pool_code')return clone;
 if(s.role==='precision')return enc(s,[d.tokens.find(t=>t.symbol===s.token).decimals]);
 if(['factoryRegistry','metaquoter_registry'].includes(s.role))return enc(s,[d.contracts.registry]);
 if(s.role==='poolImplementation')return enc(s,[d.contracts.implementation]);
 if(s.role==='defaultSwapHook')return enc(s,[d.contracts.publishedHook]);
 if(s.role==='discountRegistry')return enc(s,[d.contracts.publishedDiscountRegistry]);
 if(s.role==='swapFeeManager')return enc(s,[manager]);
 if(s.role==='registry_factory_approval')return enc(s,[false]);
 if(s.role==='spacing_default_fee')return enc(s,[s.spacing]);
 if(s.role==='pair_lookup')return enc(s,[p.poolAddress]);
 if(s.role==='factory_membership')return enc(s,[true]);
 if(['factory','registry_membership'].includes(s.role))return enc(s,[d.contracts.factory]);
 if(s.role==='token0'||s.role==='token1')return enc(s,[p.tokenAddresses[s.role==='token0'?0:1]]);
 if(s.role==='tickSpacing')return enc(s,[p.tickSpacing]);
 if(s.role==='POOL_TYPE')return enc(s,[encodeBytes32String('CL')]);
 if(s.role==='slot0')return enc(s,[sqrtPriceAtTick(-1234),-1234,0,1,1,true]);
 if(s.role==='liquidity')return enc(s,[p.tickSpacing===1?0n:1234n]);
 if(s.role==='raw_hook_override')return enc(s,[ZeroAddress]);
 if(s.role==='resolved_hook')return enc(s,[d.contracts.publishedHook]);
 if(s.role==='SWAP_FEE_CEIL')return enc(s,[100000]);
 if(s.role==='DENOMINATOR')return enc(s,[1000000]);
 throw Error('fixture_missing');
}
async function run(mutate=(s,v)=>v){let t=1000;return observe(async req=>{const s=d.requests[req.id-1];assert.equal(req.method,s.method);assert.deepEqual(req.params,s.params);return mutate(s,value(s),req.id);},{manifest:d,approvedDeclarationSHA256:declarationSHA256(d),wait:async()=>{t+=525},now:()=>t,fixture:true});}
test('exact Stage A replay, 35 slots/25 zeros, 10 fixed CL pools, 188 read denominator and no hook or quote target',()=>{
 const raw=readFileSync(new URL('base-2026-12-31-aero-new-cl-qualification-declaration.json',dir),'utf8');assert.equal(JSON.stringify(d,null,2)+'\n',raw);assert.equal(d.requests.length,188);assert.equal(d.slots.length,35);assert.equal(d.selectedSlots.length,10);assert.equal(d.slots.filter(p=>!p.poolAddress).length,25);
 assert.equal(d.requests.filter(s=>s.slotId).length,160);assert.equal(d.requests.filter(s=>s.role==='runtime').length,6);
 assert.ok(d.requests.every(s=>!s.fn||!['fee','beforeSwapFee','afterSwapFee','quoteExactInputSingleV3'].includes(s.fn)));
 assert.ok(d.requests.every(s=>s.method!=='eth_call'||![d.contracts.publishedHook,d.contracts.publishedDiscountRegistry,d.contracts.implementation].includes(s.params[0].to.toLowerCase())));
});
test('six-field slot0 checks canonical width, bad bool, tick, lock, cardinality and legitimate exact-boundary exception',()=>{
 const good=ABI.encodeFunctionResult('slot0',[sqrtPriceAtTick(123),123,0,1,1,true]);assert.equal(decodeSlot0(good).tick,123);
 assert.equal(decodeSlot0(ABI.encodeFunctionResult('slot0',[sqrtPriceAtTick(123),122,0,1,1,true])).boundaryTickException,true);
 assert.throws(()=>decodeSlot0(good+'0'.repeat(64)));assert.throws(()=>decodeSlot0(good.slice(0,-64)+'0'.repeat(63)+'2'));
 for(const vals of [[0,0,0,1,1,true],[sqrtPriceAtTick(123),121,0,1,1,true],[sqrtPriceAtTick(123),123,1,1,1,true],[sqrtPriceAtTick(123),123,0,1,0,true],[sqrtPriceAtTick(123),123,0,1,1,false]])assert.throws(()=>decodeSlot0(ABI.encodeFunctionResult('slot0',vals)));
});
test('complete identity fixture preserves unknown source/fee, approval false is informational, zero in-range liquidity not depth',async()=>{
 const r=await run();assert.equal(r.status,'observed_identity_only');assert.equal(r.requests,188);assert.equal(r.coverage.identityObservedRows,10);assert.equal(r.config.registryFactoryApproved,false);assert.ok(r.coverage.zeroInRangeLiquidityRows>0);assert.ok(r.pools.every(p=>p.data.rawHookOverride===ZeroAddress&&p.data.resolvedHook===d.contracts.publishedHook&&p.data.hookResolutionMatched&&!p.executable&&!p.candidateEligible&&!p.hookInvoked));assert.equal(r.runtimes.implementation.priorFingerprintMatched,null);assert.equal(r.sourceBytecodeEquivalence,false);assert.equal((await replayEvidence(r,d)).status,r.status);
});
test('unknown default, raw override, resolved hook, and discount retained as blockers; never followed as target',async()=>{
 const r=await run((s,v)=>['defaultSwapHook','raw_hook_override','resolved_hook','discountRegistry'].includes(s.role)?enc(s,[unknown]):v);
 assert.equal(r.status,'observed_identity_only');assert.equal(r.coverage.unknownResolvedHookRows,10);assert.ok(r.globalBlockers.includes('unknown_default_hook_not_followed'));assert.ok(r.globalBlockers.includes('configured_discount_registry_not_published_reference'));assert.ok(r.pools.every(p=>p.blockers.includes('unknown_resolved_hook_not_followed')&&p.data.resolvedHook===unknown&&!p.executable));assert.ok(r.journal.every(j=>j.method!=='eth_call'||j.params[0].to.toLowerCase()!==unknown));assert.ok(r.journal.every(j=>j.method!=='eth_getCode'||j.params[0].toLowerCase()!==unknown));
});
test('wrong clone, membership, hook resolution, fee ceiling, malformed slot0 or provider stop fail closed',async()=>{
 for(const [role,mut] of [['pool_code',()=> '0x1234'],['factory_membership',s=>enc(s,[false])],['resolved_hook',s=>enc(s,[unknown])],['SWAP_FEE_CEIL',s=>enc(s,[99999])],['slot0',(_,v)=>v+'0'.repeat(64)]]){const r=await run((s,v)=>s.role===role?mut(s,v):v);assert.equal(r.status,'partial_or_unavailable');assert.equal(r.coverage.identityObservedRows,0);assert.equal(r.canonicalRecheckMatched,false);assert.ok(r.requests<188);}
 const r=await run((s,v,id)=>{if(id===75)throw Object.assign(Error('provider_limit'),{safeCode:'http_429'});return v});assert.equal(r.requests,75);assert.equal(r.failure.reason,'http_429');assert.equal(r.coverage.identityObservedRows,0);assert.equal((await replayEvidence(r,d)).requests,75);r.journal[0].params=['mutated'];await assert.rejects(replayEvidence(r,d));
});
test('fixed private transport rejects arbitrary hook target, modified order, credential echo and provider retry',async()=>{
 const ep='https://base-mainnet.g.alchemy.com/v2/fixture_secret_nonkey',s=d.requests[0],req={jsonrpc:'2.0',id:1,method:s.method,params:s.params};let calls=0;
 const fetcher=async(_u,o)=>{calls++;assert.equal(o.redirect,'error');return new Response(JSON.stringify({jsonrpc:'2.0',id:1,result:'0x2105'}));};
 const rpc=await privateTransport(ep,d,{fetcher});await assert.rejects(rpc({...req,method:'eth_call',params:[{to:unknown,data:'0x12345678'},d.head.hash]}));await assert.rejects(rpc(req));assert.equal(calls,0);
 const p=await privateTransport(ep,d,{fetcher:async()=>{calls++;return new Response('',{status:429})}});await assert.rejects(p(req),/http_429/);await assert.rejects(p(req));assert.equal(calls,1);
 const echo=await privateTransport(ep,d,{fetcher:async()=>{calls++;return new Response(JSON.stringify({jsonrpc:'2.0',id:1,result:'fixture_secret_nonkey'}))}});await assert.rejects(echo(req),/credential_echo_refused/);await assert.rejects(echo(req));assert.equal(calls,2);
 const m=structuredClone(d);m.requests[0].method='eth_sendRawTransaction';await assert.rejects(privateTransport(ep,m,{fetcher}));
});
test('complete 188-origin synthetic transport locks each exact request; no actual acquisition',async()=>{
 let calls=0,t=1000;const fetcher=async(_u,o)=>{assert.equal(o.redirect,'error');const req=JSON.parse(o.body),s=d.requests[calls++];assert.equal(req.id,calls);assert.equal(req.method,s.method);assert.deepEqual(req.params,s.params);return new Response(JSON.stringify({jsonrpc:'2.0',id:req.id,result:value(s)}));};
 const rpc=await privateTransport('https://base-mainnet.g.alchemy.com/v2/fixture_secret_nonkey',d,{fetcher});
 const a=await observe(rpc,{manifest:d,approvedDeclarationSHA256:declarationSHA256(d),wait:async()=>{t+=525},now:()=>t,fixture:true});assert.equal(a.status,'observed_identity_only');assert.equal(calls,188);assert.equal(a.coverage.identityObservedRows,10);const s=d.requests[0];await assert.rejects(rpc({jsonrpc:'2.0',id:189,method:s.method,params:s.params}));assert.equal(calls,188);
});

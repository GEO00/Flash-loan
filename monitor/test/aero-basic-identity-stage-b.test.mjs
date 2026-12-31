import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {keccak256,encodeBytes32String,ZeroAddress} from 'ethers';
import {ABI,buildFixtureManifest,observe,replayEvidence,manifestSHA256} from '../aero-basic-identity-stage-b.mjs';
const prev=JSON.parse(gunzipSync(readFileSync(new URL('../../docs/evidence/base-2026-12-31-cross-family-temporal-quote-result.json.gz',import.meta.url))));
const head=prev.heads.find(h=>h.number==='77486951');
const records=prev.journal.filter(r=>r.headNumber==='77486951');
const rawHead=records.find(r=>r.method==='eth_getBlockByNumber').result;
const runtime=Object.fromEntries(records.filter(r=>r.method==='eth_getCode').map(r=>[r.params[0].toLowerCase(),r.result]));
const stable='0x78589e876edcebdce72ee3436ab3c9ad3a7cef2d',volatile='0x8e6a9fcd1d638cc760ffba397605fe3355dE76D2'.toLowerCase(),registry='0x7b2a2c12dc5ea2a31455952a05031c3e4bb28f3e',meta='0x1ddfec5058180c207f55bb77d95acdd0d8227868',disc='0xaa48aaef655fb7cd7acc04717f66022a4771a345';
const tokenRows=[['USDC','0x833589fcd6edb6e08f4c7c32d4f71b54bda02913',6],['EURC','0x60a3e35cc302bfa44cb288bc5a4f316fdb1adb42',6],['USDbC','0xd9aaec86b65d86f6a7b5b1b0c42ffa531710b6ca',6],['WETH','0x4200000000000000000000000000000000000006',18],['cbBTC','0xcbb7c0000ab88b473b1f5afd9ef808440eed33bf',8]].map(([token,address,decimals])=>({token,address,decimals}));
const pairs=['USDC/EURC','USDC/USDbC','EURC/USDbC','USDC/WETH','USDC/cbBTC'];
function fixture({all=false}={}){let i=0;return {schemaVersion:1,status:'observed_registry_only',sourceType:'synthetic_transport_fixture',head,canonicalRecheckMatched:true,coverage:{allEnabledSlotsObserved:true,basicPlannedSlots:10},currentVerified:false,candidateEligible:false,executable:false,declarationSHA256:'a'.repeat(64),precision:tokenRows,runtimes:[['registry',registry],['metaquoter',meta],['stable',stable],['volatile',volatile]].map(([role,address])=>({role,observedKeccak256:role==='stable'?'0x3b34cd7ed303be01986b097c49f1a29d211783ef63f5e920db0ffb9291396cc2':keccak256(runtime[address]),priorFingerprintMatched:true})),lookups:pairs.flatMap(pair=>[['stable',stable],['volatile',volatile]].map(([factoryRole,factoryAddress])=>{let nonzero=all||pair==='USDC/WETH'&&factoryRole==='volatile';return {pair,factoryRole,factoryAddress,tokenAddresses:pair.split('/').map(t=>tokenRows.find(x=>x.token===t).address).sort(),tickSpacing:null,receiptJournalId:++i,receiptSHA256:'b'.repeat(64),status:nonzero?'nonzero_factory_lookup_observed':'zero_address_observed',poolAddress:nonzero?'0x'+(12345+i).toString(16).padStart(40,'0'):null};}))};}
const enc=(s,v)=>ABI.encodeFunctionResult(s.fn,v);
function response(s,m){const f=s.factoryRole?m.factories.find(x=>x.role===s.factoryRole):null,p=s.slotId?m.selectedSlots.find(x=>x.slotId===s.slotId):null;
 if(s.role==='chain')return '0x2105';if(s.role.endsWith('_header'))return rawHead;
 if(s.method==='eth_getCode'){if(s.role==='published_discount_registry_code')return '0x1234';if(s.role==='pool_code'){const pf=m.factories.find(x=>x.role===p.factoryRole);return '0x363d3d373d3d3d363d73'+pf.implementation.slice(2)+'5af43d82803e903d91602b57fd5bf3';}return runtime[s.params[0].toLowerCase()];}
 if(s.role==='precision')return enc(s,[tokenRows.find(t=>t.token===s.token).decimals]);
 if(['metaquoter_registry','factoryRegistry'].includes(s.role))return enc(s,[registry]);
 if(s.role==='implementation')return enc(s,[f.implementation]);
 if(s.role==='isPaused')return enc(s,[false]);
 if(s.role==='defaultFee')return enc(s,[30]);
 if(s.role==='MAX_FEE')return enc(s,[2000]);
 if(s.role==='feeModule')return enc(s,[f.publishedFeeModule]);
 if(s.role==='feeModuleGasLimit')return enc(s,[60000]);
 if(s.role==='discountRegistry')return enc(s,[disc]);
 if(s.role==='mevTaxModule')return enc(s,[ZeroAddress]);
 if(s.role==='mevTaxModuleGasLimit')return enc(s,[15000]);
 if(s.role==='pair_lookup')return enc(s,[p.poolAddress]);
 if(s.role==='factory_membership')return enc(s,[true]);
 if(['factory','registry_membership'].includes(s.role))return enc(s,[p.factoryAddress]);
 if(s.role==='POOL_TYPE')return enc(s,[encodeBytes32String('V2_VOLATILE')]);
 if(s.role==='token0'||s.role==='token1')return enc(s,[p.tokenAddresses[s.role==='token0'?0:1]]);
 if(s.role==='metadata')return enc(s,[...p.tokenAddresses.map(a=>10n**BigInt(tokenRows.find(t=>t.address===a).decimals)),100n,200n,...p.tokenAddresses]);
 if(s.role==='getReserves')return enc(s,[100n,200n,BigInt(head.timestampSeconds)-1n]);
 if(s.role==='token_balance')return enc(s,[s.tokenIndex===0?100n:200n]);
 if(s.role==='raw_published_volatile_fee_override')return enc(s,[0]);
 throw Error('missing_fixture');
}
async function run(a=fixture(),mutate=(s,v)=>v){const m=buildFixtureManifest(a);let clock=1000;const out=await observe(async req=>{const s=m.requests[req.id-1];assert.equal(req.method,s.method);assert.deepEqual(req.params,s.params);return mutate(s,response(s,m));},{manifest:m,approvedManifestSHA256:manifestSHA256(m),fixtureArchive:a,wait:async()=>{clock+=525},now:()=>clock});return {m,out,a};}
test('all ten slots selected without price-based filter; cap exact, no CL or quote calls',()=>{const m=buildFixtureManifest(fixture({all:true}));assert.deepEqual(m.coverage,{stableTrianglePlanned:6,controlPlanned:4,basicNonzero:10,stableTriangleNonzero:6,controlNonzero:4});assert.equal(m.exactReadCap,163);assert.ok(m.requests.every(r=>!r.fn?.includes('quote')));assert.equal(m.requests.filter(r=>r.role==='raw_published_volatile_fee_override').length,5);assert.equal(m.feeContextVerified,false);});
test('fully replayed volatile identity fixture is not a quote, fee or actual observation',async()=>{const {m,out,a}=await run();assert.equal(out.status,'observed_identity_only');assert.equal(out.requests,m.exactReadCap);assert.equal(out.pools[0].data.publishedModuleRawOverride,'0');assert.equal(out.pools[0].data.overrideAppliesToActiveConfiguration,true);assert.equal(out.feeContextVerified,false);assert.equal(out.executable,false);assert.equal(out.sourceType,'synthetic_transport_fixture');assert.equal((await replayEvidence(out,m,{fixtureArchive:a})).status,out.status);});
test('identity and metadata mismatches stop; no canonical validity',async()=>{for(const role of ['pool_code','POOL_TYPE','registry_membership','token0','getReserves']){const {out}=await run(fixture(),(s,v)=>s.role===role?'0x1234':v);assert.equal(out.status,'partial_or_unavailable');assert.equal(out.canonicalRecheckMatched,false);assert.ok(out.requests<40);assert.notEqual(out.pools[0].status,'observed_identity_only');}});
test('wrong fee module retains reference getter only, no effective fee',async()=>{const {out}=await run(fixture(),(s,v)=>s.role==='feeModule'?enc(s,[ZeroAddress]):v);assert.equal(out.status,'observed_identity_only');assert.equal(out.pools[0].data.overrideAppliesToActiveConfiguration,false);assert.ok(out.pools[0].blockers.includes('configured_fee_module_not_published_reference'));assert.equal(out.feeContextVerified,false);});
test('mutated manifest, partial stage A, duplicates, and altered receipt replay rejected',async()=>{const a=fixture(),m=buildFixtureManifest(a);m.requests[0].method='eth_sendRawTransaction';await assert.rejects(observe(async()=>{throw Error('must not wire')},{manifest:m,approvedManifestSHA256:manifestSHA256(m),fixtureArchive:a}));const bad=fixture();bad.canonicalRecheckMatched=false;assert.throws(()=>buildFixtureManifest(bad));const alias=fixture({all:true});alias.lookups[1].poolAddress=alias.lookups[0].poolAddress;assert.throws(()=>buildFixtureManifest(alias));const r=await run();r.out.journal[3].params[0]=ZeroAddress;await assert.rejects(replayEvidence(r.out,r.m,{fixtureArchive:r.a}));});
const stageAPath=new URL('../../docs/evidence/base-2026-12-31-aero-new-registry-discovery-result.json.gz',import.meta.url);
const stageA=JSON.parse(gunzipSync(readFileSync(stageAPath)));
const stableCode=stageA.journal.find(r=>r.method==='eth_getCode'&&r.params[0].toLowerCase()===stable).result;
runtime[stable]=stableCode;
test('actual Stage A archive replay produces frozen four-slot 89-read manifest without wire',async()=>{
 const {buildManifest}=await import('../aero-basic-identity-stage-b.mjs');
 const m=await buildManifest({archivePath:stageAPath,archiveSHA256:'8a919f487dc6021e474d449011286cf03232308dd6cd288de5104af37ea11a62',stageASourceSHA256:'b9a682e2be350be3e2aa552ba81e19d2353d22a164f75064a702f5eb9ed8a850'});
 const prior=readFileSync(new URL('../../docs/evidence/base-2026-12-31-aero-basic-identity-stage-b-manifest.json',import.meta.url),'utf8');
 assert.equal(JSON.stringify(m,null,2)+'\n',prior);assert.equal(m.exactReadCap,89);assert.equal(m.coverage.basicNonzero,4);assert.equal(m.coverage.stableTriangleNonzero,1);assert.equal(m.slots.length,10);
});
test('mixed stable/volatile constructed response retains unverified stable type, implementation and fee module blockers',async()=>{
 const a=fixture({all:true});
 const m=buildFixtureManifest(a);let clock=1000;
 const out=await observe(async req=>{const s=m.requests[req.id-1];
  if(s.factoryRole==='stable'&&['implementation_code','published_fee_module_code'].includes(s.role))return '0x1234';
  if(s.role==='POOL_TYPE'&&m.selectedSlots.find(r=>r.slotId===s.slotId).factoryRole==='stable')return enc(s,[encodeBytes32String('unverified')]);
  return response(s,m);
 },{manifest:m,approvedManifestSHA256:manifestSHA256(m),fixtureArchive:a,wait:async()=>{clock+=525},now:()=>clock});
 assert.equal(out.status,'observed_identity_only');assert.equal(out.requests,163);
 const st=out.pools.filter(p=>p.factoryRole==='stable');assert.equal(st.length,5);
 assert.ok(st.every(p=>p.blockers.includes('stable_implementation_source_runtime_unverified')&&p.blockers.includes('stable_fee_module_source_runtime_unverified')&&p.blockers.includes('stable_pool_type_semantics_unverified')&&!p.executable));
 assert.equal(out.sourceType,'synthetic_transport_fixture');assert.equal(out.feeContextVerified,false);
});
test('private locked transport refuses non-dedicated endpoint, out-of-order calls, redirected or provider failures, credential echo; no retry',async()=>{
 const {privateTransport,frozenManifest}=await import('../aero-basic-identity-stage-b-runner.mjs');const m=await frozenManifest(),s=m.requests[0],req={jsonrpc:'2.0',id:1,method:s.method,params:s.params},ep='https://base-mainnet.g.alchemy.com/v2/fixture_secret_nonkey';let calls=0;
 const fetcher=async(_url,opts)=>{calls++;assert.equal(opts.redirect,'error');assert.deepEqual(JSON.parse(opts.body),req);return new Response(JSON.stringify({jsonrpc:'2.0',id:1,result:'0x2105'}));};
 await assert.rejects(privateTransport('https://example.com/v2/fixture',m,{fetcher}));assert.equal(calls,0);
 const t=await privateTransport(ep,m,{fetcher});assert.equal(await t(req),'0x2105');await assert.rejects(t(req));assert.equal(calls,1);
 const bad=await privateTransport(ep,m,{fetcher});await assert.rejects(bad({...req,method:'eth_sendRawTransaction'}));await assert.rejects(bad(req));assert.equal(calls,1);
 const p=await privateTransport(ep,m,{fetcher:async()=>{calls++;return new Response('',{status:429})}});await assert.rejects(p(req),/http_429/);await assert.rejects(p(req));assert.equal(calls,2);
 const e=await privateTransport(ep,m,{fetcher:async()=>{calls++;return new Response(JSON.stringify({jsonrpc:'2.0',id:1,result:'fixture_secret_nonkey'}))}});await assert.rejects(e(req),/credential_echo_refused/);await assert.rejects(e(req));assert.equal(calls,3);
});

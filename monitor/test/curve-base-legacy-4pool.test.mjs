import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {gunzipSync} from 'node:zlib';
import {ZeroAddress} from 'ethers';
import {declaration,declarationSHA256,observe,replayEvidence,ABI} from '../curve-base-legacy-4pool-identity.mjs';
import {privateTransport} from '../curve-base-legacy-4pool-runner.mjs';
import {buildSourceReference} from '../curve-base-legacy-4pool-source.mjs';
const d=await declaration(),dir=new URL('../../docs/evidence/',import.meta.url),refRaw=readFileSync(new URL('base-2026-12-31-curve-legacy-4pool-source-reference.json',dir),'utf8'),ref=JSON.parse(refRaw);
const a=JSON.parse(gunzipSync(readFileSync(new URL('base-2026-12-31-curve-ng-registry-discovery-result.json.gz',dir)))),header=a.journal.find(x=>x.role==='pre_header').result;
const clone='0x363d3d373d3d3d363d73'+d.implementation.slice(2)+'5af43d82803e903d91602b57fd5bf3';
const enc=(s,v)=>ABI.encodeFunctionResult(s.fn,v);
test('public factual identity frozen, exact 39-read scope, no pricing, oracle or unreviewed target',()=>{
 assert.equal(JSON.stringify(d,null,2)+'\n',readFileSync(new URL('base-2026-12-31-curve-legacy-4pool-declaration.json',dir),'utf8'));assert.equal(d.requests.length,39);
 assert.equal(ref.pool,d.pool);assert.equal(ref.factory,d.factory);assert.equal(ref.implementation,d.implementation);assert.equal(ref.api.expectedFactoryIndex,1);assert.equal(ref.api.currentBalanceAndPriceFieldsExcluded,true);
 assert.deepEqual(d.tokens.map(t=>[t.symbol,t.decimals]),[['USDC',6],['USDbC',6],['axlUSDC',6],['crvUSD',18]]);
 assert.ok(d.requests.every(s=>!s.fn||!['get_dy','exchange','get_virtual_price','price_oracle','A','fee'].includes(s.fn)));
 assert.equal(d.requests.filter(s=>s.role==='token_holding').length,4);assert.equal(d.requests.filter(s=>s.role==='admin_residue').length,4);
 assert.ok(d.requests.every(s=>s.method==='eth_chainId'||s.method==='eth_getBlockByNumber'||[d.pool,d.implementation,d.factory,...d.tokens.map(t=>t.address)].includes((s.method==='eth_call'?s.params[0].to:s.params[0]).toLowerCase())));assert.equal(d.executable,false);
});
test('wrong initial code or canonical header and provider failure stop, retain all four rows and withhold state',async()=>{
 let t=1000;const o=await observe(async req=>req.id===1?'0x2105':req.id===2?header:'0x12',{manifest:d,approvedDeclarationSHA256:declarationSHA256(d),wait:async()=>{t+=525},now:()=>t,fixture:true});assert.equal(o.failure.reason,'runtime_mismatch');assert.equal(o.requests,3);assert.equal(o.coverage.reconciledCoins,0);assert.equal(o.coins.length,4);assert.equal(o.canonicalRecheckMatched,false);
 const b=await replayEvidence(o,d);assert.equal(b.requests,3);o.journal[0].params=['bad'];await assert.rejects(replayEvidence(o,d));const bad=structuredClone(d);bad.requests[0].method='eth_sendRawTransaction';await assert.rejects(observe(async()=>{throw Error('wire prohibited')},{manifest:bad,approvedDeclarationSHA256:declarationSHA256(bad)}));
});
test('private transport refuses arbitrary methods/targets, retries and echoed secrets',async()=>{
 const ep='https://base-mainnet.g.alchemy.com/v2/fixture_secret_nonkey',s=d.requests[0],req={jsonrpc:'2.0',id:1,method:s.method,params:s.params};let calls=0;
 const bad=await privateTransport(ep,d,{fetcher:async()=>{calls++;return new Response('')}});await assert.rejects(bad({...req,method:'eth_sendRawTransaction'}));await assert.rejects(bad(req));assert.equal(calls,0);
 const p=await privateTransport(ep,d,{fetcher:async()=>{calls++;return new Response('',{status:429})}});await assert.rejects(p(req),/http_429/);await assert.rejects(p(req));assert.equal(calls,1);
 const e=await privateTransport(ep,d,{fetcher:async()=>{calls++;return new Response(JSON.stringify({jsonrpc:'2.0',id:1,result:'fixture_secret_nonkey'}))}});await assert.rejects(e(req),/credential_echo_refused/);await assert.rejects(e(req));assert.equal(calls,2);
});
if(process.env.FLASH_LEGACY_4POOL_REFERENCE_DIR){
 const path=process.env.FLASH_LEGACY_4POOL_REFERENCE_DIR,code=role=>JSON.parse(readFileSync(resolve(path,role+'-verifier.json'))).runtimeBytecode.onchainBytecode,stored=[1000n,2020n,3030n,4n*10n**18n],residues=[1n,0n,2n,99n];
 function response(s){if(s.role==='chain')return '0x2105';if(s.role.endsWith('_header'))return header;if(s.role==='factory_code')return code('legacyFactory');if(s.role==='implementation_code')return code('implementation');if(s.role==='pool_proxy_code')return clone;
  switch(s.role){case 'factory_pool_index':return enc(s,[d.pool]);case 'get_implementation_address':return enc(s,[d.implementation]);case 'is_meta':return enc(s,[false]);case 'get_base_pool':return enc(s,[ZeroAddress]);case 'get_n_coins':return enc(s,[4]);case 'get_coins':return enc(s,[d.tokens.map(t=>t.address)]);case 'get_decimals':return enc(s,[d.tokens.map(t=>t.decimals)]);case 'get_pool_asset_type':return enc(s,[0]);case 'indices_usdc_usdbc':return enc(s,[0,1,false]);case 'indices_usdbc_usdc':return enc(s,[1,0,false]);case 'token_decimals':return enc(s,[d.tokens[s.coinIndex].decimals]);case 'pool_coin':return enc(s,[d.tokens[s.coinIndex].address]);case 'pool_stored_vector':case 'factory_stored_vector':return enc(s,[stored]);case 'pool_stored_balance':return enc(s,[stored[s.coinIndex]]);case 'token_holding':return enc(s,[stored[s.coinIndex]+residues[s.coinIndex]]);case 'admin_residue':return enc(s,[residues[s.coinIndex]]);case 'admin_fee_constant':return enc(s,[5000000000n]);default:throw Error('fixture_missing');}
 }
 async function run(mutate=(s,v)=>v){let t=1000;return observe(async req=>{const s=d.requests[req.id-1];return mutate(s,response(s));},{manifest:d,approvedDeclarationSHA256:declarationSHA256(d),wait:async()=>{t+=525},now:()=>t,fixture:true});}
 test('actual public REST/SDK/verifier local bytes reproduce sealed factual source reference',()=>assert.equal(JSON.stringify(buildSourceReference(path),null,2)+'\n',refRaw));
 test('full fixed private 39-read simulated census through verified code preimages and actual archived header, reserve and admin residue agreement',async()=>{
  let calls=0,t=1000;const fetcher=async(_u,o)=>{assert.equal(o.redirect,'error');const r=JSON.parse(o.body),s=d.requests[calls++];assert.equal(r.id,calls);assert.deepEqual(r.params,s.params);return new Response(JSON.stringify({jsonrpc:'2.0',id:r.id,result:response(s)}));};
  const rpc=await privateTransport('https://base-mainnet.g.alchemy.com/v2/fixture_secret_nonkey',d,{fetcher});const a=await observe(rpc,{manifest:d,approvedDeclarationSHA256:declarationSHA256(d),wait:async()=>{t+=525},now:()=>t,fixture:true});
  assert.equal(calls,39);assert.equal(a.status,'observed_identity_and_reserve_only');assert.equal(a.coverage.reconciledCoins,4);assert.deepEqual(a.coins.map(c=>c.adminResidueRaw),residues.map(String));assert.ok(a.coins.every(c=>c.usdValue===null&&!c.tokenBehaviorVerified));assert.equal(a.withdrawabilityVerified,false);assert.equal(a.quoteAttempted,false);assert.equal((await replayEvidence(a,d)).status,a.status);
 });
 test('bad proxy, index, static array ABI, reserve vector, holdings/admin and post-header mismatch stop/withhold',async()=>{
  for(const [role,mut] of [['pool_proxy_code',()=> '0x1234'],['indices_usdc_usdbc',s=>enc(s,[0,1,true])],['get_coins',(_,v)=>v+'0'.repeat(64)],['factory_stored_vector',s=>enc(s,[stored.map(x=>x+1n)])],['token_holding',s=>enc(s,[0])],['admin_residue',s=>enc(s,[9999])],['post_header',(_,v)=>({...v,hash:'0x'+'1'.repeat(64)})]]){
   const a=await run((s,v)=>s.role===role?mut(s,v):v);assert.equal(a.status,'partial_or_unavailable');assert.equal(a.coverage.reconciledCoins,0);assert.equal(a.canonicalRecheckMatched,false);assert.equal(a.coins.length,4);
  }
 });
}

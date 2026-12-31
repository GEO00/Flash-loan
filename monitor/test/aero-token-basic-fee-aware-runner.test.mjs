import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {gzipSync,gunzipSync} from 'node:zlib';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {encodeBytes32String} from 'ethers';
import {AERO_ABI} from '../aero-cbbtc-cross-venue-plan.mjs';
import {volatileInputArithmetic} from '../aero-volatile-arithmetic.mjs';
import {buildManifest,observe,bytes,sha,journalBytes,START,END} from '../aero-token-basic-fee-aware.mjs';
import {mockTransport,readVerifiedEvidence,verifyPriorFeeAwareLanes} from '../aero-token-basic-fee-aware-runner.mjs';
const endpoint='https://base-mainnet.g.alchemy.com/v2/fixture-basic-fee-aware-only';
const clock=(start=Date.parse(START)+1000)=>{let t=start;return {now:()=>t,wait:async ms=>{t+=ms},advance:ms=>{t+=ms}}};
const wire=s=>({jsonrpc:'2.0',id:s.id,method:s.method,params:s.params});
const frame=(q,result)=>new Response(JSON.stringify({jsonrpc:'2.0',id:q.id,result}));
const script=fileURLToPath(new URL('../aero-token-basic-fee-aware-runner.mjs',import.meta.url));
const setup=({fetcher,now}={})=>{
 const m=buildManifest(),c=clock(),calls=[];
 const f=fetcher||((_,options)=>{const q=JSON.parse(options.body);calls.push(q);return Promise.resolve(frame(q,'0x2105'));});
 return {m,c,calls,rpc:mockTransport(endpoint,m,{fetcher:f,now:now||c.now}),q:wire(m.fixedPreQuoteRequests[0])};
};
test('exact 46 fixed prequote reads, 4 fixed direction-size rows, up to 72 chained context calls and terminal header',()=>{
 const m=buildManifest();assert.equal(m.fixedPreQuoteRequests.length,46);assert.equal(m.rows.length,4);assert.equal(m.limits.maxOriginReads,119);
 assert.equal(m.startUtc,START);assert.equal(m.endUtc,END);assert.equal(m.limits.minPaceMs,535);assert.equal(m.postHeader.method,'eth_getBlockByNumber');
 assert.deepEqual(m.fixedPreQuoteRequests.map(r=>r.id),Array.from({length:46},(_,i)=>i+1));
 for(const r of m.fixedPreQuoteRequests){assert.ok(['eth_chainId','eth_getBlockByNumber','eth_getCode','eth_call'].includes(r.method));}
});
test('immutable manifest and canonical dedicated endpoint only',()=>{
 const m=buildManifest(),fetcher=()=>assert.fail('origin called');
 for(const u of ['http://base-mainnet.g.alchemy.com/v2/key','https://mainnet.base.org','https://base-mainnet.g.alchemy.com/v2/key?x=y','https://base-mainnet.g.alchemy.com:443/v2/key'])
  assert.throws(()=>mockTransport(u,m,{fetcher}),/dedicated_endpoint_required/);
 const bad=structuredClone(m);bad.fixedPreQuoteRequests[0].method='eth_sendRawTransaction';
 assert.throws(()=>mockTransport(endpoint,bad,{fetcher}),/transport_manifest_changed/);
});
test('wire reconstructed, caller toJSON cannot send alternate method, private journal detached',async()=>{
 const {m,c,calls,rpc,q}=setup();m.fixedPreQuoteRequests[0].method='eth_sendRawTransaction';
 Object.defineProperty(q,'toJSON',{value:()=>({method:'eth_sendRawTransaction',params:['not sent']})});
 const r=await rpc(q);r.result='0x1';assert.deepEqual(calls,[wire(buildManifest().fixedPreQuoteRequests[0])]);
 c.advance(545);await rpc(wire(buildManifest().fixedPreQuoteRequests[1]));c.advance(545);
 await assert.rejects(rpc(wire(buildManifest().fixedPreQuoteRequests[2])),/fixed_scope_refused/);assert.equal(calls.length,2);
});
test('start/deadline/pace and pre-fetch time checks withhold new reads',async()=>{
 for(const start of [Date.parse(START)-1,Date.parse(END)]){const c=clock(start),{rpc,q}=setup({now:c.now,fetcher:()=>assert.fail('outside window')});await assert.rejects(rpc(q),/start_window_closed/);}
 const x=setup();await x.rpc(x.q);x.c.advance(534);await assert.rejects(x.rpc(wire(x.m.fixedPreQuoteRequests[1])),/transport_time_budget/);assert.equal(x.calls.length,1);
 const y=setup();await y.rpc(y.q);y.c.advance(180000);await assert.rejects(y.rpc(wire(y.m.fixedPreQuoteRequests[1])),/transport_time_budget/);assert.equal(y.calls.length,1);
 let n=0;const {rpc,q}=setup({now:()=>Date.parse(START)+1000+(++n===1?0:12000),fetcher:()=>assert.fail('preflight expired')});await assert.rejects(rpc(q),/transport_time_budget/);
});
test('response cap, escaped credential echo and provider errors fail closed with no retry',async()=>{
 const key='fixture-basic-fee-aware-only',escaped=[...key].map(x=>'\\u'+x.charCodeAt(0).toString(16).padStart(4,'0')).join('');
 for(const [raw,reason] of [[()=>new Response('{"jsonrpc":"2.0","id":1,"result":"'+escaped+'"}'),'credential_echo_refused'],[()=>new Response('x'.repeat(600001)),'response_too_large'],[()=>new Response('{bad json}'),'malformed_json'],[()=>new Response('{"jsonrpc":"2.0","id":1,"error":{"code":3,"message":"execution reverted"}}'),'provider_rpc_error'],[()=>new Response('unavailable',{status:429}),'http_429']]){
  let n=0;const {rpc,q}=setup({fetcher:async()=>{n++;return raw()}});
  await assert.rejects(rpc(q),e=>{assert.equal(e.safeCode,reason);assert.ok(!String(e.message).includes(key));return true});
  await assert.rejects(rpc(q),/fixed_scope_refused/);assert.equal(n,1);
 }
});
test('integrated 429 partial archive, exact offline replay and hash rejection',async()=>{
 const m=buildManifest(),c=clock(),calls=[];
 const rpc=mockTransport(endpoint,m,{now:c.now,fetcher:async(_u,o)=>{calls.push(JSON.parse(o.body));return new Response('fixture-basic-fee-aware-only',{status:429})}});
 const a=await observe(rpc,{m,approvedSHA:sha(bytes(m)),fixture:true,now:c.now,wait:c.wait});
 assert.equal(a.failure.reason,'http_429');assert.equal(a.requests,1);assert.equal(calls.length,1);assert.ok(!bytes(a).includes('fixture-basic-fee-aware-only'));
 const dir=mkdtempSync(join(tmpdir(),'aero-fee-aware-mock-'));
 try{
  const rb=bytes(a),jb=journalBytes(a.journal),rg=gzipSync(rb),jg=gzipSync(jb),rp=join(dir,'result.gz'),jp=join(dir,'journal.gz');
  writeFileSync(rp,rg);writeFileSync(jp,jg);assert.deepEqual(readVerifiedEvidence(rp,sha(rg),sha(rb),jp,sha(jg),sha(jb)),a);
  assert.throws(()=>readVerifiedEvidence(rp,'0'.repeat(64),sha(rb),jp,sha(jg),sha(jb)),/gzip_digest/);
 }finally{rmSync(dir,{recursive:true,force:true});}
});
test('offline manifest exact CLI bytes, malformed replay fails without provider',()=>{
 const r=spawnSync(process.execPath,[script,'--manifest'],{env:{},timeout:15000});assert.equal(r.status,0,r.stderr.toString());assert.ok(r.stdout.equals(bytes(buildManifest())));
 const p=spawnSync(process.execPath,[script,'--replay','invalid','invalid','invalid','invalid'],{env:{},timeout:15000});assert.equal(p.status,1);
});

test('actual preceding lane archives replay and terminal pacing; optional Hydrex activity must be frozen if attempted',()=>{
 let p;try{p=verifyPriorFeeAwareLanes();}catch(e){assert.equal(e.message,'hydrex_activity_terminal_not_frozen');return;}
 assert.equal(p.hydrexStateRequests,30);assert.equal(p.basicTerminalRequests,44);assert.equal(p.clTerminalRequests,25);
 assert.throws(()=>verifyPriorFeeAwareLanes(Date.parse(p.finishedAt)+534),/prior_lane_overlap_or_pace|hydrex_activity_overlap_or_pace/);
 assert.deepEqual(verifyPriorFeeAwareLanes(Date.parse(p.finishedAt)+535),p);
});
function fixtures(m,{empty=false,overrides={aero_usdc_volatile:31,aero_weth_volatile:420,weth_usdc_volatile:300},wrongFee=false}={}){
 const archive=n=>JSON.parse(gunzipSync(readFileSync(new URL('../../docs/evidence/'+n,import.meta.url))));
 const prior=archive('base-2026-12-31-aero-token-pool-identity-result.json.gz'),stage=archive('base-2026-12-31-aero-basic-identity-stage-b-result.json.gz');
 const header=prior.journal.find(r=>r.role==='pre_header').result;
 const word=v=>typeof v==='string'&&/^0x[0-9a-f]{40}$/i.test(v)?v.slice(2).padStart(64,'0'):BigInt(v).toString(16).padStart(64,'0');
 const words=(...v)=>'0x'+v.map(word).join('');
 const scale=t=>10n**BigInt(m.tokens.find(x=>x.address===t).decimals);
 const reserves=p=>[empty?0n:scale(p.token0)*1000000n,empty?0n:scale(p.token1)*1000000n];
 return q=>{
  const s=m.fixedPreQuoteRequests[q.id-1];
  if(q.method==='eth_getBlockByNumber')return header;
  if(s){
   const p=m.pools.find(x=>x.poolId===s.poolId);
   if(s.role==='chain')return '0x2105';
   if(s.role.startsWith('code_'))return stage.journal.find(j=>j.id===m.dependencies.find(x=>x.address===q.params[0]).priorReceiptId).result;
   if(s.role.startsWith('config_'))return words(m.expectedFactoryConfig[s.fn]);
   if(s.role==='metaquoter_registry')return words(m.contracts.registry);
   if(s.role==='control_code')return p.expectedClone;
   if(s.role==='control_lookup')return words(p.address);
   if(s.role==='control_membership')return words(true);
   if(s.role==='control_factory'||s.role==='registry_membership')return words(p.factoryAddress);
   if(s.role==='control_token0')return words(p.token0);
   if(s.role==='control_token1')return words(p.token1);
   if(s.role==='control_pool_type')return encodeBytes32String('V2_VOLATILE');
   if(s.role==='raw_override')return words(overrides[p.poolId]??0);
   const [r0,r1]=reserves(p);
   if(s.role==='metadata')return words(scale(p.token0),scale(p.token1),r0,r1,p.token0,p.token1);
   if(s.role==='reserves')return words(r0,r1,BigInt(m.head.timestamp)-1n);
   if(s.role==='balance0')return words(r0);
   if(s.role==='balance1')return words(r1);
   assert.fail('unexpected fixture '+s.role);
  }
  const call=AERO_ABI.parseTransaction({data:q.params[0].data}),v=call.args;
  if(call.name==='getBaseFee'||call.name==='getFee'){const p=m.pools.find(x=>x.address===v[0].toLowerCase()),raw=overrides[p.poolId]??0,fee=raw===420?0:raw===0?30:raw;
   return call.name==='getBaseFee'?words(wrongFee?fee+1:fee):words(fee,0,false);}
  const p=m.pools.find(x=>x.address===(call.name==='quoteExactInputSingleV2'?v[0].toLowerCase():q.params[0].to)),token=v[1].toLowerCase(),gross=call.name==='quoteExactInputSingleV2'?v[2]:v[0];
  const [reserve0,reserve1]=reserves(p),tokenInIndex=token===p.token0?0:1,raw=overrides[p.poolId]??0,fee=raw===420?0:raw===0?30:raw;
  return words(volatileInputArithmetic({reserve0,reserve1,tokenInIndex,grossInput:gross,feeBps:BigInt(fee)}).formulaOutputUnits);
 };
}
test('full 119 origin mixed 31/420/300 override mock: exact independent contextual fee/quote reconstruction',async()=>{
 const m=buildManifest(),c=clock(),calls=[],fixture=fixtures(m);
 const rpc=mockTransport(endpoint,m,{now:c.now,fetcher:async(_u,o)=>{const q=JSON.parse(o.body);calls.push(q);return frame(q,fixture(q));}});
 const a=await observe(rpc,{m,approvedSHA:sha(bytes(m)),fixture:true,now:c.now,wait:c.wait});
 assert.equal(a.sourceType,'synthetic_transport_fixture');assert.equal(a.failure,null,JSON.stringify(a.failure));assert.equal(a.requests,119);assert.equal(calls.length,119);assert.deepEqual(calls,a.journal.map(wire));
 assert.equal(calls.filter(q=>q.method==='eth_call').length>=72,true);
 c.advance(545);await assert.rejects(rpc({...calls.at(-1),id:120}),/fixed_scope_refused/);assert.equal(calls.length,119);
});
test('empty reserve mock remains unavailable: 46 prequote plus terminal header only, zero quote calls',async()=>{
 const m=buildManifest(),c=clock(),calls=[],fixture=fixtures(m,{empty:true});
 const rpc=mockTransport(endpoint,m,{now:c.now,fetcher:async(_u,o)=>{const q=JSON.parse(o.body);calls.push(q);return frame(q,fixture(q));}});
 const a=await observe(rpc,{m,approvedSHA:sha(bytes(m)),fixture:true,now:c.now,wait:c.wait});
 assert.equal(a.failure,null,JSON.stringify(a.failure));assert.equal(a.requests,47);assert.equal(calls.length,47);assert.equal(calls.at(-1).method,'eth_getBlockByNumber');
});

test('invalid 301 override is retained but stops before next origin; 0 default mapping remains supported',async()=>{
 const m=buildManifest(),c=clock(),calls=[],fixture=fixtures(m,{overrides:{aero_usdc_volatile:301}});
 const rpc=mockTransport(endpoint,m,{now:c.now,fetcher:async(_u,o)=>{const q=JSON.parse(o.body);calls.push(q);return frame(q,fixture(q));}});
 const a=await observe(rpc,{m,approvedSHA:sha(bytes(m)),fixture:true,now:c.now,wait:c.wait});
 assert.ok(a.failure);assert.equal(a.requests,44);assert.equal(calls.length,44);assert.equal(a.journal.at(-1).role,'raw_override');
 assert.equal(BigInt(a.journal.at(-1).result),301n);
 c.advance(535);await assert.rejects(rpc(wire(m.fixedPreQuoteRequests[44])),/fixed_scope_refused/);assert.equal(calls.length,44);
 const z=clock(),f=fixtures(m,{overrides:{aero_usdc_volatile:0,aero_weth_volatile:0,weth_usdc_volatile:0}});let n=0;
 const rx=mockTransport(endpoint,m,{now:z.now,fetcher:async(_u,o)=>{const q=JSON.parse(o.body);n++;return frame(q,f(q));}});
 const b=await observe(rx,{m,approvedSHA:sha(bytes(m)),fixture:true,now:z.now,wait:z.wait});assert.equal(b.failure,null);assert.equal(n,119);
});
test('first mismatched contextual fee retains exact contradiction and stops dynamic lane',async()=>{
 const m=buildManifest(),c=clock(),calls=[],fixture=fixtures(m,{wrongFee:true});
 const rpc=mockTransport(endpoint,m,{now:c.now,fetcher:async(_u,o)=>{const q=JSON.parse(o.body);calls.push(q);return frame(q,fixture(q));}});
 const a=await observe(rpc,{m,approvedSHA:sha(bytes(m)),fixture:true,now:c.now,wait:c.wait});
 assert.equal(a.failure.reason,'fee_context_mismatch');assert.equal(a.requests,47);assert.equal(a.journal.at(-1).role,'base_fee');assert.equal(BigInt(a.journal.at(-1).result),32n);
 c.advance(535);await assert.rejects(rpc({...calls.at(-1),id:48}),/fixed_scope_refused/);assert.equal(calls.length,47);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {gzipSync,gunzipSync} from 'node:zlib';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {V4_QUOTER_ABI} from '../v4-quote-study.mjs';
import {expectedOuterLiquidityRevert} from '../v4-quote-study-observation.mjs';
import {buildManifest,observe,bytes,sha,journalBytes,START,END} from '../v4-published-cycle-quotes.mjs';
import {mockTransport,readVerifiedEvidence,validateQuoteScope,verifyPrecedingQuoteCycle} from '../v4-published-cycle-quotes-runner.mjs';
const endpoint='https://base-mainnet.g.alchemy.com/v2/fixture-v4-cycle-quotes-only';
const clock=(start=Date.parse(START)+1000)=>{let t=start;return {now:()=>t,wait:async ms=>{t+=ms},advance:ms=>{t+=ms}}};
const wire=s=>({jsonrpc:'2.0',id:s.id,method:s.method,params:s.params});
const frame=(q,result)=>new Response(JSON.stringify({jsonrpc:'2.0',id:q.id,result}));
const script=fileURLToPath(new URL('../v4-published-cycle-quotes-runner.mjs',import.meta.url));
const setup=({fetcher,now}={})=>{
 const m=buildManifest(),c=clock(),calls=[];
 const f=fetcher||((_,o)=>{const q=JSON.parse(o.body);calls.push(q);return Promise.resolve(frame(q,'0x2105'));});
 return {m,c,calls,rpc:mockTransport(endpoint,m,{fetcher:f,now:now||c.now}),q:wire({id:1,...m.preGates[0]})};
};
const prior=name=>JSON.parse(gunzipSync(readFileSync(new URL('../../docs/evidence/'+name,import.meta.url))));
const word=n=>BigInt(n).toString(16).padStart(64,'0');
const MANAGER_WORD='0x'+'0'.repeat(24)+'498581ff718922c3f8e6a244956af099b2652b2b';
function fixtures(m,{skipFirst=false,badFirst=false}={}){
 const state=prior('base-2026-12-31-v4-published-cycle-state-result.json.gz'),id=prior('base-2026-12-31-v4-quoter-identity-result.json.gz');
 const headers=new Map(state.journal.filter(r=>r.method==='eth_getBlockByNumber').map(r=>[r.params[0],r.result]));
 const code=id.journal.find(r=>r.role==='quoter_code').result;
 let quotes=0;
 return q=>{
  if(q.method==='eth_chainId')return frame(q,'0x2105');
  if(q.method==='eth_getBlockByNumber')return frame(q,headers.get(q.params[0]));
  if(q.method==='eth_getCode')return frame(q,code);
  if(q.params[0].data==='0xdc4c90d3')return frame(q,MANAGER_WORD);
  const v=V4_QUOTER_ABI.decodeFunctionData('quoteExactInputSingle',q.params[0].data)[0];quotes++;
  if(skipFirst&&quotes===1)return new Response(JSON.stringify({jsonrpc:'2.0',id:q.id,error:{code:3,message:'execution reverted',data:expectedOuterLiquidityRevert('0x96d4b53a38337a5733179751781178a2613306063c511b78cd02684739288c0a')}}));
  if(badFirst&&quotes===1)return frame(q,'0x'+word(10n**18n+1n)+word(10000));
  // Synthetic arbitrary bounded nominal outputs; never historical quotes.
  const out=v[0][0].toLowerCase()==='0x'+'0'.repeat(40)&&v[1]===false?1000000000000000n:10000n;
  // Third leg USDT→USDC has nonzero first currency; leg2 ETH→USDT is true.
  return frame(q,'0x'+word(out)+word(10000));
 };
}
test('fixed seven pre gates, twelve exact size/head rows and three hookless keys',()=>{
 const m=buildManifest();assert.equal(m.preGates.length,7);assert.equal(m.postGates.length,2);assert.equal(m.rows.length,12);assert.equal(m.limits.maxOriginReads,45);assert.equal(m.startUtc,START);assert.equal(m.endUtc,END);assert.equal(validateQuoteScope(m),true);
 assert.deepEqual(m.rows.slice(0,6).map(r=>r.principalUnits),['25000','50000','122875','250000','500000','1000000']);
 for(const edit of [x=>x.rows[0].principalUnits='1',x=>x.keys[0].hooks='0x'+'1'.repeat(40),x=>x.preGates[3].params[0]='0x'+'1'.repeat(40)]){const bad=structuredClone(m);edit(bad);assert.equal(validateQuoteScope(bad),false);}
});
test('manifest and dedicated endpoint; arbitrary caller request rejected before origin',async()=>{
 const m=buildManifest(),fetcher=()=>assert.fail('origin called');
 for(const u of ['http://base-mainnet.g.alchemy.com/v2/key','https://mainnet.base.org','https://base-mainnet.g.alchemy.com/v2/key?x=y','https://base-mainnet.g.alchemy.com:443/v2/key'])assert.throws(()=>mockTransport(u,m,{fetcher}),/dedicated_endpoint_required/);
 const bad=structuredClone(m);bad.preGates[0].method='eth_sendRawTransaction';assert.throws(()=>mockTransport(endpoint,bad,{fetcher}),/transport_manifest_changed/);
 const x=setup();Object.defineProperty(x.q,'toJSON',{value:()=>({method:'eth_sendRawTransaction',params:['not sent']})});await x.rpc(x.q);assert.deepEqual(x.calls,[wire({id:1,...m.preGates[0]})]);x.c.advance(545);
 await assert.rejects(x.rpc({jsonrpc:'2.0',id:2,method:'eth_call',params:[]}),/fixed_scope_refused/);assert.equal(x.calls.length,1);
});
test('deadline, pace, preflight and escaped credential/provider caps',async()=>{
 for(const start of [Date.parse(START)-1,Date.parse(END)]){const c=clock(start),{rpc,q}=setup({now:c.now,fetcher:()=>assert.fail('outside window')});await assert.rejects(rpc(q),/start_window_closed/);}
 const x=setup();await x.rpc(x.q);x.c.advance(534);await assert.rejects(x.rpc(wire({id:2,...x.m.preGates[1]})),/transport_time_budget/);
 let n=0;const {rpc,q}=setup({now:()=>Date.parse(START)+1000+(++n===1?0:12000),fetcher:()=>assert.fail('preflight expired')});await assert.rejects(rpc(q),/transport_time_budget/);
 const key='fixture-v4-cycle-quotes-only',escaped=[...key].map(x=>'\\u'+x.charCodeAt(0).toString(16).padStart(4,'0')).join('');
 for(const [raw,reason] of [[()=>new Response('{"jsonrpc":"2.0","id":1,"result":"'+escaped+'"}'),'credential_echo_refused'],[()=>new Response('x'.repeat(600001)),'response_too_large'],[()=>new Response('unavailable',{status:429}),'http_429']]){
  let i=0;const {rpc,q}=setup({fetcher:async()=>{i++;return raw()}});await assert.rejects(rpc(q),e=>{assert.equal(e.safeCode,reason);assert.ok(!String(e.message).includes(key));return true});await assert.rejects(rpc(q),/fixed_scope_refused/);assert.equal(i,1);
 }
});
test('full 45 mocked origins and exact wrapped-liquidity skip 43, independent dynamic amounts',async()=>{
 for(const skipFirst of [false,true]){
  const m=buildManifest(),c=clock(),calls=[],fixture=fixtures(m,{skipFirst});
  const rpc=mockTransport(endpoint,m,{now:c.now,fetcher:async(_u,o)=>{const q=JSON.parse(o.body);calls.push(q);return fixture(q);}});
  const a=await observe(rpc,{m,approvedSHA:sha(bytes(m)),now:c.now,wait:c.wait,fixture:true});assert.equal(a.sourceType,'synthetic_transport_fixture');assert.equal(a.failure,null,JSON.stringify(a.failure));assert.equal(a.requests,skipFirst?43:45);assert.deepEqual(calls,a.journal.map(wire));
  const dir=mkdtempSync(join(tmpdir(),'v4-cycle-quotes-mock-'));
  try{const rb=bytes(a),jb=journalBytes(a.journal),rg=gzipSync(rb),jg=gzipSync(jb),rp=join(dir,'result.gz'),jp=join(dir,'journal.gz');writeFileSync(rp,rg);writeFileSync(jp,jg);assert.deepEqual(readVerifiedEvidence(rp,sha(rg),sha(rb),jp,sha(jg),sha(jb)),a);assert.throws(()=>readVerifiedEvidence(rp,'0'.repeat(64),sha(rb),jp,sha(jg),sha(jb)),/gzip_digest/);}finally{rmSync(dir,{recursive:true,force:true});}
 }
});
test('bad first nominal output cannot authorize second leg or another row',async()=>{
 const m=buildManifest(),c=clock(),calls=[],fixture=fixtures(m,{badFirst:true});
 const rpc=mockTransport(endpoint,m,{now:c.now,fetcher:async(_u,o)=>{const q=JSON.parse(o.body);calls.push(q);return fixture(q);}});
 const a=await observe(rpc,{m,approvedSHA:sha(bytes(m)),now:c.now,wait:c.wait,fixture:true});assert.ok(a.failure);assert.equal(a.requests,8);assert.equal(calls.length,8);
});
test('offline manifest and exact preceding actual state43 terminal replay',()=>{
 const r=spawnSync(process.execPath,[script,'--manifest'],{env:{},timeout:20000});assert.equal(r.status,0,r.stderr.toString());assert.ok(r.stdout.equals(bytes(buildManifest())));
 const a=prior('base-2026-12-31-v4-published-cycle-state-result.json.gz');assert.throws(()=>verifyPrecedingQuoteCycle(Date.parse(a.finishedAt)+534),/state_overlap_or_pace/);
 const p=verifyPrecedingQuoteCycle(Date.parse(a.finishedAt)+535);assert.equal(p.publishedCycleStateRequests,43);assert.equal(p.finishedAt,a.finishedAt);
});

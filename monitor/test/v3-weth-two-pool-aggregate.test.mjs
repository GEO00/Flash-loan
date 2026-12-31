import test from 'node:test';import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';import {gunzipSync} from 'node:zlib';import {Interface} from 'ethers';
import {collectFixture,declaration,requestPlan,replayEvidence} from '../v3-weth-two-pool-aggregate.mjs';
const D=declaration(),plan=requestPlan(),head=D.head.hash;
const dir=new URL('../../docs/evidence/',import.meta.url);
const journals=['v3-dual-state-state','v3-fee500-state-state','v3-multipool-state-state','v3-12pool-direct','v3-temporal-spot-aggregate'].flatMap(n=>gunzipSync(readFileSync(new URL('base-2026-12-31-'+n+'-journal.jsonl.gz',dir))).toString('utf8').trim().split('\n').map(JSON.parse));
const abi=new Interface(['function multicall((address target,uint256 gasLimit,bytes callData)[] calls) returns(uint256 blockNumber,(bool success,uint256 gasUsed,bytes returnData)[] returnData)']);
const rawCall=(target,data)=>journals.find(r=>r.method==='eth_call'&&r.params?.[1]===head&&r.params[0]?.to?.toLowerCase()===target.toLowerCase()&&r.params[0]?.data===data)?.result;
const code=(address)=>journals.find(r=>r.method==='eth_getCode'&&r.params?.[1]===head&&r.params[0]?.toLowerCase()===address.toLowerCase())?.result;
const header=journals.find(r=>r.method==='eth_getBlockByNumber'&&r.result?.hash===head).result;
function responses(){
 return plan.map(s=>{
  if(s.role==='chain')return '0x2105';
  if(['pre_header','post_header'].includes(s.role))return header;
  if(s.role==='runtime')return code(s.address);
  const [children]=abi.decodeFunctionData('multicall',s.params[0].data);
  // Fabricated aggregate wrapper around genuine independent archived serial bytes;
  // only tests collector plumbing, NOT actual provider aggregate observations.
  const values=children.map(c=>[true,1000n,rawCall(c.target,c.callData)]);
  assert.ok(values.every(r=>typeof r[2]==='string'));
  return abi.encodeFunctionResult('multicall',[BigInt(D.head.number),values]);
 });
}
async function fixture(mutator=()=>{}){
 let time=Date.parse('2026-01-01T00:00:00Z'),calls=0;
 const rs=responses();mutator(rs);
 const result=await collectFixture(async req=>{assert.deepEqual({method:req.method,params:req.params},{method:plan[calls].method,params:plan[calls].params});const r=rs[calls++];if(r instanceof Error)throw r;return r;},{now:()=>time,mono:()=>time,wait:async n=>{time+=n}});
 return {result,calls};
}
test('exact archived 20+12 getter bytes and four route rows via labelled fixture',async()=>{
 const {result:a,calls}=await fixture();
 assert.equal(a.status,'observed',JSON.stringify(a.failure));assert.equal(calls,10);
 assert.equal(a.sourceType,'synthetic_transport_fixture');assert.deepEqual(a.coverage,{plannedOrigins:10,validatedRuntime:5,plannedChildren:32,rawChildrenMatched:32,exactRows:4,exactLegs:8});
 assert.equal(a.currentVerified,false);assert.equal(a.executable,false);assert.equal(a.candidateEligible,false);
 assert.ok(a.routeRows.every(r=>BigInt(r.grossUsdcUnits)<0n&&r.estimatedNetUsdcUnits===null&&r.executable===false));
 assert.deepEqual(await replayEvidence(a),a.coverage);
});
test('changed exact runtime aborts before aggregate',async()=>{const {result:a,calls}=await fixture(r=>r[2]='0x12');assert.equal(calls,3);assert.equal(a.status,'partial_or_unavailable');assert.deepEqual(a.failure,{reason:'runtime_byte_mismatch'});assert.deepEqual(a.routeRows,[]);});
test('wrong block or noncanonical source header aborts before runtime',async()=>{const {result:a,calls}=await fixture(r=>r[1]={...r[1],gasUsed:'0x1'});assert.equal(calls,2);assert.equal(a.failure.reason,'canonical_header_mismatch');});
test('failed aggregate child, differing raw byte or block number abort before phase B',async()=>{
 for(const mutate of [(r)=>{r[0][0]=false},(r)=>{r[0][2]='0x12'},()=>{}]){
  const {result:a,calls}=await fixture(rs=>{const [n,returned]=abi.decodeFunctionResult('multicall',rs[7]);const values=returned.map(x=>Array.from(x));mutate(values);rs[7]=abi.encodeFunctionResult('multicall',[values[0][0]===true&&values[0][2]!=='0x12'?n+1n:n,values]);});
  assert.equal(calls,8);assert.equal(a.status,'partial_or_unavailable');assert.deepEqual(a.routeRows,[]);
 }
});
test('post-header mismatch withholds projections even after 32 matched bytes',async()=>{const {result:a,calls}=await fixture(r=>r[9]={...r[9],gasUsed:'0x1'});assert.equal(calls,10);assert.equal(a.coverage.rawChildrenMatched,32);assert.equal(a.canonicalRecheckMatched,false);assert.deepEqual(a.routeRows,[]);assert.deepEqual(a.snapshots,[]);});
test('transport failure stops without retry, replay rejects journal and projection mutation',async()=>{
 const {result:a,calls}=await fixture(r=>r[8]=Object.assign(Error('test'),{safeCode:'http_429'}));assert.equal(calls,9);assert.equal(a.failure.reason,'http_429');assert.equal(a.coverage.rawChildrenMatched,20);assert.deepEqual(await replayEvidence(a),a.coverage);
 const b=structuredClone(a);b.journal[1].params[0]='latest';await assert.rejects(()=>replayEvidence(b),/replay_mismatch/);
 const c=structuredClone(a);c.coverage.exactRows=4;await assert.rejects(()=>replayEvidence(c),/replay_mismatch/);
});

test('exported declaration and plan copies cannot mutate fixed scope',()=>{
 const before=declaration(),d=declaration(),p=requestPlan();
 d.head.hash='0x0';d.bounds.maxReads=999;d.requests[1].params[0]='latest';d.pools[0]='0x0';p[2].params[0]='0x0';
 assert.deepEqual(declaration(),before);assert.deepEqual(requestPlan(),before.requests);
});
import {fixtureTransport,fixtureExclusiveLock} from '../v3-weth-two-pool-aggregate.mjs';
import {mkdtempSync,rmSync,existsSync,unlinkSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';import {join} from 'node:path';
const endpoint='https://base-mainnet.g.alchemy.com/v2/fixture_NoNetwork_123';
const request=i=>{const s=plan[i];return {jsonrpc:'2.0',id:i+1,method:s.method,params:s.params};};
const windowTime=Date.parse(D.startUtc);
test('exclusive lock is create-only, release cannot unlink replacement inode',()=>{
 const dir=mkdtempSync(join(tmpdir(),'motus-aggregate-test-')),path=join(dir,'fixture-market-read-exclusive.lock');
 try{
  const release=fixtureExclusiveLock(path);assert.ok(existsSync(path));assert.throws(()=>fixtureExclusiveLock(path),/EEXIST/);
  unlinkSync(path);writeFileSync(path,'new writer',{flag:'wx'});release();assert.ok(existsSync(path));assert.equal(readFileSync(path,'utf8'),'new writer');
  unlinkSync(path);const release2=fixtureExclusiveLock(path);release2();assert.equal(existsSync(path),false);
 }finally{rmSync(dir,{recursive:true,force:true});}
});
test('transport refuses out-of-window, wrong method/key or exact-schedule mismatch without any fetch',async()=>{
 let calls=0;const fetcher=async()=>{calls++;throw Error('should_not_fetch');};
 for(const [now,req] of [[()=>windowTime-1,request(0)],[()=>Date.parse(D.endUtc),request(0)],[()=>windowTime,{...request(0),method:'eth_sendRawTransaction'}],[()=>windowTime,{...request(0),extra:1}],[()=>windowTime,request(1)]]){
  const rpc=fixtureTransport(endpoint,{fetcher,now});await assert.rejects(()=>rpc(req),/start_window_closed|fixed_scope_refused/);
  await assert.rejects(()=>rpc(request(0)),/fixed_scope_refused/);
 }
 assert.equal(calls,0);
});
test('transport wire plan is exact, no retries and hard inter-read pace',async()=>{
 let time=windowTime,calls=0;
 const rpc=fixtureTransport(endpoint,{now:()=>time,fetcher:async(_,options)=>{
  assert.equal(options.redirect,'error');assert.deepEqual(JSON.parse(options.body),request(calls));
  calls++;return new Response(JSON.stringify({jsonrpc:'2.0',id:calls,result:'0x2105'}));
 }});
 assert.equal(await rpc(request(0)),'0x2105');
 time+=1189;await assert.rejects(()=>rpc(request(1)),/transport_time_budget/);
 time+=2000;await assert.rejects(()=>rpc(request(1)),/fixed_scope_refused/);assert.equal(calls,1);
});
test('transport suppresses credential echo, provider error, and 429',async()=>{
 const examples=[
  [new Response('{"jsonrpc":"2.0","id":1,"result":"fixture_NoNetwork_\\u0031\\u0032\\u0033"}'),/credential_echo_refused/],
  [new Response(JSON.stringify({jsonrpc:'2.0',id:1,error:{code:-1,message:'opaque'}})),/provider_rpc_error/],
  [new Response('untrusted',{status:429}),/http_429/]
 ];
 for(const [response,expected] of examples){let calls=0;const rpc=fixtureTransport(endpoint,{now:()=>windowTime,fetcher:async()=>{calls++;return response;}});await assert.rejects(()=>rpc(request(0)),expected);await assert.rejects(()=>rpc(request(0)),/fixed_scope_refused/);assert.equal(calls,1);}
});

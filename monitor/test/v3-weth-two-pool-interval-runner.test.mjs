import test from 'node:test';import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdtempSync,rmSync,unlinkSync,existsSync} from 'node:fs';import {gunzipSync} from 'node:zlib';import {createHash} from 'node:crypto';
import {tmpdir} from 'node:os';import {join} from 'node:path';import {Interface} from 'ethers';
import {manifest,collectFixture,replayEvidence,readVerifiedActual,fixtureTransport,fixtureExclusiveLock} from '../v3-weth-two-pool-interval-runner.mjs';
const dir=new URL('../../docs/evidence/',import.meta.url),old=JSON.parse(gunzipSync(readFileSync(new URL('base-2026-12-31-v3-weth-two-pool-aggregate-result.json.gz',dir))));
const D=manifest(),plan=D.requests,nowStart=Date.parse(D.startUtc),endpoint='https://base-mainnet.g.alchemy.com/v2/fixture_NoNetwork_1975';
const sha=b=>createHash('sha256').update(b).digest('hex');
const ABI=new Interface(['function multicall((address target,uint256 gasLimit,bytes callData)[] calls) returns(uint256 blockNumber,(bool success,uint256 gasUsed,bytes returnData)[] returnData)']);
const req=i=>{const {id,method,params}=plan[i];return {jsonrpc:'2.0',id,method,params};};
function responses(){
 // Offline wrapper from prior partial actual raw bytes, plus repeated historic
 // pre-header. This is NOT real corrected aggregate/provider acquisition.
 const [n,returns]=ABI.decodeFunctionResult('multicall',old.journal[8].result),r=old.journal.map(x=>structuredClone(x.result));
 r[8]=ABI.encodeFunctionResult('multicall',[n,[2,3,4,5,8].map(i=>Array.from(returns[i]))]);r.push(r[1]);return r;
}
async function fixture(mutate=()=>{}){
 const r=responses();mutate(r);let i=0,t=nowStart;
 const a=await collectFixture(async q=>{assert.deepEqual(q,req(i));const v=r[i++];if(v instanceof Error)throw v;return v;},{now:()=>t,mono:()=>t,wait:async ms=>{t+=ms;}});
 return {a,i};
}
test('frozen corrected manifest window, immutable clones and exact limited origin plan',()=>{
 assert.equal(D.startUtc,'2026-12-31T23:10:00.000Z');assert.equal(D.endUtc,'2026-12-31T23:40:00.000Z');assert.equal(D.limits.maxOrigins,10);assert.deepEqual(D.phaseCounts,[20,5]);
 assert.equal(D.previousAttempt.status,'partial_or_unavailable');const mutated=manifest();mutated.requests[0].method='eth_sendRawTransaction';assert.equal(manifest().requests[0].method,'eth_chainId');
});
test('fixture full path shows 25 children and 4 exact rows but remains explicitly fixture',async()=>{
 const {a,i}=await fixture();assert.equal(i,10);assert.equal(a.sourceType,'synthetic_transport_fixture');assert.equal(a.status,'observed_historical_corrected_interval_only',JSON.stringify(a.failure));
 assert.deepEqual(a.coverage,{plannedOrigins:10,validatedRuntime:5,plannedChildren:25,rawChildrenMatched:25,canonicalRecheckMatched:true,exactRows:4,exactLegs:8});assert.equal(a.executable,false);assert.equal(a.candidateEligible,false);assert.equal(a.projection.providerProvenanceEstablished,false);
 assert.equal((await replayEvidence(a)).coverage.exactRows,4);
 await assert.rejects(()=>replayEvidence(a,a.journal,{actualOnly:true}),/archive_scope_mismatch/);
 const tmp=mkdtempSync(join(tmpdir(),'interval-fixture-'));try{const r=join(tmp,'r.json'),j=join(tmp,'j.jsonl'),raw=JSON.stringify(a,null,2)+'\n',lines=a.journal.map(x=>JSON.stringify(x)).join('\n')+'\n';writeFileSync(r,raw);writeFileSync(j,lines);await assert.rejects(()=>readVerifiedActual(r,sha(raw),j,sha(lines)),/archive_scope_mismatch/);}finally{rmSync(tmp,{recursive:true,force:true});}
});
test('bad child exact raw bytes terminate before post-header and no projected rows',async()=>{
 const {a,i}=await fixture(r=>{const [n,rr]=ABI.decodeFunctionResult('multicall',r[8]);const v=rr.map(x=>Array.from(x));v[4][2]='0x12';r[8]=ABI.encodeFunctionResult('multicall',[n,v]);});
 assert.equal(i,9);assert.equal(a.failure.reason,'aggregate_child_mismatch');assert.equal(a.coverage.rawChildrenMatched,20);assert.equal(a.coverage.canonicalRecheckMatched,false);assert.equal(a.projection,null);assert.ok(a.journal[8].result);await replayEvidence(a);
});
test('bad header and transport error cannot expose projections, journal mutation refused',async()=>{
 const bad=await fixture(r=>r[9]={...r[9],gasUsed:'0x1'});assert.equal(bad.i,10);assert.equal(bad.a.failure.reason,'canonical_header_mismatch');assert.equal(bad.a.projection,null);assert.equal(bad.a.coverage.rawChildrenMatched,25);
 const failed=await fixture(r=>r[7]=Object.assign(Error('provider'),{safeCode:'http_429'}));assert.equal(failed.i,8);assert.equal(failed.a.failure.reason,'http_429');assert.equal(failed.a.projection,null);assert.equal(failed.a.journal[7].result,undefined);await replayEvidence(failed.a);
 const mutated=structuredClone(failed.a);mutated.journal[1].params[0]='latest';await assert.rejects(()=>replayEvidence(mutated),/archive_replay_mismatch/);
});
test('window and exact schedule enforced before mocked origin, no retries or extras',async()=>{
 let calls=0;const fetcher=async()=>{calls++;throw Error('no fetch');};
 for(const [time,r] of [[nowStart-1,req(0)],[Date.parse(D.endUtc),req(0)],[nowStart,req(1)],[nowStart,{...req(0),method:'eth_sendRawTransaction'}],[nowStart,{...req(0),extra:'x'}]]){
  const rpc=fixtureTransport(endpoint,{now:()=>time,fetcher});await assert.rejects(()=>rpc(r),/start_window_closed|fixed_scope_refused/);await assert.rejects(()=>rpc(req(0)),/fixed_scope_refused/);
 }
 assert.equal(calls,0);
});
test('transport canonical body, pace, escaped credential and invalid prior proof',async()=>{
 let t=nowStart,calls=0;const rpc=fixtureTransport(endpoint,{now:()=>t,fetcher:async(_,o)=>{assert.equal(o.redirect,'error');assert.deepEqual(JSON.parse(o.body),req(calls));calls++;return new Response(JSON.stringify({jsonrpc:'2.0',id:calls,result:'0x2105'}));}});
 assert.equal(await rpc(req(0)),'0x2105');t+=1189;await assert.rejects(()=>rpc(req(1)),/transport_time_budget/);assert.equal(calls,1);
 const echo=fixtureTransport(endpoint,{now:()=>nowStart,fetcher:async()=>new Response('{"jsonrpc":"2.0","id":1,"result":"fixture_NoNetwork_\\u0031\\u0039\\u0037\\u0035"}')});
 await assert.rejects(()=>echo(req(0)),/credential_echo_refused/);
 let x=nowStart,c=0;const invalid=fixtureTransport(endpoint,{now:()=>x,fetcher:async()=>{c++;return new Response(JSON.stringify({jsonrpc:'2.0',id:1,result:'0x1'}));}});
 assert.equal(await invalid(req(0)),'0x1');x+=1200;await assert.rejects(()=>invalid(req(1)),/fixed_scope_refused/);assert.equal(c,1);
});
test('exclusive lock holds and never deletes replacement inode',()=>{
 const dir=mkdtempSync(join(tmpdir(),'interval-lock-')),p=join(dir,'fixture-market-read-exclusive.lock');try{const release=fixtureExclusiveLock(p);assert.throws(()=>fixtureExclusiveLock(p),/EEXIST/);unlinkSync(p);writeFileSync(p,'replacement',{flag:'wx'});release();assert.ok(existsSync(p));assert.equal(readFileSync(p,'utf8'),'replacement');unlinkSync(p);const next=fixtureExclusiveLock(p);next();assert.equal(existsSync(p),false);}finally{rmSync(dir,{recursive:true,force:true});}
});

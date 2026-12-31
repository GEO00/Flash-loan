import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {Interface} from 'ethers';
import {createWethShadowCoordinator,shadowDeclaration} from '../v3-weth-shadow-coordinator.mjs';
import {readArchive} from '../v3-shock-stream.mjs';
const root=new URL('../../docs/evidence/',import.meta.url),SHOCK='9b1645f4d579440614d7c0fc5f64c198ccd9f660b61e718bd8c590a92ff0191c';
const A=readArchive(new URL('base-2026-12-31-v3-shock-stream-result.json.gz',root),SHOCK),D=shadowDeclaration(),pools=D.scope.pools;
const h0=A.projection.headers.find(r=>r.afterBothAcknowledged&&!r.duplicate),heads=A.projection.headers.filter(r=>r.afterBothAcknowledged&&!r.duplicate);
const events=A.projection.logs.filter(r=>r.afterBothAcknowledged&&!r.duplicate&&pools.includes(r.address)&&r.kind==='Swap');
const init=(startedWallMs)=>{const c=createWethShadowCoordinator({startedWallMs});assert.deepEqual(c.start(0),{jsonrpc:'2.0',id:1,method:'eth_chainId',params:[]});c.controlAck('chain','0x2105',1);const r=c.subscriptions(2);assert.deepEqual(r.map(x=>x.method),['eth_subscribe','eth_subscribe']);assert.deepEqual(r[1].params,['logs',{address:pools}]);c.controlAck('heads','0xaa',3);c.controlAck('logs','0xbb',4);return c};
const archiveReplay=(c,{unavailable=false}={})=>{
 const journal=A.journal.filter(r=>r.direction==='receive'),sidHead=JSON.parse(journal.find(r=>JSON.parse(r.raw).id===2).raw).result,sidLog=JSON.parse(journal.find(r=>JSON.parse(r.raw).id===3).raw).result;
 for(const j of journal){const m=JSON.parse(j.raw);if(m.method!=='eth_subscription')continue;const l=m.params.result;if(m.params.subscription===sidHead){c.ingestHead(l,j.elapsedMs);}else if(m.params.subscription===sidLog&&pools.includes(l.address.toLowerCase())){c.ingestLog(l,j.elapsedMs);}else continue;if(unavailable&&c.state().activeSlot!==null)c.unavailable(j.elapsedMs);if(c.state().reason)break;}
 return c.state();
};
test('pinned actual broader shock stream filtered to these two pools; no acquisition or timing result',()=>{
 const c=init(Date.parse(A.startedAt));const s=archiveReplay(c,{unavailable:true});assert.equal(s.reason,null);assert.deepEqual(s.attempts.map(x=>x.head.number),['77511942','77511951','77511959']);assert.equal(s.attempts.length,3);assert.ok(s.attempts.every(x=>x.origins===0&&x.status==='withheld'&&x.reason==='no_acquisition_in_offline_replay'));assert.equal(s.origins,3);assert.equal(s.currentVerified,false);assert.equal(s.executable,false);assert.equal(c.teardown(A.captureDurationMs).length,2);assert.equal(c.state().origins,5);assert.deepEqual(c.teardown(A.captureDurationMs),[]);
});
test('busy matches retained, never queued or used as replacement',()=>{
 const c=init(Date.parse(A.startedAt));const s=archiveReplay(c);assert.equal(s.reason,null);assert.equal(s.attempts.length,1);assert.equal(s.activeSlot,1);assert.equal(s.observations[0].disposition,'selected');assert.ok(s.observations.slice(1).every(x=>x.disposition==='busy_skipped'||x.disposition==='deadline_skipped'));const before=s.origins;assert.deepEqual(c.nextReads(A.captureDurationMs),[]);assert.equal(c.state().origins,before);assert.equal(c.state().attempts[0].reason,'stale_before_origin');
});
test('log before header waits and cannot cause lookahead; delayed older head consumes stale slot',()=>{
 const e=events[0],h=heads.find(x=>x.head.hash===e.blockHash),next=heads.find(x=>BigInt(x.head.number)===BigInt(h.head.number)+1n),c=init(h.head.timestampSeconds*1000);c.ingestLog(e.rawLog,10);assert.equal(c.state().attempts.length,0);c.ingestHead(h.rawHeader,12);assert.equal(c.state().attempts.length,1);assert.equal(c.state().activeSlot,1);c.unavailable(13);c.ingestHead(next.rawHeader,14);const raw2=structuredClone(e.rawLog);raw2.logIndex='0x'+(BigInt(raw2.logIndex)+1n).toString(16);c.ingestLog(raw2,15);assert.equal(c.state().attempts.at(-1).reason,'stale_at_trigger');assert.equal(c.state().origins,3);
});
test('wrong chain, duplicate conflict, removed and out-of-scope logs fail closed',()=>{
 const c=createWethShadowCoordinator({startedWallMs:Date.now()});c.start(0);c.controlAck('chain','0x1',1);assert.equal(c.state().reason,'chain_ack_invalid');assert.deepEqual(c.subscriptions(2),[]);
 const e=events[0],h=heads.find(x=>x.head.hash===e.blockHash);for(const mutate of [r=>({...r,removed:true}),r=>({...r,address:'0x'+'11'.repeat(20)}),r=>({...r,topics:['0x'+'11'.repeat(32)]})]){const x=init(h.head.timestampSeconds*1000);x.ingestHead(h.rawHeader,10);x.ingestLog(mutate(e.rawLog),11);assert.ok(x.state().reason);assert.deepEqual(x.nextReads(12),[]);}
 const x=init(h.head.timestampSeconds*1000);x.ingestHead(h.rawHeader,5);x.ingestLog(e.rawLog,6);x.ingestLog(e.rawLog,7);assert.equal(x.state().logs,1);const diff={...e.rawLog,transactionHash:'0x'+'12'.repeat(32)};x.ingestLog(diff,8);assert.equal(x.state().reason,'conflicting_duplicate_log');assert.equal(x.teardown(9).length,2);
});
// Fixture-only adapter: aggregate wrappers are constructed from direct archived
// getter responses. The triggering event is fabricated and not chain evidence.
const pre=JSON.parse(readFileSync(new URL('base-2026-12-31-v3-weth-two-pool-aggregate-declaration.json',root)));
const journal=['v3-dual-state-state','v3-fee500-state-state','v3-multipool-state-state','v3-12pool-direct','v3-temporal-spot-aggregate'].flatMap(n=>gunzipSync(readFileSync(new URL('base-2026-12-31-'+n+'-journal.jsonl.gz',root))).toString('utf8').trim().split('\n').map(JSON.parse));
const header=journal.find(r=>r.method==='eth_getBlockByNumber'&&r.result?.hash===pre.head.hash).result;
const abi=new Interface(['function multicall((address target,uint256 gasLimit,bytes callData)[] calls) returns(uint256 blockNumber,(bool success,uint256 gasUsed,bytes returnData)[] returnData)']);
const fixtureLog={...events[0].rawLog,blockHash:pre.head.hash,blockNumber:'0x'+BigInt(pre.head.number).toString(16)};
function fixtureResponse(req){if(req.method==='eth_getCode')return journal.find(r=>r.method==='eth_getCode'&&r.params[1]===pre.head.hash&&r.params[0].toLowerCase()===req.params[0].toLowerCase()).result;if(req.method==='eth_getBlockByNumber')return header;const [children]=abi.decodeFunctionData('multicall',req.params[0].data);return abi.encodeFunctionResult('multicall',[BigInt(pre.head.number),children.map(x=>[true,1000n,journal.find(r=>r.method==='eth_call'&&r.params?.[1]===pre.head.hash&&r.params[0].to.toLowerCase()===x.target.toLowerCase()&&r.params[0].data===x.callData).result])]);}
test('fixture-only six+one+one origins and derived phase B equal archived fixed historical plan',()=>{
 const c=init(pre.head.timestampSeconds*1000);c.ingestHead(header,5);c.ingestLog(fixtureLog,6);const reqs=c.nextReads(7);assert.equal(reqs.length,6);assert.deepEqual(reqs.map(({method,params})=>({method,params})),pre.requests.slice(2,8).map(({method,params})=>({method,params})));assert.deepEqual(c.nextReads(8),[]);for(const r of reqs.reverse())c.response(r.id,fixtureResponse(r),9);const r2=c.nextReads(10)[0];assert.deepEqual({method:r2.method,params:r2.params},{method:pre.requests[8].method,params:pre.requests[8].params});c.response(r2.id,fixtureResponse(r2),11);const r3=c.nextReads(12)[0];assert.deepEqual({method:r3.method,params:r3.params},{method:pre.requests[9].method,params:pre.requests[9].params});c.response(r3.id,fixtureResponse(r3),13);const s=c.state();assert.equal(s.reason,null);assert.equal(s.origins,11);assert.equal(s.attempts[0].status,'same_latest_observed_head_state_only');assert.equal(s.attempts[0].stateSnapshots.length,2);assert.equal(s.attempts[0].reason,'live_amount_profile_not_implemented');assert.deepEqual(s.attempts[0].arithmeticRows,[]);assert.equal(s.executable,false);assert.equal(c.teardown(14).length,2);assert.equal(c.state().origins,13);
});
test('fixture runtime mismatch and malformed response stop without replacement; snapshots withheld',()=>{
 const c=init(pre.head.timestampSeconds*1000);c.ingestHead(header,5);c.ingestLog(fixtureLog,6);const r=c.nextReads(7)[0];c.response(r.id,'0x01',8);assert.equal(c.state().reason,'runtime_mismatch');assert.equal(c.state().attempts[0].stateSnapshots,null);assert.deepEqual(c.nextReads(9),[]);assert.equal(c.teardown(10).length,2);assert.equal(c.state().origins,11);
});
function drive(c,t,finalOffset=0){let rs=c.nextReads(t++);assert.equal(rs.length,6);for(const r of rs)c.response(r.id,fixtureResponse(r),t);const a=c.nextReads(++t)[0];c.response(a.id,fixtureResponse(a),++t);const b=c.nextReads(++t)[0];c.response(b.id,fixtureResponse(b),t+1+finalOffset);return t+2+finalOffset;}
test('fixture final header recheck alone is insufficient if age stale by completion',()=>{
 const c=init(pre.head.timestampSeconds*1000);c.ingestHead(header,5);c.ingestLog(fixtureLog,6);drive(c,7,3500);const a=c.state().attempts[0];assert.equal(a.canonicalRecheckMatched,true);assert.equal(a.reason,'superseded_or_stale_at_completion');assert.equal(a.stateSnapshots,null);assert.equal(a.sameLatestObservedHeadAtReport,false);assert.equal(a.status,'withheld');
});
test('three selected fixture slots exhaust all 24 data origins, fourth distinct event is skipped',()=>{
 const c=init(pre.head.timestampSeconds*1000);c.ingestHead(header,5);let t=6;for(let i=0;i<3;i++){const l={...fixtureLog,logIndex:'0x'+(BigInt(fixtureLog.logIndex)+BigInt(i)).toString(16)};c.ingestLog(l,t++);t=drive(c,t);}
 c.ingestLog({...fixtureLog,logIndex:'0x'+(BigInt(fixtureLog.logIndex)+3n).toString(16)},t++);assert.equal(c.state().attempts.length,3);assert.equal(c.state().observations.at(-1).disposition,'slot_limit_skipped');assert.equal(c.state().origins,27);assert.deepEqual(c.nextReads(t++),[]);assert.equal(c.teardown(t++).length,2);assert.equal(c.state().origins,29);assert.deepEqual(c.teardown(t++),[]);
});
test('fixture altered final header withholds both decoded states even if 32 getter children matched',()=>{
 const c=init(pre.head.timestampSeconds*1000);c.ingestHead(header,5);c.ingestLog(fixtureLog,6);for(const r of c.nextReads(7))c.response(r.id,fixtureResponse(r),8);const a=c.nextReads(9)[0];c.response(a.id,fixtureResponse(a),10);const b=c.nextReads(11)[0];c.response(b.id,{...header,gasUsed:header.gasUsed==='0x1'?'0x2':'0x1'},12);const s=c.state();assert.equal(s.reason,'header_hash_mismatch');assert.equal(s.attempts[0].stateSnapshots,null);assert.equal(s.attempts[0].status,'withheld');assert.deepEqual(c.nextReads(13),[]);assert.equal(c.teardown(14).length,2);
});
test('completed fixture state withheld immediately after transport loss, no stale latest report',()=>{
 const c=init(pre.head.timestampSeconds*1000);c.ingestHead(header,5);c.ingestLog(fixtureLog,6);const t=drive(c,7);assert.equal(c.state().attempts[0].stateSnapshots.length,2);assert.equal(c.state().attempts[0].sameLatestObservedHeadAtReport,true);c.markTransportLost(t);const a=c.state().attempts[0];assert.equal(c.state().reason,'transport_lost');assert.equal(a.stateSnapshots,null);assert.equal(a.sameLatestObservedHeadAtReport,false);assert.equal(a.status,'same_latest_observed_head_state_only');assert.deepEqual(c.nextReads(t+1),[]);
});
test('completed fixture state withheld immediately after conflicting reconstructed header or clean teardown',()=>{
 const other=journal.find(r=>r.method==='eth_getBlockByNumber'&&r.result?.hash===pre.head.parentHash).result;
 for(const terminate of [(c,t)=>c.ingestHead(other,t),(c,t)=>c.ingestHead({...header,gasUsed:header.gasUsed==='0x1'?'0x2':'0x1'},t),(c,t)=>c.teardown(t)]){const c=init(pre.head.timestampSeconds*1000);c.ingestHead(header,5);c.ingestLog(fixtureLog,6);const t=drive(c,7);assert.equal(c.state().attempts[0].sameLatestObservedHeadAtReport,true);terminate(c,t);const s=c.state(),a=s.attempts[0];assert.equal(s.status,'closed');assert.equal(a.sameLatestObservedHeadAtReport,false);assert.equal(a.stateSnapshots,null);assert.equal(a.status,'same_latest_observed_head_state_only');}
});

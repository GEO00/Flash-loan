// All transport input events are fixture-only; archived direct bytes are not a
// prospective acquisition. No socket, HTTP, endpoint, or environment read.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {Interface} from 'ethers';
import {fixtureCapture,manifest,replayCapture} from '../v3-weth-adaptive-shadow-transport.mjs';
const dir=new URL('../../docs/evidence/',import.meta.url),sha=b=>createHash('sha256').update(b).digest('hex');
const rpc=(ms,id,result,kind='ws')=>({kind,ms,...(kind==='http'?{id}:{}),raw:JSON.stringify({jsonrpc:'2.0',id,result})});
const note=(ms,sid,result)=>({kind:'ws',ms,raw:JSON.stringify({jsonrpc:'2.0',method:'eth_subscription',params:{subscription:sid,result}})});
const init=()=>[{kind:'open',ms:0},rpc(1,1,'0x2105'),rpc(2,2,'0xaa'),rpc(3,3,'0xbb')];
const teardown=(first=4)=>[{kind:'tick',ms:116800},rpc(116801,first,true),rpc(116802,first+1,true)];
const start=Date.parse('2026-12-31T23:20:00Z');
const correctedGz=readFileSync(new URL('base-2026-12-31-v3-weth-two-pool-interval-result.json.gz',dir)),priorGz=readFileSync(new URL('base-2026-12-31-v3-weth-two-pool-aggregate-result.json.gz',dir));
assert.equal(sha(correctedGz),'91b0224a93fb5fed701480f00c90a62cb01bca3e8580fa00576c8c8faf3c2200');assert.equal(sha(priorGz),'c5d1b54585f151bff2b3222d33c6ab6c7f41f324568f09087ef65de6fe6c1406');
const corrected=JSON.parse(gunzipSync(correctedGz)),prior=JSON.parse(gunzipSync(priorGz)),h=corrected.journal[1].result,anchorMs=Number(BigInt(h.timestamp))*1000;
const abi=new Interface(['function multicall((address target,uint256 gasLimit,bytes callData)[] calls) returns(uint256 blockNumber,(bool success,uint256 gasUsed,bytes returnData)[] returnData)']);
const [n,oldChildren]=abi.decodeFunctionResult('multicall',prior.journal[8].result),phaseB=abi.encodeFunctionResult('multicall',[n,[0,1,2,3,4,5,8].map(i=>oldChildren[i])]);
const logAbi=new Interface(['event Swap(address indexed sender,address indexed recipient,int256 amount0,int256 amount1,uint160 sqrtPriceX96,uint128 liquidity,int24 tick)']);
const P=manifest().coordinator.scope.pools;
const log={address:P[0],blockHash:h.hash,blockNumber:h.number,transactionHash:'0x'+'aa'.repeat(32),transactionIndex:'0x1',logIndex:'0x1',removed:false,...logAbi.encodeEventLog('Swap',['0x'+'11'.repeat(20),'0x'+'22'.repeat(20),100n,-2n,1n,1n,0])};
// Use a real previously observed scoped log's payload so bloom scope remains
// plausible. The header/log association is fabricated explicitly in this fixture.
const shock=JSON.parse(gunzipSync(readFileSync(new URL('base-2026-12-31-v3-shock-stream-result.json.gz',dir))));
const rawLog=shock.projection.logs.find(x=>P.includes(x.address)&&x.kind==='Swap').rawLog;
const trigger={...rawLog,blockHash:h.hash,blockNumber:h.number,removed:false};
const reqs=a=>a.journal.flatMap(r=>r.type==='dispatch'?[r.action.req]:[]);
function responseBatch(base,ms){return corrected.journal.slice(2,8).map((r,i)=>rpc(ms,base+i,r.result,'http'));}
test('fixture only exact controls and timed clean teardown, archive replay rejects actual-only',()=>{
 const a=fixtureCapture(start,[...init(),...teardown()]);assert.equal(a.sourceType,'synthetic_transport_fixture');assert.equal(a.summary.status,'observed_bounded_state_timing_only');assert.equal(a.summary.attemptedOrigins,5);assert.equal(a.summary.projection.attempts.length,0);assert.deepEqual(reqs(a).map(x=>x.method),['eth_chainId','eth_subscribe','eth_subscribe','eth_unsubscribe','eth_unsubscribe']);assert.deepEqual(reqs(a)[2].params,['logs',{address:P}]);assert.deepEqual(replayCapture(a),a.summary);assert.throws(()=>replayCapture(a,undefined,{actualOnly:true}));assert.throws(()=>replayCapture({...a,executable:true}));
});
test('wrong chain and unknown response stop without extra dispatch',()=>{
 for(const e of [rpc(1,1,'0x1'),rpc(1,9,'0x2105')]){const a=fixtureCapture(start,[{kind:'open',ms:0},e]);assert.equal(a.summary.attemptedOrigins,1);assert.equal(a.summary.status,'partial_or_unavailable');assert.equal(a.summary.terminal,true);}
});
test('stale after initial six exact origin responses withholds phase B, no lookahead',()=>{
 const a=fixtureCapture(anchorMs,[...init(),note(4,'0xaa',h),note(5,'0xbb',trigger),...responseBatch(4,3500),...teardown(10)]);
 assert.equal(a.summary.projection.attempts.length,1);assert.equal(a.summary.projection.attempts[0].reason,'stale_before_phase_b');assert.equal(a.summary.dataIntents,6);assert.equal(a.summary.attemptedOrigins,11);assert.ok(reqs(a).filter(x=>x.method==='eth_call').length===1);
});
test('fixture exact 3 slots 29 origins, adaptive 7 child phase, no amount or state output after teardown',()=>{
 const events=[...init(),note(4,'0xaa',h)];let t=5;for(let i=0;i<3;i++){const base=4+8*i;events.push(note(t++,'0xbb',{...trigger,logIndex:'0x'+(BigInt(trigger.logIndex)+BigInt(i)).toString(16)}),...responseBatch(base,t++),rpc(t++,base+6,phaseB,'http'),rpc(t++,base+7,h,'http'));}
 events.push(...teardown(28));const a=fixtureCapture(anchorMs,events);assert.equal(a.summary.attemptedOrigins,29);assert.equal(a.summary.dataIntents,24);assert.equal(a.summary.projection.attempts.length,3);assert.ok(a.summary.projection.attempts.every(x=>x.status==='same_latest_observed_head_selective_state_only'&&x.phaseBValidatedChildren===7&&x.stateSnapshots===null&&x.arithmeticRows===null&&x.conditionalCoverageRows===null));assert.equal(a.amountQuoteComputed,false);assert.equal(a.currentVerified,false);
 const b=reqs(a).filter(x=>x.method==='eth_call'&&BigInt(x.params[0].gas)===12000000n);assert.equal(b.length,3);for(const r of b){const [ch]=abi.decodeFunctionData('multicall',r.params[0].data);assert.equal(ch.length,7);assert.equal(ch.filter(x=>x.target.toLowerCase()===P[1]).length,1);}
});
test('transport fault and scope loss remain terminal and replay rejects tampered dispatch',()=>{
 const a=fixtureCapture(anchorMs,[...init(),note(4,'0xaa',h),note(5,'0xbb',trigger),{kind:'fault',ms:6,reason:'http_timeout'}]);assert.equal(a.summary.status,'partial_or_unavailable');assert.equal(a.summary.terminal,true);assert.equal(a.summary.projection.attempts[0].status,'withheld');assert.equal(a.summary.attemptedOrigins,9);
 const b=structuredClone(a);b.journal.find(x=>x.type==='dispatch').action.req.method='eth_sendRawTransaction';b.journalSHA256=sha(Buffer.from(b.journal.map(r=>JSON.stringify(r)+'\n').join('')));assert.throws(()=>replayCapture(b));
});
test('manifest hard window and declared cap are fixed, source pinned',()=>{const d=manifest();assert.equal(d.startUtc,'2026-12-31T23:20:00.000Z');assert.equal(d.endUtc,'2026-12-31T23:55:00.000Z');assert.equal(d.bounds.maxOrigins,29);assert.equal(d.bounds.hardWallMs,120000);assert.equal(d.networkAuthorized,false);assert.equal(d.coordinator.sourcePins.coordinator,'6075cd507ae6d49e79a4c2ee90bdea8c41e52f57bef5e8228b16b757a8e37391');});
test('dispatch-time phase-B age guard withholds scheduled intent after delayed fsync, no origin',()=>{
 const a=fixtureCapture(anchorMs,[...init(),note(4,'0xaa',h),note(5,'0xbb',trigger),...responseBatch(4,10)],{delayById:{10:3000}});
 assert.equal(a.summary.reason,'phase_b_stale_at_dispatch');assert.equal(a.summary.requestedOrigins,10);assert.equal(a.summary.attemptedOrigins,9);assert.equal(reqs(a).filter(x=>x.method==='eth_call').length,1);assert.equal(a.summary.projection.attempts[0].status,'withheld');assert.deepEqual(replayCapture(a),a.summary);
});
test('strict absolute slot deadline refuses initial or later dispatch, replay catches forged delay',()=>{
 const events=[...init(),note(4,'0xaa',h),note(5,'0xbb',trigger)];
 const a=fixtureCapture(anchorMs,events,{delayById:{4:5000}});
 assert.equal(a.summary.reason,'slot_dispatch_deadline');assert.equal(a.summary.attemptedOrigins,3);assert.equal(a.summary.requestedOrigins,9);assert.deepEqual(replayCapture(a),a.summary);
 const b=fixtureCapture(anchorMs,[...events,...responseBatch(4,10)],{delayById:{10:5000}});
 assert.equal(b.summary.reason,'slot_dispatch_deadline');assert.equal(b.summary.attemptedOrigins,9);
});
test('manifest binds exact installed project lock and dependency versions',()=>{const d=manifest();assert.equal(d.dependencyLockSHA256,'6723b7a4f9eda074a46799b2cbb34e26083a1edb0113215c6edbee6ff4de111d');assert.deepEqual(d.dependencies,{ws:'8.23.4',ethers:'6.18.0','https-proxy-agent':'5.0.1'});});

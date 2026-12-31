import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {Interface} from 'ethers';
import {readPinnedExactComparison} from '../v3-dual-exact-log-trial.mjs';
import {declaration,replayJournal,replayArchive,buildShockExactPlan,reconcileShockSelection,decodeWatchedLog} from '../v3-shock-stream.mjs';
const {archive:prior,journal:origin}=await readPinnedExactComparison(),d=declaration(),sha=b=>createHash('sha256').update(b).digest('hex');
const heads=prior.blocks.map(b=>origin.find(r=>r.method==='eth_getBlockByNumber'&&BigInt(r.params[0])===BigInt(b.head.number)).result);
const abi=new Interface(['event Swap(address indexed sender,address indexed recipient,int256 amount0,int256 amount1,uint160 sqrtPriceX96,uint128 liquidity,int24 tick,uint128 protocolFeesToken0,uint128 protocolFeesToken1)']);
function withUSDC(l,n){const x=abi.parseLog(l),args=[...x.args];args[2]=n>0n?-1n:1n;args[3]=n;return {...l,...abi.encodeEventLog(x.fragment,args)};}
function synthetic({mutate=false,remove=false,gap=false,late=false}={}){
 const rows=[];let elapsed=0;const rpc=(direction,m)=>rows.push({elapsedMs:elapsed++,direction,raw:JSON.stringify({jsonrpc:'2.0',...m})});
 const send=(id,method,params)=>rpc('send',{id,method,params}),ack=(id,result)=>rpc('receive',{id,result}),notif=(subscription,result)=>rpc('receive',{method:'eth_subscription',params:{subscription,result}});
 send(1,'eth_chainId',[]);ack(1,'0x2105');send(2,'eth_subscribe',['newHeads']);send(3,'eth_subscribe',['logs',{address:d.addresses}]);ack(2,'0xaaa');ack(3,'0xbbb');
 const h=prior.blocks;
 const first=withUSDC(h[1].logs[0],1000000000n),secondA=withUSDC(h[3].logs[0],600000000n),secondB=withUSDC(h[3].logs[1],500000000n);
 notif('0xaaa',heads[0]);notif('0xaaa',heads[1]);if(!late)notif('0xbbb',first);
 if(!gap)notif('0xaaa',heads[2]);notif('0xaaa',heads[3]);notif('0xbbb',secondB);notif('0xbbb',secondA);notif('0xbbb',secondA); // duplicate
 if(mutate)notif('0xbbb',withUSDC(secondA,700000000n));
 notif('0xaaa',heads[4]);notif('0xbbb',withUSDC(h[4].logs[0],2000000000n));
 send(4,'eth_unsubscribe',['0xaaa']);send(5,'eth_unsubscribe',['0xbbb']);
 if(late)notif('0xbbb',first);if(remove)notif('0xbbb',{...first,removed:true});ack(4,true);ack(5,true);
 const projection=replayJournal(rows);return {schemaVersion:1,sourceType:'synthetic_transport_fixture',declaration:d,declarationSHA256:sha(Buffer.from(JSON.stringify(d,null,2)+'\n')),startedAt:'2026-12-31T04:00:00.000Z',captureDurationMs:elapsed,status:projection.integrityIssues.length?'partial_or_unavailable':'observed',reason:projection.integrityIssues.length?'stream_integrity_issue':'acquisition_deadline',journal:rows,projection,currentVerified:false,executable:false};
}
test('fixed 14 pools, five controls, 120s wall, earliest chronological single and cumulative crossing; duplicate not counted',()=>{
 const x=synthetic(),p=replayArchive(x);assert.equal(d.addresses.length,14);assert.equal(d.bounds.hardWallMs,120000);assert.equal(d.bounds.maxControls,5);assert.equal(p.controls,5);
 assert.deepEqual(p.selection.anchors.map(a=>[a.head.number,a.trigger.method,a.trigger.cumulativeSignedNativeUsdcDeltaUnits]),[['77474371','single_swap','1000000000'],['77474373','cumulative_signed_pool_block','1100000000']]);assert.equal(p.selection.anchors[1].streamLogCount,2);
 assert.equal(p.selection.anchors[0].executable,false);assert.deepEqual(replayArchive(synthetic({late:true})).selection.anchors.map(a=>a.head.number),['77474371','77474373']);
});
test('removal or conflict does not replace chosen anchor; gap withholds and no false complete claim',()=>{
 const p=replayArchive(synthetic({remove:true}));assert.equal(p.selection.anchors[0].status,'withheld');assert.equal(p.selection.anchors[0].reason,'removed_log');assert.deepEqual(p.selection.anchors.map(a=>a.head.number),['77474371','77474373']);
 for(const kind of ['mutate','gap']){const q=replayArchive(synthetic({[kind]:true}));assert.equal(q.selection.status,'withheld_stream_integrity');assert.ok(q.selection.anchors.every(a=>a.status==='withheld'));}
});
test('synthetic exact parent/event header and raw same-block trigger reconciliation; mismatch not replacement',()=>{
 const a=synthetic(),plan=buildShockExactPlan(a);assert.equal(plan.rows.length,11);let t=Date.parse('2026-12-31T04:30:00Z');
 const exact=plan.rows.map(r=>{let result;if(r.method==='eth_chainId')result='0x2105';else if(r.method==='eth_getBlockByNumber')result=heads.find(h=>BigInt(h.number)===BigInt(r.params[0]));else result=a.projection.selection.anchors.find(x=>x.head.hash===r.eventHash).streamLogs;
 const row={id:r.id,method:r.method,params:r.params,result,startedAt:new Date(t).toISOString(),finishedAt:new Date(t+10).toISOString()};t+=530;return row;});
 const run=journal=>reconcileShockSelection({archive:a,streamRawSHA256:sha(Buffer.from(JSON.stringify(a,null,2)+'\n')),exactJournal:journal,exactJournalSHA256:sha(Buffer.from(journal.map(r=>JSON.stringify(r)+'\n').join('')))});
 const r=run(exact);assert.equal(r.status,'synthetic_triggers_reconciled');assert.equal(r.anchors.length,2);assert.ok(r.anchors.every(x=>x.status==='synthetic_trigger_reconciled'&&!x.executable));
 const bad=structuredClone(exact);bad.find(r=>r.method==='eth_getLogs').result=[];const w=run(bad);assert.equal(w.status,'withheld_or_mismatch');assert.equal(w.anchors[0].status,'withheld');assert.equal(w.anchors.length,2);
});
test('actual previous exact log corpus validates watched signed delta without inferring new scope coverage',()=>{
 const decoded=prior.blocks.flatMap(b=>b.logs.map(decodeWatchedLog)).filter(x=>x.kind==='Swap');assert.equal(decoded.length,12);assert.ok(decoded.every(l=>BigInt(l.signedNativeUsdcDeltaUnits)<1000000000n&&BigInt(l.signedNativeUsdcDeltaUnits)>-1000000000n));
});
test('actual preceding two WETH stream archives strictly replay and retained Swap pressure stayed below threshold',async()=>{
 const {readArchive:readDual}=await import('../v3-dual-subscription.mjs'),{readArchive:readCross}=await import('../cross-family-temporal-stream.mjs');
 const a=readDual(new URL('../../docs/evidence/base-2026-12-31-v3-dual-subscription-result.json',import.meta.url),'8b41b35a0565fa413fdb64c4eee6e9f3079a5939e8c3f42253812994fac4b778');
 const b=await readCross(new URL('../../docs/evidence/base-2026-12-31-cross-family-temporal-stream-result.json.gz',import.meta.url),'709a3275666f7573f057cd498277535992eee194554babea7b94688a5c4e3637');
 const logs=[a,b].flatMap(s=>s.journal.filter(r=>r.direction==='receive').map(r=>JSON.parse(r.raw)).filter(m=>m.method==='eth_subscription'&&m.params?.result?.address&&d.addresses.includes(m.params.result.address.toLowerCase())).map(m=>decodeWatchedLog(m.params.result))).filter(x=>x.kind==='Swap');
 assert.equal(logs.length,18);let max=0n;const pressure=new Map();for(const l of logs){const n=BigInt(l.signedNativeUsdcDeltaUnits),a=n<0n?-n:n;if(a>max)max=a;const k=l.blockHash+'|'+l.address;const t=(pressure.get(k)??0n)+n;pressure.set(k,t);assert(t<1000000000n&&t>-1000000000n);}assert.equal(max,640841701n);
});
test('injected socket never connects externally; five controls and head-limit teardown complete',async()=>{
 const {EventEmitter}=await import('node:events'),{fixture}=await import('../v3-shock-stream.mjs');
 class Socket extends EventEmitter{
  constructor(){super();queueMicrotask(()=>this.emit('open'));}
  send(raw){const m=JSON.parse(raw);queueMicrotask(()=>{
   const emit=x=>this.emit('message',Buffer.from(JSON.stringify({jsonrpc:'2.0',...x})));
   if(m.id===1)emit({id:1,result:'0x2105'});
   if(m.id===2)emit({id:2,result:'0xaaa'});
   if(m.id===3){emit({id:3,result:'0xbbb'});for(let i=0;i<600;i++)emit({method:'eth_subscription',params:{subscription:'0xaaa',result:heads[0]}});}
   if(m.id===4||m.id===5)emit({id:m.id,result:true});
  });}
  terminate(){}
 }
 const a=await fixture(()=>new Socket());assert.equal(a.sourceType,'synthetic_transport_fixture');assert.equal(a.reason,'head_limit');assert.equal(a.projection.controls,5);assert.equal(a.projection.headers.length,600);assert.equal(a.projection.bothUnsubscribed,true);assert.equal(a.status,'observed');assert.equal(a.projection.selection.status,'no_observed_trigger');replayArchive(a);
});

import test from 'node:test';import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';import {createHash} from 'node:crypto';import {gunzipSync} from 'node:zlib';import {Interface} from 'ethers';
import {readPinnedExactComparison} from '../v3-dual-exact-log-trial.mjs';
import {declaration,replayJournal} from '../v3-shock-stream.mjs';
import {deriveShockExactDeclaration,acquireShockExact,replayShockExact} from '../v3-shock-exact-runner.mjs';
const {archive:prior,journal:origin}=await readPinnedExactComparison(),d=declaration(),sha=x=>createHash('sha256').update(x).digest('hex'),bytes=a=>Buffer.from(JSON.stringify(a,null,2)+'\n');
const heads=prior.blocks.map(b=>origin.find(r=>r.method==='eth_getBlockByNumber'&&BigInt(r.params[0])===BigInt(b.head.number)).result);
const abi=new Interface(['event Swap(address indexed sender,address indexed recipient,int256 amount0,int256 amount1,uint160 sqrtPriceX96,uint128 liquidity,int24 tick,uint128 protocolFeesToken0,uint128 protocolFeesToken1)']);
function synthetic(removed=false){
 const rows=[];let elapsed=0;const rpc=(direction,m)=>rows.push({elapsedMs:elapsed++,direction,raw:JSON.stringify({jsonrpc:'2.0',...m})});
 const send=(id,method,params)=>rpc('send',{id,method,params}),ack=(id,result)=>rpc('receive',{id,result}),notif=(subscription,result)=>rpc('receive',{method:'eth_subscription',params:{subscription,result}});
 send(1,'eth_chainId',[]);ack(1,'0x2105');send(2,'eth_subscribe',['newHeads']);send(3,'eth_subscribe',['logs',{address:d.addresses}]);ack(2,'0xaaa');ack(3,'0xbbb');
 const modify=l=>{const x=abi.parseLog(l),a=[...x.args];a[2]=-1n;a[3]=1000000000n;return {...l,...abi.encodeEventLog(x.fragment,a)};},first=modify(prior.blocks[1].logs[0]);
 notif('0xaaa',heads[0]);notif('0xaaa',heads[1]);notif('0xbbb',first);notif('0xaaa',heads[2]);notif('0xaaa',heads[3]);notif('0xbbb',modify(prior.blocks[3].logs[0]));
 send(4,'eth_unsubscribe',['0xaaa']);send(5,'eth_unsubscribe',['0xbbb']);if(removed)notif('0xbbb',{...first,removed:true});ack(4,true);ack(5,true);
 return {schemaVersion:1,sourceType:'synthetic_transport_fixture',declaration:d,declarationSHA256:sha(bytes(d)),startedAt:'2026-12-31T04:00:00.000Z',captureDurationMs:elapsed,status:'observed',reason:'acquisition_deadline',journal:rows,projection:replayJournal(rows),currentVerified:false,executable:false};
}
const derive=a=>deriveShockExactDeclaration({archive:a,streamRawSHA256:sha(bytes(a)),streamArtifactSHA256:sha(bytes(a)),fixture:true});
function run(a,{failureAt=null,logMismatch=false,badHeader=false}={}){
 const d=derive(a);let now=Date.parse('2026-12-31T05:00:00.000Z'),calls=0;
 return acquireShockExact(async req=>{
  calls++;if(calls===failureAt)throw Object.assign(Error('fixture error'),{safeCode:'http_429'});
  if(req.method==='eth_chainId')return '0x2105';
  if(req.method==='eth_getBlockByNumber'){const h=heads.find(x=>BigInt(x.number)===BigInt(req.params[0]));return badHeader&&calls===2?heads[4]:h;}
  return logMismatch?[]:a.projection.selection.anchors.find(x=>x.head.hash===req.params[0].blockHash).streamLogs;
 },{archive:a,d,fixture:true,wait:async ms=>{now+=ms},now:()=>now}).then(result=>({result,d,calls}));
}
test('synthetic exact max11 journal, full parent/event reconciliation, replay and withheld original anchors',async()=>{
 const a=synthetic(),{result,d,calls}=await run(a);assert.equal(calls,11);assert.equal(result.status,'synthetic_triggers_reconciled');assert.equal(result.originalAnchors.length,2);assert.equal(result.originalAnchors[0].status,'synthetic_trigger_reconciled');
 await replayShockExact({archive:a,d,result});
 const removed=synthetic(true),r=await run(removed);assert.equal(r.calls,6);assert.equal(r.result.originalAnchors.length,2);assert.equal(r.result.originalAnchors[0].status,'withheld_original_anchor');assert.equal(r.result.originalAnchors[1].status,'synthetic_trigger_reconciled');
 await replayShockExact({archive:removed,d:r.d,result:r.result});
});
test('synthetic transport failure, header mismatch and exact log mutation stop first failure, retain original anchors',async()=>{
 const a=synthetic();for(const [opts,count,reason] of [[{failureAt:4},4,'http_429'],[{badHeader:true},2,'exact_parent_header_mismatch'],[{logMismatch:true},4,'exact_stream_log_mismatch']]){
  const {result,d,calls}=await run(a,opts);assert.equal(calls,count);assert.equal(result.status,'partial_or_unavailable');assert.equal(result.failure.reason,reason);assert.equal(result.originalAnchors.length,2);assert.ok(result.originalAnchors.every(x=>x.status==='reconciliation_unavailable'));await replayShockExact({archive:a,d,result});
 }
 assert.throws(()=>deriveShockExactDeclaration({archive:a,streamRawSHA256:sha(bytes(a)),streamArtifactSHA256:sha(bytes(a)),fixture:false}),/stream_source_type_or_status/);
});
test('actual retained stream only generates exact 11-read declaration; no origin requests performed',()=>{
 const gz=readFileSync(new URL('../../docs/evidence/base-2026-12-31-v3-shock-stream-result.json.gz',import.meta.url));assert.equal(sha(gz),'9b1645f4d579440614d7c0fc5f64c198ccd9f660b61e718bd8c590a92ff0191c');const raw=gunzipSync(gz,{maxOutputLength:4298230});assert.equal(sha(raw),'a6fef8b8750ec31044fb9a896368bbf6a222d1f015f726f27e275b0fcd77c020');
 const manifest=deriveShockExactDeclaration({archive:JSON.parse(raw),streamRawSHA256:sha(raw),streamArtifactSHA256:sha(gz)});
 const declared=readFileSync(new URL('../../docs/evidence/base-2026-12-31-v3-shock-exact-declaration.json',import.meta.url));assert.equal(sha(declared),'5dbe765a4f6fc416eb49d56515edce9334401e1025983c6affba3cd89a22548a');assert.deepEqual(manifest,JSON.parse(declared));assert.equal(manifest.plan.rows.length,11);assert.deepEqual(manifest.originalAnchors.map(a=>a.head.number),['77511951','77511964']);assert.equal(manifest.plan.networkAuthorized,false);assert.equal(manifest.executable,false);
});

// Bounded, read-only prospective state timing. A fresh reviewed manifest is required.
// No quote, economic, provider-completeness, settlement, or execution admission.
import {readFileSync,writeFileSync,openSync,closeSync,fsyncSync,existsSync,fstatSync,lstatSync,unlinkSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {performance} from 'node:perf_hooks';
import {pathToFileURL} from 'node:url';
import {isDeepStrictEqual as eq} from 'node:util';
import {Interface} from 'ethers';
import WebSocket from 'ws';
import ProxyAgent from 'https-proxy-agent';
import {adaptiveShadowDeclaration,createWethAdaptiveShadowCoordinator} from './v3-weth-adaptive-shadow-coordinator.mjs';
import {replayEvidence as replayHistorical} from './v3-weth-two-pool-interval-runner.mjs';
const root=new URL('../docs/evidence/',import.meta.url),prefix='base-2026-12-31-v3-weth-adaptive-shadow-timing-',file=n=>new URL(prefix+n,root);
const START=Date.parse('2026-12-31T23:20:00.000Z'),END=Date.parse('2026-12-31T23:55:00.000Z');
const bounds=Object.freeze({hardWallMs:120000,acquisitionMs:116800,terminalMs:119800,attemptTimeoutMs:5000,wsMaxPayload:65536,httpMaxPayload:1048576,maxJournalBytes:32*1024*1024,maxArchiveBytes:40*1024*1024,maxRows:4500,maxOrigins:29,maxControls:5,maxDataOrigins:24,tickMs:100,clockDriftMs:1000});
const PINNED_COORD='6075cd507ae6d49e79a4c2ee90bdea8c41e52f57bef5e8228b16b757a8e37391';
const POOLS=['0xb4cb800910b228ed3d0834cf79d697127bbb00e5','0xd0b53d9277642d899df5c87a3966a349a798f224'];
const RUNTIME=[...POOLS,'0x33128a8fc17869897dce68ed026d694621f6fdfd','0x0cdee061c75d43c82520ed998c23ac2991c9ac6d','0x091e99cb1c49331a94dd62755d168e941abd0693'];
const hist='base-2026-12-31-v3-weth-two-pool-interval-',pins={resultGzip:'91b0224a93fb5fed701480f00c90a62cb01bca3e8580fa00576c8c8faf3c2200',resultRaw:'0c5ff32bd3f777e04fcfd6ca271021e8e4b7d3dcd6ba03ccd50fbc5ecd35a3c4',journalGzip:'7ce5297850aa6ba7755d6f99ea66eb10c6d3b922e85527a0807e23018c2a78cd',journalRaw:'025e4434c0cf753414f711fe0daa4e92720c82d1d34baa387715fe0c7904caea'};
const sha=b=>createHash('sha256').update(b).digest('hex'),ensure=(b,r)=>{if(!b)throw Error(r)},lower=x=>typeof x==='string'?x.toLowerCase():null,hash=x=>typeof x==='string'&&/^0x[0-9a-f]{64}$/i.test(x),sid=x=>typeof x==='string'&&/^0x[0-9a-f]{1,128}$/i.test(x);
const keys=(x,ks)=>x&&typeof x==='object'&&!Array.isArray(x)&&eq(Object.keys(x).sort(),[...ks].sort());
const decl=()=>adaptiveShadowDeclaration();
function historicalBytes(n,z,r){const b=readFileSync(new URL(hist+n,root));ensure(sha(b)===z,'historical_gzip_changed');const raw=gunzipSync(b,{maxOutputLength:16*1024*1024});ensure(sha(raw)===r,'historical_raw_changed');return raw;}
async function verifyHistorical(){const a=JSON.parse(historicalBytes('result.json.gz',pins.resultGzip,pins.resultRaw)),j=historicalBytes('journal.jsonl.gz',pins.journalGzip,pins.journalRaw).toString().trimEnd().split('\n').map(JSON.parse);await replayHistorical(a,j,{actualOnly:true});ensure(a.sourceType==='actual_historical_corrected_bounded_interval'&&a.failure===null&&a.coverage.rawChildrenMatched===25&&a.coverage.exactRows===4&&a.coverage.exactLegs===8&&a.coverage.canonicalRecheckMatched&&!a.currentVerified&&!a.candidateEligible&&!a.executable,'historical_preflight_invalid');}
export function manifest(){const d=decl(),lock=readFileSync(new URL('../package-lock.json',import.meta.url)),lockSHA=sha(lock),pkgs=JSON.parse(lock).packages,dependencies={ws:pkgs['node_modules/ws'].version,ethers:pkgs['node_modules/ethers'].version,'https-proxy-agent':pkgs['node_modules/https-proxy-agent'].version};ensure(lockSHA==='6723b7a4f9eda074a46799b2cbb34e26083a1edb0113215c6edbee6ff4de111d'&&eq(dependencies,{ws:'8.23.4',ethers:'6.18.0','https-proxy-agent':'5.0.1'}),'dependency_lock_changed');ensure(sha(readFileSync(new URL('./v3-weth-adaptive-shadow-coordinator.mjs',import.meta.url)))===PINNED_COORD&&eq(d.scope.pools,POOLS)&&d.bounds.maxOrigins===29&&d.bounds.maxSlots===3&&d.bounds.hardWallMs===120000&&!d.networkAuthorized,'coordinator_scope_changed');return structuredClone({schemaVersion:1,purpose:'Single bounded actual prospective read-only state timing; no amounts or opportunities',provider:'alchemy_base_mainnet_api_key',chainId:8453,startUtc:new Date(START).toISOString(),endUtc:new Date(END).toISOString(),mustFinishByEnd:true,bounds,coordinator:d,historicalActualArchivePins:pins,dependencyLockSHA256:lockSHA,dependencies,sourcePins:{transport:sha(readFileSync(new URL(import.meta.url))),historicalReader:sha(readFileSync(new URL('./v3-weth-two-pool-interval-runner.mjs',import.meta.url)))},providerCompletenessProven:false,currentVerified:false,amountQuoteComputed:false,candidateEligible:false,executable:false,networkAuthorized:false});}
const manifestBytes=()=>JSON.stringify(manifest(),null,2)+'\n',manifestSHA=()=>sha(manifestBytes());
const agg=new Interface(['function multicall((address target,uint256 gasLimit,bytes callData)[] calls) returns(uint256 blockNumber,(bool success,uint256 gasUsed,bytes returnData)[] returnData)']);
function safeRequest(r,kind){ensure(keys(r,['jsonrpc','id','method','params'])&&r.jsonrpc==='2.0'&&Number.isSafeInteger(r.id)&&r.id>0&&r.id<=bounds.maxOrigins&&Array.isArray(r.params),'invalid_request');const {method,params:p}=r;
 if(kind==='ws'){
  ensure(method==='eth_chainId'&&eq(p,[])||method==='eth_subscribe'&&(eq(p,['newHeads'])||eq(p,['logs',{address:POOLS}]))||method==='eth_unsubscribe'&&p.length===1&&sid(p[0]),'control_scope');
 }else if(method==='eth_getCode')ensure(p.length===2&&RUNTIME.includes(lower(p[0]))&&hash(p[1]),'code_scope');
 else if(method==='eth_getBlockByNumber')ensure(p.length===2&&typeof p[0]==='string'&&/^0x[0-9a-f]{1,16}$/.test(p[0])&&p[1]===false,'header_scope');
 else if(method==='eth_call'){
  ensure(p.length===2&&keys(p[0],['to','data','gas'])&&lower(p[0].to)===RUNTIME[4]&&hash(p[1])&&typeof p[0].data==='string'&&p[0].data.length<=32768,'aggregate_scope');
  const [children]=agg.decodeFunctionData('multicall',p[0].data);ensure(agg.encodeFunctionData('multicall',[children]).toLowerCase()===p[0].data.toLowerCase(),'aggregate_noncanonical');
  ensure(children.length===20&&p[0].gas==='0x112a880'||children.length===7&&BigInt(p[0].gas)===12000000n,'aggregate_shape');
 }else throw Error('http_method_scope');
}
const faults=new Set(['connection_failed','transport_error','transport_closed','ws_binary','wire_bounds','credential_echo_refused','invalid_utf8_or_json','http_error','http_timeout','dispatch_failed','clock_drift','journal_limit','control_deadline','terminal_deadline','hard_deadline','slot_dispatch_deadline','phase_b_stale_at_dispatch','dispatch_deadline']);
function publicState(s){return {...s,attempts:s.attempts.map(({stateSnapshots,conditionalCoverageRows,arithmeticRows,...r})=>({...r,stateSnapshots:null,conditionalCoverageRows:null,arithmeticRows:null})),providerCompletenessProven:false,currentVerified:false,candidateEligible:false,executable:false,networkAuthorized:false,amountQuoteComputed:false};}
// Reducer driver: one input yields a deterministic set of exact wire intents.
// The separate dispatch row immediately precedes an attempted wire origin.
function driver(startedWallMs){
 const c=createWethAdaptiveShadowCoordinator({startedWallMs}),pending=new Map(),sent=new Set(),subs={},wireTimings=[];let t=0,open=false,closing=false,ended=false,reason=null,lastInput=-1,requested=0,data=0,controls=0,unsubscribeAcks=0;
 const add=(req,kind,out)=>{safeRequest(req,kind);ensure(!pending.has(req.id)&&!sent.has(req.id)&&requested<29,'origin_cap');requested++;if(kind==='ws')ensure(++controls<=5,'control_cap');else ensure(++data<=24,'data_cap');pending.set(req.id,{req:structuredClone(req),kind,issuedMs:t});out.push({kind,req});};
 const close=(why,out,{transportLost=false}={})=>{if(closing){if(transportLost){reason=why;ended=true;c.markTransportLost(t);}return;}closing=true;reason=why;if(transportLost)c.markTransportLost(t);for(const [id,r] of pending)if(r.kind==='http'||r.req.method!=='eth_unsubscribe')pending.delete(id);
 if(open&&!transportLost){for(const r of c.teardown(t))add(r,'ws',out);if(![...pending.values()].some(r=>r.req.method==='eth_unsubscribe'))ended=true;}else ended=true;};
 const parse=raw=>{ensure(typeof raw==='string','wire_invalid');return JSON.parse(raw)};
 function accept(input){
  ensure(input&&Number.isSafeInteger(input.ms)&&input.ms>=lastInput&&input.ms>=0&&input.ms<=bounds.hardWallMs+10000&&!ended,'input_time_or_terminal');lastInput=t=input.ms;const out=[];
  if(t>bounds.hardWallMs){ensure(input.kind==='fault'&&input.reason==='hard_deadline','hard_deadline');reason='hard_deadline';ended=true;closing=true;c.markTransportLost(bounds.hardWallMs);return out;}
  ensure(input.kind==='fault'?keys(input,['kind','ms','reason']):input.kind==='http'?keys(input,['kind','ms','id','raw']):input.kind==='ws'?keys(input,['kind','ms','raw']):keys(input,['kind','ms']),'input_shape');
  try{
   if(input.kind==='fault'){ensure(faults.has(input.reason),'fault_reason');close(input.reason,out,{transportLost:true});}
   else if(input.kind==='open'){ensure(!open&&!closing&&t<bounds.acquisitionMs,'duplicate_or_late_open');open=true;const r=c.start(t);ensure(r,'chain_request_missing');add(r,'ws',out);}
   else if(input.kind==='tick'){
    if(t>=bounds.terminalMs){if(!closing)close('terminal_deadline',out,{transportLost:true});else if(!ended){reason='terminal_deadline';ended=true;}}
    else if(!closing&&t>=bounds.acquisitionMs)close('acquisition_deadline',out);
    else if(!closing&&t>=bounds.attemptTimeoutMs&&(!open||!subs.heads||!subs.logs))close('control_deadline',out,{transportLost:!open});
   }else if(input.kind==='ws'||input.kind==='http'){
    const cap=input.kind==='ws'?bounds.wsMaxPayload:bounds.httpMaxPayload;ensure(typeof input.raw==='string'&&Buffer.byteLength(input.raw)<=cap,'wire_bounds');const m=parse(input.raw);ensure(m&&m.jsonrpc==='2.0','rpc_version');
    if(Object.hasOwn(m,'id')){
     ensure(keys(m,['jsonrpc','id','result'])&&Number.isSafeInteger(m.id),'rpc_response_invalid');const r=pending.get(m.id);ensure(r&&r.kind===input.kind&&sent.has(m.id),'unmatched_response');if(input.kind==='http')ensure(input.id===m.id,'http_id_mismatch');pending.delete(m.id);const timing=wireTimings.find(x=>x.id===m.id);ensure(timing,'missing_wire_attempt');timing.receivedMs=t;
     if(input.kind==='http'){ensure(!closing,'late_http_response');c.response(m.id,m.result,t);}
     else if(r.req.method==='eth_chainId'){ensure(!closing&&m.result==='0x2105','wrong_chain');c.controlAck('chain',m.result,t);for(const n of c.subscriptions(t))add(n,'ws',out);}
     else if(r.req.method==='eth_subscribe'){ensure(!closing&&sid(m.result)&&!Object.values(subs).includes(m.result),'subscription_id_invalid');const k=r.req.params[0]==='newHeads'?'heads':'logs';subs[k]=m.result;c.controlAck(k,m.result,t);}
     else {ensure(closing&&m.result===true,'unsubscribe_failed');unsubscribeAcks++;if(![...pending.values()].some(x=>x.req.method==='eth_unsubscribe'))ended=true;}
    }else{
     ensure(input.kind==='ws'&&keys(m,['jsonrpc','method','params'])&&m.method==='eth_subscription'&&keys(m.params,['subscription','result'])&&sid(m.params.subscription),'notification_invalid');
     if(m.params.subscription===subs.heads){if(!closing)c.ingestHead(m.params.result,t);}
     else if(m.params.subscription===subs.logs){if(!closing)c.ingestLog(m.params.result,t);}
     else throw Error('unknown_subscription');
    }
   }else throw Error('unknown_input');
   if(!closing&&t>=bounds.acquisitionMs)close('acquisition_deadline',out);
   if(!closing&&c.state().reason)close('coordinator_withheld',out);
   if(!closing&&subs.heads&&subs.logs){const next=c.nextReads(t);for(const r of next)add(r,'http',out);if(c.state().reason)close('coordinator_withheld',out);}
  }catch{out.length=0;close('transport_or_scope_invalid',out,{transportLost:true});}
  return out;
 }
 function guard(action,ms){
  ensure(Number.isSafeInteger(ms)&&ms>=t&&ms<bounds.hardWallMs&&ms<(action.kind==='http'?bounds.acquisitionMs:bounds.terminalMs),'dispatch_deadline');
  if(action.kind!=='http')return bounds.terminalMs-ms;
  const state=c.state(),slot=state.attempts.find(a=>a.slot===state.activeSlot);
  const slotEnd=slot?slot.trigger.selectedElapsedMs+bounds.attemptTimeoutMs:0;
  ensure(slot&&ms<slotEnd,'slot_dispatch_deadline');
  if(action.req.method==='eth_call'&&BigInt(action.req.params[0].gas)===12000000n){
   // Only last processed head, not an assertion about network completeness.
   const age=startedWallMs+ms-slot.head.timestampSeconds*1000;
   ensure(eq(state.latestHead,slot.head)&&age<=3000&&age>=-1500,'phase_b_stale_at_dispatch');
  }
  return Math.min(slotEnd-ms,bounds.acquisitionMs-ms,bounds.attemptTimeoutMs);
 }
 function dispatch(action,ms){guard(action,ms);const id=action.req.id,r=pending.get(id);ensure(r&&r.kind===action.kind&&eq(r.req,action.req)&&!sent.has(id),'dispatch_scope');safeRequest(action.req,action.kind);sent.add(id);wireTimings.push({id,channel:action.kind,method:action.req.method,issuedMs:r.issuedMs,attemptedMs:ms,receivedMs:null});}
 function result(){const s=publicState(c.state());return {status:ended&&reason==='acquisition_deadline'&&subs.heads&&subs.logs&&unsubscribeAcks===2&&!s.reason?'observed_bounded_state_timing_only':'partial_or_unavailable',reason:reason??'incomplete_capture',terminal:ended,requestedOrigins:requested,attemptedOrigins:sent.size,dataIntents:data,controlIntents:controls,acknowledgedSubscriptions:Object.keys(subs).length,unsubscribeAcknowledgements:unsubscribeAcks,wireTimings:structuredClone(wireTimings),projection:s};}
 return {accept,dispatch,guard,result,isClosing:()=>closing};
}
function journalBytes(j){return Buffer.from(j.map(x=>JSON.stringify(x)+'\n').join(''));}
export function replayCapture(a,j=a.journal,{actualOnly=false}={}){
 ensure(a?.schemaVersion===1&&a.manifestSHA256===manifestSHA()&&['synthetic_transport_fixture','actual_dedicated_bounded_adaptive_shadow_timing'].includes(a.sourceType)&&(!actualOnly||a.sourceType==='actual_dedicated_bounded_adaptive_shadow_timing')&&eq(j,a.journal)&&j.length<=bounds.maxRows&&journalBytes(j).length<=bounds.maxJournalBytes&&a.journalSHA256===sha(journalBytes(j)),'archive_scope');
 const actual=a.sourceType==='actual_dedicated_bounded_adaptive_shadow_timing';ensure(Number.isSafeInteger(a.startedWallMs)&&a.startedWallMs>0&&(!actual||a.startedWallMs>=START&&a.startedWallMs+bounds.hardWallMs<=END),'archive_window');
 const d=driver(a.startedWallMs);let actions=[],idx=0,last=-1;
 for(const row of j){ensure(row&&Number.isSafeInteger(row.ms)&&row.ms>=last,'journal_monotonic');last=row.ms;
  if(row.type==='input'){ensure(keys(row,['type','ms','event','intents'])&&row.event.ms===row.ms,'input_shape');ensure(idx===actions.length||row.event.kind==='fault','unattempted_intent_without_fault');actions=d.accept(row.event);idx=0;ensure(eq(row.intents,actions),'intent_replay_mismatch');}
  else {ensure(keys(row,['type','ms','action'])&&row.type==='dispatch'&&idx<actions.length&&eq(row.action,actions[idx]),'dispatch_replay_mismatch');d.dispatch(row.action,row.ms);idx++;}
 }
 ensure(idx===actions.length&&d.result().terminal&&eq(a.summary,d.result())&&eq(a,archive(a.startedWallMs,j,d.result(),a.sourceType)),'terminal_projection_mismatch');return d.result();
}
function archive(start,j,summary,sourceType){return {schemaVersion:1,sourceType,manifestSHA256:manifestSHA(),startedWallMs:start,journalSHA256:sha(journalBytes(j)),journal:j,summary,providerCompletenessProven:false,currentVerified:false,amountQuoteComputed:false,candidateEligible:false,executable:false,networkAuthorized:false};}
export function fixtureCapture(startedWallMs,events,{delayById={}}={}){const d=driver(startedWallMs),journal=[];outer:for(const event of events){const intents=d.accept(event);journal.push({type:'input',ms:event.ms,event,intents});for(const action of intents){const ms=event.ms+(delayById[action.req.id]??0);try{d.dispatch(action,ms);journal.push({type:'dispatch',ms,action});}catch(e){const fault={kind:'fault',ms,reason:faults.has(e?.message)?e.message:'dispatch_failed'},next=d.accept(fault);journal.push({type:'input',ms,event:fault,intents:next});break outer;}}}const a=archive(startedWallMs,journal,d.result(),'synthetic_transport_fixture');replayCapture(a);return a;}
export function readVerifiedActual(resultPath,resultSHA,journalPath,journalSHA){const raw=readFileSync(resultPath),j=readFileSync(journalPath);ensure(raw.length<=bounds.maxArchiveBytes&&j.length<=bounds.maxJournalBytes&&sha(raw)===resultSHA&&sha(j)===journalSHA,'archive_digest');const a=JSON.parse(raw);ensure(raw.equals(Buffer.from(JSON.stringify(a,null,2)+'\n'))&&j.equals(journalBytes(a.journal)),'archive_noncanonical');replayCapture(a,a.journal,{actualOnly:true});return a;}
function acquire(path,record,{persistent=false}={}){const fd=openSync(path,'wx',0o600),mine=fstatSync(fd);let closed=false;function release(){if(closed)return;closed=true;try{if(!persistent){const at=lstatSync(path);if(!at.isSymbolicLink()&&at.dev===mine.dev&&at.ino===mine.ino)unlinkSync(path);}}catch(e){if(e?.code!=='ENOENT')throw e;}finally{closeSync(fd);}}try{writeFileSync(fd,JSON.stringify(record)+'\n');fsyncSync(fd);}catch(e){release();throw e;}return release;}
function endpoint(value){ensure(typeof value==='string'&&/^https:\/\/base-mainnet\.g\.alchemy\.com\/v2\/[A-Za-z0-9_-]+$/.test(value),'dedicated_endpoint_required');const https=new URL(value),wss=new URL(value);wss.protocol='wss:';return {https,wss,secret:https.pathname.slice(4)};}
function safeRaw(bytes,key,cap){ensure(bytes.length<=cap,'wire_bounds');let raw;try{raw=new TextDecoder('utf-8',{fatal:true}).decode(bytes);}catch{throw Error('invalid_utf8_or_json');}let parsed;try{parsed=JSON.parse(raw);}catch{throw Error('invalid_utf8_or_json');}ensure(!raw.includes(key)&&!JSON.stringify(parsed).includes(key),'credential_echo_refused');return raw;}
async function runActual(urls,jf){
 const start=Date.now(),mono=performance.now(),d=driver(start),journal=[];let written=0,ws,done=false,tickTimer,terminalTimer,acqTimer;const inflight=new Map(),now=()=>Math.floor(performance.now()-mono);
 function record(row){const b=JSON.stringify(row)+'\n';ensure(journal.length<bounds.maxRows&&written+Buffer.byteLength(b)<=bounds.maxJournalBytes,'journal_limit');writeFileSync(jf,b);fsyncSync(jf);written+=Buffer.byteLength(b);journal.push(row);}
 return new Promise((resolve,reject)=>{
  const finish=()=>{if(done)return;done=true;clearInterval(tickTimer);clearTimeout(terminalTimer);clearTimeout(acqTimer);for(const ac of inflight.values())ac.abort();inflight.clear();try{ws?.terminate()}catch{};try{const a=archive(start,journal,d.result(),'actual_dedicated_bounded_adaptive_shadow_timing');replayCapture(a,undefined,{actualOnly:true});resolve(a);}catch(e){reject(e);}};
  function emit(kind,extra={}){if(done)return;let ms=now();if(ms>bounds.hardWallMs){kind='fault';extra={reason:'hard_deadline'};}else if(kind!=='fault'&&Math.abs(Date.now()-(start+ms))>bounds.clockDriftMs){kind='fault';extra={reason:'clock_drift'};}
   if(kind!=='fault'&&(journal.length>bounds.maxRows-32||written>bounds.maxJournalBytes-2*1024*1024)){kind='fault';extra={reason:'journal_limit'};}
   try{const event={kind,ms,...extra},intents=d.accept(event);record({type:'input',ms,event,intents});for(const action of intents){ms=now();d.dispatch(action,ms);record({type:'dispatch',ms,action});send(action);}if(d.isClosing())for(const ac of inflight.values())ac.abort();if(d.result().terminal)finish();}catch(e){if(kind==='fault'){reject(Error('capture_incomplete_retained_journal'));finish();}else emit('fault',{reason:faults.has(e?.message)?e.message:'dispatch_failed'});}
  }
  function send(action){
   const immediateGuard=()=>{const ms=now();ensure(Date.now()<END&&Math.abs(Date.now()-(start+ms))<=bounds.clockDriftMs,'dispatch_deadline');return d.guard(action,ms);};
   const raw=JSON.stringify(action.req);if(action.kind==='ws'){ensure(ws?.readyState===WebSocket.OPEN,'socket_unavailable');immediateGuard();ws.send(raw,err=>{if(err)emit('fault',{reason:'dispatch_failed'});});return;}
   const ac=new AbortController();inflight.set(action.req.id,ac);let timeout;(async()=>{try{const remaining=immediateGuard();timeout=setTimeout(()=>ac.abort(),remaining);immediateGuard();const res=await fetch(urls.https,{method:'POST',headers:{'content-type':'application/json'},body:raw,redirect:'error',signal:ac.signal});if(!res.ok){try{await res.body?.cancel()}catch{}throw Error('http_error');}let n=0;const parts=[];for await(const c of res.body){n+=c.length;ensure(n<=bounds.httpMaxPayload,'wire_bounds');parts.push(c);}const body=safeRaw(Buffer.concat(parts),urls.secret,bounds.httpMaxPayload);if(done||d.isClosing()||now()>=bounds.acquisitionMs)return;emit('http',{id:action.req.id,raw:body});}
    catch(e){if(done||d.isClosing()||now()>=bounds.acquisitionMs)return;const r=ac.signal.aborted?'http_timeout':faults.has(e?.message)?e.message:'http_error';emit('fault',{reason:r});}finally{clearTimeout(timeout);inflight.delete(action.req.id);}})();
  }
  try{ensure(start>=START&&start+bounds.hardWallMs<=END,'window_closed');tickTimer=setInterval(()=>emit('tick'),bounds.tickMs);acqTimer=setTimeout(()=>{emit('tick');for(const ac of inflight.values())ac.abort();},bounds.acquisitionMs);terminalTimer=setTimeout(()=>emit('tick'),bounds.terminalMs);
   ws=new WebSocket(urls.wss,{agent:process.env.HTTPS_PROXY?new ProxyAgent(process.env.HTTPS_PROXY):undefined,maxPayload:bounds.wsMaxPayload,handshakeTimeout:bounds.attemptTimeoutMs,followRedirects:false,perMessageDeflate:false});ws.on('open',()=>emit('open'));ws.on('message',(b,binary)=>{if(done)return;if(binary){emit('fault',{reason:'ws_binary'});return;}try{emit('ws',{raw:safeRaw(Buffer.from(b),urls.secret,bounds.wsMaxPayload)});}catch(e){emit('fault',{reason:faults.has(e?.message)?e.message:'invalid_utf8_or_json'});}});ws.on('error',()=>emit('fault',{reason:'transport_error'}));ws.on('close',()=>emit('fault',{reason:'transport_closed'}));
  }catch{emit('fault',{reason:'connection_failed'});}
 });
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{if(process.argv.length===3&&process.argv[2]==='--manifest')process.stdout.write(manifestBytes());else{
  ensure(process.argv.length===4&&process.argv[2]==='--run'&&process.argv[3]===manifestSHA()&&readFileSync(file('manifest.json'),'utf8')===manifestBytes(),'approved_manifest_required');await verifyHistorical();ensure(Date.now()>=START&&Date.now()+bounds.hardWallMs<=END,'window_closed');ensure(['acquisition.lock','journal.jsonl','journal.jsonl.gz','result.json','result.json.gz'].every(n=>!existsSync(file(n))),'distinct_attempt_already_retained');const record={profile:'adaptive-weth-state-timing-only',manifestSHA256:manifestSHA(),startedAt:new Date().toISOString(),pid:process.pid},release=acquire(new URL('base-2026-12-31-market-read-exclusive.lock',root),record);
  try{ensure(Date.now()>=START&&Date.now()+bounds.hardWallMs<=END,'window_closed');const urls=endpoint(process.env.BASE_RPC_URL||'');acquire(file('acquisition.lock'),record,{persistent:true})();const jf=openSync(file('journal.jsonl'),'wx',0o600);let a;try{a=await runActual(urls,jf);}finally{closeSync(jf);}const raw=JSON.stringify(a,null,2)+'\n';ensure(Buffer.byteLength(raw)<=bounds.maxArchiveBytes,'archive_limit');writeFileSync(file('result.json'),raw,{flag:'wx',mode:0o600});const resultSHA=sha(raw),journalSHA=sha(readFileSync(file('journal.jsonl')));readVerifiedActual(file('result.json'),resultSHA,file('journal.jsonl'),journalSHA);console.log(JSON.stringify({status:a.summary.status,reason:a.summary.reason,requestedOrigins:a.summary.requestedOrigins,attemptedOrigins:a.summary.attemptedOrigins,slots:a.summary.projection.attempts,heads:a.summary.projection.heads,logs:a.summary.projection.logs,resultSHA256:resultSHA,journalSHA256:journalSHA,currentVerified:false,candidateEligible:false,executable:false}));if(a.summary.status!=='observed_bounded_state_timing_only')process.exitCode=1;
  }finally{release();}
 }}catch{console.error('Adaptive prospective state timing unavailable or refused; no retry');process.exitCode=1;}
}

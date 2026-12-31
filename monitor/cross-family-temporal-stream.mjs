// Read-only bounded delivery observation. Absence of subscription logs is not
// completeness or unchanged-state evidence. Header hashes are not consensus.
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {gzipSync,gunzipSync} from 'node:zlib';
import {performance} from 'node:perf_hooks';
import {pathToFileURL} from 'node:url';
import {isDeepStrictEqual as eq} from 'node:util';
import WebSocket from 'ws';
import ProxyAgent from 'https-proxy-agent';
import {normalizeHead} from './canonical-head-sample.mjs';
import {assessHeaderLogScope} from './header-log-bloom.mjs';
import {temporalScope,selectTemporalHeads} from './cross-family-temporal-scope.mjs';
const profile=await temporalScope(),addresses=profile.addresses;
const prefix='base-2026-12-31-cross-family-temporal-stream-',dir=new URL('../docs/evidence/',import.meta.url);
const sha=b=>createHash('sha256').update(b).digest('hex'),source=n=>sha(readFileSync(new URL(n,import.meta.url)));
const ensure=(ok,why='invalid_evidence')=>{if(!ok)throw Error(why)};
const hash=x=>typeof x==='string'&&/^0x[0-9a-f]{64}$/i.test(x),hex=x=>typeof x==='string'&&/^0x(?:[0-9a-f]{2})*$/i.test(x);
const qty=x=>typeof x==='string'&&/^0x(?:0|[1-9a-f][0-9a-f]{0,15})$/i.test(x);
const subId=x=>typeof x==='string'&&/^0x[0-9a-f]{1,128}$/i.test(x);
const bounds={durationMs:30000,acquisitionMs:27000,headLimit:100,logLimit:256,selectedHeads:10,maxRequests:5,maxPayload:65536,maxArchiveBytes:8*1024*1024};
export function declaration(){return {schemaVersion:1,purpose:'Observe simultaneous head and exact five-pool log delivery; select first two chronological nonempty heads, not price based',profile,provider:'alchemy_base_mainnet_api_key',chainId:8453,addresses,bounds,selection:'First ten contiguous newHeads after both subscription acknowledgements; stop on first continuity break. Retain all valid notifications including during teardown; no retry or fallback.',requests:['eth_chainId','eth_subscribe:newHeads','eth_subscribe:logs exact addresses','eth_unsubscribe:newHeads','eth_unsubscribe:logs'],sourceSHA256:{trial:source('./cross-family-temporal-stream.mjs'),temporalScope:source('./cross-family-temporal-scope.mjs'),headerBloom:source('./header-log-bloom.mjs'),headNormalization:source('./canonical-head-sample.mjs')},executable:false};}
function normalizeLog(l){
 ensure(l&&addresses.includes(l.address?.toLowerCase())&&hash(l.blockHash)&&hash(l.transactionHash)&&qty(l.blockNumber)&&qty(l.logIndex)&&qty(l.transactionIndex)&&typeof l.removed==='boolean'&&Array.isArray(l.topics)&&l.topics.length<=4&&l.topics.every(hash)&&hex(l.data),'invalid_log');
 return {address:l.address.toLowerCase(),blockHash:l.blockHash.toLowerCase(),blockNumber:BigInt(l.blockNumber).toString(),transactionHash:l.transactionHash.toLowerCase(),logIndex:BigInt(l.logIndex).toString(),transactionIndex:BigInt(l.transactionIndex).toString(),removed:l.removed};
}
const continuous=(a,b)=>BigInt(b.number)===BigInt(a.number)+1n&&b.parentHash===a.hash&&b.timestampSeconds>=a.timestampSeconds;
function initial(){return {requests:[],responses:new Map(),subs:{},headers:[],logs:[],selected:[],continuityBreak:null,closing:false,lastElapsed:0};}
function apply(s,row){
 ensure(row&&Number.isSafeInteger(row.elapsedMs)&&row.elapsedMs>=s.lastElapsed&&row.elapsedMs<=bounds.durationMs+1000&&['send','receive'].includes(row.direction)&&typeof row.raw==='string'&&Buffer.byteLength(row.raw)<=bounds.maxPayload);
 s.lastElapsed=row.elapsedMs;const m=JSON.parse(row.raw);ensure(m.jsonrpc==='2.0');
 if(row.direction==='send'){
  const [id,method,params]=s.requests.length===0?[1,'eth_chainId',[]]:s.requests.length===1?[2,'eth_subscribe',['newHeads']]:s.requests.length===2?[3,'eth_subscribe',['logs',{address:addresses}]]:s.requests.length===3&&s.subs.head?[4,'eth_unsubscribe',[s.subs.head]]:[5,'eth_unsubscribe',[s.subs.logs]];
  ensure(s.requests.length<bounds.maxRequests&&m.id===id&&m.method===method&&eq(m.params,params)&&(![2,3].includes(id)||s.responses.get(1)==='0x2105')&&(![4,5].includes(id)||s.subs[id===4?'head':'logs'])&&!s.requests.includes(id),'request_scope_mismatch');
  if(id>=4)s.closing=true;s.requests.push(id);return;
 }
 if(Object.hasOwn(m,'id')){
  ensure(s.requests.includes(m.id)&&!s.responses.has(m.id)&&!m.error&&Object.hasOwn(m,'result'),'invalid_response');
  if(m.id===1)ensure(m.result==='0x2105','wrong_chain');
  if(m.id===2||m.id===3){ensure(subId(m.result)&&!Object.values(s.subs).includes(m.result),'invalid_subscription');s.subs[m.id===2?'head':'logs']=m.result;}
  if(m.id>=4)ensure(m.result===true,'unsubscribe_failed');
  s.responses.set(m.id,m.result);return;
 }
 ensure(m.method==='eth_subscription'&&m.params&&subId(m.params.subscription)&&Object.hasOwn(m.params,'result'),'invalid_notification');
 const ready=!!s.subs.head&&!!s.subs.logs, r=m.params.result;
 if(m.params.subscription===s.subs.head){
  ensure(s.headers.length<bounds.headLimit,'head_limit');
  const h={...normalizeHead(r),elapsedMs:row.elapsedMs,afterBothAcknowledged:ready,duringTeardown:s.closing};
  const assessment=assessHeaderLogScope({header:r,expectedHead:h,addresses});
  const prev=s.headers.at(-1);h.relationToPrevious=!prev?'first':continuous(prev,h)?'contiguous':prev.hash===h.hash?'duplicate':BigInt(h.number)>BigInt(prev.number)+1n?'gap':BigInt(h.number)<BigInt(prev.number)?'reordered':'conflict';
  h.headerBloom=assessment;h.rawHeader=r;s.headers.push(h);
  if(ready&&!s.closing&&!s.continuityBreak&&s.selected.length<bounds.selectedHeads){
   if(s.selected.length&&!continuous(s.selected.at(-1),h))s.continuityBreak=h.relationToPrevious;else s.selected.push(h);
  }
 }else if(m.params.subscription===s.subs.logs){
  ensure(s.logs.length<bounds.logLimit,'log_limit');
  const l={...normalizeLog(r),elapsedMs:row.elapsedMs,afterBothAcknowledged:ready,duringTeardown:s.closing,rawLog:r};
  l.duplicate=s.logs.some(p=>p.blockHash===l.blockHash&&p.transactionHash===l.transactionHash&&p.logIndex===l.logIndex&&p.removed===l.removed);
  s.logs.push(l);
 }else throw Error('unknown_subscription');
}
function projection(s){
 const selected=s.selected.map(h=>{
  const logs=s.logs.filter(l=>l.blockHash===h.hash);
  return {...h,observedLogCount:logs.length,observedRemovedLogs:logs.filter(l=>l.removed).length,
   firstLogMinusHeadElapsedMs:logs.length?logs[0].elapsedMs-h.elapsedMs:null,
   bloomContradiction:logs.some(l=>!l.removed&&h.headerBloom.rows.some(r=>r.address===l.address&&r.disposition==='excluded_by_header_bloom'))};
 });
 return {headers:s.headers,logs:s.logs,selected,continuityBreak:s.continuityBreak,requests:s.requests.length,chainVerified:s.responses.get(1)==='0x2105',bothAcknowledged:!!s.subs.head&&!!s.subs.logs,bothUnsubscribed:s.responses.get(4)===true&&s.responses.get(5)===true,providerLogCompletenessProven:false,poolStateUnchangedProven:false,headerConsensusIndependentlyVerified:false,currentVerified:false,executable:false};
}
export async function replayArchive(a){
 ensure(a.schemaVersion===1&&['actual_dedicated_subscription','synthetic_transport_fixture'].includes(a.sourceType)&&eq(a.declaration,declaration())&&a.declarationSHA256===sha(Buffer.from(JSON.stringify(a.declaration,null,2)+'\n'))&&Array.isArray(a.journal)&&a.journal.length<=370&&a.executable===false);
 ensure(Buffer.byteLength(JSON.stringify(a))<=bounds.maxArchiveBytes&&Number.isSafeInteger(a.durationMs)&&a.durationMs>=0&&a.durationMs<=bounds.durationMs+1000);
 const s=initial();for(const row of a.journal)apply(s,row);
 ensure(s.lastElapsed<=a.durationMs&&eq(projection(s),a.projection),'projection_mismatch');
 ensure(a.status===(a.reason===null&&s.selected.length===bounds.selectedHeads&&a.projection.bothUnsubscribed?'observed':'partial_or_unavailable'),'status_mismatch');
 const selection=await selectionFor(a.projection);ensure(eq(selection,a.selection),'selection_mismatch');return a.projection;
}
async function selectionFor(p){
 if(!p.bothAcknowledged||!p.bothUnsubscribed)return {status:'withheld_missing_controls',anchors:[],missingAnchors:2,currentVerified:false,executable:false};
 try{return await selectTemporalHeads({headers:p.headers.map(h=>({rawHeader:h.rawHeader,elapsedMs:h.elapsedMs,afterBothAcknowledged:h.afterBothAcknowledged,duringTeardown:h.duringTeardown})),logs:p.logs.map(l=>({...l.rawLog,elapsedMs:l.elapsedMs,afterBothAcknowledged:l.afterBothAcknowledged,duringTeardown:l.duringTeardown})),bothAcknowledged:p.bothAcknowledged,bothUnsubscribed:p.bothUnsubscribed});}catch{return {status:'withheld_invalid_scope_or_header',anchors:[],missingAnchors:2,currentVerified:false,executable:false};}
}
function endpoint(e){const u=new URL(e);ensure(u.protocol==='wss:'&&u.hostname==='base-mainnet.g.alchemy.com'&&!u.port&&!u.username&&!u.password&&!u.hash&&!u.search&&/^\/v2\/[A-Za-z0-9_-]+$/.test(u.pathname),'dedicated_required');return u;}
async function run({url,agent,socketFactory,fixture=false}){
 const d=declaration(),s=initial(),journal=[],startedAt=new Date().toISOString(),mono=performance.now(),elapsed=()=>Math.round(performance.now()-mono);
 let socket,finished=false,closing=false,reason=null,bytes=0,terminalTimer,acqTimer;const key=fixture?null:url.pathname.slice(4);
 return new Promise(resolve=>{
  async function done(){
   if(finished)return;finished=true;clearTimeout(terminalTimer);clearTimeout(acqTimer);try{socket?.terminate()}catch{}
   const p=projection(s),selection=await selectionFor(p);resolve({schemaVersion:1,sourceType:fixture?'synthetic_transport_fixture':'actual_dedicated_subscription',declaration:d,declarationSHA256:sha(Buffer.from(JSON.stringify(d,null,2)+'\n')),startedAt,durationMs:elapsed(),status:reason===null&&p.selected.length===bounds.selectedHeads&&p.bothUnsubscribed?'observed':'partial_or_unavailable',reason:reason||(p.bothUnsubscribed?null:'incomplete_teardown'),journal,projection:p,selection,executable:false});
  }
  function record(direction,raw){const row={elapsedMs:elapsed(),direction,raw};ensure(bytes+Buffer.byteLength(raw)<=bounds.maxArchiveBytes/2&&(!key||!raw.includes(key)),'archive_or_credential_bound');apply(s,row);journal.push(row);bytes+=Buffer.byteLength(raw);}
  function send(id,method,params){const raw=JSON.stringify({jsonrpc:'2.0',id,method,params});record('send',raw);socket.send(raw);}
  function teardown(why){if(finished||closing)return;closing=true;reason=why;clearTimeout(acqTimer);
   try{if(s.subs.head)send(4,'eth_unsubscribe',[s.subs.head]);if(s.subs.logs)send(5,'eth_unsubscribe',[s.subs.logs]);if(!s.subs.head&&!s.subs.logs)done();}
   catch{reason=reason||'unsubscribe_send_failed';done();}
  }
  terminalTimer=setTimeout(()=>{reason=reason||'hard_deadline';done()},bounds.durationMs);acqTimer=setTimeout(()=>teardown('acquisition_deadline'),bounds.acquisitionMs);
  try{socket=socketFactory(url,{agent,maxPayload:bounds.maxPayload,handshakeTimeout:10000,followRedirects:false});}catch{reason='connection_failed';done();return;}
  socket.on('open',()=>{try{send(1,'eth_chainId',[])}catch{teardown('chain_send_failed')}});
  socket.on('message',b=>{
   if(finished)return;
   try{const raw=new TextDecoder('utf-8',{fatal:true}).decode(b);record('receive',raw);const m=JSON.parse(raw);
    if(m.id===1&&!closing){send(2,'eth_subscribe',['newHeads']);send(3,'eth_subscribe',['logs',{address:addresses}]);}
    if(!closing&&s.continuityBreak)teardown('selected_head_continuity_break');
    if(!closing&&s.selected.length===bounds.selectedHeads)teardown(null);
    if(closing&&s.responses.get(4)===true&&s.responses.get(5)===true)done();
   }catch(e){teardown(/^[a-z_]+$/.test(e.message)?e.message:'invalid_or_refused_message');}
  });
  socket.on('error',()=>{reason=reason||'transport_error';done()});socket.on('close',()=>{reason=reason||'transport_closed';done()});
 });
}
export function fixture(socketFactory){return run({url:new URL('wss://fixture.invalid/'),socketFactory,fixture:true});}
export async function readArchive(path,expectedSHA){
 const raw=readFileSync(path);ensure(raw.length<=bounds.maxArchiveBytes&&sha(raw)===expectedSHA,'archive_digest_mismatch');
 const decoded=String(path).endsWith('.gz')?gunzipSync(raw,{maxOutputLength:bounds.maxArchiveBytes}):raw;
 const archive=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(decoded));await replayArchive(archive);return archive;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{
  if(process.argv[2]==='--declaration'&&process.argv.length===3)console.log(JSON.stringify(declaration(),null,2));
  else{
   ensure(process.argv.length===3&&/^[a-f0-9]{64}$/.test(process.argv[2]));
   const f=new URL(prefix+'declaration.json',dir),bytes=readFileSync(f);
   ensure(sha(bytes)===process.argv[2]&&eq(JSON.parse(bytes),declaration())&&bytes.toString()===JSON.stringify(declaration(),null,2)+'\n','declaration_mismatch');
   const out=new URL(prefix+'result.json',dir),gz=new URL(prefix+'result.json.gz',dir);ensure(!existsSync(out)&&!existsSync(gz),'already_acquired');
   const u=new URL(process.env.BASE_RPC_URL||'');ensure(u.protocol==='https:');u.protocol='wss:';
   const a=await run({url:endpoint(u),agent:process.env.HTTPS_PROXY?new ProxyAgent(process.env.HTTPS_PROXY):undefined,socketFactory:(url,opts)=>new WebSocket(url,opts)});
   const raw=Buffer.from(JSON.stringify(a,null,2)+'\n');const file=raw.length>100000?gz:out;writeFileSync(file,raw.length>100000?gzipSync(raw):raw,{flag:'wx'});await replayArchive(a);console.log(JSON.stringify({status:a.status,reason:a.reason,selected:a.projection.selected.map(({number,hash,parentHash,observedLogCount,headerBloom})=>({number,hash,parentHash,observedLogCount,headerBloom:headerBloom.status})),heads:a.projection.headers.length,logs:a.projection.logs.length,requests:a.projection.requests,durationMs:a.durationMs,selection:a.selection.status,anchors:a.selection.anchors}));
  }
 }catch{console.error('Bounded dual subscription unavailable');process.exitCode=1;}
}

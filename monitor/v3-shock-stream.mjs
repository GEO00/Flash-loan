// One bounded historical observation capture; read-only WSS, no transaction path.
// Trigger is observed native-USDC pressure, never profitability. No silence proof.
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {gzipSync,gunzipSync} from 'node:zlib';
import {performance} from 'node:perf_hooks';
import {pathToFileURL} from 'node:url';
import {isDeepStrictEqual as eq} from 'node:util';
import {Interface} from 'ethers';
import WebSocket from 'ws';
import ProxyAgent from 'https-proxy-agent';
import {normalizeHead} from './canonical-head-sample.mjs';
import {reconstructHeaderHash,assessHeaderLogScope} from './header-log-bloom.mjs';
const root=new URL('../docs/evidence/',import.meta.url),prefix='base-2026-12-31-v3-shock-stream-',sha=b=>createHash('sha256').update(b).digest('hex'),ensure=(b,r)=>{if(!b)throw Error(r);};
const USDC='0x833589fcd6edb6e08f4c7c32d4f71b54bda02913',USDBC='0xd9aaec86b65d86f6a7b5b1b0c42ffa531710b6ca',threshold=1000000000n;
const lower=x=>typeof x==='string'?x.toLowerCase():null,hash=x=>typeof x==='string'&&/^0x[0-9a-f]{64}$/i.test(x)&&!/^0x0{64}$/i.test(x),qty=x=>typeof x==='string'&&/^0x(?:0|[1-9a-f][0-9a-f]{0,15})$/i.test(x),sid=x=>typeof x==='string'&&/^0x[0-9a-f]{1,128}$/i.test(x),abs=x=>x<0n?-x:x;
const sources=[
 ['base-2026-12-31-v3-12pool-direct-declaration.json','af83636d8109e799770436468ea322ee1c1668eff31e47dba8fd5669212c423b'],
 ['base-2026-12-31-eurc-stable-cross-venue-declaration.json','810879b6c09abcb2526370dc343e746a179a7ea34d2e2ca0e2121f79df090065'],
 ['base-2026-12-31-v3-local-state-declaration.json','29db6a0dc050f1e204fed220638353cc3fac6eb8a61c51bd56ea82f5c54c06fe']
];
const [twelve,eurc,stable]=sources.map(([n,h])=>{const b=readFileSync(new URL(n,root));ensure(sha(b)===h,'source_declaration_changed');return JSON.parse(b);});
const pools=[...twelve.pools.filter(p=>[p.token0,p.token1].includes(USDC)).map(p=>({poolId:p.poolId,venue:p.venue,token0:p.token0,token1:p.token1,feePips:p.feePips,factory:p.factory,quoter:p.quoter})),...eurc.pools.filter(p=>p.model==='v3'&&[100,500].includes(p.feePips)).map(p=>({poolId:p.address,venue:p.venue,token0:p.token0,token1:p.token1,feePips:p.feePips,factory:p.factory,quoter:p.view})),...stable.pools.map(p=>({poolId:lower(p.pool),venue:p.venue,token0:USDC,token1:USDBC,feePips:100,factory:p.factory,quoter:twelve.pools.find(r=>r.venue===p.venue).quoter}))].sort((a,b)=>a.poolId.localeCompare(b.poolId));
const expected=['b4cb800910b228ed3d0834cf79d697127bbb00e5','d0b53d9277642d899df5c87a3966a349a798f224','72ab388e2e2f6facef59e3c3fa2c4e29011c2d38','b775272e537cc670c65dc852908ad47015244eaf','e9e25e35aa99a2a60155010802b81a25c45ba185','fbb6eed8e7aa03b138556eedaf5d271a5e1e43ef','b94b22332abf5f89877a14cc88f2abc48c34b3df','26e263efdc91f0d3279e2ec2bd58a7ca5c2fce62','6a1c74e023fe2619516f89408e9d8c541e4e3eef','7279c08a36333e12c3fc81747963264c100d66fb','1ca42c7219f0cb1b67927e26502320cb98f725bd','bcc009c3ae38374944b73bb00334f50aa7bfd29a','06959273e9a65433de71f5a452d529544e07ddd0','29ed55b18af0add137952cb3e29fb77b32fce426'].map(x=>'0x'+x);
pools.sort((a,b)=>expected.indexOf(a.poolId)-expected.indexOf(b.poolId));
const addresses=pools.map(p=>p.poolId);ensure(eq(addresses,expected)&&new Set(addresses).size===14,'watched_scope_mismatch');
const poolMap=new Map(pools.map(p=>[p.poolId,p]));
const bounds=Object.freeze({hardWallMs:120000,terminalTimerMs:119800,acquisitionMs:116800,teardownReserveMs:3000,headLimit:600,logLimit:1024,maxControls:5,maxPayload:65536,maxRawJournalBytes:8*1024*1024,maxArchiveBytes:24*1024*1024});
const swap='event Swap(address indexed sender,address indexed recipient,int256 amount0,int256 amount1,uint160 sqrtPriceX96,uint128 liquidity,int24 tick';
const interfaces={'uniswap-v3':new Interface([swap+')']),'pancakeswap-v3':new Interface([swap+',uint128 protocolFeesToken0,uint128 protocolFeesToken1)'])};
export function declaration(){return {schemaVersion:1,purpose:'Observe chronological large native-USDC signed Swap or cumulative pressure; no pricing selection or opportunity claim',provider:'alchemy_base_mainnet_api_key',chainId:8453,thresholdNativeUsdcUnits:String(threshold),tokens:['USDC','WETH','cbBTC','EURC','USDbC'],pools:structuredClone(pools),addresses:[...addresses],bounds:{...bounds},sourceDeclarations:sources.map(([name,digest])=>({name,sha256:digest})),selection:'Earliest two distinct eligible block hashes in chronological header order after both subscription acknowledgements; acquisition heads only, late teardown logs may affect these same heads; single or cumulative signed nativeUSDC amount >=1e9; choose first crossing logIndex then poolId; removal, contradictory log/header or invalid stream withholds anchors without replacement; no threshold lowering or retry',controls:['eth_chainId','eth_subscribe:newHeads','eth_subscribe:logs exact addresses','eth_unsubscribe:newHeads','eth_unsubscribe:logs'],sourceSHA256:{trial:sha(readFileSync(new URL('v3-shock-stream.mjs',import.meta.url))),header:sha(readFileSync(new URL('header-log-bloom.mjs',import.meta.url))),head:sha(readFileSync(new URL('canonical-head-sample.mjs',import.meta.url)))},currentVerified:false,executable:false};}
const core=h=>({number:h.number,hash:h.hash,parentHash:h.parentHash,timestampSeconds:h.timestampSeconds}),continuous=(a,b)=>BigInt(b.number)===BigInt(a.number)+1n&&b.parentHash===a.hash&&b.timestampSeconds>=a.timestampSeconds;
export function decodeWatchedLog(l){
 ensure(l&&poolMap.has(lower(l.address))&&hash(l.blockHash)&&hash(l.transactionHash)&&qty(l.blockNumber)&&qty(l.logIndex)&&qty(l.transactionIndex)&&typeof l.removed==='boolean'&&Array.isArray(l.topics)&&l.topics.length>0&&l.topics.length<=4&&l.topics.every(t=>typeof t==='string'&&/^0x[0-9a-f]{64}$/i.test(t))&&typeof l.data==='string'&&/^0x(?:[0-9a-f]{2})*$/i.test(l.data)&&l.data.length<=8194,'invalid_log');
 const p=poolMap.get(lower(l.address)),i=interfaces[p.venue],sig=i.getEvent('Swap').topicHash.toLowerCase();
 const row={address:p.poolId,blockHash:lower(l.blockHash),blockNumber:BigInt(l.blockNumber).toString(),transactionHash:lower(l.transactionHash),logIndex:BigInt(l.logIndex).toString(),transactionIndex:BigInt(l.transactionIndex).toString(),removed:l.removed,kind:'other_pool_event',signedNativeUsdcDeltaUnits:null};
 if(lower(l.topics[0])!==sig)return row;
 const e=i.parseLog({topics:l.topics,data:l.data}),round=i.encodeEventLog(e.fragment,e.args);ensure(lower(round.data)===lower(l.data)&&eq(round.topics.map(lower),l.topics.map(lower)),'swap_encoding_invalid');
 const [a0,a1]=[e.args.amount0,e.args.amount1];ensure(a0>0n&&a1<=0n||a1>0n&&a0<=0n,'swap_sign_invalid');
 return {...row,kind:'Swap',signedNativeUsdcDeltaUnits:String(p.token0===USDC?a0:a1)};
}
const idKey=l=>l.blockHash+'|'+l.logIndex;
const rawKey=l=>JSON.stringify({address:lower(l.address),blockHash:lower(l.blockHash),blockNumber:BigInt(l.blockNumber).toString(),transactionHash:lower(l.transactionHash),transactionIndex:BigInt(l.transactionIndex).toString(),logIndex:BigInt(l.logIndex).toString(),topics:l.topics.map(lower),data:lower(l.data)});
function initial(){return {requests:[],responses:new Map(),subs:{},headers:[],logs:[],seen:new Map(),headerByHash:new Map(),integrityIssues:[],closing:false,lastElapsed:0};}
function issue(s,reason,blockHash=null){s.integrityIssues.push({reason,blockHash});}
function apply(s,row){
 ensure(row&&Number.isSafeInteger(row.elapsedMs)&&row.elapsedMs>=s.lastElapsed&&row.elapsedMs<=bounds.hardWallMs&&['send','receive'].includes(row.direction)&&typeof row.raw==='string'&&Buffer.byteLength(row.raw)<=bounds.maxPayload,'journal_row_invalid');s.lastElapsed=row.elapsedMs;
 const m=JSON.parse(row.raw);ensure(m.jsonrpc==='2.0','rpc_version');
 if(row.direction==='send'){
  const [id,method,params]=m.id===1?[1,'eth_chainId',[]]:m.id===2?[2,'eth_subscribe',['newHeads']]:m.id===3?[3,'eth_subscribe',['logs',{address:addresses}]]:m.id===4?[4,'eth_unsubscribe',[s.subs.head]]:[5,'eth_unsubscribe',[s.subs.logs]];
  ensure(Number.isInteger(m.id)&&m.id>=1&&m.id<=5&&m.id===id&&s.requests.length<5&&!s.requests.includes(id)&&m.method===method&&eq(m.params,params),'request_scope_mismatch');
  if(id===1)ensure(s.requests.length===0,'chain_order_invalid');if(id===2||id===3)ensure(s.responses.get(1)==='0x2105'&&!s.closing&&(id===2?s.requests.length===1:s.requests.includes(2)),'subscribe_order_invalid');
  if(id>=4){ensure(!!s.subs[id===4?'head':'logs'],'unsubscribe_scope_invalid');s.closing=true;}
  s.requests.push(id);return;
 }
 if(Object.hasOwn(m,'id')){
  ensure(s.requests.includes(m.id)&&!s.responses.has(m.id)&&!m.error&&Object.hasOwn(m,'result'),'rpc_response_invalid');
  if(m.id===1)ensure(m.result==='0x2105','wrong_chain');
  if(m.id===2||m.id===3){ensure(sid(m.result)&&!Object.values(s.subs).includes(m.result),'subscription_id_invalid');s.subs[m.id===2?'head':'logs']=m.result;}
  if(m.id>=4)ensure(m.result===true,'unsubscribe_failed');s.responses.set(m.id,m.result);return;
 }
 ensure(m.method==='eth_subscription'&&m.params&&sid(m.params.subscription)&&Object.hasOwn(m.params,'result'),'notification_invalid');
 const ready=!!s.subs.head&&!!s.subs.logs,r=m.params.result;
 if(m.params.subscription===s.subs.head){
  ensure(s.headers.length<bounds.headLimit,'head_limit');const h=core(normalizeHead(r));ensure(reconstructHeaderHash(r)===h.hash,'header_hash_invalid');
  const existing=s.headerByHash.get(h.hash),prev=s.headers.filter(x=>!x.duplicate).at(-1);
  const duplicate=!!existing;const rowH={head:h,rawHeader:r,elapsedMs:row.elapsedMs,afterBothAcknowledged:ready,duringTeardown:s.closing,duplicate};s.headers.push(rowH);
  if(duplicate){if(!eq(existing.rawHeader,r))issue(s,'contradictory_duplicate_header',h.hash);}
  else{if(prev&&!continuous(prev.head,h))issue(s,'header_gap_reorder_or_reorg',h.hash);s.headerByHash.set(h.hash,rowH);}
 }else if(m.params.subscription===s.subs.logs){
  ensure(s.logs.length<bounds.logLimit,'log_limit');const l=decodeWatchedLog(r),k=idKey(l),prior=s.seen.get(k),fingerprint=rawKey(r),duplicate=prior?.fingerprint===fingerprint&&prior.removed===l.removed;
  if(prior&&prior.fingerprint!==fingerprint)issue(s,'contradictory_log_identity',l.blockHash);
  if(!prior)s.seen.set(k,{fingerprint,removed:l.removed});
  s.logs.push({...l,rawLog:r,elapsedMs:row.elapsedMs,afterBothAcknowledged:ready,duringTeardown:s.closing,duplicate:!!duplicate});
 }else throw Error('unknown_subscription');
}
function triggerFor(head,rows){
 const totals=new Map(),qualifiers=[],ordered=[...rows].sort((a,b)=>BigInt(a.logIndex)<BigInt(b.logIndex)?-1:BigInt(a.logIndex)>BigInt(b.logIndex)?1:a.address.localeCompare(b.address));
 for(const l of ordered){
  if(l.kind!=='Swap')continue;const n=BigInt(l.signedNativeUsdcDeltaUnits),sum=(totals.get(l.address)??0n)+n;totals.set(l.address,sum);
  if(abs(n)>=threshold||abs(sum)>=threshold)qualifiers.push({poolId:l.address,method:abs(n)>=threshold?'single_swap':'cumulative_signed_pool_block',logIndex:l.logIndex,transactionHash:l.transactionHash,signedNativeUsdcDeltaUnits:String(n),cumulativeSignedNativeUsdcDeltaUnits:String(sum),thresholdUnits:String(threshold)});
 }
 return qualifiers[0]??null;
}
function uniqueEligibleLogs(s,h){
 const m=new Map();for(const l of s.logs)if(l.blockHash===h.hash&&l.afterBothAcknowledged&&!l.removed&&!m.has(idKey(l)))m.set(idKey(l),l);
 const rows=[...m.values()].sort((a,b)=>BigInt(a.logIndex)<BigInt(b.logIndex)?-1:1);return rows;
}
function select(s){
 const eligible=s.headers.filter(h=>!h.duplicate&&h.afterBothAcknowledged&&!h.duringTeardown),anchors=[];
 for(const h of eligible){
  const logs=uniqueEligibleLogs(s,h.head),trigger=triggerFor(h.head,logs);if(!trigger)continue;
  const p=poolMap.get(trigger.poolId),parent=s.headers.find(x=>x.head.hash===h.head.parentHash),issues=s.integrityIssues.filter(x=>x.blockHash===h.head.hash||x.reason==='header_gap_reorder_or_reorg');
  const removed=s.logs.some(l=>l.blockHash===h.head.hash&&l.removed);
  const logMismatch=logs.some(l=>l.blockNumber!==h.head.number);
  const orderingMismatch=logs.some((l,i)=>i>0&&(BigInt(l.transactionIndex)<BigInt(logs[i-1].transactionIndex)||(l.transactionIndex===logs[i-1].transactionIndex)!==(l.transactionHash===logs[i-1].transactionHash)));
  const bloom=assessHeaderLogScope({header:h.rawHeader,expectedHead:h.head,addresses,observedLogs:logs.map(l=>l.rawLog)});
  const reason=removed?'removed_log':issues.length?'contradictory_stream':logMismatch?'log_block_mismatch':orderingMismatch?'transaction_order_mismatch':bloom.status==='unavailable'?'header_bloom_contradiction':null;
  anchors.push({status:reason?'withheld':'provisional_observed_trigger',head:h.head,rawHeader:h.rawHeader,parent:parent?.head??null,parentRawHeader:parent?.rawHeader??null,poolId:p.poolId,venue:p.venue,token0:p.token0,token1:p.token1,feePips:p.feePips,trigger,qualifyingLogIdentities:logs.filter(l=>l.address===p.poolId&&l.kind==='Swap'&&BigInt(l.logIndex)<=BigInt(trigger.logIndex)).map(l=>({transactionHash:l.transactionHash,logIndex:l.logIndex,signedNativeUsdcDeltaUnits:l.signedNativeUsdcDeltaUnits})),streamLogCount:logs.length,streamLogs:logs.map(l=>l.rawLog),reason,providerCompletenessProven:false,currentVerified:false,executable:false});
  if(anchors.length===2)break;
 }
 const globalReason=!s.subs.head||!s.subs.logs||s.responses.get(4)!==true||s.responses.get(5)!==true?'missing_controls':s.integrityIssues.length?'stream_integrity_issue':null;
 if(globalReason)for(const a of anchors){a.status='withheld';a.reason=a.reason??globalReason;}
 return {status:globalReason==='missing_controls'?'withheld_missing_controls':globalReason?'withheld_stream_integrity':anchors.length?'observed_shock_anchors_requires_exact_reconciliation':'no_observed_trigger',anchors,missingAnchors:2-anchors.length,providerCompletenessProven:false,currentVerified:false,executable:false};
}
function projection(s){return {headers:s.headers,logs:s.logs,integrityIssues:s.integrityIssues,controls:s.requests.length,chainVerified:s.responses.get(1)==='0x2105',bothAcknowledged:!!s.subs.head&&!!s.subs.logs,bothUnsubscribed:s.responses.get(4)===true&&s.responses.get(5)===true,selection:select(s),providerCompletenessProven:false,currentVerified:false,executable:false};}
export function replayJournal(journal){
 ensure(Array.isArray(journal)&&journal.length<=bounds.headLimit+bounds.logLimit+10,'journal_limit');const s=initial();for(const row of journal)apply(s,row);return projection(s);
}
export function replayArchive(a){
 ensure(a?.schemaVersion===1&&['actual_dedicated_subscription','synthetic_transport_fixture'].includes(a.sourceType)&&eq(a.declaration,declaration())&&a.declarationSHA256===sha(Buffer.from(JSON.stringify(a.declaration,null,2)+'\n'))&&Number.isSafeInteger(a.captureDurationMs)&&a.captureDurationMs>=0&&a.captureDurationMs<=bounds.hardWallMs&&a.executable===false&&Buffer.byteLength(JSON.stringify(a))<=bounds.maxArchiveBytes,'archive_scope_invalid');
 const p=replayJournal(a.journal);ensure((a.journal.at(-1)?.elapsedMs??0)<=a.captureDurationMs&&eq(p,a.projection),'projection_mismatch');
 ensure(a.status===(p.bothAcknowledged&&p.bothUnsubscribed&&!p.integrityIssues.length&&['acquisition_deadline','head_limit','log_limit'].includes(a.reason)?'observed':'partial_or_unavailable'),'status_mismatch');return p;
}
function endpoint(e){const u=new URL(e);ensure(u.protocol==='wss:'&&u.hostname==='base-mainnet.g.alchemy.com'&&!u.port&&!u.username&&!u.password&&!u.hash&&!u.search&&/^\/v2\/[A-Za-z0-9_-]+$/.test(u.pathname),'dedicated_required');return u;}
async function run({url,agent,socketFactory,fixture=false}){
 const d=declaration(),s=initial(),journal=[],startedAt=new Date().toISOString(),mono=performance.now(),elapsed=()=>Math.floor(performance.now()-mono);
 let socket,finished=false,closing=false,reason=null,bytes=0,terminalTimer,acqTimer;const key=fixture?null:url.pathname.slice(4);
 return new Promise(resolve=>{
  function done(){if(finished)return;finished=true;clearTimeout(terminalTimer);clearTimeout(acqTimer);try{socket?.terminate()}catch{}const captureDurationMs=elapsed(),p=projection(s);if(captureDurationMs>bounds.hardWallMs)reason='hard_deadline_overrun';resolve({schemaVersion:1,sourceType:fixture?'synthetic_transport_fixture':'actual_dedicated_subscription',declaration:d,declarationSHA256:sha(Buffer.from(JSON.stringify(d,null,2)+'\n')),startedAt,captureDurationMs,status:p.bothAcknowledged&&p.bothUnsubscribed&&!p.integrityIssues.length&&['acquisition_deadline','head_limit','log_limit'].includes(reason)?'observed':'partial_or_unavailable',reason:reason??'incomplete_teardown',journal,projection:p,currentVerified:false,executable:false});}
  function record(direction,raw){const row={elapsedMs:elapsed(),direction,raw};ensure(row.elapsedMs<=bounds.hardWallMs&&bytes+Buffer.byteLength(raw)<=bounds.maxRawJournalBytes&&(!key||!raw.includes(key)),'archive_deadline_or_credentials');apply(s,row);journal.push(row);bytes+=Buffer.byteLength(raw);}
  function send(id,method,params){const raw=JSON.stringify({jsonrpc:'2.0',id,method,params});record('send',raw);socket.send(raw);}
  function teardown(why){if(finished||closing)return;closing=true;reason=why;clearTimeout(acqTimer);try{if(s.subs.head)send(4,'eth_unsubscribe',[s.subs.head]);if(s.subs.logs)send(5,'eth_unsubscribe',[s.subs.logs]);if(!s.subs.head||!s.subs.logs)done();}catch{reason='unsubscribe_send_failed';done();}}
  terminalTimer=setTimeout(()=>{if(!finished){reason=reason??'hard_deadline';done();}},bounds.terminalTimerMs);acqTimer=setTimeout(()=>teardown('acquisition_deadline'),bounds.acquisitionMs);
  try{socket=socketFactory(url,{agent,maxPayload:bounds.maxPayload,handshakeTimeout:10000,followRedirects:false});}catch{reason='connection_failed';done();return;}
  socket.on('open',()=>{if(finished)return;try{send(1,'eth_chainId',[]);}catch{teardown('chain_send_failed');}});
  socket.on('message',b=>{if(finished)return;if(elapsed()>=bounds.hardWallMs){reason='hard_deadline';done();return;}try{
   const raw=new TextDecoder('utf-8',{fatal:true}).decode(b);record('receive',raw);const m=JSON.parse(raw);
   if(m.id===1&&!closing){send(2,'eth_subscribe',['newHeads']);send(3,'eth_subscribe',['logs',{address:addresses}]);}
   if(!closing&&s.integrityIssues.length)teardown('stream_integrity_issue');else if(!closing&&s.headers.length===bounds.headLimit)teardown('head_limit');else if(!closing&&s.logs.length===bounds.logLimit)teardown('log_limit');
   if(closing&&s.responses.get(4)===true&&s.responses.get(5)===true)done();
  }catch(e){if(closing){reason='teardown_invalid_or_limit';done();}else teardown(/^[a-z_]+$/.test(e.message)?e.message:'invalid_or_refused_message');}});
  socket.on('error',()=>{reason='transport_error';done();});socket.on('close',()=>{if(!finished){reason='transport_closed';done();}});
 });
}
export function fixture(socketFactory){return run({url:new URL('wss://fixture.invalid/'),socketFactory,fixture:true});}
export function readArchive(path,expectedSHA){const raw=readFileSync(path);ensure(raw.length<=bounds.maxArchiveBytes&&sha(raw)===expectedSHA,'archive_digest_mismatch');const decoded=String(path).endsWith('.gz')?gunzipSync(raw,{maxOutputLength:bounds.maxArchiveBytes}):raw;const a=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(decoded));replayArchive(a);return a;}
// The independent future exact receipt lane is separate from the stream.
// No transport here. Caller must separately approve, capture and pin exact
// headers and all watched logs. A mismatch cannot substitute another anchor.
const headerAt=(raw,n,h)=>{const a=core(normalizeHead(raw));ensure(a.number===n&&a.hash===h&&reconstructHeaderHash(raw)===h,'exact_header_mismatch');return a;};
export function buildShockExactPlan(archive){
 const p=replayArchive(archive),s=p.selection;
 ensure(archive.status==='observed'&&s.status==='observed_shock_anchors_requires_exact_reconciliation','stream_selection_withheld');
 const anchors=s.anchors.filter(a=>a.status==='provisional_observed_trigger');ensure(anchors.length>0,'no_eligible_exact_anchor');
 const rows=[{method:'eth_chainId',params:[],role:'chain'}];
 for(const a of anchors){
  const parentTag='0x'+(BigInt(a.head.number)-1n).toString(16),eventTag='0x'+BigInt(a.head.number).toString(16);
  rows.push({method:'eth_getBlockByNumber',params:[parentTag,false],role:'parent_pre',eventHash:a.head.hash},{method:'eth_getBlockByNumber',params:[eventTag,false],role:'event_pre',eventHash:a.head.hash},{method:'eth_getLogs',params:[{blockHash:a.head.hash,address:addresses}],role:'event_logs',eventHash:a.head.hash},{method:'eth_getBlockByNumber',params:[eventTag,false],role:'event_post',eventHash:a.head.hash},{method:'eth_getBlockByNumber',params:[parentTag,false],role:'parent_post',eventHash:a.head.hash});
 }
 return {schemaVersion:1,status:'provisional_exact_header_log_plan',sourceType:archive.sourceType,streamDeclarationSHA256:archive.declarationSHA256,anchors:anchors.map(a=>({head:a.head,poolId:a.poolId,trigger:a.trigger})),rows:rows.map((r,i)=>({...r,id:i+1})),maxReads:11,providerCompletenessProven:false,currentVerified:false,executable:false,networkAuthorized:false};
}
export function reconcileShockSelection({archive,streamRawSHA256,exactJournal,exactJournalSHA256}={}){
 try{
  ensure(typeof streamRawSHA256==='string'&&/^[a-f0-9]{64}$/.test(streamRawSHA256)&&typeof exactJournalSHA256==='string'&&/^[a-f0-9]{64}$/.test(exactJournalSHA256),'source_digest_missing');
  ensure(sha(Buffer.from(JSON.stringify(archive,null,2)+'\n'))===streamRawSHA256&&sha(Buffer.from(exactJournal.map(r=>JSON.stringify(r)+'\n').join('')))===exactJournalSHA256,'source_digest_mismatch');
  const plan=buildShockExactPlan(archive);ensure(Array.isArray(exactJournal)&&exactJournal.length===plan.rows.length&&exactJournal.length<=plan.maxReads,'exact_journal_scope');
  let prior=null;for(const [i,row] of exactJournal.entries()){const p=plan.rows[i];ensure(row.id===p.id&&row.method===p.method&&eq(row.params,p.params)&&Object.hasOwn(row,'result')&&!row.error,'exact_request_scope_mismatch');const a=Date.parse(row.startedAt),b=Date.parse(row.finishedAt);ensure(Number.isFinite(a)&&Number.isFinite(b)&&b>=a&&(prior===null||a-prior>=520),'exact_journal_pace');prior=b;}
  ensure(exactJournal[0].result==='0x2105','wrong_chain');const results=[];
  for(const [i,p] of plan.anchors.entries()){
   const s=archive.projection.selection.anchors.find(a=>a.head.hash===p.head.hash),r=exactJournal.slice(1+i*5,1+i*5+5);
   try{
    const parent=headerAt(r[0].result,String(BigInt(s.head.number)-1n),s.head.parentHash),event=headerAt(r[1].result,s.head.number,s.head.hash);
    ensure(eq(event,s.head)&&event.parentHash===parent.hash&&eq(parent,headerAt(r[4].result,parent.number,parent.hash))&&eq(event,headerAt(r[3].result,event.number,event.hash)),'canonical_recheck_mismatch');
    const logs=r[2].result;ensure(Array.isArray(logs)&&logs.length<=1024,'exact_log_bound');const decoded=logs.map(l=>({...decodeWatchedLog(l),rawLog:l}));
    let prev=-1n,prevTx=-1n,lastHash=null;const txs=new Map();
    for(const l of decoded){const idx=BigInt(l.logIndex),tx=BigInt(l.transactionIndex);ensure(l.blockHash===event.hash&&l.blockNumber===event.number&&!l.removed&&idx>prev&&tx>=prevTx&&(tx===prevTx)===(l.transactionHash===lastHash)&&(!txs.has(l.transactionHash)||txs.get(l.transactionHash)===tx),'exact_log_order_or_scope');prev=idx;prevTx=tx;lastHash=l.transactionHash;txs.set(l.transactionHash,tx);}
    const observed=s.streamLogs.map(rawKey),actual=logs.map(rawKey);ensure(eq(observed,actual),'exact_stream_log_mismatch');
    const trigger=triggerFor(event,decoded);ensure(eq(trigger,s.trigger),'exact_trigger_mismatch');
    ensure(assessHeaderLogScope({header:r[1].result,expectedHead:event,addresses,observedLogs:logs}).status!=='unavailable','exact_bloom_contradiction');
    results.push({status:archive.sourceType==='synthetic_transport_fixture'?'synthetic_trigger_reconciled':'exact_trigger_reconciled',anchor:s,head:event,rawHeader:r[1].result,parent,parentRawHeader:r[0].result,eventLogCount:logs.length,exactLogReceiptSHA256:sha(JSON.stringify({method:r[2].method,params:r[2].params,result:logs})),exactJournalIds:r.map(x=>x.id),providerCompletenessProven:false,currentVerified:false,executable:false});
   }catch(e){results.push({status:'withheld',anchor:s,reason:/^[a-z_]+$/.test(e.message)?e.message:'exact_reconciliation_failed',providerCompletenessProven:false,currentVerified:false,executable:false});}
  }
  return {status:results.every(r=>r.status===(archive.sourceType==='synthetic_transport_fixture'?'synthetic_trigger_reconciled':'exact_trigger_reconciled'))?(archive.sourceType==='synthetic_transport_fixture'?'synthetic_triggers_reconciled':'all_observed_triggers_reconciled'):'withheld_or_mismatch',sourceType:archive.sourceType,streamRawSHA256,exactJournalSHA256,anchors:results,providerCompletenessProven:false,currentVerified:false,executable:false};
 }catch(e){return {status:'withheld',reason:/^[a-z_]+$/.test(e.message)?e.message:'invalid_exact_source',anchors:[],providerCompletenessProven:false,currentVerified:false,executable:false};}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{if(process.argv.length===3&&process.argv[2]==='--declaration')console.log(JSON.stringify(declaration(),null,2));else{
  ensure(process.argv.length===3&&/^[a-f0-9]{64}$/.test(process.argv[2]),'approved_declaration_hash_required');
  const d=readFileSync(new URL(prefix+'declaration.json',root));ensure(sha(d)===process.argv[2]&&eq(JSON.parse(d),declaration())&&d.toString()===JSON.stringify(declaration(),null,2)+'\n','declaration_mismatch');
  const out=new URL(prefix+'result.json',root),gz=new URL(prefix+'result.json.gz',root);ensure(!existsSync(out)&&!existsSync(gz),'fixed_sample_already_retained');
  const u=new URL(process.env.BASE_RPC_URL||'');ensure(u.protocol==='https:','dedicated_required');u.protocol='wss:';
  const actual=await run({url:endpoint(u),agent:process.env.HTTPS_PROXY?new ProxyAgent(process.env.HTTPS_PROXY):undefined,socketFactory:(url,opts)=>new WebSocket(url,opts)});
  const raw=Buffer.from(JSON.stringify(actual,null,2)+'\n');ensure(raw.length<=bounds.maxArchiveBytes,'archive_limit');writeFileSync(raw.length>100000?gz:out,raw.length>100000?gzipSync(raw):raw,{flag:'wx'});replayArchive(actual);
  console.log(JSON.stringify({status:actual.status,reason:actual.reason,durationMs:actual.captureDurationMs,controls:actual.projection.controls,heads:actual.projection.headers.length,logs:actual.projection.logs.length,selection:actual.projection.selection.status,anchors:actual.projection.selection.anchors.map(a=>({head:a.head,poolId:a.poolId,trigger:a.trigger,status:a.status,reason:a.reason}))}));
 }}catch{console.error('Bounded shock subscription unavailable');process.exitCode=1;}
}

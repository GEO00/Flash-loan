// Bounded read-only live timing trial. Historical state/amount parity is a
// precondition, not current quoter, lender, execution or trading evidence.
import {readFileSync,existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
import {pathToFileURL} from 'node:url';
import {performance} from 'node:perf_hooks';
import {keccak256,getAddress} from 'ethers';
import WebSocket from 'ws';
import ProxyAgent from 'https-proxy-agent';
import {normalizeHead} from './canonical-head-sample.mjs';
import {comparePinnedLocalV3} from './v3-local-parity.mjs';

const declarationFile='base-2026-12-31-v3-live-state-trial-declaration.json';
const archiveDir=new URL('../docs/evidence/',import.meta.url);
const MULTICALL_FIXED='0x091e99cb1C49331a94dD62755D168E941AbD0693';
const POOLS=['0x29ed55b18af0add137952cb3e29fb77b32fce426','0x06959273e9a65433de71f5a452d529544e07ddd0'];
const TOKENS=['0x833589fcd6edb6e08f4c7c32d4f71b54bda02913','0xd9aaec86b65d86f6a7b5b1b0c42ffa531710b6ca'];
const principal='10000000';
const bounds=Object.freeze({maxAttempts:3,maxHeadNotifications:96,maxRpcRequestsIncludingSubscription:12,maxDurationMs:30000,attemptTimeoutMs:5000,unsubscribeDeadlineMs:3000,maxPayloadBytes:600000});
const assert=(ok,code)=>{if(!ok)throw Error(code);};
const sha256=b=>createHash('sha256').update(b).digest('hex');
const hexDigest=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v)&&!/^0+$/.test(v);
const codeDigest=v=>typeof v==='string'&&/^0x[a-f0-9]{64}$/.test(v)&&!/^0x0+$/.test(v);
const eq=(a,b)=>a?.number===b?.number&&a?.hash===b?.hash&&a?.parentHash===b?.parentHash&&a?.timestampSeconds===b?.timestampSeconds;
const sameAddress=(a,b)=>typeof a==='string'&&typeof b==='string'&&a.toLowerCase()===b.toLowerCase();
const blockTag=h=>'0x'+BigInt(h.number).toString(16);
const exactBytes=(name)=>sha256(readFileSync(new URL(name,import.meta.url)));
const notice='Bounded amount-only live observations. The last observed head is stream-relative, not canonical finality. No live quoter comparison, current loan availability, actual gas, net profitability, replay admission, or execution evidence. Target pool/lens runtime hashes are not rechecked in this trial; only fixed multicall runtime identity is checked at each head.';

async function prepare(){
 const aggregate=await import('./v3-state-aggregate.mjs');
 const search=await import('./local-route-search.mjs');
 assert(typeof aggregate.verifyHistoricalParity==='function'&&typeof aggregate.aggregateParams==='function'&&typeof aggregate.decodeAggregate==='function'&&typeof aggregate.decodeStateResults==='function'&&typeof aggregate.buildFixedCalls==='function'&&typeof search.searchLocalRoutes==='function','live_trial_parity_unavailable');
 const proof=await aggregate.verifyHistoricalParity(),amountParity=await comparePinnedLocalV3();
 assert(proof?.status==='exact_state_getter_parity'&&proof.totalSubcalls===84&&proof.matchedSubcalls===84&&proof.blocks===3&&proof.sourceBytecodeEquivalence===false&&proof.executable===false&&codeDigest(proof.codeHash)&&hexDigest(proof.declarationSHA256)&&hexDigest(proof.resultSHA256)&&hexDigest(proof.journalSHA256),'historical_aggregate_parity_not_established');
 assert(amountParity.status==='exact_amount_parity'&&amountParity.totalLegs===6&&amountParity.matchedLegs===6&&amountParity.executable===false,'historical_amount_parity_not_established');
 assert(sameAddress(aggregate.MULTICALL,MULTICALL_FIXED)&&aggregate.buildFixedCalls().length===28,'aggregate_scope_changed');
 const declaration={
  schemaVersion:1,purpose:'Compare bounded live aggregate-state acquisition and amount arithmetic against head arrival; no opportunity/trading eligibility.',
  provider:'alchemy_base_mainnet_api_key',chainId:8453,transport:'dedicated_websocket_newHeads_and_fixed_read_only_requests',bounds,
  selection:'First three eligible contiguous newHeads while idle; retain but never queue later heads; no retries, no fallback, stop on provider or invalid-state response.',
  scope:{multicall:getAddress(MULTICALL_FIXED),principalUsdcUnits:principal,tokenAddresses:TOKENS,poolAddresses:POOLS,maxHops:2,maximumPaths:16,maximumQuoteCalls:32,bitmapWords:[-1,0],subcallCount:28,outerGasLimit:'0xe4e1c0'},
  historicalParity:{stateGettersMatched:84,stateGettersTotal:84,codeHash:proof.codeHash,declarationSHA256:proof.declarationSHA256,resultSHA256:proof.resultSHA256,journalSHA256:proof.journalSHA256,sourceBytecodeEquivalence:false,amountLegsMatched:6,amountLegsTotal:6,amountDeclarationSHA256:amountParity.declarationSHA256,stateRawSHA256:amountParity.stateRawSHA256,eventArchiveSHA256:amountParity.eventArchiveSHA256},
  sourceSHA256:{aggregate:exactBytes('./v3-state-aggregate.mjs'),arithmetic:exactBytes('./v3-local-quote.mjs'),search:exactBytes('./local-route-search.mjs'),parity:exactBytes('./v3-local-parity.mjs'),state:exactBytes('./v3-local-state.mjs'),stateNormalize:exactBytes('./v3-local-state-normalize.mjs'),eventEnvelope:exactBytes('./event-route-envelope.mjs'),liveTrial:exactBytes('./v3-live-state-trial.mjs')},
  readPlan:'At each selected hash, one fixed multicall code check and one exact-hash aggregate call issued together. Strict code and ABI verification before decoding, then one pinned-by-number header recheck. No state overrides or transactions. Both exact orderings are locally estimated using fixed state snapshots; no quote eligibility.',
  executable:false
 };
 return {aggregate,search,declaration};
}
// Build one exact predeclared scope only AFTER immutable historical parity
// checks. The caller must retain its raw bytes and digest BEFORE networking.
export async function buildV3LiveTrialDeclaration(){return (await prepare()).declaration;}
function checkDeclaration(bytes,expectedSHA256,declaration){
 assert(Buffer.isBuffer(bytes)&&bytes.length>0&&bytes.length<64*1024&&hexDigest(expectedSHA256)&&sha256(bytes)===expectedSHA256,'live_trial_declaration_sha_mismatch');
 assert(isDeepStrictEqual(JSON.parse(bytes.toString('utf8')),declaration),'live_trial_declaration_scope_or_code_changed');
}
function classifyRows(search,head,latest){
 assert(search?.executable===false&&Array.isArray(search.rows)&&search.rows.length===2&&eq(search.block,head)&&search.coverage?.distinctPoolPaths===2&&search.coverage?.possiblePathSizeRows===2&&search.coverage?.attemptedRows===2&&search.coverage?.unsearchedRows===0,'local_search_scope_mismatch');
 const expected=POOLS.map((p,i)=>[p,POOLS[1-i]].join(':'));
 const seen=new Set(),fresh=eq(head,latest);
 return search.rows.map(row=>{
  assert(row.executable===false&&row.principalUnits===principal&&Array.isArray(row.tokenOrder)&&row.tokenOrder.length===3&&row.tokenOrder.every((t,i)=>sameAddress(t,TOKENS[i%2]))&&Array.isArray(row.poolIds)&&row.poolIds.length===2,'local_search_scope_mismatch');
  const key=row.poolIds.map(a=>a.toLowerCase()).join(':');
  assert(expected.includes(key)&&!seen.has(key),'local_search_scope_mismatch');seen.add(key);
  assert(['local_amount_estimate_only','unavailable','withheld'].includes(row.status),'local_search_status_invalid');
  return {...row,decision:row.status==='local_amount_estimate_only'?(fresh?'local_amount_estimate_only':'superseded_by_observed_head'):'unavailable',
   observedCurrentQuoter:false,loanAvailability:{status:'unknown'},actualExecutionGasUsdcUnits:null,estimatedNetUsdcUnits:null,candidateEligible:false,executable:false};
 });
}
async function acquireAtHead(head,rpc,{aggregate,search,declaration}){
 const params=aggregate.aggregateParams(head.hash);
 assert(Array.isArray(params)&&params.length===2&&params[1]===head.hash&&sameAddress(params[0].to,MULTICALL_FIXED)&&params[0].gas===declaration.scope.outerGasLimit,'aggregate_scope_changed');
 const started=performance.now();
 const [code,raw]=await Promise.all([rpc('eth_getCode',[aggregate.MULTICALL,head.hash]),rpc('eth_call',params)]);
 assert(typeof code==='string'&&/^0x(?:[0-9a-f]{2})+$/i.test(code)&&keccak256(code)===declaration.historicalParity.codeHash,'multicall_runtime_changed');
 const state=aggregate.decodeStateResults(aggregate.decodeAggregate(head.number,raw),head);
 assert(state?.executable===false&&Array.isArray(state.snapshots)&&state.snapshots.length===2&&state.snapshots.every((s,i)=>sameAddress(s.poolAddress,POOLS[i])&&s.block.number===head.number&&s.block.hash===head.hash),'aggregate_state_identity_mismatch');
 const pinned=normalizeHead(await rpc('eth_getBlockByNumber',[blockTag(head),false]));
 assert(eq(pinned,head),'canonical_recheck_mismatch');
 const beforeArithmetic=performance.now();
 const result=await search.searchLocalRoutes({snapshots:state.snapshots,amountsUsdcUnits:[principal],maxHops:2,maximumPaths:16,maximumQuoteCalls:32});
 return {state,codeHash:keccak256(code),search:result,canonicalRecheckMatched:true,acquisitionDurationMs:beforeArithmetic-started,arithmeticDurationMs:performance.now()-beforeArithmetic,executable:false};
}

function endpointUrl(endpoint){
 let url;try{url=new URL(endpoint);}catch{throw Error('dedicated_endpoint_required');}
 assert(url.protocol==='wss:'&&url.hostname==='base-mainnet.g.alchemy.com'&&!url.port&&!url.username&&!url.password&&!url.hash&&!url.search&&/^\/v2\/[A-Za-z0-9_-]+$/.test(url.pathname),'dedicated_endpoint_required');
 return url;
}
async function runScheduler({url,agent,socketFactory,acquire,paramsAtHead,declarationSHA256,declaration,fixture=false}){
 const wall=Date.now(),mono=performance.now(),elapsed=()=>Math.round(performance.now()-mono);
 const heads=[],attempts=[],journal=[],pending=new Map();
 const key=fixture?null:url.pathname.slice(4);
 return new Promise(resolve=>{
  let socket,sub=null,chain=false,unsubscribed=false,finished=false,closing=false,inFlight=false,reason=null,id=1,requests=0,unsubscribeTimer,attemptTimer;
  // Reserve the final three seconds for one best-effort unsubscription;
  // hard timer also bounds teardown if an acknowledgement never arrives.
  const hardDeadline=setTimeout(()=>{reason=reason||'sample_deadline';done();},bounds.maxDurationMs);
  const acquisitionDeadline=setTimeout(()=>stop('sample_deadline'),bounds.maxDurationMs-bounds.unsubscribeDeadlineMs);
  function abandonPending(){
   for(const [i,p] of pending){pending.delete(i);if(p.j){p.j.error='abandoned_after_stop';p.j.finishedElapsedMs=elapsed();}p.reject(Error('abandoned_after_stop'));}
  }
  function done(){
   if(finished)return;finished=true;clearTimeout(hardDeadline);clearTimeout(acquisitionDeadline);clearTimeout(unsubscribeTimer);clearTimeout(attemptTimer);
   abandonPending();try{socket?.terminate();}catch{}
   for(const a of attempts)if(a.freshness===null){a.freshness='unavailable';a.reason=reason||'incomplete_at_stop';a.completedElapsedMs=elapsed();a.durationMs=a.completedElapsedMs-a.triggerElapsedMs;}
   resolve({schemaVersion:1,sourceType:fixture?'synthetic_transport_fixture':'live_aggregate_state_trial',provider:fixture?null:'alchemy_base_mainnet_api_key',declarationSHA256,declaration,chainId:chain?8453:null,status:!reason&&unsubscribed&&attempts.length===bounds.maxAttempts?'observed':'unavailable_or_partial',reason,
    startedAt:new Date(wall).toISOString(),finishedAt:new Date().toISOString(),requests,unsubscribed,heads,attempts,journal,positiveCandidates:0,targetPoolLensRuntimeReverified:false,sourceBytecodeEquivalence:false,executable:false,notice});
  }
  function send(method,params,scope=null){
   assert(!finished&&!closing&&requests<bounds.maxRpcRequestsIncludingSubscription-1,'request_budget_or_closed');
   const requestId=id++;requests++;
   const j=scope===null?null:{attempt:scope,method,params:structuredClone(params),startedElapsedMs:elapsed()};
   if(j)journal.push(j);
   return new Promise((resolve,reject)=>{
    pending.set(requestId,{resolve,reject,j,method});
    try{socket.send(JSON.stringify({jsonrpc:'2.0',id:requestId,method,params}));}
    catch{pending.delete(requestId);if(j){j.error='transport_send_failed';j.finishedElapsedMs=elapsed();}reject(Error('transport_send_failed'));}
   });
  }
  function stop(why){
   if(finished||closing)return;closing=true;reason=why;clearTimeout(acquisitionDeadline);clearTimeout(attemptTimer);
   abandonPending();
   if(sub&&socket?.readyState===WebSocket.OPEN&&requests<bounds.maxRpcRequestsIncludingSubscription){
    const unsubId=id++;requests++;
    pending.set(unsubId,{method:'eth_unsubscribe',j:null,resolve:r=>{unsubscribed=r===true;if(!unsubscribed)reason=reason||'unsubscribe_failed';done();},reject:()=>{reason=reason||'unsubscribe_failed';done();}});
    try{socket.send(JSON.stringify({jsonrpc:'2.0',id:unsubId,method:'eth_unsubscribe',params:[sub]}));unsubscribeTimer=setTimeout(()=>{reason=reason||'unsubscribe_timeout';done();},Math.max(1,Math.min(bounds.unsubscribeDeadlineMs,bounds.maxDurationMs-elapsed())));}
    catch{reason=reason||'unsubscribe_failed';done();}
   }else done();
  }
  function launch(h){
   inFlight=true;const a={index:attempts.length,head:h,triggerElapsedMs:h.elapsedMs,freshness:null,state:null,rows:null,reason:null};attempts.push(a);
   const sent=new Set(),allowed=paramsAtHead(h);
   const rpc=(method,params)=>{
    assert(Object.hasOwn(allowed,method)&&!sent.has(method)&&isDeepStrictEqual(params,allowed[method]),'fixed_live_read_scope_refused');
    sent.add(method);return send(method,params,a.index);
   };
   attemptTimer=setTimeout(()=>stop('attempt_timeout'),bounds.attemptTimeoutMs);
   Promise.resolve().then(()=>acquire(h,rpc)).then(result=>{
    if(finished||closing)return;
    assert(sent.size===3&&result?.executable===false&&result.canonicalRecheckMatched===true,'incomplete_live_state_reads');
    const latest=heads.at(-1),rows=classifyRows(result.search,h,latest);
    clearTimeout(attemptTimer);a.state=result.state;a.rows=rows;a.coverage=result.search.coverage;
    a.multicallRuntimeKeccak256=result.codeHash;a.canonicalRecheckMatched=true;a.targetPoolLensRuntimeReverified=false;a.sourceBytecodeEquivalence=false;
    a.acquisitionDurationMs=result.acquisitionDurationMs??null;a.arithmeticDurationMs=result.arithmeticDurationMs??null;
    a.receiptSHA256=sha256(JSON.stringify(journal.filter(r=>r.attempt===a.index)));
    a.completedElapsedMs=elapsed();a.durationMs=a.completedElapsedMs-a.triggerElapsedMs;a.latestHeadAtCompletion=latest.number;
    a.freshness=eq(h,latest)?'same_latest_observed_head':'superseded_by_observed_head';inFlight=false;
    if(attempts.length===bounds.maxAttempts)stop(null);
   }).catch(e=>{if(!finished&&!closing){const safe=['multicall_runtime_changed','canonical_recheck_mismatch','aggregate_state_identity_mismatch','aggregate_scope_changed','fixed_live_read_scope_refused','local_search_scope_mismatch','local_search_status_invalid','incomplete_live_state_reads'];a.reason=safe.includes(e?.message)?e.message:'state_decode_or_local_search_unavailable';stop(a.reason);}});
  }
  try{socket=socketFactory(url,{agent,handshakeTimeout:10000,maxPayload:bounds.maxPayloadBytes,followRedirects:false});}
  catch{reason='connection_failed';done();return;}
  socket.on('open',()=>{
   if(finished||closing)return;
   send('eth_chainId',[]).then(r=>{assert(r==='0x2105','wrong_chain');chain=true;return send('eth_subscribe',['newHeads']);}).then(r=>{assert(typeof r==='string'&&/^0x[0-9a-f]{1,128}$/i.test(r),'invalid_subscription');sub=r;}).catch(()=>stop('chain_or_subscription_unavailable'));
  });
  socket.on('message',b=>{
   if(finished)return;let text,m;
   try{text=b.toString();assert(Buffer.byteLength(text)<=bounds.maxPayloadBytes&&(!key||!text.includes(key)),'rpc_payload_refused');m=JSON.parse(text);}catch{stop('malformed_or_refused_envelope');return;}
   if(m?.jsonrpc!=='2.0'){stop('malformed_envelope');return;}
   if(Object.hasOwn(m,'id')){
    const p=pending.get(m.id);if(!p){if(!closing)stop('unknown_response_id');return;}
    pending.delete(m.id);if(p.j)p.j.finishedElapsedMs=elapsed();
    if(m.error||!Object.hasOwn(m,'result')){if(p.j)p.j.error='provider_rpc_error';p.reject(Error('provider_rpc_error'));if(!closing)stop('provider_rpc_error');return;}
    if(p.j)p.j.result=m.result;p.resolve(m.result);return;
   }
   if(closing)return;
   if(m.method!=='eth_subscription'||!sub||m.params?.subscription!==sub){stop('unexpected_notification');return;}
   let h;try{h={...normalizeHead(m.params.result),elapsedMs:elapsed(),receivedWallMs:Date.now()};}catch{stop('malformed_header');return;}
   if(heads.length>=bounds.maxHeadNotifications){stop('notification_budget');return;}
   const prev=heads.at(-1);heads.push(h);const age=h.receivedWallMs-h.timestampSeconds*1000;
   if(age< -15000||age>120000||prev&&(BigInt(h.number)!==BigInt(prev.number)+1n||h.parentHash!==prev.hash||h.timestampSeconds<prev.timestampSeconds)){stop('noncontiguous_or_stale_header');return;}
   if(!inFlight&&attempts.length<bounds.maxAttempts){try{launch(h);}catch{stop('fixed_live_read_scope_refused');}}
  });
  socket.on('error',()=>{if(!finished){reason=reason||'transport_error';done();}});
  socket.on('close',()=>{if(!finished){reason=reason||'transport_closed';done();}});
 });
}
// Production lane cannot inject evidence, code, addresses or request plan.
// Exact immutable historical proof and predeclared source digests are checked
// before opening even a mock socket.
export async function sampleV3LiveState(endpoint,{expectedDeclarationSHA256,agent,socketFactory=(url,opts)=>new WebSocket(url,opts)}={}){
 const url=endpointUrl(endpoint),ctx=await prepare(),bytes=readFileSync(new URL(declarationFile,archiveDir));
 checkDeclaration(bytes,expectedDeclarationSHA256,ctx.declaration);
 return runScheduler({url,agent,socketFactory,declarationSHA256:expectedDeclarationSHA256,declaration:ctx.declaration,
  acquire:(h,rpc)=>acquireAtHead(h,rpc,ctx),
  paramsAtHead:h=>({eth_getCode:[ctx.aggregate.MULTICALL,h.hash],eth_call:ctx.aggregate.aggregateParams(h.hash),eth_getBlockByNumber:[blockTag(h),false]})});
}
// Fixture-only seam: a reserved invalid URL and explicit synthetic label.
// It cannot be used as a production evidence path.
export async function sampleV3LiveStateFixture({socketFactory,acquire}){
 assert(typeof socketFactory==='function'&&typeof acquire==='function','fixture_required');
 return runScheduler({url:new URL('wss://fixture.invalid/'),socketFactory,acquire,fixture:true,declarationSHA256:null,declaration:null,
  paramsAtHead:h=>({eth_getCode:[MULTICALL_FIXED,h.hash],eth_call:[{to:MULTICALL_FIXED,data:'0x1234',gas:'0xe4e1c0'},h.hash],eth_getBlockByNumber:[blockTag(h),false]})});
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{
  if(process.argv.length===3&&process.argv[2]==='--declaration'){console.log(JSON.stringify(await buildV3LiveTrialDeclaration(),null,2));}
  else{
   assert(process.argv.length===3&&hexDigest(process.argv[2]),'fixed_declaration_sha_required');assert(!existsSync(new URL('base-2026-12-31-v3-live-state-trial-result.json',archiveDir))&&!existsSync(new URL('base-2026-12-31-v3-live-state-trial-result.json.gz',archiveDir)),'fixed_live_trial_already_retained');const url=new URL(process.env.BASE_RPC_URL||'');assert(url.protocol==='https:','dedicated_endpoint_required');url.protocol='wss:';
   const report=await sampleV3LiveState(url.href,{expectedDeclarationSHA256:process.argv[2],agent:process.env.HTTPS_PROXY?new ProxyAgent(process.env.HTTPS_PROXY):undefined});console.log(JSON.stringify(report,null,2));if(report.status!=='observed')process.exitCode=1;
  }
 }catch{console.error('Bounded dedicated local-state trial unavailable');process.exitCode=1;}
}

// Fixed, bounded read-only live-head quote timing. No execution path.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {performance} from 'node:perf_hooks';
import {Interface,getAddress} from 'ethers';
import WebSocket from 'ws';
import ProxyAgent from 'https-proxy-agent';
import {BASE} from './scanner.mjs';
import {PANCAKE_BASE} from './venues/pancake.mjs';
import {INTERMEDIATES} from './market-matrix.mjs';
import {normalizeHead} from './canonical-head-sample.mjs';
const DECLARATION_SHA='ce682eb4e87b81a05bce3f448be7efeb95f35c7283a66a95363959a311b9894d';
const dBytes=readFileSync(new URL('../docs/evidence/base-2026-12-31-event-quote-declaration.json',import.meta.url));
if(createHash('sha256').update(dBytes).digest('hex')!==DECLARATION_SHA)throw Error('declaration_changed');
const d=JSON.parse(dBytes);
const UNI_FACTORY='0x33128a8fC17869897dcE68Ed026d694621f6FDfD';
const inToken=getAddress(BASE.usdc),outToken=getAddress(INTERMEDIATES.USDbC.address),input=BigInt(d.scope.principalUnits);
const expected=d.scope.route.map(x=>getAddress(x.pool)),fee=d.scope.route[0].fee;
const ABI=new Interface(['function decimals() view returns(uint8)','function getPool(address,address,uint24) view returns(address)','function FLASHLOAN_PREMIUM_TOTAL() view returns(uint128)','function quoteExactInputSingle((address tokenIn,address tokenOut,uint256 amountIn,uint24 fee,uint160 sqrtPriceLimitX96)) returns(uint256 amountOut,uint160 sqrtPriceX96After,uint32 initializedTicksCrossed,uint256 gasEstimate)']);
function decode(fn,raw,words){
 if(typeof raw!=='string'||!/^0x[0-9a-f]+$/i.test(raw)||raw.length!==2+64*words)throw Error('invalid_contract_result');
 const result=ABI.decodeFunctionResult(fn,raw);
 if(ABI.encodeFunctionResult(fn,result).toLowerCase()!==raw.toLowerCase())throw Error('noncanonical_contract_result');
 return result;
}
const eq=(a,b)=>a?.number===b?.number&&a?.hash===b?.hash&&a?.parentHash===b?.parentHash&&a?.timestampSeconds===b?.timestampSeconds;
function assert(ok,why){if(!ok)throw Error(why);}
const quoteFn='quoteExactInputSingle';
const MAX=(1n<<255n)-1n,MIN_CLAMP=4295128740n,MAX_CLAMP=1461446703485210103287273052203988822378723970341n;
const feeCeil=(n,bps)=>(n*bps+9999n)/10000n;
// Exact-hash pin (string documented by Alchemy Base eth_call). No numeric
// fallback or alternate target. Current registrations checked at each attempt.
export async function readFixedPath(head,rpc){
 const call=(to,fn,args=[])=>rpc('eth_call',[{to:getAddress(to),data:ABI.encodeFunctionData(fn,args)},head.hash]);
 const [p1,p2,u1,u2,f]=await Promise.all([
  call(PANCAKE_BASE.factory,'getPool',[inToken,outToken,fee]),
  call(UNI_FACTORY,'getPool',[inToken,outToken,fee]),
  call(inToken,'decimals'),call(outToken,'decimals'),call(BASE.aavePool,'FLASHLOAN_PREMIUM_TOTAL')
 ]);
 assert(getAddress(decode('getPool',p1,1)[0])===expected[0]&&getAddress(decode('getPool',p2,1)[0])===expected[1],'registration_changed');
 assert(decode('decimals',u1,1)[0]===6n&&decode('decimals',u2,1)[0]===6n,'precision_changed');
 const bps=decode('FLASHLOAN_PREMIUM_TOTAL',f,1)[0];assert(bps<=1000n,'invalid_loan_fee');
 async function quote(quoter,tokenIn,tokenOut,n,pancake){
  assert(n>0n&&n<=MAX,'invalid_quote_input');
  const [returned,price,,gasEstimate]=decode(quoteFn,await call(quoter,quoteFn,[[tokenIn,tokenOut,n,fee,0n]]),4);
  assert(returned>0n&&price>MIN_CLAMP&&price<MAX_CLAMP&&(!pancake||gasEstimate>0n),'unusable_or_clipped_quote');return returned;
 }
 const intermediate=await quote(PANCAKE_BASE.quoter,inToken,outToken,input,true);
 const returned=await quote(BASE.uniswapQuoter,outToken,inToken,intermediate,false);
 const pinned=normalizeHead(await rpc('eth_getBlockByNumber',['0x'+BigInt(head.number).toString(16),false]));
 assert(eq(pinned,head),'canonical_recheck_mismatch');
 const gas=BigInt(d.assumedGasReserveUsdcUnits),loan=feeCeil(input,bps);
 return {principalUnits:String(input),intermediateUnits:String(intermediate),returnedUnits:String(returned),
  grossUsdcUnits:String(returned-input),observedLoanFeeBps:String(bps),estimatedLoanFeeUsdcUnits:String(loan),
  assumedGasReserveUsdcUnits:String(gas),estimatedNetUsdcUnits:String(returned-input-loan-gas),
  actualGasUsdcUnits:null,loanAvailability:null,exactHashPin:true,canonicalRecheckMatched:true,executable:false};
}
export function classifyFreshness(head,latest,complete,streamValid){
 if(!complete||!streamValid)return 'unavailable';
 return eq(head,latest)?'same_latest_observed_head':'superseded_by_observed_head';
}
export async function sampleEventQuote(endpoint,{agent,socketFactory=(url,opts)=>new WebSocket(url,opts)}={}){
 const url=new URL(endpoint);
 assert(url.protocol==='wss:'&&url.hostname==='base-mainnet.g.alchemy.com'&&!url.port&&!url.username&&!url.password&&!url.hash&&!url.search&&/^\/v2\/[A-Za-z0-9_-]+$/.test(url.pathname),'dedicated_endpoint_required');
 const wall=Date.now(),mono=performance.now(),elapsed=()=>Math.round(performance.now()-mono);
 const heads=[],attempts=[],journal=[],pending=new Map();
 return new Promise(resolve=>{
  let socket,sub=null,chain=false,unsubscribed=false,finished=false,closing=false,streamValid=true,inFlight=false,reason=null,id=1,requests=0,unsubTimer,attemptTimer;
  let deadline=setTimeout(()=>stop('sample_deadline'),d.sampleDeadlineMs);
  function send(method,params,{scope=null,control=false}={}){
   assert(!finished&&!closing&&requests<d.maxRpcRequestsIncludingSubscription-1,'request_budget_or_closed');
   const requestId=id++;requests++;
   const j=control?null:{attempt:scope,method,params,startedElapsedMs:elapsed()};if(j)journal.push(j);
   return new Promise((res,rej)=>{
    pending.set(requestId,{res,rej,j,method});
    try{socket.send(JSON.stringify({jsonrpc:'2.0',id:requestId,method,params}));}
    catch{pending.delete(requestId);if(j){j.error='transport_send_failed';j.finishedElapsedMs=elapsed();}rej(Error('transport_send_failed'));}
   });
  }
  function abandonPending(){
   for(const [i,p] of pending){pending.delete(i);if(p.j){p.j.error='abandoned_after_stop';p.j.finishedElapsedMs=elapsed();}p.rej(Error('abandoned_after_stop'));}
  }
  function done(){
   if(finished)return;finished=true;clearTimeout(deadline);clearTimeout(unsubTimer);clearTimeout(attemptTimer);
   abandonPending();try{socket?.terminate();}catch{}
   for(const a of attempts)if(a.freshness===null){a.freshness='unavailable';a.reason='incomplete_at_stop';a.completedElapsedMs=elapsed();a.durationMs=a.completedElapsedMs-a.triggerElapsedMs;}
   resolve({provider:d.provider,host:'base-mainnet.g.alchemy.com',declarationSHA256:DECLARATION_SHA,chainId:chain?8453:null,
    status:!reason&&unsubscribed&&attempts.length===d.maxAttempts?'observed':'unavailable_or_partial',reason,startedAt:new Date(wall).toISOString(),finishedAt:new Date().toISOString(),unsubscribed,
    requests,heads,attempts,journal,executable:false,notice:'Same latest observed head is only relative to the bounded incoming stream. This sample cannot establish executable quotes, actual costs, finality, or profitability.'});
  }
  function stop(why){
   if(finished||closing)return;closing=true;reason=why;clearTimeout(deadline);clearTimeout(attemptTimer);
   if(why)streamValid=false;
   abandonPending();
   if(sub&&socket?.readyState===WebSocket.OPEN&&requests<d.maxRpcRequestsIncludingSubscription){
    const unsubId=id++;requests++;
    pending.set(unsubId,{method:'eth_unsubscribe',j:null,res:r=>{unsubscribed=r===true;if(!unsubscribed)reason=reason||'unsubscribe_failed';done();},rej:()=>{reason=reason||'unsubscribe_failed';done();}});
    try{socket.send(JSON.stringify({jsonrpc:'2.0',id:unsubId,method:'eth_unsubscribe',params:[sub]}));unsubTimer=setTimeout(()=>{reason=reason||'unsubscribe_timeout';done();},d.unsubscribeDeadlineMs);}
    catch{reason=reason||'unsubscribe_failed';done();}
   }else done();
  }
  function launch(h){
   inFlight=true;const a={index:attempts.length,head:h,triggerElapsedMs:h.elapsedMs,freshness:null,quote:null,reason:null};attempts.push(a);
   attemptTimer=setTimeout(()=>{a.reason='attempt_timeout';stop('attempt_timeout');},d.attemptTimeoutMs);
   const rpc=(method,params)=>{
    assert(method==='eth_call'||method==='eth_getBlockByNumber','read_method_refused');
    return send(method,params,{scope:a.index});
   };
   readFixedPath(h,rpc).then(quote=>{
    if(finished||closing)return;clearTimeout(attemptTimer);a.quote=quote;a.completedElapsedMs=elapsed();a.durationMs=a.completedElapsedMs-a.triggerElapsedMs;
    a.latestHeadAtCompletion=heads.at(-1).number;a.freshness=classifyFreshness(h,heads.at(-1),true,streamValid);inFlight=false;
    if(attempts.length===d.maxAttempts)stop(null);
   }).catch(()=>{if(finished||closing)return;clearTimeout(attemptTimer);a.freshness='unavailable';a.reason='pinned_path_read_or_validation_failed';a.completedElapsedMs=elapsed();a.durationMs=a.completedElapsedMs-a.triggerElapsedMs;stop(a.reason);});
  }
  try{socket=socketFactory(url,{agent,handshakeTimeout:10000,maxPayload:600000,followRedirects:false});}catch{reason='connection_failed';done();return;}
  socket.on('open',()=>{if(finished||closing)return;send('eth_chainId',[],{control:true}).then(r=>{assert(r==='0x2105','wrong_chain');chain=true;return send('eth_subscribe',['newHeads'],{control:true});}).then(r=>{assert(typeof r==='string'&&/^0x[0-9a-f]{1,128}$/i.test(r),'invalid_subscription');sub=r;}).catch(()=>stop('chain_or_subscription_unavailable'));});
  socket.on('message',b=>{
   if(finished)return;let m;try{m=JSON.parse(b.toString());}catch{stop('malformed_envelope');return;}
   if(m?.jsonrpc!=='2.0'){stop('malformed_envelope');return;}
   if(Object.hasOwn(m,'id')){
    const p=pending.get(m.id);if(!p){if(!closing)stop('unknown_response_id');return;}
    pending.delete(m.id);if(p.j)p.j.finishedElapsedMs=elapsed();
    if(m.error||!Object.hasOwn(m,'result')){if(p.j)p.j.error='provider_rpc_error';p.rej(Error('provider_rpc_error'));if(!closing)stop('provider_rpc_error');return;}
    if(p.j)p.j.result=m.result;p.res(m.result);return;
   }
   if(closing)return;
   if(m.method!=='eth_subscription'||!sub||m.params?.subscription!==sub){stop('unexpected_notification');return;}
   let h;try{h={...normalizeHead(m.params.result),elapsedMs:elapsed(),receivedWallMs:Date.now()};}catch{stop('malformed_header');return;}
   if(heads.length>=d.maxHeadNotifications){stop('notification_budget');return;}
   const prev=heads.at(-1);heads.push(h);
   const age=h.receivedWallMs-h.timestampSeconds*1000;
   if(age< -15000||age>120000||prev&&(BigInt(h.number)!==BigInt(prev.number)+1n||h.parentHash!==prev.hash||h.timestampSeconds<prev.timestampSeconds)){stop('noncontiguous_or_stale_header');return;}
   if(!inFlight&&attempts.length<d.maxAttempts)launch(h);
  });
  socket.on('error',()=>{if(!finished){reason=reason||'transport_error';streamValid=false;done();}});
  socket.on('close',()=>{if(!finished){reason=reason||'transport_closed';streamValid=false;done();}});
 });
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{
  assert(process.argv.length===2,'fixed_sample_no_arguments');const url=new URL(process.env.BASE_RPC_URL||'');assert(url.protocol==='https:','dedicated_endpoint_required');url.protocol='wss:';
  const result=await sampleEventQuote(url.href,{agent:process.env.HTTPS_PROXY?new ProxyAgent(process.env.HTTPS_PROXY):undefined});console.log(JSON.stringify(result,null,2));if(result.status!=='observed')process.exitCode=1;
 }catch{console.error('Bounded dedicated event quote observation unavailable');process.exitCode=1;}
}

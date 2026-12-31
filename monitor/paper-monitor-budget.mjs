// Offline budget research only. No networking, provider account lookup,
// live capture, scheduling, wallet, execution, or paid resources.
import {createHash} from 'node:crypto';
import {openSync,fstatSync,readSync,closeSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
const base=new URL('../docs/evidence/',import.meta.url);
const sha=b=>createHash('sha256').update(b).digest('hex');
const ensure=(ok)=>{if(!ok)throw Error('Budget research evidence invalid or unavailable');};
const nat=x=>Number.isSafeInteger(x)&&x>=0;
const sources=Object.freeze([
 ['shockStream','v3-shock-stream-result.json.gz',660616,4298230,'9b1645f4d579440614d7c0fc5f64c198ccd9f660b61e718bd8c590a92ff0191c','a6fef8b8750ec31044fb9a896368bbf6a222d1f015f726f27e275b0fcd77c020'],
 ['dualStream','v3-dual-subscription-result.json',57154,57154,'8b41b35a0565fa413fdb64c4eee6e9f3079a5939e8c3f42253812994fac4b778','8b41b35a0565fa413fdb64c4eee6e9f3079a5939e8c3f42253812994fac4b778'],
 ['crossFamilyStream','cross-family-temporal-stream-result.json.gz',23295,180553,'709a3275666f7573f057cd498277535992eee194554babea7b94688a5c4e3637','70b271b9fac99ab3060847394cc94f01a69b24ab62934feef178acda1beb74f6'],
 ['shockExact','v3-shock-exact-result.json.gz',70233,243012,'31aba052e774c0220e326185c6f6a977858f20365c017fe0c230f043604d12c1','67b2e02fe7fa628348e7b796c9d72e19eaa148b5613d9ed4b10764ad9cc7f7b7'],
 ['shockDirect','v3-shock-direct-result.json.gz',319601,1486990,'5fa025c93fd8003adc7ff10ab90eb125560acd3e32e699cfa79cbd33caf09f6a','0b4a7ae347b7f8a61ae6e95e3b7cfc6d5b20640c4f86f2822768d175aefb4394'],
 ['temporalSpot','v3-temporal-spot-aggregate-result.json.gz',512768,2442118,'5c5ff87b01f28ece32cb8f65f0c5e32ff9afb70279e9af8245a418f6e7085e79','a7c28207d5ed4da3ae7efbeb8089467b4d312e5abc10a1d850aed8c96ee3266e'],
 ['temporalDirect','v3-temporal-direct-followup-result.json.gz',90414,2155782,'1135ecf6a99604a6aa23124e3a81270cd0c560f9b984ec990992893e3b50cfb1','6a6a7d163e22dee0397ada4b2dd9d4bb6b811d0268da8c0cf2c53d4807255b9a'],
 ['twelvePoolDirect','v3-12pool-direct-result.json.gz',199494,1842755,'c9eb0fe73571e44efafb952ca6e26ff5ccb4ced19b81c5f1908609889f5f0d69','ba5ad17787147ade9d86b7a183c503d8d233d939ff0de9f440ba214c03c21ab5'],
 ['aeroCbBtc','aero-cbbtc-cross-venue-result.json.gz',109796,551739,'131cf8e4bb24c1086b694c8788f41d92bc30547e3043cc47396ead59f7c12b12','17559c1382cb05329239ba9c32f5dbaaf9227881036829a3c9b6440487547990']
].map(([id,file,bytes,rawBytes,sha256,rawSHA256])=>Object.freeze({id,file,bytes,rawBytes,sha256,rawSHA256})));
export {sources as BUDGET_RESEARCH_SOURCES};
// Official documented default schedule, used only as scenario parameters.
// No assertion about actual invoiced usage, plan status or account quota.
export const BILLING_ASSUMPTIONS=Object.freeze({freeMonthlyCu:30000000,centiCuPerNotificationByte:4,methodCu:Object.freeze({
 eth_chainId:0,eth_subscribe:10,eth_unsubscribe:10,eth_getBlockByNumber:20,eth_getCode:20,eth_call:26,eth_getLogs:60
}),urls:Object.freeze(['https://www.alchemy.com/docs/reference/compute-unit-costs','https://support.alchemy.com/articles/5827006872-what-is-included-in-the-free-tier'])});
function parse(bytes,source){
 ensure(Buffer.isBuffer(bytes)&&bytes.length===source.bytes&&sha(bytes)===source.sha256);
 const raw=source.file.endsWith('.gz')?gunzipSync(bytes,{maxOutputLength:source.rawBytes}):bytes;
 ensure(raw.length===source.rawBytes&&sha(raw)===source.rawSHA256);return JSON.parse(raw.toString('utf8'));
}
function wssPayload(a){
 ensure(a.sourceType==='actual_dedicated_subscription'&&a.executable===false&&Array.isArray(a.journal));
 const durationMs=a.captureDurationMs??a.durationMs;
 ensure(nat(durationMs)&&durationMs>0);
 const requests=new Map(),subscriptions=new Map(),notifications={heads:{count:0,bytes:0},logs:{count:0,bytes:0}};
 let controlCu=0,previousHead=null,contiguousHeadTransitions=0;
 for(const r of a.journal){
  ensure(nat(r.elapsedMs)&&r.elapsedMs<=durationMs&&typeof r.raw==='string');
  const x=JSON.parse(r.raw);
  if(r.direction==='send'){
   ensure(!requests.has(x.id)&&Object.hasOwn(BILLING_ASSUMPTIONS.methodCu,x.method));
   requests.set(x.id,x);controlCu+=BILLING_ASSUMPTIONS.methodCu[x.method];
  }else{
   ensure(r.direction==='receive');
   if(x.method==='eth_subscription'){
    const kind=subscriptions.get(x.params.subscription),m=notifications[kind];
    ensure(m);m.count++;m.bytes+=Buffer.byteLength(r.raw,'utf8');
    if(kind==='heads'){const h=x.params.result;if(previousHead&&BigInt(h.number)===BigInt(previousHead.number)+1n&&h.parentHash===previousHead.hash)contiguousHeadTransitions++;previousHead=h;}
   }else{
    const req=requests.get(x.id);ensure(req&&!x.error);
    if(req.method==='eth_subscribe'){
     const name=req.params[0]==='newHeads'?'heads':req.params[0]==='logs'?'logs':null;
     ensure(name&&typeof x.result==='string'&&!subscriptions.has(x.result));subscriptions.set(x.result,name);
    }
   }
  }
 }
 ensure(subscriptions.size===2&&requests.size===5);
 const bytes=notifications.heads.bytes+notifications.logs.bytes,estimatedNotificationCentiCu=bytes*BILLING_ASSUMPTIONS.centiCuPerNotificationByte;
 return {startedAt:a.startedAt,durationMs,notifications,contiguousHeadTransitions,bytes,estimatedNotificationCentiCu,estimatedControlCentiCu:controlCu*100,estimatedTotalCentiCu:estimatedNotificationCentiCu+controlCu*100};
}
function directProbe(a){
 ensure(a.executable===false&&Array.isArray(a.journal)&&a.journal.length===a.requests);
 const methods={};let estimatedCu=0;
 for(const r of a.journal){
  ensure(Object.hasOwn(BILLING_ASSUMPTIONS.methodCu,r.method));methods[r.method]=(methods[r.method]??0)+1;estimatedCu+=BILLING_ASSUMPTIONS.methodCu[r.method];
 }
 return {requests:a.requests,methods,estimatedCu};
}
export function projectPaperBudget(bytes){
 ensure(Array.isArray(bytes)&&bytes.length===sources.length);
 const parsed=bytes.map((b,i)=>parse(b,sources[i])),seen=new Set();
 const wss=parsed.slice(0,3).map((a,i)=>{
  const observation=wssPayload(a);ensure(!seen.has(a.startedAt));seen.add(a.startedAt);return {source:sources[i].id,...observation};
 });
 const totalKnownWssBytes=wss.reduce((s,r)=>s+r.bytes,0),totalKnownWssEstimateCentiCu=wss.reduce((s,r)=>s+r.estimatedTotalCentiCu,0);
 const probes=Object.fromEntries(parsed.slice(3).map((a,i)=>[sources[i+3].id,directProbe(a)]));
 const shock=wss[0],rate=shock.estimatedNotificationCentiCu/100/(shock.durationMs/1000);
 return {wss,probes,totalKnownWssBytes,totalKnownWssEstimateCentiCu,forecast:{shockPayloadCuPerSecond:rate,continuous30DayCu:Math.ceil(rate*30*86400),
  maxMinutesPerDayIfEntireFreeQuotaUsed:Math.floor(BILLING_ASSUMPTIONS.freeMonthlyCu/rate/30/60)},actualAccountUsageCu:null,actualRemainingQuotaCu:null,
  currentVerified:false,executable:false,notice:'Observed archived UTF-8 notification payload bytes, not provider billing meters. Estimates use published default pricing; other sessions, traffic, rounding and overhead may consume quota. Continuous projection assumes this brief measured rate persists; not a market opportunity rate.'};
}
function readFixed(s){
 const fd=openSync(new URL('base-2026-12-31-'+s.file,base),'r');
 try{
  const st=fstatSync(fd);ensure(st.isFile()&&st.size===s.bytes);
  const b=Buffer.alloc(s.bytes+1);let offset=0;
  while(offset<b.length){const n=readSync(fd,b,offset,b.length-offset,null);if(n===0)break;offset+=n;}
  ensure(offset===s.bytes);return b.subarray(0,offset);
 }finally{closeSync(fd);}
}
export function readPaperBudget(){return projectPaperBudget(sources.map(readFixed));}
// Proposal only, never authorizes or runs network. Fixed conservative plan
// reserves quota for shared use and provider meter uncertainty. Bytes are an
// inclusive allowance, not a guarantee a future transport can stop in time.
export const DEFAULT_PAPER_POLICY=Object.freeze({windowsPerDay:3,windowSeconds:300,maxReceivedBytesPerWindow:5500000,
 controlCuPerWindow:40,httpCuPerWindow:10000,sharedReserveCu:6000000});
export function planPaperWindows({confirmedRemainingCu=null,daysRemaining=null}={}){
 if(confirmedRemainingCu===null||daysRemaining===null)return {status:'budget_unknown',authorizationRequired:true,networkAllowed:false};
 if(!nat(confirmedRemainingCu)||confirmedRemainingCu>BILLING_ASSUMPTIONS.freeMonthlyCu||!Number.isSafeInteger(daysRemaining)||daysRemaining<1||daysRemaining>31)throw Error('Invalid confirmed budget inputs');
 const p=DEFAULT_PAPER_POLICY,perWindowCu=p.maxReceivedBytesPerWindow*BILLING_ASSUMPTIONS.centiCuPerNotificationByte/100+p.controlCuPerWindow+p.httpCuPerWindow,
  plannedWindows=daysRemaining*p.windowsPerDay,plannedCu=plannedWindows*perWindowCu,requiredRemainingCu=plannedCu+p.sharedReserveCu;
 const affordableWindows=Math.max(0,Math.floor((confirmedRemainingCu-p.sharedReserveCu)/perWindowCu));
 const status=affordableWindows===0?'budget_exhausted':confirmedRemainingCu<requiredRemainingCu?'budget_insufficient_for_plan':'budget_estimate_fits_for_review';
 return {status,authorizationRequired:true,networkAllowed:false,confirmedRemainingCu,daysRemaining,plannedWindows,perWindowCu,plannedCu,requiredRemainingCu,affordableWindows,
  sharedReserveCu:p.sharedReserveCu,windowSeconds:p.windowSeconds,maxReceivedBytesPerWindow:p.maxReceivedBytesPerWindow,httpCuPerWindow:p.httpCuPerWindow,
  continuousCoverage:false,notice:'Plan only. Require explicit quota confirmation and authorization; do not purchase, schedule, capture or assume gaps are observed.'};
}

// Alchemy Base free plan eth_getLogs is capped to ten blocks per call.
// Nominal 200ms head cadence is a scenario assumption, not live coverage.
export const RETROSPECTIVE_RANGE_POLICY=Object.freeze({intervalsSeconds:Object.freeze([30,60,300]),nominalBlockMs:200,maxBlocksPerRange:10,
 maxResponseBytes:2097152,maxLogsPerRange:5000,headerReadsPerRange:2,verificationCuPerDay:10000,retriesPerRange:0,
 rangeLimitSource:'https://www.alchemy.com/docs/chains/ethereum/ethereum-api-endpoints/eth-get-logs'});
export function compareRetrospectiveRanges({confirmedRemainingCu=null,daysRemaining=null}={}){
 const wss=planPaperWindows({confirmedRemainingCu,daysRemaining});
 if(wss.status==='budget_unknown')return wss;
 const p=RETROSPECTIVE_RANGE_POLICY,method=BILLING_ASSUMPTIONS.methodCu,minutesPerDay=DEFAULT_PAPER_POLICY.windowsPerDay*DEFAULT_PAPER_POLICY.windowSeconds/60;
 const scenario=(intervalSeconds,secondsPerDay)=>{
  const nominalBlocksPerInterval=Math.ceil(intervalSeconds*1000/p.nominalBlockMs),
   plannedRangesPerInterval=Math.ceil(nominalBlocksPerInterval/p.maxBlocksPerRange),
   intervalsPerDay=secondsPerDay/intervalSeconds,plannedRangeAttempts=daysRemaining*intervalsPerDay*plannedRangesPerInterval,
   logCallsCu=plannedRangeAttempts*method.eth_getLogs,headerReadsCu=plannedRangeAttempts*p.headerReadsPerRange*method.eth_getBlockByNumber,
   reservedVerificationCu=daysRemaining*p.verificationCuPerDay,plannedCu=logCallsCu+headerReadsCu+reservedVerificationCu,
   requiredRemainingCu=plannedCu+DEFAULT_PAPER_POLICY.sharedReserveCu,
   status=confirmedRemainingCu<=DEFAULT_PAPER_POLICY.sharedReserveCu?'budget_exhausted':
    confirmedRemainingCu<requiredRemainingCu?'budget_insufficient_for_plan':'budget_estimate_fits_for_review';
  return {intervalSeconds,nominalBlocksPerInterval,plannedRangesPerInterval,plannedRangeAttempts,logCallsCu,headerReadsCu,reservedVerificationCu,plannedCu,requiredRemainingCu,status};
 };
 const scenarios=p.intervalsSeconds.map(i=>({continuous:scenario(i,86400),sampled:scenario(i,60*minutesPerDay)}));
 return {status:'scenario_comparison_only',confirmedRemainingCu,daysRemaining,authorizationRequired:true,networkAllowed:false,
  wssPlannedCu:wss.plannedCu,wssRequiredRemainingCu:wss.requiredRemainingCu,scenarios,policy:p,sampledMinutesPerDay:minutesPerDay,
  actualRetrospectiveReads:null,actualEvents:null,coverageVerified:false,currentVerified:false,executable:false,
  notice:'Nominal-block-count fixed ten-block request allowances only. No provider reads or verified coverage; excess blocks or failures remain recorded gaps. No auto splitting/retries, transaction-boundary reconstruction or current-state inference.'};
}
export function compareArchivedShockRangeCosts(evidence){
 const shock=evidence.wss[0],blocks=shock.notifications.heads.count;
 ensure(shock.source==='shockStream'&&blocks===570&&shock.contiguousHeadTransitions===blocks-1);
 const ranges=Math.ceil(blocks/RETROSPECTIVE_RANGE_POLICY.maxBlocksPerRange),headerReads=4,chainReads=1,
   estimatedCu=ranges*BILLING_ASSUMPTIONS.methodCu.eth_getLogs+headerReads*BILLING_ASSUMPTIONS.methodCu.eth_getBlockByNumber;
 return {observedHeads:blocks,observedContiguousBlocks:blocks,plannedLogCalls:ranges,plannedHeaderReads:headerReads,plannedChainReads:chainReads,
  plannedOriginReads:ranges+headerReads+chainReads,estimatedCu,wssEstimatedCentiCu:shock.estimatedTotalCentiCu,
  actualRetrospectiveReads:0,coverageVerified:false,currentVerified:false,executable:false};
}

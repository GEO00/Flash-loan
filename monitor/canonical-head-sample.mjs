// Bounded, read-only dedicated Base head-stream observation: no pool reads,
// no signer, no price or execution claims. Header arrival is not log completeness.
import WebSocket from 'ws';
import ProxyAgent from 'https-proxy-agent';
import {pathToFileURL} from 'node:url';
import {performance} from 'node:perf_hooks';
const HEX=/^0x(?:0|[1-9a-f][0-9a-f]{0,15})$/i,HASH=/^0x[0-9a-f]{64}$/i;
const fixedCount=40,deadlineMs=30000,unsubMs=3000;
const asHash=x=>typeof x==='string'&&HASH.test(x)&&!/^0x0+$/.test(x);
const asQuantity=x=>typeof x==='string'&&HEX.test(x);
export function normalizeHead(raw){
 if(!raw||!asHash(raw.hash)||!asHash(raw.parentHash)||!asQuantity(raw.number)||!asQuantity(raw.timestamp)
 ||raw.hash.toLowerCase()===raw.parentHash.toLowerCase()||BigInt(raw.number)<=0n||BigInt(raw.number)>BigInt(Number.MAX_SAFE_INTEGER)
 ||BigInt(raw.timestamp)<=0n||BigInt(raw.timestamp)>8640000000000n)throw Error('malformed_head');
 return {number:BigInt(raw.number).toString(),hash:raw.hash.toLowerCase(),parentHash:raw.parentHash.toLowerCase(),timestampSeconds:Number(BigInt(raw.timestamp))};
}
const stats=a=>{
 if(!a.length)return null;
 const s=[...a].sort((x,y)=>x-y),q=p=>s[Math.ceil(p*s.length)-1];
 return {min:s[0],p50:q(.5),p95:q(.95),max:s.at(-1)};
};
export function analyzeHeadReceipts(receipts){
 if(!Array.isArray(receipts)||receipts.length>fixedCount)throw Error('invalid_sample_size');
 let duplicates=0,contiguous=0,gaps=0,conflicts=0,reordered=0,oldTimestamp=0;
 const intervals=[],age=[];
 let previous=null;
 for(const r of receipts){
  if(!r||!Number.isSafeInteger(r.elapsedMs)||r.elapsedMs<0||r.elapsedMs>deadlineMs+unsubMs||
     !Number.isSafeInteger(r.receivedWallMs)||r.receivedWallMs<0||
     typeof r.number!=='string'||!/^[1-9]\d{0,15}$/.test(r.number)||BigInt(r.number)>BigInt(Number.MAX_SAFE_INTEGER)||
     !asHash(r.hash)||!asHash(r.parentHash)||r.hash===r.parentHash||!Number.isSafeInteger(r.timestampSeconds)||r.timestampSeconds<=0)
    throw Error('invalid_receipt');
  const lag=r.receivedWallMs-r.timestampSeconds*1000;age.push(lag);
  if(lag>120000||lag< -15000)oldTimestamp++;
  if(previous){
   if(r.elapsedMs<previous.elapsedMs)throw Error('nonmonotonic_receipt_clock');
   intervals.push(r.elapsedMs-previous.elapsedMs);
   const delta=BigInt(r.number)-BigInt(previous.number);
   if(delta===0n&&r.hash===previous.hash&&r.parentHash===previous.parentHash&&r.timestampSeconds===previous.timestampSeconds)duplicates++;
   else if(delta===1n&&r.parentHash===previous.hash&&r.timestampSeconds>=previous.timestampSeconds)contiguous++;
   else if(delta>1n)gaps++;
   else if(delta<0n)reordered++;
   else conflicts++;
  }
  previous=r;
 }
 return {received:receipts.length,contiguous,duplicates,gaps,conflicts,reordered,staleOrFutureTimestamp:oldTimestamp,
  interArrivalMs:stats(intervals),localWallMinusBlockTimestampMs:stats(age),
  timestampLimit:'Block timestamp is integer seconds and local wall clock has unmeasured error; not a one-way network latency measurement.',
  oldQuoteEligibility:false,poolLogCompleteness:null,executable:false};
}
// Only the fixed read methods and count above can run. Error strings from
// the network are not exposed because the endpoint contains an API key.
export async function sampleHeads(endpoint,{agent,socketFactory=(url,options)=>new WebSocket(url,options)}={}){
 const url=new URL(endpoint);
 if(url.protocol!=='wss:'||url.hostname!=='base-mainnet.g.alchemy.com'||url.port||url.username||url.password||url.hash||url.search||!/^\/v2\/[A-Za-z0-9_-]+$/.test(url.pathname))throw Error('dedicated_endpoint_required');
 const startedAt=Date.now(),mono=performance.now(),receipts=[];
 return new Promise(resolve=>{
  let socket,sub=null,chainVerified=false,unsubscribed=false,status='unavailable',reason=null,finished=false,closing=false,unsubTimer;
  let timeout=setTimeout(()=>stop('sample_deadline'),deadlineMs);
  function done(){
   if(finished)return;finished=true;clearTimeout(timeout);clearTimeout(unsubTimer);
   try{socket?.terminate();}catch{}
   const analysis=analyzeHeadReceipts(receipts);
   const complete=receipts.length===fixedCount&&chainVerified&&unsubscribed&&reason===null;
   resolve({provider:'alchemy_base_mainnet_api_key',host:'base-mainnet.g.alchemy.com',transport:'websocket_newHeads',chainId:chainVerified?8453:null,
    status:complete?'observed':status,reason,startedAt:new Date(startedAt).toISOString(),finishedAt:new Date().toISOString(),
    declaration:{count:fixedCount,deadlineMs,unsubscribeDeadlineMs:unsubMs,retries:0},unsubscribed,receipts,analysis,
    notice:'One bounded actual header-arrival sample. No independent canonical finality, logs, market quotes or profitability established.',executable:false});
  }
  function send(id,method,params){socket.send(JSON.stringify({jsonrpc:'2.0',id,method,params}));}
  function stop(why){
   if(finished||closing)return;
   reason=why;closing=true;clearTimeout(timeout);
   if(sub&&socket?.readyState===WebSocket.OPEN){
    try{send(3,'eth_unsubscribe',[sub]);unsubTimer=setTimeout(()=>{reason=reason||'unsubscribe_timeout';done();},unsubMs);}
    catch{reason=reason||'unsubscribe_failed';done();}
   }else done();
  }
  try{socket=socketFactory(url,{agent,handshakeTimeout:10000,maxPayload:256000,followRedirects:false});}
  catch{reason='connection_failed';done();return;}
  socket.on('open',()=>{try{send(1,'eth_chainId',[]);}catch{stop('chain_request_failed');}});
  socket.on('message',b=>{
   if(finished)return;
   const elapsedMs=Math.round(performance.now()-mono),receivedWallMs=Date.now();
   let m;try{m=JSON.parse(b.toString());}catch{stop('malformed_message');return;}
   if(m?.jsonrpc!=='2.0'){stop('malformed_envelope');return;}
   if(closing){
    if(m.id===3){unsubscribed=m.result===true&&!m.error;if(!unsubscribed)reason=reason||'unsubscribe_failed';done();}
    return;
   }
   if(m.id===1){
    if(chainVerified||m.error||m.result!=='0x2105'){stop('chain_identity_unavailable');return;}
    chainVerified=true;try{send(2,'eth_subscribe',['newHeads']);}catch{stop('subscription_request_failed');}return;
   }
   if(m.id===2){
    if(!chainVerified||sub||m.error||typeof m.result!=='string'||!/^0x[0-9a-f]{1,128}$/i.test(m.result)){stop('subscription_unavailable');return;}
    sub=m.result;return;
   }
   if(m.method!=='eth_subscription'||!sub||m.params?.subscription!==sub){stop('unexpected_message');return;}
   try{const h=normalizeHead(m.params.result);receipts.push({...h,elapsedMs,receivedWallMs});}
   catch{stop('malformed_head');return;}
   if(receipts.length===fixedCount){status='partial';stop(null);}
  });
  socket.on('error',()=>{if(!finished){reason=reason||'transport_error';done();}});
  socket.on('close',()=>{if(!finished){reason=reason||'transport_closed';done();}});
 });
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{
  if(process.argv.length!==2)throw Error('fixed_sample_no_arguments');
  const https=new URL(process.env.BASE_RPC_URL||'');
  if(https.protocol!=='https:')throw Error('dedicated_required');
  https.protocol='wss:';
  const proxy=process.env.HTTPS_PROXY;
  const result=await sampleHeads(https.href,{agent:proxy?new ProxyAgent(proxy):undefined});
  console.log(JSON.stringify(result,null,2));if(result.status!=='observed')process.exitCode=1;
 }catch{console.error('Bounded dedicated head observation unavailable');process.exitCode=1;}
}

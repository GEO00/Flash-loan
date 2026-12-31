/** Ephemeral localhost-only upstream gate for pinned, historical Anvil research.
 * No credentials, transaction methods, raw signed data, traces or live state.
 */
import http from 'node:http';
import {createHash} from 'node:crypto';
import {openSync,writeSync,fsyncSync,closeSync} from 'node:fs';
import {pathToFileURL} from 'node:url';

const HASH=/^0x[0-9a-f]{64}$/i, ADDR=/^0x[0-9a-f]{40}$/i, Q=/^0x(?:0|[1-9a-f][0-9a-f]{0,63})$/i;
const EP=/^https:\/\/base-mainnet\.g\.alchemy\.com\/v2\/[A-Za-z0-9_-]{8,128}$/;
export const HEADS=Object.freeze({
 parent:Object.freeze({number:'0x1db0b86',baseFee:'0x24dbb8',hash:'0xa7ee105f94222e924af644e2566a4f5672e397ea658a531f7203100cc2916fde',previousNumber:'0x1db0b85',previousHash:'0x31fbcb8b15712bbbe5eb6b7b2b7aa30366f84bf93780c50b1b030db2a4f5ce7c'}),
 event:Object.freeze({number:'0x1db0b87',baseFee:'0x24a3e7',hash:'0x88108204fa53dba1359f1ce2a8c38de2dc710d8b22d7c31ef02a97347de4cb6d',previousNumber:'0x1db0b86',previousHash:'0xa7ee105f94222e924af644e2566a4f5672e397ea658a531f7203100cc2916fde'}),
});
export const LIMITS=Object.freeze({port:38549,maxReads:500,maxTime:240000,pace:150,maxBatch:16,maxBody:32768,maxResponse:4*1024*1024,maxQueued:32,maxLocalRequests:1024,maxEarlyWakes:5,timeout:12000});
const sha=x=>createHash('sha256').update(x).digest('hex');
const exactKeys=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const fail=(code)=>{throw Error(code)};
const SAFE_METHODS=new Set(['eth_chainId','net_version','eth_blockNumber','eth_gasPrice','eth_getBlockByNumber','eth_getBlockByHash','eth_getBalance','eth_getTransactionCount','eth_getCode','eth_getStorageAt','eth_getProof','anvil_nodeInfo','eth_getAccountInfo']);
const SAFE_REJECTIONS=new Set(['unknown_anchor_role','invalid_request','unsupported_optimization','invalid_params','unpinned_header','method_not_allowed','invalid_storage_key','invalid_storage_keys','unpinned_state']);
const safeMethod=x=>SAFE_METHODS.has(x?.method)?x.method:'other_or_invalid';
function validateEndpoint(endpoint){if(typeof endpoint!=='string'||!EP.test(endpoint))fail('dedicated_endpoint_required');return endpoint;}
function tagAtAnchor(t,h){
 if(t==='latest')return {wire:h.number,mapped:true};
 if(t===h.number||t===h.hash)return {wire:t,mapped:false};
 if(exactKeys(t,['blockHash'])&&t.blockHash===h.hash)return {wire:{blockHash:h.hash,requireCanonical:true},mapped:false,canonicalizedHash:true};
 if(exactKeys(t,['blockHash','requireCanonical'])&&t.blockHash===h.hash&&t.requireCanonical===true)return {wire:{blockHash:h.hash,requireCanonical:true},mapped:false};
 if(exactKeys(t,['blockNumber'])&&t.blockNumber===h.number)return {wire:{blockNumber:h.number},mapped:false};
 fail('unpinned_state');
}
export function qualify(req,role){
 const h=HEADS[role];if(!h)fail('unknown_anchor_role');
 const m=req?.method,noParams=['eth_chainId','net_version','eth_blockNumber','eth_gasPrice'].includes(m);
 const omitted=exactKeys(req,['jsonrpc','id','method'])&&(noParams||m==='anvil_nodeInfo');
 if(!(exactKeys(req,['jsonrpc','id','method','params'])||omitted)||req.jsonrpc!=='2.0'||!Number.isSafeInteger(req.id)||req.id<0||typeof m!=='string')fail('invalid_request');
 if(m==='anvil_nodeInfo'||m==='eth_getAccountInfo')fail('unsupported_optimization');
 if(!Array.isArray(req.params)&&!(noParams&&(req.params===null||omitted)))fail('invalid_request');
 const p=req.params??[];
 const base={id:req.id,method:m,params:p,mappedLatest:false,canonicalizedHash:false,normalizedNullParams:req.params===null,omittedParams:omitted,synthetic:false,expectedHeader:null};
 if(noParams){
  if(p.length!==0)fail('invalid_params');
  return {...base,synthetic:m==='eth_blockNumber'||m==='eth_gasPrice'};
 }
 if(m==='eth_getBlockByNumber'||m==='eth_getBlockByHash'){
  if(p.length!==2||typeof p[1]!=='boolean')fail('invalid_params');
  const byNum=m==='eth_getBlockByNumber',x=p[0]==='latest'&&byNum?h.number:p[0];
  const current=x===(byNum?h.number:h.hash),previous=x===(byNum?h.previousNumber:h.previousHash);
  if(!current&&!previous)fail('unpinned_header');
  return {...base,params:[x,p[1]],mappedLatest:x!==p[0],expectedHeader:current?{number:h.number,hash:h.hash}:{number:h.previousNumber,hash:h.previousHash}};
 }
 const simple=['eth_getBalance','eth_getTransactionCount','eth_getCode'].includes(m);
 if(!simple&&m!=='eth_getStorageAt'&&m!=='eth_getProof')fail('method_not_allowed');
 const n=simple?2:3;
 if(p.length!==n||typeof p[0]!=='string'||!ADDR.test(p[0]))fail('invalid_params');
 if(m==='eth_getStorageAt'&&(typeof p[1]!=='string'||!Q.test(p[1])&&!HASH.test(p[1])))fail('invalid_storage_key');
 if(m==='eth_getProof'&&(!Array.isArray(p[1])||p[1].length>32||!p[1].every(x=>typeof x==='string'&&(HASH.test(x)||Q.test(x)))))fail('invalid_storage_keys');
 const t=tagAtAnchor(p[n-1],h);
 return {...base,params:[...p.slice(0,n-1),t.wire],mappedLatest:t.mapped,canonicalizedHash:!!t.canonicalizedHash};
}
function validateResult(s,result){
 if(s.method==='eth_chainId')return result==='0x2105';
 if(s.method==='net_version')return result==='8453';
 if(s.expectedHeader)return result!==null&&typeof result==='object'&&result.number===s.expectedHeader.number&&result.hash===s.expectedHeader.hash;
 if(s.method==='eth_getCode')return typeof result==='string'&&/^0x(?:[0-9a-f]{2})*$/i.test(result);
 if(s.method==='eth_getStorageAt')return typeof result==='string'&&HASH.test(result);
 if(s.method==='eth_getBalance'||s.method==='eth_getTransactionCount')return typeof result==='string'&&Q.test(result);
 if(s.method==='eth_getProof')return result!==null&&typeof result==='object'&&typeof result.address==='string'&&result.address.toLowerCase()===s.params[0].toLowerCase()&&Array.isArray(result.accountProof)&&Array.isArray(result.storageProof);
 return false;
}
async function boundedBody(response,max){
 if(!response.body)fail('empty_upstream_response');
 const n=Number(response.headers.get('content-length'));if(Number.isFinite(n)&&n>max)fail('response_limit');
 let total=0;const chunks=[];
 for await(const v of response.body){total+=v.byteLength;if(total>max)fail('response_limit');chunks.push(Buffer.from(v));}
 return Buffer.concat(chunks);
}
const rpcError=(id,msg='request refused')=>({jsonrpc:'2.0',id:Number.isSafeInteger(id)?id:null,error:{code:-32000,message:msg}});
export function createReadGate({role,endpoint,audit=()=>{},fetcher=fetch,now=Date.now,sleep=ms=>new Promise(r=>setTimeout(r,ms))}={}){
 const h=HEADS[role];if(!h)fail('unknown_anchor_role');validateEndpoint(endpoint);
 const key=endpoint.split('/').at(-1),start=now();let count=0,localCount=0,last=null,stopped=false,tail=Promise.resolve(),queued=0,localDiagnosticCount=0;
 function record(obj){try{audit({role,...obj})}catch{stopped=true;fail('audit_failed')}}
 function stop(reason){stopped=true;return reason;}
 function diagnostic(method,status,details={}){if(localDiagnosticCount>=LIMITS.maxLocalRequests)return;localDiagnosticCount++;record({localDiagnostic:true,method,status,...details});}
 const state=()=>({role,count,stopped});
 async function run(req){
  let s;try{s=qualify(req,role);}catch(e){const why=SAFE_REJECTIONS.has(e?.message)?e.message:'invalid_request';diagnostic(safeMethod(req),'request_rejected',{reason:why,paramsShape:req?.params===null?'null':Array.isArray(req?.params)?'array':typeof req?.params,paramsCount:Array.isArray(req?.params)?req.params.length:null,errorCode:why==='unsupported_optimization'?-32601:-32000});if(why==='unsupported_optimization')return {jsonrpc:'2.0',id:Number.isSafeInteger(req?.id)?req.id:null,error:{code:-32601,message:'Method not found'}};return rpcError(req?.id);}
  if(stopped||++localCount>LIMITS.maxLocalRequests||now()-start>=LIMITS.maxTime){stop('scope_closed');diagnostic(s.method,'request_rejected',{reason:'scope_closed',errorCode:-32000});return rpcError(s.id,'scope closed');}
  if(s.synthetic){const result=s.method==='eth_blockNumber'?h.number:h.baseFee;record({method:s.method,params:s.params,normalizedNullParams:s.normalizedNullParams,synthetic:true,basis:s.method==='eth_blockNumber'?'fixed_anchor_number':'fixed_historical_header_baseFee_not_market_gas_price',mappedLatest:false,resultSHA256:sha(JSON.stringify(result)),time:new Date(now()).toISOString()});return {jsonrpc:'2.0',id:s.id,result};}
  if(count>=LIMITS.maxReads){stop('read_limit');diagnostic(s.method,'request_rejected',{reason:'read_limit',errorCode:-32000});return rpcError(s.id,'scope closed');}
  // A real timer may wake one millisecond early. Wait again, never relax the
  // measured minimum spacing. Bound the number of wakes and stop on clock
  // regression or deadline without consuming an origin.
  let st=now(),wakes=0;
  const timeValid=t=>!stopped&&Number.isSafeInteger(t)&&t>=start&&t-start<LIMITS.maxTime&&(last===null||t>=last);
  const timeFail=()=>{stop('time_limit');diagnostic(s.method,'request_rejected',{reason:'time_limit',errorCode:-32000,wakes});return rpcError(s.id,'scope closed');};
  if(!timeValid(st))return timeFail();
  while(last!==null&&st-last<LIMITS.pace){
   if(wakes>=LIMITS.maxEarlyWakes||start+LIMITS.maxTime-st<=LIMITS.pace-(st-last))return timeFail();
   const wait=LIMITS.pace-(st-last),before=st;wakes++;
   try{await sleep(wait);}catch{return timeFail();}
   st=now();if(!timeValid(st)||st<before)return timeFail();
   if(st-last<LIMITS.pace)diagnostic(s.method,'pace_early_wake',{wake:wakes,remainingMs:LIMITS.pace-(st-last)});
  }
  if(!timeValid(st))return timeFail();
  last=st;count++;
  const entry={origin:count,method:s.method,params:s.params,mappedLatest:s.mappedLatest,canonicalizedHash:s.canonicalizedHash,normalizedNullParams:s.normalizedNullParams,synthetic:false,startedAt:new Date(st).toISOString()};
  try{
   const response=await fetcher(endpoint,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:count,method:s.method,params:s.params}),redirect:'error',signal:AbortSignal.timeout(Math.min(LIMITS.timeout,LIMITS.maxTime-(st-start)))});
   if(response.status!==200)fail('upstream_http_failure');
   const raw=await boundedBody(response,LIMITS.maxResponse);
   if(raw.toString('utf8').includes(key))fail('upstream_secret_detected');
   let x;try{x=JSON.parse(raw);}catch{fail('invalid_upstream_json');}
   if(JSON.stringify(x).includes(key))fail('upstream_secret_detected');
   if(!exactKeys(x,['jsonrpc','id','result'])||x.jsonrpc!=='2.0'||x.id!==count||!validateResult(s,x.result))fail('upstream_result_refused');
   if(now()-start>=LIMITS.maxTime)fail('time_limit');
   record({...entry,finishedAt:new Date(now()).toISOString(),resultSHA256:sha(raw),status:'observed'});
   return {jsonrpc:'2.0',id:s.id,result:x.result};
  }catch{stop('upstream_failure');try{record({...entry,finishedAt:new Date(now()).toISOString(),status:'withheld'})}catch{}return rpcError(s.id,'upstream observation withheld');}
 }
 function handle(input){
  const isBatch=Array.isArray(input),items=isBatch?input:[input];
  if(!items.length||items.length>LIMITS.maxBatch||queued+items.length>LIMITS.maxQueued)return Promise.resolve(rpcError(null));
  queued+=items.length;
  const task=tail.then(async()=>{const out=[];let total=0;for(const x of items){const row=await run(x);total+=Buffer.byteLength(JSON.stringify(row));if(total>LIMITS.maxResponse){stop('batch_response_limit');return rpcError(null,'batch response withheld');}out.push(row);}return isBatch?out:out[0];});
  tail=task.catch(()=>{stop('unexpected_failure')}).finally(()=>{queued-=items.length});
  return task.catch(()=>rpcError(null));
 }
 return {handle,state,stop:()=>stop('external_stop')};
}
export function createProxyServer(gate){
 return http.createServer({requestTimeout:LIMITS.timeout,headersTimeout:5000,maxHeaderSize:8192},async(req,res)=>{
  res.setHeader('content-type','application/json');
  function answer(x,status=200){res.statusCode=status;res.end(JSON.stringify(x));}
  if(req.method!=='POST'||req.url!=='/'||req.socket.remoteAddress!=='127.0.0.1'||req.headers['content-type']?.split(';')[0].trim()!=='application/json'){answer(rpcError(null),400);return;}
  try{let n=0;const parts=[];for await(const chunk of req){n+=chunk.length;if(n>LIMITS.maxBody){answer(rpcError(null),413);return;}parts.push(chunk);}const input=JSON.parse(Buffer.concat(parts).toString('utf8'));answer(await gate.handle(input));}catch{answer(rpcError(null),400);}
 });
}
async function main(){
 const [role,file,...extra]=process.argv.slice(2);if(extra.length||!HEADS[role]||typeof file!=='string'||!file)fail('usage: node monitor/v4-fork-read-proxy.mjs parent|event <new-audit-path>');
 const endpoint=validateEndpoint(process.env.BASE_RPC_URL||'');const fd=openSync(file,'wx',0o600);
 const gate=createReadGate({role,endpoint,audit:x=>{writeSync(fd,JSON.stringify(x)+'\n');fsyncSync(fd);}});const server=createProxyServer(gate);
 let closed=false;const close=()=>{if(closed)return;closed=true;gate.stop();server.close(()=>{closeSync(fd);});server.closeAllConnections();};
 server.once('error',()=>{close();process.exitCode=1;});server.listen(LIMITS.port,'127.0.0.1',()=>console.log(`historical ${role} read proxy listening on 127.0.0.1:${LIMITS.port}`));
 process.once('SIGTERM',close);process.once('SIGINT',close);setTimeout(close,LIMITS.maxTime).unref();
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)main().catch(()=>{console.error('read proxy failed closed');process.exitCode=1;});

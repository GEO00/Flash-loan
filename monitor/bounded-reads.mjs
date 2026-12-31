// FIFO, bounded, read-only scheduler for one isolated triangle scan.
// Counts each reservation before yielding, so concurrent requests cannot
// overrun the two final identity checks. No retries, no external writes.
import {performance} from 'node:perf_hooks';
const METHODS=new Set(['eth_chainId','eth_getBlockByNumber','eth_call']);
const QUANTITY=/^0x(?:0|[1-9a-f][0-9a-f]*)$/i;
const ADDRESS=/^0x[0-9a-f]{40}$/i;
const DATA=/^0x(?:[0-9a-f]{2}){1,2048}$/i;
function allowed(method,params,final){
 if(!METHODS.has(method)||!Array.isArray(params))return false;
 if(final&&method!=='eth_getBlockByNumber')return false;
 if(method==='eth_chainId')return params.length===0;
 if(method==='eth_getBlockByNumber')return params.length===2&&params[1]===false&&(params[0]==='latest'||typeof params[0]==='string'&&QUANTITY.test(params[0]));
 return params.length===2&&typeof params[0]==='object'&&params[0]!==null&&
  Object.keys(params[0]).sort().join(',')==='data,to'&&typeof params[0].to==='string'&&ADDRESS.test(params[0].to)&&typeof params[0].data==='string'&&DATA.test(params[0].data)&&
  typeof params[1]==='string'&&QUANTITY.test(params[1]);
}
export function createBoundedReads({rpc,maxRpc,paceMs,parallelism=1}){
 if(typeof rpc!=='function'||!Number.isInteger(maxRpc)||maxRpc<3||maxRpc>280||
  !Number.isInteger(paceMs)||paceMs<0||paceMs>5000||!Number.isInteger(parallelism)||parallelism<1||parallelism>2)throw Error('Invalid bounded read configuration');
 let calls=0,started=0,active=0,peak=0,exhausted=false,finals=0,transportFailures=0,circuit=null,lastStart=-Infinity,lastFinish=-Infinity,timer=null,invoking=false;
 const queue=[];
 function stop(reason){
  circuit=reason;
  if(timer!==null){clearTimeout(timer);timer=null;}
  // Already started requests may finish; queued work is rejected, never sent.
  for(const job of queue.splice(0))job.reject(Error('RPC scan stopped: '+reason));
 }
 function observeError(error){
  const message=error instanceof Error?error.message:'';
  if(/^Base RPC HTTP (?:429|503)$/.test(message)||message==='Base RPC provider rate or service limit'){stop('provider_rate_or_service_limit');return;}
  if(message==='Base RPC unreachable or timed out'){
   transportFailures++;
   if(transportFailures>=2)stop('repeated_transport_failure');
  }
 }
 function pump(){
  if(circuit||timer!==null||invoking||active>=parallelism||queue.length===0)return;
  // Serial mode retains the previous post-completion delay. Parallel mode
  // spaces every request start globally, not separately per worker.
  const remaining=(parallelism===1?lastFinish:lastStart)+paceMs-performance.now();
  if(remaining>0){timer=setTimeout(()=>{timer=null;pump();},Math.ceil(remaining));return;}
  const job=queue.shift();active++;peak=Math.max(peak,active);started++;
  const finish=()=>{active--;lastFinish=performance.now();pump();};
  const success=value=>{finish();job.resolve(value);};
  const failure=error=>{observeError(error);finish();job.reject(error);};
  // Conservatively anchor pacing AFTER the synchronous transport entry.
  // A process can be preempted or a transport can do synchronous work between
  // a timestamp taken before invocation and its actual request start. The
  // post-entry timestamp prevents the next request from catching up through
  // that stall. A synchronous reentrant reservation must also wait.
  let pending;
  invoking=true;
  try{pending=rpc(job.method,job.params);}
  catch(error){lastStart=performance.now();invoking=false;failure(error);return;}
  lastStart=performance.now();invoking=false;
  Promise.resolve(pending).then(success,failure);
  pump();
 }
 function read(method,params=[],final=false){
  if(circuit)return Promise.reject(Error('RPC scan stopped: '+circuit));
  if(!allowed(method,params,final))return Promise.reject(Error('Unapproved read-only RPC request'));
  if(final){
   // Final rechecks are sequential and only begin after the entire search.
   if(finals>=2||queue.length||active)return Promise.reject(Error('Final RPC recheck requires completed search'));
  }else if(finals>0)return Promise.reject(Error('Search read after final recheck'));
  if(calls>=maxRpc-(final?0:2)){exhausted=true;return Promise.reject(Error('Triangle RPC budget exhausted'));}
  if(final)finals++;
  calls++;
  return new Promise((resolve,reject)=>{queue.push({method,params,resolve,reject});pump();});
 }
 return {read,stats:()=>({calls,started,active,peak,budgetExhausted:exhausted,parallelism,paceMs,finals,transportFailures,circuit})};
}

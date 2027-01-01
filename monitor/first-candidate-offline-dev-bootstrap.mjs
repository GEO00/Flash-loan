// Disabled exact Anvil dev-only bootstrap candidate. Nothing runs on import,
// and --run requires a separately reviewed revision. No upstream credentials,
// user wallet, signing, transaction, fork, or external network.
import {readFileSync,writeFileSync,openSync,closeSync,fsyncSync,statSync,lstatSync,readdirSync,readlinkSync,mkdirSync,rmSync} from 'node:fs';
import {createHash,randomBytes} from 'node:crypto';
import {spawn} from 'node:child_process';
import http from 'node:http';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {getCreateAddress} from 'ethers';
import {PIN,BOOTSTRAP_PORT,hypotheticalSeedFlags,verifyBinaryBytes,verifyProcessSnapshot,verifyPortsVacant,verifyListenerSnapshot,checkChildEnvironmentKeys} from './first-candidate-local-supervisor-preflight.mjs';
export const OFFLINE_BOOTSTRAP_ENABLED=false;
const ok=(v,r)=>{if(!v)throw Error(r)},sha=b=>createHash('sha256').update(b).digest('hex');
const PARENT_DIR=fileURLToPath(new URL('../../flash-foundry-v111-reverified/',import.meta.url));
const ANVIL=join(PARENT_DIR,'anvil-v1.11.0-pinned');
const E=new URL('../docs/evidence/',import.meta.url);
const MARKER=new URL('base-2027-01-01-first-candidate-offline-dev-bootstrap.permanent-attempt.lock',E);
const RESULT=new URL('base-2027-01-01-first-candidate-offline-dev-bootstrap.json',E);
const address=x=>typeof x==='string'&&/^0x[0-9a-f]{40}$/.test(x)&&!/^0x0{40}$/.test(x);
const exact=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&JSON.stringify(Object.keys(x).sort())===JSON.stringify(keys.slice().sort());
export const REQUESTS=Object.freeze(['eth_chainId','eth_accounts','eth_getTransactionCount','eth_getBalance','eth_getCode','txpool_content','anvil_getAutomine']);
export function bootstrapRequest(index,owner){
 ok(Number.isInteger(index)&&index>=0&&index<REQUESTS.length,'bootstrap_read_not_allowed');
 const method=REQUESTS[index],params=index>=2&&index<=4?(ok(address(owner),'bootstrap_account_required'),[owner,'latest']):[];
 return {jsonrpc:'2.0',id:index+1,method,params};
}
export function parseBootstrapEnvelope(raw,index){
 ok(exact(raw,['jsonrpc','id','result'])&&raw.jsonrpc==='2.0'&&raw.id===index+1,'bootstrap_rpc_envelope');
 const v=raw.result;
 if(index===0)ok(v==='0x7a69','bootstrap_wrong_chain');
 else if(index===1)ok(Array.isArray(v)&&v.length===1&&address(v[0]),'bootstrap_account_count');
 else if(index===2||index===3)ok(v==='0x0','bootstrap_nonempty_account');
 else if(index===4)ok(v==='0x','bootstrap_account_code');
 else if(index===5)ok(exact(v,['pending','queued'])&&exact(v.pending,[])&&exact(v.queued,[]),'bootstrap_nonempty_pool');
 else if(index===6)ok(v===false,'bootstrap_automine');
 else throw Error('bootstrap_read_not_allowed');
 return v;
}
function writeExclusive(file,bytes){
 const fd=openSync(file,'wx',0o600);try{writeFileSync(fd,bytes);fsyncSync(fd);}finally{closeSync(fd);}
}
function newPrivateWorkspace(){
 const path=join(tmpdir(),'first-candidate-offline-dev-bootstrap-20270101');
 mkdirSync(path,{mode:0o700}); // exclusive; never reuse stale dev workspace
 const st=lstatSync(path);ok(st.isDirectory()&&!st.isSymbolicLink()&&st.uid===process.getuid()&&(st.mode&0o777)===0o700,'bootstrap_private_dir');
 for(const n of ['home','config','cache','data','tmp'])mkdirSync(join(path,n),{mode:0o700});
 return path;
}
function binaryIdentity(){
 const st=lstatSync(ANVIL);ok(st.isFile()&&!st.isSymbolicLink()&&st.uid===process.getuid()&&st.size===PIN.bytes&&(st.mode&0o022)===0,'bootstrap_binary_permissions');
 verifyBinaryBytes(readFileSync(ANVIL));return st;
}
function procIdentity(pid){
 const p='/proc/'+pid,st=statSync(p+'/exe'),s=readFileSync(p+'/stat','utf8'),tail=s.slice(s.lastIndexOf(')')+2).split(' ');
 return {pid,uid:statSync(p).uid,startTicks:tail[19],exeDev:String(st.dev),exeInode:String(st.ino),exeBytes:st.size,exeSHA256:sha(readFileSync(p+'/exe'))};
}
function sockets(){return {tcp4:readFileSync('/proc/net/tcp','utf8'),tcp6:readFileSync('/proc/net/tcp6','utf8')}}
function listenIdentity(id){
 verifyProcessSnapshot(id,procIdentity(id.pid));
 const p='/proc/'+id.pid+'/fd',links=readdirSync(p).flatMap(n=>{try{return [readlinkSync(p+'/'+n)]}catch{return []}});
 verifyListenerSnapshot({...sockets(),links,port:BOOTSTRAP_PORT});
}
const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function waitForExit(child,ms){
 if(child.exitCode!==null||child.signalCode!==null)return true;
 return new Promise(resolve=>{const finish=()=>{clearTimeout(timer);child.off('exit',finish);resolve(true);},timer=setTimeout(()=>{child.off('exit',finish);resolve(false);},ms);child.once('exit',finish);});
}
async function closeVerified(child,id){
 if(child.exitCode!==null||child.signalCode!==null)return;
 if(!id){const observed=procIdentity(child.pid);ok(observed.uid===process.getuid()&&observed.exeBytes===PIN.bytes&&observed.exeSHA256===PIN.sha,'bootstrap_child_unidentified');id=observed;}
 verifyProcessSnapshot(id,procIdentity(child.pid));child.kill('SIGTERM');

 if(!await waitForExit(child,1500)){
  if(id)verifyProcessSnapshot(id,procIdentity(child.pid));
  child.kill('SIGKILL');ok(await waitForExit(child,1500),'bootstrap_child_exit_unconfirmed');
 }
}
const readBodyMax=65536,readTimeoutMs=2000;
function directLoopbackRead(req,requestFn=http.request){
 const payload=Buffer.from(JSON.stringify(req));
 return new Promise((resolve,reject)=>{
  let settled=false,request,timer;
  const fail=reason=>{if(settled)return;settled=true;clearTimeout(timer);if(request)request.destroy();reject(Error(reason));};
  const done=value=>{if(settled)return;settled=true;clearTimeout(timer);resolve(value);};
  try{
   // Numeric IPv4 destination, direct one-use agent, no URL, no redirects,
   // proxy env, global fetch or externally selected transport.
   request=requestFn({host:'127.0.0.1',port:BOOTSTRAP_PORT,agent:false,method:'POST',path:'/',headers:{'content-type':'application/json','content-length':String(payload.length),'connection':'close'}},res=>{
    res.on('error',()=>fail('bootstrap_read_http'));
    res.on('aborted',()=>fail('bootstrap_read_http'));
    if(res.statusCode!==200){res.destroy();fail('bootstrap_read_http');return;}
    let n=0;const chunks=[];
    res.on('data',chunk=>{
     if(settled)return;
     if(!Buffer.isBuffer(chunk)){res.destroy();fail('bootstrap_response_invalid');return;}
     n+=chunk.length;if(n>readBodyMax){res.destroy();fail('bootstrap_response_cap');return;}
     chunks.push(chunk);
    });
    res.on('end',()=>{
     if(settled)return;
     try{done(JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(chunks))));}
     catch{fail('bootstrap_response_invalid');}
    });
   });
   request.on('error',()=>fail('bootstrap_read_http'));
   timer=setTimeout(()=>fail('bootstrap_read_timeout'),readTimeoutMs); // one total deadline
   request.end(payload);
  }catch{fail('bootstrap_read_http');}
 });
}
// The sole injected transport is a fixture-only entry, never the built-in
// request function. It cannot select host, port, path or redirect behavior.
export async function mockDirectLoopbackRead(req,requestFn){
 ok(typeof requestFn==='function'&&requestFn!==http.request,'fixture_transport_required');
 return directLoopbackRead(req,requestFn);
}
async function localRead(index,owner,id){
 listenIdentity(id);
 const req=bootstrapRequest(index,owner),raw=await directLoopbackRead(req);
 listenIdentity(id);
 return parseBootstrapEnvelope(raw,index);
}
async function run(){
 // The hard source gate is checked before any secret-like material, filesystem
 // marker, node process, or RPC. This revision cannot enter runtime path.
 ok(OFFLINE_BOOTSTRAP_ENABLED,'bootstrap_revision_not_admitted');
 ok(process.platform==='linux'&&typeof process.getuid==='function','bootstrap_linux_required');
 const bin=binaryIdentity();verifyPortsVacant(...Object.values(sockets()));
 const privatePath=newPrivateWorkspace();
 const seedPath=join(privatePath,'one-nonsecret-dev-only-seed.txt');
 const seed=String(randomBytes(8).readBigUInt64BE());ok(seed!=='0','bootstrap_zero_seed_abstain');
 const seedDigest=sha(Buffer.from(seed,'utf8'));
 writeExclusive(MARKER,Buffer.from(JSON.stringify({schemaVersion:1,profile:'first_candidate_nonsecret_dev_bootstrap_v1',startedAt:new Date().toISOString(),seedSHA256:seedDigest,anvil:PIN})+'\n'));
 writeExclusive(seedPath,Buffer.from(seed,'utf8'));
 const env={HOME:join(privatePath,'home'),XDG_CONFIG_HOME:join(privatePath,'config'),XDG_CACHE_HOME:join(privatePath,'cache'),XDG_DATA_HOME:join(privatePath,'data'),TMPDIR:join(privatePath,'tmp'),LANG:'C'};
 checkChildEnvironmentKeys('anvil',Object.keys(env));
 const flags=hypotheticalSeedFlags(seed).bootstrap;
 let child,id,owner=null,result=null;
 try{
  child=spawn(ANVIL,flags,{env,stdio:['ignore','ignore','ignore'],shell:false,cwd:privatePath});
  let spawnError=false;child.once('error',()=>{spawnError=true;});
  const start=Date.now();
  while(Date.now()-start<15000){
   ok(!spawnError&&child.exitCode===null&&child.signalCode===null,'bootstrap_child_failed');
   if(!id&&Number.isSafeInteger(child.pid)){
    try{const observed=procIdentity(child.pid);if(observed.exeDev===String(bin.dev)&&observed.exeInode===String(bin.ino)&&observed.uid===process.getuid()&&observed.exeBytes===PIN.bytes&&observed.exeSHA256===PIN.sha)id=observed;}catch{}
   }
   if(id){try{listenIdentity(id);break;}catch{}}
   await wait(50);
  }
  ok(id&&Date.now()-start<15000,'bootstrap_readiness_timeout');listenIdentity(id);
  await localRead(0,null,id);[owner]=await localRead(1,null,id);
  for(let i=2;i<REQUESTS.length;i++)await localRead(i,owner,id);
  result={schemaVersion:1,profile:'first_candidate_nonsecret_dev_bootstrap_v1',source:'actual_disposable_nonfork_local_account_only',owner,probe:getCreateAddress({from:owner,nonce:0}).toLowerCase(),createNonce:0,seedSHA256:seedDigest,readCount:REQUESTS.length,localChainId:31337,noTransactions:true,noSigning:true,actualForkVerified:false,settlementVerified:false,executionAdmitted:false};
 }finally{
  if(child&&Number.isSafeInteger(child.pid))await closeVerified(child,id);
  verifyPortsVacant(...Object.values(sockets()));
  // Preserve only the mode600 nonsecret seed for independently authorized
  // subsequent local fork startup; discard temporary node data and all logs.
  for(const n of ['home','config','cache','data','tmp'])rmSync(join(privatePath,n),{recursive:true,force:true});
 }
 ok(result,'bootstrap_no_result');
 // Seed location is not included in result; subsequent supervisor integration
 // must receive it as a private local file capability, not print/commit it.
 writeExclusive(RESULT,Buffer.from(JSON.stringify(result,null,2)+'\n'));
 process.stdout.write(JSON.stringify(result)+'\n');
}
if(import.meta.url===pathToFileURL(process.argv[1]??'').href){
 if(process.argv.length===3&&process.argv[2]==='--plan')console.log(JSON.stringify({enabled:OFFLINE_BOOTSTRAP_ENABLED,localOnly:true,port:BOOTSTRAP_PORT,requests:REQUESTS,requiresIndependentReview:true}));
 else if(process.argv.length===3&&process.argv[2]==='--run')run().catch(()=>{console.error('offline_dev_bootstrap_unavailable');process.exitCode=1;});
 else process.exitCode=1;
}

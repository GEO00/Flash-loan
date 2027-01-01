// Hard-disabled provider-only transport preflight design. No production fetch,
// environment access, node launch, credential output, fork, transaction,
// provider call, or attempt marker creation is reachable via CLI/import.
import {createHash} from 'node:crypto';
import {openSync,writeFileSync,fsyncSync,closeSync,readFileSync,lstatSync,realpathSync,fstatSync,constants} from 'node:fs';
import {tmpdir} from 'node:os';
import {resolve,basename,dirname,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {classifyUpstreamFailure} from './safe-upstream-transport-diagnostic.mjs';
export const PREFLIGHT_ENABLED=false;
const HOST='base-mainnet.g.alchemy.com';
export const LOCK_NAME='base-2027-01-01-provider-only-diagnostic-preflight.permanent-attempt.lock';
export const FIXTURE_LOCK_NAME='provider-only-diagnostic-fixture.permanent-attempt.lock';
const KEYS=Object.freeze(['BASE_RPC_URL','HTTPS_PROXY','NODE_EXTRA_CA_CERTS','NODE_USE_ENV_PROXY']);
const LIMITS=Object.freeze({maxOriginReads:1,timeoutMs:4000,maxResponseBytes:4096,retries:0});
export const REQUEST=Object.freeze({jsonrpc:'2.0',id:1,method:'eth_chainId',params:Object.freeze([])});
const flags=Object.freeze({networkAuthorized:false,actualTransportVerified:false,actualForkVerified:false,executionAdmitted:false,externalTransactionsSent:0,retryAllowed:false});
const ok=(v,r)=>{if(!v)throw Error(r)},sha=b=>createHash('sha256').update(b).digest('hex');
const exact=(x,k)=>x&&typeof x==='object'&&!Array.isArray(x)&&JSON.stringify(Object.keys(x).sort())===JSON.stringify([...k].sort());
const hexDigest=x=>typeof x==='string'&&/^[0-9a-f]{64}$/.test(x);
export function buildDiagnosticDraft(){return {schemaVersion:1,profile:'provider_only_single_chain_identity_transport_diagnostic_draft_v1',enabled:PREFLIGHT_ENABLED,sourcePins:{candidateSHA256:sha(readFileSync(new URL(import.meta.url))),diagnosticSHA256:sha(readFileSync(new URL('./safe-upstream-transport-diagnostic.mjs',import.meta.url)))},approvalRequired:true,approvedStartUtc:null,approvedEndUtc:null,designatedHost:HOST,request:REQUEST,expectedChainId:'0x2105',environmentKeys:[...KEYS],platformCapabilityIdentity:null,approvedCAFilePin:null,permanentAttemptLock:LOCK_NAME,limits:LIMITS,redirectPolicy:'error',tlsVerificationRequired:true,loopbackChildren:'not_launched',blockedReasons:['fresh_owner_approval_required','actual_platform_managed_proxy_identity_not_verified','actual_permitted_CA_file_capability_not_verified','exact_sanitized_transport_launch_revision_and_window_not_reviewed'],...flags};}
const safeLabel=x=>typeof x==='string'&&/^[a-z][a-z0-9_]{1,79}$/.test(x);
function validateEndpoint(value){
 ok(typeof value==='string'&&/^https:\/\/base-mainnet\.g\.alchemy\.com\/v2\/[A-Za-z0-9_-]{8,128}$/.test(value),'invalid_provider_capability');
 // Pattern + URL parsing both bind scheme/host/path; no path fallback.
 let u;try{u=new URL(value);}catch{throw Error('invalid_provider_capability');}ok(u.protocol==='https:'&&u.hostname===HOST&&!u.port&&!u.username&&!u.password&&!u.search&&!u.hash,'invalid_provider_capability');
}
function validatePrivateFixtureCapabilities(env,policy,ca){
 // This seam only accepts fake nonsecret fixtures; actual platform identity
 // requires a separate approved launch revision. No ambient env read.
 ok(exact(env,KEYS)&&exact(policy,['fixtureOnly','proxyCapabilitySHA256','caPath','caSHA256'])&&policy.fixtureOnly===true&&hexDigest(policy.proxyCapabilitySHA256)&&hexDigest(policy.caSHA256),'fixture_capability_scope');
 ok(env.NODE_USE_ENV_PROXY==='1','proxy_activation_not_exact');
 ok(typeof env.HTTPS_PROXY==='string'&&env.HTTPS_PROXY.length<=512&&/^https?:\/\/[A-Za-z0-9.-]+:[1-9][0-9]{0,4}$/.test(env.HTTPS_PROXY),'invalid_platform_proxy_shape');
 let p;try{p=new URL(env.HTTPS_PROXY);}catch{throw Error('invalid_platform_proxy_shape');}
 ok(['http:','https:'].includes(p.protocol)&&!p.username&&!p.password&&!p.search&&!p.hash&&p.pathname==='/'&&sha(Buffer.from(env.HTTPS_PROXY))===policy.proxyCapabilitySHA256,'platform_proxy_identity_unverified');
 ok(typeof env.NODE_EXTRA_CA_CERTS==='string'&&env.NODE_EXTRA_CA_CERTS===policy.caPath&&/^\/[A-Za-z0-9_.\/-]+\.pem$/.test(policy.caPath)&&!policy.caPath.split('/').includes('..')&&policy.caPath.startsWith('/fixture/'),'ca_capability_unverified');
 ok(exact(ca,['regularFile','symlink','mode','bytes'])&&ca.regularFile===true&&ca.symlink===false&&Number.isSafeInteger(ca.mode)&&(ca.mode&0o022)===0&&Buffer.isBuffer(ca.bytes)&&ca.bytes.length>=1&&ca.bytes.length<=65536&&sha(ca.bytes)===policy.caSHA256,'ca_file_pin_unverified');
 validateEndpoint(env.BASE_RPC_URL);
 // Return only safe capability check claims. No hash, path, proxy value or URL.
 return Object.freeze({fixtureOnly:true,exactEnvironmentKeys:true,providerHostBound:true,proxyShapeAndFixturePinMatched:true,caFixturePinMatched:true,actualPlatformCapabilityVerified:false});
}
export function validateFixtureCapabilities(env,policy,ca){return validatePrivateFixtureCapabilities(env,policy,ca);}
function reservePermanent(file){
 const fd=openSync(file,'wx',0o600);
 try{writeFileSync(fd,JSON.stringify({schemaVersion:1,profile:'provider_only_one_attempt_fixture',fixture:true})+'\n');fsyncSync(fd);}finally{closeSync(fd);}
 // Fixture marker is retained in its dedicated test directory. A future
 // actual attempt must have its own separately admitted production marker.
}
export function reserveFixtureAttempt(file){
 ok(typeof file==='string'&&resolve(file)===file&&basename(file)===FIXTURE_LOCK_NAME&&process.platform==='linux'&&typeof process.getuid==='function','fixture_lock_scope');
 const tmp=realpathSync(tmpdir()),root=dirname(file);
 ok(dirname(root)===tmp&&/^provider-preflight-fixture-[A-Za-z0-9]{6}$/.test(basename(root)),'fixture_lock_scope');
 const st=lstatSync(root);
 ok(st.isDirectory()&&!st.isSymbolicLink()&&st.uid===process.getuid()&&(st.mode&0o777)===0o700&&realpathSync(root)===root,'fixture_lock_scope');
 // Hold the exact directory inode open, then create the exclusive marker via
 // its process-owned descriptor. A path replacement cannot redirect it to
 // an evidence directory. No production basename is accepted.
 const dir=openSync(root,constants.O_RDONLY|constants.O_DIRECTORY|constants.O_NOFOLLOW);
 try{const seen=fstatSync(dir);ok(seen.dev===st.dev&&seen.ino===st.ino&&seen.uid===st.uid&&(seen.mode&0o777)===0o700,'fixture_lock_scope');reservePermanent(join('/proc/self/fd',String(dir),FIXTURE_LOCK_NAME));}finally{closeSync(dir);}
}
const safeFailure=(reason,diagnostic=null)=>({sourceType:'offline_fixture_only',attemptedOrigins:1,observedChainIdentity:false,reason:safeLabel(reason)?reason:'unknown_transport',diagnostic,...flags});
export function createFixtureOneRead({env,policy,ca,fetcher,reserveAttempt,now=Date.now}={}){
 validatePrivateFixtureCapabilities(env,policy,ca);
 ok(typeof fetcher==='function'&&fetcher!==globalThis.fetch&&typeof reserveAttempt==='function'&&typeof now==='function','fixture_transport_required');
 // Detached endpoint, not exported, validated exactly above. The caller's
 // injected request function is solely a test fixture; production disabled.
 const endpoint=env.BASE_RPC_URL,credential=endpoint.slice(endpoint.lastIndexOf('/')+1),proxy=env.HTTPS_PROXY,caPath=env.NODE_EXTRA_CA_CERTS;
 let attempted=false;
 return async ()=>{
  ok(!attempted,'attempt_already_consumed');attempted=true;
  try{reserveAttempt();}catch{return {sourceType:'offline_fixture_only',attemptedOrigins:0,observedChainIdentity:false,reason:'permanent_attempt_not_reserved',diagnostic:null,...flags};}
  const begin=now();if(!Number.isSafeInteger(begin))return safeFailure('transport_clock_invalid');
  const deadline=begin+LIMITS.timeoutMs;let last=begin;const remaining=()=>{const t=now();if(!Number.isSafeInteger(t)||t<last)return 0;last=t;return deadline-t;};let response,timer,expired=false;
  const abort=new AbortController();
  const execute=async()=>{try{
   if(remaining()<=0)return safeFailure('transport_deadline');
   response=await fetcher(endpoint,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(REQUEST),redirect:'error',signal:abort.signal});
   if(expired||remaining()<=0)return safeFailure('transport_deadline');
   if(response?.status!==200){try{await response?.body?.cancel()}catch{}return safeFailure('http_status',classifyUpstreamFailure({httpStatus:response?.status}));}
   if(!response.body)return safeFailure('invalid_response');
   const declared=Number(response.headers?.get('content-length'));if(Number.isFinite(declared)&&declared>LIMITS.maxResponseBytes)return safeFailure('response_too_large');
   const chunks=[];let n=0;
   for await(const c of response.body){if(expired||remaining()<=0)return safeFailure('transport_deadline');if(!(c instanceof Uint8Array))return safeFailure('invalid_response');n+=c.byteLength;if(n>LIMITS.maxResponseBytes)return safeFailure('response_too_large');chunks.push(Buffer.from(c));}
   if(expired||remaining()<=0)return safeFailure('transport_deadline');
   let raw;try{raw=new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(chunks));}catch{return safeFailure('invalid_response');}
   const hasSecret=s=>[endpoint,credential,proxy,caPath].some(k=>s.includes(k));
   if(hasSecret(raw))return safeFailure('credential_echo_refused');
   let parsed;try{parsed=JSON.parse(raw);}catch{return safeFailure('invalid_response');}
   if(hasSecret(JSON.stringify(parsed)))return safeFailure('credential_echo_refused');
   if(!exact(parsed,['jsonrpc','id','result'])||parsed.jsonrpc!=='2.0'||parsed.id!==1||parsed.result!=='0x2105')return safeFailure('chain_identity_mismatch');
   return {sourceType:'offline_fixture_only',attemptedOrigins:1,observedChainIdentity:false,fixtureChainIdentityMatched:true,reason:null,diagnostic:null,...flags};
  }catch(error){return safeFailure(expired||remaining()<=0?'transport_deadline':'transport_failure',classifyUpstreamFailure({error}));}
  };
  const timeout=new Promise(resolve=>{timer=setTimeout(()=>{expired=true;abort.abort();resolve(safeFailure('transport_deadline'));},LIMITS.timeoutMs);});
  try{return await Promise.race([execute(),timeout]);}finally{clearTimeout(timer);abort.abort();}
 };
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 if(process.argv.length===3&&process.argv[2]==='--manifest')process.stdout.write(JSON.stringify(buildDiagnosticDraft(),null,2)+'\n');
 else{process.stderr.write('provider_only_diagnostic_preflight_not_admitted\n');process.exitCode=1;}
}

// Separate hard-disabled production-capability candidate. Nothing on import.
// One HTTPS chain identity read only; no fork, wallet, signing or transactions.
import {readFileSync,lstatSync,realpathSync,openSync,fstatSync,writeFileSync,fsyncSync,closeSync,constants} from 'node:fs';
import {createHash} from 'node:crypto';
import {resolve,dirname,join,sep} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {classifyUpstreamFailure} from './safe-upstream-transport-diagnostic.mjs';
export const ACTUAL_RUNNER_ENABLED=false;
export const APPROVED_PRIVATE_MANIFEST_SHA256=null; // separate review/owner approval required
export const APPROVED_PLATFORM_SOURCE_SANCTION_SHA256=null; // actual sanctioned egress source still unverified
export const NODE_PIN=Object.freeze({bytes:129068136,sha256:'564f3d4289b0ce68b048c6ec3555e7b37154ff4419409c7f1319ab211609d9cd'});
export const CA_PIN=Object.freeze({bytes:1309,sha256:'7fa2d7d439db8bfa7c191457e61af5e3f4eb412314eb148766ac09e93786e4c3'});
export const CA_PLATFORM_OWNER_MODE=Object.freeze({uid:65534,mode:0o644});
export const CHILD_KEYS=Object.freeze(['BASE_RPC_URL','HTTPS_PROXY','NODE_EXTRA_CA_CERTS','NODE_USE_ENV_PROXY']);
export const REQUEST=Object.freeze({jsonrpc:'2.0',id:1,method:'eth_chainId',params:Object.freeze([])});
export const LIMITS=Object.freeze({origins:1,timeoutMs:4000,maxResponseBytes:4096,retries:0});
export const ATTEMPT_NAME='base-2027-01-01-provider-only-actual-diagnostic.permanent-attempt.lock';
export const ORIGIN_NAME='base-2027-01-01-provider-only-actual-diagnostic.permanent-origin.lock';
export const RESULT_NAME='base-2027-01-01-provider-only-actual-diagnostic-result.json';
export const SHARED_LOCK_NAME='base-2026-12-31-market-read-exclusive.lock';
export const PLATFORM_REVIEW_NAME='base-2027-01-01-provider-only-actual-diagnostic-platform-review.json';
const ROOT=fileURLToPath(new URL('../',import.meta.url)),E=fileURLToPath(new URL('../docs/evidence/',import.meta.url)),host='base-mainnet.g.alchemy.com';
const ok=(v,r)=>{if(!v)throw Error(r)},sha=b=>createHash('sha256').update(b).digest('hex'),dig=x=>typeof x==='string'&&/^[0-9a-f]{64}$/.test(x),exact=(x,k)=>x&&typeof x==='object'&&!Array.isArray(x)&&JSON.stringify(Object.keys(x).sort())===JSON.stringify([...k].sort());
const date=x=>typeof x==='string'&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString()===x;
const flags=Object.freeze({externalTransactionsSent:0,actualForkVerified:false,settlementVerified:false,executionAdmitted:false,retryAllowed:false});
export const terminalFlags=flags;
function endpoint(value){
 ok(typeof value==='string'&&/^https:\/\/base-mainnet\.g\.alchemy\.com\/v2\/[A-Za-z0-9_-]{8,128}$/.test(value),'endpoint_scope');
 let p;try{p=new URL(value);}catch{throw Error('endpoint_scope');}ok(p.hostname===host&&p.protocol==='https:'&&!p.port&&!p.username&&!p.password&&!p.search&&!p.hash,'endpoint_scope');return value;
}
function proxyShape(v){
 ok(typeof v==='string'&&v.length<=512&&/^https?:\/\/[A-Za-z0-9.-]+:[1-9][0-9]{0,4}$/.test(v),'platform_proxy_shape');
 let p;try{p=new URL(v);}catch{throw Error('platform_proxy_shape');}ok(!p.username&&!p.password&&p.pathname==='/'&&!p.search&&!p.hash,'platform_proxy_shape');
}
export function parseExactEndpointAssignment(raw){
 ok(Buffer.isBuffer(raw)&&raw.length<=65536,'env_file_scope');let text;try{text=new TextDecoder('utf-8',{fatal:true}).decode(raw);}catch{throw Error('env_file_scope');}
 const lines=text.split(/\r?\n/),mentions=lines.filter(l=>/^\s*(?:export\s+)?BASE_RPC_URL\s*=/.test(l));
 ok(mentions.length===1&&mentions[0].startsWith('BASE_RPC_URL='),'env_endpoint_assignment');
 return endpoint(mentions[0].slice('BASE_RPC_URL='.length));
}
export function validatePrivateManifestShape(p,{fixtureOnly=false}={}){
 ok(exact(p,['schemaVersion','profile','fixtureOnly','authorizedStartUtc','authorizedEndUtc','platformSanctionReviewSHA256','proxyCapabilitySHA256','caPath','caUid','caMode','caSHA256','caBytes','nodePin'])&&p.schemaVersion===1&&p.profile==='provider_only_actual_transport_private_launch_v1'&&p.fixtureOnly===fixtureOnly,'private_manifest_scope');
 ok(date(p.authorizedStartUtc)&&date(p.authorizedEndUtc)&&Date.parse(p.authorizedEndUtc)>Date.parse(p.authorizedStartUtc)&&Date.parse(p.authorizedEndUtc)-Date.parse(p.authorizedStartUtc)<=20*60*1000,'private_window');
 ok(dig(p.platformSanctionReviewSHA256)&&dig(p.proxyCapabilitySHA256)&&typeof p.caPath==='string'&&resolve(p.caPath)===p.caPath&&p.caPath.length<=512&&Number.isSafeInteger(p.caUid)&&p.caUid>=0&&Number.isInteger(p.caMode)&&p.caMode>=0&&p.caMode<=0o777&&(p.caMode&0o022)===0,'private_capability_shape');
 ok(dig(p.caSHA256)&&Number.isSafeInteger(p.caBytes)&&p.caBytes>0&&p.caBytes<=65536&&exact(p.nodePin,['bytes','sha256'])&&p.nodePin.bytes===NODE_PIN.bytes&&p.nodePin.sha256===NODE_PIN.sha256,'private_pin_shape');
 if(!fixtureOnly)ok(p.caSHA256===CA_PIN.sha256&&p.caBytes===CA_PIN.bytes&&p.caUid===CA_PLATFORM_OWNER_MODE.uid&&p.caMode===CA_PLATFORM_OWNER_MODE.mode,'actual_ca_pin');
 return true;
}
function readBoundPrivate(file,cap,uid,modeExact=null){
 ok(typeof file==='string'&&resolve(file)===file&&realpathSync(file)===file,'private_file_path');
 const fd=openSync(file,constants.O_RDONLY|constants.O_NOFOLLOW);
 try{const st=fstatSync(fd);ok(st.isFile()&&st.uid===uid&&st.size>0&&st.size<=cap&&(st.mode&0o022)===0&&(modeExact===null||(st.mode&0o777)===modeExact),'private_file_permissions');const b=readFileSync(fd);ok(b.length===st.size,'private_file_changed');return{bytes:b,uid:st.uid,mode:st.mode&0o777};}finally{closeSync(fd);}
}
function verifyPrivateRoot(file){
 const root=dirname(file),r=lstatSync(root);ok(resolve(file)===file&&realpathSync(root)===root&&r.isDirectory()&&!r.isSymbolicLink()&&r.uid===process.getuid()&&(r.mode&0o777)===0o700&&root!==ROOT.slice(0,-1)&&!root.startsWith(ROOT),'private_manifest_outside_repo');
 // Only dedicated owner-only directory directly serving this private file.
}
export function validatePlatformReviewReceipt(r,p){
 ok(exact(r,['schemaVersion','profile','reviewedAtUtc','approvedStartUtc','approvedEndUtc','ownerApprovalReceiptSHA256','oneReadOnlyAuthorized','sourceSanctionVerified','managedEnvironmentAliasesVerified','caMetadataAndPinVerified','noTLSBypassVerified','nodeBinaryVerified','independentReviewComplete','approvedMethod','nodePin','publicNonsecretCAPin'])&&r.schemaVersion===1&&r.profile==='provider_only_platform_managed_transport_independent_review_v1'&&date(r.reviewedAtUtc)&&Date.parse(r.reviewedAtUtc)<=Date.parse(p.authorizedStartUtc)&&r.approvedStartUtc===p.authorizedStartUtc&&r.approvedEndUtc===p.authorizedEndUtc&&dig(r.ownerApprovalReceiptSHA256)&&r.approvedMethod==='eth_chainId','platform_review_scope');
 ok(['oneReadOnlyAuthorized','sourceSanctionVerified','managedEnvironmentAliasesVerified','caMetadataAndPinVerified','noTLSBypassVerified','nodeBinaryVerified','independentReviewComplete'].every(k=>r[k]===true)&&exact(r.nodePin,['bytes','sha256'])&&r.nodePin.bytes===NODE_PIN.bytes&&r.nodePin.sha256===NODE_PIN.sha256&&exact(r.publicNonsecretCAPin,['bytes','sha256'])&&r.publicNonsecretCAPin.bytes===CA_PIN.bytes&&r.publicNonsecretCAPin.sha256===CA_PIN.sha256,'platform_review_unqualified');return true;
}
export function readApprovedPrivateManifest(file,expected){
 ok(dig(APPROVED_PRIVATE_MANIFEST_SHA256)&&dig(APPROVED_PLATFORM_SOURCE_SANCTION_SHA256)&&expected===APPROVED_PRIVATE_MANIFEST_SHA256,'private_launch_not_admitted');
 verifyPrivateRoot(file);const b=readBoundPrivate(file,16384,process.getuid(),0o600).bytes;ok(sha(b)===expected,'private_manifest_changed');
 let p;try{p=JSON.parse(b);}catch{throw Error('private_manifest_invalid');}validatePrivateManifestShape(p);ok(p.platformSanctionReviewSHA256===APPROVED_PLATFORM_SOURCE_SANCTION_SHA256,'platform_source_sanction_unverified');
 const q=readFileSync(join(E,PLATFORM_REVIEW_NAME));ok(q.length<=16384&&sha(q)===APPROVED_PLATFORM_SOURCE_SANCTION_SHA256,'platform_review_changed');let r;try{r=JSON.parse(q);}catch{throw Error('platform_review_invalid');}validatePlatformReviewReceipt(r,p);return p;
}
export function validateCertificateFixtureOrActual(p,metadata,{fixtureOnly=false}={}){
 validatePrivateManifestShape(p,{fixtureOnly});
 ok(exact(metadata,['regularFile','symlink','uid','mode','bytes'])&&metadata.regularFile===true&&metadata.symlink===false&&metadata.uid===p.caUid&&metadata.mode===p.caMode&&(metadata.mode&0o022)===0&&Buffer.isBuffer(metadata.bytes)&&metadata.bytes.length===p.caBytes&&sha(metadata.bytes)===p.caSHA256,'ca_capability_mismatch');
 const text=metadata.bytes.toString('ascii');
 ok(/^-----BEGIN CERTIFICATE-----\r?\n[A-Za-z0-9+/=\r\n]+-----END CERTIFICATE-----\r?\n?$/.test(text)&&!text.includes('PRIVATE KEY'),'certificate_only_required');
 return true;
}
export function validateCleanChildEnvironment(env,p,ca,{fixtureOnly=false}={}){
 validatePrivateManifestShape(p,{fixtureOnly});ok(exact(env,CHILD_KEYS),'child_environment_scope');
 endpoint(env.BASE_RPC_URL);proxyShape(env.HTTPS_PROXY);
 ok(env.NODE_USE_ENV_PROXY==='1'&&sha(Buffer.from(env.HTTPS_PROXY))===p.proxyCapabilitySHA256&&env.NODE_EXTRA_CA_CERTS===p.caPath,'child_capability_mismatch');
 validateCertificateFixtureOrActual(p,ca,{fixtureOnly});return true;
}
export function inspectActualCA(p){
 ok(ACTUAL_RUNNER_ENABLED&&dig(APPROVED_PRIVATE_MANIFEST_SHA256)&&dig(APPROVED_PLATFORM_SOURCE_SANCTION_SHA256),'actual_ca_not_admitted');
 // Called only after hard gates in launcher/runner; no private path emitted.
 // Only the exact platform-managed UID/mode, not any arbitrary owner or
 // the worker's differently owned local file.
 ok(p.caUid===CA_PLATFORM_OWNER_MODE.uid&&p.caMode===CA_PLATFORM_OWNER_MODE.mode,'ca_owner_mismatch');
 const x=readBoundPrivate(p.caPath,CA_PIN.bytes,p.caUid,p.caMode),m={regularFile:true,symlink:false,uid:x.uid,mode:x.mode,bytes:x.bytes};validateCertificateFixtureOrActual(p,m);return m;
}
export function verifyNodeBinary(){
 const file=process.execPath,st=lstatSync(file);ok(st.isFile()&&!st.isSymbolicLink()&&st.size===NODE_PIN.bytes&&(st.mode&0o022)===0&&sha(readFileSync(file))===NODE_PIN.sha256,'node_binary_pin');
 return file;
}
export function verifyWindow(p,t=Date.now()){ok(Number.isSafeInteger(t)&&t>=Date.parse(p.authorizedStartUtc)&&t+LIMITS.timeoutMs<Date.parse(p.authorizedEndUtc),'window_not_open');}
export function reserveActualMarker(name,fields){
 ok(ACTUAL_RUNNER_ENABLED&&dig(APPROVED_PRIVATE_MANIFEST_SHA256)&&[ATTEMPT_NAME,ORIGIN_NAME,RESULT_NAME].includes(name),'actual_marker_not_admitted');
 const fd=openSync(join(E,name),'wx',0o600);try{writeFileSync(fd,JSON.stringify(fields,null,2)+'\n');fsyncSync(fd);}finally{closeSync(fd);}
}
function verifySharedLock(){const b=readBoundPrivate(join(E,SHARED_LOCK_NAME),4096,process.getuid(),0o600).bytes;let r;try{r=JSON.parse(b);}catch{throw Error('shared_marker_invalid');}ok(exact(r,['schemaVersion','profile','createdAt','pid'])&&r.schemaVersion===1&&r.profile==='provider_only_actual_single_read'&&date(r.createdAt)&&r.pid===process.ppid,'shared_marker_invalid');}
function readAttemptMarker(expected){
 const b=readBoundPrivate(join(E,ATTEMPT_NAME),4096,process.getuid(),0o600).bytes;let r;try{r=JSON.parse(b);}catch{throw Error('attempt_marker_invalid');}ok(exact(r,['schemaVersion','privateManifestSHA256','createdAt'])&&r.schemaVersion===1&&r.privateManifestSHA256===expected&&date(r.createdAt),'attempt_marker_invalid');
}
const out=(fixture,reason,category,observed=false,attemptedOrigins=1)=>({schemaVersion:1,sourceType:fixture?'transport_fixture_only':'actual_provider_transport_only',attemptedOrigins,actualTransportVerified:!fixture&&observed,chainIdentityMatched:observed,reason,diagnostic:category,...flags});
async function oneRead(env,fetcher,fixture,deadline,now=Date.now){
 const url=env.BASE_RPC_URL,key=url.slice(url.lastIndexOf('/')+1),sensitive=[url,key,env.HTTPS_PROXY,env.NODE_EXTRA_CA_CERTS],began=now();let last=began,timer,expired=false,attempted=0;
 const remain=()=>{const t=now();if(!Number.isSafeInteger(t)||t<last)return 0;last=t;return Math.min(deadline,began+LIMITS.timeoutMs)-t;};
 const abort=new AbortController(),fail=(reason,category=null)=>out(fixture,reason,category,false,attempted);
 const execute=async()=>{
  try{
   if(remain()<=0)return fail('transport_deadline');
   attempted=1;const r=await fetcher(url,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(REQUEST),redirect:'error',signal:abort.signal});
   if(expired||remain()<=0)return fail('transport_deadline');
   if(r?.status!==200){try{await r?.body?.cancel();}catch{}return fail('http_status',classifyUpstreamFailure({httpStatus:r?.status}));}
   if(!r.body)return fail('invalid_response');
   const declared=Number(r.headers?.get('content-length'));if(Number.isFinite(declared)&&declared>LIMITS.maxResponseBytes)return fail('response_too_large');
   const chunks=[];let n=0;
   for await(const c of r.body){if(expired||remain()<=0)return fail('transport_deadline');if(!(c instanceof Uint8Array))return fail('invalid_response');n+=c.byteLength;if(n>LIMITS.maxResponseBytes)return fail('response_too_large');chunks.push(Buffer.from(c));}
   if(expired||remain()<=0)return fail('transport_deadline');
   let raw;try{raw=new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(chunks));}catch{return fail('invalid_response');}
   if(sensitive.some(k=>raw.includes(k)))return fail('credential_echo_refused');let parsed;try{parsed=JSON.parse(raw);}catch{return fail('invalid_response');}
   if(sensitive.some(k=>JSON.stringify(parsed).includes(k)))return fail('credential_echo_refused');
   if(!exact(parsed,['jsonrpc','id','result'])||parsed.jsonrpc!=='2.0'||parsed.id!==1||parsed.result!=='0x2105')return fail('chain_identity_mismatch');
   return out(fixture,null,null,true,attempted);
  }catch(error){return fail(expired||remain()<=0?'transport_deadline':'transport_failure',classifyUpstreamFailure({error}));}
 };
 const ms=Math.max(1,remain()),timeout=new Promise(resolve=>{timer=setTimeout(()=>{expired=true;abort.abort();resolve(fail('transport_deadline'));},ms);});
 try{return await Promise.race([execute(),timeout]);}finally{clearTimeout(timer);abort.abort();}
}
export function createActualRunnerFixture({env,p,ca,fetcher,reserveOrigin,now=Date.now}={}){
 validateCleanChildEnvironment(env,p,ca,{fixtureOnly:true});ok(typeof fetcher==='function'&&fetcher!==globalThis.fetch&&typeof reserveOrigin==='function','fixture_required');
 const scoped={...env};let used=false;
 return async()=>{ok(!used,'attempt_consumed');used=true;reserveOrigin();return oneRead(scoped,fetcher,true,now()+LIMITS.timeoutMs,now);};
}
async function run(file,approval){
 // Gate before private manifest, process environment values, marker or fetch.
 ok(ACTUAL_RUNNER_ENABLED&&dig(APPROVED_PRIVATE_MANIFEST_SHA256)&&approval===APPROVED_PRIVATE_MANIFEST_SHA256,'actual_runner_not_admitted');
 const p=readApprovedPrivateManifest(file,approval);verifyNodeBinary();verifyWindow(p);
 const env=Object.fromEntries(Object.keys(process.env).map(k=>[k,process.env[k]]));validateCleanChildEnvironment(env,p,inspectActualCA(p));
 readAttemptMarker(approval);verifySharedLock();verifyWindow(p);reserveActualMarker(ORIGIN_NAME,{schemaVersion:1,privateManifestSHA256:approval,createdAt:new Date().toISOString()});
 const result=await oneRead(env,globalThis.fetch,false,Date.parse(p.authorizedEndUtc));process.stdout.write(JSON.stringify(result)+'\n');if(!result.actualTransportVerified)process.exitCode=1;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 if(process.argv.length===5&&process.argv[2]==='--run')run(process.argv[3],process.argv[4]).catch(()=>{process.stderr.write('provider_only_actual_runner_not_admitted_or_failed\n');process.exitCode=1;});
 else{process.stderr.write('provider_only_actual_runner_not_admitted\n');process.exitCode=1;}
}

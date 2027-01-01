// Hard-disabled separate production launcher candidate, no ambient secret read
// or subprocess on import/manifest. Actual platform source authority unresolved.
import {readFileSync,lstatSync,realpathSync,openSync,fstatSync,closeSync,constants,existsSync,writeFileSync,fsyncSync,unlinkSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {tmpdir} from 'node:os';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {resolve,join,dirname,basename} from 'node:path';
import {ACTUAL_RUNNER_ENABLED,APPROVED_PRIVATE_MANIFEST_SHA256,APPROVED_PLATFORM_SOURCE_SANCTION_SHA256,NODE_PIN,CA_PIN,CA_PLATFORM_OWNER_MODE,CHILD_KEYS,REQUEST,LIMITS,ATTEMPT_NAME,ORIGIN_NAME,RESULT_NAME,SHARED_LOCK_NAME,PLATFORM_REVIEW_NAME,terminalFlags,parseExactEndpointAssignment,validateCleanChildEnvironment,readApprovedPrivateManifest,inspectActualCA,verifyNodeBinary,verifyWindow,reserveActualMarker} from './provider-only-diagnostic-actual-runner.mjs';
export const ACTUAL_LAUNCHER_ENABLED=false;
const ROOT=fileURLToPath(new URL('../',import.meta.url)),RUNNER=fileURLToPath(new URL('./provider-only-diagnostic-actual-runner.mjs',import.meta.url));
const sha=b=>createHash('sha256').update(b).digest('hex'),ok=(v,r)=>{if(!v)throw Error(r)},dig=x=>typeof x==='string'&&/^[0-9a-f]{64}$/.test(x),exact=(x,k)=>x&&typeof x==='object'&&!Array.isArray(x)&&JSON.stringify(Object.keys(x).sort())===JSON.stringify([...k].sort());
const SCHEMA_KEYS=['schemaVersion','sourceType','attemptedOrigins','actualTransportVerified','chainIdentityMatched','reason','diagnostic',...Object.keys(terminalFlags)];
const REASONS=new Set(['transport_deadline','http_status','invalid_response','response_too_large','credential_echo_refused','chain_identity_mismatch','transport_failure']);
const CATEGORIES=new Set(['dns_resolution','connect_timeout','connection_refused','connection_reset','network_unreachable','network_access_denied','tls_trust','tls_identity','tls_protocol','response_timeout','aborted','operation_timeout','http_status','unknown_transport']);
export function buildActualDiagnosticDraft(){return {schemaVersion:1,profile:'provider_only_actual_capability_diagnostic_draft_v1',launcherEnabled:ACTUAL_LAUNCHER_ENABLED,runnerEnabled:ACTUAL_RUNNER_ENABLED,sourcePins:{launcherSHA256:sha(readFileSync(new URL(import.meta.url))),runnerSHA256:sha(readFileSync(RUNNER)),diagnosticSHA256:sha(readFileSync(new URL('./safe-upstream-transport-diagnostic.mjs',import.meta.url)))},nodePin:NODE_PIN,publicNonsecretCAPin:CA_PIN,caPlatformOwnerMode:CA_PLATFORM_OWNER_MODE,actualPrivateManifestApproved:false,platformSourceSanctionVerified:false,approvedWindow:null,approvedEndpointScope:'existing authorized designated Base Alchemy HTTPS API capability',request:REQUEST,expectedChainId:'0x2105',cleanChildKeys:CHILD_KEYS,limits:LIMITS,attemptMarker:ATTEMPT_NAME,originClaimMarker:ORIGIN_NAME,resultFile:RESULT_NAME,sharedExclusiveLock:SHARED_LOCK_NAME,platformReviewFilename:PLATFORM_REVIEW_NAME,networkAuthorized:false,actualTransportVerified:false,blockedReasons:['fresh_owner_approval_pending','platform_managed_egress_source_sanction_unverified','private_route_identity_and_CA_owner_path_pin_not_approved','immutable_window_and_independent_review_pending'],...terminalFlags};}
function readExactEnvFile(){
 // Only future authorized launcher path. Never read any alternate file,
 // print its contents, inherit its other variables or evaluate substitutions.
 const path=resolve(ROOT,'../flash-loan-review/.env');ok(realpathSync(path)===path,'env_file_path');
 const fd=openSync(path,constants.O_RDONLY|constants.O_NOFOLLOW);try{
  const st=fstatSync(fd);ok(st.isFile()&&st.uid===process.getuid()&&(st.mode&0o777)===0o600&&st.size>0&&st.size<=65536,'env_file_permissions');const raw=readFileSync(fd);ok(raw.length===st.size,'env_file_changed');return parseExactEndpointAssignment(raw);
 }finally{closeSync(fd);}
}
export function makeCleanProxyChildEnvironment(ambient,endpoint,p,ca,{fixtureOnly=false}={}){
 // The parent receives actual platform values privately only after hard gate.
 // Select exact sanctioned keys; never pass arbitrary environment through.
 ok(ambient&&typeof ambient==='object'&&typeof ambient.HTTPS_PROXY==='string'&&ambient.https_proxy===ambient.HTTPS_PROXY&&ambient.NODE_USE_ENV_PROXY==='1'&&ambient.NODE_EXTRA_CA_CERTS===p.caPath&&ambient.CODEX_PROXY_CERT===p.caPath&&ambient.SSL_CERT_FILE===p.caPath,'platform_capability_mismatch');
 ok(!Object.hasOwn(ambient,'NODE_TLS_REJECT_UNAUTHORIZED')&&!Object.hasOwn(ambient,'NODE_OPTIONS'),'unsafe_node_environment');
 const child={BASE_RPC_URL:endpoint,HTTPS_PROXY:ambient.HTTPS_PROXY,NODE_USE_ENV_PROXY:'1',NODE_EXTRA_CA_CERTS:ambient.NODE_EXTRA_CA_CERTS};
 validateCleanChildEnvironment(child,p,ca,{fixtureOnly});return child;
}
export function validateChildResult(raw,{fixtureOnly=false}={}){
 ok(Buffer.isBuffer(raw)&&raw.length<=4096,'result_size');let v;try{v=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(raw));}catch{throw Error('result_invalid');}
 ok(exact(v,SCHEMA_KEYS)&&v.schemaVersion===1&&v.sourceType===(fixtureOnly?'transport_fixture_only':'actual_provider_transport_only')&&[0,1].includes(v.attemptedOrigins)&&typeof v.chainIdentityMatched==='boolean'&&v.actualTransportVerified===(!fixtureOnly&&v.chainIdentityMatched)&&Object.entries(terminalFlags).every(([k,x])=>v[k]===x),'result_invalid');
 if(v.chainIdentityMatched)ok(v.attemptedOrigins===1&&v.reason===null&&v.diagnostic===null,'result_invalid');
 else{
  ok(REASONS.has(v.reason)&&(v.attemptedOrigins===1||v.reason==='transport_deadline'),'result_invalid');
  if(v.diagnostic!==null){const d=v.diagnostic;ok(exact(d,['schemaVersion','category','httpStatus','retryAllowed','authorityExpanded'])&&d.schemaVersion===1&&CATEGORIES.has(d.category)&&d.retryAllowed===false&&d.authorityExpanded===false&&(d.category==='http_status'?Number.isInteger(d.httpStatus)&&d.httpStatus>=100&&d.httpStatus<=599&&d.httpStatus!==200:d.httpStatus===null),'result_diagnostic_invalid');}
 }
 return v;
}
function acquireExclusivePath(path){
 ok(!existsSync(path),'market_read_lock_present');
 const fd=openSync(path,'wx',0o600),owned=fstatSync(fd);let released=false;
 const release=()=>{if(released)return;released=true;try{const seen=lstatSync(path);if(!seen.isSymbolicLink()&&seen.dev===owned.dev&&seen.ino===owned.ino)unlinkSync(path);}catch(e){if(e?.code!=='ENOENT')throw Error('market_read_lock_cleanup');}finally{closeSync(fd);}};
 try{writeFileSync(fd,JSON.stringify({schemaVersion:1,profile:'provider_only_actual_single_read',createdAt:new Date().toISOString(),pid:process.pid})+'\n');fsyncSync(fd);}catch{release();throw Error('market_read_lock_failed');}return release;
}
function acquireHistoricExclusive(){return acquireExclusivePath(join(ROOT,'docs/evidence',SHARED_LOCK_NAME));}
export function mockHistoricExclusive(file){
 ok(typeof file==='string'&&resolve(file)===file&&basename(file)==='provider-only-actual-fixture.shared.lock'&&process.platform==='linux','fixture_lock_scope');const root=dirname(file),tmp=realpathSync(tmpdir());
 ok(dirname(root)===tmp&&/^provider-actual-fixture-[A-Za-z0-9]{6}$/.test(basename(root)),'fixture_lock_scope');const st=lstatSync(root);ok(st.isDirectory()&&!st.isSymbolicLink()&&st.uid===process.getuid()&&(st.mode&0o777)===0o700&&realpathSync(root)===root,'fixture_lock_scope');
 const fd=openSync(root,constants.O_RDONLY|constants.O_DIRECTORY|constants.O_NOFOLLOW);let release;try{const seen=fstatSync(fd);ok(seen.dev===st.dev&&seen.ino===st.ino&&seen.uid===st.uid,'fixture_lock_scope');release=acquireExclusivePath(join('/proc/self/fd',String(fd),basename(file)));}catch(e){closeSync(fd);throw e;}let done=false;return()=>{if(done)return;done=true;try{release();}finally{closeSync(fd);}};
}
function launch(file,approval){
 // Hard gate before actual environment, .env, manifest, marker or child.
 ok(ACTUAL_LAUNCHER_ENABLED&&ACTUAL_RUNNER_ENABLED&&dig(APPROVED_PRIVATE_MANIFEST_SHA256)&&dig(APPROVED_PLATFORM_SOURCE_SANCTION_SHA256)&&approval===APPROVED_PRIVATE_MANIFEST_SHA256,'actual_launcher_not_admitted');
 const p=readApprovedPrivateManifest(file,approval);const node=verifyNodeBinary();verifyWindow(p);
 const ca=inspectActualCA(p),endpoint=readExactEnvFile(),child=makeCleanProxyChildEnvironment(process.env,endpoint,p,ca);
 verifyWindow(p);const release=acquireHistoricExclusive();
 try{verifyWindow(p);reserveActualMarker(ATTEMPT_NAME,{schemaVersion:1,privateManifestSHA256:approval,createdAt:new Date().toISOString()});
 let result=null;
 try{
  // No shell, clean exact environment from private capabilities, stderr ignored.
  // Parent timeout is a second independent safety bound; no retry on failure.
  const remaining=Math.min(10000,Date.parse(p.authorizedEndUtc)-Date.now());ok(remaining>0,'window_closed');
  const r=spawnSync(node,[RUNNER,'--run',file,approval],{env:child,cwd:ROOT,shell:false,stdio:['ignore','pipe','ignore'],timeout:remaining,maxBuffer:4096,killSignal:'SIGKILL'});
  ok(!r.error&&r.signal===null&&[0,1].includes(r.status)&&Buffer.isBuffer(r.stdout),'child_result_unavailable');
  const raw=r.stdout.toString('utf8'),key=endpoint.slice(endpoint.lastIndexOf('/')+1);ok(![endpoint,key,child.HTTPS_PROXY,child.NODE_EXTRA_CA_CERTS].some(x=>raw.includes(x)),'child_secret_echo');
  result=validateChildResult(r.stdout);ok(r.status===(result.actualTransportVerified?0:1),'child_result_status');
 }catch{result={schemaVersion:1,sourceType:'actual_provider_transport_launcher_terminal',attemptedOrigins:null,actualTransportVerified:false,chainIdentityMatched:false,reason:'child_result_unavailable_or_unqualified',diagnostic:null,...terminalFlags};}
 reserveActualMarker(RESULT_NAME,result);process.stdout.write(JSON.stringify(result)+'\n');if(!result.actualTransportVerified)process.exitCode=1;
 }finally{release();}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 if(process.argv.length===3&&process.argv[2]==='--manifest')process.stdout.write(JSON.stringify(buildActualDiagnosticDraft(),null,2)+'\n');
 else if(process.argv.length===5&&process.argv[2]==='--run')try{launch(process.argv[3],process.argv[4]);}catch{process.stderr.write('provider_only_actual_launcher_not_admitted_or_failed\n');process.exitCode=1;}
 else{process.stderr.write('provider_only_actual_launcher_not_admitted\n');process.exitCode=1;}
}

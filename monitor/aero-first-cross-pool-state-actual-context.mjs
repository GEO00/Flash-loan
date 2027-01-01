// Hard-disabled 63-read actual context candidate. No I/O, environment read or
// launch on import. Every actual entry first requires all exact approval pins.
import {readFileSync,lstatSync,realpathSync,openSync,fstatSync,closeSync,constants,existsSync,writeFileSync,fsyncSync,unlinkSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {isProxy} from 'node:util/types';
import {fileURLToPath} from 'node:url';
import {resolve,join,dirname,basename} from 'node:path';
export const ACTUAL_CONTEXT_ENABLED=false;
export const APPROVED_PRIVATE_MANIFEST_SHA256=null;
export const APPROVED_PLATFORM_REVIEW_SHA256=null;
export const ACTUAL_SCOPE_MANIFEST_SHA256='dd0f06ad3e331af4d1b47a857333085c29ac8c65fff3329b89bb40583cd41ec0';
export const NODE_PIN=Object.freeze({bytes:129068136,sha256:'564f3d4289b0ce68b048c6ec3555e7b37154ff4419409c7f1319ab211609d9cd'});
export const CA_PIN=Object.freeze({bytes:1309,sha256:'7fa2d7d439db8bfa7c191457e61af5e3f4eb412314eb148766ac09e93786e4c3',uid:65534,mode:0o644});
export const CHILD_KEYS=Object.freeze(['BASE_RPC_URL','HTTPS_PROXY','NODE_EXTRA_CA_CERTS','NODE_USE_ENV_PROXY']);
const prefix='base-2027-01-01-aero-first-cross-pool-state';
export const ACTUAL_NAMES=Object.freeze({sharedLock:'base-2026-12-31-market-read-exclusive.lock',attempt:prefix+'.permanent-attempt.lock',origins:prefix+'-actual-origins.jsonl',journal:prefix+'-actual-journal.jsonl',result:prefix+'-actual-result.json',platformReview:prefix+'-actual-platform-review.json'});
export const ACTUAL_LIMITS=Object.freeze({maximumOriginAttempts:63,maximumElapsedMs:180000,timeoutMs:12000});
const ROOT=fileURLToPath(new URL('../',import.meta.url)),E=fileURLToPath(new URL('../docs/evidence/',import.meta.url));
const OWNER_NAME='owner-approval.json',MANIFEST_NAME='private-launch-manifest.json';
const priorOwner='110fb3af341cc6ba9b74bb486522e0f787eb559efcc0192c082b9d8db3569f61',priorPlatform='cbe677a0f58856c99c5f113040b8d9a02d7f4cc0c9710e4b43f6949051d802f3',priorManifest='af91b3a5dde40d23e4730d4f24c2382625f0634c58a4771c3fc75ceb64484a92';
const freshAfter=Date.parse('2027-01-01T03:25:42.045Z');
const ok=(v,r)=>{if(!v)throw Error(r)},sha=b=>createHash('sha256').update(b).digest('hex'),digest=x=>typeof x==='string'&&/^[0-9a-f]{64}$/.test(x);
const date=x=>typeof x==='string'&&Number.isFinite(Date.parse(x))&&new Date(Date.parse(x)).toISOString()===x;
// JSON-parsed own plain data; additionally reject symbol, hidden or accessor
// keys if test-only pure validators receive objects.
function own(x,ks,plain=true){if(!x||typeof x!=='object'||isProxy(x)||Array.isArray(x)||(plain&&Object.getPrototypeOf(x)!==Object.prototype))return false;const keys=Reflect.ownKeys(x);if(keys.length!==ks.length||!keys.every(k=>typeof k==='string')||keys.sort().join('|')!==[...ks].sort().join('|'))return false;const d=Object.getOwnPropertyDescriptors(x);return ks.every(k=>Object.hasOwn(d[k]??{},'value')&&d[k].enumerable===true)}
const json=x=>JSON.stringify(x)+'\n';
function parse(b,cap,reason){ok(Buffer.isBuffer(b)&&b.length>0&&b.length<=cap,reason);try{const text=new TextDecoder('utf-8',{fatal:true}).decode(b),v=JSON.parse(text);ok(json(v)===text,reason);return v}catch{throw Error(reason)}}
function gate(d){ok(ACTUAL_CONTEXT_ENABLED&&digest(APPROVED_PRIVATE_MANIFEST_SHA256)&&digest(APPROVED_PLATFORM_REVIEW_SHA256)&&APPROVED_PRIVATE_MANIFEST_SHA256!==priorManifest&&APPROVED_PLATFORM_REVIEW_SHA256!==priorPlatform&&(d===undefined||d===APPROVED_PRIVATE_MANIFEST_SHA256),'actual_context_not_admitted')}
export function assertActualContextAdmitted(d){gate(d);ok(d===APPROVED_PRIVATE_MANIFEST_SHA256,'actual_context_not_admitted');return true}
function samePin(x,p){return own(x,Object.keys(p))&&Object.entries(p).every(([k,v])=>x[k]===v)}
function windowShape(p){return date(p.authorizedStartUtc)&&date(p.authorizedEndUtc)&&Date.parse(p.authorizedEndUtc)>Date.parse(p.authorizedStartUtc)&&Date.parse(p.authorizedEndUtc)-Date.parse(p.authorizedStartUtc)<=ACTUAL_LIMITS.maximumElapsedMs}
const privateKeys=['schemaVersion','profile','fixtureOnly','authorizedStartUtc','authorizedEndUtc','scopeManifestSHA256','ownerApprovalReceiptSHA256','platformReviewSHA256','endpointCapabilitySHA256','proxyCapabilitySHA256','caPath','caUid','caMode','caSHA256','caBytes','nodePin'];
function privateShape(p,fixtureOnly){
 ok(own(p,privateKeys)&&p.schemaVersion===1&&p.fixtureOnly===fixtureOnly&&p.profile===(fixtureOnly?'aero_cross_pool_context_fixture_v1':'aero_first_cross_pool_actual_private_context_v1')&&p.scopeManifestSHA256===ACTUAL_SCOPE_MANIFEST_SHA256&&windowShape(p),'private_context_scope');
 ok([p.ownerApprovalReceiptSHA256,p.platformReviewSHA256,p.endpointCapabilitySHA256,p.proxyCapabilitySHA256,p.caSHA256].every(digest)&&p.ownerApprovalReceiptSHA256!==priorOwner&&p.platformReviewSHA256!==priorPlatform&&samePin(p.nodePin,NODE_PIN),'private_context_pin');
 ok(typeof p.caPath==='string'&&p.caPath.length>0&&p.caPath.length<=512&&resolve(p.caPath)===p.caPath&&Number.isSafeInteger(p.caUid)&&p.caUid>=0&&Number.isInteger(p.caMode)&&p.caMode>=0&&p.caMode<=0o777&&(p.caMode&0o022)===0&&Number.isSafeInteger(p.caBytes)&&p.caBytes>0&&p.caBytes<=65536,'private_context_ca');
 if(fixtureOnly)ok(/^\/fixture\/[a-zA-Z0-9_-]+\.pem$/.test(p.caPath),'fixture_only');
 else ok(p.caUid===CA_PIN.uid&&p.caMode===CA_PIN.mode&&p.caSHA256===CA_PIN.sha256&&p.caBytes===CA_PIN.bytes,'actual_ca_pin');
 return true;
}
function endpointShape(v,fixtureOnly){
 if(fixtureOnly){ok(v==='https://aero-context.invalid/v2/notRealFixtureKey_crossPool','fixture_endpoint');return v}
 ok(typeof v==='string'&&/^https:\/\/base-mainnet\.g\.alchemy\.com\/v2\/[A-Za-z0-9_-]{8,128}$/.test(v),'endpoint_scope');
 let u;try{u=new URL(v)}catch{throw Error('endpoint_scope')}ok(u.href===v&&u.protocol==='https:'&&u.hostname==='base-mainnet.g.alchemy.com'&&!u.port&&!u.username&&!u.password&&!u.search&&!u.hash,'endpoint_scope');return v;
}
function proxyShape(v,fixtureOnly){
 const matched=typeof v==='string'&&v.length<=512&&/^https?:\/\/[A-Za-z0-9.-]+:([1-9][0-9]{0,4})$/.exec(v);ok(matched&&Number(matched[1])<=65535,'proxy_scope');
 let u;try{u=new URL(v)}catch{throw Error('proxy_scope')}ok(!u.username&&!u.password&&u.pathname==='/'&&!u.search&&!u.hash,'proxy_scope');if(fixtureOnly)ok(u.hostname.endsWith('.invalid'),'fixture_proxy');
}
function selectEndpointAssignment(raw,fixtureOnly){
 ok(Buffer.isBuffer(raw)&&raw.length>0&&raw.length<=65536,'env_file_scope');let text;try{text=new TextDecoder('utf-8',{fatal:true}).decode(raw)}catch{throw Error('env_file_scope')}
 const lines=text.split(/\r?\n/),mentions=lines.filter(l=>/^\s*(?:export\s+)?BASE_RPC_URL\s*=/.test(l));ok(mentions.length===1&&mentions[0].startsWith('BASE_RPC_URL='),'env_endpoint_assignment');return endpointShape(mentions[0].slice('BASE_RPC_URL='.length),fixtureOnly);
}
function selectedEnvironment(env,p,fixtureOnly){
 privateShape(p,fixtureOnly);ok(own(env,CHILD_KEYS,fixtureOnly),'child_environment_scope');const d=Object.getOwnPropertyDescriptors(env);const selected=Object.fromEntries(CHILD_KEYS.map(k=>[k,d[k].value]));
 endpointShape(selected.BASE_RPC_URL,fixtureOnly);proxyShape(selected.HTTPS_PROXY,fixtureOnly);ok(selected.NODE_USE_ENV_PROXY==='1'&&selected.NODE_EXTRA_CA_CERTS===p.caPath&&sha(Buffer.from(selected.BASE_RPC_URL))===p.endpointCapabilitySHA256&&sha(Buffer.from(selected.HTTPS_PROXY))===p.proxyCapabilitySHA256,'child_capability_mismatch');return selected;
}
function certificateBytes(bytes,p){ok(Buffer.isBuffer(bytes)&&bytes.length===p.caBytes&&sha(bytes)===p.caSHA256,'ca_digest_mismatch');const t=bytes.toString('ascii');ok(/^-----BEGIN CERTIFICATE-----\r?\n[A-Za-z0-9+/=\r\n]+-----END CERTIFICATE-----\r?\n?$/.test(t)&&!t.includes('PRIVATE KEY'),'certificate_only_required');}
// Pure synthetic seams only: fake endpoint/route/CA namespace is mandatory;
// no private capability values are returned and no actual I/O occurs.
function parseFixtureJSON(text,cap=131072){ok(typeof text==='string'&&Buffer.byteLength(text)<=cap,'fixture_json_required');try{const v=JSON.parse(text);ok(JSON.stringify(v)===text,'fixture_json_required');return v}catch{throw Error('fixture_json_required')}}
export function validateAeroCrossPoolFixtureContext(controlJson){
 const o=parseFixtureJSON(controlJson);ok(own(o,['context','environment','caBase64','envText'])&&typeof o.caBase64==='string'&&o.caBase64.length<=87384&&typeof o.envText==='string'&&Buffer.byteLength(o.envText)<=65536,'fixture_json_required');
 const caBytes=Buffer.from(o.caBase64,'base64');ok(caBytes.toString('base64')===o.caBase64,'fixture_ca_encoding');privateShape(o.context,true);const selected=selectedEnvironment(o.environment,o.context,true);certificateBytes(caBytes,o.context);ok(selectEndpointAssignment(Buffer.from(o.envText),true)===selected.BASE_RPC_URL,'fixture_endpoint_mismatch');return Object.freeze({fixtureOnly:true,childKeys:CHILD_KEYS,actualOriginProven:false,executionAdmitted:false});
}
function windowRemaining(p,t){ok(windowShape(p)&&Number.isSafeInteger(t)&&t>=Date.parse(p.authorizedStartUtc)&&t<Date.parse(p.authorizedEndUtc),'window_not_open');return Date.parse(p.authorizedEndUtc)-t;}
export function verifyAeroCrossPoolFixtureWindow(contextJson,t){const p=parseFixtureJSON(contextJson,16384);privateShape(p,true);return windowRemaining(p,t)}
export function verifyWindow(p,now=Date.now()){gate();privateShape(p,false);return windowRemaining(p,now)}

function openPrivateDir(root){
 gate();ok(process.platform==='linux'&&typeof root==='string'&&dirname(root)==='/tmp'&&/^aero-first-cross-pool-actual-[A-Za-z0-9_-]{6,64}$/.test(basename(root))&&resolve(root)===root&&realpathSync(root)===root,'private_context_directory');
 const fd=openSync(root,constants.O_RDONLY|constants.O_DIRECTORY|constants.O_NOFOLLOW);try{const st=fstatSync(fd);ok(st.isDirectory()&&st.uid===process.getuid()&&(st.mode&0o777)===0o700,'private_context_directory');return fd}catch(e){closeSync(fd);throw e}
}
function readBound(path,{cap,uid,mode}){const fd=openSync(path,constants.O_RDONLY|constants.O_NOFOLLOW);try{const a=fstatSync(fd);ok(a.isFile()&&a.uid===uid&&(Array.isArray(mode)?mode.includes(a.mode&0o777):(a.mode&0o777)===mode)&&a.size>0&&a.size<=cap,'bound_file_permissions');const b=readFileSync(fd),z=fstatSync(fd);ok(b.length===a.size&&z.size===a.size&&z.ino===a.ino&&z.dev===a.dev&&z.mtimeMs===a.mtimeMs,'bound_file_changed');return b}finally{closeSync(fd)}}
function readPrivate(fd,name){ok([MANIFEST_NAME,OWNER_NAME].includes(name),'private_context_filename');return readBound(join('/proc/self/fd',String(fd),name),{cap:16384,uid:process.getuid(),mode:0o600})}
function readPublic(name,cap=16384){return readBound(actualEvidencePath(name),{cap,uid:process.getuid(),mode:[0o600,0o644]})}
function readPrivateMarker(name){return readBound(actualEvidencePath(name),{cap:4096,uid:process.getuid(),mode:0o600})}
function ownerReceipt(r,p){
 ok(own(r,['schemaVersion','profile','approvedAtUtc','approvedStartUtc','approvedEndUtc','scopeManifestSHA256','sourceMessageId','maximumOriginAttempts','readOnlyAuthorized','retryAllowed','noFork','noWallet','noTransactions','noPaidServices'])&&r.schemaVersion===1&&r.profile==='aero_first_cross_pool_fresh_owner_approval_v1'&&date(r.approvedAtUtc)&&Date.parse(r.approvedAtUtc)>freshAfter&&Date.parse(r.approvedAtUtc)<=Date.parse(p.authorizedStartUtc)&&r.approvedStartUtc===p.authorizedStartUtc&&r.approvedEndUtc===p.authorizedEndUtc&&r.scopeManifestSHA256===ACTUAL_SCOPE_MANIFEST_SHA256&&typeof r.sourceMessageId==='string'&&/^[A-Za-z0-9_-]{8,200}$/.test(r.sourceMessageId)&&r.maximumOriginAttempts===63&&r.readOnlyAuthorized===true&&r.retryAllowed===false&&['noFork','noWallet','noTransactions','noPaidServices'].every(k=>r[k]===true),'fresh_owner_receipt_scope');return r.approvedAtUtc;
}
const pinKeys=['context','launcher','wireRunner','scopePlan','responseDecoder'];
function platformReceipt(r,p,approvedAtUtc){
 ok(own(r,['schemaVersion','profile','reviewedAtUtc','approvedStartUtc','approvedEndUtc','scopeManifestSHA256','ownerApprovalReceiptSHA256','maximumOriginAttempts','readOnlyAuthorized','sourceSanctionVerified','managedEnvironmentAliasesVerified','caMetadataAndPinVerified','noTLSBypassVerified','nodeBinaryVerified','independentReviewComplete','nodePin','publicCAPin','draftSourcePins'])&&r.schemaVersion===1&&r.profile==='aero_first_cross_pool_platform_review_v1'&&date(r.reviewedAtUtc)&&Date.parse(r.reviewedAtUtc)>=Date.parse(approvedAtUtc)&&Date.parse(r.reviewedAtUtc)<=Date.parse(p.authorizedStartUtc)&&r.approvedStartUtc===p.authorizedStartUtc&&r.approvedEndUtc===p.authorizedEndUtc&&r.scopeManifestSHA256===ACTUAL_SCOPE_MANIFEST_SHA256&&r.ownerApprovalReceiptSHA256===p.ownerApprovalReceiptSHA256&&r.maximumOriginAttempts===63,'platform_review_scope');
 ok(['readOnlyAuthorized','sourceSanctionVerified','managedEnvironmentAliasesVerified','caMetadataAndPinVerified','noTLSBypassVerified','nodeBinaryVerified','independentReviewComplete'].every(k=>r[k]===true)&&samePin(r.nodePin,NODE_PIN)&&samePin(r.publicCAPin,CA_PIN)&&own(r.draftSourcePins,pinKeys)&&pinKeys.every(k=>digest(r.draftSourcePins[k])),'platform_review_unqualified');
}
function replaceExactly(text,before,after){const lines=text.split('\n');ok(lines.filter(x=>x===before).length===1,'source_gate_transform_mismatch');return lines.map(x=>x===before?after:x).join('\n')}
function verifyReviewedSourcePins(pins){
 // Public receipt pins the hard-disabled draft source bytes, avoiding a
 // circular self hash. Actual source must normalize to those exact bytes;
 // only the one gate per source plus context's two private/public digest
 // placeholders may have changed. Root independently reviews exact enabled
 // hashes separately before any release marker.
 const read=n=>readFileSync(new URL(n,import.meta.url),'utf8');
 let c=read('./aero-first-cross-pool-state-actual-context.mjs');
 c=replaceExactly(c,'export const ACTUAL_CONTEXT_ENABLED=true;','export const ACTUAL_CONTEXT_ENABLED=false;');
 c=replaceExactly(c,`export const APPROVED_PRIVATE_MANIFEST_SHA256='${APPROVED_PRIVATE_MANIFEST_SHA256}';`,'export const APPROVED_PRIVATE_MANIFEST_SHA256=null;');
 c=replaceExactly(c,`export const APPROVED_PLATFORM_REVIEW_SHA256='${APPROVED_PLATFORM_REVIEW_SHA256}';`,'export const APPROVED_PLATFORM_REVIEW_SHA256=null;');
 const l=replaceExactly(read('./aero-first-cross-pool-state-actual-launcher.mjs'),'export const ACTUAL_LAUNCHER_ENABLED=true;','export const ACTUAL_LAUNCHER_ENABLED=false;');
 const w=replaceExactly(read('./aero-first-cross-pool-state-actual-runner.mjs'),'export const ACTUAL_WIRE_RUNNER_ENABLED=true;','export const ACTUAL_WIRE_RUNNER_ENABLED=false;');
 ok(sha(c)===pins.context&&sha(l)===pins.launcher&&sha(w)===pins.wireRunner&&sha(read('./aero-first-cross-pool-state-plan.mjs'))===pins.scopePlan&&sha(read('./aero-first-cross-pool-actual-response.mjs'))===pins.responseDecoder&&pins.responseDecoder==='61d8fb5246d7aeef345dd6419d8ad53a3617c5467d49fcac96bb6d853c068f35','reviewed_source_changed');
}
export function readApprovedContext(file,d){
 assertActualContextAdmitted(d);ok(typeof file==='string'&&basename(file)===MANIFEST_NAME&&resolve(file)===file,'private_context_filename');const fd=openPrivateDir(dirname(file));let p,approvedAt;
 try{const b=readPrivate(fd,MANIFEST_NAME);ok(sha(b)===d,'private_context_changed');p=parse(b,16384,'private_context_invalid');privateShape(p,false);ok(p.platformReviewSHA256===APPROVED_PLATFORM_REVIEW_SHA256,'platform_review_digest');const owner=readPrivate(fd,OWNER_NAME);ok(sha(owner)===p.ownerApprovalReceiptSHA256,'owner_receipt_digest');approvedAt=ownerReceipt(parse(owner,16384,'owner_receipt_invalid'),p)}finally{closeSync(fd)}
 const q=readPublic(ACTUAL_NAMES.platformReview);ok(sha(q)===APPROVED_PLATFORM_REVIEW_SHA256,'platform_review_digest');const r=parse(q,16384,'platform_review_invalid');platformReceipt(r,p,approvedAt);verifyReviewedSourcePins(r.draftSourcePins);Object.freeze(p.nodePin);return Object.freeze(p);
}
function inspectActualCA(p){gate();ok(realpathSync(p.caPath)===p.caPath,'actual_ca_path');const b=readBound(p.caPath,{cap:CA_PIN.bytes,uid:CA_PIN.uid,mode:CA_PIN.mode});certificateBytes(b,p)}
export function verifyActualNodeBinary(){gate();const file=process.execPath,st=lstatSync(file);ok(st.isFile()&&!st.isSymbolicLink()&&(st.mode&0o022)===0&&st.size===NODE_PIN.bytes&&sha(readFileSync(file))===NODE_PIN.sha256,'node_binary_pin');return file}
export function readApprovedAeroEndpoint(p){gate();privateShape(p,false);const path=resolve(ROOT,'../flash-loan-review/.env');ok(realpathSync(path)===path,'env_file_path');const endpoint=selectEndpointAssignment(readBound(path,{cap:65536,uid:process.getuid(),mode:0o600}),false);ok(sha(Buffer.from(endpoint))===p.endpointCapabilitySHA256,'endpoint_capability_changed');return endpoint}
export function makeActualChildEnvironment(ambient,endpoint,p){
 gate();privateShape(p,false);ok(ambient&&typeof ambient==='object'&&typeof ambient.HTTPS_PROXY==='string'&&ambient.https_proxy===ambient.HTTPS_PROXY&&ambient.NODE_USE_ENV_PROXY==='1'&&ambient.NODE_EXTRA_CA_CERTS===p.caPath&&ambient.CODEX_PROXY_CERT===p.caPath&&ambient.SSL_CERT_FILE===p.caPath&&!Object.hasOwn(ambient,'NODE_OPTIONS')&&!Object.hasOwn(ambient,'NODE_TLS_REJECT_UNAUTHORIZED'),'platform_capability_mismatch');
 const only={BASE_RPC_URL:endpoint,HTTPS_PROXY:ambient.HTTPS_PROXY,NODE_EXTRA_CA_CERTS:ambient.NODE_EXTRA_CA_CERTS,NODE_USE_ENV_PROXY:'1'};validateActualChildEnvironment(only,p);return only;
}
export function validateActualChildEnvironment(env,p){gate();const e=selectedEnvironment(env,p,false);inspectActualCA(p);return {endpoint:e.BASE_RPC_URL,redactionValues:[e.BASE_RPC_URL,e.BASE_RPC_URL.slice(e.BASE_RPC_URL.lastIndexOf('/')+1),e.HTTPS_PROXY,e.NODE_EXTRA_CA_CERTS]}}
export function actualEvidencePath(name){gate();ok(Object.values(ACTUAL_NAMES).includes(name),'actual_evidence_name');const dir=resolve(E);ok(realpathSync(dir)===dir&&lstatSync(dir).isDirectory(),'actual_evidence_directory');return join(dir,name)}
function directorySync(){const fd=openSync(E,constants.O_RDONLY|constants.O_DIRECTORY|constants.O_NOFOLLOW);try{fsyncSync(fd)}finally{closeSync(fd)}}
function processStartTicks(pid){ok(Number.isSafeInteger(pid)&&pid>0,'parent_identity');const text=readFileSync(`/proc/${pid}/stat`,'utf8'),i=text.lastIndexOf(') ');ok(i>0,'parent_identity');const t=text.slice(i+2).trim().split(/\s+/)[19];ok(/^\d+$/.test(t),'parent_identity');return t}
const attemptKeys=['schemaVersion','profile','privateManifestSHA256','platformReviewSHA256','ownerApprovalReceiptSHA256','scopeManifestSHA256','launcherPid','launcherStartTicks','createdAt','authorizedStartUtc','authorizedEndUtc'];
function validateAttempt(r,p,d,pid){ok(own(r,attemptKeys)&&r.schemaVersion===1&&r.profile==='aero_first_cross_pool_actual_read_scope_v1'&&r.privateManifestSHA256===d&&r.platformReviewSHA256===APPROVED_PLATFORM_REVIEW_SHA256&&r.ownerApprovalReceiptSHA256===p.ownerApprovalReceiptSHA256&&r.scopeManifestSHA256===ACTUAL_SCOPE_MANIFEST_SHA256&&r.launcherPid===pid&&typeof r.launcherStartTicks==='string'&&/^\d+$/.test(r.launcherStartTicks)&&date(r.createdAt)&&r.authorizedStartUtc===p.authorizedStartUtc&&r.authorizedEndUtc===p.authorizedEndUtc&&Date.parse(r.createdAt)>=Date.parse(p.authorizedStartUtc)&&Date.parse(r.createdAt)<Date.parse(p.authorizedEndUtc)&&processStartTicks(pid)===r.launcherStartTicks,'actual_attempt_binding')}
export function buildActualAttemptRecord(p,d){assertActualContextAdmitted(d);verifyWindow(p);return {schemaVersion:1,profile:'aero_first_cross_pool_actual_read_scope_v1',privateManifestSHA256:d,platformReviewSHA256:p.platformReviewSHA256,ownerApprovalReceiptSHA256:p.ownerApprovalReceiptSHA256,scopeManifestSHA256:p.scopeManifestSHA256,launcherPid:process.pid,launcherStartTicks:processStartTicks(process.pid),createdAt:new Date().toISOString(),authorizedStartUtc:p.authorizedStartUtc,authorizedEndUtc:p.authorizedEndUtc}}
function reserve(name,fields){const path=actualEvidencePath(name),fd=openSync(path,'wx',0o600);try{writeFileSync(fd,json(fields));fsyncSync(fd)}finally{closeSync(fd)}directorySync()}
export function acquireActualSharedLock(record,p,d){
 assertActualContextAdmitted(d);verifyWindow(p);validateAttempt(record,p,d,process.pid);ok([ACTUAL_NAMES.attempt,ACTUAL_NAMES.origins,ACTUAL_NAMES.journal,ACTUAL_NAMES.result].every(n=>!existsSync(actualEvidencePath(n))),'actual_attempt_already_present');
 const path=actualEvidencePath(ACTUAL_NAMES.sharedLock),fd=openSync(path,'wx',0o600),owned=fstatSync(fd);let done=false;
 const release=()=>{if(done)return;done=true;try{const x=lstatSync(path);ok(!x.isSymbolicLink()&&x.dev===owned.dev&&x.ino===owned.ino,'market_lock_identity');unlinkSync(path);directorySync()}finally{closeSync(fd)}};
 try{writeFileSync(fd,json(record));fsyncSync(fd);directorySync()}catch(e){release();throw Error('market_lock_create_failed')}return release;
}
export const ACTUAL_CLOSED_FLAGS=Object.freeze({actualOriginProven:false,actualNewStateObserved:false,networkAuthorized:false,quoteAuthorized:false,executionAdmitted:false,retryAllowed:false,externalTransactionsSent:0});
export const ACTUAL_STOP_REASONS=Object.freeze(['transport_time_budget','transport_error','response_too_large','response_read_error','credential_echo_refused','malformed_json','provider_rpc_error','transport_failed','timeout','canonical_form_rejected','fixed_scope_refused','invalid_utf8','semantic_replay_refused','admission_refused']);
const summaryKeys=['schemaVersion','sourceType','scopeManifestSHA256','privateManifestSHA256','attemptDigest','startedAt','finishedAt','status','stopReason','reservedOrigins','dispatchedOrigins','validatedRows','journalRows','originsSHA256','journalSHA256','canonicalRecheckMatched',...Object.keys(ACTUAL_CLOSED_FLAGS)];
const integerCount=x=>Number.isSafeInteger(x)&&x>=0&&x<=63;
// Pure shape validation only; no supplied summary is actual origin proof.
export function validateActualChildSummaryData(v,expected){
 ok(own(expected,['privateManifestSHA256','attemptDigest','authorizedStartUtc','authorizedEndUtc','createdAt'])&&digest(expected.privateManifestSHA256)&&digest(expected.attemptDigest)&&windowShape(expected)&&date(expected.createdAt),'child_summary_expected');
 ok(own(v,summaryKeys)&&v.schemaVersion===1&&v.sourceType==='actual_read_only_transport_terminal'&&v.scopeManifestSHA256===ACTUAL_SCOPE_MANIFEST_SHA256&&v.privateManifestSHA256===expected.privateManifestSHA256&&v.attemptDigest===expected.attemptDigest&&Object.entries(ACTUAL_CLOSED_FLAGS).every(([k,x])=>v[k]===x)&&digest(v.originsSHA256)&&digest(v.journalSHA256),'child_summary_shape');
 ok(date(v.startedAt)&&date(v.finishedAt)&&Date.parse(v.startedAt)>=Date.parse(expected.authorizedStartUtc)&&Date.parse(v.startedAt)>=Date.parse(expected.createdAt)&&Date.parse(v.finishedAt)>=Date.parse(v.startedAt)&&Date.parse(v.finishedAt)<=Date.parse(expected.authorizedEndUtc)&&Date.parse(v.finishedAt)-Date.parse(v.startedAt)<=180000,'child_summary_time');
 ok([v.reservedOrigins,v.dispatchedOrigins,v.validatedRows,v.journalRows].every(integerCount)&&v.journalRows===v.reservedOrigins&&v.dispatchedOrigins<=v.reservedOrigins&&v.reservedOrigins-v.dispatchedOrigins<=1&&v.validatedRows<=v.dispatchedOrigins&&v.validatedRows<=v.journalRows,'child_summary_counts');
 if(v.status==='complete_transport_only')ok(v.stopReason===null&&v.canonicalRecheckMatched===true&&v.reservedOrigins===63&&v.dispatchedOrigins===63&&v.validatedRows===63&&v.journalRows===63,'child_summary_complete');
 else ok(v.status==='partial_or_unavailable'&&ACTUAL_STOP_REASONS.includes(v.stopReason)&&v.canonicalRecheckMatched===false,'child_summary_partial');return true;
}
const launcherResultKeys=['schemaVersion','sourceType','scopeManifestSHA256','privateManifestSHA256','attemptDigest','startedAt','finishedAt','status','reason','childSummary',...Object.keys(ACTUAL_CLOSED_FLAGS)];
function validateLauncherRecord(v,p,d,r,a){
 ok(own(v,launcherResultKeys)&&v.schemaVersion===1&&v.sourceType==='actual_read_only_launcher_terminal'&&v.privateManifestSHA256===d&&v.scopeManifestSHA256===ACTUAL_SCOPE_MANIFEST_SHA256&&v.attemptDigest===sha(a)&&Object.entries(ACTUAL_CLOSED_FLAGS).every(([k,x])=>v[k]===x)&&date(v.startedAt)&&date(v.finishedAt)&&v.startedAt===r.createdAt&&Date.parse(v.finishedAt)>=Date.parse(v.startedAt)&&Buffer.byteLength(json(v))<=8192,'launcher_result_binding');
 if(v.status==='child_summary_verified'){ok(v.reason===null,'launcher_result_binding');validateActualChildSummaryData(v.childSummary,{privateManifestSHA256:d,attemptDigest:sha(a),authorizedStartUtc:p.authorizedStartUtc,authorizedEndUtc:p.authorizedEndUtc,createdAt:r.createdAt});}
 else ok(v.status==='child_unavailable_or_invalid'&&v.reason==='child_result_unavailable_or_invalid'&&v.childSummary===null,'launcher_result_binding');
}
// Only launcher attempt and bounded typed launcher result; runner owns its
// own origin/journal files and must use exclusive mode under admission.
export function reserveActualMarker(name,fields,p,d){
 assertActualContextAdmitted(d);ok([ACTUAL_NAMES.attempt,ACTUAL_NAMES.result].includes(name),'actual_marker_name');
 if(name===ACTUAL_NAMES.attempt){verifyWindow(p);validateAttempt(fields,p,d,process.pid);const lock=readPrivateMarker(ACTUAL_NAMES.sharedLock);ok(lock.toString('utf8')===json(fields),'market_lock_attempt_mismatch')}
 else {const a=readPrivateMarker(ACTUAL_NAMES.attempt),r=parse(a,4096,'attempt_marker_invalid');validateAttempt(r,p,d,process.pid);validateLauncherRecord(fields,p,d,r,a)}
 reserve(name,fields);
}
export function verifyActualRunnerAdmission(p,d){
 assertActualContextAdmitted(d);verifyWindow(p);const a=readPrivateMarker(ACTUAL_NAMES.attempt),l=readPrivateMarker(ACTUAL_NAMES.sharedLock);ok(a.equals(l),'shared_attempt_marker_mismatch');const r=parse(a,4096,'attempt_marker_invalid');validateAttempt(r,p,d,process.ppid);ok(Date.parse(r.createdAt)<=Date.now(),'actual_attempt_time');return {launcherPid:r.launcherPid,createdAt:r.createdAt,attemptDigest:sha(a)};
}

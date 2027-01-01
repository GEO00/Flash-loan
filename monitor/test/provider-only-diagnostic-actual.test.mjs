import test from 'node:test';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';
import {mkdtempSync,rmSync,realpathSync,existsSync,renameSync,writeFileSync,readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';import {join} from 'node:path';
import {ACTUAL_RUNNER_ENABLED,APPROVED_PRIVATE_MANIFEST_SHA256,APPROVED_PLATFORM_SOURCE_SANCTION_SHA256,NODE_PIN,CA_PIN,CA_PLATFORM_OWNER_MODE,CHILD_KEYS,REQUEST,parseExactEndpointAssignment,validatePrivateManifestShape,validatePlatformReviewReceipt,validateCleanChildEnvironment,createActualRunnerFixture,readApprovedPrivateManifest,inspectActualCA,reserveActualMarker,ATTEMPT_NAME} from '../provider-only-diagnostic-actual-runner.mjs';
import {ACTUAL_LAUNCHER_ENABLED,buildActualDiagnosticDraft,makeCleanProxyChildEnvironment,validateChildResult,mockHistoricExclusive} from '../provider-only-diagnostic-actual-launcher.mjs';
const sha=b=>createHash('sha256').update(b).digest('hex');
const endpoint='https://base-mainnet.g.alchemy.com/v2/EXPLICIT_NONSECRET_FIXTURE';
const proxy='http://platform-fixture.invalid:8080',caPath='/fixture/cert.pem',caBytes=Buffer.from('-----BEGIN CERTIFICATE-----\nQUJDRA==\n-----END CERTIFICATE-----\n');
const p={schemaVersion:1,profile:'provider_only_actual_transport_private_launch_v1',fixtureOnly:true,authorizedStartUtc:'2027-01-01T03:30:00.000Z',authorizedEndUtc:'2027-01-01T03:35:00.000Z',platformSanctionReviewSHA256:'1'.repeat(64),proxyCapabilitySHA256:sha(Buffer.from(proxy)),caPath,caUid:1234,caMode:0o644,caSHA256:sha(caBytes),caBytes:caBytes.length,nodePin:NODE_PIN};
const ca={regularFile:true,symlink:false,uid:1234,mode:0o644,bytes:caBytes};
const ambient={HTTPS_PROXY:proxy,https_proxy:proxy,NODE_USE_ENV_PROXY:'1',NODE_EXTRA_CA_CERTS:caPath,CODEX_PROXY_CERT:caPath,SSL_CERT_FILE:caPath,BASE_RPC_URL:'ignored ambient endpoint',HOME:'ignored',WALLET_KEY:'ignored fake wallet'};
const child=makeCleanProxyChildEnvironment(ambient,endpoint,p,ca,{fixtureOnly:true});
test('actual launcher and runner hard-disabled before private reads/marker; no platform or window pin',()=>{
 const m=buildActualDiagnosticDraft();assert.equal(ACTUAL_RUNNER_ENABLED,false);assert.equal(ACTUAL_LAUNCHER_ENABLED,false);assert.equal(APPROVED_PRIVATE_MANIFEST_SHA256,null);assert.equal(APPROVED_PLATFORM_SOURCE_SANCTION_SHA256,null);assert.equal(m.networkAuthorized,false);assert.equal(m.approvedWindow,null);assert.equal(m.actualTransportVerified,false);
 assert.deepEqual(m.nodePin,NODE_PIN);assert.deepEqual(m.publicNonsecretCAPin,CA_PIN);assert.deepEqual(m.caPlatformOwnerMode,CA_PLATFORM_OWNER_MODE);assert.deepEqual(m.cleanChildKeys,CHILD_KEYS);assert.equal(m.limits.origins,1);assert.equal(m.limits.retries,0);
 assert.throws(()=>readApprovedPrivateManifest('/does/not/exist','a'.repeat(64)),/private_launch_not_admitted/);assert.throws(()=>inspectActualCA(p),/actual_ca_not_admitted/);assert.throws(()=>reserveActualMarker(ATTEMPT_NAME,{}),/actual_marker_not_admitted/);
 assert.ok(!JSON.stringify(m).includes(proxy)&&!JSON.stringify(m).includes(caPath)&&!JSON.stringify(m).includes(endpoint));
});
test('exact .env assignment is sole endpoint capability, no expansion, duplicate, or unsafe URL',()=>{
 assert.equal(parseExactEndpointAssignment(Buffer.from('OTHER=ignored\nBASE_RPC_URL='+endpoint+'\n')),endpoint);
 for(const v of ['BASE_RPC_URL="$VARIABLE"','BASE_RPC_URL='+endpoint+'\nBASE_RPC_URL='+endpoint,'export BASE_RPC_URL='+endpoint,' BASE_RPC_URL='+endpoint,'BASE_RPC_URL='+endpoint+'?redirect=1','BASE_RPC_URL=https://not-provider.invalid/v2/abcdefgh'])assert.throws(()=>parseExactEndpointAssignment(Buffer.from(v)));
});
test('private fixture manifest, exact platform aliases/CA pin and minimized child env',()=>{
 assert.ok(validatePrivateManifestShape(p,{fixtureOnly:true}));assert.ok(validateCleanChildEnvironment(child,p,ca,{fixtureOnly:true}));assert.deepEqual(Object.keys(child).sort(),[...CHILD_KEYS].sort());assert.equal(child.BASE_RPC_URL,endpoint);assert.equal(Object.hasOwn(child,'WALLET_KEY'),false);assert.equal(Object.hasOwn(child,'HOME'),false);
 for(const a of [{...ambient,https_proxy:'http://unapproved.invalid:8080'},{...ambient,NODE_USE_ENV_PROXY:'0'},{...ambient,CODEX_PROXY_CERT:'/different'},{...ambient,SSL_CERT_FILE:'/different'},{...ambient,NODE_OPTIONS:'--fixture'},{...ambient,NODE_TLS_REJECT_UNAUTHORIZED:'0'}])assert.throws(()=>makeCleanProxyChildEnvironment(a,endpoint,p,ca,{fixtureOnly:true}));
 for(const b of [{...ca,symlink:true},{...ca,uid:99},{...ca,mode:0o666},{...ca,bytes:Buffer.from('-----BEGIN PRIVATE KEY-----')}])assert.throws(()=>makeCleanProxyChildEnvironment(ambient,endpoint,p,b,{fixtureOnly:true}));
 assert.throws(()=>validateCleanChildEnvironment({...child,NO_PROXY:'*'},p,ca,{fixtureOnly:true}));assert.throws(()=>validatePrivateManifestShape({...p,fixtureOnly:false}),/actual_ca_pin/);
});
test('review receipt exact scope and actual CA owner/mode must be pinned',()=>{
 const actual={...p,fixtureOnly:false,caUid:CA_PLATFORM_OWNER_MODE.uid,caMode:CA_PLATFORM_OWNER_MODE.mode,caSHA256:CA_PIN.sha256,caBytes:CA_PIN.bytes};
 assert.ok(validatePrivateManifestShape(actual));assert.throws(()=>validatePrivateManifestShape({...actual,caUid:1000}),/actual_ca_pin/);assert.throws(()=>validatePrivateManifestShape({...actual,caMode:0o600}),/actual_ca_pin/);
 const r={schemaVersion:1,profile:'provider_only_platform_managed_transport_independent_review_v1',reviewedAtUtc:'2027-01-01T03:19:00.000Z',approvedStartUtc:p.authorizedStartUtc,approvedEndUtc:p.authorizedEndUtc,ownerApprovalReceiptSHA256:'a'.repeat(64),oneReadOnlyAuthorized:true,sourceSanctionVerified:true,managedEnvironmentAliasesVerified:true,caMetadataAndPinVerified:true,noTLSBypassVerified:true,nodeBinaryVerified:true,independentReviewComplete:true,approvedMethod:'eth_chainId',nodePin:NODE_PIN,publicNonsecretCAPin:CA_PIN};
 assert.ok(validatePlatformReviewReceipt(r,actual));for(const x of [{...r,sourceSanctionVerified:false},{...r,independentReviewComplete:false},{...r,approvedMethod:'eth_getCode'},{...r,approvedEndUtc:'2027-01-01T03:36:00.000Z'},{...r,privateProxy:proxy}])assert.throws(()=>validatePlatformReviewReceipt(x,actual));
});
test('shared exclusive fixture refuses concurrent attempt and releases only owned inode',()=>{
 const d=mkdtempSync(join(realpathSync(tmpdir()),'provider-actual-fixture-')),file=join(d,'provider-only-actual-fixture.shared.lock'),moved=join(d,'moved');
 try{const release=mockHistoricExclusive(file);assert.ok(existsSync(file));assert.throws(()=>mockHistoricExclusive(file),/market_read_lock_present/);release();assert.equal(existsSync(file),false);
 const other=mockHistoricExclusive(file);renameSync(file,moved);writeFileSync(file,'replacement',{flag:'wx'});other();assert.equal(readFileSync(file,'utf8'),'replacement');
 }finally{rmSync(d,{recursive:true,force:true});}
});
test('fixture one-read exact envelope, sanitized categories, marker once and no actual readiness',async()=>{
 let attempts=0,claims=0;const one=createActualRunnerFixture({env:child,p,ca,reserveOrigin:()=>{claims++;},fetcher:async(url,o)=>{attempts++;assert.equal(url,endpoint);assert.equal(o.redirect,'error');assert.deepEqual(JSON.parse(o.body),REQUEST);return new Response(JSON.stringify({jsonrpc:'2.0',id:1,result:'0x2105'}));}});
 const v=await one();assert.equal(v.chainIdentityMatched,true);assert.equal(v.actualTransportVerified,false);assert.equal(v.attemptedOrigins,1);assert.equal(attempts,1);assert.equal(claims,1);assert.ok(validateChildResult(Buffer.from(JSON.stringify(v)),{fixtureOnly:true}));await assert.rejects(one(),/attempt_consumed/);
 assert.throws(()=>createActualRunnerFixture({env:child,p,ca,reserveOrigin:()=>{},fetcher:globalThis.fetch}),/fixture_required/);
 for(const [f,reason,cat] of [[async()=>{throw new TypeError(endpoint,{cause:{code:'ENOTFOUND',stack:proxy}})},'transport_failure','dns_resolution'],[async()=>new Response(null,{status:302}),'http_status','http_status'],[async()=>new Response(JSON.stringify({jsonrpc:'2.0',id:1,result:endpoint})),'credential_echo_refused',undefined],[async()=>new Response('x'.repeat(4097)),'response_too_large',undefined]]){
  const r=await createActualRunnerFixture({env:child,p,ca,reserveOrigin:()=>{},fetcher:f})();assert.equal(r.reason,reason);assert.equal(r.diagnostic?.category,cat);assert.equal(r.actualTransportVerified,false);assert.ok(validateChildResult(Buffer.from(JSON.stringify(r)),{fixtureOnly:true}));assert.ok(!JSON.stringify(r).includes(endpoint)&&!JSON.stringify(r).includes(proxy)&&!JSON.stringify(r).includes(caPath));
 }
});
test('parent rejects raw/malformed/incorrect child results, no false fixture-to-actual promotion',async()=>{
 const result=await createActualRunnerFixture({env:child,p,ca,reserveOrigin:()=>{},fetcher:async()=>new Response(JSON.stringify({jsonrpc:'2.0',id:1,result:'0x2105'}))})();
 for(const r of [{...result,reason:endpoint},{...result,actualTransportVerified:true},{...result,attemptedOrigins:2},{...result,secret:proxy}])assert.throws(()=>validateChildResult(Buffer.from(JSON.stringify(r)),{fixtureOnly:true}));
 assert.throws(()=>validateChildResult(Buffer.from(JSON.stringify(result))));assert.throws(()=>validateChildResult(Buffer.from('x'.repeat(4097))));
});

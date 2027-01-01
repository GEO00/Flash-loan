import test from 'node:test';import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';import {mkdtempSync,rmSync,statSync,readFileSync,realpathSync,symlinkSync,existsSync,rmdirSync} from 'node:fs';import {tmpdir} from 'node:os';import {join} from 'node:path';
import {PREFLIGHT_ENABLED,buildDiagnosticDraft,REQUEST,LOCK_NAME,FIXTURE_LOCK_NAME,validateFixtureCapabilities,createFixtureOneRead,reserveFixtureAttempt} from '../provider-only-transport-preflight-candidate.mjs';
const sha=b=>createHash('sha256').update(b).digest('hex');
const env={BASE_RPC_URL:'https://base-mainnet.g.alchemy.com/v2/DUMMY_FIXTURE_NONSECRET_KEY',HTTPS_PROXY:'http://managed-fixture.invalid:8080',NODE_EXTRA_CA_CERTS:'/fixture/platform-managed-ca.pem',NODE_USE_ENV_PROXY:'1'};
const ca={regularFile:true,symlink:false,mode:0o400,bytes:Buffer.from('fixture certificate bytes, not actual trust')};
const policy={fixtureOnly:true,proxyCapabilitySHA256:sha(Buffer.from(env.HTTPS_PROXY)),caPath:env.NODE_EXTRA_CA_CERTS,caSHA256:sha(ca.bytes)};
const opts=(overrides={})=>({env,policy,ca,reserveAttempt:()=>{},fetcher:async()=>new Response(JSON.stringify({jsonrpc:'2.0',id:1,result:'0x2105'})),...overrides});
test('draft disabled, no actual capability identity, approval/window or execution readiness',()=>{
 const m=buildDiagnosticDraft();assert.equal(PREFLIGHT_ENABLED,false);assert.equal(m.enabled,false);assert.equal(m.approvedStartUtc,null);assert.equal(m.approvedEndUtc,null);assert.equal(m.platformCapabilityIdentity,null);assert.equal(m.approvedCAFilePin,null);assert.equal(m.networkAuthorized,false);assert.equal(m.maxOriginReads,undefined);assert.equal(m.limits.maxOriginReads,1);assert.equal(m.limits.retries,0);assert.equal(m.permanentAttemptLock,LOCK_NAME);assert.deepEqual(m.request,REQUEST);
});
test('fixture input permits only exact approved key set, pinned proxy shape and CA metadata/bytes',()=>{
 const a=validateFixtureCapabilities(env,policy,ca);assert.equal(a.actualPlatformCapabilityVerified,false);assert.ok(a.proxyShapeAndFixturePinMatched&&a.caFixturePinMatched);
 assert.ok(!JSON.stringify(a).includes(env.BASE_RPC_URL));assert.ok(!JSON.stringify(a).includes(env.HTTPS_PROXY));assert.ok(!JSON.stringify(a).includes(env.NODE_EXTRA_CA_CERTS));
 assert.throws(()=>validateFixtureCapabilities({...env,HTTPS_PROXY:'http://managed-fixture.invalid:99999'},policy,ca),e=>e.message==='invalid_platform_proxy_shape'&&!Object.hasOwn(e,'input'));
 const missing={...env};delete missing.HTTPS_PROXY;
 for(const e of [missing,{...env,NODE_OPTIONS:'fixture'},{...env,NO_PROXY:'*'},{...env,HTTP_PROXY:'fixture'},{...env,NODE_USE_ENV_PROXY:'0'},{...env,HTTPS_PROXY:'http://unknown.invalid:8080'},{...env,HTTPS_PROXY:'http://user:secret@managed-fixture.invalid:8080'},{...env,BASE_RPC_URL:'https://example.invalid/v2/DUMMY_FIXTURE_NONSECRET_KEY'},{...env,BASE_RPC_URL:env.BASE_RPC_URL+'?x=1'},{...env,NODE_EXTRA_CA_CERTS:'/fixture/../wrong.pem'}])assert.throws(()=>validateFixtureCapabilities(e,policy,ca));
 for(const c of [{...ca,symlink:true},{...ca,mode:0o666},{...ca,regularFile:false},{...ca,bytes:Buffer.from('changed')}])assert.throws(()=>validateFixtureCapabilities(env,policy,c));
 assert.throws(()=>validateFixtureCapabilities(env,{...policy,fixtureOnly:false},ca));
 assert.throws(()=>createFixtureOneRead(opts({fetcher:globalThis.fetch})));
});
test('exact one fixture read, exclusive permanent mock lock and no raw output or retry',async()=>{
 let seen=0;const d=mkdtempSync(join(realpathSync(tmpdir()),'provider-preflight-fixture-')),file=join(d,FIXTURE_LOCK_NAME);
 try{
 const one=createFixtureOneRead(opts({reserveAttempt:()=>reserveFixtureAttempt(file),fetcher:async(u,o)=>{
  seen++;assert.equal(u,env.BASE_RPC_URL);assert.equal(o.method,'POST');assert.equal(o.redirect,'error');assert.deepEqual(JSON.parse(o.body),REQUEST);assert.ok(o.signal instanceof AbortSignal);
  return new Response(JSON.stringify({jsonrpc:'2.0',id:1,result:'0x2105'}));
 }}));const result=await one();assert.equal(result.fixtureChainIdentityMatched,true);assert.equal(result.observedChainIdentity,false);assert.equal(result.actualTransportVerified,false);assert.equal(result.attemptedOrigins,1);assert.equal(seen,1);assert.equal(statSync(file).mode&0o777,0o600);
 assert.equal(JSON.parse(readFileSync(file)).fixture,true);assert.ok(!JSON.stringify(result).includes(env.BASE_RPC_URL));
 await assert.rejects(one(),/attempt_already_consumed/);
 const second=createFixtureOneRead(opts({reserveAttempt:()=>reserveFixtureAttempt(file),fetcher:()=>{seen++;}}));const blocked=await second();assert.equal(blocked.attemptedOrigins,0);assert.equal(blocked.reason,'permanent_attempt_not_reserved');assert.equal(seen,1);
 }finally{rmSync(d,{recursive:true,force:true});}
});
test('fixture marker cannot use production basename or a symlinked temporary root',()=>{
 const temp=realpathSync(tmpdir()),d=mkdtempSync(join(temp,'provider-preflight-fixture-')),target=mkdtempSync(join(temp,'provider-preflight-fixture-')),link=mkdtempSync(join(temp,'provider-preflight-fixture-'));
 try{rmdirSync(link);assert.throws(()=>reserveFixtureAttempt(join(d,LOCK_NAME)),/fixture_lock_scope/);symlinkSync(target,link,'dir');assert.throws(()=>reserveFixtureAttempt(join(link,FIXTURE_LOCK_NAME)),/fixture_lock_scope/);assert.equal(existsSync(join(target,FIXTURE_LOCK_NAME)),false);assert.equal(existsSync(join(d,LOCK_NAME)),false);}
 finally{rmSync(link,{force:true});rmSync(d,{recursive:true,force:true});rmSync(target,{recursive:true,force:true});}
});
test('fixture transport failure/HTTP status, invalid envelope, secret echo and response cap are terminal',async()=>{
 const errors=[
 [()=>{throw new TypeError(env.BASE_RPC_URL,{cause:{code:'SELF_SIGNED_CERT_IN_CHAIN',stack:env.HTTPS_PROXY}})},'transport_failure','tls_trust'],
 [async()=>new Response(null,{status:302,headers:{location:'https://outside.invalid'}}),'http_status','http_status'],
 [async()=>new Response(JSON.stringify({jsonrpc:'2.0',id:1,result:'0x1'})),'chain_identity_mismatch',undefined],
 [async()=>new Response(JSON.stringify({jsonrpc:'2.0',id:2,result:'0x2105'})),'chain_identity_mismatch',undefined],
 [async()=>new Response(JSON.stringify({jsonrpc:'2.0',id:1,result:env.BASE_RPC_URL})),'credential_echo_refused',undefined],
 [async()=>new Response('x'.repeat(4097)),'response_too_large',undefined],
 [async()=>new Response(Buffer.from([255])),'invalid_response',undefined]
 ];
 for(const [f,reason,category] of errors){let n=0;const run=createFixtureOneRead(opts({fetcher:(...args)=>{n++;return f(...args);}}));const out=await run();assert.equal(out.reason,reason);assert.equal(out.diagnostic?.category,category);assert.equal(out.attemptedOrigins,1);assert.equal(out.retryAllowed,false);assert.equal(out.actualTransportVerified,false);assert.ok(!JSON.stringify(out).includes(env.BASE_RPC_URL));assert.ok(!JSON.stringify(out).includes(env.HTTPS_PROXY));assert.ok(!JSON.stringify(out).includes(env.NODE_EXTRA_CA_CERTS));await assert.rejects(run(),/attempt_already_consumed/);assert.equal(n,1);}
});
test('deadline expiry is reported even if a fake fetch returns before the real timer',async()=>{
 let t=1,n=0;const run=createFixtureOneRead(opts({now:()=>t,fetcher:async()=>{n++;t=5000;return new Response(JSON.stringify({jsonrpc:'2.0',id:1,result:'0x2105'}));}}));const a=await run();assert.equal(a.reason,'transport_deadline');assert.equal(a.attemptedOrigins,1);assert.equal(n,1);await assert.rejects(run(),/attempt_already_consumed/);
 let backwards=10;const r=createFixtureOneRead(opts({now:()=>backwards,fetcher:async()=>{backwards=9;return new Response(JSON.stringify({jsonrpc:'2.0',id:1,result:'0x2105'}));}}));assert.equal((await r()).reason,'transport_deadline');
});

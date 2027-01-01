import test from 'node:test';import assert from 'node:assert/strict';
import {classifyUpstreamFailure} from '../safe-upstream-transport-diagnostic.mjs';
const out=(e,status)=>classifyUpstreamFailure({error:e,httpStatus:status});
test('allowlisted wrapped native code and safe HTTP observation categories',()=>{
 const cases=[['ENOTFOUND','dns_resolution'],['EAI_AGAIN','dns_resolution'],['UND_ERR_CONNECT_TIMEOUT','connect_timeout'],['ETIMEDOUT','connect_timeout'],['ECONNREFUSED','connection_refused'],['ECONNRESET','connection_reset'],['ENETUNREACH','network_unreachable'],['EACCES','network_access_denied'],['UNABLE_TO_VERIFY_LEAF_SIGNATURE','tls_trust'],['SELF_SIGNED_CERT_IN_CHAIN','tls_trust'],['ERR_TLS_CERT_ALTNAME_INVALID','tls_identity'],['ABORT_ERR','aborted'],['UND_ERR_BODY_TIMEOUT','response_timeout']];
 for(const [code,category] of cases){const e=new TypeError('fixture private endpoint',{cause:Object.assign(new Error('fixture secret'),{code})});assert.deepEqual(out(e),{schemaVersion:1,category,httpStatus:null,retryAllowed:false,authorityExpanded:false});}
 assert.equal(out(new DOMException('fixture secret','AbortError')).category,'aborted');assert.equal(out(new DOMException('fixture secret','TimeoutError')).category,'operation_timeout');
 assert.deepEqual(out(null,403),{schemaVersion:1,category:'http_status',httpStatus:403,retryAllowed:false,authorityExpanded:false});
 assert.equal(out(null,'403').category,'unknown_transport');assert.equal(out(null,200).category,'unknown_transport');assert.equal(out(null,999).httpStatus,null);
});
test('raw exception data and unknown forged values are never surfaced',()=>{
 const token='PRIVATE_FIXTURE_KEY_and_URL',e=Object.assign(new TypeError(token),{code:token,name:token,cause:{code:token,url:token,stack:token},stack:token,endpoint:token});
 assert.equal(out(e).category,'unknown_transport');assert.ok(!JSON.stringify(out(e)).includes(token));
 const forged={message:'ECONNREFUSED',stack:'ENOTFOUND',code:'ENOTFOUND\n'+token};
 assert.equal(out(forged).category,'unknown_transport');assert.ok(!JSON.stringify(out(forged)).includes(token));
 const getter={};Object.defineProperty(getter,'code',{get(){throw Error('must never invoke');}});assert.equal(out(getter).category,'unknown_transport');
 assert.equal(out(null,token).httpStatus,null);
});
test('bounded nested cause/aggregate handling never returns ambiguous categories',()=>{
 const code=c=>Object.assign(new Error('private fixture'),{code:c});
 assert.equal(out(new AggregateError([code('ECONNREFUSED'),code('ECONNREFUSED')])).category,'connection_refused');
 assert.equal(out(new AggregateError([code('ECONNREFUSED'),code('ENOTFOUND')])).category,'unknown_transport');
 assert.equal(out(new AggregateError(Array.from({length:5},()=>code('ENOTFOUND')))).category,'unknown_transport');
 const rev=Proxy.revocable([],{});rev.revoke();assert.equal(out({errors:rev.proxy}).category,'unknown_transport');
 const cycle={code:'EACCES'};cycle.cause=cycle;assert.equal(out(cycle).category,'network_access_denied');
 let deep=code('ENOTFOUND');for(let i=0;i<10;i++)deep={cause:deep};assert.equal(out(deep).category,'unknown_transport');
});

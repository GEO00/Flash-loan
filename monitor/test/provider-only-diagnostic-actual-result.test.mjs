import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const E=new URL('../../docs/evidence/',import.meta.url),sha=b=>createHash('sha256').update(b).digest('hex');
const read=(n,h)=>{const b=readFileSync(new URL('base-2027-01-01-provider-only-actual-diagnostic'+n,E));assert.equal(sha(b),h);return JSON.parse(b);};
test('actual approved provider-only chainId check matched Base; no fork, transaction or retry',()=>{
 const a=read('.permanent-attempt.lock','90d8ae9bbd0523ac7a1cbc80a894d27120c3178066ffc4ae8b337adfb525a3e5'),o=read('.permanent-origin.lock','415246371fe858c6da6fdd08e96ed976428458e24fa97071d709b2026139c465'),r=read('-result.json','b816310cc9b4b9636d637b625724d619f24935e07f7c077ceaf1311f301017e4'),review=read('-platform-review.json','cbe677a0f58856c99c5f113040b8d9a02d7f4cc0c9710e4b43f6949051d802f3');
 assert.equal(a.privateManifestSHA256,'af91b3a5dde40d23e4730d4f24c2382625f0634c58a4771c3fc75ceb64484a92');assert.equal(o.privateManifestSHA256,a.privateManifestSHA256);assert.equal(a.createdAt,'2027-01-01T03:25:41.000Z');assert.equal(o.createdAt,'2027-01-01T03:25:42.045Z');
 assert.equal(review.approvedMethod,'eth_chainId');assert.equal(review.oneReadOnlyAuthorized,true);assert.equal(review.independentReviewComplete,true);assert.ok(Date.parse(a.createdAt)>=Date.parse(review.approvedStartUtc)&&Date.parse(o.createdAt)<Date.parse(review.approvedEndUtc));
 assert.deepEqual(r,{schemaVersion:1,sourceType:'actual_provider_transport_only',attemptedOrigins:1,actualTransportVerified:true,chainIdentityMatched:true,reason:null,diagnostic:null,externalTransactionsSent:0,actualForkVerified:false,settlementVerified:false,executionAdmitted:false,retryAllowed:false});
 const l=readFileSync(new URL('../provider-only-diagnostic-actual-launcher.mjs',import.meta.url)),u=readFileSync(new URL('../provider-only-diagnostic-actual-runner.mjs',import.meta.url));assert.equal(sha(l),'04888a2fef1ebabd7cb5cb7c984cc5337bb396d09f4e8e655bcc98847400fb97');assert.equal(sha(u),'a4aa38241e29852f282bbd93eb8d73a80cbd1a930f460c8b95ab8d2e99cd26bf');
});

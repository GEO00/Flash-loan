import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const E=new URL('../../docs/evidence/',import.meta.url);const sha=x=>createHash('sha256').update(x).digest('hex');
const read=(name,digest)=>{const r=readFileSync(new URL('base-2027-01-01-first-candidate-'+name,E));assert.equal(sha(r),digest);return r;};
test('actual one-attempt local supervisor failed at first upstream origin before local fork or execution',()=>{
 const approval=JSON.parse(read('local-supervisor-approval.json','b3df50c8d847a760ab36e65be10a21a9733b7be85d91e660dec78be3dd4d3fa1'));
 assert.equal(approval.proxyManifestSHA256,'4ea7d2b4b8eebc997e62bfd3a8516c36408a37ddb927c51166434e9a02ed89e8'); assert.equal(approval.startUtc,'2027-01-01T03:05:00.000Z');
 const proxy=JSON.parse(read('local-supervisor-proxy-manifest.json',approval.proxyManifestSHA256)); assert.equal(proxy.localExecutionChainId,31337); assert.equal(proxy.readyScopeWitness.actualStartupVerified,false); assert.equal(proxy.readyScopeWitness.executionAuthorized,false);
 const lock=JSON.parse(read('local-supervisor.permanent-attempt.lock','5bb7db3b8d67e8a955cbc6ebbbd521657f7ab8d56d3f8ce6f4193262e3703e71'));assert.equal(lock.approvalSHA256,'b3df50c8d847a760ab36e65be10a21a9733b7be85d91e660dec78be3dd4d3fa1');assert.equal(lock.startedAt,'2027-01-01T03:05:09.992Z');
 const proxyLock=JSON.parse(read('parent-local-settlement-proxy-acquisition.lock','a836c1216257c7c8c4acc2bf52af2f50167db983b1bb1b942ae3def83164dba8'));assert.equal(proxyLock.manifestSHA256,approval.proxyManifestSHA256);
 const rows=read('local-supervisor-proxy-audit.jsonl','f1b6e8b4aaf3f66c826e15e1a5357cb15aaa5e3c81e8304437ae1b757c13c285').toString().trim().split('\n').map(JSON.parse);
 assert.equal(rows.length,2);assert.equal(rows[0].origin,1);assert.equal(rows[0].method,'eth_chainId');assert.equal(rows[0].phase,'preflight_chain');assert.equal(rows[0].status,'attempted');assert.equal(rows[1].origin,1);assert.equal(rows[1].status,'withheld');assert.equal(rows[1].reason,'upstream_failure');assert.equal(Date.parse(rows[1].finishedAt)-Date.parse(rows[1].startedAt),70);assert.equal(Object.hasOwn(rows[1],'result'),false);
 const r=JSON.parse(read('local-supervisor-result.json','4d3d55374016b1632a59fe3ddeadc496051e998db8ebd4be1b05a37bc42ffa55'));
 assert.equal(r.completedWithoutSupervisorFailure,false);assert.equal(r.failure,'supervisor_child_ended');assert.deepEqual(r.cleanupBlockers,[{phase:'proxy',reason:'supervisor_proxy_cleanup_withheld'}]);assert.equal(r.runnerStatus,null);assert.equal(r.runnerResult,null);assert.equal(r.proxyPostflight,null);assert.equal(r.executionAdmitted,false);assert.equal(r.allInProfitVerified,false);assert.equal(r.productionEligible,false);
});

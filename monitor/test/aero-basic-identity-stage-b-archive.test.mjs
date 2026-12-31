import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {replayEvidence} from '../aero-basic-identity-stage-b.mjs';
import {frozenManifest,stageASource} from '../aero-basic-identity-stage-b-runner.mjs';
const dir=new URL('../../docs/evidence/',import.meta.url),prefix='base-2026-12-31-aero-basic-identity-stage-b-',sha=x=>createHash('sha256').update(x).digest('hex');
function archive(name,gzSHA,rawSHA,size){
 const b=readFileSync(new URL(prefix+name,dir));assert.equal(sha(b),gzSHA);
 const raw=gunzipSync(b,{maxOutputLength:size});assert.equal(raw.length,size);assert.equal(sha(raw),rawSHA);return raw;
}
test('actual compressed-only Stage B result and journal replay exactly, all four identity-only states and factual blockers',async()=>{
 const raw=archive('result.json.gz','c11ce25f0d60acb4c668affe3b451f1cdb9618e0dabee78d1beac546bca59cf4','e84fa4e8fdfd3a7042462971da096eefca68e8bd09a91bc33d93a598a7247f6f',259004);
 const j=archive('journal.jsonl.gz','0f34e69164c4eea9120e97a1991f6fab7c43974b1fab012ed5c0ec88f3d39996','5216c4fe181f870975be902af9ea4cf035fa1f25d00510bea222b408473f8d34',236066);
 const a=JSON.parse(raw),lines=j.toString().trim().split('\n').map(JSON.parse);
 assert.deepEqual(lines,a.journal);assert.equal(a.requests,89);
 const m=await frozenManifest(),b=await replayEvidence(a,m,{stageASource});
 assert.equal(b.status,'observed_identity_only');assert.equal(a.canonicalRecheckMatched,true);assert.equal(a.sourceType,'historical_basic_identity_only');
 assert.equal(Math.min(...lines.slice(1).map((l,i)=>Date.parse(l.startedAt)-Date.parse(lines[i].finishedAt))),525);
 assert.deepEqual(a.pools.map(p=>[p.slotId,p.data.reserves.reserve0,p.data.reserves.reserve1,p.data.publishedModuleRawOverride??null]),[
  ['USDC/EURC|volatile','1006','996','0'],['USDC/WETH|stable','0','0',null],
  ['USDC/WETH|volatile','1593156355605670463243','2617146663074','0'],['USDC/cbBTC|volatile','638322731327','1254489234','0']
 ]);
 for(const f of Object.values(a.factoryStates)){assert.equal(f.config.MAX_FEE,'2000');assert.equal(f.config.mevTaxModule,'0x0000000000000000000000000000000000000000');assert.equal(f.config.isPaused,false);}
 assert.equal(a.factoryStates.stable.config.defaultFee,'5');assert.equal(a.factoryStates.volatile.config.defaultFee,'30');
 assert.ok(a.pools[1].blockers.includes('empty_or_uninitialized_reserves'));
 assert.ok(a.pools.every(p=>p.status==='observed_identity_only'&&p.data.reserves.reserve0===p.data.balances[0]&&p.data.reserves.reserve1===p.data.balances[1]&&p.blockers.includes('effective_fee_not_observed')&&!p.executable&&!p.candidateEligible&&!p.currentVerified));
 assert.equal(a.quoteAttempted,false);assert.equal(a.feeContextVerified,false);assert.equal(a.executable,false);
});

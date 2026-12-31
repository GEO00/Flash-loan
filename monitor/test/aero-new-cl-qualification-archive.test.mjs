import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {declaration,replayEvidence} from '../aero-new-cl-qualification.mjs';
const dir=new URL('../../docs/evidence/',import.meta.url),prefix='base-2026-12-31-aero-new-cl-qualification-',sha=x=>createHash('sha256').update(x).digest('hex');
function archive(name,gzSHA,rawSHA,size){const b=readFileSync(new URL(prefix+name,dir));assert.equal(sha(b),gzSHA);const raw=gunzipSync(b,{maxOutputLength:size});assert.equal(raw.length,size);assert.equal(sha(raw),rawSHA);return raw;}
test('actual CL identity-only compressed archives replay exactly; unknown hook is not followed and in-range liquidity is not depth',async()=>{
 const a=JSON.parse(archive('result.json.gz','230f189e248f6b090df42e7732bcdfb43d673e382217bcea5ee464bd2faf191f','aaf5586fd76b07a3abeae57b7b8f2f4913de95a0d3fed918efd020a398142011',304271));
 const lines=archive('journal.jsonl.gz','9f5677933400e05390add1c8a426b889ed6c983c97cac4cf0cd78f7661340843','c4048c655c70898e9e6b612373efdcf05e54806bb3db6dbe3e884d6675fa6054',246661).toString().trim().split('\n').map(JSON.parse);
 assert.deepEqual(lines,a.journal);const d=await declaration(),b=await replayEvidence(a,d,lines);assert.equal(a.sourceType,'historical_new_cl_identity_configuration_only');assert.equal(a.requests,188);assert.equal(b.status,'observed_identity_only');assert.equal(a.canonicalRecheckMatched,true);
 assert.equal(Math.min(...lines.slice(1).map((l,i)=>Date.parse(l.startedAt)-Date.parse(lines[i].finishedAt))),525);
 assert.deepEqual(a.coverage,{stageACLSlots:35,stageAZeroSlots:25,plannedPoolRows:10,identityObservedRows:10,canonicalWithheldRows:0,notAttemptedRows:0,unknownResolvedHookRows:1,zeroInRangeLiquidityRows:3});
 assert.deepEqual(a.spacingDefaults.map(x=>[x.tickSpacing,x.defaultFeePips]),[[1,'100'],[10,'500'],[50,'3000'],[100,'10000'],[150,'15000'],[200,'20000'],[250,'25000']]);
 assert.equal(a.config.defaultSwapHook,d.contracts.publishedHook);assert.equal(a.config.discountRegistry,d.contracts.publishedDiscountRegistry);assert.equal(a.config.registryFactoryApproved,true);
 const unknown='0xfeebf01e1895f0394e4fbb38a596aa4650314d7b',p=a.pools.find(x=>x.slotId==='USDC/WETH|100');assert.equal(p.data.rawHookOverride,unknown);assert.equal(p.data.resolvedHook,unknown);assert.ok(p.blockers.includes('unknown_resolved_hook_not_followed'));
 assert.ok(lines.every(l=>l.method==='eth_call'?l.params[0].to.toLowerCase()!==unknown:l.method==='eth_getCode'?l.params[0].toLowerCase()!==unknown:true));
 assert.deepEqual(a.pools.filter(x=>x.data.inRangeLiquidityUnits==='0').map(x=>x.slotId),['USDC/EURC|10','USDC/WETH|1','USDC/cbBTC|250']);
 assert.ok(a.pools.every(p=>p.status==='observed_identity_only'&&p.data.feeCeilPips==='100000'&&p.data.feeDenominator==='1000000'&&!p.hookInvoked&&!p.quoteAttempted&&!p.executable&&!p.candidateEligible&&!p.currentVerified));
 assert.equal(a.runtimes.implementation.priorFingerprintMatched,null);assert.equal(a.runtimes.publishedHook.priorFingerprintMatched,null);assert.equal(a.runtimes.publishedDiscountRegistry.priorFingerprintMatched,null);assert.equal(a.effectiveFeeVerified,false);assert.equal(a.sourceBytecodeEquivalence,false);
});

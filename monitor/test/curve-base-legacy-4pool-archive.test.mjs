import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {declaration,replayEvidence} from '../curve-base-legacy-4pool-identity.mjs';
const dir=new URL('../../docs/evidence/',import.meta.url),p='base-2026-12-31-curve-legacy-4pool-',sha=x=>createHash('sha256').update(x).digest('hex');
function archive(name,z,r,n){const b=readFileSync(new URL(p+name,dir));assert.equal(sha(b),z);const raw=gunzipSync(b,{maxOutputLength:n});assert.equal(raw.length,n);assert.equal(sha(raw),r);return raw;}
const a=JSON.parse(archive('result.json.gz','360b112dece16fecbda5113e8a666c93dfa51bbc44a465ffe82c636cbf09bd1d','f20b11abb757df8dca9310c19cb946c9d9f414000f92ab3760b3f319517cffea',99953));
const lines=archive('journal.jsonl.gz','393b24581d920c2f6bacff583e854bd8f411d5b794d162bb6aad82d7cb4f87da','ae4a3450f1fcaafe46527a93b2b8fd0e5e576671ca8edd989077bcb2ccba65f3',88000).toString().trim().split('\n').map(JSON.parse);
test('actual legacy 4pool compressed-only evidence exact offline replay, all raw coin values/identity verified without price or quote',async()=>{
 assert.deepEqual(lines,a.journal);const d=await declaration(),v=await replayEvidence(a,d,lines);assert.equal(v.status,'observed_identity_and_reserve_only');assert.equal(a.sourceType,'historical_legacy_4pool_identity_reserve_only');assert.equal(a.requests,39);assert.equal(a.canonicalRecheckMatched,true);assert.equal(Math.min(...lines.slice(1).map((r,i)=>Date.parse(r.startedAt)-Date.parse(lines[i].finishedAt))),525);
 assert.deepEqual(a.coins.map(c=>[c.symbol,c.storedBalanceRaw,c.holdingRaw,c.adminResidueRaw]),[['USDC','26538926972','26539201918','274946'],['USDbC','25983929003','25984028752','99749'],['axlUSDC','26351222125','26351288567','66442'],['crvUSD','42320410023193646525074','42320672435506817538033','262412313171012959']]);
 assert.ok(a.coins.every(c=>c.reserveReconciled&&BigInt(c.holdingRaw)-BigInt(c.storedBalanceRaw)===BigInt(c.adminResidueRaw)&&!c.tokenBehaviorVerified&&c.usdValue===null));
 assert.deepEqual(a.identity.indicesUsdcToUsdbc,[0,1,false]);assert.deepEqual(a.identity.indicesUsdbcToUsdc,[1,0,false]);assert.equal(a.runtime.pool_proxy_code.bytes,45);assert.equal(a.runtime.pool_proxy_code.keccak256,'0xca87b5689cf421c7b6a160ea2b22bd23ef9267477918f39a2bbdf3cb838a987d');assert.equal(a.withdrawabilityVerified,false);assert.equal(a.quoteAttempted,false);assert.equal(a.executable,false);assert.equal(a.sourceBytecodeEquivalence,false);
});
if(process.env.FLASH_LEGACY_4POOL_REFERENCE_DIR)test('actual historical factory and implementation raw bytes equal separately retrieved public verifier stored bytes',()=>{
 const path=process.env.FLASH_LEGACY_4POOL_REFERENCE_DIR;for(const [role,key] of [['legacyFactory','factory_code'],['implementation','implementation_code']]){const v=JSON.parse(readFileSync(resolve(path,role+'-verifier.json'))).runtimeBytecode;const r=a.journal[a.runtime[key].receiptId-1];assert.equal(r.result.toLowerCase(),v.onchainBytecode.toLowerCase());assert.equal(v.onchainBytecode,v.recompiledBytecode);}
});

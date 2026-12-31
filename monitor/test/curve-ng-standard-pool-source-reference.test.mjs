import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {keccak256} from 'ethers';
import {inspectImmutableSuffix,instantiateRuntime,verifyLocalReference} from '../curve-ng-standard-pool-source-reference.mjs';
const dir=new URL('../../docs/evidence/',import.meta.url),sha=x=>createHash('sha256').update(x).digest('hex'),raw=readFileSync(new URL('base-2026-12-31-curve-ng-standard-pool-source-reference.json',dir)),a=JSON.parse(raw),load=n=>JSON.parse(gunzipSync(readFileSync(new URL(n,dir))));
test('sealed factual audit independently binds four installed runtime prefixes/suffixes and exact B1 identity',()=>{
 assert.equal(sha(raw),'55d079fdf0dc9fd5153142ca3b5ff187d40aa196cc5623f6d10a48b73abce0e0');
 const b=load('base-2026-12-31-curve-ng-stage-b1-result.json.gz'),s=load('base-2026-12-31-curve-ng-registry-discovery-result.json.gz');
 const bp=Buffer.from(s.journal[a.blueprint.stageAReceiptId-1].result.slice(2),'hex');assert.equal(keccak256(bp),a.blueprint.runtimeKeccak256);
 assert.deepEqual(a.coverage,{plannedPools:4,verifierRawRuntimeMatches:4,verifiedSourceFactMatches:4,officialExactSourceByteMatches:0,commonBlueprintRuntimePrefixMatches:4});
 for(const p of a.records){const rr=b.journal[p.stageB1ReceiptId-1],actual=Buffer.from(rr.result.slice(2),'hex'),prefix=actual.subarray(0,21905),suffix=actual.subarray(21905);assert.equal(keccak256(actual),p.stageB1RuntimeKeccak256);assert.equal(sha(prefix),a.blueprint.commonRuntimePrefixSHA256);assert.equal(bp.indexOf(prefix),2600);assert.equal(bp.lastIndexOf(prefix),2600);assert.equal(sha(suffix),p.transformation.suffixSHA256);assert.deepEqual(inspectImmutableSuffix(suffix,p.immutable.coins),p.immutable);assert.equal(p.verifiedSource.officialSourceDelta,'evm_pragma_paris_vs_shanghai_and_final_lf');assert.equal(p.sourceBytecodeEquivalence,false);assert.equal(p.executable,false);}
 assert.equal(a.registryPaginationSourceFacts.pairKey,'symmetric XOR token addresses (possible key collision)');assert.equal(a.registryPaginationSourceFacts.exhaustiveRegistryClaim,false);assert.equal(a.effectiveFeeVerified,false);
});
test('immutable insertion rejects wrong offset/length/content and wrong coin order or rate words',()=>{
 const b=load('base-2026-12-31-curve-ng-stage-b1-result.json.gz'),rawBytes=Buffer.from(b.journal[a.records[0].stageB1ReceiptId-1].result.slice(2),'hex'),prefix=rawBytes.subarray(0,21905),suffix=rawBytes.subarray(21905),h=x=>'0x'+x.toString('hex');
 const r={recompiledBytecode:h(prefix),onchainBytecode:h(rawBytes),transformationValues:{immutables:{'0':h(suffix)}},transformations:[{id:'0',type:'insert',offset:21905,reason:'immutable'}],immutableReferences:{'0':[{start:21905,length:2144}]},linkReferences:null,cborAuxdata:{}};
 assert.ok(instantiateRuntime(r).runtime.equals(rawBytes));for(const mutate of [v=>v.transformations[0].offset=21904,v=>v.immutableReferences['0'][0].length=2143,v=>v.transformationValues.immutables['0']='0x00',v=>v.onchainBytecode='0x00']){const x=structuredClone(r);mutate(x);assert.throws(()=>instantiateRuntime(x));}
 assert.throws(()=>inspectImmutableSuffix(suffix,[...a.records[0].immutable.coins].reverse()));const bad=Buffer.from(suffix);bad[23*32+31]^=1;assert.throws(()=>inspectImmutableSuffix(bad,a.records[0].immutable.coins));
});
if(process.env.FLASH_CURVE_POOL_VERIFIER_DIR&&process.env.FLASH_CURVE_VERIFIER_REFERENCE_DIR)test('actual local exact-address public verifier and official sources reproduce audit',async()=>assert.equal(JSON.stringify(await verifyLocalReference(process.env.FLASH_CURVE_POOL_VERIFIER_DIR,process.env.FLASH_CURVE_VERIFIER_REFERENCE_DIR),null,2)+'\n',raw.toString()));

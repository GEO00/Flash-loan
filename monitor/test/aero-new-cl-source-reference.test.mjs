import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {keccak256} from 'ethers';
import {replayTransforms,verifyLocalReference} from '../aero-new-cl-source-reference.mjs';
const dir=new URL('../../docs/evidence/',import.meta.url),sha=x=>createHash('sha256').update(x).digest('hex');
const raw=readFileSync(new URL('base-2026-12-31-aero-new-cl-source-reference.json',dir));
const record=JSON.parse(raw);
test('sealed factual public metadata reference maps exactly to independently archived Stage B runtime, explicitly not source equivalence',()=>{
 assert.equal(sha(raw),'277185d59711840b5bca57ef53497f7bcd91052c1bae728f20dc114df1edd245');
 const a=JSON.parse(gunzipSync(readFileSync(new URL('base-2026-12-31-aero-new-cl-qualification-result.json.gz',dir))));
 assert.equal(record.stageBDeclarationSHA256,a.declarationSHA256);assert.deepEqual(record.head,a.head);
 assert.deepEqual(record.records.map(r=>[r.role,r.sourceFilesMatched,r.sourceFileTotal,r.transformationCount]),[['implementation',7,41,17],['hook',5,15,32],['discount',2,13,1]]);
 for(const r of record.records){const receipt=a.journal[r.stageBReceiptId-1];assert.equal(receipt.method,'eth_getCode');assert.equal(receipt.params[0].toLowerCase(),r.address);assert.equal(keccak256(receipt.result),r.verifierStoredRuntimeKeccak256);assert.equal((receipt.result.length-2)/2,r.runtimeBytes);assert.equal(r.runtimeMatch,'match');assert.ok(r.verifierStoredRuntimeEqualsActualStageBRaw);assert.equal(r.sourceBytecodeEquivalence,false);assert.ok(r.selectedSources.every(s=>s.matched&&s.sourceKeccak256===s.metadataKeccak256));}
 assert.equal(record.sourceBytecodeEquivalence,false);assert.equal(record.effectiveFeeVerified,false);assert.equal(record.executable,false);
});
test('transformation verifier rejects overlapping, unknown, bad width and untransformed metadata substitution',()=>{
 const x={recompiledBytecode:'0x'+'00'.repeat(57),onchainBytecode:'0x'+'ab'.repeat(20)+'cd'.repeat(32)+'ef'.repeat(5),linkReferences:{f:{L:[{start:0,length:20}]}},immutableReferences:{'1':[{start:20,length:32}]},cborAuxdata:{'1':{offset:52,value:'0x'+'00'.repeat(5)}},transformationValues:{libraries:{'f:L':'0x'+'ab'.repeat(20)},immutables:{'1':'0x'+'cd'.repeat(32)},cborAuxdata:{'1':'0x'+'ef'.repeat(5)}},transformations:[{id:'f:L',reason:'library',type:'replace',offset:0},{id:'1',reason:'immutable',type:'replace',offset:20},{id:'1',reason:'cborAuxdata',type:'replace',offset:52}]};
 assert.equal(replayTransforms(x).runtime,x.onchainBytecode);
 for(const mutate of [v=>v.transformationValues.libraries['f:L']='0x12',v=>v.transformations[1].reason='other',v=>v.onchainBytecode='0x'+'11'.repeat(57),v=>{v.transformations[1].offset=19;v.immutableReferences['1'][0].start=19},v=>v.transformations.pop()]){const y=structuredClone(x);mutate(y);assert.throws(()=>replayTransforms(y));}
});
if(process.env.FLASH_CL_VERIFIER_REFERENCE_DIR)test('all three local real verifier metadata responses and selected raw official files exactly match sealed audit',async()=>{
 const actual=await verifyLocalReference(process.env.FLASH_CL_VERIFIER_REFERENCE_DIR);assert.equal(JSON.stringify(actual,null,2)+'\n',raw.toString());
});

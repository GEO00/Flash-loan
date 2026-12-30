import assert from 'node:assert/strict';
import test from 'node:test';
import {keccak256} from 'ethers';
import {verifyMorphoSourceArtifact} from '../verify-morpho-source.mjs';
import {MORPHO_BASE} from '../morpho-reference.mjs';

const observed=keccak256('0x60aa005bcd');
function fixture(){
 return {
   chainId:'8453',address:MORPHO_BASE.singleton,creationMatch:'match',runtimeMatch:'match',match:'match',
   compilation:{fullyQualifiedName:'src/Morpho.sol:Morpho'},
   runtimeBytecode:{
     onchainBytecode:'0x60aa005bcd',recompiledBytecode:'0x6000005b00',
     immutableReferences:{1:[{start:1,length:1}]},
     cborAuxdata:{2:{offset:4,value:'0x00'}},
     transformations:[{id:'1',type:'replace',offset:1,reason:'immutable'},{id:'2',type:'replace',offset:4,reason:'cborAuxdata'}],
     transformationValues:{immutables:{1:'0xaa'},cborAuxdata:{2:'0xcd'}}
   }
 };
}
test('offline synthetic fixture compares exact bytes and refuses execution',()=>{
 const result=verifyMorphoSourceArtifact(fixture(),observed);
 assert.equal(result.transformedRuntimeKeccak256,observed);
 assert.equal(result.transformationCount,2);
 assert.equal(result.storedOnchainHashEqualsObservedHash,true);
 assert.equal(result.transformedBytesEqualStoredOnchainBytes,true);
 assert.equal(result.executionEligible,false);
 assert.equal(result.independentSecurityAudit,false);
});
test('wrong chain/address/classification/source fails',()=>{
 for(const mut of [{chainId:'1'},{address:'0x'+'12'.repeat(20)},{runtimeMatch:'partial'},{match:'unknown'},{compilation:{fullyQualifiedName:'src/Other.sol:Other'}}]){
   assert.throws(()=>verifyMorphoSourceArtifact({...fixture(),...mut},observed));
 }
});
test('wrong hash, malformed bytes and oversized code fail',()=>{
 assert.throws(()=>verifyMorphoSourceArtifact(fixture(),keccak256('0x01')),/hash mismatch/);
 for(const bad of ['0x','0x0','0xqq','0x'+'00'.repeat(24577)]){
   const o=fixture();o.runtimeBytecode.onchainBytecode=bad;
   assert.throws(()=>verifyMorphoSourceArtifact(o,observed),/runtime bytecode/);
 }
});
test('wrong transformation bounds, offset, type, original and result fail closed',()=>{
 const mods=[
   r=>r.transformations[0].offset=99,
   r=>r.transformations[0].type='insert',
   r=>r.transformations[0].reason='arbitrary',
   r=>r.transformations.push(r.transformations[0]),
   r=>r.transformationValues.immutables[1]='0xaabb',
   r=>r.cborAuxdata[2].value='0xff',
   r=>r.transformations.pop(),
   r=>r.transformationValues.immutables[1]='0xff',
   r=>r.transformations=null
 ];
 for(const mutate of mods){
   const o=fixture();mutate(o.runtimeBytecode);
   assert.throws(()=>verifyMorphoSourceArtifact(o,observed));
 }
});
test('exact match may not contain a metadata replacement',()=>{
 const o=fixture();o.runtimeMatch='exact_match';
 assert.throws(()=>verifyMorphoSourceArtifact(o,observed),/Unexpected metadata replacement/);
});

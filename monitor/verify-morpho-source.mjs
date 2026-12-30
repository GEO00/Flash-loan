// Offline Sourcify artifact comparison. No network, execution or trust in
// arbitrary bytecode; exact target and observed hash must be provided.
import {readFile,stat} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {keccak256} from 'ethers';
import {MORPHO_BASE} from './morpho-reference.mjs';
const matchEnum=new Set(['match','exact_match']);
const hashRE=/^0x[0-9a-f]{64}$/i;
const MAX_BYTES=24576;
const MAX_JSON=8*1024*1024;
const validHex=(v)=>typeof v==='string'&&/^0x(?:[0-9a-f]{2})+$/i.test(v)&&v.length<=2+2*MAX_BYTES;
const require=(condition,message)=>{if(!condition)throw Error(message);};

export function verifyMorphoSourceArtifact(o,observedHash){
  require(typeof observedHash==='string'&&hashRE.test(observedHash),'Invalid observed runtime hash');
  require(o&&o.chainId==='8453'&&typeof o.address==='string'&&o.address.toLowerCase()===MORPHO_BASE.singleton.toLowerCase(),'Wrong chain or singleton address');
  require(matchEnum.has(o.runtimeMatch)&&matchEnum.has(o.match)&&matchEnum.has(o.creationMatch),'Unsupported match classification');
  require(o.compilation?.fullyQualifiedName==='src/Morpho.sol:Morpho','Unexpected source contract');
  const r=o.runtimeBytecode;
  require(r&&validHex(r.onchainBytecode)&&validHex(r.recompiledBytecode)&&r.onchainBytecode.length===r.recompiledBytecode.length,'Invalid runtime bytecode');
  require(keccak256(r.onchainBytecode)===observedHash.toLowerCase(),'Observed runtime hash mismatch');
  // For this exact known runtime shape, only documented immutable/CBOR
  // replacements are allowed; do not silently apply arbitrary patch bytes.
  require(Array.isArray(r.transformations)&&r.transformations.length<=64,'Invalid transformations');
  const code=Buffer.from(r.recompiledBytecode.slice(2),'hex');
  const spans=[];
  const used=new Set();
  for(const t of r.transformations){
    require(t&&t.type==='replace'&&typeof t.id==='string'&&/^\d+$/.test(t.id)&&Number.isSafeInteger(t.offset)&&t.offset>=0,'Invalid transformation');
    let value,declaredLength,declaredOffset;
    if(t.reason==='immutable'){
      const refs=r.immutableReferences?.[t.id];
      require(Array.isArray(refs),'Missing immutable reference');
      const ref=refs.find(v=>v?.start===t.offset);
      require(ref&&Number.isSafeInteger(ref.length)&&ref.length>0,'Missing immutable offset');
      declaredLength=ref.length;declaredOffset=ref.start;
      value=r.transformationValues?.immutables?.[t.id];
    }else if(t.reason==='cborAuxdata'){
      const ref=r.cborAuxdata?.[t.id];
      require(o.runtimeMatch==='match'&&ref&&validHex(ref.value),'Unexpected metadata replacement');
      declaredLength=(ref.value.length-2)/2;declaredOffset=ref.offset;
      require(code.subarray(t.offset,t.offset+declaredLength).equals(Buffer.from(ref.value.slice(2),'hex')),'Metadata original mismatch');
      value=r.transformationValues?.cborAuxdata?.[t.id];
    }else throw Error('Unsupported transformation reason');
    require(validHex(value)&&declaredOffset===t.offset&&declaredLength===(value.length-2)/2&&t.offset+declaredLength<=code.length,'Invalid transformation bounds or value');
    const key=t.reason+':'+t.id+':'+t.offset;
    require(!used.has(key)&&spans.every(([start,end])=>t.offset+declaredLength<=start||t.offset>=end),'Overlapping transformation');
    used.add(key);spans.push([t.offset,t.offset+declaredLength]);
    Buffer.from(value.slice(2),'hex').copy(code,t.offset);
  }
  const transformed='0x'+code.toString('hex');
  require(transformed===r.onchainBytecode.toLowerCase(),'Transformed bytes do not match stored runtime');
  return {chainId:8453,address:MORPHO_BASE.singleton,runtimeMatch:o.runtimeMatch,creationMatch:o.creationMatch,match:o.match,
    storedOnchainBytecodeKeccak256:keccak256(r.onchainBytecode),transformedRuntimeKeccak256:keccak256(transformed),
    byteLength:code.length,transformationCount:spans.length,storedOnchainHashEqualsObservedHash:true,
    transformedBytesEqualStoredOnchainBytes:true,independentCompilerRebuild:false,independentSecurityAudit:false,executionEligible:false};
}
export async function verifyMorphoSourceFile(path,observedHash){
  require(typeof path==='string'&&path.length>0&&path.length<4096,'Invalid metadata path');
  require(typeof observedHash==='string'&&hashRE.test(observedHash),'Invalid observed runtime hash');
  const s=await stat(path);
  require(s.isFile()&&s.size>0&&s.size<=MAX_JSON,'Invalid metadata file size');
  const raw=await readFile(path);
  require(raw.byteLength<=MAX_JSON,'Invalid metadata file size');
  return verifyMorphoSourceArtifact(JSON.parse(raw.toString('utf8')),observedHash);
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  try{
    require(process.argv.length===4,'Usage: verify-morpho-source <saved Sourcify JSON> <pinned observed runtime hash>');
    console.log(JSON.stringify(await verifyMorphoSourceFile(process.argv[2],process.argv[3]),null,2));
  }catch(e){console.error('Runtime comparison failed:',e.message);process.exitCode=1;}
}

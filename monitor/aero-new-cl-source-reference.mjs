// Offline verifier metadata and selected official source-byte comparison.
// No network, source vendoring, compiler rebuild, chain/provider or quote.
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {pathToFileURL} from 'node:url';
import {keccak256} from 'ethers';
import {declaration,replayEvidence} from './aero-new-cl-qualification.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex'),ensure=(v,e)=>{if(!v)throw Error(e)},eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const dir=new URL('../docs/evidence/',import.meta.url),prefix='base-2026-12-31-aero-new-cl-qualification-',slip='f99f2095918cab69eafeffa2c3d0a8762de737b7',core='2ce1816b20948c26a2eec52419c9eccac3857136';
const roles=[
 {role:'implementation',receiptRole:'implementation',address:'0x1642634c8cb1c9f1b84c9a1a08534f8c3f4e89f8',rawSHA:'3d531af23b890e17bcc39921b6d83568d854351b30e69d99ebc06ca310e90d36',bytes:227663,matchId:'56667219',repo:'metadex-slipstream-public',commit:slip,prefix:'slip_',selected:['contracts/core/CLPool.sol','contracts/core/libraries/CLPoolNonSwapPath.sol','contracts/core/libraries/hook/SwapHookLib.sol','contracts/core/interfaces/hook/ISwapHook.sol','contracts/core/interfaces/pool/ICLPoolState.sol','contracts/core/libraries/SwapMath.sol','contracts/core/libraries/TickMath.sol']},
 {role:'hook',receiptRole:'publishedHook',address:'0xc0ed888afe87ed1acf01d9f19bb850159e3ce434',rawSHA:'4f31e132ec97fbc69787724b9b5152bd279f17833f0a4563167f2040a6e98b96',bytes:144926,matchId:'56641930',repo:'metadex-public',commit:core,prefix:'core_',selected:['V3/src/hooks/dynamic/DynamicSwapFeeHook.sol','V3/src/hooks/dynamic/libraries/TransientMevTaxLib.sol','V3/src/interfaces/fees/IDiscountRegistry.sol','V3/src/interfaces/hooks/ISwapHook.sol','V3/src/interfaces/hooks/dynamic/IDynamicSwapFeeHook.sol']},
 {role:'discount',receiptRole:'publishedDiscountRegistry',address:'0xaa48aaef655fb7cd7acc04717f66022a4771a345',rawSHA:'a1b2e9ef5522ffa2d29a1c2b2f7b8991643c1537365a2a1ec09adb099ba49567',bytes:44177,matchId:'56639418',repo:'metadex-public',commit:core,prefix:'core_',selected:['V3/src/fees/DiscountRegistry.sol','V3/src/interfaces/fees/IDiscountRegistry.sol']}
];
const isHex=x=>typeof x==='string'&&/^0x(?:[0-9a-f]{2})+$/i.test(x);
function bytes(x){ensure(isHex(x),'invalid_hex');return Buffer.from(x.slice(2),'hex');}
function loadGz(name,z,r,n){const b=readFileSync(new URL(prefix+name,dir));ensure(sha(b)===z,'archive_gzip_digest');const v=gunzipSync(b,{maxOutputLength:n});ensure(v.length===n&&sha(v)===r,'archive_raw_digest');return v;}
export function replayTransforms(r){
 const out=bytes(r.recompiledBytecode),spans=[],counts={library:0,immutable:0,cborAuxdata:0};ensure(Array.isArray(r.transformations)&&r.transformations.length<=64,'transformation_count_invalid');
 const expectedSpans=[];
 for(const [file,libs] of Object.entries(r.linkReferences??{}))for(const [name,v] of Object.entries(libs))for(const l of v)expectedSpans.push({key:file+':'+name,reason:'library',offset:l.start,length:l.length});
 for(const [id,refs] of Object.entries(r.immutableReferences??{}))for(const l of refs)expectedSpans.push({key:id,reason:'immutable',offset:l.start,length:l.length});
 for(const [id,c] of Object.entries(r.cborAuxdata??{}))expectedSpans.push({key:id,reason:'cborAuxdata',offset:c.offset,length:bytes(c.value).length});
 ensure(expectedSpans.length===r.transformations.length,'unmatched_transformation_spans');
 for(const t of r.transformations){
  const s=expectedSpans.find(x=>x.key===t.id&&x.reason===t.reason&&x.offset===t.offset);ensure(s&&t.type==='replace'&&Number.isSafeInteger(t.offset)&&t.offset>=0,'unexpected_transformation');
  const values=t.reason==='library'?r.transformationValues.libraries:t.reason==='immutable'?r.transformationValues.immutables:t.reason==='cborAuxdata'?r.transformationValues.cborAuxdata:null;ensure(values&&Object.hasOwn(values,t.id),'replacement_missing');
  const v=bytes(values[t.id]);ensure(v.length===s.length&&t.offset+v.length<=out.length&&(t.reason!=='library'||s.length===20)&&(t.reason!=='immutable'||s.length===32)&&!spans.some(([a,b])=>t.offset<b&&t.offset+v.length>a),'invalid_or_overlapping_span');
  counts[t.reason]++;v.copy(out,t.offset);spans.push([t.offset,t.offset+v.length]);
 }
 ensure(out.equals(bytes(r.onchainBytecode)),'transformed_runtime_mismatch');return {runtime:'0x'+out.toString('hex'),counts,transformationCount:spans.length};
}
export async function verifyLocalReference(directory){
 ensure(typeof directory==='string'&&directory.length>0,'explicit_local_reference_directory_required');
 const a=JSON.parse(loadGz('result.json.gz','230f189e248f6b090df42e7732bcdfb43d673e382217bcea5ee464bd2faf191f','aaf5586fd76b07a3abeae57b7b8f2f4913de95a0d3fed918efd020a398142011',304271)),j=loadGz('journal.jsonl.gz','9f5677933400e05390add1c8a426b889ed6c983c97cac4cf0cd78f7661340843','c4048c655c70898e9e6b612373efdcf05e54806bb3db6dbe3e884d6675fa6054',246661).toString().trim().split('\n').map(JSON.parse);
 const d=await declaration();await replayEvidence(a,d,j);ensure(a.status==='observed_identity_only'&&a.canonicalRecheckMatched,'stage_b_incomplete');
 const refs=roles.map(c=>{const raw=readFileSync(resolve(directory,c.role+'.json'));ensure(raw.length===c.bytes&&sha(raw)===c.rawSHA,'verifier_metadata_digest_mismatch');const x=JSON.parse(raw);
  ensure(x.address.toLowerCase()===c.address&&x.chainId==='8453'&&x.matchId===c.matchId&&x.match==='match'&&x.runtimeMatch==='match'&&x.creationMatch==='match','verifier_identity_mismatch');
  const r=x.runtimeBytecode,t=replayTransforms(r),actual=a.runtimes[c.receiptRole],rr=a.journal[actual.receiptId-1];ensure(rr.role==='runtime'&&rr.params[0].toLowerCase()===c.address&&rr.params[1]===a.head.hash&&t.runtime.toLowerCase()===rr.result.toLowerCase()&&keccak256(t.runtime)===actual.keccak256,'independent_chain_runtime_mismatch');
  const selectedSources=c.selected.map(path=>{const key=c.role==='hook'?'node_modules/metadex/'+path:path,expected=x.metadata.sources[key];ensure(expected,'metadata_source_missing');const bytes=readFileSync(resolve(directory,c.prefix+path.replaceAll('/','_'))),h=keccak256(bytes);ensure(h===expected.keccak256,'pinned_source_digest_mismatch');return {metadataPath:key,officialPath:path,officialURL:'https://raw.githubusercontent.com/dromos-labs/'+c.repo+'/'+c.commit+'/'+path,sourceSHA256:sha(bytes),sourceKeccak256:h,metadataKeccak256:expected.keccak256,sourceBytes:bytes.length,license:expected.license??null,matched:true};});
  return {role:c.role,address:c.address,verifierURL:'https://sourcify.dev/server/v2/contract/8453/'+c.address+'?fields=runtimeBytecode,compilation,metadata',rawResponseSHA256:c.rawSHA,rawResponseBytes:c.bytes,matchId:c.matchId,match:x.match,runtimeMatch:x.runtimeMatch,creationMatch:x.creationMatch,fullyQualifiedName:x.compilation.fullyQualifiedName,compilerVersion:x.compilation.compilerVersion,verifierStoredRuntimeKeccak256:actual.keccak256,runtimeBytes:actual.bytes,stageBReceiptId:actual.receiptId,transformedRuntimeEqualsVerifierStored:true,verifierStoredRuntimeEqualsActualStageBRaw:true,transformationCount:t.transformationCount,transformationKinds:t.counts,linkedLibraries:r.transformationValues.libraries??{},immutableValues:r.transformationValues.immutables??{},officialRepo:c.repo,officialCommit:c.commit,selectedSources,sourceFileTotal:Object.keys(x.metadata.sources).length,sourceFilesMatched:selectedSources.length,sourceFilesNotCompared:Object.keys(x.metadata.sources).length-selectedSources.length,independentCompilerRebuild:false,sourceBytecodeEquivalence:false};
 });
 ensure(eq(refs.map(r=>r.transformationCount),[17,32,1])&&refs[0].linkedLibraries['contracts/core/libraries/CLPoolNonSwapPath.sol:CLPoolNonSwapPath']==='0x1ad7a8703ebff81c0d753190938f228672ec7e42'&&refs[1].immutableValues['88']==='0x0000000000000000000000009cb220581b91b0c83223012fe69688b92ad07a76','reference_dependency_mismatch');
 return {schemaVersion:1,purpose:'Public verifier metadata transforms and selected pinned official source-byte matches independently compared with exact Stage B historical runtime; no new chain/effective fee/quote or source equivalence',head:a.head,stageBDeclarationSHA256:a.declarationSHA256,stageBResultGzipSHA256:'230f189e248f6b090df42e7732bcdfb43d673e382217bcea5ee464bd2faf191f',records:refs,dependencyBlockers:['external CLPoolNonSwapPath linked address runtime not observed or verified in this scope','published hook uses mutable dynamic fee/block cache/transient/discount and external MEV module; linked state and tape config unobserved','general CL post-hook fee path; published matched hook has no post-swap charge but can record tape and has gas/transient side effects','unknown WETH spacing100 hook not queried or invoked','full compiler and all source dependency closure unverified','returned Metaquoter exact-input tuple lacks consumed input or amount remaining'],sourceBytecodeEquivalence:false,independentCompilerRebuild:false,effectiveFeeVerified:false,actualConsumedInputVerified:false,quoteAttempted:false,currentVerified:false,candidateEligible:false,executable:false};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){try{ensure(process.argv.length===3,'explicit_local_reference_directory_required');console.log(JSON.stringify(await verifyLocalReference(process.argv[2]),null,2));}catch(e){console.error('Offline verifier reference unavailable: '+(/^[a-z0-9_]+$/.test(e.message)?e.message:'validation_error'));process.exitCode=1;}}

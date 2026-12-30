// Fixed historical modern Aero runtime comparison; no quote or execution.
// Public verifier metadata is not a new observation from Base.
import {readFile,stat} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {keccak256} from 'ethers';
import {createRpc} from './scanner.mjs';

const DECLARATION=new URL('../docs/evidence/base-2026-12-30-aero-runtime-reference-declaration.json',import.meta.url);
const DECLARATION_HASH='08f95f70f0c59abc5f429f6d40c03f6f1ff8f6912e4f80ce8a4031332056ebb0';
const sha=b=>createHash('sha256').update(b).digest('hex');
const require=(condition,message)=>{if(!condition)throw Error(message);};
const validCode=s=>typeof s==='string'&&s.length<=2+24576*2&&/^0x(?:[0-9a-f]{2})+$/i.test(s);
const quantity=s=>typeof s==='string'&&/^0x(?:0|[1-9a-f][0-9a-f]{0,15})$/i.test(s);
const validHash=s=>typeof s==='string'&&/^0x[0-9a-f]{64}$/i.test(s)&&!/^0x0{64}$/i.test(s);

async function declaration(){
 const raw=await readFile(DECLARATION);
 require(sha(raw)===DECLARATION_HASH,'Fixed Aero runtime declaration changed');
 return JSON.parse(raw);
}

// Role selects one of three predeclared public records. No arbitrary
// contract hashes or source identities can qualify as these records.
export async function verifyAeroMetadata(role,raw){
 const d=await declaration(),expected=d.contracts.find(x=>x.role===role);
 require(expected&&Buffer.isBuffer(raw)&&raw.length===expected.rawSize&&sha(raw)===expected.rawResponseSHA256,'Metadata differs from frozen public response');
 const o=JSON.parse(raw),r=o.runtimeBytecode;
 require(o.chainId==='8453'&&o.address.toLowerCase()===expected.address.toLowerCase()&&o.matchId===expected.matchId&&o.runtimeMatch===expected.runtimeMatch&&o.match===expected.match&&o.creationMatch===expected.creationMatch,'Unexpected metadata identity or match status');
 require(o.compilation?.fullyQualifiedName===expected.fullyQualifiedName&&o.compilation.compilerVersion===expected.compilerVersion,'Unexpected compilation metadata');
 require(r&&validCode(r.onchainBytecode)&&validCode(r.recompiledBytecode)&&r.onchainBytecode.length===r.recompiledBytecode.length&&(r.onchainBytecode.length-2)/2===expected.runtimeBytes,'Runtime shape mismatch');
 require(Array.isArray(r.transformations)&&r.transformations.length===expected.transformationCount,'Unexpected runtime transformations');
 const code=Buffer.from(r.recompiledBytecode.slice(2),'hex'),spans=[];
 for(const t of r.transformations){
  require(t.type==='replace'&&typeof t.id==='string'&&Number.isSafeInteger(t.offset)&&t.offset>=0,'Invalid transformation');
  let value,length;
  if(t.reason==='immutable'){
   const ref=r.immutableReferences?.[t.id]?.find(x=>x.start===t.offset);
   value=r.transformationValues?.immutables?.[t.id];length=ref?.length;
   require(value===expected.immutableValues[t.id],'Unexpected embedded immutable');
  }else if(t.reason==='cborAuxdata'){
   const ref=r.cborAuxdata?.[t.id];value=r.transformationValues?.cborAuxdata?.[t.id];
   require(o.runtimeMatch==='match'&&ref?.offset===t.offset&&validCode(ref.value),'Unexpected metadata replacement');
   length=(ref.value.length-2)/2;
   require(code.subarray(t.offset,t.offset+length).toString('hex')===ref.value.slice(2).toLowerCase(),'Original metadata mismatch');
  }else throw Error('Unexpected transformation reason');
  require(validCode(value)&&Number.isSafeInteger(length)&&length===(value.length-2)/2&&t.offset+length<=code.length&&spans.every(([start,end])=>t.offset+length<=start||t.offset>=end),'Invalid or overlapping transformation span');
  spans.push([t.offset,t.offset+length]);Buffer.from(value.slice(2),'hex').copy(code,t.offset);
 }
 const transformed='0x'+code.toString('hex');
 require(transformed===r.onchainBytecode.toLowerCase()&&keccak256(transformed)===expected.storedRuntimeKeccak256,'Transformed runtime differs from recorded bytecode');
 return {role,address:expected.address,storedRuntimeKeccak256:expected.storedRuntimeKeccak256,transformedRuntimeEqualsStored:true,creationMatch:expected.creationMatch,runtimeMatch:expected.runtimeMatch,observedOnChain:false,executionEligible:false};
}

function header(raw){
 require(raw&&quantity(raw.number)&&quantity(raw.timestamp)&&validHash(raw.hash),'Malformed block metadata');
 const n=BigInt(raw.number),t=BigInt(raw.timestamp);
 require(n>0n&&n<=BigInt(Number.MAX_SAFE_INTEGER)&&t>0n&&t<=8640000000000n,'Invalid block metadata');
 return {number:n.toString(),tag:'0x'+n.toString(16),hash:raw.hash.toLowerCase(),timestampSeconds:Number(t)};
}
const same=(a,b)=>a.number===b.number&&a.hash===b.hash&&a.timestampSeconds===b.timestampSeconds;
function fresh(h,now){
 const time=now();require(Number.isSafeInteger(time)&&time>=0&&time<=8.64e15,'Invalid observation clock');
 const delta=time-h.timestampSeconds*1000;require(delta>=-15000&&delta<=120000,'Current head stale or invalid');
}
function ordered(a,b){
 require(BigInt(a.number)<=BigInt(b.number)&&a.timestampSeconds<=b.timestampSeconds&&(a.number!==b.number||same(a,b))&&(a.number===b.number||a.hash!==b.hash),'Observed heads inconsistent');
}

// Exactly 8 sequential reads: chain, latest, pinned, 3 codes, pinned, latest.
// Every read fails closed, with no catch-and-continue or provider retry.
export async function observeAeroRuntime({rpc,now=Date.now,wait=ms=>new Promise(r=>setTimeout(r,ms))}={}){
 require(typeof rpc==='function'&&typeof wait==='function'&&typeof now==='function','Read-only transport and clock required');
 const d=await declaration(),tag='0x'+BigInt(d.targetBlock).toString(16);
 let rpcCalls=0;
 const read=async(method,params)=>{
  require(rpcCalls<d.maxRpcReads,'Read budget exhausted');
  if(rpcCalls)await wait(d.minimumSerialPostCompletionMs);
  rpcCalls++;return rpc(method,params);
 };
 require(await read('eth_chainId',[])==='0x2105','Wrong chain');
 const initial=header(await read('eth_getBlockByNumber',['latest',false]));fresh(initial,now);
 const pinned=header(await read('eth_getBlockByNumber',[tag,false]));
 require(pinned.number===d.targetBlock&&pinned.hash===d.targetBlockHash&&BigInt(initial.number)>BigInt(pinned.number),'Historical block identity mismatch');
 ordered(pinned,initial);
 const contracts=[];
 for(const contract of d.contracts){
  const bytes=await read('eth_getCode',[contract.address,tag]);
  require(validCode(bytes),'Runtime missing or malformed');
  const actual=keccak256(bytes), runtimeBytes=(bytes.length-2)/2;
  contracts.push({role:contract.role,address:contract.address,storedRuntimeKeccak256:contract.storedRuntimeKeccak256,observedRuntimeKeccak256:actual,runtimeBytes,match:actual===contract.storedRuntimeKeccak256&&runtimeBytes===contract.runtimeBytes});
 }
 const final=header(await read('eth_getBlockByNumber',[tag,false]));
 require(same(pinned,final),'Pinned block changed');
 const end=header(await read('eth_getBlockByNumber',['latest',false]));fresh(end,now);ordered(initial,end);
 require(rpcCalls===8,'Unexpected read count');
 return {mode:'historical_runtime_reference',chainId:8453,block:pinned,observedHead:end,observedAt:new Date(now()).toISOString(),rpcCalls,declarationSHA256:DECLARATION_HASH,contracts,status:contracts.every(c=>c.match)?'all_runtime_hashes_match':'runtime_mismatch',quoteSemanticsVerified:false,independentSecurityAudit:false,executionEligible:false,notice:'Recorded historical runtime identity comparison only. No pool discovery, quote, fee context, profitability, or execution approval.'};
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{
  const args=process.argv.slice(2);
  if(args.length===3&&args[0]==='verify-metadata'){
   const file=args[2],s=await stat(file);
   require(s.isFile()&&s.size>0&&s.size<=1048576,'Invalid metadata file');
   console.log(JSON.stringify(await verifyAeroMetadata(args[1],await readFile(file)),null,2));
  }else{
   require(!args.length,'Usage: aero:runtime-reference [verify-metadata <role> <saved metadata file>]');
   const r=await observeAeroRuntime({rpc:createRpc(process.env.BASE_RPC_URL)});
   console.log(JSON.stringify(r,null,2));if(r.status!=='all_runtime_hashes_match')process.exitCode=1;
  }
 }catch(error){console.error('Aero runtime reference unavailable:',error.message);process.exitCode=1;}
}

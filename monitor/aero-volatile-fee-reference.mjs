// Fixed historical identity and raw fee-override observation. Never quotes,
// invokes swap, admits a graph edge, or authorizes execution.
import {readFile,stat} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {Interface,keccak256} from 'ethers';
import {createRpc} from './scanner.mjs';

const DECLARATION=new URL('../docs/evidence/base-2026-12-30-aero-volatile-fee-reference-declaration.json',import.meta.url);
const DECLARATION_SHA='125c4c225533dd24ba8f6a7cc122272cf64300d6e133c81bb7503b2b5a328e26';
const sha=b=>createHash('sha256').update(b).digest('hex');
const require=(v,msg)=>{if(!v)throw Error(msg);};
const code=s=>typeof s==='string'&&s.length<=49154&&/^0x(?:[0-9a-f]{2})+$/i.test(s);
const quantity=s=>typeof s==='string'&&/^0x(?:0|[1-9a-f][0-9a-f]{0,15})$/i.test(s);
const hash=s=>typeof s==='string'&&/^0x[0-9a-f]{64}$/i.test(s)&&!/^0x0{64}$/i.test(s);
const eq=(a,b)=>a.toLowerCase()===b.toLowerCase();
const abi=new Interface([
 'function implementation() view returns(address)','function feeModule() view returns(address)',
 'function defaultFee() view returns(uint256)','function feeModuleGasLimit() view returns(uint32)',
 'function mevTaxModule() view returns(address)','function isPaused() view returns(bool)',
 'function factory() view returns(address)','function customFee(address) view returns(uint24)',
 'function MAX_FEE() view returns(uint256)','function ZERO_FEE_INDICATOR() view returns(uint256)'
]);
async function declared(){
 const raw=await readFile(DECLARATION);require(sha(raw)===DECLARATION_SHA,'Frozen declaration changed');return JSON.parse(raw);
}
function header(r){
 require(r&&quantity(r.number)&&quantity(r.timestamp)&&hash(r.hash),'Malformed block metadata');
 const n=BigInt(r.number),t=BigInt(r.timestamp);
 require(n>0n&&n<=BigInt(Number.MAX_SAFE_INTEGER)&&t>0n&&t<=8640000000000n,'Invalid block range');
 return {number:String(n),hash:r.hash.toLowerCase(),timestampSeconds:Number(t)};
}
const same=(a,b)=>a.number===b.number&&a.hash===b.hash&&a.timestampSeconds===b.timestampSeconds;
function ordered(a,b){
 require(BigInt(a.number)<=BigInt(b.number)&&a.timestampSeconds<=b.timestampSeconds&&(a.number===b.number?same(a,b):a.hash!==b.hash),'Invalid ordered heads');
}
function fresh(h,now){
 const t=now();require(Number.isSafeInteger(t)&&t>=0&&t<=8.64e15,'Invalid clock');
 const delta=t-h.timestampSeconds*1000;require(delta>=-15000&&delta<=120000,'Stale head');
}
function fingerprint(raw,bytes,expected){
 require(code(raw)&&(raw.length-2)/2===bytes&&keccak256(raw)===expected,'Runtime fingerprint mismatch');
 return {bytes,keccak256:expected};
}
function decode(name,raw){
 require(typeof raw==='string'&&/^0x[0-9a-f]{64}$/i.test(raw),'Malformed '+name+' return');
 const [v]=abi.decodeFunctionResult(name,raw);
 require(eq(abi.encodeFunctionResult(name,[v]),raw),'Noncanonical '+name+' return');return v;
}

// Verify exact downloaded public reference bytes, independent of any actual
// chain observation, and apply only declared metadata/immutable transforms.
export async function verifyVolatileFeeMetadata(role,raw){
 const d=await declared(),e=d.contracts.find(x=>x.role===role);
 require(e&&Buffer.isBuffer(raw)&&raw.length===e.rawSize&&sha(raw)===e.rawResponseSHA256,'Reference bytes differ');
 const o=JSON.parse(raw),r=o.runtimeBytecode;
 require(o.chainId==='8453'&&eq(o.address,e.address)&&o.matchId===e.matchId&&o.match==='match'&&o.creationMatch==='match'&&o.runtimeMatch==='match','Reference identity mismatch');
 require(o.compilation?.fullyQualifiedName===e.compilationTarget&&o.compilation.compilerVersion==='0.8.36+commit.8a079791','Compilation metadata mismatch');
 require(r&&code(r.onchainBytecode)&&code(r.recompiledBytecode)&&r.onchainBytecode.length===r.recompiledBytecode.length&&(r.onchainBytecode.length-2)/2===e.runtimeBytes,'Reference runtime size mismatch');
 require(Array.isArray(r.transformations)&&r.transformations.length===e.transformationCount,'Unexpected transformations');
 const bytes=Buffer.from(r.recompiledBytecode.slice(2),'hex'),spans=[];
 for(const t of r.transformations){
  require(t.type==='replace'&&typeof t.id==='string'&&Number.isSafeInteger(t.offset)&&t.offset>=0,'Invalid transform');
  let value,length;
  if(t.reason==='immutable'){
   const ref=r.immutableReferences?.[t.id]?.find(x=>x.start===t.offset);
   value=r.transformationValues?.immutables?.[t.id];length=ref?.length;
   require(value===e.immutableValues[t.id],'Unexpected immutable');
  }else if(t.reason==='cborAuxdata'){
   const ref=r.cborAuxdata?.[t.id];value=r.transformationValues?.cborAuxdata?.[t.id];
   require(ref?.offset===t.offset&&code(ref.value),'Invalid metadata span');
   length=(ref.value.length-2)/2;
   require(bytes.subarray(t.offset,t.offset+length).toString('hex')===ref.value.slice(2).toLowerCase(),'Original metadata mismatch');
  }else throw Error('Undeclared transform');
  require(code(value)&&Number.isSafeInteger(length)&&length===(value.length-2)/2&&t.offset+length<=bytes.length&&spans.every(([a,b])=>t.offset+length<=a||t.offset>=b),'Invalid or overlapping transform');
  spans.push([t.offset,t.offset+length]);Buffer.from(value.slice(2),'hex').copy(bytes,t.offset);
 }
 const actual='0x'+bytes.toString('hex');
 require(eq(actual,r.onchainBytecode)&&keccak256(actual)===e.storedRuntimeKeccak256,'Transformed bytecode mismatch');
 return {role,address:e.address,runtimeBytes:e.runtimeBytes,keccak256:e.storedRuntimeKeccak256,transformedEqualsStored:true,runtimeMatch:'match',historicalRuntimeObserved:false,executionEligible:false};
}
export function minimalProxyRuntime(implementation){
 require(typeof implementation==='string'&&/^0x[0-9a-f]{40}$/i.test(implementation)&&!/^0x0{40}$/i.test(implementation),'Invalid implementation');
 return '0x363d3d373d3d3d363d73'+implementation.slice(2).toLowerCase()+'5af43d82803e903d91602b57fd5bf3';
}
export async function observeVolatileFeeReference({rpc,now=Date.now,wait=ms=>new Promise(r=>setTimeout(r,ms))}={}){
 require(typeof rpc==='function'&&typeof now==='function'&&typeof wait==='function','Transport and clock required');
 const d=await declared(),impl=d.contracts[0],module=d.contracts[1],tag='0x'+BigInt(d.targetBlock).toString(16);
 let calls=0;
 const read=async(method,params)=>{
  require(calls<d.maxRpcReads,'Read budget exceeded');if(calls)await wait(d.minimumSerialPostCompletionMs);calls++;return rpc(method,params);
 };
 const call=async(to,name,args=[])=>decode(name,await read('eth_call',[{to,data:abi.encodeFunctionData(name,args)},tag]));
 require(await read('eth_chainId',[])==='0x2105','Wrong chain');
 const initial=header(await read('eth_getBlockByNumber',['latest',false]));fresh(initial,now);
 const pinned=header(await read('eth_getBlockByNumber',[tag,false]));
 require(pinned.number===d.targetBlock&&pinned.hash===d.targetBlockHash&&BigInt(initial.number)>BigInt(pinned.number),'Wrong pinned block');ordered(pinned,initial);
 const factoryRuntime=fingerprint(await read('eth_getCode',[d.factory,tag]),d.factoryRuntimeBytes,d.factoryRuntimeKeccak256);
 const poolCode=await read('eth_getCode',[d.pool,tag]);
 const poolRuntime=fingerprint(poolCode,d.poolRuntimeBytes,d.poolRuntimeKeccak256);
 require(eq(poolCode,minimalProxyRuntime(impl.address)),'Unexpected pool proxy');
 const implementationRuntime=fingerprint(await read('eth_getCode',[impl.address,tag]),impl.runtimeBytes,impl.storedRuntimeKeccak256);
 const feeModuleRuntime=fingerprint(await read('eth_getCode',[module.address,tag]),module.runtimeBytes,module.storedRuntimeKeccak256);
 require(eq(await call(d.factory,'implementation'),impl.address),'Factory implementation mismatch');
 require(eq(await call(d.factory,'feeModule'),module.address),'Factory fee module mismatch');
 require(String(await call(d.factory,'defaultFee'))===d.defaultFeeBps,'Default fee changed');
 require(String(await call(d.factory,'feeModuleGasLimit'))===d.feeModuleGasLimit,'Fee gas limit changed');
 require(eq(await call(d.factory,'mevTaxModule'),d.expectedMevTaxModule),'MEV module changed');
 require(await call(d.factory,'isPaused')===d.expectedPaused,'Pause state changed');
 require(eq(await call(module.address,'factory'),d.factory),'Module factory mismatch');
 const rawOverride=String(await call(module.address,'customFee',[d.pool]));
 require(String(await call(module.address,'MAX_FEE'))===d.moduleMaxFeeBps,'Module maximum changed');
 require(String(await call(module.address,'ZERO_FEE_INDICATOR'))===d.zeroFeeIndicator,'Zero sentinel mismatch');
 require(BigInt(rawOverride)<=BigInt(d.moduleMaxFeeBps)||rawOverride===d.zeroFeeIndicator,'Invalid recorded override');
 const final=header(await read('eth_getBlockByNumber',[tag,false]));require(same(pinned,final),'Pinned block changed');
 const end=header(await read('eth_getBlockByNumber',['latest',false]));fresh(end,now);ordered(initial,end);
 require(calls===d.maxRpcReads,'Unexpected read count');
 return {mode:'historical_aero_volatile_fee_reference',declarationSHA256:DECLARATION_SHA,chainId:8453,block:pinned,observedHead:end,observedAt:new Date(now()).toISOString(),rpcCalls:calls,
  factory:d.factory,factoryRuntime,pool:d.pool,poolRuntime,implementation:impl.address,implementationRuntime,feeModule:module.address,feeModuleRuntime,
  factoryBindingsVerified:true,proxyBytesMatched:true,rawPoolFeeOverride:rawOverride,defaultFeeBps:d.defaultFeeBps,feeModuleGasLimit:d.feeModuleGasLimit,mevTaxModule:d.expectedMevTaxModule,
  rawOverrideInterpretation:rawOverride==='0'?'no_custom_override':rawOverride===d.zeroFeeIndicator?'explicit_zero_override_sentinel':'custom_override_bps',
  status:'identity_and_raw_override_observed',effectiveFeeVerified:false,quoteAttempted:false,quoteSemanticsVerified:false,executionEligible:false,
  notice:'Historical runtime and raw configuration only; no fee invocation, effective cost, quote, reserve, liquidity, route, profit or execution determination.'};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{
  const a=process.argv.slice(2);
  if(a.length===3&&a[0]==='verify-metadata'){
   const s=await stat(a[2]);require(s.isFile()&&s.size>0&&s.size<=500000,'Invalid reference file');
   console.log(JSON.stringify(await verifyVolatileFeeMetadata(a[1],await readFile(a[2])),null,2));
  }else{
   require(!a.length,'No custom arguments; frozen historical observation');
   console.log(JSON.stringify(await observeVolatileFeeReference({rpc:createRpc(process.env.BASE_RPC_URL)}),null,2));
  }
 }catch(e){console.error('Aero volatile fee reference unavailable:',e.message);process.exitCode=1;}
}

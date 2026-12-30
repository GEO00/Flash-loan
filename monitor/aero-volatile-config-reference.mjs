// Historical, fixed-pair inventory only. No quoter, transaction, or candidate path.
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {Interface,keccak256,encodeBytes32String,ZeroAddress} from 'ethers';
import {createRpc} from './scanner.mjs';

const DECLARATION=new URL('../docs/evidence/base-2026-12-30-aero-volatile-config-declaration.json',import.meta.url);
const DECLARATION_SHA='4f26e805718397446dff2f242e51bdb31e9289d1ec557e298daca3cc1b00f737';
const abi=new Interface([
 'function factoryRegistry() view returns(address)',
 'function getPool(address,address) view returns(address)',
 'function isPaused() view returns(bool)',
 'function defaultFee() view returns(uint256)',
 'function feeModule() view returns(address)',
 'function feeModuleGasLimit() view returns(uint32)',
 'function discountRegistry() view returns(address)',
 'function mevTaxModule() view returns(address)',
 'function mevTaxModuleGasLimit() view returns(uint32)',
 'function MAX_FEE() view returns(uint256)',
 'function isPool(address) view returns(bool)',
 'function targetToFactory(address) view returns(address)',
 'function POOL_TYPE() view returns(bytes32)',
 'function token0() view returns(address)',
 'function token1() view returns(address)',
 'function factory() view returns(address)'
]);
const require=(x,msg)=>{if(!x)throw Error(msg);};
const quantity=s=>typeof s==='string'&&/^0x(?:0|[1-9a-f][0-9a-f]{0,15})$/i.test(s);
const hash=s=>typeof s==='string'&&/^0x[0-9a-f]{64}$/i.test(s)&&!/^0x0{64}$/i.test(s);
const eq=(a,b)=>a.toLowerCase()===b.toLowerCase();
function header(raw){
 require(raw&&quantity(raw.number)&&quantity(raw.timestamp)&&hash(raw.hash),'Malformed block');
 const n=BigInt(raw.number),t=BigInt(raw.timestamp);
 require(n>0n&&n<=BigInt(Number.MAX_SAFE_INTEGER)&&t>0n&&t<=8640000000000n,'Invalid block bounds');
 return {number:String(n),hash:raw.hash.toLowerCase(),timestampSeconds:Number(t)};
}
function same(a,b){return a.number===b.number&&a.hash===b.hash&&a.timestampSeconds===b.timestampSeconds;}
function ordered(a,b){
 require(BigInt(a.number)<=BigInt(b.number)&&a.timestampSeconds<=b.timestampSeconds&&(a.number===b.number?same(a,b):a.hash!==b.hash),'Observed headers inconsistent');
}
function fresh(h,now){
 const t=now();require(Number.isSafeInteger(t)&&t>=0&&t<=8.64e15,'Invalid observation clock');
 require(t-h.timestampSeconds*1000>=-15000&&t-h.timestampSeconds*1000<=120000,'Current head stale or invalid');
}
function fingerprint(raw){
 require(typeof raw==='string'&&raw.length<=2+24576*2&&/^0x(?:[0-9a-f]{2})+$/i.test(raw),'Empty or malformed runtime');
 return {bytes:(raw.length-2)/2,keccak256:keccak256(raw)};
}
function decode(name,raw){
 require(typeof raw==='string'&&/^0x[0-9a-f]{64}$/i.test(raw),'Malformed '+name+' return');
 const [v]=abi.decodeFunctionResult(name,raw);
 require(abi.encodeFunctionResult(name,[v]).toLowerCase()===raw.toLowerCase(),'Noncanonical '+name+' return');
 return v;
}

/** Only the fixed declaration can select a factory/pair/block. Any RPC error aborts. */
export async function observeAeroVolatileConfig({rpc,now=Date.now,wait=ms=>new Promise(r=>setTimeout(r,ms))}={}){
 require(typeof rpc==='function'&&typeof wait==='function'&&typeof now==='function','Read-only transport and clock required');
 const raw=await readFile(DECLARATION);
 require(createHash('sha256').update(raw).digest('hex')===DECLARATION_SHA,'Fixed configuration declaration changed');
 const d=JSON.parse(raw),tag='0x'+BigInt(d.targetBlock).toString(16);
 let rpcCalls=0;
 const read=async(method,params)=>{
  require(rpcCalls<d.maxRpcReads,'Read budget exhausted');
  if(rpcCalls)await wait(d.minimumSerialPostCompletionMs);
  rpcCalls++;return rpc(method,params);
 };
 const call=async(to,name,args=[])=>decode(name,await read('eth_call',[{to,data:abi.encodeFunctionData(name,args)},tag]));
 require(await read('eth_chainId',[])==='0x2105','Wrong chain');
 const start=header(await read('eth_getBlockByNumber',['latest',false]));fresh(start,now);
 const pinned=header(await read('eth_getBlockByNumber',[tag,false]));
 require(pinned.number===d.targetBlock&&pinned.hash===d.targetBlockHash&&BigInt(start.number)>BigInt(pinned.number),'Pinned block mismatch');
 ordered(pinned,start);
 const factoryRuntime=fingerprint(await read('eth_getCode',[d.factory,tag]));
 require(factoryRuntime.bytes===d.factoryRuntimeBytes&&factoryRuntime.keccak256===d.factoryRuntimeKeccak256,'Factory runtime mismatch');
 require(eq(await call(d.factory,'factoryRegistry'),d.registry),'Factory registry mismatch');
 const registryRuntime=fingerprint(await read('eth_getCode',[d.registry,tag]));
 const poolAddress=await call(d.factory,'getPool',[d.token0,d.token1]);
 const config={
  paused:await call(d.factory,'isPaused'),
  defaultFeeBps:String(await call(d.factory,'defaultFee')),
  feeModule:await call(d.factory,'feeModule'),
  feeModuleGasLimit:String(await call(d.factory,'feeModuleGasLimit')),
  discountRegistry:await call(d.factory,'discountRegistry'),
  mevTaxModule:await call(d.factory,'mevTaxModule'),
  mevTaxModuleGasLimit:String(await call(d.factory,'mevTaxModuleGasLimit')),
  maxFeeBps:String(await call(d.factory,'MAX_FEE'))
 };
 require(BigInt(config.defaultFeeBps)<=BigInt(config.maxFeeBps)&&BigInt(config.maxFeeBps)<=10000n,'Invalid fee configuration bounds');
 let pool=null;
 if(!eq(poolAddress,ZeroAddress)){
  require(![d.registry,d.factory,d.token0,d.token1].some(a=>eq(a,poolAddress)),'Pool aliases reserved address');
  require(await call(d.factory,'isPool',[poolAddress])===true,'Factory membership mismatch');
  require(eq(await call(d.registry,'targetToFactory',[poolAddress]),d.factory),'Registry pool binding mismatch');
  require((await call(poolAddress,'POOL_TYPE')).toLowerCase()===encodeBytes32String(d.poolType).toLowerCase(),'Pool type mismatch');
  require(eq(await call(poolAddress,'token0'),d.token0),'Pool token0 mismatch');
  require(eq(await call(poolAddress,'token1'),d.token1),'Pool token1 mismatch');
  require(eq(await call(poolAddress,'factory'),d.factory),'Pool factory mismatch');
  pool={address:poolAddress,poolType:d.poolType,token0:d.token0,token1:d.token1,runtime:fingerprint(await read('eth_getCode',[poolAddress,tag])),registryBindingObserved:true};
 }
 const final=header(await read('eth_getBlockByNumber',[tag,false]));require(same(pinned,final),'Pinned block changed');
 const end=header(await read('eth_getBlockByNumber',['latest',false]));fresh(end,now);ordered(start,end);
 require(rpcCalls===(pool?d.registeredReadCount:d.absentReadCount),'Unexpected read count');
 return {mode:'historical_aero_volatile_config_reference',chainId:8453,block:pinned,observedHead:end,observedAt:new Date(now()).toISOString(),declarationSHA256:DECLARATION_SHA,rpcCalls,
  factory:d.factory,factoryRuntime,registry:d.registry,registryRuntime,token0:d.token0,token1:d.token1,pool,config,
  status:pool?'registered_config_observed':'no_registered_pool_observed',quoteAttempted:false,quoteSemanticsVerified:false,feeContextVerified:false,executionEligible:false,
  notice:'Historical factory configuration and registration only. Registry and pool fingerprints are observations, not independent code matches. Default and maximum fees are not actual swap fees. No liquidity, price, profit, execution or security determination.'};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{
  require(process.argv.length===2,'No arguments accepted; fixed historical Aero volatile configuration');
  console.log(JSON.stringify(await observeAeroVolatileConfig({rpc:createRpc(process.env.BASE_RPC_URL)}),null,2));
 }catch(e){console.error('Aero volatile configuration unavailable:',e.message);process.exitCode=1;}
}

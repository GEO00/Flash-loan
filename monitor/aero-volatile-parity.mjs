// Fixed historical read-only comparison, not a venue adapter or trade candidate.
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {Interface,ZeroAddress,keccak256,encodeBytes32String} from 'ethers';
import {createRpc} from './scanner.mjs';
import {minimalProxyRuntime} from './aero-volatile-fee-reference.mjs';
import {volatileInputArithmetic} from './aero-volatile-arithmetic.mjs';
const directory=new URL('../docs/evidence/',import.meta.url),name='base-2026-12-30-aero-volatile-parity-declaration.json';
const declarationSHA='67d0d72bfb4a93e618f4fee9a75cc2aa015b0f4b0745f51722d7558a08106ce6';
const sha=raw=>createHash('sha256').update(raw).digest('hex');
const require=(ok,message)=>{if(!ok)throw Error(message);};
const eq=(a,b)=>typeof a==='string'&&typeof b==='string'&&a.toLowerCase()===b.toLowerCase();
const abi=new Interface([
 'function getPool(address,address) view returns(address)','function isPool(address) view returns(bool)',
 'function factory() view returns(address)','function POOL_TYPE() view returns(bytes32)',
 'function metadata() view returns(uint256,uint256,uint256,uint256,address,address)',
 'function getReserves() view returns(uint256,uint256,uint256)','function decimals() view returns(uint8)',
 'function targetToFactory(address) view returns(address)','function isPaused() view returns(bool)',
 'function implementation() view returns(address)','function feeModule() view returns(address)',
 'function mevTaxModule() view returns(address)','function defaultFee() view returns(uint256)',
 'function feeModuleGasLimit() view returns(uint32)','function customFee(address) view returns(uint24)',
 'function getBaseFee(address,address,uint256,uint256,uint256,uint256) view returns(uint256)',
 'function getFee(address,address,uint256,uint256,uint256,uint256) view returns(uint256,uint256,bool)',
 'function getAmountOut(uint256,address) view returns(uint256)',
 'function getAmountOutWithTotalFee(uint256,address) view returns(uint256)',
 'function quoteExactInputSingleV2(address,address,uint256) view returns(uint256)'
]);
const quantity=x=>typeof x==='string'&&/^0x(?:0|[1-9a-f][0-9a-f]{0,15})$/i.test(x);
function header(x){
 require(x&&quantity(x.number)&&quantity(x.timestamp)&&typeof x.hash==='string'&&/^0x[0-9a-f]{64}$/i.test(x.hash)&&!/^0x0{64}$/i.test(x.hash),'Invalid block metadata');
 require(BigInt(x.number)>0n&&BigInt(x.number)<=BigInt(Number.MAX_SAFE_INTEGER)&&BigInt(x.timestamp)>0n&&BigInt(x.timestamp)<=8640000000000n,'Block range');
 return {number:String(BigInt(x.number)),hash:x.hash.toLowerCase(),timestampSeconds:Number(BigInt(x.timestamp))};
}
function same(a,b){return a.number===b.number&&a.hash===b.hash&&a.timestampSeconds===b.timestampSeconds;}
function order(a,b){require(BigInt(a.number)<=BigInt(b.number)&&a.timestampSeconds<=b.timestampSeconds&&(a.number===b.number?same(a,b):a.hash!==b.hash),'Inconsistent ordered blocks');}
function fresh(h,now){const t=now();require(Number.isSafeInteger(t)&&t>=0&&t<=8.64e15&&t-h.timestampSeconds*1000>=-15000&&t-h.timestampSeconds*1000<=120000,'Unfresh head');}
async function declaration(){
 const raw=await readFile(new URL(name,directory));require(sha(raw)===declarationSHA,'Frozen declaration changed');
 const d=JSON.parse(raw);
 for(const [file,expected] of Object.entries(d.archives)){
  const bytes=await readFile(new URL(file,directory));require(sha(bytes)===expected,'Prior evidence changed: '+file);
 }
 return d;
}
function decode(name,raw){
 const f=abi.getFunction(name);
 require(typeof raw==='string'&&raw.length===2+64*f.outputs.length&&/^0x[0-9a-f]+$/i.test(raw),'Malformed '+name);
 const values=abi.decodeFunctionResult(f,raw);
 require(eq(abi.encodeFunctionResult(f,values),raw),'Noncanonical '+name);
 return values;
}

export async function observeVolatileParity({rpc,now=Date.now,wait=ms=>new Promise(r=>setTimeout(r,ms))}={}){
 require(typeof rpc==='function'&&typeof now==='function'&&typeof wait==='function','Explicit transport/clock required');
 const d=await declaration(), tag='0x'+BigInt(d.block.number).toString(16);
 const c=Object.fromEntries(d.contracts.map(x=>[x.role,x.address]));
 const [t0,t1]=d.tokens;let calls=0;
 const read=async(method,params)=>{require(calls<d.maxRpcReads,'Read budget exceeded');if(calls)await wait(d.minimumSerialPostCompletionMs);calls++;return rpc(method,params);};
 // A literal zero-address context for direct quote views only, never a wallet
 // or hypothetical executor. Fee sender ARG is separate; do not spoof a pool.
 const call=async(to,name,args=[],quote=false)=>decode(name,await read('eth_call',[{to,data:abi.encodeFunctionData(name,args),...(quote?{from:d.directQuoteFrom}:{})},tag]));
 const one=async(...args)=>(await call(...args))[0];
 require(await read('eth_chainId',[])==='0x2105','Wrong chain');
 const start=header(await read('eth_getBlockByNumber',['latest',false]));fresh(start,now);
 const pinned=header(await read('eth_getBlockByNumber',[tag,false]));
 require(same(pinned,d.block)&&BigInt(start.number)>BigInt(pinned.number),'Wrong pinned block');order(pinned,start);
 const runtime=[];
 for(const x of d.contracts){
  if(x.runtimeReusedFromSameBlockArchive){runtime.push({role:x.role,address:x.address,bytes:x.bytes,keccak256:x.keccak256,source:'prior_same_block_archive'});continue;}
  const raw=await read('eth_getCode',[x.address,tag]);
  require(typeof raw==='string'&&raw.length===2+2*x.bytes&&/^0x[0-9a-f]+$/i.test(raw)&&keccak256(raw)===x.keccak256,'Runtime mismatch: '+x.role);
  if(x.role==='pool')require(eq(raw,minimalProxyRuntime(c.implementation)),'Proxy mismatch');
  runtime.push({role:x.role,address:x.address,bytes:x.bytes,keccak256:x.keccak256,source:'direct_pinned_read'});
 }
 require(eq(await one(c.factory,'getPool',[t0.address,t1.address]),c.pool),'Registered pair mismatch');
 require(await one(c.factory,'isPool',[c.pool])===true,'Not registered');
 require(eq(await one(c.pool,'factory'),c.factory),'Pool factory mismatch');
 require(eq(await one(c.pool,'POOL_TYPE'),encodeBytes32String(d.poolType)),'Pool type mismatch');
 const [dec0,dec1,m0,m1,a0,a1]=await call(c.pool,'metadata');
 require(eq(a0,t0.address)&&eq(a1,t1.address)&&dec0===10n**BigInt(t0.decimals)&&dec1===10n**BigInt(t1.decimals),'Pool token/precision mismatch');
 const [r0,r1,last]=await call(c.pool,'getReserves');
 require(r0>0n&&r1>0n&&r0===m0&&r1===m1&&last>0n&&last<=BigInt(pinned.timestampSeconds),'Invalid or inconsistent stored reserves');
 require(await one(t0.address,'decimals')===BigInt(t0.decimals),'Token0 decimals mismatch');
 require(await one(t1.address,'decimals')===BigInt(t1.decimals),'Token1 decimals mismatch');
 require(eq(await one(c.registry,'targetToFactory',[c.pool]),c.factory),'Registry pool binding mismatch');
 require(await one(c.factory,'isPaused')===d.expectedPaused,'Pause mismatch');
 require(eq(await one(c.factory,'implementation'),c.implementation),'Implementation binding mismatch');
 require(eq(await one(c.factory,'feeModule'),c.feeModule),'Fee module mismatch');
 require(eq(await one(c.factory,'mevTaxModule'),d.expectedMevTaxModule),'MEV module mismatch');
 require(String(await one(c.factory,'defaultFee'))===d.defaultFeeBps,'Default fee mismatch');
 require(String(await one(c.factory,'feeModuleGasLimit'))===d.feeModuleGasLimit,'Fee gas limit mismatch');
 require(String(await one(c.feeModule,'customFee',[c.pool]))===d.rawFeeOverride,'Raw override mismatch');
 const rows=[];
 for(const input of d.fixedInputs){
  const i=input.tokenInIndex,gross=BigInt(input.grossInputUnits);
  require(i===0||i===1,'Token direction');
  const token=d.tokens[i],out=d.tokens[1-i];
  const amounts=i===0?[gross,0n]:[0n,gross];
  const args=sender=>[c.pool,sender,...amounts,r0,r1];
  const baseFee=await one(c.factory,'getBaseFee',args(d.baseFeeSenderArgument));
  const directFee=await call(c.factory,'getFee',args(d.directQuoteFrom));
  const metaFee=await call(c.factory,'getFee',args(d.metaquoterFeeSenderArgument));
  // Specific same-block configuration: observed raw override=0, no MEV
  // module. Still read all three fee functions rather than substituting.
  require(String(baseFee)===d.defaultFeeBps&&directFee[0]===baseFee&&directFee[1]===0n&&directFee[2]===false&&metaFee[0]===baseFee&&metaFee[1]===0n&&metaFee[2]===false,'Fee context mismatch');
  const baseQuote=await one(c.pool,'getAmountOut',[gross,token.address],true);
  const directQuote=await one(c.pool,'getAmountOutWithTotalFee',[gross,token.address],true);
  const metaQuote=await one(c.metaquoter,'quoteExactInputSingleV2',[c.pool,token.address,gross],true);
  const math=feeBps=>volatileInputArithmetic({reserve0:r0,reserve1:r1,tokenInIndex:i,grossInput:gross,feeBps});
  const expected=[math(baseFee),math(directFee[0]),math(metaFee[0])];
  const quotes=[baseQuote,directQuote,metaQuote];
  require(quotes.every((v,j)=>v>0n&&v===expected[j].formulaOutputUnits),'Exact input quote parity mismatch');
  rows.push({tokenIn:token.address,tokenOut:out.address,tokenInIndex:i,grossInputUnits:String(gross),
   baseFeeBps:String(baseFee),directTotalFeeBps:String(directFee[0]),metaquoterContextTotalFeeBps:String(metaFee[0]),
   directTotalMevFeeBps:String(directFee[1]),directToxic:directFee[2],metaquoterMevFeeBps:String(metaFee[1]),metaquoterToxic:metaFee[2],
   directQuoteFrom:d.directQuoteFrom,baseFeeSenderArgument:d.baseFeeSenderArgument,metaquoterFeeSenderArgument:d.metaquoterFeeSenderArgument,
   baseQuoteUnits:String(baseQuote),directTotalQuoteUnits:String(directQuote),metaquoterQuoteUnits:String(metaQuote),
   formulaOutputUnits:expected.map(x=>String(x.formulaOutputUnits)),feeUnits:expected.map(x=>String(x.feeUnits)),exactParity:true});
 }
 const final=header(await read('eth_getBlockByNumber',[tag,false]));require(same(pinned,final),'Pinned block changed');
 const end=header(await read('eth_getBlockByNumber',['latest',false]));fresh(end,now);order(start,end);
 require(calls===d.maxRpcReads,'Unexpected read count');
 return {mode:'historical_aero_volatile_view_parity',declarationSHA256:declarationSHA,chainId:d.chainId,block:pinned,observedHead:end,observedAt:new Date(now()).toISOString(),rpcCalls:calls,
  pool:c.pool,runtime,storedReserves:{reserve0Units:String(r0),reserve1Units:String(r1),lastUpdatedTimestampSeconds:String(last)},rows,
  status:'fixed_read_only_view_parity_matched',storedReserveViewVerified:true,readOnlyQuoteParityVerified:true,actualReceivedBalancesVerified:false,executionFeeVerified:false,graphAdmission:false,executionEligible:false,profitDetermined:false,
  notice:'Historical direct views and integer arithmetic match only; fee queries are not actual execution gas/caller context, and stored reserves are not token balances or swap proof. No route admission or profit determination.'};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{require(process.argv.length===2,'No custom arguments');console.log(JSON.stringify(await observeVolatileParity({rpc:createRpc(process.env.BASE_RPC_URL)}),null,2));}
 catch(e){console.error('Aero volatile parity unavailable:',e.message);process.exitCode=1;}
}

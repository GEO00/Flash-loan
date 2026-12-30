// Fixed historical Uniswap V2 compatibility reference. No swap, no
// arbitrary token/pool/amount selection, no dynamic graph changes.
import {pathToFileURL} from 'node:url';
import {Interface,getAddress} from 'ethers';
import {BASE,createRpc} from './scanner.mjs';
import {createUniswapV2Venue,UNISWAP_V2_FACTORY,UNISWAP_V2_ROUTER} from './venues/uniswap-v2.mjs';
const N='77189766',HASH='0x2dc52ed7d37dc820ef69f7b2cf5bf65bced2ab52a5e02f39ce05476bf7e183b0',TAG='0x'+BigInt(N).toString(16);
const AMOUNT=1000n*1000000n,Q=/^0x(?:0|[1-9a-f][0-9a-f]{0,15})$/i,H=/^0x[0-9a-f]{64}$/i;
const abi=new Interface(['function decimals() view returns(uint8)','function factory() pure returns(address)']);
function block(raw,expected=null){
 if(!raw||typeof raw.number!=='string'||!Q.test(raw.number)||typeof raw.hash!=='string'||!H.test(raw.hash)||/^0x0+$/.test(raw.hash)||
    typeof raw.timestamp!=='string'||!Q.test(raw.timestamp))throw Error('Malformed canonical block');
 const n=BigInt(raw.number),t=BigInt(raw.timestamp);
 if(n<=0n||n>BigInt(Number.MAX_SAFE_INTEGER)||t<=0n||t>8640000000000n||expected!==null&&n.toString()!==expected)throw Error('Canonical block mismatch');
 return {number:n.toString(),tag:'0x'+n.toString(16),hash:raw.hash.toLowerCase(),timestamp:new Date(Number(t)*1000).toISOString()};
}
function fresh(b,now){
 const clock=now();if(!Number.isSafeInteger(clock)||clock<0)throw Error('Invalid observation clock');
 const age=clock-Date.parse(b.timestamp);if(age< -15000||age>120000)throw Error('Current head stale or invalid');
}
function precision(raw,expected){
 if(typeof raw!=='string'||!/^0x[0-9a-f]{64}$/i.test(raw))throw Error('Malformed token precision');
 const [n]=abi.decodeFunctionResult('decimals',raw);
 if(n!==BigInt(expected)||abi.encodeFunctionResult('decimals',[n]).toLowerCase()!==raw.toLowerCase())throw Error('Token precision mismatch');
}
export async function observeV2Reference({rpc,now=Date.now,wait=ms=>new Promise(r=>setTimeout(r,ms))}={}){
 if(typeof rpc!=='function'||typeof now!=='function'||typeof wait!=='function')throw Error('Read-only transport required');
 let rpcCalls=0,stop=null;
 const read=async(method,params)=>{
  if(stop)throw Error('Read-only observation stopped: '+stop);
  if(rpcCalls>=10)throw Error('V2 reference read budget exceeded');
  if(rpcCalls)await wait(500);
  rpcCalls++;
  try{return await rpc(method,params);}
  catch(e){
   // Unlike ordinary quote reversion, transport loss must stop all work.
   if(e instanceof Error&&/Base RPC (?:HTTP (?:429|503)|provider rate or service limit|unreachable or timed out|stopped)/.test(e.message))stop='provider transport unavailable';
   throw e;
  }
 };
 if(await read('eth_chainId',[])!=='0x2105')throw Error('Wrong chain');
 const initialHead=block(await read('eth_getBlockByNumber',['latest',false]));fresh(initialHead,now);
 const target=block(await read('eth_getBlockByNumber',[TAG,false]),N);
 if(target.hash!==HASH||BigInt(initialHead.number)<=BigInt(target.number)||Date.parse(initialHead.timestamp)<Date.parse(target.timestamp))throw Error('Historical block identity mismatch');
 const call=(to,data)=>read('eth_call',[{to,data},TAG]);
 precision(await call(BASE.usdc,abi.encodeFunctionData('decimals')),6);
 precision(await call(BASE.weth,abi.encodeFunctionData('decimals')),18);
 const factoryRaw=await call(UNISWAP_V2_ROUTER,abi.encodeFunctionData('factory'));
 if(typeof factoryRaw!=='string'||!/^0x[0-9a-f]{64}$/i.test(factoryRaw))throw Error('Malformed V2 router factory reference');
 const [routerFactory]=abi.decodeFunctionResult('factory',factoryRaw);
 if(getAddress(routerFactory)!==UNISWAP_V2_FACTORY||abi.encodeFunctionResult('factory',[routerFactory]).toLowerCase()!==factoryRaw.toLowerCase())throw Error('Router factory mismatch');
 const venue=createUniswapV2Venue({approvedTokens:[BASE.usdc,BASE.weth]});
 const [pool]=await venue.discover({call,tokenA:BASE.usdc,tokenB:BASE.weth});
 if(stop)throw Error('Read-only observation stopped: '+stop);
 let output=null,reason=null;
 if(pool.status==='registered')try{output=await venue.quote({call,pool,tokenIn:BASE.usdc,tokenOut:BASE.weth,amountIn:AMOUNT});}catch{reason='quote_unavailable';}
 else reason=pool.reason;
 if(stop)throw Error('Read-only observation stopped: '+stop);
 const final=block(await read('eth_getBlockByNumber',[TAG,false]),N);
 if(final.hash!==target.hash||final.timestamp!==target.timestamp)throw Error('Pinned block changed');
 const observedHead=block(await read('eth_getBlockByNumber',['latest',false]));fresh(observedHead,now);
 if(BigInt(observedHead.number)<BigInt(initialHead.number)||Date.parse(observedHead.timestamp)<Date.parse(initialHead.timestamp)||
   observedHead.number===initialHead.number&&observedHead.hash!==initialHead.hash)throw Error('Observed head regressed');
 return {mode:'historical_venue_compatibility_reference',chainId:8453,block:target,observedHead,observedAt:new Date(now()).toISOString(),rpcCalls,
  status:output===null?'unavailable':'quoted',venue:'uniswap-v2',factory:UNISWAP_V2_FACTORY,router:UNISWAP_V2_ROUTER,poolAddress:pool.poolAddress,
  poolStatus:pool.status,reason,tokenIn:BASE.usdc,tokenOut:BASE.weth,inputUnits:String(AMOUNT),outputUnits:output===null?null:String(output),
  executable:false,notice:'One independent historical exact-input quote, not a round trip, profit, availability guarantee, trade or execution approval. Existing five-venue search unchanged.'};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{
  if(process.argv.length!==2)throw Error('No arguments accepted; fixed historical V2 reference');
  const r=await observeV2Reference({rpc:createRpc(process.env.BASE_RPC_URL)});
  console.log(JSON.stringify(r,null,2));if(r.status==='unavailable')process.exitCode=1;
 }catch(error){console.error('V2 reference unavailable:',error.message);process.exitCode=1;}
}

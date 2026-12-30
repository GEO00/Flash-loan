import {Interface,getAddress,ZeroAddress} from 'ethers';

// Official Base deployment and read-only ABI:
// https://developers.uniswap.org/docs/protocols/v2/deployments
// https://developers.uniswap.org/docs/protocols/v2/guides/getting-pair-addresses
// https://github.com/Uniswap/v2-core/blob/master/contracts/interfaces/IUniswapV2Factory.sol
// https://github.com/Uniswap/v2-periphery/blob/master/contracts/interfaces/IUniswapV2Router01.sol
// Router02 inherits Router01; no arbitrary router, path, block or RPC override.
// https://github.com/Uniswap/v2-periphery/blob/master/contracts/interfaces/IUniswapV2Router02.sol
export const UNISWAP_V2_FACTORY=getAddress('0x8909dc15e40173ff4699343b6eb8132c65e18ec6');
export const UNISWAP_V2_ROUTER=getAddress('0x4752ba5dbc23f44d87826276bf6fd6b1c372ad24');
const ID='uniswap-v2',LABEL='Uniswap V2';
const U256=(1n<<256n)-1n;
const factoryAbi=new Interface(['function getPair(address,address) view returns(address)']);
const routerAbi=new Interface(['function getAmountsOut(uint256,address[]) view returns(uint256[])']);
function address(value){
  if(typeof value!=='string'||!/^0x[0-9a-f]{40}$/i.test(value))throw Error('Invalid Uniswap V2 address');
  const a=getAddress(value);
  if(a===ZeroAddress)throw Error('Zero Uniswap V2 address');
  return a;
}
function decodeExact(abi,fn,raw,words){
  if(typeof raw!=='string'||raw.length!==2+64*words||!/^0x[0-9a-f]+$/i.test(raw))throw Error('Malformed Uniswap V2 response');
  const decoded=abi.decodeFunctionResult(fn,raw);
  if(abi.encodeFunctionResult(fn,decoded).toLowerCase()!==raw.toLowerCase())throw Error('Noncanonical Uniswap V2 response');
  return decoded;
}
// Trusted graph profile supplies its preapproved addresses, not user input.
// Copy and bound the list so later mutation cannot silently widen scope.
// The caller owns block pinning/reorg checks; this adapter cannot verify them.
export function createUniswapV2Venue({approvedTokens}={}){
  if(!Array.isArray(approvedTokens)||approvedTokens.length<2||approvedTokens.length>16)throw Error('Approved Uniswap V2 token list required');
  const allowed=new Set(approvedTokens.map(address));
  if(allowed.size!==approvedTokens.length||allowed.has(UNISWAP_V2_FACTORY)||allowed.has(UNISWAP_V2_ROUTER))throw Error('Invalid approved Uniswap V2 token list');
  const registered=new WeakMap();
  function pair(a,b){
    a=address(a);b=address(b);
    if(a===b||!allowed.has(a)||!allowed.has(b))throw Error('Distinct approved Uniswap V2 tokens required');
    return a.toLowerCase()<b.toLowerCase()?[a,b]:[b,a];
  }
  async function discover({call,tokenA,tokenB}){
    if(typeof call!=='function')throw Error('Pinned Uniswap V2 call required');
    const [token0,token1]=pair(tokenA,tokenB);
    const params=Object.freeze({token0,token1,factory:UNISWAP_V2_FACTORY});
    const base={id:ID+'-pair',label:LABEL,params};
    try{
      const data=factoryAbi.encodeFunctionData('getPair',[token0,token1]);
      const [rawAddress]=decodeExact(factoryAbi,'getPair',await call(UNISWAP_V2_FACTORY,data),1);
      if(rawAddress===ZeroAddress)return [Object.freeze({...base,status:'unavailable',poolAddress:null,reason:'not_registered_at_block'})];
      const poolAddress=address(rawAddress);
      if(allowed.has(poolAddress)||poolAddress===UNISWAP_V2_FACTORY||poolAddress===UNISWAP_V2_ROUTER)throw Error('Invalid pool identity');
      const pool=Object.freeze({...base,status:'registered',poolAddress});
      registered.set(pool,Object.freeze({call,token0,token1,poolAddress}));
      return [pool];
    }catch{
      return [Object.freeze({...base,status:'unavailable',poolAddress:null,reason:'discovery_unavailable'})];
    }
  }
  async function quote({call,pool,tokenIn,tokenOut,amountIn}){
    const observed=pool&&registered.get(pool);
    if(typeof call!=='function'||!observed||observed.call!==call)throw Error('Uniswap V2 pool not registered in this pinned discovery');
    const [token0,token1]=pair(tokenIn,tokenOut);
    if(token0!==observed.token0||token1!==observed.token1)throw Error('Uniswap V2 quote pair mismatch');
    if(typeof amountIn!=='bigint'||amountIn<=0n||amountIn>U256)throw Error('Invalid Uniswap V2 input amount');
    const data=routerAbi.encodeFunctionData('getAmountsOut',[amountIn,[address(tokenIn),address(tokenOut)]]);
    // ABI response for exactly two uint256 elements: offset, length, input, output.
    const [amounts]=decodeExact(routerAbi,'getAmountsOut',await call(UNISWAP_V2_ROUTER,data),4);
    if(amounts.length!==2||amounts[0]!==amountIn||amounts[1]<=0n)throw Error('No complete usable Uniswap V2 quote');
    return amounts[1];
  }
  return Object.freeze({id:ID,label:LABEL,discover,quote});
}

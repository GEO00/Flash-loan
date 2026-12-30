import { Interface, getAddress } from 'ethers';

// Scope: Aerodrome's *initial* Slipstream Base deployment only, not newer
// factory generations or arbitrary pool paths. Official deployment and ABI:
// https://github.com/aerodrome-finance/slipstream#initial-deployment
// https://github.com/aerodrome-finance/slipstream/blob/main/contracts/core/CLFactory.sol
// https://github.com/aerodrome-finance/slipstream/blob/main/contracts/periphery/interfaces/IQuoterV2.sol
export const SLIPSTREAM_FACTORY = '0x5e7BB104d84c7CB9B682AaC2F3d509f5F406809A';
export const SLIPSTREAM_QUOTER = '0x254cF9E1E6e233aa1AC962CB9B05b2cfeAaE15b0';
export const SLIPSTREAM_TICK_SPACINGS = Object.freeze([1,50,100,200,2000]);
const ZERO_ADDRESS='0x'+'0'.repeat(40);
const ADDRESS=/^0x[0-9a-f]{40}$/i;
const HEX=/^0x[0-9a-f]+$/i;
const MAX_INT256=(1n<<255n)-1n;
const factoryAbi=new Interface(['function getPool(address tokenA,address tokenB,int24 tickSpacing) view returns(address)']);
// Slipstream identifies pools by signed tick spacing, not the Uniswap V3 uint24 fee.
const quoterAbi=new Interface(['function quoteExactInputSingle((address tokenIn,address tokenOut,uint256 amountIn,int24 tickSpacing,uint160 sqrtPriceLimitX96)) returns(uint256 amountOut,uint160 sqrtPriceX96After,uint32 initializedTicksCrossed,uint256 gasEstimate)']);
const ID='aerodrome-slipstream-v1';
const LABEL='Aerodrome Slipstream V1';
// The zero-limit quote uses MIN_SQRT_RATIO+1 / MAX_SQRT_RATIO-1; a price
// limit hit can leave input unconsumed. Reject either boundary (and malformed
// out-of-range values), rather than treating such an output as a complete quote.
// https://github.com/aerodrome-finance/slipstream/blob/main/contracts/periphery/lens/QuoterV2.sol
// https://github.com/aerodrome-finance/slipstream/blob/main/contracts/core/libraries/TickMath.sol
const LOWER=4295128739n+1n;
const UPPER=1461446703485210103287273052203988822378723970342n-1n;

// The root owns the allowable token registry and exact block-pinned caller.
// A private binding prevents forged/reused descriptors or cross-pair/caller
// quotes without adding an extra network read for every leg.
const registrations=new WeakMap();

function address(value) {
  if(typeof value!=='string'||!ADDRESS.test(value))throw Error('Invalid Slipstream address');
  const result=getAddress(value);
  if(result===ZERO_ADDRESS)throw Error('Zero Slipstream address');
  return result;
}
function pair(a,b) {
  const first=address(a),second=address(b);
  if(first===second)throw Error('Identical Slipstream pair assets');
  return first.toLowerCase()<second.toLowerCase()?[first,second]:[second,first];
}
function descriptorId(spacing){return `${ID}-${spacing}`;}
function decodeExact(abi,name,raw,bytes) {
  if(typeof raw!=='string'||!HEX.test(raw)||raw.length!==2+2*bytes)throw Error('Malformed Slipstream response');
  const result=abi.decodeFunctionResult(name,raw);
  if(abi.encodeFunctionResult(name,result).toLowerCase()!==raw.toLowerCase())throw Error('Noncanonical Slipstream response');
  return result;
}

async function discover({call,tokenA,tokenB}) {
  if(typeof call!=='function')throw Error('Missing pinned Slipstream call');
  const [token0,token1]=pair(tokenA,tokenB);
  const pools=[];
  for(const tickSpacing of SLIPSTREAM_TICK_SPACINGS) {
    const params=Object.freeze({tickSpacing,token0,token1,factory:SLIPSTREAM_FACTORY});
    const base={id:descriptorId(tickSpacing),label:`${LABEL} · tick ${tickSpacing}`,params};
    try {
      const data=factoryAbi.encodeFunctionData('getPool',[token0,token1,tickSpacing]);
      const [poolAddress]=decodeExact(factoryAbi,'getPool',await call(SLIPSTREAM_FACTORY,data),32);
      if(poolAddress===ZERO_ADDRESS)pools.push({...base,poolAddress:null,status:'unavailable',reason:'not_registered_at_block'});
      else pools.push({...base,poolAddress:address(poolAddress),status:'registered'});
    }catch {
      pools.push({...base,poolAddress:null,status:'unavailable',reason:'discovery_unavailable'});
    }
  }
  for(const pool of pools) {
    if(pool.status!=='registered')continue;
    if(pools.filter(p=>p.poolAddress===pool.poolAddress).length>1) {
      pool.status='unavailable';
      pool.reason='inconsistent_factory_response';
      continue;
    }
    // Bind to exact discovery object, read function and immutable pair/tier.
    registrations.set(pool,Object.freeze({call,id:pool.id,poolAddress:pool.poolAddress,...pool.params}));
  }
  return pools;
}

async function quote({call,pool,tokenIn,tokenOut,amountIn}) {
  if(typeof call!=='function'||!pool||typeof pool!=='object')throw Error('Invalid Slipstream quote context');
  const observed=registrations.get(pool);
  if(!observed||observed.call!==call||pool.status!=='registered'||pool.id!==observed.id||
      !pool.params||pool.params.tickSpacing!==observed.tickSpacing||pool.params.factory!==observed.factory||
      pool.params.token0!==observed.token0||pool.params.token1!==observed.token1||
      address(pool.poolAddress)!==observed.poolAddress||!SLIPSTREAM_TICK_SPACINGS.includes(observed.tickSpacing)) {
    throw Error('Slipstream pool was not registered in this pinned discovery');
  }
  const [token0,token1]=pair(tokenIn,tokenOut);
  if(token0!==observed.token0||token1!==observed.token1)throw Error('Slipstream quote pair mismatch');
  if(typeof amountIn!=='bigint'||amountIn<=0n||amountIn>MAX_INT256)throw Error('Invalid Slipstream input amount');
  const data=quoterAbi.encodeFunctionData('quoteExactInputSingle',[[address(tokenIn),address(tokenOut),amountIn,observed.tickSpacing,0]]);
  const [output,sqrtPriceAfter]=decodeExact(quoterAbi,'quoteExactInputSingle',await call(SLIPSTREAM_QUOTER,data),128);
  if(output<=0n||sqrtPriceAfter<=LOWER||sqrtPriceAfter>=UPPER)throw Error('No complete usable Slipstream quote');
  // Ignore Quoter gasEstimate: it is not a flash-loan transaction cost.
  return output;
}

export const slipstreamVenue=Object.freeze({id:ID,label:LABEL,discover,quote});

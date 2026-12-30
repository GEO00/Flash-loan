import {Interface,getAddress,ZeroAddress} from 'ethers';
import {BASE} from '../scanner.mjs';

// Official deployment and interfaces:
// https://developers.uniswap.org/docs/protocols/v3/deployments/v3-base-deployments
// https://github.com/Uniswap/v3-periphery/blob/main/contracts/interfaces/IQuoterV2.sol
// https://github.com/aerodrome-finance/contracts/blob/main/README.md
// https://github.com/aerodrome-finance/contracts/blob/main/contracts/interfaces/factories/IPoolFactory.sol
// https://github.com/aerodrome-finance/contracts/blob/main/contracts/interfaces/IRouter.sol
const UNI_FACTORY='0x33128a8fC17869897dcE68Ed026d694621f6FDfD';
const TIERS=[100,500,3000,10000];
const MIN_SQRT=4295128739n, MAX_SQRT=1461446703485210103287273052203988822378723970342n;
const U256=(1n<<256n)-1n,MAX_SIGNED_256=(1n<<255n)-1n;
const uniFac=new Interface(['function getPool(address,address,uint24) view returns(address)']);
const aeroFac=new Interface(['function getPool(address,address,bool) view returns(address)']);
const uq=new Interface(['function quoteExactInputSingle((address tokenIn,address tokenOut,uint256 amountIn,uint24 fee,uint160 sqrtPriceLimitX96)) returns(uint256 amountOut,uint160 sqrtPriceX96After,uint32 initializedTicksCrossed,uint256 gasEstimate)']);
const aq=new Interface(['function getAmountsOut(uint256 amountIn,(address from,address to,bool stable,address factory)[] routes) view returns(uint256[] amounts)']);
function address(value){const a=getAddress(value);if(a===ZeroAddress)throw Error('Zero token');return a;}
function pair(a,b){a=address(a);b=address(b);if(a===b)throw Error('Distinct tokens required');return [a,b].sort((x,y)=>x.toLowerCase().localeCompare(y.toLowerCase()));}
function decode(abi,fn,raw,words){
  if(typeof raw!=='string'||!/^0x[0-9a-f]+$/i.test(raw)||raw.length!==2+64*words)throw Error('Malformed contract response');
  const value=abi.decodeFunctionResult(fn,raw);
  if(abi.encodeFunctionResult(fn,value).toLowerCase()!==raw.toLowerCase())throw Error('Noncanonical contract response');
  return value;
}
function makeVenue({id,label,settings,factory,factoryAbi,settingLabel,settingKey,quoter,quoteAbi,quoteFn,quoteArgs,quoteResult,discoveryCallLimits,maxInput=U256}){
  const registered=new WeakMap();
  return Object.freeze({
    id,label,discoveryCallLimits,
    async discover({call,tokenA,tokenB}){
      if(typeof call!=='function')throw Error('Pinned call required');
      const [token0,token1]=pair(tokenA,tokenB);
      const records=[];
      for(const setting of settings){
        let poolAddress=null,status='unavailable',reason='not_registered_at_block';
        try{
          const raw=await call(factory,factoryAbi.encodeFunctionData('getPool',[token0,token1,setting]));
          const [a]=decode(factoryAbi,'getPool',raw,1);
          if(a!==ZeroAddress){poolAddress=a;status='registered';reason=undefined;}
        }catch{reason='discovery_unavailable';}
        records.push({id:id+'-'+String(setting),label:label+' · '+settingLabel(setting),poolAddress,status,
          ...(reason?{reason}:{}),params:Object.freeze({[settingKey]:setting,token0,token1,factory})});
      }
      for(const p of records){
        if(p.poolAddress&&records.filter(q=>q.poolAddress&&q.poolAddress.toLowerCase()===p.poolAddress.toLowerCase()).length>1){
          p.status='unavailable';p.reason='duplicate_factory_pool';
        }
        Object.freeze(p);
        if(p.status==='registered')registered.set(p,{call,token0,token1});
      }
      return records;
    },
    async quote({call,pool,tokenIn,tokenOut,amountIn}){
      const binding=registered.get(pool);
      const [x,y]=pair(tokenIn,tokenOut);
      if(!binding||binding.call!==call||binding.token0!==x||binding.token1!==y||typeof amountIn!=='bigint'||amountIn<=0n||amountIn>maxInput)throw Error('Unverified pool or amount');
      const args=quoteArgs({tokenIn:address(tokenIn),tokenOut:address(tokenOut),amountIn,setting:pool.params[settingKey]});
      const raw=await call(quoter,quoteAbi.encodeFunctionData(quoteFn,args));
      return quoteResult(decode(quoteAbi,quoteFn,raw,4),amountIn);
    }
  });
}
export const uniswapVenue=makeVenue({
  id:'uniswap-v3',label:'Uniswap V3',settings:TIERS,factory:UNI_FACTORY,factoryAbi:uniFac,
  settingKey:'fee',settingLabel:v=>v/10000+'%',quoter:BASE.uniswapQuoter,quoteAbi:uq,
  quoteFn:'quoteExactInputSingle',discoveryCallLimits:4,maxInput:MAX_SIGNED_256,
  quoteArgs:({tokenIn,tokenOut,amountIn,setting})=>[[tokenIn,tokenOut,amountIn,setting,0]],
  quoteResult:([out,price])=>{if(out<=0n||price<=MIN_SQRT+1n||price>=MAX_SQRT-1n)throw Error('No complete usable quote');return out;}
});
export const aerodromeVenue=makeVenue({
  id:'aerodrome-classic',label:'Aerodrome classic',settings:[false,true],factory:BASE.aerodromeFactory,factoryAbi:aeroFac,
  settingKey:'stable',settingLabel:v=>v?'stable':'volatile',quoter:BASE.aerodromeRouter,quoteAbi:aq,
  quoteFn:'getAmountsOut',discoveryCallLimits:2,
  quoteArgs:({tokenIn,tokenOut,amountIn,setting})=>[amountIn,[[tokenIn,tokenOut,setting,BASE.aerodromeFactory]]],
  quoteResult:([amounts],input)=>{if(amounts.length!==2||amounts[0]!==input||amounts[1]<=0n)throw Error('No complete usable quote');return amounts[1];}
});

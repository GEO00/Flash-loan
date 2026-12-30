// Read-only SushiSwap V3 adapter for Base mainnet. The caller supplies a
// block-pinned eth_call transport; this module does not create a provider or signer.
// Address/fee provenance: monitor/venues/SUSHI_SOURCES.md.
import { AbiCoder, Interface, ZeroAddress, getAddress, getCreate2Address, keccak256 } from 'ethers';

export const SUSHI_BASE = Object.freeze({
  factory: '0xc35dadb65012ec5796536bd9864ed8773abc74c4',
  quoterV2: '0xb1e835dc2785b52265711e17fccb0fd018226a6e',
  initCodeHash: '0xe34f199b19b2b4f47f68442619d555527d244f78a3297ea89325f843f87b8b54',
});
const feeTiers = Object.freeze([100, 500, 3000, 10000]);
const feeLabels = Object.freeze({100:'0.01%', 500:'0.05%', 3000:'0.3%', 10000:'1%'});
const factoryAbi = new Interface([
  'function getPool(address tokenA,address tokenB,uint24 fee) view returns (address pool)',
]);
const quoterAbi = new Interface([
  'function factory() view returns (address)',
  'function quoteExactInputSingle((address tokenIn,address tokenOut,uint256 amountIn,uint24 fee,uint160 sqrtPriceLimitX96) params) returns (uint256 amountOut,uint160 sqrtPriceX96After,uint32 initializedTicksCrossed,uint256 gasEstimate)',
]);
const MAX_INT256 = (1n << 255n) - 1n;
// The default exact-input call (limit=0) permits movement up to these limits.
// At a limit the returned output can be for less than the requested input.
const LOW_PRICE_LIMIT = 4295128740n;
const HIGH_PRICE_LIMIT = 1461446703485210103287273052203988822378723970341n;

function address(value) {
  if (typeof value !== 'string' || !/^0x[0-9a-fA-F]{40}$/.test(value)) {
    throw new Error('Expected an EVM address');
  }
  return getAddress(value).toLowerCase();
}

function pair(a,b) {
  const tokens = [address(a), address(b)].sort();
  if (tokens[0] === ZeroAddress || tokens[0] === tokens[1]) throw new Error('Invalid token pair');
  return tokens;
}

function computedPool(token0,token1,fee) {
  const salt = keccak256(AbiCoder.defaultAbiCoder().encode(
    ['address','address','uint24'],[token0,token1,fee],
  ));
  return getCreate2Address(SUSHI_BASE.factory,salt,SUSHI_BASE.initCodeHash).toLowerCase();
}

function result(abi,name,raw,words) {
  // The ethers decoder alone may accept noncanonical padding/trailing data.
  if (typeof raw !== 'string' || !/^0x[0-9a-fA-F]+$/.test(raw) || raw.length !== 2+64*words) {
    throw new Error('Malformed Sushi V3 ABI response');
  }
  const decoded = abi.decodeFunctionResult(name,raw);
  if (abi.encodeFunctionResult(name,decoded).toLowerCase() !== raw.toLowerCase()) {
    throw new Error('Noncanonical Sushi V3 ABI response');
  }
  return decoded;
}

const poolId = fee => `sushi-v3-${fee}`;
const description = (fee,token0,token1) => ({
  id: poolId(fee),
  label: `SushiSwap V3 · ${feeLabels[fee]}`,
  params: {fee,token0,token1},
});

function unavailable(desc,reason) {
  return {...desc,poolAddress:null,status:'unavailable',reason};
}

async function discover({call,tokenA,tokenB}) {
  if (typeof call !== 'function') throw new Error('Read-only caller required');
  const [token0,token1] = pair(tokenA,tokenB);
  const candidates = feeTiers.map(fee=>description(fee,token0,token1));
  // Confirm the vendor-documented quoter is actually bound to the documented
  // factory at the caller's pinned block, once before any tier is registered.
  try {
    const raw = await call(SUSHI_BASE.quoterV2,quoterAbi.encodeFunctionData('factory'));
    const [boundFactory] = result(quoterAbi,'factory',raw,1);
    if (address(boundFactory) !== SUSHI_BASE.factory) throw new Error('Factory mismatch');
  } catch {
    return candidates.map(desc=>unavailable(desc,'Sushi V3 quoter factory unavailable or mismatched'));
  }

  // Always exactly four tiers, deterministic order, no retry/fallback.
  const pools = [];
  for (const desc of candidates) {
    const fee = desc.params.fee;
    try {
      const data = factoryAbi.encodeFunctionData('getPool',[token0,token1,fee]);
      const [found] = result(factoryAbi,'getPool',await call(SUSHI_BASE.factory,data),1);
      const poolAddress = address(found);
      if (poolAddress === ZeroAddress) {
        pools.push(unavailable(desc,'No registered pool at this fee tier'));
      } else if (poolAddress !== computedPool(token0,token1,fee)) {
        pools.push(unavailable(desc,'Factory result does not match documented pool derivation'));
      } else {
        pools.push({...desc,poolAddress,status:'registered'});
      }
    } catch {
      pools.push(unavailable(desc,'Sushi V3 pool lookup failed or returned malformed data'));
    }
  }
  return pools;
}

async function quote({call,pool,tokenIn,tokenOut,amountIn}) {
  if (typeof call !== 'function') throw new Error('Read-only caller required');
  if (typeof amountIn !== 'bigint' || amountIn <= 0n || amountIn > MAX_INT256) {
    throw new Error('Invalid exact-input amount');
  }
  const [token0,token1] = pair(tokenIn,tokenOut);
  const fee = pool?.params?.fee;
  if (pool?.status !== 'registered' || !feeTiers.includes(fee) || pool.id !== poolId(fee) ||
      pool.params.token0 !== token0 || pool.params.token1 !== token1 ||
      address(pool.poolAddress) !== computedPool(token0,token1,fee)) {
    throw new Error('Pool does not match registered Sushi V3 pair and fee');
  }
  const data = quoterAbi.encodeFunctionData('quoteExactInputSingle',[
    [address(tokenIn), address(tokenOut),amountIn,fee,0n],
  ]);
  const [amountOut,sqrtPriceX96After,,gasEstimate] =
    result(quoterAbi,'quoteExactInputSingle',await call(SUSHI_BASE.quoterV2,data),4);
  if (amountOut <= 0n || amountOut > MAX_INT256 || gasEstimate <= 0n) {
    throw new Error('No usable Sushi V3 exact-input quote');
  }
  // Fail closed when the reported price is at/beyond either default limit:
  // QuoterV2's response does not report the amount actually consumed.
  if (sqrtPriceX96After <= LOW_PRICE_LIMIT || sqrtPriceX96After >= HIGH_PRICE_LIMIT) {
    throw new Error('Sushi V3 quote reached a price limit; full input not evidenced');
  }
  return amountOut;
}

export const sushiVenue = Object.freeze({id:'sushi-v3',label:'SushiSwap V3',discover,quote});

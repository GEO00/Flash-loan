import { Interface, getAddress, ZeroAddress } from 'ethers';

// Base mainnet deployment table and protocol-source ABI, not inferred from
// legacy scripts or another chain. No dynamic routers or targets.
// https://developer.pancakeswap.finance/contracts/v3/addresses
// https://github.com/pancakeswap/pancake-v3-contracts/blob/main/projects/v3-core/contracts/PancakeV3Factory.sol
// https://github.com/pancakeswap/pancake-v3-contracts/blob/main/projects/v3-periphery/contracts/interfaces/IQuoterV2.sol
// https://github.com/pancakeswap/pancake-v3-contracts/blob/main/projects/v3-periphery/contracts/lens/QuoterV2.sol
// https://github.com/pancakeswap/pancake-v3-contracts/blob/main/projects/v3-core/contracts/libraries/TickMath.sol
// https://github.com/pancakeswap/pancake-v3-contracts/blob/main/projects/v3-core/contracts/PancakeV3Pool.sol
export const PANCAKE_BASE = Object.freeze({
  factory: '0x0BFbCF9fa4f9C56B0F40a671Ad40E0805A091865',
  quoter: '0xB048Bbc1Ee6b733FFfCFb9e9CeF7375518e25997',
});

// These are the four constructor-enabled tiers in the canonical factory.
// Other (potentially later-enabled) fees are deliberately not discovered.
const TIERS = Object.freeze([
  Object.freeze({ fee: 100, percent: '0.01%' }),
  Object.freeze({ fee: 500, percent: '0.05%' }),
  Object.freeze({ fee: 2500, percent: '0.25%' }),
  Object.freeze({ fee: 10000, percent: '1%' }),
]);

const factory = new Interface([
  'function getPool(address tokenA,address tokenB,uint24 fee) view returns (address pool)',
]);
const quoter = new Interface([
  'function quoteExactInputSingle((address tokenIn,address tokenOut,uint256 amountIn,uint24 fee,uint160 sqrtPriceLimitX96) params) returns (uint256 amountOut,uint160 sqrtPriceX96After,uint32 initializedTicksCrossed,uint256 gasEstimate)',
]);

const venueId = 'pancakeswap-v3';
const idFor = fee => `${venueId}-${fee}`;
const labelFor = tier => `PancakeSwap V3 · ${tier.percent}`;
const maxSigned256 = (1n << 255n) - 1n; // protocol quoter casts amountIn to int256
// QuoterV2 default (zero) price limit: MIN_SQRT_RATIO+1 for token0→token1,
// MAX_SQRT_RATIO-1 for token1→token0. PancakeV3Pool's swap loop can stop
// at that limit with amountSpecifiedRemaining != 0; the quoter's return
// does not disclose consumed input. Fail closed at either extreme.
const minClamp = 4295128740n;
const maxClamp = 1461446703485210103287273052203988822378723970341n;
// Only the exact descriptor returned by this adapter, with the same
// pinned call closure and unchanged fields, is quotable. A copied or
// fabricated "registered" descriptor is not discovery evidence.
const registeredRecords = new WeakMap();

function address(value) {
  if (typeof value !== 'string' || !/^0x[0-9a-fA-F]{40}$/.test(value)) {
    throw new Error('Invalid PancakeSwap address');
  }
  return getAddress(value);
}

function pair(tokenA, tokenB) {
  const a = address(tokenA);
  const b = address(tokenB);
  if (a === ZeroAddress || b === ZeroAddress || a === b) throw new Error('Invalid PancakeSwap pair');
  return a.toLowerCase() < b.toLowerCase() ? [a, b] : [b, a];
}

// Ethers' decoding can accept trailing data or non-zero padding for some
// narrow integer fields. Require exact length and byte-for-byte re-encoding.
function canonicalResult(iface, name, raw, words) {
  if (typeof raw !== 'string' || !/^0x[0-9a-fA-F]+$/.test(raw) || raw.length !== 2 + 64 * words) {
    throw new Error('Malformed PancakeSwap ABI response');
  }
  const values = Array.from(iface.decodeFunctionResult(name, raw));
  if (iface.encodeFunctionResult(name, values).toLowerCase() !== raw.toLowerCase()) {
    throw new Error('Non-canonical PancakeSwap ABI response');
  }
  return values;
}

function validPool(poolAddress, token0, token1) {
  return poolAddress !== ZeroAddress && poolAddress !== token0 && poolAddress !== token1 &&
    poolAddress !== PANCAKE_BASE.factory && poolAddress !== PANCAKE_BASE.quoter;
}

function unavailable(record, reason) {
  return { ...record, poolAddress: null, status: 'unavailable', reason };
}

async function discover({ call, tokenA, tokenB }) {
  if (typeof call !== 'function') throw new Error('PancakeSwap pinned call is required');
  const [token0, token1] = pair(tokenA, tokenB);
  const records = [];
  // Exactly one attempted registry call per documented tier; no retries,
  // secondary discovery method, liquidity claim or data-dependent RPC target.
  for (const tier of TIERS) {
    const record = { id: idFor(tier.fee), label: labelFor(tier), params: { fee: tier.fee, token0, token1 } };
    try {
      const raw = await call(PANCAKE_BASE.factory, factory.encodeFunctionData('getPool', [token0, token1, tier.fee]));
      const [returned] = canonicalResult(factory, 'getPool', raw, 1);
      const poolAddress = address(returned);
      if (poolAddress === ZeroAddress) records.push(unavailable(record, 'Factory returned zero address (no registered pool)'));
      else if (!validPool(poolAddress, token0, token1)) records.push(unavailable(record, 'Unexpected factory pool identity'));
      else records.push({ ...record, poolAddress, status: 'registered' });
    } catch {
      records.push(unavailable(record, 'Factory query failed or returned malformed data'));
    }
  }
  // A Pancake V3 pool has a single fee parameter. Contradictory duplicate
  // addresses across fee tiers are not eligible candidates.
  const counts = new Map();
  for (const record of records) {
    if (record.status === 'registered') {
      counts.set(record.poolAddress, (counts.get(record.poolAddress) ?? 0) + 1);
    }
  }
  const result = records.map(record => counts.get(record.poolAddress) > 1
    ? unavailable(record, 'Factory returned the same pool for different fee tiers')
    : record);
  for (const record of result) {
    if (record.status === 'registered') {
      registeredRecords.set(record, { call, poolAddress: record.poolAddress,
        id: record.id, label: record.label, fee: record.params.fee,
        token0, token1 });
    }
  }
  return result;
}

async function quote({ call, pool, tokenIn, tokenOut, amountIn }) {
  if (typeof call !== 'function') throw new Error('PancakeSwap pinned call is required');
  const [token0, token1] = pair(tokenIn, tokenOut);
  if (typeof amountIn !== 'bigint' || amountIn <= 0n || amountIn > maxSigned256) {
    throw new Error('Invalid PancakeSwap input amount');
  }
  const fee = pool?.params?.fee;
  const tier = TIERS.find(t => t.fee === fee);
  if (pool?.status !== 'registered' || !tier || pool.id !== idFor(fee) ||
      pool.params.token0 !== token0 || pool.params.token1 !== token1 ||
      !validPool(address(pool.poolAddress), token0, token1)) {
    throw new Error('PancakeSwap pool is unavailable or does not match selected pair/tier');
  }
  const discovered = registeredRecords.get(pool);
  if (!discovered || discovered.call !== call || discovered.poolAddress !== pool.poolAddress ||
      discovered.id !== pool.id || discovered.label !== pool.label || discovered.fee !== fee ||
      discovered.token0 !== token0 || discovered.token1 !== token1) {
    throw new Error('PancakeSwap pool was not discovered by this pinned call or its registered fields changed');
  }
  const inputToken = address(tokenIn);
  const data = quoter.encodeFunctionData('quoteExactInputSingle', [[inputToken, address(tokenOut), amountIn, fee, 0n]]);
  // Non-view ABI is intentionally invoked only via the caller's pinned eth_call.
  const raw = await call(PANCAKE_BASE.quoter, data);
  const [amountOut, sqrtPriceAfter, , gasEstimate] = canonicalResult(quoter, 'quoteExactInputSingle', raw, 4);
  if (amountOut <= 0n || sqrtPriceAfter <= 0n || gasEstimate <= 0n) {
    throw new Error('No usable PancakeSwap quote');
  }
  const zeroForOne = inputToken === token0;
  if ((zeroForOne && sqrtPriceAfter <= minClamp) || (!zeroForOne && sqrtPriceAfter >= maxClamp)) {
    throw new Error('PancakeSwap quote reached the default price limit; full input cannot be confirmed');
  }
  if (sqrtPriceAfter <= minClamp || sqrtPriceAfter >= maxClamp) {
    throw new Error('PancakeSwap quote price outside admissible interior');
  }
  return amountOut;
}

export const pancakeVenue = Object.freeze({
  id: venueId,
  label: 'PancakeSwap V3',
  discover,
  quote,
});

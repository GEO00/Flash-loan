/**
 * Bounded, fixed-address, read-only USDC flash-loan observations on Aave V3 Base.
 * Caller MUST supply an eth_call function pinned to a verified chain and block;
 * caller owns the block timestamp/hash before/after integrity checks. No wallet,
 * lending request, signer, execution simulation, or public transaction.
 *
 * Official address book:
 * https://github.com/aave-dao/aave-address-book/blob/main/src/AaveV3Base.sol
 * ABIs:
 * https://github.com/aave-dao/aave-v3-origin/blob/main/src/contracts/interfaces/IPool.sol
 * https://github.com/aave-dao/aave-v3-origin/blob/main/src/contracts/helpers/AaveProtocolDataProvider.sol
 * Current simple-flashloan validation and transfers:
 * https://github.com/aave-dao/aave-v3-origin/blob/main/src/contracts/protocol/libraries/logic/ValidationLogic.sol
 * https://github.com/aave-dao/aave-v3-origin/blob/main/src/contracts/protocol/libraries/logic/FlashLoanLogic.sol
 */
import { Interface } from 'ethers';

const BASE_AAVE = Object.freeze({
  pool:'0xA238Dd80C259a72e81d7e4664a9801593F98d1c5',
  dataProvider:'0x0F43731EB8d45A581f4a36DD74F5f358bc90C73A',
  usdc:'0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913',
  aUsdc:'0x4e65fE4DbA92790696d040ac24Aa414708F5c0AB'
});
const ABI=new Interface([
  'function FLASHLOAN_PREMIUM_TOTAL() view returns (uint128)',
  'function POOL() view returns (address)',
  'function getFlashLoanEnabled(address asset) view returns (bool)',
  'function getPaused(address asset) view returns (bool)',
  'function getReserveConfigurationData(address asset) view returns (uint256 decimals,uint256 ltv,uint256 liquidationThreshold,uint256 liquidationBonus,uint256 reserveFactor,bool usageAsCollateralEnabled,bool borrowingEnabled,bool stableBorrowRateEnabled,bool isActive,bool isFrozen)',
  'function getReserveTokensAddresses(address asset) view returns (address aTokenAddress,address stableDebtTokenAddress,address variableDebtTokenAddress)',
  'function getVirtualUnderlyingBalance(address asset) view returns (uint128)',
  'function decimals() view returns (uint8)',
  'function balanceOf(address account) view returns (uint256)',
  'function totalSupply() view returns (uint256)'
]);
const sameAddress=(a,b)=>typeof a==='string' && /^0x[0-9a-f]{40}$/i.test(a) && a.toLowerCase()===b.toLowerCase();
const renderUnits=(v)=>v===null?null:v.toString();
const min=(xs)=>xs.reduce((a,b)=>a<b?a:b);
/** Exact static words only (reject truncated, padded, and ABI-invalid results).
 * Ethers can decode malformed bool/uintN values permissively; re-encoding
 * rejects any noncanonical value instead of treating malformed data as zero/true.
 */
async function strictRead(call,to,method,args,words,unavailable){
  try {
    const raw=await call(to,ABI.encodeFunctionData(method,args));
    if(typeof raw!=='string'||raw.length!==2+64*words||!/^0x[0-9a-f]+$/i.test(raw))throw Error('Malformed response');
    const decoded=ABI.decodeFunctionResult(method,raw);
    if(ABI.encodeFunctionResult(method,decoded).toLowerCase()!==raw.toLowerCase())throw Error('Noncanonical ABI');
    return decoded;
  } catch {
    unavailable.push(method);
    return null;
  }
}
async function readFirst(call,to,method,args,unavailable){
  const out=await strictRead(call,to,method,args,1,unavailable);
  return out===null?null:out[0];
}

/**
 * @param {{call:(to:string,data:string)=>Promise<string>,asset:string}} opts
 * @returns JSON-safe observations.
 * "supported" is a screening flag only: false = observed blocking condition,
 * true = required known reserve conditions and a positive reference cap,
 * null = incomplete information; none certify a requested loan or route.
 * The cap is min(virtual reserve balance, actual underlying held by aUSDC,
 * aUSDC total supply). It is a same-block upper reference, not an executable
 * loan quote. No fallback to zero when an ABI or read is unavailable.
 * At most ten sequential fixed eth_call reads, no retries/unbounded enumeration.
 */
export async function observeLoanAvailability({call,asset}={}){
  if(typeof call!=='function')throw Error('Pinned read-only call function required');
  if(!sameAddress(asset,BASE_AAVE.usdc))throw Error('Only Base native USDC loan observation supported');
  const unavailable=[];
  let fee=await readFirst(call,BASE_AAVE.pool,'FLASHLOAN_PREMIUM_TOTAL',[],unavailable);
  // Keep compatibility with scanner fee assumption bound, rather than accept nonsense.
  if(fee!==null&&fee>1000n){unavailable.push('FLASHLOAN_PREMIUM_TOTAL_outside_supported_range');fee=null;}
  const providerPool=await readFirst(call,BASE_AAVE.dataProvider,'POOL',[],unavailable);
  const providerPoolVerified=providerPool===null?null:sameAddress(providerPool,BASE_AAVE.pool);
  let flashLoanEnabled=null, paused=null, active=null, frozen=null;
  let reserveDecimals=null, tokenDecimals=null, aTokenVerified=null, aTokenAddress=null;
  let virtualBalance=null, underlyingBalance=null, aTokenSupply=null;
  if(providerPoolVerified===true){
    flashLoanEnabled=await readFirst(call,BASE_AAVE.dataProvider,'getFlashLoanEnabled',[BASE_AAVE.usdc],unavailable);
    paused=await readFirst(call,BASE_AAVE.dataProvider,'getPaused',[BASE_AAVE.usdc],unavailable);
    const config=await strictRead(call,BASE_AAVE.dataProvider,'getReserveConfigurationData',[BASE_AAVE.usdc],10,unavailable);
    if(config!==null){
      reserveDecimals=config[0]===6n?6:null;
      if(reserveDecimals===null)unavailable.push('reserve_decimals_mismatch');
      active=config[8];
      // Retained as observation; frozen alone is not a current simple-loan blocker.
      frozen=config[9];
    }
    const addresses=await strictRead(call,BASE_AAVE.dataProvider,'getReserveTokensAddresses',[BASE_AAVE.usdc],3,unavailable);
    if(addresses!==null){
      aTokenAddress=addresses[0];
      aTokenVerified=sameAddress(aTokenAddress,BASE_AAVE.aUsdc);
    }
    tokenDecimals=await readFirst(call,BASE_AAVE.usdc,'decimals',[],unavailable);
    if(tokenDecimals!==null&&tokenDecimals!==6n){unavailable.push('asset_decimals_mismatch');tokenDecimals=null;}
    // Read liquidity only after reserve identity and precision are verified.
    if(aTokenVerified===true&&reserveDecimals===6&&tokenDecimals===6n){
      virtualBalance=await readFirst(call,BASE_AAVE.pool,'getVirtualUnderlyingBalance',[BASE_AAVE.usdc],unavailable);
      underlyingBalance=await readFirst(call,BASE_AAVE.usdc,'balanceOf',[BASE_AAVE.aUsdc],unavailable);
      aTokenSupply=await readFirst(call,BASE_AAVE.aUsdc,'totalSupply',[],unavailable);
    }
  }
  const balances=[virtualBalance,underlyingBalance,aTokenSupply];
  const cap=balances.some(v=>v===null)?null:min(balances);
  const blockers=[];
  if(flashLoanEnabled===false)blockers.push('flash_loan_disabled');
  if(paused===true)blockers.push('reserve_paused');
  if(active===false)blockers.push('reserve_inactive');
  // Zero is an explicit blocker only after complete verified liquidity reads,
  // not a fallback for incomplete reads.
  if(cap===0n)blockers.push('zero_reference_liquidity');
  const complete=providerPoolVerified===true&&aTokenVerified===true&&reserveDecimals===6&&tokenDecimals===6n&&
    flashLoanEnabled!==null&&paused!==null&&active!==null&&cap!==null;
  const supported=blockers.length>0?false:complete?true:null;
  const status=blockers.length>0?'blocked':supported===true?'observed_supported':'unknown';
  return {
    provider:'Aave V3',asset:BASE_AAVE.usdc,assetDecimals:reserveDecimals===6&&tokenDecimals===6n?6:null,
    source:{
      chainId:8453,pool:BASE_AAVE.pool,dataProvider:BASE_AAVE.dataProvider,aToken:BASE_AAVE.aUsdc,
      blockBasis:'caller-pinned block; use enclosing verified block hash/timestamp',
      addressBook:'https://github.com/aave-dao/aave-address-book/blob/main/src/AaveV3Base.sol'
    },
    status,supported,feeBasisPoints:renderUnits(fee),feeReferenceStatus:fee===null?'unavailable':'observed',
    reserve:{providerPoolVerified,flashLoanEnabled,paused,active,frozen,aTokenVerified,aTokenAddress},
    liquidity:{
      virtualBalanceUnits:renderUnits(virtualBalance),
      underlyingBalanceUnits:renderUnits(underlyingBalance),
      aTokenTotalSupplyUnits:renderUnits(aTokenSupply),
      availableLiquidityUnits:renderUnits(cap),
      basis:cap===null?'unknown':'same-block minimum of virtual reserve balance, actual underlying balance of aUSDC, and aUSDC total supply'
    },
    availableLiquidityUnits:renderUnits(cap),
    blockers,unavailableReads:unavailable,
    limitations:'Observed reserve and liquidity references only. Supported does not guarantee a requested principal, flash-loan callback, repayment, route execution, future block state, effective premium, or net profit. No transaction simulated or sent.'
  };
}

// Fixed, historical read-only state observations for four hookless V4 keys.
// References (NOT independently matched to deployed source):
// https://github.com/Uniswap/v4-core/tree/e50237c43811bd9b526eff40f26772152a42daba
// https://github.com/Uniswap/v4-periphery/tree/1e1d8e9a8cc18ff82c88754e02f7740e83f11b73
// No quote, assumptions of usable depth, settlement, or executable eligibility.
import {AbiCoder, Interface, keccak256, toBeHex} from 'ethers';
import {sqrtPriceAtTick, tickAtSqrtPrice} from './v3-local-quote.mjs';

const ensure=(condition,reason)=>{if(!condition)throw Error(reason)};
const coder=AbiCoder.defaultAbiCoder();
export const V4_MANAGER='0x498581ff718922c3f8e6a244956af099b2652b2b';
export const V4_STATE_VIEW='0xa3c0c9b65bad0b08107aa264b0f3db444b867a71';
export const V4_TOKENS=Object.freeze({
  WETH:'0x4200000000000000000000000000000000000006',
  USDC:'0x833589fcd6edb6e08f4c7c32d4f71b54bda02913',
  cbBTC:'0xcbb7c0000ab88b473b1f5afd9ef808440eed33bf',
});
const zero='0x'+'0'.repeat(40);
const keyType=['address','address','uint24','int24','address'];
const fixedKey=(name,currency0,currency1,fee,tickSpacing,pinnedId)=>{
  const poolId=keccak256(coder.encode(keyType,[currency0,currency1,fee,tickSpacing,zero]));
  ensure(poolId===pinnedId,'v4_pool_id_mismatch');
  return Object.freeze({name,currency0,currency1,fee,tickSpacing,hooks:zero,poolId});
};
export const V4_KEYS=Object.freeze([
  fixedKey('WETH/USDC 100/1',V4_TOKENS.WETH,V4_TOKENS.USDC,100,1,'0xf97566d3f65c048c9fa568ac3346c7970fd8030e62eeb5c0bdf409fe17c7c511'),
  fixedKey('WETH/USDC 500/10',V4_TOKENS.WETH,V4_TOKENS.USDC,500,10,'0x90333bb05c258fe0dddb2840ef66f1a05165aa7dac6815d24e807cc6ebd943a0'),
  fixedKey('USDC/cbBTC 100/1',V4_TOKENS.USDC,V4_TOKENS.cbBTC,100,1,'0x4ca7dd5d68319a4b73b14d821d8ebd621c1c5cf6b2d40016d3e37240aa954fd2'),
  fixedKey('USDC/cbBTC 500/10',V4_TOKENS.USDC,V4_TOKENS.cbBTC,500,10,'0x12d76c5c8ec8edffd3c143995b0aa43fe44a6d71eb9113796272909e54b8e078')
]);
function approved(key){
  const record=V4_KEYS.find(k=>key&&Object.keys(k).every(f=>k[f]===key[f])&&Object.keys(k).length===Object.keys(key).length);
  ensure(record,'v4_key_out_of_scope');return record;
}
export const V4_STATE_ABI=new Interface([
  'function poolManager() view returns(address)',
  'function getSlot0(bytes32) view returns(uint160,int24,uint24,uint24)',
  'function getLiquidity(bytes32) view returns(uint128)',
  'function extsload(bytes32) view returns(bytes32)'
]);
export function v4StateCalls(key){
  const k=approved(key);
  // PoolManager pools mapping is slot six under the pinned source layout.
  const base=keccak256(coder.encode(['bytes32','uint256'],[k.poolId,6]));
  return [
    {label:'slot0',to:V4_STATE_VIEW,data:V4_STATE_ABI.encodeFunctionData('getSlot0',[k.poolId])},
    {label:'liquidity',to:V4_STATE_VIEW,data:V4_STATE_ABI.encodeFunctionData('getLiquidity',[k.poolId])},
    {label:'rawSlot0',to:V4_MANAGER,data:V4_STATE_ABI.encodeFunctionData('extsload',[base])},
    {label:'rawLiquidity',to:V4_MANAGER,data:V4_STATE_ABI.encodeFunctionData('extsload',[toBeHex(BigInt.asUintN(256,BigInt(base)+3n),32)])}
  ];
}
function strictAbi(functionName,raw,words){
  ensure(typeof raw==='string'&&new RegExp('^0x[0-9a-fA-F]{'+64*words+'}$').test(raw),'v4_abi_length_or_hex');
  const val=V4_STATE_ABI.decodeFunctionResult(functionName,raw);
  ensure(V4_STATE_ABI.encodeFunctionResult(functionName,val).toLowerCase()===raw.toLowerCase(),'v4_noncanonical_abi');
  return val;
}
export function decodeV4ManagerBinding(raw){
  const [binding]=strictAbi('poolManager',raw,1);
  ensure(binding.toLowerCase()===V4_MANAGER,'v4_manager_binding_mismatch');
  return binding.toLowerCase();
}
export function decodeV4IdentityState(key,responses){
  const k=approved(key);
  ensure(responses&&typeof responses==='object'&&Object.keys(responses).length===4&&['slot0','liquidity','rawSlot0','rawLiquidity'].every(x=>Object.hasOwn(responses,x)),'v4_response_scope');
  const [sqrt,tick,protocolFee,lpFee]=strictAbi('getSlot0',responses.slot0,4);
  const [liquidity]=strictAbi('getLiquidity',responses.liquidity,1);
  const [packedSlot]=strictAbi('extsload',responses.rawSlot0,1);
  const [packedLiq]=strictAbi('extsload',responses.rawLiquidity,1);
  const x=BigInt(packedSlot), l=BigInt(packedLiq);
  ensure(x>>232n===0n&&l>>128n===0n,'v4_nonzero_reserved_storage');
  const mask=(bits)=>(1n<<BigInt(bits))-1n;
  ensure(sqrt===(x&mask(160))&&tick===BigInt.asIntN(24,x>>160n)&&protocolFee===((x>>184n)&mask(24))&&lpFee===((x>>208n)&mask(24))&&liquidity===l,'v4_storage_view_mismatch');
  const feeZeroForOne=protocolFee&0xfffn,feeOneForZero=protocolFee>>12n;
  ensure(feeZeroForOne<=1000n&&feeOneForZero<=1000n,'v4_protocol_fee_out_of_range');
  if(sqrt===0n){
    // Absence/uninitialized semantics not independently proven: report literal zero only.
    ensure(x===0n&&liquidity===0n,'v4_inconsistent_zero_state');
  }else{
    ensure(lpFee===BigInt(k.fee),'v4_static_lp_fee_mismatch');
    ensure(tick>=-887272n&&tick<887272n,'v4_tick_out_of_range');
    const derived=tickAtSqrtPrice(sqrt);
    ensure(BigInt(derived)===tick||(BigInt(derived)===tick+1n&&derived%k.tickSpacing===0&&sqrtPriceAtTick(derived)===sqrt),'v4_tick_price_mismatch');
  }
  return {
    poolId:k.poolId,
    status:sqrt===0n?'zero-state-observation':'initialized-state-observation',
    sqrtPriceX96:String(sqrt),
    tick:Number(tick),
    protocolFeePacked:Number(protocolFee),
    protocolFeeZeroForOnePips:Number(feeZeroForOne),
    protocolFeeOneForZeroPips:Number(feeOneForZero),
    lpFeePips:Number(lpFee),
    liquidity:String(liquidity),
    rawSlot0:packedSlot.toLowerCase(),
    rawLiquidity:packedLiq.toLowerCase(),
    storageViewParity:true,
    mathematicalConsistency:true,
    independentlyVerifiedInitialized:false,
    sourceBytecodeEquivalence:false,
    quoteAttempted:false,
    currentVerified:false,
    candidateEligible:false,
    executable:false
  };
}

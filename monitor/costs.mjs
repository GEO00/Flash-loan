/** Read-only Base fee references, receipt observations and exact integer economics.
 * No wallet/signer, tx serialization, estimateGas submission or execution advice.
 */
import { Interface, getAddress, ZeroAddress } from 'ethers';

export const BASE_COSTS = Object.freeze({
  gasPriceOracle:'0x420000000000000000000000000000000000000F',
  aavePool:'0xA238Dd80C259a72e81d7e4664a9801593F98d1c5',
  weth:'0x4200000000000000000000000000000000000006',
  usdc:'0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913',
});
const U256 = (1n<<256n)-1n;
const DENOM_BPS=10_000n;
const WEI=10n**18n;
const USDC=10n**6n;
const MAX_GAS=16_777_216n;
const hashPattern=/^0x[0-9a-f]{64}$/i;
const quantityPattern=/^0x(?:0|[1-9a-f][0-9a-f]*)$/i;
const gasOracle=new Interface([
  'function getL1FeeUpperBound(uint256 unsignedTxSize) view returns (uint256)',
  'function getOperatorFee(uint256 gasUsed) view returns (uint256)'
]);
const pool=new Interface(['function ADDRESSES_PROVIDER() view returns (address)']);
const provider=new Interface(['function getPriceOracle() view returns (address)']);
const oracle=new Interface([
  'function getAssetPrice(address asset) view returns (uint256)',
  'function BASE_CURRENCY() view returns (address)',
  'function BASE_CURRENCY_UNIT() view returns (uint256)'
]);
const token=new Interface(['function decimals() view returns (uint8)']);
function uint(value, name, max=U256) {
  if(typeof value!=='bigint'||value<0n||value>max)throw Error('Invalid '+name);
  return value;
}
function positive(value,name,max=U256){
  if(uint(value,name,max)===0n)throw Error('Invalid '+name);
  return value;
}
function ceilDiv(n,d){return n/d+(n%d===0n?0n:1n)}
function quantity(v,name){
  if(typeof v!=='string'||v.length>66||!quantityPattern.test(v))throw Error('Invalid '+name);
  return uint(BigInt(v),name);
}
function hash(v,name){
  if(typeof v!=='string'||!hashPattern.test(v))throw Error('Invalid '+name);
  return v.toLowerCase();
}
function blockIdentity(raw){
  if(!raw)throw Error('Block unavailable');
  return {tag:'0x'+quantity(raw.number,'block number').toString(16),hash:hash(raw.hash,'block hash'),
    timestamp:quantity(raw.timestamp,'block timestamp').toString(),baseFee:quantity(raw.baseFeePerGas,'base fee')};
}
async function beginBlock(rpc, block){
  if(!block||typeof rpc!=='function')throw Error('Pinned Base block and RPC required');
  const tag='0x'+quantity(block.tag,'pinned block').toString(16);
  const expectedHash=hash(block.hash,'pinned block hash');
  if(quantity(await rpc('eth_chainId'),'network')!==8453n)throw Error('Wrong network: Base mainnet required');
  const actual=blockIdentity(await rpc('eth_getBlockByNumber',[tag,false]));
  if(actual.tag!==tag||actual.hash!==expectedHash)throw Error('Pinned block changed; discarded cost observations');
  return actual;
}
async function finishBlock(rpc,b){
  const final=blockIdentity(await rpc('eth_getBlockByNumber',[b.tag,false]));
  if(final.tag!==b.tag||final.hash!==b.hash||final.timestamp!==b.timestamp||final.baseFee!==b.baseFee)
    throw Error('Pinned block changed; discarded cost observations');
}
async function callWord(rpc,address,abi,method,args,block){
  const data=abi.encodeFunctionData(method,args);
  const raw=await rpc('eth_call',[{to:address,data},block.tag]);
  if(typeof raw!=='string'||!/^0x[0-9a-f]{64}$/i.test(raw))throw Error('Malformed contract response');
  return abi.decodeFunctionResult(method,raw)[0];
}
async function optional(fn){try{return await fn()}catch{return null}}
function asString(n){return n===null?null:n.toString()}

/** Both known Aave V3 rounding outcomes; ceiling is conservative across them.
 * Exact implementation version has NOT been inferred from fee bps alone.
 */
export function aavePremiumBounds(principalUnits,feeBps){
  positive(principalUnits,'principal');
  uint(feeBps,'premium bps',DENOM_BPS);
  const n=principalUnits*feeBps;
  // Refuse values outside both known Solidity uint256 calculation domains.
  if(n>U256-DENOM_BPS)throw Error('Premium calculation exceeds supported uint256 domain');
  return {legacyHalfUp:(n+DENOM_BPS/2n)/DENOM_BPS,ceil:ceilDiv(n,DENOM_BPS)};
}

/** Convert wei value to USDC base units using an explicitly supplied positive
 * same-currency oracle ratio. Ceiling avoids understating the budget. This
 * is not a swap quote, stablecoin parity assumption, nor a funded gas trade.
 */
export function weiToUsdcUnits(weiCost,wethOraclePrice,usdcOraclePrice){
  uint(weiCost,'wei cost');positive(wethOraclePrice,'WETH oracle price');positive(usdcOraclePrice,'USDC oracle price');
  const amount=ceilDiv(weiCost*wethOraclePrice*USDC,WEI*usdcOraclePrice);
  return uint(amount,'USDC cost');
}
async function priceReference(rpc,block){
  const wethDecimals=await callWord(rpc,BASE_COSTS.weth,token,'decimals',[],block);
  const usdcDecimals=await callWord(rpc,BASE_COSTS.usdc,token,'decimals',[],block);
  if(wethDecimals!==18n||usdcDecimals!==6n)throw Error('Token decimals not verified');
  const addrProvider=getAddress(await callWord(rpc,BASE_COSTS.aavePool,pool,'ADDRESSES_PROVIDER',[],block));
  if(addrProvider===ZeroAddress)throw Error('Provider unavailable');
  const addrOracle=getAddress(await callWord(rpc,addrProvider,provider,'getPriceOracle',[],block));
  if(addrOracle===ZeroAddress)throw Error('Oracle unavailable');
  const baseCurrency=getAddress(await callWord(rpc,addrOracle,oracle,'BASE_CURRENCY',[],block));
  const currencyUnit=positive(await callWord(rpc,addrOracle,oracle,'BASE_CURRENCY_UNIT',[],block),'oracle currency unit');
  if(baseCurrency!==ZeroAddress||currencyUnit!==100_000_000n)throw Error('Unexpected Base Aave oracle currency');
  const wethPrice=positive(await callWord(rpc,addrOracle,oracle,'getAssetPrice',[BASE_COSTS.weth],block),'WETH oracle price');
  const usdcPrice=positive(await callWord(rpc,addrOracle,oracle,'getAssetPrice',[BASE_COSTS.usdc],block),'USDC oracle price');
  return {addressProvider:addrProvider,oracle:addrOracle,baseCurrency:'USD',currencyUnit:currencyUnit.toString(),
    wethPrice:wethPrice.toString(),usdcPrice:usdcPrice.toString(),basis:'Aave oracle reference observed at pinned block; no feed freshness or executable exchange rate verified'};
}
function observed(id,value,basis){return {id,wei:asString(value),basis:value===null?'unavailable':basis}}
function sumComponents(values){if(values.some(v=>v===null))return null;return uint(values.reduce((a,b)=>a+b,0n),'total wei')}
function gasPriceReference(block){return {blockTag:block.tag,blockHash:block.hash,blockTimestampSeconds:block.timestamp,baseFeePerGasWei:block.baseFee.toString()}}
/** Cost estimate for a candidate transaction. All route-specific quantities
 * remain caller-supplied values: gas usage (assumed or declared LOCAL fork measurement), priority
 * fee and unsigned serialized byte size. Supplying only gas usage is not
 * sufficient to infer the L1 data fee.
 */
export async function estimateBaseCost({rpc,block,gasUnits=null,priorityFeeWei=null,unsignedTxBytes=null,gasBasis='assumed'}={}){
  if(!['assumed','local_fork_measured'].includes(gasBasis))throw Error('Unknown gas basis');
  if(gasUnits!==null)positive(gasUnits,'gas units',MAX_GAS);
  if(priorityFeeWei!==null)uint(priorityFeeWei,'priority fee');
  if(unsignedTxBytes!==null)positive(unsignedTxBytes,'unsigned transaction bytes',131_072n);
  const b=await beginBlock(rpc,block);
  const exec=gasUnits===null||priorityFeeWei===null?null:uint(gasUnits*(b.baseFee+priorityFeeWei),'execution cost');
  const l1=unsignedTxBytes===null?null:await optional(()=>callWord(rpc,BASE_COSTS.gasPriceOracle,gasOracle,'getL1FeeUpperBound',[unsignedTxBytes],b));
  const operator=gasUnits===null?null:await optional(()=>callWord(rpc,BASE_COSTS.gasPriceOracle,gasOracle,'getOperatorFee',[gasUnits],b));
  const prices=await optional(()=>priceReference(rpc,b));
  const total=sumComponents([exec,l1,operator]);
  const usdcBudget=total===null||prices===null?null:weiToUsdcUnits(total,BigInt(prices.wethPrice),BigInt(prices.usdcPrice));
  await finishBlock(rpc,b);
  return {
    kind:'base_cost_estimate',status:usdcBudget===null?'costs_unknown':'estimate_only',chainId:8453,
    reference:gasPriceReference(b),inputs:{gasUnits:asString(gasUnits),gasBasis:gasUnits===null?'unavailable':gasBasis,
      priorityFeePerGasWei:asString(priorityFeeWei),unsignedTransactionBytes:asString(unsignedTxBytes),unsignedBytesBasis:unsignedTxBytes===null?'unavailable':'assumed',gasBasisVerification:gasUnits===null?'unavailable':'caller_declared_not_independently_verified'},
    components:[
      observed('l2_execution',exec,'gas units × (same-block base fee + supplied priority fee)'),
      observed('l1_data',l1,'GasPriceOracle getL1FeeUpperBound for assumed unsigned byte count at same block'),
      observed('operator',operator,'GasPriceOracle getOperatorFee for supplied gas units at same block')
    ],totalWei:asString(total),referenceValueUsdcUnits:asString(usdcBudget),priceReference:prices,
    notice:'Indicative block-specific fee budget, not an atomic execution result, future fee cap or proof of profitability. Gas units/size/priority may differ; the oracle value is not an executable swap.'
  };
}
/** Public Base receipt observation. Not the cost of a candidate strategy.
 * Caller RPC allowlist may include eth_getTransactionReceipt (read-only).
 * The receipt itself supplies L2 and L1 components; operator fee is explicitly
 * marked as reconstructed at receipt block from the gas oracle.
 */
export async function observeBaseReceiptCost({rpc,transactionHash}={}){
  const tx=hash(transactionHash,'transaction hash');
  if(typeof rpc!=='function')throw Error('Read-only Base RPC required');
  if(quantity(await rpc('eth_chainId'),'network')!==8453n)throw Error('Wrong network: Base mainnet required');
  const receipt=await rpc('eth_getTransactionReceipt',[tx]);
  if(!receipt)return {kind:'base_receipt_observation',status:'unavailable',transactionHash:tx,reason:'Receipt absent',totalWei:null,referenceValueUsdcUnits:null};
  if(hash(receipt.transactionHash,'receipt transaction')!==tx)throw Error('Mismatched transaction receipt');
  // Explicitly reject deposits/system tx: they do not share the standard fee semantics.
  if(![0n,1n,2n,4n].includes(quantity(receipt.type,'receipt transaction type')))throw Error('Unsupported receipt type');
  const status=quantity(receipt.status,'receipt status');
  if(![0n,1n].includes(status))throw Error('Malformed receipt status');
  const b=await beginBlock(rpc,{tag:receipt.blockNumber,hash:receipt.blockHash});
  const gas=positive(quantity(receipt.gasUsed,'gas used'),'gas used',MAX_GAS);
  const price=quantity(receipt.effectiveGasPrice,'effective gas price');
  if(price<b.baseFee)throw Error('Receipt price below observed block base fee');
  const execution=uint(gas*price,'receipt execution fee');
  // Absent L1 fee is not assumed zero; malformed present field fails closed.
  const l1=receipt.l1Fee===undefined||receipt.l1Fee===null?null:quantity(receipt.l1Fee,'receipt L1 fee');
  const operator=await optional(()=>callWord(rpc,BASE_COSTS.gasPriceOracle,gasOracle,'getOperatorFee',[gas],b));
  const prices=await optional(()=>priceReference(rpc,b));
  const total=sumComponents([execution,l1,operator]);
  const value=total===null||prices===null?null:weiToUsdcUnits(total,BigInt(prices.wethPrice),BigInt(prices.usdcPrice));
  await finishBlock(rpc,b);
  return {kind:'base_receipt_observation',status:total===null?'incomplete_components':'receipt_plus_block_reference',chainId:8453,transactionHash:tx,
    reference:gasPriceReference(b),transactionStatus:status===1n?'success':'reverted',gasUsed:gas.toString(),effectiveGasPriceWei:price.toString(),
    components:[observed('l2_execution',execution,'receipt gasUsed × effectiveGasPrice'),observed('l1_data',l1,'receipt l1Fee'),
      observed('operator',operator,'GasPriceOracle getOperatorFee for receipt gas used, reconstructed at receipt block')],
    totalWei:asString(total),referenceValueUsdcUnits:asString(value),priceReference:prices,
    notice:'Observed historical transaction components plus explicitly reconstructed operator fee; even a reverted transaction consumes fees. This is not a fee measurement for any candidate arbitrage route.'};
}
/** Pure profitability arithmetic using conservative premium ceiling and explicit
 * caller-supplied cost reserve. Receipt observations are not candidate quotes.
 */
export function evaluateProfit({principalUnits,returnedUnits,loanFeeBps=null,gasReserveUsdcUnits=null}={}){
  positive(principalUnits,'principal');positive(returnedUnits,'returned');
  const gross=returnedUnits-principalUnits;
  const premium=loanFeeBps===null?null:aavePremiumBounds(principalUnits,loanFeeBps);
  if(gasReserveUsdcUnits!==null)uint(gasReserveUsdcUnits,'gas reserve');
  const net=premium===null||gasReserveUsdcUnits===null?null:gross-premium.ceil-gasReserveUsdcUnits;
  return {grossUsdcUnits:gross.toString(),premiumHalfUpUnits:premium===null?null:premium.legacyHalfUp.toString(),
    premiumConservativeCeilUnits:premium===null?null:premium.ceil.toString(),
    gasReserveUsdcUnits:asString(gasReserveUsdcUnits),estimatedNetUsdcUnits:asString(net),
    assessment:net===null?'costs_unknown':net<=0n?'non_positive_estimate':'positive_estimate_only',
    notice:'Conservative Aave premium rounding bound and explicit gas reserve; gross quote is independent, not atomic. Not execution proof.'};
}

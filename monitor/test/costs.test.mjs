import test from 'node:test';
import assert from 'node:assert/strict';
import { Interface } from 'ethers';
import { BASE_COSTS, aavePremiumBounds, weiToUsdcUnits, estimateBaseCost, observeBaseReceiptCost, evaluateProfit } from '../costs.mjs';

const H='0x'+'12'.repeat(32), H2='0x'+'34'.repeat(32), TX='0x'+'ab'.repeat(32);
const BLOCK={tag:'0x100',hash:H};
const provider='0x1111111111111111111111111111111111111111';
const oracle='0x2222222222222222222222222222222222222222';
const zero='0x'+'00'.repeat(20);
const rawBlock={number:BLOCK.tag,hash:H,timestamp:'0x1000',baseFeePerGas:'0x3b9aca00'}; // 1 gwei
const ABIS=new Interface([
  'function getL1FeeUpperBound(uint256 unsignedTxSize) view returns (uint256)',
  'function getOperatorFee(uint256 gasUsed) view returns (uint256)',
  'function ADDRESSES_PROVIDER() view returns (address)','function getPriceOracle() view returns (address)',
  'function getAssetPrice(address asset) view returns (uint256)','function BASE_CURRENCY() view returns (address)',
  'function BASE_CURRENCY_UNIT() view returns (uint256)','function decimals() view returns (uint8)'
]);
const defaultReceipt={transactionHash:TX,blockHash:H,blockNumber:BLOCK.tag,status:'0x1',type:'0x2',
  gasUsed:'0x186a0',effectiveGasPrice:'0x77359400',l1Fee:'0x3b9aca00'};
function mock({changed=false,chain='0x2105',badL1=false,badOperator=false,badPrices=false,receipt=defaultReceipt}={}){
  let reads=0;const calls=[];
  const rpc=async(method,params)=>{
    calls.push([method,params]);
    if(method==='eth_chainId')return chain;
    if(method==='eth_getBlockByNumber'){
      assert.deepEqual(params,[BLOCK.tag,false]);reads++;
      return {...rawBlock,hash:changed&&reads>1?H2:H};
    }
    if(method==='eth_getTransactionReceipt'){assert.deepEqual(params,[TX]);return receipt}
    assert.equal(method,'eth_call');
    const [call,block]=params;assert.equal(block,BLOCK.tag);
    const item=ABIS.parseTransaction({data:call.data});
    let val;
    if(item.name==='getL1FeeUpperBound'){assert.equal(call.to,BASE_COSTS.gasPriceOracle);assert.equal(item.args[0],240n);if(badL1)throw Error('unavailable');val=3n*10n**12n}
    else if(item.name==='getOperatorFee'){assert.equal(call.to,BASE_COSTS.gasPriceOracle);assert.equal(item.args[0],100000n);if(badOperator)return '0x';val=0n}
    else if(item.name==='decimals'){val=call.to===BASE_COSTS.weth?18n:6n;assert([BASE_COSTS.weth,BASE_COSTS.usdc].includes(call.to))}
    else if(item.name==='ADDRESSES_PROVIDER'){assert.equal(call.to,BASE_COSTS.aavePool);val=provider}
    else if(item.name==='getPriceOracle'){assert.equal(call.to,provider);val=oracle}
    else if(item.name==='BASE_CURRENCY'){assert.equal(call.to,oracle);val=zero}
    else if(item.name==='BASE_CURRENCY_UNIT'){assert.equal(call.to,oracle);val=100_000_000n}
    else if(item.name==='getAssetPrice'){assert.equal(call.to,oracle);val=item.args[0]===BASE_COSTS.weth?200_000_000_000n:99_000_000n;if(badPrices)val=0n}
    else assert.fail('unexpected call');
    return ABIS.encodeFunctionResult(item.name,[val]);
  };
  return {rpc,calls};
}
const estimates={block:BLOCK,gasUnits:100_000n,priorityFeeWei:1_000_000_000n,unsignedTxBytes:240n};
test('premium bounds distinguish actual known generation strategies and conservatively round upward',()=>{
  assert.deepEqual(aavePremiumBounds(1n,5n),{legacyHalfUp:0n,ceil:1n});
  assert.deepEqual(aavePremiumBounds(1000n,5n),{legacyHalfUp:1n,ceil:1n});
  assert.deepEqual(aavePremiumBounds(1_000_000_000n,5n),{legacyHalfUp:500_000n,ceil:500_000n});
  assert.deepEqual(aavePremiumBounds(99n,0n),{legacyHalfUp:0n,ceil:0n});
  for(const [principal,bps] of [[1,5n],[0n,5n],[1n,-1n],[1n,10001n],[(1n<<256n)-1n,5n]])assert.throws(()=>aavePremiumBounds(principal,bps));
});
test('wei valuation is exact using USDC price, not assumed parity, and rounds cost up',()=>{
  assert.equal(weiToUsdcUnits(10n**18n,200_000_000_000n,99_000_000n),2_020_202_021n);
  assert.equal(weiToUsdcUnits(1n,200_000_000_000n,100_000_000n),1n);
  assert.equal(weiToUsdcUnits(0n,200_000_000_000n,100_000_000n),0n);
  assert.throws(()=>weiToUsdcUnits(1n,200_000_000_000n,0n));
});
test('complete fee scenario adds all three components at identical pinned block and labels them estimates',async()=>{
  const {rpc,calls}=mock();
  const result=await estimateBaseCost({rpc,...estimates});
  assert.equal(result.status,'estimate_only');
  assert.deepEqual(result.components.map(x=>x.wei),['200000000000000','3000000000000','0']);
  assert.equal(result.totalWei,'203000000000000');
  assert.equal(result.referenceValueUsdcUnits,'410102');
  assert.equal(result.inputs.gasBasis,'assumed');
  assert.equal(result.priceReference.usdcPrice,'99000000');
  assert.equal(calls.filter(([method])=>method==='eth_getBlockByNumber').length,2);
  assert(calls.every(([method])=>['eth_chainId','eth_getBlockByNumber','eth_call'].includes(method)));
  assert.doesNotThrow(()=>JSON.stringify(result));
});
test('no gas or serialized size input does not imply zero; partial components stay explicit',async()=>{
  const {rpc}=mock();
  const result=await estimateBaseCost({rpc,block:BLOCK});
  assert.equal(result.status,'costs_unknown');
  assert.equal(result.totalWei,null);
  assert.deepEqual(result.components.map(x=>x.wei),[null,null,null]);
  assert.equal(result.priceReference.usdcPrice,'99000000');
  const partial=await estimateBaseCost({rpc:mock().rpc,...estimates,unsignedTxBytes:null});
  assert.equal(partial.status,'costs_unknown');
  assert.deepEqual(partial.components.map(x=>x.wei),['200000000000000',null,'0']);
});
test('unsupported/malformed L1 or operator calls and missing/nonpositive oracle quote withhold total or conversion',async()=>{
  for(const opts of [{badL1:true},{badOperator:true},{badPrices:true}]){
    const result=await estimateBaseCost({rpc:mock(opts).rpc,...estimates});
    assert.equal(result.status,'costs_unknown');
    assert.equal(result.referenceValueUsdcUnits,null);
    if(opts.badPrices){assert.equal(result.totalWei,'203000000000000');assert.equal(result.priceReference,null)}
    else assert.equal(result.totalWei,null);
  }
});
test('chain mismatch, reorg, bad gas and unknown gas basis fail closed',async()=>{
  await assert.rejects(estimateBaseCost({rpc:mock({chain:'0x1'}).rpc,...estimates}),/Wrong network/);
  await assert.rejects(estimateBaseCost({rpc:mock({changed:true}).rpc,...estimates}),/Pinned block changed/);
  for(const invalid of [{gasUnits:0n},{gasUnits:16_777_217n},{gasUnits:100000},{priorityFeeWei:-1n},{unsignedTxBytes:0n},{gasBasis:'actual_mainnet'}]){
    await assert.rejects(estimateBaseCost({rpc:()=>{throw Error('unexpected RPC')},...estimates,...invalid}),/Invalid|Unknown/);
  }
});
test('public receipt components are separate observations; failed receipts still incur fees',async()=>{
  const successful=await observeBaseReceiptCost({rpc:mock().rpc,transactionHash:TX});
  assert.equal(successful.transactionStatus,'success');
  assert.equal(successful.kind,'base_receipt_observation');
  assert.equal(successful.status,'receipt_plus_block_reference');
  assert.equal(successful.totalWei,'200001000000000');
  assert.equal(successful.referenceValueUsdcUnits,'404043');
  assert.match(successful.components[2].basis,/reconstructed/);
  const failed=await observeBaseReceiptCost({rpc:mock({receipt:{...defaultReceipt,status:'0x0'}}).rpc,transactionHash:TX});
  assert.equal(failed.transactionStatus,'reverted');assert.equal(failed.totalWei,successful.totalWei);
});
test('receipt mismatches, deposits, missing L1 charge, absent receipt and reorg are not treated as complete evidence',async()=>{
  await assert.rejects(observeBaseReceiptCost({rpc:mock({receipt:{...defaultReceipt,transactionHash:H}}).rpc,transactionHash:TX}),/Mismatched/);
  await assert.rejects(observeBaseReceiptCost({rpc:mock({receipt:{...defaultReceipt,type:'0x7e'}}).rpc,transactionHash:TX}),/Unsupported/);
  const result=await observeBaseReceiptCost({rpc:mock({receipt:{...defaultReceipt,l1Fee:undefined}}).rpc,transactionHash:TX});
  assert.equal(result.totalWei,null);assert.equal(result.status,'incomplete_components');
  const missing=await observeBaseReceiptCost({rpc:mock({receipt:null}).rpc,transactionHash:TX});
  assert.equal(missing.status,'unavailable');assert.equal(missing.totalWei,null);
  await assert.rejects(observeBaseReceiptCost({rpc:mock({changed:true}).rpc,transactionHash:TX}),/Pinned block changed/);
});
test('pure profit withholding and loss decision preserve exact USDC base units',()=>{
  const unknown=evaluateProfit({principalUnits:1_000_000n,returnedUnits:1_005_000n,loanFeeBps:5n});
  assert.equal(unknown.estimatedNetUsdcUnits,null);
  const positive=evaluateProfit({principalUnits:1_000_000n,returnedUnits:1_005_000n,loanFeeBps:5n,gasReserveUsdcUnits:4000n});
  assert.equal(positive.estimatedNetUsdcUnits,'500');assert.equal(positive.assessment,'positive_estimate_only');
  const zero=evaluateProfit({principalUnits:1_000_000n,returnedUnits:1_005_000n,loanFeeBps:5n,gasReserveUsdcUnits:4500n});
  assert.equal(zero.assessment,'non_positive_estimate');
  assert.equal(evaluateProfit({principalUnits:1000n,returnedUnits:1n,loanFeeBps:5n,gasReserveUsdcUnits:0n}).estimatedNetUsdcUnits,'-1000');
});

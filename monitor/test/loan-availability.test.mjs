import assert from 'node:assert/strict';
import test from 'node:test';
import { Interface } from 'ethers';
import { observeLoanAvailability } from '../loan-availability.mjs';

const USDC='0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913';
const POOL='0xA238Dd80C259a72e81d7e4664a9801593F98d1c5';
const DATA='0x0F43731EB8d45A581f4a36DD74F5f358bc90C73A';
const ATOKEN='0x4e65fE4DbA92790696d040ac24Aa414708F5c0AB';
const OTHER='0x1111111111111111111111111111111111111111';
const ZERO='0x0000000000000000000000000000000000000000';
const ABI=new Interface([
  'function FLASHLOAN_PREMIUM_TOTAL() view returns (uint128)',
  'function POOL() view returns (address)',
  'function getFlashLoanEnabled(address asset) view returns (bool)',
  'function getPaused(address asset) view returns (bool)',
  'function getReserveConfigurationData(address asset) view returns (uint256,uint256,uint256,uint256,uint256,bool,bool,bool,bool,bool)',
  'function getReserveTokensAddresses(address asset) view returns (address,address,address)',
  'function getVirtualUnderlyingBalance(address asset) view returns (uint128)',
  'function decimals() view returns (uint8)',
  'function balanceOf(address account) view returns (uint256)',
  'function totalSupply() view returns (uint256)'
]);
function fixture({fee=5n,pool=POOL,flash=true,paused=false,active=true,frozen=false,reserveDecimals=6n,assetDecimals=6n,
  aToken=ATOKEN,virtual=12345n,underlying=9876n,supply=20000n,missing=[],malformed={}}={}){
  const calls=[];
  const args={
    FLASHLOAN_PREMIUM_TOTAL:[POOL,[],[fee]],
    POOL:[DATA,[],[pool]],
    getFlashLoanEnabled:[DATA,[USDC],[flash]],
    getPaused:[DATA,[USDC],[paused]],
    getReserveConfigurationData:[DATA,[USDC],[reserveDecimals,0n,0n,0n,0n,true,true,false,active,frozen]],
    getReserveTokensAddresses:[DATA,[USDC],[aToken,ZERO,OTHER]],
    decimals:[USDC,[],[assetDecimals]],
    getVirtualUnderlyingBalance:[POOL,[USDC],[virtual]],
    balanceOf:[USDC,[ATOKEN],[underlying]],
    totalSupply:[ATOKEN,[],[supply]]
  };
  const call=async(to,data)=>{
    const tx=ABI.parseTransaction({data});assert(tx);
    calls.push(tx.name);
    const expected=args[tx.name];
    assert.ok(expected,'must use fixed known methods only');
    assert.equal(to.toLowerCase(),expected[0].toLowerCase());
    assert.deepEqual([...tx.args].map(v=>typeof v==='string'?v.toLowerCase():v),expected[1].map(v=>v.toLowerCase()));
    if(missing.includes(tx.name))throw Error('RPC unavailable');
    if(Object.hasOwn(malformed,tx.name))return malformed[tx.name];
    return ABI.encodeFunctionResult(tx.name,expected[2]);
  };
  return {calls,call};
}
function checkCanonicalCallTrace(calls){
  assert(new Set(calls).size===calls.length); // no retries
  assert(calls.length<=10);
}
test('complete observations return conservative minimum, never a guaranteed loan',async()=>{
  const {call,calls}=fixture();
  const r=await observeLoanAvailability({call,asset:USDC});
  assert.equal(r.status,'observed_supported');assert.equal(r.supported,true);
  assert.equal(r.feeBasisPoints,'5');assert.equal(r.feeReferenceStatus,'observed');
  assert.equal(r.availableLiquidityUnits,'9876');
  assert.deepEqual([r.liquidity.virtualBalanceUnits,r.liquidity.underlyingBalanceUnits,r.liquidity.aTokenTotalSupplyUnits],['12345','9876','20000']);
  assert.equal(r.reserve.active,true);assert.equal(r.reserve.paused,false);assert.equal(r.reserve.flashLoanEnabled,true);
  assert.equal(r.source.pool,POOL);assert.equal(r.source.dataProvider,DATA);
  assert.equal(r.assetDecimals,6);assert.match(r.limitations,/does not guarantee/i);
  assert.doesNotThrow(()=>JSON.stringify(r));
  assert.equal(calls.length,10);checkCanonicalCallTrace(calls);
});
test('each liquidity bound can be the limiting reference, including huge exact values',async()=>{
  for(const [options,expected] of [[{supply:1n},'1'],[{virtual:2n},'2'],[{virtual:2n**100n,underlying:2n**101n,supply:2n**102n},String(2n**100n)]]){
    const {call,calls}=fixture(options);const r=await observeLoanAvailability({call,asset:USDC});
    assert.equal(r.availableLiquidityUnits,expected);checkCanonicalCallTrace(calls);
  }
});
test('disabling, pausing, inactivity and zero observed cap are independent blockers',async()=>{
  for(const [options,blocker] of [[{flash:false},'flash_loan_disabled'],[{paused:true},'reserve_paused'],[{active:false},'reserve_inactive'],[{underlying:0n},'zero_reference_liquidity']]){
    const {call,calls}=fixture(options);const r=await observeLoanAvailability({call,asset:USDC});
    assert.equal(r.status,'blocked');assert.equal(r.supported,false);assert(r.blockers.includes(blocker));checkCanonicalCallTrace(calls);
  }
  const r=await observeLoanAvailability({call:fixture({frozen:true}).call,asset:USDC});
  assert.equal(r.reserve.frozen,true);assert.equal(r.status,'observed_supported'); // current ValidationLogic does not check frozen
});
test('absent, reverted or malformed balance is unknown, never zero or available',async()=>{
  for(const meth of ['getVirtualUnderlyingBalance','balanceOf','totalSupply']){
    const {call,calls}=fixture({missing:[meth]});
    const r=await observeLoanAvailability({call,asset:USDC});
    assert.equal(r.status,'unknown');assert.equal(r.supported,null);assert.equal(r.availableLiquidityUnits,null);
    assert(r.unavailableReads.includes(meth));checkCanonicalCallTrace(calls);
  }
  for(const invalid of ['0x','0x01','0x'+'01'.repeat(64)]){
    const r=await observeLoanAvailability({call:fixture({malformed:{balanceOf:invalid}}).call,asset:USDC});
    assert.equal(r.availableLiquidityUnits,null);assert.equal(r.status,'unknown');
  }
});
test('provider pool mismatch or unavailable identity does not read or promote reserve/liquidity',async()=>{
  for(const [options,expected] of [[{pool:OTHER},false],[{missing:['POOL']},null]]){
    const {call,calls}=fixture(options);const r=await observeLoanAvailability({call,asset:USDC});
    assert.deepEqual(calls,['FLASHLOAN_PREMIUM_TOTAL','POOL']);
    assert.equal(r.reserve.providerPoolVerified,expected);assert.equal(r.reserve.flashLoanEnabled,null);
    assert.equal(r.availableLiquidityUnits,null);assert.equal(r.status,'unknown');assert.equal(r.feeBasisPoints,'5');
  }
  const {call,calls}=fixture({aToken:OTHER});const r=await observeLoanAvailability({call,asset:USDC});
  assert.equal(r.reserve.aTokenVerified,false);assert.equal(r.availableLiquidityUnits,null);assert.equal(r.status,'unknown');
  assert(!calls.includes('balanceOf'));assert(!calls.includes('totalSupply'));assert(!calls.includes('getVirtualUnderlyingBalance'));
});
test('unexpected precision rejects liquidity promotion before reading balances',async()=>{
  for(const option of [{reserveDecimals:18n},{assetDecimals:18n}]){
    const {call,calls}=fixture(option);const r=await observeLoanAvailability({call,asset:USDC});
    assert.equal(r.assetDecimals,null);assert.equal(r.availableLiquidityUnits,null);assert.equal(r.status,'unknown');assert(!calls.includes('balanceOf'));
  }
});
test('strict canonical bool, uint128 and address validation refuses permissive decode',async()=>{
  const bool2='0x'+'0'.repeat(63)+'2';
  const overflow128='0x'+(2n**128n).toString(16).padStart(64,'0');
  const highAddress='0x'+'f'.repeat(24)+POOL.slice(2);
  const withBadFlags=await observeLoanAvailability({call:fixture({malformed:{getFlashLoanEnabled:bool2}}).call,asset:USDC});
  assert.equal(withBadFlags.reserve.flashLoanEnabled,null);assert.equal(withBadFlags.status,'unknown');
  const withBadVirtual=await observeLoanAvailability({call:fixture({malformed:{getVirtualUnderlyingBalance:overflow128}}).call,asset:USDC});
  assert.equal(withBadVirtual.availableLiquidityUnits,null);assert.equal(withBadVirtual.status,'unknown');
  const withBadPool=await observeLoanAvailability({call:fixture({malformed:{POOL:highAddress}}).call,asset:USDC});
  assert.equal(withBadPool.reserve.providerPoolVerified,null);assert.equal(withBadPool.status,'unknown');
});
test('fee missing/outside supported policy remains unknown independently of observed reserve',async()=>{
  for(const options of [{missing:['FLASHLOAN_PREMIUM_TOTAL']},{fee:1001n},{malformed:{FLASHLOAN_PREMIUM_TOTAL:'0x'+'1'.repeat(64)}}]){
    const r=await observeLoanAvailability({call:fixture(options).call,asset:USDC});
    assert.equal(r.feeBasisPoints,null);assert.equal(r.feeReferenceStatus,'unavailable');
    assert.equal(r.supported,true);assert.equal(r.availableLiquidityUnits,'9876');
  }
  const r=await observeLoanAvailability({call:fixture({fee:0n}).call,asset:USDC.toLowerCase()});
  assert.equal(r.feeBasisPoints,'0');assert.equal(r.feeReferenceStatus,'observed');
});
test('non-USDC asset fails before any caller RPC',async()=>{
  for(const asset of [undefined,OTHER,'USDC',USDC+'00']){
    await assert.rejects(observeLoanAvailability({call:()=>assert.fail('no reads'),asset}),/Only Base native USDC/);
  }
});

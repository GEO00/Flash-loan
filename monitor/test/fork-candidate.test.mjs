import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {BASE} from '../scanner.mjs';
import {INTERMEDIATES} from '../market-matrix.mjs';
import {runCampaign} from '../campaign.mjs';
import {selectCandidate,revalidatePublicCandidate,resolveAdapter,candidateRequest,readCandidateCampaign} from '../fork-candidate.mjs';
const NOW=Date.parse('2026-12-30T10:00:03.000Z');
const block={number:'77174809',hash:'0x'+'ab'.repeat(32),timestamp:'2026-12-30T09:59:00.000Z'};
const head={number:'77174840',hash:'0x'+'bc'.repeat(32),timestamp:'2026-12-30T10:00:00.000Z'};
const A='0x'+'ab'.repeat(20),B='0x'+'de'.repeat(20);
const amount='1000000001',returned='1008000001',fee='500001',gas='1000000',mid='250000000000000000',net='6499999';
const requested={pair:'WETH',amounts:['1000.000001'],blockNumber:block.number,gasReserveUsdc:'1'};
const discovery=[
  {venue:'uniswap-v3',id:'uniswap-v3-500',status:'registered',poolAddress:A,label:'Uniswap 0.05%'},
  {venue:'aerodrome-classic',id:'aerodrome-classic-false',status:'registered',poolAddress:B,label:'Aerodrome volatile'}
];
function matrixReport(s){
  const legs=[{source:'pinned_read_only_quote',poolId:A,venue:'uniswap-v3',tokenIn:BASE.usdc,tokenOut:BASE.weth,amountInUnits:amount,amountOutUnits:mid,block},
    {source:'pinned_read_only_quote',poolId:B,venue:'aerodrome-classic',tokenIn:BASE.weth,tokenOut:BASE.usdc,amountInUnits:mid,amountOutUnits:returned,block}];
  return structuredClone({mode:'historical',chainId:8453,pair:s.pair,requested:s,block,observedHead:head,startedAt:'2026-12-30T09:59:59.000Z',
    finishedAt:'2026-12-30T10:00:03.000Z',status:'complete',discovery,executable:false,
    routes:[{amountUsdc:s.amounts[0],status:'quoted',assessment:'historical_positive_estimate_only',executable:false,buyPool:discovery[0],sellPool:discovery[1],
      intermediateUnits:mid,returnedUnits:returned,grossSpreadUsdcUnits:'8000000',estimatedLoanFeeUsdcUnits:fee,gasReserveUsdcUnits:gas,estimatedNetUsdcUnits:net,
      candidateEvidence:{mode:'historical',source:'pinned_read_only_quotes',chainId:8453,block,observedHead:head,poolIds:[A,B],legs,
        principalUnits:amount,returnedUnits:returned,feeCeilUnits:fee,gasReserveUnits:gas,
        loanFeeReference:{status:'observed',provider:'Aave V3',basisPoints:'5',block},gasBasis:{kind:'explicit_reserve',block,amountUnits:gas},
        loanAvailability:{status:'observed_available',provider:'Aave V3',asset:BASE.usdc,block,flashLoanEnabled:true,paused:false,active:true,availableLiquidityUnits:'3000000000'}}
    }]});
}
async function fixture(){return runCampaign({samples:[requested],scanFn:matrixReport,now:()=>NOW});}
function row(c){return c.samples[0].report.routes[0];}
function header(b){return {number:'0x'+BigInt(b.number).toString(16),timestamp:'0x'+BigInt(Date.parse(b.timestamp)/1000).toString(16),hash:b.hash};}

test('explicit historical choice rebuilds exact pool selection and original report-clock classifier',async()=>{
  const campaign=await fixture();
  const actual=selectCandidate(campaign,0,0);
  assert.equal(actual.amount,amount);assert.equal(actual.estimatedNet,net);assert.equal(actual.premiumCeil,fee);
  assert.equal(actual.archiveClassification.executable,false);
  assert.equal(actual.adapters[0].name,'LocalBasePairUniswapAdapter');assert.equal(actual.adapters[0].args[1],500);
  assert.equal(actual.adapters[1].name,'LocalBasePairAerodromeAdapter');assert.equal(actual.adapters[1].args[1],false);
  assert.equal(actual.adapters[0].args[2].toLowerCase(),A);
  assert.throws(()=>selectCandidate(campaign,1,0));assert.throws(()=>selectCandidate(campaign,0,1));
  assert.throws(()=>selectCandidate(campaign,-1,0));assert.throws(()=>selectCandidate(campaign,'0',0));
});
test('tampering with positive flag, economics, exact amounts, pair, pools, proof clock or declaration fails closed',async()=>{
  const mutate=[
    c=>c.mode='live',c=>c.chainId=1,c=>c.requestedSamples[0].amounts[0]='1000',
    c=>c.samples[0].status='failure',c=>c.samples[0].report.executable=true,
    c=>c.samples[0].report.mode='live',c=>c.samples[0].report.requested.blockNumber='77174808',
    c=>c.samples[0].report.block.hash='0x'+'11'.repeat(32),c=>c.samples[0].report.finishedAt='2026-12-30T10:04:00.000Z',
    c=>row(c).executable=true,c=>row(c).assessment='positive_estimate_only',c=>row(c).amountUsdc='5',
    c=>row(c).estimatedNetUsdcUnits='6499998',c=>row(c).estimatedNetUsdcUnits='0',c=>row(c).returnedUnits='1008000000',
    c=>row(c).gasReserveUsdcUnits='0',c=>row(c).buyPool.poolAddress=B,c=>row(c).sellPool.id='aerodrome-classic-true',
    c=>c.samples[0].report.discovery[1].status='unavailable',c=>c.samples[0].report.discovery[1].poolAddress=A,
    c=>row(c).candidateEvidence.loanAvailability.availableLiquidityUnits='0',
    c=>row(c).candidateEvidence.legs[0].tokenOut=INTERMEDIATES.cbBTC.address
  ];
  for(const m of mutate){const c=await fixture();m(c);assert.throws(()=>selectCandidate(c,0,0),undefined,String(m));}
});
test('all reviewed adapter IDs fixed, reject aliases and arbitrary parameters',()=>{
  const cases=[
    ['uniswap-v3','uniswap-v3-10000','LocalBasePairUniswapAdapter',10000],
    ['aerodrome-classic','aerodrome-classic-true','LocalBasePairAerodromeAdapter',true],
    ['aerodrome-slipstream-v1','aerodrome-slipstream-v1-2000','LocalBaseSlipstreamAdapter',2000],
    ['pancakeswap-v3','pancakeswap-v3-2500','LocalBasePancakeAdapter',2500],
    ['sushi-v3','sushi-v3-3000','LocalBaseSushiAdapter',3000]
  ];
  for(const [venue,id,name,value] of cases){
    const spec=resolveAdapter({venue,id,status:'registered',poolAddress:A},BASE.weth);assert.equal(spec.name,name);assert.equal(spec.args[1],value);
  }
  assert.throws(()=>resolveAdapter({venue:'pancakeswap-v3',id:'pancakeswap-v3-3000',status:'registered',poolAddress:A},BASE.weth));
  assert.throws(()=>resolveAdapter({...discovery[0],poolAddress:BASE.usdc},BASE.weth));
  assert.throws(()=>resolveAdapter({...discovery[0],venue:'arbitrary'},BASE.weth));
  assert.throws(()=>resolveAdapter(discovery[0],'0x'+'11'.repeat(20)));
});
test('fresh public chain/head/exact historical header revalidation uses only three read calls and rejects wrong/stale/foreign state',async()=>{
  const selection=selectCandidate(await fixture(),0,0);
  const observedHead={...head,number:'77174900',hash:'0x'+'ef'.repeat(32),timestamp:'2026-12-30T10:01:00.000Z'};
  const later=Date.parse('2026-12-30T10:01:05.000Z');
  const calls=[];
  const rpc=async(method,args)=>{calls.push([method,args]);return method==='eth_chainId'?'0x2105':args[0]==='latest'?header(observedHead):header(block);};
  const fresh=await revalidatePublicCandidate(selection,{rpc,now:()=>later});
  assert.equal(fresh.candidate.observedHead.number,observedHead.number);assert.equal(fresh.currentClassification.status,'historical_positive_estimate_only');
  assert.deepEqual(calls,[['eth_chainId',[]],['eth_getBlockByNumber',['latest',false]],['eth_getBlockByNumber',['0x'+BigInt(block.number).toString(16),false]]]);
  assert.equal(selection.candidate.observedHead.number,head.number);
  await assert.rejects(revalidatePublicCandidate(selection,{rpc:()=>Promise.resolve('0x1'),now:()=>later}),/Base chain/);
  await assert.rejects(revalidatePublicCandidate(selection,{rpc,now:()=>later+180000}),/not a consistent historical/);
  for(const bad of [{...block,number:'77174808'},{...block,hash:'0x'+'ff'.repeat(32)},{...block,timestamp:'2026-12-30T09:59:01.000Z'}]){
    await assert.rejects(revalidatePublicCandidate(selection,{rpc:async(m,a)=>m==='eth_chainId'?'0x2105':a[0]==='latest'?header(observedHead):header(bad),now:()=>later}),/differs from the archive/);
  }
});
test('local-only request exact intermediate, principal plus ceiling plus reserve and one raw unit floor',async()=>{
  const selection=selectCandidate(await fixture(),0,0);
  const request=candidateRequest(selection,1000,5n);
  assert.equal(request.amount,1000000001n);assert.equal(request.minIntermediate,BigInt(mid));
  assert.equal(request.maxPremium,500001n);assert.equal(request.minProfit,1000001n);
  assert.equal(request.minReturn,1001500003n);assert.equal(request.deadline,1120n);assert.equal(request.reverse,false);
  assert.throws(()=>candidateRequest(selection,1000,4n),/premium differs/);
  assert.throws(()=>candidateRequest(selection,1000,6n),/premium differs/);
  assert.throws(()=>candidateRequest({...selection,quotedReturned:'1001500002'},1000,5n),/minimum return/);
});
test('campaign file bounded to regular valid JSON; no execution in tests',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'fork-selector-test-'));t.after(()=>rm(dir,{recursive:true,force:true}));
  const file=join(dir,'campaign.json');const campaign=await fixture();
  await writeFile(file,JSON.stringify(campaign));assert.equal(selectCandidate(await readCandidateCampaign(file),0,0).estimatedNet,net);
  await writeFile(file,'{bad');await assert.rejects(readCandidateCampaign(file),/Malformed/);
  await writeFile(file,Buffer.alloc(8*1024*1024+1));await assert.rejects(readCandidateCampaign(file),/size/);
});

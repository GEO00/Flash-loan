import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {validateCampaign,runCampaign,readCampaignFile} from '../campaign.mjs';

const now=()=>Date.parse('2026-12-30T10:00:03.000Z');
function sample(pair='WETH',amounts=['1000'],blockNumber='77174809',gasReserveUsdc='1'){
  return {pair,amounts,blockNumber,gasReserveUsdc};
}
function report(s,{status='complete',routes,overrides={}}={}){
  return {mode:'historical',pair:s.pair,chainId:8453,requested:{...s,amounts:[...s.amounts]},
    block:{number:s.blockNumber,hash:'0x'+'ab'.repeat(32),timestamp:'2026-12-30T10:00:00.000Z'},status,
    routes:routes??s.amounts.flatMap(a=>[
      {amountUsdc:a,status:'quoted',assessment:'historical_positive_estimate_only',estimatedNetUsdcUnits:'10'},
      {amountUsdc:a,status:'quoted',assessment:'historical_non_positive_estimate',estimatedNetUsdcUnits:'-40'}
    ]),...overrides};
}
const unavailable=a=>({amountUsdc:a,status:'unavailable',assessment:'quote_unavailable'});
const noCosts=a=>({amountUsdc:a,status:'quoted',assessment:'gas_estimate_unavailable',estimatedNetUsdcUnits:null});

test('validates each exact predeclaration before scanning; no duplicate pair/block or equivalent amount',async()=>{
  const good=sample();
  assert.deepEqual(validateCampaign([good]),[good]);
  for(const invalid of [
    [],Array.from({length:7},(_,i)=>sample('WETH',['1'],String(i+1))),
    [good,sample('WETH',['2'],good.blockNumber)],
    [sample('WETH',['1','1.000000'])],[sample('WETH',['0'])],
    [sample('WETH',['100001'])],[sample('WETH',['1.0000001'])],
    [sample('WETH',['1','2','3'])],[sample('bad')],[sample('WETH',['1'],'latest')],
    [sample('WETH',['1'],'0')],[sample('WETH',['1'],'9999999999999999')],
    [sample('WETH',['1'],'10','-1')],[sample('WETH',['1'],'10','')],
    [{...good,unexpected:true}], [{pair:'WETH',amounts:['1'],blockNumber:'10'}]
  ]){
    let calls=0;
    await assert.rejects(runCampaign({samples:invalid,now,scanFn:()=>{calls++;}}));
    assert.equal(calls,0);
  }
  assert.deepEqual(validateCampaign([sample('cbBTC',['0.000001','100000'],'77174801',null)]),
    [sample('cbBTC',['0.000001','100000'],'77174801',null)]);
});

test('serial calls, no retries, all positive/loss/unknown/partial/unavailable/failure rows counted',async()=>{
  const samples=[sample(),sample('cbBTC',['10','20'],'77174810',null),sample('EURC',['50'],'77174811','1'),sample('USDbC',['100'],'77174812')];
  let active=0,maximum=0;const calls=[];
  const result=await runCampaign({samples,now,scanFn:async s=>{
    active++;maximum=Math.max(active,maximum);calls.push(s);
    await new Promise(resolve=>setTimeout(resolve,3));active--;
    if(s.pair==='WETH')return report(s);
    if(s.pair==='cbBTC')return report(s,{status:'partial',routes:[noCosts('10'),unavailable('20')]});
    if(s.pair==='EURC')return report(s,{status:'unavailable',routes:[unavailable('50')]});
    throw Error('raw external failure that must not be printed');
  }});
  assert.equal(maximum,1);assert.deepEqual(calls,samples);
  assert.equal(result.status,'partial');
  assert.deepEqual(result.requestedSamples,samples);
  assert.equal(result.declarationSha256,createHash('sha256').update(JSON.stringify(samples)).digest('hex'));
  assert.deepEqual(result.samples.map(s=>s.status),['complete','partial','unavailable','failure']);
  assert.deepEqual(result.coverage,{
    requestedSamples:4,completeSamples:1,partialSamples:1,unavailableSamples:1,failedSamples:1,
    requestedAmounts:5,amountsWithQuotes:2,amountsWithoutQuotes:3,amountsWithPositiveEstimate:1,
    routeRows:5,quotedRows:3,unavailableRows:2,positiveEstimateRows:1,nonPositiveEstimateRows:1,unknownCostRows:1
  });
  assert.equal(result.samples[0].report.routes[1].estimatedNetUsdcUnits,'-40');
  assert.equal(result.samples[3].report,null);assert.ok(!JSON.stringify(result).includes('raw external failure'));
});

test('foreign, stale-wrong-block, future, malformed or contradictory result rejected with denominator intact',async()=>{
  const s=sample();
  const defects=[
    r=>({...r,mode:'live'}),r=>({...r,pair:'cbBTC'}),
    r=>({...r,requested:{...r.requested,amounts:['2']}}),
    r=>({...r,requested:{...r.requested,gasReserveUsdc:'0'}}),
    r=>({...r,chainId:1}),r=>({...r,block:{...r.block,number:'77174801'}}),
    r=>({...r,block:{...r.block,hash:'0x1'}}),
    r=>({...r,block:{...r.block,timestamp:'2026-12-30T10:00:04.000Z'}}),
    r=>({...r,block:{...r.block,timestamp:'nonsense'}}),
    r=>({...r,status:'unavailable'}),
    r=>({...r,routes:[{...r.routes[0],amountUsdc:'9000'}]}),
    r=>({...r,routes:[{...r.routes[0],assessment:'positive_estimate_only'}]}),
    r=>({...r,routes:[{...r.routes[0],estimatedNetUsdcUnits:'0'}]}),
    r=>({...r,routes:[{...r.routes[0],estimatedNetUsdcUnits:'-1'}]}),
    r=>({...r,routes:[{...r.routes[0],estimatedNetUsdcUnits:1}]}),
    r=>({...r,routes:[{...r.routes[0],estimatedNetUsdcUnits:null}]}),
    r=>({...r,routes:[{...r.routes[0],estimatedNetUsdcUnits:'1e9'}]}),
    r=>({...r,routes:[{...r.routes[0],assessment:'some_unknown_status'}]}),
    r=>({...r,status:'unavailable',routes:[{...r.routes[0],status:'unavailable'}]}),
    r=>({...r,status:'unavailable',routes:[{...unavailable('1000'),estimatedNetUsdcUnits:'-1'}]})
  ];
  for(const defect of defects){
    const r=await runCampaign({samples:[s],now,scanFn:()=>defect(report(s))});
    assert.equal(r.status,'unavailable');assert.equal(r.coverage.routeRows,0);
    assert.equal(r.coverage.failedSamples,1);assert.equal(r.coverage.amountsWithoutQuotes,1);
    assert.deepEqual(r.samples[0].requested,s);assert.equal(r.samples[0].report,null);
  }
  const noGas=sample('WETH',['1000'],'77174809',null);
  const rejected=await runCampaign({samples:[noGas],now,scanFn:s=>report(s)});
  assert.equal(rejected.coverage.positiveEstimateRows,0);assert.equal(rejected.coverage.failedSamples,1);
});

test('explicit coverage of a requested amount without any quoted rows, not silently omitted',async()=>{
  const s=sample('cbBTC',['10','20'],'77174809',null);
  const partial=await runCampaign({samples:[s],now,scanFn:s=>report(s,{status:'partial',routes:[noCosts('10')]})});
  assert.equal(partial.status,'partial');assert.equal(partial.coverage.amountsWithoutQuotes,1);
  const complete=await runCampaign({samples:[s],now,scanFn:s=>report(s,{status:'complete',routes:[noCosts('10')]})});
  assert.equal(complete.coverage.failedSamples,1);assert.equal(complete.coverage.amountsWithoutQuotes,2);
});

test('partial discovery remains explicit even when every returned route was quoted',async()=>{
  const s=sample();
  const result=await runCampaign({samples:[s],now,scanFn:s=>report(s,{status:'partial',overrides:{discoveryFailures:[{venue:'uniswap-v3',status:'unavailable'}]}})});
  assert.equal(result.status,'partial');assert.equal(result.coverage.partialSamples,1);
});
test('immutable requested metadata and accepted raw report survive caller and scan-function mutation',async()=>{
  const s=sample();let raw;
  const result=await runCampaign({samples:[s],now,scanFn:async r=>{
    raw=report(r);r.amounts[0]='2000';r.blockNumber='1';return raw;
  }});
  s.amounts[0]='5000';raw.routes[0].estimatedNetUsdcUnits='999';
  assert.equal(result.requestedSamples[0].amounts[0],'1000');
  assert.equal(result.samples[0].requested.blockNumber,'77174809');
  assert.equal(result.samples[0].report.routes[0].estimatedNetUsdcUnits,'10');
});

test('local bounded predeclared JSON input rejects unknown or oversized files',async t=>{
  const root=await mkdtemp(join(tmpdir(),'flash-campaign-'));
  t.after(()=>rm(root,{recursive:true,force:true}));
  const path=join(root,'samples.json');
  const declaration=[sample()];
  await writeFile(path,JSON.stringify(declaration));
  assert.deepEqual(await readCampaignFile(path),declaration);
  await writeFile(path,'{oops');
  await assert.rejects(readCampaignFile(path),/Malformed/);
  await writeFile(path,' '.repeat(16_385));
  await assert.rejects(readCampaignFile(path),/16 KiB/);
  await assert.rejects(readCampaignFile(root),/regular file/);
});

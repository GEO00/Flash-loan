// Independent receipt-level audit for the predeclared third holdout run on a dedicated provider.
// No network, no simulation of a profitable transaction, no trade capability.
import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const root=process.cwd(),dir=resolve(root,'../flash-holdout2-alchemy-evidence');
const tree='616fd03d514c69de128d9081033269405a58858b',commit='869ffe4ea35aea6e228a4baa70d7ba5c030e3d95';
const declarationSHA='1901e8a4cdd7055985ea94caccb3e3cedfca371e2e9529a9b942aee479acca06',moduleSHA='2eccec47344f96ebbfd0de1c0f02eb03702fb3289930da3cfaa493bb02cbdf6f';
const runnerSHA='4559e213ebf52a75e662dfbd421494f9cab009c85f7889a9b34287f258cdad21';
const sha=b=>createHash('sha256').update(b).digest('hex');
const makeTime=s=>{const t=Date.parse(s);assert.ok(Number.isSafeInteger(t)&&new Date(t).toISOString()===s,'Noncanonical timestamp');return t;};
const amount=s=>{assert.ok(typeof s==='string'&&/^(0|-?[1-9]\d{0,77})$/.test(s),'Invalid exact amount');return BigInt(s);};
const decline=(row)=>{assert.equal(row.status,'unavailable');assert.equal(row.returnedUnits,null);assert.equal(row.grossUsdcUnits,null);assert.equal(row.estimatedNetUsdcUnits,null);assert.equal(row.candidateEvidence,null);};
const modulePath=resolve(root,'monitor/size-holdout.mjs'),dPath=resolve(root,'docs/evidence/base-2026-12-30-size-holdout-declaration.json');
assert.equal(execFileSync('git',['rev-parse','HEAD^{tree}'],{encoding:'utf8'}).trim(),tree);
assert.equal(execFileSync('git',['status','--porcelain'],{encoding:'utf8'}).trim(),'');
assert.equal(sha(await readFile(dPath)),declarationSHA);assert.equal(sha(await readFile(modulePath)),moduleSHA);assert.equal(sha(await readFile(resolve(dir,'run-fixed-alchemy-final-v1.mjs'))),runnerSHA);
const d=JSON.parse(await readFile(dPath));
assert.deepEqual(d.amountUsdc,['10','100','1000','10000']);assert.equal(d.blocks[2],'77207766');assert.equal(d.declaredRowsPerBlock,48);
const preflight={sourceCommit:commit,sourceTree:tree,declarationSHA256:declarationSHA,probeSHA256:moduleSHA,runnerSHA256:runnerSHA,expectedRows:48,provider:'alchemy_base_mainnet_api_key',networkUsed:false};
if(process.argv.length===3&&process.argv[2]==='--preflight')console.log(JSON.stringify(preflight));
else{
 assert.deepEqual(process.argv.slice(2),['--audit-recorded']);
 const raw=await readFile(resolve(dir,'actual.json'));assert.ok(raw.length<=4*1024*1024);
 const a=JSON.parse(raw),journalRaw=await readFile(resolve(dir,'actual.jsonl'));assert.ok(journalRaw.length<=4*1024*1024);
 const journal=journalRaw.toString('utf8').trimEnd().split('\n').map(x=>JSON.parse(x));
 assert.equal(a.sourceCommit,commit);assert.equal(a.sourceTree,tree);assert.equal(a.declarationSHA256,declarationSHA);
 assert.equal(a.probeSHA256,moduleSHA);assert.equal(a.sampleIndex,2);assert.equal(a.targetBlock,d.blocks[2]);
 assert.equal(a.provider,'alchemy_base_mainnet_api_key');assert.equal(Object.hasOwn(a,'endpoint'),false);assert.equal(a.retries,0);assert.equal(a.networkUsed,true);
 assert.equal(a.requestCount,a.requests.length);assert.ok(a.requestCount<=130);
 assert.equal(journal.length,2*a.requestCount+2);assert.equal(journal[0].type,'start');assert.equal(journal[0].startedAt,a.startedAt);
 assert.equal(journal[0].sourceCommit,a.sourceCommit);assert.equal(journal[0].declarationSHA256,a.declarationSHA256);assert.equal(journal[0].provider,a.provider);assert.equal(Object.hasOwn(journal[0],'endpoint'),false);
 const start=makeTime(a.startedAt),finish=makeTime(a.finishedAt);let last=start;
 assert.ok(finish>=start);assert.equal(Object.hasOwn(a,'earliestUtc'),false);
 const tag='0x'+BigInt(d.blocks[2]).toString(16);
 for(const [i,r] of a.requests.entries()){
  const t=makeTime(r.startedAt),e=makeTime(r.completedAt);
  assert.ok(t-last>=(i?500:0));assert.ok(e>=t);last=e;
  const jreq=journal[1+i*2],jres=journal[2+i*2];
  assert.deepEqual(jreq,{type:'request',index:i+1,method:r.method,params:r.params,startedAt:r.startedAt});
  assert.deepEqual(jres,{type:'receipt',index:i+1,...r});
  assert.ok(['eth_chainId','eth_getBlockByNumber','eth_call'].includes(r.method));
  if(r.method==='eth_call')assert.equal(r.params[1],tag);
  if(r.method==='eth_getBlockByNumber')assert.deepEqual(r.params,[r.params[0]==='latest'?'latest':tag,false]);
 }
 assert.ok(finish>=last);assert.deepEqual(journal.at(-1),{type:'end',finishedAt:a.finishedAt,requestCount:a.requestCount,stopped:a.stopped,error:a.error});
 const recordMeta={...preflight,actualArchiveSHA256:sha(raw),journalSHA256:sha(journalRaw),requestCount:a.requestCount,startedAt:a.startedAt,finishedAt:a.finishedAt};
 if(a.error!==null||a.stopped!==null){
  assert.equal(a.report,null);console.log(JSON.stringify({...recordMeta,status:'unavailable_actual_attempt',error:a.error,stopped:a.stopped,quoteCount:null,positiveCount:null,executed:false},null,2));process.exitCode=1;
 }else{
  assert.ok(a.requests.every(r=>r.httpStatus===200));
  for(const r of a.requests.filter(r=>r.error))assert.ok(r.revertEnvelope&&[-32000,3].includes(r.revertEnvelope.code));
  const original=a.report;
  assert.equal(original.mode,'historical_fixed_path_size_holdout');assert.equal(original.rpcCalls,a.requestCount);
  assert.equal(original.declarationSHA256,declarationSHA);assert.equal(original.actualExecutionVerified,false);
  assert.equal(original.actualExecutionGasUsdcUnits,null);assert.equal(original.executable,false);
  // Full deterministic reprocessing of the exact original call responses.
  // The injected clock follows the original receipt times; zero pacing only
  // accelerates replay. This is not new market data or a live timing test.
  const {makeHistoricalSizeHoldout}=await import(pathToFileURL(modulePath));
  let cursor=0,time=makeTime(original.startedAt),mismatch=null;
  const replay=await makeHistoricalSizeHoldout({fixturePaceMs:0})({targetBlock:d.blocks[2],now:()=>time,rpc:async(method,params)=>{
   const r=a.requests[cursor++];
   try{assert.ok(r);assert.equal(method,r.method);assert.deepEqual(params,r.params);}
   catch(e){mismatch=e;throw e;}
   time=makeTime(r.completedAt);if(r.error)throw Error(r.error);return structuredClone(r.response);
  }});
  assert.equal(mismatch,null);assert.equal(cursor,a.requests.length);
  const normalize=x=>{const y=structuredClone(x);delete y.startedAt;delete y.finishedAt;delete y.requested.paceMs;return y;};
  assert.deepEqual(normalize(replay),normalize(original));
  // All 48 exact ordered path/size rows are accounted for, never inferred.
  const expected=new Set(d.assets.flatMap(asset=>d.amountUsdc.flatMap(size=>asset.pools.flatMap(buy=>asset.pools.filter(sell=>buy!==sell).map(sell=>[asset.symbol,size,buy.poolAddress,sell.poolAddress].join('|'))))));
  const seen=new Set(),rows=[],margin=50000n;
  for(const row of original.routes){
   const key=[row.asset,row.amountUsdc,row.buyPool.poolAddress,row.sellPool.poolAddress].join('|');
   assert.ok(expected.has(key)&&!seen.has(key));seen.add(key);assert.equal(row.executable,false);
   if(row.status==='unavailable'){decline(row);rows.push({key,status:'unavailable',reason:row.reason});continue;}
   assert.equal(row.status,'quoted');const input=amount(row.principalUnits),returned=amount(row.returnedUnits),gross=returned-input;
   assert.equal(amount(row.grossUsdcUnits),gross);assert.equal(row.gasReserveUsdcUnits,'50000');
   let net=null,afterMargin=null;
   if(row.estimatedNetUsdcUnits!==null){
    assert.ok(row.estimatedLoanFeeUsdcUnits!==null);
    const fee=amount(row.estimatedLoanFeeUsdcUnits);net=gross-fee-50000n;assert.equal(amount(row.estimatedNetUsdcUnits),net);afterMargin=net-margin;
   }
   assert.equal(amount(row.counterfactualZeroLoanFeeNetUsdcUnits),gross-50000n);
   rows.push({key,status:'quoted',grossUsdcUnits:String(gross),netWithAssumedGasUsdcUnits:net===null?null:String(net),netWithGasAndExtraAssumedMarginUsdcUnits:afterMargin===null?null:String(afterMargin),
    positiveResearchCandidate:afterMargin!==null&&afterMargin>0n&&row.assessment==='historical_positive_estimate_only',actualExecutionVerified:false});
  }
  assert.equal(seen.size,48);assert.equal(original.coverage.quotedRows,rows.filter(r=>r.status==='quoted').length);
  const observed=rows.filter(r=>r.status==='quoted'),positive=observed.filter(r=>r.positiveResearchCandidate);
  const ranked=observed.filter(r=>r.netWithGasAndExtraAssumedMarginUsdcUnits!==null).sort((a,b)=>amount(a.netWithGasAndExtraAssumedMarginUsdcUnits)>amount(b.netWithGasAndExtraAssumedMarginUsdcUnits)?-1:amount(a.netWithGasAndExtraAssumedMarginUsdcUnits)<amount(b.netWithGasAndExtraAssumedMarginUsdcUnits)?1:0);
  console.log(JSON.stringify({...recordMeta,status:'exact_receipt_replay_matched',block:original.block,coverage:original.coverage,
   additionalAssumedMarginUsdcUnits:String(margin),gasBasis:'0.05 USDC assumed, actual cost unknown',grossPositive:observed.filter(r=>amount(r.grossUsdcUnits)>0n).length,
   knownAfterMargin:ranked.length,positiveResearchCandidates:positive.length,bestKnown:ranked[0]??null,rows,
   executed:false,notice:'Replay of actual receipts only, not chain reauthentication, measured gas or atomic execution.'},null,2));
 }
}

import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {encodeBytes32String,ZeroAddress} from 'ethers';
import {ABI,declaration,acquire,replayEvidence} from '../cross-family-temporal-quote.mjs';
import {TOKENS} from '../cross-family-scope.mjs';
import {volatileInputArithmetic} from '../aero-volatile-arithmetic.mjs';
const D=declaration(),pools=D.pools,newAero=pools.find(p=>p.venue==='aero-new'),roles=Object.fromEntries(newAero.runtimeHistorical.map(r=>[r.role,r]));
const rawArchive=name=>JSON.parse(gunzipSync(readFileSync(new URL('../../docs/evidence/'+name+'.json.gz',import.meta.url))));
const stream=rawArchive('base-2026-12-31-cross-family-temporal-stream-result'),prior=rawArchive('base-2026-12-31-cross-family-quote-result');
const headers=new Map(stream.projection.headers.map(h=>[h.rawHeader.number,h.rawHeader])),codes=new Map(prior.journal.filter(r=>r.method==='eth_getCode').map(r=>[r.params[0].toLowerCase(),r.result]));
const r0=1000000000000000000000n,r1=1600000000000n;
function fixture({failAt=null,changedPool=null}={}){
 let now=Date.parse('2026-12-31T00:00:00Z');
 return acquire(async req=>{
  if(req.id===failAt)throw Object.assign(Error('refused'),{safeCode:'http_429'});
  if(req.method==='eth_chainId')return '0x2105';if(req.method==='eth_getBlockByNumber')return headers.get(req.params[0]);
  if(req.method==='eth_getCode'){const addr=req.params[0].toLowerCase();return addr===changedPool?'0x6000':codes.get(addr);}
  const c=req.params[0],to=c.to.toLowerCase(),tx=ABI.parseTransaction({data:c.data}),fn=tx.name,p=pools.find(p=>[p.factory,p.address,p.view].includes(to));let out;
  if(fn==='decimals')out=[to===TOKENS.WETH?18:6];
  else if(fn==='getPool'||fn==='getPair')out=[p.address];
  else if(fn==='token0')out=[TOKENS.WETH];else if(fn==='token1')out=[TOKENS.USDC];else if(fn==='fee')out=[100];else if(fn==='stable')out=[false];else if(fn==='factory')out=[p.factory];
  else if(fn==='implementation')out=[roles.implementation.address];else if(fn==='feeModule')out=[roles.feeModule.address];else if(fn==='mevTaxModule')out=[ZeroAddress];else if(fn==='isPaused')out=[false];else if(fn==='targetToFactory')out=[newAero.factory];else if(fn==='POOL_TYPE')out=[encodeBytes32String('V2_VOLATILE')];
  else if(fn==='metadata')out=[10n**18n,10n**6n,r0,r1,TOKENS.WETH,TOKENS.USDC];else if(fn==='getReserves')out=[r0,r1,1798680000];else if(fn==='getFee')out=[30,0,false];
  else if(fn==='FLASHLOAN_PREMIUM_TOTAL')out=[5];
  else if(fn==='quoteExactInputSingle')out=[tx.args[0][0].toLowerCase()===TOKENS.USDC?tx.args[0][2]*600000000n:tx.args[0][2]/610000000n,1n<<96n,0,10000];
  else if(fn==='getAmountsOut'){const input=tx.args[1][0]?.from??tx.args[1][0],amount=tx.args[0];out=[[amount,String(input).toLowerCase()===TOKENS.USDC?amount*600000000n:amount/610000000n]];}
  else if(fn==='quoteExactInputSingleV2'){const [,input,amount]=tx.args;out=[volatileInputArithmetic({reserve0:r0,reserve1:r1,tokenInIndex:String(input).toLowerCase()===TOKENS.USDC?1:0,grossInput:amount,feeBps:30n}).formulaOutputUnits];}
  else throw Error('unexpected fixture method '+fn);
  return ABI.encodeFunctionResult(tx.fragment,out);
 },{wait:async()=>{now+=520},now:()=>now,fixture:true});
}
test('exact first two nonempty anchors, both amounts, 218 read max, all runtime fingerprints now pinned',()=>{
 assert.deepEqual(D.heads.map(h=>h.number),['77486951','77486952']);assert.deepEqual(D.principalUsdcUnits,['10000000','1000000000']);assert.equal(D.paths.length,20);assert.equal(D.maxReads,218);assert.equal(D.maxReadsPerHead,109);assert.equal(Object.keys(D.expectedCode).length,18);assert.equal(D.executable,false);
});
test('full two-head synthetic transport exercises 218 reads, 100 exact views, all 80 paths and contextual Aero arithmetic',async()=>{
 const a=await fixture();assert.equal(a.sourceType,'synthetic_transport_fixture');assert.equal(a.status,'observed');assert.equal(a.requests,218);assert.equal(a.quoteCalls,100);assert.equal(a.coverage.quotedRows,80);assert(a.cohorts.every(c=>c.requests===109&&c.quoteCalls===50&&c.canonicalRecheckMatched&&c.premiumReferenceBps==='5'));
 assert(a.cohorts.every(c=>c.rows.filter(r=>r.principalUnits==='10000000').length===20&&c.rows.filter(r=>r.principalUnits==='1000000000').length===20));
 for(const c of a.cohorts){const legs=[...new Map(c.rows.flatMap(r=>r.legs).filter(l=>l.venue==='aero-new').map(l=>[l.receiptJournalId,l])).values()];assert.equal(legs.length,10);assert(legs.every(l=>l.localArithmetic.matchesDirectView&&!l.localArithmetic.admission));}
 assert.equal((await replayEvidence(a,a.journal)).coverage.quotedRows,80);
});
test('first cohort provider error stops both future reads and preserves all 80 rows, no replacement or fallback',async()=>{
 const a=await fixture({failAt:10});assert.equal(a.status,'partial_or_unavailable');assert.equal(a.requests,10);assert.equal(a.coverage.unavailableRows,80);assert.equal(a.cohorts[1].failure,'earlier_cohort_failed');assert.equal(a.cohorts[1].requests,0);assert.equal((await replayEvidence(a,a.journal)).requests,10);
 const b=structuredClone(a);b.journal[0].headNumber=D.heads[1].number;await assert.rejects(replayEvidence(b,b.journal));
});
test('changed runtime fails closed for that pool in both fixed cohorts without replacement',async()=>{
 const changedPool=newAero.address,a=await fixture({changedPool});assert.equal(a.status,'observed_partial_coverage');assert.equal(a.coverage.quotedRows,48);assert.equal(a.coverage.unavailableRows,32);assert(a.cohorts.every(c=>c.poolMeta[changedPool].reason==='runtime_hash_changed'));assert.equal((await replayEvidence(a,a.journal)).coverage.quotedRows,48);
});
test('actual immutable temporal result and separate journal replay 218 reads, both anchors and all 80 negative routes',async()=>{
 const {readVerifiedEvidence}=await import('../cross-family-temporal-quote.mjs'),{createHash}=await import('node:crypto'),sha=b=>createHash('sha256').update(b).digest('hex');
 const path=new URL('../../docs/evidence/base-2026-12-31-cross-family-temporal-quote-result.json.gz',import.meta.url);
 const raw=gunzipSync(readFileSync(path),{maxOutputLength:1282770});assert.equal(raw.length,1282770);assert.equal(sha(raw),'e92b1ef66eeb154c5aeef5803d1e5ce09f90530d2a7ba3a2b252a9c22866096c');
 const a=await readVerifiedEvidence(path,'3ab04d2a862cc2e3af858f80ecd50474481a30f80aa4d8f5a992c44a98b1bfcf');
 const journal=gunzipSync(readFileSync(new URL('../../docs/evidence/base-2026-12-31-cross-family-temporal-quote-journal.jsonl.gz',import.meta.url)),{maxOutputLength:1038512});assert.equal(journal.length,1038512);assert.equal(sha(journal),'c4c474811c96f865a9551b27250f299e07fb9dbcc81793855e0ee1dbfab2892c');
 const r=await replayEvidence(a,journal.toString('utf8').trim().split('\n').map(JSON.parse));
 assert.equal(a.sourceType,'historical_direct_view_temporal_observation');assert.equal(r.requests,218);assert.equal(r.quoteCalls,100);assert.equal(r.coverage.quotedRows,80);assert.equal(r.status,'observed');
 const best=[];
 for(const c of r.cohorts){assert.equal(c.canonicalRecheckMatched,true);assert.equal(c.premiumReferenceBps,'5');assert.equal(c.requests,109);assert.equal(c.loanAvailability,'unknown');
  assert.equal(Object.values(c.poolMeta).flatMap(p=>Object.values(p.runtime)).filter(x=>x.priorFingerprintMatched===true).length,18);
  const aero=[...new Map(c.rows.flatMap(r=>r.legs).filter(l=>l.venue==='aero-new').map(l=>[l.receiptJournalId,l])).values()];assert.equal(aero.length,10);assert(aero.every(l=>l.context.feeBps==='30'&&l.localArithmetic.matchesDirectView&&!l.localArithmetic.admission));
  assert(c.rows.every(r=>BigInt(r.grossUsdcUnits)<0n&&BigInt(r.estimatedFeeOnlyUsdcUnits)<0n&&BigInt(r.estimatedAfterAssumedGasReserveUsdcUnits)<0n&&!r.executable));
  for(const p of ['10000000','1000000000'])best.push(c.rows.filter(r=>r.principalUnits===p).map(r=>BigInt(r.grossUsdcUnits)).reduce((a,b)=>a>b?a:b).toString());
 }
 assert.deepEqual(best,['-1918','-1062826','-1633','-1040164']);assert.equal(r.executable,false);assert.equal(r.combinedArithmeticVerified,false);
});

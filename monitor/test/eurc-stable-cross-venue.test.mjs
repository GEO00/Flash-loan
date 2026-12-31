import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {ABI,declaration,acquire,replayEvidence} from '../eurc-stable-cross-venue.mjs';
const D=declaration(),pools=D.pools,T=D.tokens;
const dual=JSON.parse(readFileSync(new URL('../../docs/evidence/base-2026-12-31-v3-dual-subscription-result.json',import.meta.url)));
const header=dual.journal.map(r=>JSON.parse(r.raw)).find(m=>m.params?.result?.hash===D.head.hash).params.result;
const prior=JSON.parse(gunzipSync(readFileSync(new URL('../../docs/evidence/base-2026-12-31-cross-family-quote-result.json.gz',import.meta.url))));
const code=new Map(prior.journal.filter(r=>r.method==='eth_getCode').map(r=>[r.params[0].toLowerCase(),r.result]));
function fixture({failAt=null,changeRuntime=null,clipPool=null}={}){
 let now=Date.parse('2026-12-31T00:00:00Z');
 return acquire(async req=>{
  if(req.id===failAt)throw Object.assign(Error('rate_limit'),{safeCode:'http_429'});
  if(req.method==='eth_chainId')return '0x2105';if(req.method==='eth_getBlockByNumber')return header;
  if(req.method==='eth_getCode'){const a=req.params[0].toLowerCase();return a===changeRuntime?'0x6001':code.get(a)??'0x6000';}
  const c=req.params[0],to=c.to.toLowerCase(),tx=ABI.parseTransaction({data:c.data}),fn=tx.name;let p=pools.find(p=>p.address===to),out;
  if(fn==='getPool'){p=pools.find(p=>p.factory===to&&(p.feePips!==null?p.feePips===Number(tx.args[2]):p.model==='legacy_stable'?tx.args[2]===true:p.tickSpacing===Number(tx.args[2])));out=[p.address];}
  else if(fn==='decimals')out=[6];else if(fn==='token0')out=[T.EURC];else if(fn==='token1')out=[T.USDC];else if(fn==='factory')out=[p.factory];else if(fn==='fee')out=[p.feePips];else if(fn==='stable')out=[true];else if(fn==='tickSpacing')out=[1];else if(fn==='FLASHLOAN_PREMIUM_TOTAL')out=[5];
  else if(fn==='quoteExactInputSingle'){const [from,,amount,fee]=tx.args[0];p=pools.find(p=>p.view===to&&(p.feePips??p.tickSpacing)===Number(fee));out=[amount*999n/1000n,p.address===clipPool?4295128740n:1n<<96n,0,10000];}
  else if(fn==='getAmountsOut'){const [amount,route]=tx.args;assert.equal(route[0].stable,true);out=[[amount,amount*999n/1000n]];}
  else throw Error('unexpected '+fn);
  return ABI.encodeFunctionResult(tx.fragment,out);
 },{wait:async()=>{now+=520},now:()=>now,fixture:true});
}
test('six prior registered EURC pools and exact 60-row scope, dynamic stable/Slipstream fee unknown',()=>{
 assert.equal(D.head.number,'77474371');assert.equal(D.pools.length,6);assert.equal(D.paths.length,30);assert.equal(D.maxReads,122);assert.deepEqual(D.principalUsdcUnits,['10000000','1000000000']);assert.equal(D.pools.filter(p=>p.feePips===null).length,2);assert.equal(D.executable,false);
});
test('full synthetic 122 reads/72 views, all 60 ordered closures, exact journal replay',async()=>{
 const a=await fixture();assert.equal(a.status,'observed');assert.equal(a.sourceType,'synthetic_transport_fixture');assert.equal(a.requests,122);assert.equal(a.quoteCalls,72);assert.equal(a.coverage.quotedRows,60);assert(a.rows.every(r=>r.status==='quoted_historical_only'&&BigInt(r.grossUsdcUnits)<0n&&!r.executable));assert.equal((await replayEvidence(a,a.journal)).coverage.quotedRows,60);
 assert(a.rows.flatMap(r=>r.legs).filter(l=>l.venue==='aerodrome-slipstream-v1'||l.venue==='aerodrome-classic').every(l=>l.poolFeePipsReference===null));
});
test('shared factory mismatch is never reread and both associated venues unavailable; clipped quoter withheld',async()=>{
 let a=await fixture({changeRuntime:pools[0].factory});assert.equal(a.coverage.quotedRows,24);assert.equal(a.journal.filter(r=>r.method==='eth_getCode'&&r.params[0].toLowerCase()===pools[0].factory).length,1);assert(a.rows.filter(r=>r.poolIds.some(id=>pools.slice(0,2).some(p=>p.address===id))).every(r=>r.status!=='quoted_historical_only'));
 a=await fixture({clipPool:pools[0].address});assert.equal(a.coverage.quotedRows,40);assert(a.rows.filter(r=>r.poolIds.includes(pools[0].address)).every(r=>r.status!=='quoted_historical_only'));await replayEvidence(a,a.journal);
});
test('provider 429 fail-stop and malformed receipt rejection; all planned rows remain visible',async()=>{
 const a=await fixture({failAt:8});assert.equal(a.requests,8);assert.equal(a.coverage.unavailableRows,60);assert.equal(a.failure,'http_429');assert.equal(a.canonicalRecheckMatched,false);await replayEvidence(a,a.journal);const b=structuredClone(a);b.journal[1].params=['latest',false];await assert.rejects(replayEvidence(b,b.journal));
});
test('actual immutable EURC observation independently replays 102 reads, 24 quoted and 36 unavailable rows',async()=>{
 const {readVerifiedEvidence}=await import('../eurc-stable-cross-venue.mjs'),{createHash}=await import('node:crypto'),sha=b=>createHash('sha256').update(b).digest('hex');
 const result=new URL('../../docs/evidence/base-2026-12-31-eurc-stable-cross-venue-result.json.gz',import.meta.url),raw=gunzipSync(readFileSync(result),{maxOutputLength:539995});
 assert.equal(raw.length,539995);assert.equal(sha(raw),'807c96f59970444b22a95318f5d412daf613afd9235121d72089112fbd4d259a');
 const a=await readVerifiedEvidence(result,'2ad7c8ec67369f12217b780bd347da3e69ebe5b4797ebc4a2363c6257f305840');
 const j=gunzipSync(readFileSync(new URL('../../docs/evidence/base-2026-12-31-eurc-stable-cross-venue-journal.jsonl.gz',import.meta.url)),{maxOutputLength:424517});assert.equal(j.length,424517);assert.equal(sha(j),'f89c4e5c8922429b93864071148d7c2175856105031424edd95749f96f49cebb');
 const r=await replayEvidence(a,j.toString('utf8').trim().split('\n').map(JSON.parse));
 assert.equal(a.sourceType,'historical_direct_view_observation');assert.equal(r.requests,102);assert.equal(r.quoteCalls,52);assert.equal(r.coverage.quotedRows,24);assert.equal(r.coverage.unavailableRows,36);assert.equal(r.canonicalRecheckMatched,true);assert.equal(r.premiumReferenceBps,'5');
 assert.equal(Object.values(r.poolMeta).filter(p=>p.status==='identity_observed').length,6);assert.equal(r.journal.filter(x=>x.error==='contract_revert').length,20);
 assert.equal(r.rows.filter(x=>x.status==='first_leg_unavailable').length,20);assert.equal(r.rows.filter(x=>x.status==='second_leg_unavailable').length,16);
 for(const [p,best] of [['10000000',-3100n],['1000000000',-496257n]]){const rows=r.rows.filter(x=>x.principalUnits===p&&x.status==='quoted_historical_only');assert.equal(rows.length,12);assert(rows.every(x=>BigInt(x.grossUsdcUnits)<0n&&BigInt(x.estimatedFeeOnlyUsdcUnits)<0n&&BigInt(x.estimatedAfterAssumedGasReserveUsdcUnits)<0n));assert.equal(rows.map(x=>BigInt(x.grossUsdcUnits)).reduce((a,b)=>a>b?a:b),best);}
 assert.equal(r.loanAvailability,'unknown');assert.equal(r.actualExecutionGasUsdcUnits,null);assert.equal(r.combinedArithmeticVerified,false);assert.equal(r.executable,false);
});

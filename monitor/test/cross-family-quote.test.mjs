import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {ABI,declaration,acquire,replayEvidence} from '../cross-family-quote.mjs';
import {TOKENS} from '../cross-family-scope.mjs';
const D=declaration(),pools=D.pools;
const dual=JSON.parse(readFileSync(new URL('../../docs/evidence/base-2026-12-31-v3-dual-subscription-result.json',import.meta.url)));
const header=dual.journal.map(r=>JSON.parse(r.raw)).find(m=>m.params?.result?.hash===D.head.hash).params.result;
const v3=JSON.parse(gunzipSync(readFileSync(new URL('../../docs/evidence/base-2026-12-31-v3-four-pool-quote-result.json.gz',import.meta.url))));
const codes=new Map(v3.journal.filter(r=>r.method==='eth_getCode').map(r=>[r.params[0].toLowerCase(),r.result]));
function fixture({failAt=null}={}){
 let now=Date.parse('2026-12-31T00:00:00Z');
 return acquire(async req=>{
  if(req.id===failAt)throw Object.assign(Error('refused'),{safeCode:'http_429'});
  if(req.method==='eth_chainId')return '0x2105';
  if(req.method==='eth_getBlockByNumber')return header;
  if(req.method==='eth_getCode')return codes.get(req.params[0].toLowerCase())??'0x6000';
  const c=req.params[0],to=c.to.toLowerCase(),tx=ABI.parseTransaction({data:c.data}),fn=tx.name,p=pools.find(p=>[p.factory,p.address,p.view].includes(to));let out;
  if(fn==='decimals')out=[to===TOKENS.WETH?18:6];
  else if(fn==='getPool'||fn==='getPair')out=[p.address];
  else if(fn==='token0')out=[TOKENS.WETH];
  else if(fn==='token1')out=[TOKENS.USDC];
  else if(fn==='fee')out=[100];
  else if(fn==='stable')out=[false];
  else if(fn==='factory')out=[p.factory];
  else if(fn==='FLASHLOAN_PREMIUM_TOTAL')out=[5];
  else if(fn==='quoteExactInputSingle')out=[tx.args[0][0].toLowerCase()===TOKENS.USDC?6000000000000000n:9900000n,1n<<96n,0,10000];
  else if(fn==='getAmountsOut')out=[[tx.args[0],tx.args[1][0]?.from?.toLowerCase()===TOKENS.USDC||String(tx.args[1][0]).toLowerCase()===TOKENS.USDC?6000000000000000n:9900000n]];
  else throw Error('unexpected fixture method '+fn);
  return ABI.encodeFunctionResult(tx.fragment,out);
 },{wait:async()=>{now+=520},now:()=>now,fixture:true});
}
test('declaration pins exact known historical head, 79-read cap, twenty closures and matching-context fee query',()=>{
 assert.equal(D.head.number,'77474371');assert.equal(D.paths.length,20);assert.equal(D.maxReads,79);assert.equal(D.maxQuotes,25);assert.equal(D.newAeroContext.feeSenderArgument,pools.find(p=>p.venue==='aero-new').view);assert.equal(D.executable,false);
});
test('synthetic transport retains all 20 rows, rejects changed new Aero fingerprint, obtains 12 other distinct direct views and replays exact receipts',async()=>{
 const a=await fixture();assert.equal(a.sourceType,'synthetic_transport_fixture');assert.equal(a.status,'observed_partial_coverage');assert.equal(a.failure,null);assert.equal(a.canonicalRecheckMatched,true);assert.equal(a.coverage.quotedRows,12);assert.equal(a.coverage.unavailableRows,8);assert.equal(a.quoteCalls,16);assert.equal(a.rows.length,20);assert.equal(a.premiumReferenceBps,'5');
 assert.equal(a.poolMeta[pools.find(p=>p.venue==='aero-new').address].reason,'runtime_hash_changed');assert(a.rows.filter(r=>r.status==='quoted_historical_only').every(r=>r.grossUsdcUnits==='-100000'&&r.estimatedFeeOnlyUsdcUnits==='-105000'&&r.estimatedAfterAssumedGasReserveUsdcUnits==='-155000'&&!r.executable));
 assert.equal((await replayEvidence(a,a.journal)).coverage.quotedRows,12);
});
test('transport 429 stops further reads, retains all unpriced rows, raw replay rejects tampering',async()=>{
 const a=await fixture({failAt:8});assert.equal(a.failure,'http_429');assert.equal(a.requests,8);assert.equal(a.rows.length,20);assert.equal(a.canonicalRecheckMatched,false);assert.equal(a.quoteCalls,0);
 assert.equal((await replayEvidence(a,a.journal)).requests,8);
 for(const mutate of [r=>r.journal[0].params=['malformed'],r=>r.journal[1].startedAt=r.journal[0].finishedAt,r=>r.rows[0].status='quoted_historical_only',r=>r.declarationSHA256='0'.repeat(64)]){
  const b=structuredClone(a);mutate(b);await assert.rejects(replayEvidence(b,b.journal));
 }
});
test('actual immutable 79-read cross-family result and independent raw journal reconstitute every route and contextual Aero view',async()=>{
 const {readVerifiedEvidence}=await import('../cross-family-quote.mjs');
 const {createHash}=await import('node:crypto');const sha=b=>createHash('sha256').update(b).digest('hex');
 const result=new URL('../../docs/evidence/base-2026-12-31-cross-family-quote-result.json.gz',import.meta.url);
 const archive=await readVerifiedEvidence(result,'e61b5626d74becc21921053fc5c781dbd59a568a71c983852d82b2ec69227719');
 const resultBytes=gunzipSync(readFileSync(result),{maxOutputLength:556264});assert.equal(resultBytes.length,556264);assert.equal(sha(resultBytes),'1c9f5c6bae5b6ef710b12e6eaf08151ed583028d46df5ae1c76534b1203e4116');
 const journal=gunzipSync(readFileSync(new URL('../../docs/evidence/base-2026-12-31-cross-family-quote-journal.jsonl.gz',import.meta.url)),{maxOutputLength:493277});
 assert.equal(journal.length,493277);assert.equal(sha(journal),'eec60c6ccf5e102c250b39ad0d94cbdd7515905fe02b4e8dae911ebb64749258');
 const replay=await replayEvidence(archive,journal.toString('utf8').trim().split('\n').map(JSON.parse));
 assert.equal(archive.sourceType,'historical_direct_view_observation');assert.equal(replay.requests,79);assert.equal(replay.quoteCalls,25);assert.equal(replay.coverage.quotedRows,20);assert.equal(replay.premiumReferenceBps,'5');assert.equal(replay.canonicalRecheckMatched,true);
 assert(replay.rows.every(r=>BigInt(r.grossUsdcUnits)<0n&&BigInt(r.estimatedFeeOnlyUsdcUnits)<0n&&BigInt(r.estimatedAfterAssumedGasReserveUsdcUnits)<0n));
 assert.equal(replay.rows.map(r=>BigInt(r.grossUsdcUnits)).sort((a,b)=>a>b?-1:a<b?1:0)[0],-2046n);
 const aeroLegs=[...new Map(replay.rows.flatMap(r=>r.legs).filter(l=>l.venue==='aero-new').map(l=>[l.receiptJournalId,l])).values()];
 assert.equal(aeroLegs.length,5);assert(aeroLegs.every(l=>l.context.feeBps==='30'&&l.localArithmetic.matchesDirectView&&!l.localArithmetic.admission));
 assert.equal(replay.loanAvailability,'unknown');assert.equal(replay.actualExecutionGasUsdcUnits,null);assert.equal(replay.combinedArithmeticVerified,false);assert.equal(replay.executable,false);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {readVerifiedEvidence} from '../weth-prospective-spot-runner.mjs';
const pins=Object.freeze({resultGzipSHA:'949d370210d54d37b5da31efec60ac10bc1b9315eb634df0d141a34bdb6ebeb5',resultRawSHA:'6009308ad6f7722f539f584ac73c4ff3bcf73681604fce2e858b45b3b4cf9787',journalGzipSHA:'5d823ff01ca0588f6e3641b444b1981572b8cdaf9ca664b4925d3c9d38192141',journalRawSHA:'e34b04392f5581ff2063908c934d54cc99646439dd2ad710d680695f61be4af0'});
test('actual compressed-only fresh WETH exact historical parent/event spot screen: 23 receipts, all 48 ceilings, 2 tiny gross only',async()=>{
 const a=await readVerifiedEvidence(pins);
 assert.equal(a.status,'observed_aggregate_spot_liquidity_only');assert.equal(a.failure,null);assert.equal(a.sourceType,'actual_historical_aggregate_spot_liquidity');assert.equal(a.requests,23);
 assert.equal(a.startedAt,'2026-12-31T06:55:14.745Z');assert.equal(a.finishedAt,'2026-12-31T06:55:33.887Z');assert.equal(Date.parse(a.finishedAt)-Date.parse(a.startedAt),19142);
 assert.equal(Math.min(...a.journal.slice(1).map((r,i)=>Date.parse(r.startedAt)-Date.parse(a.journal[i].finishedAt))),535);
 assert.deepEqual(a.coverage,{plannedRows:48,plannedPoolHeads:8,plannedSubcalls:70,completeHeads:2,observedPoolHeads:8,grossNonpositiveCeilings:46,referenceFeeNonpositiveCeilings:2,assumedReserveNonpositiveCeilings:0,inconclusiveCeilings:0,withheldRows:0});
 assert.deepEqual(a.blocks.map(b=>[b.head.number,b.head.hash,b.observation.premiumReferenceBps,b.canonicalRecheckMatched]),[['77547769','0x98b4246f901f6165ed4ccdfa1502c152f581d19319de86bfc3b9e9bc74303961','5',true],['77547770','0x9923f9ff6e9dfd7a91cd9edf0e0ef21a2dac9c9fb78c03ccbbc880cf2591eae6','5',true]]);
 const spot=b=>b.observation.pools.map(p=>[p.venue,p.feePips,p.sqrtPriceX96,p.tick,p.activeLiquidity]);
 const parent=[['pancakeswap-v3',100,'3209759484537010098781816',-202288,'211969617374382846'],['uniswap-v3',100,'3209783486200608113219328',-202288,'30218625551143580'],['pancakeswap-v3',500,'3209546339705677262330416',-202290,'25064926499539964'],['uniswap-v3',500,'3209576713313081107007921',-202290,'1144538323126796422']];
 assert.deepEqual(spot(a.blocks[0]),parent);assert.deepEqual(spot(a.blocks[1]),[['pancakeswap-v3',100,'3210158742897692096149126',-202286,'211969580610116659'],...parent.slice(1)]);
 const rows=a.blocks.flatMap(b=>b.rows),positives=rows.filter(r=>BigInt(r.grossUpperUsdcUnits)>0n);
 assert.deepEqual(positives.map(r=>[r.principalUnits,r.grossUpperUsdcUnits,r.afterReferenceFeeUpperUsdcUnits,r.afterReferenceFeeAndAssumedReserveUpperUsdcUnits,r.status]),[['10000000','337','-4663','-54663','conditional_ceiling_reference_fee_nonpositive'],['1000000000','33797','-466203','-516203','conditional_ceiling_reference_fee_nonpositive']]);
 // Continuous rational relaxation is an upper ceiling for each integer
 // composition under the same fixed-fee initial-marginal assumptions.
 // Exact cross-products, no floating point or extrapolated executed quote.
 for(const b of a.blocks)for(const x of b.observation.pools)for(const y of b.observation.pools){
  if(x.poolId===y.poolId)continue;
  const numerator=BigInt(y.sqrtPriceX96)**2n*(1000000n-BigInt(x.feePips))*(1000000n-BigInt(y.feePips));
  const denominator=BigInt(x.sqrtPriceX96)**2n*1000000n**2n;
  assert.ok(numerator*10000n<=denominator*(10000n+BigInt(b.observation.premiumReferenceBps)));
 }
 assert.ok(rows.every(r=>r.loanAvailability==='unknown'&&r.actualExecutionGasUsdcUnits===null&&r.exactQuoteAttempted===false&&r.currentVerified===false&&r.candidateEligible===false&&r.executable===false));
 for(const k of ['independentDirectGetterParityAtNewHeads','providerCompletenessProven','sourceBytecodeEquivalent','transactionBoundaryStateVerified','exactQuoteAttempted','currentVerified','candidateEligible','executable'])assert.equal(a[k],false);
 await assert.rejects(readVerifiedEvidence({...pins,resultRawSHA:'0'.repeat(64)}),/archive_raw_digest/);
});

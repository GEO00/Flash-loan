import test from 'node:test';
import assert from 'node:assert/strict';
import {readVerifiedEvidence as stateReplay} from '../v4-published-cycle-runner.mjs';
import {readVerifiedEvidence as quoteReplay} from '../v4-published-cycle-quotes-runner.mjs';
import {conditionalV4PublishedCycle} from '../v4-published-cycle-marginal.mjs';
const evidence=(profile,n)=>new URL('../../docs/evidence/base-2026-12-31-v4-published-cycle-'+profile+'-'+n,import.meta.url);
test('actual 43-read V4 state replays both heads and conditional gain without quote admission',()=>{
 const r=stateReplay(evidence('state','result.json.gz'),'d37d84812b2359fa8644b9ab11ebaac952a42ae5a5e2cec1cb2166fddd5ba019','1508465bb87f06eb383f6762827c178c17e064210dee695c64d5e4fff3f783c0',evidence('state','journal.jsonl.gz'),'55f4c2d85bb980da148d5b1959735e3d0e8735d09a099b6252e5ac6801be8265','3dd36d4f50bd0c634ddbaff4eb822441e4a863c14dde9f6a1ecc6e7f077f9c1d');
 assert.equal(r.requests,43);assert.equal(r.failure,null);assert.equal(r.projection.fixture,false);assert.equal(r.hookedLegQueried,false);
 const s=Object.fromEntries(Object.entries(r.projection.headViews).map(([k,v])=>[k,conditionalV4PublishedCycle(v.keys.map(x=>x.state))]));assert.equal(s.parent.forward.marginalDifferencePartsPerBillion,'8181298');assert.equal(s.event.forward.marginalDifferencePartsPerBillion,'2838847');assert.equal(s.parent.reverse.marginalDifferencePartsPerBillion,'-9542482');assert.equal(s.event.reverse.marginalDifferencePartsPerBillion,'-4265990');assert.equal(s.event.candidateEligible,false);
});
test('actual 45-read quote grid retains all 12 observed rows, seven gross positive, zero above sensitivity costs',()=>{
 const r=quoteReplay(evidence('quotes','result.json.gz'),'14a377ca2ddb8ee071e375227be1f5cb3b126709b7df1d3c584837353c499326','3ec6a2539150bb3f0dd868eaf2e1979572bf7bbfdca6ae249c1acd4ab86677a4',evidence('quotes','journal.jsonl.gz'),'1aa8175d9899490196d759796d0280cd2fd01cd1ec729a01b9d75c5cc68eeeef','50259b815d59113933c9728b4463da5f25a9e33f1f78bd4c61e5a12a94432ec6');
 assert.equal(r.requests,45);assert.equal(r.quoteAttempts,36);assert.equal(r.failure,null);assert.equal(r.projection.fixture,false);assert.equal(r.projection.completedRows,12);assert.equal(r.projection.positiveGrossRows,7);assert.equal(r.projection.positiveIllustrativeAfterCostRows,0);assert.deepEqual(r.projection.rows.map(x=>x.costProjection.grossDeltaUnits),['189','352','673','680','-1337','-13299','55','85','19','-644','-3967','-18473']);
 for(const k of ['actualNativeSettlementVerified','settledInputVerified','allInCostVerified','actualProfitDetermined','candidateEligible','currentVerified','executable'])assert.equal(r[k],false);
});

test('actual 17-read oracle cost reference is 977 micro-USDC, higher than every nominal gross row',async()=>{
 const {readVerifiedEvidence}=await import('../v4-published-cost-reference-runner.mjs');
 const base=n=>new URL('../../docs/evidence/base-2026-12-31-v4-published-cost-reference-'+n,import.meta.url);
 const r=readVerifiedEvidence(base('result.json.gz'),'8a35307a92a03eafbd8aa15fa8e80f4b5315c765b6b659a614a7b8b201fbca45','9758ec2cac1ee3d4cd84f9b1830eb88a4ee47db235d0c42c6207700fcf9470dd',base('journal.jsonl.gz'),'8ab2587e47398cf92b5b5c6080fc4f61d2e7d8f85e0cabca793db564db248cd1','78f9f9f10e6dfa0ed679fc3871536a8adecc09690b5cd2c3b20f0c17850eb788');
 assert.equal(r.requests,17);assert.equal(r.failure,null);assert.equal(r.projection.canonicalRecheckMatched,true);
 for(const row of r.projection.rows){assert.equal(row.originalReceiptGasSubsetReferenceUsdcUnits,'977');assert.equal(row.wethPrice,'265433000000');assert.equal(row.usdcPrice,'99980000');assert.ok(BigInt(row.originalReceiptGasSubsetReferenceUsdcUnits)>680n);}
 assert.equal(r.executable,false);
});

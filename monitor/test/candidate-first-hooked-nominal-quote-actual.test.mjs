import test from 'node:test';
import assert from 'node:assert/strict';
import {readVerifiedEvidence} from '../candidate-first-hooked-nominal-quote-runner.mjs';
const file=n=>new URL('../../docs/evidence/base-2027-01-01-first-candidate-hooked-nominal-quote-'+n,import.meta.url);
test('actual nonzero-hook historical quote archive preserves sign change and unknown settlement',()=>{
 const a=readVerifiedEvidence(file('result.json.gz'),'34651c93fd9b75957d3391099187b443585a7e841f5b5e516f7de97dab92e1ad','3e3fc48de73d0090802b4ad0c82362c18ddc854dc1ca13b5250079c8caff8eb3',file('journal.jsonl.gz'),'c8eb018f16f89e4945ec41e0ef7e77456b36e1de84664ceafda6a0f7f690d340','43bb353f07761b62d442112ee222cfad02c99089e458f6448b356c216a82f0ab');
 assert.equal(a.fixture,false);assert.equal(a.requests,40);assert.equal(a.failure,null);
 assert.equal(a.status,'observed_historical_nominal_reference_only');
 const p=a.projection;assert.equal(p.canonicalRecheckMatched,true);assert.equal(p.maximumOrigins,41);
 assert.equal(p.nominalQuoteOrigins,5);assert.equal(p.canonicalNominalQuoteRows,6);
 const {parent,event}=p.anchors;
 for(const x of [parent,event]){
  assert.equal(x.scope,'exact_block_end_not_transaction_prestate');
  assert.equal(x.v3FullInputVerified,false);assert.equal(x.permissionlessSettlementVerified,false);assert.equal(x.allInProfitVerified,false);
  assert.equal(x.hookStartObservedUnixSeconds,'1792580400');
  assert.equal(x.v4Observed.fullSpecifiedSimulatedDeltaConditional,true);
  assert.equal(x.v3.v3FullInputVerified,false);
  assert.equal(x.v3.requestedInputRaw,'1499117');assert.equal(x.v4Observed.requestedInputRaw,'19709117344370735360');
 }
 assert.equal(parent.v3.amountOut,'19709117344370735360');
 assert.equal(parent.v3.nominalOutputMinusEmittedRaw,'0');
 assert.equal(parent.v4Observed.amountOut,'1502519');assert.equal(parent.v4Observed.nominalOutputMinusEmittedRaw,'873');
 assert.equal(parent.v4Chained.provenance,'reused_same_anchor_fixed_v4');
 assert.equal(parent.v4Chained.nominalOutputMinusRequestedV3InputRaw,'3402');
 assert.equal(event.v3.amountOut,'19643339558052056501');
 assert.equal(event.v3.nominalOutputMinusEmittedRaw,'-65777786318678859');
 assert.equal(event.v4Observed.amountOut,'1501605');assert.equal(event.v4Observed.nominalOutputMinusEmittedRaw,'-41');
 assert.equal(event.v4Chained.requestedInputRaw,event.v3.amountOut);
 assert.equal(event.v4Chained.amountOut,'1496594');assert.equal(event.v4Chained.nominalOutputMinusRequestedV3InputRaw,'-2523');
 assert.equal(BigInt(parent.v4Chained.amountOut)-BigInt(event.v4Chained.amountOut),5925n);
 assert.equal(3402n-1685n,1717n);assert.equal(2529n-1685n,844n);assert.equal(-2523n-1685n,-4208n);
});

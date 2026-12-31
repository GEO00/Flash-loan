import test from 'node:test';
import assert from 'node:assert/strict';
import {readVerifiedEvidence} from '../weth-prospective-range-runner.mjs';
const root=new URL('../../docs/evidence/',import.meta.url),p='base-2026-12-31-weth-prospective-range-';
test('actual prospective 300-block cohort preserves missing negative stratum and exact positive anchor',()=>{
 const a=readVerifiedEvidence(new URL(p+'result.json.gz',root),'24a8055a646f219c00fbfe72f756dc7dc4258cd91f22a8ba30b8acfe025d4b82','1f523174ef3060b44f99bd6abe826e8d07b31dd07b4fd3375810c433445541e7',
 new URL(p+'journal.jsonl.gz',root),'822d84cd2118704b389655349c6f5d6772609d9ef5620032f2960fd9a4663769','5be9095c3c221ad16f1d846b227c887c0aed9cc328a2af5ca18f2966f4356f9c');
 assert.equal(a.sourceType,'actual_historical_range_flow_only');assert.equal(a.status,'observed_historical_range_flow_only');assert.equal(a.failure,null);assert.equal(a.requests,42);
 const p1=a.projection;assert.equal(p1.anchor.number,'77548052');assert.deepEqual(p1.window,{firstBlock:'77547743',lastBlock:'77548042'});
 assert.equal(p1.completedRangeBlocks,300);assert.equal(p1.blocks.flatMap(b=>b.cells).length,1200);assert.equal(p1.returnedLogCount,75);
 const swaps=p1.returnedLogs.filter(x=>x.kind==='Swap');assert.equal(swaps.length,69);
 assert.deepEqual(p1.selection.map(s=>[s.sign,s.eligibleRows,s.selected?.signedNativeUsdcDeltaUnits??null]),[['positive',1,'1068295668'],['negative',0,null]]);
 assert.equal(p1.exactAnchorsReconciled,1);assert.equal(p1.anchors[0].event.number,'77547770');assert.equal(p1.anchors[0].parent.number,'77547769');
 assert.equal(p1.anchors[0].exactLogIdentityMatched,true);assert.equal(a.providerCompletenessProven,false);assert.equal(a.currentVerified,false);assert.equal(a.exactQuoteAttempted,false);assert.equal(a.executable,false);
 assert.equal(Math.min(...a.journal.slice(1).map((r,i)=>Date.parse(r.startedAt)-Date.parse(a.journal[i].finishedAt))),527);
});

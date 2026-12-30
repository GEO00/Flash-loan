import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {evaluateObservedTriangleSizes,readObservedTriangleSizes} from '../triangle-size-research.mjs';
const fixture=new URL('../../docs/evidence/base-2026-12-30-triangle-result.json',import.meta.url);
const archive=JSON.parse(await readFile(fixture,'utf8'));
const report=i=>structuredClone(archive.samples[i].report);
const evaluate=(...archives)=>evaluateObservedTriangleSizes(archives,{safetyMarginUsdcUnits:'50000'});
const known=r=>r.groups.flatMap(g=>g.paths).filter(p=>p.bestObservedComparableSizeUnits!==null);
const targetPath=['0x72ab388e2e2f6facef59e3c3fa2c4e29011c2d38','0xc211e1f853a898bd1302385ccde55f33a8c4b3f3','0xb94b22332abf5f89877a14cc88f2abc48c34b3df'];
const matching=r=>r.groups.flatMap(g=>g.paths).find(p=>p.legs.every((l,i)=>l.address===targetPath[i]));
const targetRow=r=>r.routes.find(p=>p.status==='quoted'&&p.legs.every((l,i)=>l.address===targetPath[i]));
function adjustReturn(r,delta){
 const q=targetRow(r),d=BigInt(delta),e=q.candidateEvidence;
 for(const [obj,key] of [[q,'returnedUnits'],[q.legs[2],'amountOutUnits'],[e,'returnedUnits'],[e.legs[2],'amountOutUnits'],[q,'grossUsdcUnits'],[q,'estimatedNetUsdcUnits']])obj[key]=String(BigInt(obj[key])+d);
 if(BigInt(q.estimatedNetUsdcUnits)>0n){q.assessment='historical_positive_estimate_only';q.reasonCodes=['positive_under_supplied_costs_only'];}
}
test('actual observations: exact same-block ordered pools at both sizes, no positive after costs',async()=>{
 const r=await readObservedTriangleSizes([fixture],{safetyMarginUsdcUnits:'50000'});
 assert.deepEqual(r.summary,{declaredSamples:3,analyzedSamples:2,unavailableOrRejectedSamples:1,scopes:1,quotedDistinctPaths:49,comparablePaths:10,positiveResearchPaths:0});
 assert.match(r.archiveSHA256[0],/^[0-9a-f]{64}$/);
 assert.equal(r.sampleStatuses[2].status,'unavailable_report');
 const g=r.groups[0];
 assert.deepEqual(g.principalGridUnits,['100000000','1000000000']);
 assert.equal(g.block.hash,'0x2dc52ed7d37dc820ef69f7b2cf5bf65bced2ab52a5e02f39ce05476bf7e183b0');
 assert.equal(g.paths.filter(x=>x.status==='insufficient_comparable_sizes').length,39);
 assert.ok(g.paths.every(x=>x.executable===false&&x.positiveResearchSizeUnits===null));
 assert.ok(known(r).every(x=>x.bestObservedComparableSizeUnits==='100000000'&&x.completeSizeCoverage&&x.observations.every(o=>o.feeBps==='5'&&o.gasReserveUnits==='50000')));
 // Each observed same-path gross return ratio deteriorated at the larger size.
 assert.ok(known(r).every(p=>{const [small,large]=p.observations;return BigInt(large.grossUsdcUnits)*BigInt(small.principalUnits)<BigInt(small.grossUsdcUnits)*BigInt(large.principalUnits);}));
 const p=matching(r);
 assert.deepEqual(p.observations.map(x=>x.netAfterMarginUsdcUnits),['-175354','-1404371']);
 assert.equal(p.bestObservedNetAfterMarginUsdcUnits,'-175354');
 assert.ok(g.paths.filter(x=>!x.completeSizeCoverage).every(p=>p.observations.some(o=>o.status==='not_observed_or_pruned'||o.status==='quote_unavailable')));
});
test('identical repeats are provenance only and cannot create two sizes',()=>{
 const r=evaluate(report(0),report(0));
 assert.equal(r.summary.comparablePaths,0);
 assert.equal(r.summary.quotedDistinctPaths,30);
 assert.ok(r.groups[0].paths.every(p=>p.observations[0].sources.length===2));
});
test('constructed changed quote at identical path, block and amount is conflict, not a better price',()=>{
 const a=report(0),b=report(0);adjustReturn(b,1n);
 const r=evaluate(a,b,report(1)),p=matching(r);
 assert.equal(p.status,'conflicting_observations');
 assert.equal(p.bestObservedComparableSizeUnits,null);
 assert.equal(p.observations[0].status,'conflicting_observations');
 assert.equal(p.observations[0].sources.length,2);
});
test('constructed changed block hash cannot merge otherwise identical path sizes',()=>{
 const a=report(0),b=report(1);
 const moved=JSON.parse(JSON.stringify(b).replaceAll(b.block.hash,'0x'+'a'.repeat(64)));
 const r=evaluate(a,moved);
 assert.equal(r.groups.length,2);
 assert.equal(r.summary.comparablePaths,0);
});
test('constructed gas assumption change remains visible without ranking mismatched budgets',()=>{
 const b=report(1);b.requested.gasReserveUsdc='0.10';
 for(const q of b.routes.filter(x=>x.status==='quoted')){
  q.candidateEvidence.gasReserveUnits='100000';
  q.candidateEvidence.gasBasis.amountUnits='100000';
  q.estimatedNetUsdcUnits=String(BigInt(q.estimatedNetUsdcUnits)-50000n);
 }
 const p=matching(evaluate(report(0),b));
 assert.equal(p.status,'incomparable_cost_assumptions');
 assert.equal(p.bestObservedComparableSizeUnits,null);
});
test('constructed unknown gas retains gross but leaves size selection unavailable',()=>{
 const b=report(1);b.requested.gasReserveUsdc=null;
 for(const q of b.routes.filter(x=>x.status==='quoted')){
  q.candidateEvidence.gasReserveUnits=null;q.candidateEvidence.gasBasis=null;
  q.estimatedNetUsdcUnits=null;q.assessment='gross_nonpositive';
  q.reasonCodes=['non_positive_before_costs','gas_reserve_unknown'];
 }
 const p=matching(evaluate(report(0),b));
 assert.equal(p.status,'insufficient_comparable_sizes');
 assert.equal(p.observations[1].status,'quoted_costs_or_eligibility_unknown');
 assert.equal(p.observations[1].netAfterMarginUsdcUnits,null);
});
test('constructed positive boundary: safety margin must be exceeded, always non-executable',()=>{
 const a=report(0),b=report(1);const q=targetRow(a);
 adjustReturn(a,50000n-BigInt(q.estimatedNetUsdcUnits));
 let p=matching(evaluate(a,b));
 assert.equal(p.bestObservedNetAfterMarginUsdcUnits,'0');
 assert.equal(p.positiveResearchSizeUnits,null);
 adjustReturn(a,1n);
 p=matching(evaluate(a,b));
 assert.equal(p.bestObservedNetAfterMarginUsdcUnits,'1');
 assert.equal(p.status,'positive_observed_research_only');
 assert.equal(p.positiveResearchSizeUnits,'100000000');
 assert.equal(p.executable,false);
});
test('tampered archive fails closed and explicit margin/bounds are enforced',()=>{
 const b=report(1);targetRow(b).candidateEvidence.legs[0].amountOutUnits='0';
 const r=evaluate(report(0),b);
 assert.equal(r.sampleStatuses[1].status,'malformed_rows');
 assert.equal(r.summary.comparablePaths,0);
 assert.throws(()=>evaluateObservedTriangleSizes([archive]),/margin/);
 assert.throws(()=>evaluateObservedTriangleSizes([archive],{safetyMarginUsdcUnits:0}),/margin/);
 assert.throws(()=>evaluateObservedTriangleSizes(Array(9).fill(archive),{safetyMarginUsdcUnits:'0'}),/count/);
});

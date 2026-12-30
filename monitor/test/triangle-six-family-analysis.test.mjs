import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {analyzeTriangleArchive} from '../triangle-analysis.mjs';
import {analyzeSixFamilyArchive} from '../triangle-six-family-analysis.mjs';
import {SIX_FAMILY_PROFILE,SIX_FAMILY_IDS,SIX_FAMILY_SLOTS} from '../triangle-profile.mjs';
import {UNISWAP_V2_ROUTER,UNISWAP_V2_FACTORY} from '../venues/uniswap-v2.mjs';
import {TRIANGLE_INTERMEDIATES} from '../triangle-assets.mjs';
const baseline=JSON.parse(await readFile(new URL('../../docs/evidence/base-2026-12-30-triangle-result.json',import.meta.url),'utf8'));
const legacy=()=>structuredClone(baseline.samples[0].report);
const named=({v2=false}={})=>{
 const r=legacy();r.graphProfile=SIX_FAMILY_PROFILE;r.requested.parallelism=1;r.rpcScheduling={parallelism:1,paceMs:500,peakInFlight:1};r.headLagBlocks=String(BigInt(r.observedHead.number)-BigInt(r.block.number));r.liveAssessment='historical_only';
 r.assetRegistry=r.requested.intermediates.map(symbol=>({symbol,...TRIANGLE_INTERMEDIATES[symbol]}));
 r.venueRegistry=SIX_FAMILY_IDS.map((id,i)=>({id,slotsPerPair:SIX_FAMILY_SLOTS[i]}));
 r.venueBindings={uniswapV2:{status:'observed_router_factory_match',router:UNISWAP_V2_ROUTER,factory:UNISWAP_V2_FACTORY,block:r.block}};
 const pairs=[...new Map(r.discovery.map(p=>[[p.token0,p.token1].join(':'),[p.token0,p.token1]])).values()];
 for(const [token0,token1] of pairs)r.discovery.push({token0,token1,address:null,venue:'uniswap-v2',id:'uniswap-v2-pair',label:'Uniswap V2',status:'unavailable',reason:'not_registered_at_block'});
 r.coverage.quoteAttemptLimit=200;
 for(const q of r.routes)if(q.status==='quoted'){q.candidateEvidence.graphProfile=r.graphProfile;q.candidateEvidence.venueBindings=r.venueBindings;}
 if(v2){
  // Construct a clearly synthetic altered registry with exactly one V2 pool
  // replacing one observed legacy registration on its edge. Keep denominator
  // counts intact, and replace every reference (including failed prefixes).
  const q=r.routes.find(q=>q.status==='quoted'),leg=q.legs[0],address=leg.address;
  const old=r.discovery.find(p=>p.address===address),slot=r.discovery.find(p=>p.venue==='uniswap-v2'&&p.token0===old.token0&&p.token1===old.token1);
  const replacement='0x'+'55'.repeat(20);
  Object.assign(slot,{address:replacement,status:'registered'});delete slot.reason;
  Object.assign(old,{address:null,status:'unavailable',reason:'not_registered_at_block'});
  for(const row of r.routes){
   for(const l of row.legs)if(l.address===address)Object.assign(l,{address:replacement,venue:'uniswap-v2',id:'uniswap-v2-pair'});
   if(row.status==='quoted'){
    for(const [i,l] of row.candidateEvidence.legs.entries())if(l.poolId===address){Object.assign(l,{poolId:replacement,venue:'uniswap-v2',factory:UNISWAP_V2_FACTORY});row.candidateEvidence.poolIds[i]=replacement;}
   }
  }
 }
 return r;
};
test('strict default refuses named report; named reader validates full profile, all baseline repeats',()=>{
 const r=named();
 assert.equal(analyzeTriangleArchive(r).samples[0].status,'malformed_report');
 assert.equal(analyzeTriangleArchive({graphProfile:SIX_FAMILY_PROFILE,report:legacy()}).samples[0].status,'malformed_report');
 const x=analyzeSixFamilyArchive(r,baseline);
 assert.equal(x.sample.status,'analyzed');assert.equal(x.sample.validQuoted,30);
 assert.equal(x.comparison.status,'compared');assert.equal(x.comparison.exactRepeated,30);assert.equal(x.comparison.unseenPaths,0);assert.equal(x.comparison.v2Quoted,0);
 assert.equal(x.sample.coverage.quoteAttemptLimit,200);assert.equal(x.executable,false);
});
test('V2-containing paths separated from repeat, with exact ordered path keys and amounts',()=>{
 const r=named({v2:true}),x=analyzeSixFamilyArchive(r,baseline);
 assert.equal(x.sample.status,'analyzed');assert.ok(x.comparison.v2Quoted>0);assert.equal(x.comparison.v2Quoted,x.comparison.unseenPaths);
 assert.equal(x.comparison.unseenPaths+x.comparison.exactRepeated,30);
 assert.ok(x.comparison.rows.filter(q=>q.includesV2).every(q=>q.category==='not_observed_in_baseline'));
});
test('same path and differing valid raw flow becomes conflict, not new or identical',()=>{
 const r=named(),q=r.routes.find(q=>q.status==='quoted');
 q.returnedUnits=String(BigInt(q.returnedUnits)-1n);q.legs[2].amountOutUnits=q.returnedUnits;q.candidateEvidence.returnedUnits=q.returnedUnits;q.candidateEvidence.legs[2].amountOutUnits=q.returnedUnits;
 q.grossUsdcUnits=String(BigInt(q.grossUsdcUnits)-1n);q.estimatedNetUsdcUnits=String(BigInt(q.estimatedNetUsdcUnits)-1n);
 const x=analyzeSixFamilyArchive(r,baseline);assert.equal(x.sample.status,'analyzed');assert.equal(x.comparison.status,'conflicting_flow');assert.equal(x.comparison.samePathDifferentFlow,1);assert.equal(x.comparison.unseenPaths,0);assert.equal(x.comparison.exactRepeated,29);assert.equal(x.sample.rankings,null);assert.equal(x.sample.positiveCounts,null);
});
test('malformed profile, registry slots/binding, pin, coverage, amount or factory evidence do not rank',()=>{
 for(const mutate of [
  r=>delete r.graphProfile,r=>r.venueRegistry.pop(),r=>r.venueRegistry[0].slotsPerPair++,
  r=>r.venueBindings.uniswapV2.factory=UNISWAP_V2_ROUTER,r=>r.venueBindings.uniswapV2.block={...r.block,hash:'0x'+'88'.repeat(32)},
  r=>r.discovery.pop(),r=>r.discovery.at(-1).token0='0x'+'22'.repeat(20),r=>r.coverage.quoteAttemptLimit=190,
  r=>r.headLagBlocks='3',r=>r.mode='live',r=>r.rpcScheduling.parallelism=2,
  r=>r.routes.find(q=>q.status==='quoted').legs[1].amountInUnits='1',
  r=>{const q=r.routes.find(q=>q.status==='quoted'&&q.legs.some(l=>l.venue==='uniswap-v2'));delete q.candidateEvidence.legs.find(l=>l.venue==='uniswap-v2').factory;}
 ]){
  const r=named({v2:true});mutate(r);const x=analyzeSixFamilyArchive(r,baseline);
  assert.ok(['malformed_report','malformed_rows'].includes(x.sample.status),JSON.stringify(x.sample.status));assert.notEqual(x.comparison.status,'compared');assert.ok(x.sample.rankings==null);
 }
});
test('missing baseline match and unavailable report are explicit, no claimed novel paths',()=>{
 const x=analyzeSixFamilyArchive(named(),{samples:[baseline.samples[1]]});assert.equal(x.comparison.status,'no_comparable_baseline');assert.equal(x.comparison.unseenPaths,null);
 const failed=analyzeSixFamilyArchive({graphProfile:SIX_FAMILY_PROFILE,report:null,requested:{...named().requested},error:'fixture failure'},baseline);
 assert.equal(failed.sample.status,'unavailable_report');assert.equal(failed.sample.coverage,null);assert.equal(failed.comparison.unseenPaths,null);
 const bad=analyzeSixFamilyArchive({report:null,requested:{...named().requested}},baseline);assert.equal(bad.sample.status,'malformed_report');
});

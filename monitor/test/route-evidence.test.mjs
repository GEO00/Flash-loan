import test from 'node:test';
import assert from 'node:assert/strict';
import {projectRouteEvidence} from '../route-evidence.mjs';
import {classifyCandidate,CANDIDATE_GATE_CONSTANTS as C} from '../candidate-gate.mjs';
import {classifyTriangleCandidate} from '../triangle-candidate-gate.mjs';
const now=Date.parse('2026-12-31T01:15:00.300Z'),block={number:'123',hash:'0x'+'aa'.repeat(32),timestamp:'2026-12-31T01:15:00.000Z'};
const newer={...block,number:'124',hash:'0x'+'bb'.repeat(32)};
const poolIds=['0x'+'11'.repeat(20),'0x'+'22'.repeat(20),'0x'+'33'.repeat(20)];
function fixture(legCount=2,mode='live'){
 const path=legCount===2?[C.usdc,C.weth,C.usdc]:[C.usdc,C.weth,C.cbbtc,C.usdc];
 const amounts=legCount===2?['10000000','6000000000000000','11000000']:['10000000','6000000000000000','10000','11000000'];
 const legs=path.slice(0,-1).map((tokenIn,i)=>({source:'pinned_read_only_quote',block,poolId:poolIds[i],venue:'uniswap-v3',tokenIn,tokenOut:path[i+1],amountInUnits:amounts[i],amountOutUnits:amounts[i+1]}));
 const verifiedPools=legs.map(l=>({poolId:l.poolId,venue:l.venue,descriptorId:'uniswap-v3-100',token0:l.tokenIn,token1:l.tokenOut,block,status:'registered_at_block'}));
 return {candidate:{mode,source:'pinned_read_only_quotes',chainId:8453,block,observedHead:mode==='live'?block:newer,poolIds:poolIds.slice(0,legCount),legs,principalUnits:amounts[0],returnedUnits:amounts.at(-1),feeCeilUnits:'5000',gasReserveUnits:'50000',
 loanFeeReference:{status:'observed',provider:'Aave V3',basisPoints:'5',block},
 gasBasis:{kind:'explicit_reserve',block,amountUnits:'50000'},
 loanAvailability:{status:'observed_available',provider:'Aave V3',asset:C.usdc,block,active:true,paused:false,flashLoanEnabled:true,availableLiquidityUnits:'20000000'}},
 verifiedPools,nowMs:now,provenance:{sourceType:mode==='live'?'event_quote_archive':'historical_archive',archiveId:'fixture.json',archiveSha256:'a'.repeat(64),sampleIndex:0,routeIndex:0,receiptVerification:mode==='live'?'exact_receipt_replay':'archive_sha_bound'}};
}
test('both path lengths retain exact raw amounts and use existing gate, never authorize replay',()=>{
 for(const count of [2,3])for(const mode of ['live','historical']){
  const f=fixture(count,mode),e=projectRouteEvidence(f);
  const gate=count===2?classifyCandidate:classifyTriangleCandidate;
  assert.deepEqual(e.assessment,gate(f.candidate,{verifiedPools:f.verifiedPools,nowMs:now}));
  assert.equal(e.schemaVersion,1);assert.equal(e.route.legCount,count);assert.equal(e.route.legs[0].descriptorId,'uniswap-v3-100');
  assert.deepEqual(e.quote,{principalUnits:'10000000',returnedUnits:'11000000',grossUsdcUnits:'1000000'});
  assert.equal(e.economics.estimatedNetUsdcUnits,'945000');assert.equal(e.economics.actualExecutionGasUsdcUnits,null);
  assert.equal(e.replayAdmission.status,'blocked');assert.equal(e.executable,false);
  assert.equal(e.assessment.status,mode==='live'?'positive_estimate_only':'historical_positive_estimate_only');
 }
});
test('newer same-second head withholds live decision but preserves archival raw quote, not current net',()=>{
 for(const count of [2,3]){
  const f=fixture(count);f.candidate.observedHead=newer;f.candidate.loanAvailability={status:'unknown'};
  const e=projectRouteEvidence(f);
  assert.equal(e.mode,'live');assert.equal(e.quote.grossUsdcUnits,'1000000');assert.equal(e.assessment.status,'withheld');
  assert.deepEqual(e.assessment.reasonCodes,['live_head_advanced']);assert.equal(e.economics.estimatedNetUsdcUnits,null);
  assert.deepEqual(e.economics.loanAvailability,{status:'unknown'});assert.equal(e.replayAdmission.reason,'assessment_withheld');
 }
});
test('mixed blocks, duplicate pool identities, amount discontinuity, unverified source and mismatched modes fail closed',()=>{
 for(const mutate of [
  x=>x.candidate.legs[1]={...x.candidate.legs[1],block:newer},
  x=>x.candidate.poolIds[1]=x.candidate.poolIds[0],
  x=>x.candidate.legs[1]={...x.candidate.legs[1],amountInUnits:'1'},
  x=>x.verifiedPools[0]={...x.verifiedPools[0],status:'unavailable'},
  x=>x.provenance.archiveId='../other.json',
  x=>x.provenance.archiveSha256='0'.repeat(64),
  x=>x.provenance.sourceType='historical_archive',
  x=>x.candidate.executable=true,
  x=>x.candidate.observedHead=null
 ]){const f=structuredClone(fixture());mutate(f);assert.throws(()=>projectRouteEvidence(f),/Invalid normalized route evidence/);}
});
test('invalid fee or gas observations never become verified cost values; unknown lender is not zero',()=>{
 const f=structuredClone(fixture());f.candidate.feeCeilUnits='1';f.candidate.gasReserveUnits='0';f.candidate.loanAvailability=null;
 const e=projectRouteEvidence(f);
 assert.equal(e.economics.feeCeilUnits,null);assert.equal(e.economics.loanFeeReference,null);assert.equal(e.economics.gasReserveUnits,null);
 assert.deepEqual(e.economics.loanAvailability,{status:'unknown'});assert.equal(e.assessment.status,'withheld');
});

test('registry scope identity is deterministic independent of discovery row order',()=>{
 const f=structuredClone(fixture(3,'historical'));const before=projectRouteEvidence(f);
 f.verifiedPools.reverse();assert.deepEqual(projectRouteEvidence(f).registryEvidence,before.registryEvidence);
 f.verifiedPools[0].descriptorId='uniswap-v3-500';
 assert.notEqual(projectRouteEvidence(f).registryEvidence.registrySha256,before.registryEvidence.registrySha256);
});

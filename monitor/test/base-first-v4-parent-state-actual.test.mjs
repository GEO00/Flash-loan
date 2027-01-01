import test from 'node:test';
import assert from 'node:assert/strict';
import {readVerifiedEvidence} from '../base-first-v4-parent-state-runner.mjs';
const file=n=>new URL('../../docs/evidence/base-2027-01-01-first-v4-parent-state-'+n,import.meta.url);
test('actual eight-origin scoped V4 parent state reproduces exact earlier nominal amount without full state or admission',()=>{
 const a=readVerifiedEvidence(file('result.json.gz'),'0e8a620f6042056698edf531943a2e6bc074d24cb1e5c475f81b3d3255d94a2a','be910f2eab1bfb75adf7ca42337ed9f5fa647d6d41a5ea77be09abe0c2bb0a82',file('journal.jsonl.gz'),'2d11624d73d6d3afc25cf382c2b8ec0a3382b5f6f15e688cafce19c6870847f6','a21c97381754821ec804754d392ed70b1e0fc993f1144e2a04e7d7af7f7e462c');
 assert.equal(a.fixture,false);assert.equal(a.status,'complete_historical_observation');assert.equal(a.requests,8);assert.equal(a.failure,null);
 const p=a.projection;assert.equal(p.canonicalRecheckMatched,true);assert.equal(p.managerRuntimeMatched,true);assert.equal(p.actualHistoricalParentStorageEvidence,true);
 assert.equal(p.slot0.sqrtPriceX96,'21876646063493594267767');assert.equal(p.slot0.tick,-302064);assert.equal(p.slot0.protocolFeePacked,0);assert.equal(p.slot0.lpFeePips,100);
 assert.equal(p.liquidity.value,'394797514500911613');assert.equal(p.bitmap['-1180'].value,String(1n<<204n));assert.equal(p.bitmap['-1181'].value,'0');assert.equal(p.hookStart.value,'1792580400');
 const q=p.path;assert.equal(q.strictOneWordNoCrossing,true);assert.equal(p.localStoragePathCompatible,true);assert.equal(q.activeWord,-1180);assert.equal(q.activeBit,16);assert.equal(q.nearestLowerTickOrWordEdge,-302080);assert.equal(q.lowerBoundaryIsInitialized,false);
 assert.equal(q.lowerBoundaryPrice,'21858667625262766040435');assert.equal(q.grossInputNoFeeLowerPriceBound,'21876344507006031469251');assert.equal(q.withheldReason,null);
 assert.deepEqual(q.conditionalNominal,{inputRaw:'19709117344370735360',combinedFeePips:100,netInputRaw:'19707146432636298286',feeRaw:'1970911734437074',outputRaw:'1502519',sqrtPriceX96After:'21876344537161264589507',tickAfter:-302064,priorNominalOutputRaw:'1502519',priorNominalMatches:true,conditionalOnly:true});
 for(const k of ['transactionBodyRootVerified','transactionPrestateVerified','fullStateVerified','completeBitmapObserved','allTicksObserved','storageProofVerified','actualHistoricalCallModeVerified','tokenBalancesVerified','permissionlessSettlementVerified','allInProfitVerified','profitDetermined','candidateEligible','currentVerified','executionAdmitted','executable'])assert.equal(a[k],false,k);
});

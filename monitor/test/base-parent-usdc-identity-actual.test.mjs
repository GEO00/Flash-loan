import test from 'node:test';
import assert from 'node:assert/strict';
import {readVerifiedEvidence} from '../base-parent-usdc-identity-runner.mjs';
const file=n=>new URL('../../docs/evidence/base-2027-01-01-parent-usdc-identity-'+n,import.meta.url);
test('actual 6-origin parent USDC proxy implementation binding matches static runtime without token behavior claims',()=>{
 const a=readVerifiedEvidence(file('result.json.gz'),'bf8946a9c49d4bcdca9e7049cd012aea789a04df8acd294dc7c6c630724d3f41','ee4ff1faea152c789383c3af0ca0f0352d0d138921b954fa8a807d1ea45d734a',file('journal.jsonl.gz'),'6adea17b1af5235087455dd9c5713f200358236a5b9661c1574b8305a83eff51','67ae7c875b7fa09deaccd55dedd61ad5131d03ebe4a906032afc5919919e7af3');
 assert.equal(a.fixture,false);assert.equal(a.requests,6);assert.equal(a.failure,null);assert.equal(a.status,'observed_historical_identity_reference_only');
 assert.equal(a.parentProxyRuntimeVerifiedFromPriorArchive,true);assert.equal(a.projection.canonicalRecheckMatched,true);
 const r=a.projection.projectionRows;
 assert.equal(r.implementation_slot.implementation,'0x2ce6311ddae708829bc0784c967b7d77d19fd779');
 assert.equal(r.admin_slot.admin,'0x4fc7850364958d97b4d3f5a08f79db2493f8ca44');
 assert.deepEqual(r.bound_implementation_code,{bytes:23464,sha256:'dcb3b7ca28662970d0a7cdad420e529fb837d7bf8a246b1a680c20e153db79e8',keccak:'0x11b75a237997ab8328f65b2d5a55c10f0346d0a175741ed42ddf4f2c66b9e873'});
 assert.equal(r.pre_header.hash,r.post_header.hash);assert.equal(r.pre_header.hash,'0x35b7981f2252d859831bcd44b0f58a16e8720250467d1b1d4a280bd7df93e980');
 for(const k of ['transactionPrestateVerified','usdcHistoricalProxyBehaviorVerified','tokenTransferBehaviorVerified','tokenBalancesVerified','storageProofVerified','executionAdmitted','allInProfitVerified','profitDetermined','currentVerified','candidateEligible','executable'])assert.equal(a[k],false,k);
});

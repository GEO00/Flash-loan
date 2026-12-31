import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {buildDeclaration,replayEvidence} from '../v3-shock-transaction-receipts.mjs';

const dir = new URL('../../docs/evidence/', import.meta.url);
const prefix = 'base-2026-12-31-v3-shock-transaction-receipts-';
const sha = b => createHash('sha256').update(b).digest('hex');
function pinned(name, gzipDigest, rawDigest) {
  const packed = readFileSync(new URL(prefix+name,dir));
  assert.equal(sha(packed),gzipDigest);
  const raw = gunzipSync(packed,{maxOutputLength:1024*1024});
  assert.equal(sha(raw),rawDigest);
  return raw;
}
test('sealed actual 8 historical receipts reproduce all original watched log identities without state proof',async()=>{
  const raw=pinned('result.json.gz','3f0716ca1317ed9321f8ce379ea05d8192e571e7acaa93984b3468520111c147','57a4d6c2aa6646750e6fe0e551145fb81311433570a8204355196906367678a6');
  const journal=pinned('journal.jsonl.gz','1255e915bf0813e8795ea6195346a5597b48c73042c7a817778430f3cf31e2e1','2b93fec0f6f6e58797f127fb03ba30dd3191fa1ab549c76e507456edd118acd4');
  const a=JSON.parse(raw), d=await buildDeclaration(), lines=journal.toString().trimEnd().split('\n').map(JSON.parse);
  assert.equal(a.sourceType,'actual_historical_provider_receipt_identity');
  assert.equal(a.status,'observed_receipt_identity_only');
  assert.equal(a.requests,17);
  assert.deepEqual(a.coverage,{planned:8,matched:8});
  assert.equal(a.canonicalRecheckedBlocks,2);
  assert.equal(a.failure,null);
  assert.deepEqual(a.transactions.map(t=>t.transactionIndex),['12','49','115','6','12','16','55','59']);
  assert.equal(a.transactions.reduce((n,t)=>n+t.observation.fullReceiptLogCount,0),24);
  assert.equal(a.transactions.reduce((n,t)=>n+t.observation.matchedScopedLogCount,0),8);
  assert.equal(Math.min(...lines.slice(1).map((r,i)=>Date.parse(r.startedAt)-Date.parse(lines[i].finishedAt))),526);
  assert.equal(Date.parse(a.finishedAt)-Date.parse(a.startedAt),14817);
  for(const key of ['providerCompletenessProven','receiptRootProven','transactionBoundaryStateVerified','currentVerified','candidateEligible','executable']) assert.equal(a[key],false);
  await replayEvidence(a,d,lines);
});

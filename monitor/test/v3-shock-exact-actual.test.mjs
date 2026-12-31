import test from 'node:test';import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';import {createHash} from 'node:crypto';import {gunzipSync} from 'node:zlib';
import {readArchive} from '../v3-shock-stream.mjs';import {deriveShockExactDeclaration,replayShockExact} from '../v3-shock-exact-runner.mjs';
const sha=b=>createHash('sha256').update(b).digest('hex'),dir=new URL('../../docs/evidence/',import.meta.url);
function pinnedGz(name,gzipSha,rawSha,size,gzSize){
 const gz=readFileSync(new URL(name,dir));assert.equal(gz.length,gzSize);assert.equal(sha(gz),gzipSha);
 const raw=gunzipSync(gz,{maxOutputLength:size});assert.equal(raw.length,size);assert.equal(sha(raw),rawSha);return raw;
}
test('independent actual shock exact result and raw journal replay; both original triggers preserved',async()=>{
 const streamGzip='9b1645f4d579440614d7c0fc5f64c198ccd9f660b61e718bd8c590a92ff0191c',streamRaw='a6fef8b8750ec31044fb9a896368bbf6a222d1f015f726f27e275b0fcd77c020';
 const archive=readArchive(new URL('base-2026-12-31-v3-shock-stream-result.json.gz',dir),streamGzip);
 const dBytes=readFileSync(new URL('base-2026-12-31-v3-shock-exact-declaration.json',dir));assert.equal(sha(dBytes),'5dbe765a4f6fc416eb49d56515edce9334401e1025983c6affba3cd89a22548a');
 const d=JSON.parse(dBytes);assert.deepEqual(d,deriveShockExactDeclaration({archive,streamArtifactSHA256:streamGzip,streamRawSHA256:streamRaw}));
 const a=JSON.parse(pinnedGz('base-2026-12-31-v3-shock-exact-result.json.gz','31aba052e774c0220e326185c6f6a977858f20365c017fe0c230f043604d12c1','67b2e02fe7fa628348e7b796c9d72e19eaa148b5613d9ed4b10764ad9cc7f7b7',243012,70233));
 const lines=pinnedGz('base-2026-12-31-v3-shock-exact-journal.jsonl.gz','fece7582597a6ce1931e4cb845e41d543ec5f85be4e250b98ac99342bfe61b83','a0ff6584fbd1002eb440494579628a4f6d954cf74fd4dbc2edc6e8a737e38afd',88640,27010).toString().trim().split('\n').map(JSON.parse);
 assert.deepEqual(await replayShockExact({archive,d,result:a,journalLines:lines}),a);
 assert.equal(a.sourceType,'actual_exact_historical_reconciliation');assert.equal(a.status,'all_observed_triggers_reconciled');assert.equal(a.requests,11);assert.equal(a.failure,null);assert.equal(a.missingAnchors,0);
 assert.deepEqual(a.originalAnchors.map(r=>[r.status,r.parent.number,r.head.number,r.eventLogCount,r.exactLogReceiptSHA256]),[['exact_trigger_reconciled','77511950','77511951',3,'290bba76f6a91406d386ea7f9530f2f53263228e90c507feb01509b9e842070b'],['exact_trigger_reconciled','77511963','77511964',5,'dfcba45218e12110fa4a544e7bf5359be30975c940265aef9a46ad315f0045e6']]);
 assert.equal(a.providerCompletenessProven,false);assert.equal(a.currentVerified,false);assert.equal(a.executable,false);assert.equal(a.candidateEligible,false);
});

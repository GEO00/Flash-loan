// Offline fixed cross-family review, distinct retained result and journal.
import fs from 'node:fs';import {gunzipSync} from 'node:zlib';import {createHash} from 'node:crypto';import {pathToFileURL} from 'node:url';
import {readVerifiedEvidence,replayEvidence} from './cross-family-quote.mjs';
const root=new URL('../docs/evidence/',import.meta.url),prefix='base-2026-12-31-cross-family-quote-',sha=b=>createHash('sha256').update(b).digest('hex'),ensure=(v,r)=>{if(!v)throw Error(r)};
export async function reviewPinnedCrossFamily(){
 const result=new URL(prefix+'result.json.gz',root),journal=new URL(prefix+'journal.jsonl.gz',root);
 const a=await readVerifiedEvidence(result,'e61b5626d74becc21921053fc5c781dbd59a568a71c983852d82b2ec69227719');
 const raw=gunzipSync(fs.readFileSync(result),{maxOutputLength:556264}),z=fs.readFileSync(journal);
 ensure(raw.length===556264&&sha(raw)==='1c9f5c6bae5b6ef710b12e6eaf08151ed583028d46df5ae1c76534b1203e4116','result_raw_digest_mismatch');
 ensure(z.length===105137&&sha(z)==='cc2f3b440cdfae3db13e2954ffd790db861bef563d01c4b24d1e83717ffde67e','journal_gzip_digest_mismatch');
 const j=gunzipSync(z,{maxOutputLength:493277});ensure(j.length===493277&&sha(j)==='eec60c6ccf5e102c250b39ad0d94cbdd7515905fe02b4e8dae911ebb64749258','journal_raw_digest_mismatch');
 await replayEvidence(a,j.toString('utf8').trim().split('\n').map(JSON.parse));return a;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){try{ensure(process.argv.length===2,'no_args');console.log(JSON.stringify(await reviewPinnedCrossFamily(),null,2));}catch{console.error('Archived cross-family review unavailable');process.exitCode=1;}}

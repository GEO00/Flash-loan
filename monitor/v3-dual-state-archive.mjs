// Fixed compressed archive identities; bounded exact bytes only.
import {readFileSync,statSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
const root=new URL('../docs/evidence/',import.meta.url);
const pins=Object.freeze({
  "base-2026-12-31-v3-dual-state-state-result.json": {
    "gzipSHA256": "e93ee89921583c240fe678c6ec9781f8cd3690405409bdb7e5eef58d1c1754d1",
    "rawSHA256": "e634727e3a5b96318e08f93e508e972f55f5deb79c2e72167aa670e1c5d59c97",
    "gzipBytes": 102707,
    "rawBytes": 655055
  },
  "base-2026-12-31-v3-dual-state-preflight-result.json": {
    "gzipSHA256": "dda1ae1eac7d59f1f9c5468d897d06231f54b8b1e4905f335af6e2c5c1ad81ba",
    "rawSHA256": "85d31bcdf74824bfb9a8cb44fc4481950a7fa4eedf81740173deb97652ffb578",
    "gzipBytes": 29457,
    "rawBytes": 116539
  },
  "base-2026-12-31-v3-dual-state-preflight-journal.jsonl": {
    "gzipSHA256": "f60d0129f963c08ca7392890b86f0f6729d237186d62bbbb97dcbac1af38fdcc",
    "rawSHA256": "f475f6826454ae7bd50de24c70355894b1bcb28a7dbfbe86b6b5639f78acd203",
    "gzipBytes": 28247,
    "rawBytes": 110063
  },
  "base-2026-12-31-v3-dual-state-state-journal.jsonl": {
    "gzipSHA256": "118fcd0af37892876d390cde93cf834c299b166400bb3ecd63829e31651b3a1c",
    "rawSHA256": "cc951d2838ab752d39229eeef961d591490ce8c4226ad78cdd71fd53d1208d0a",
    "gzipBytes": 82601,
    "rawBytes": 449141
  },
  "base-2026-12-31-v3-dual-state-reconciliation.json": {
    "gzipSHA256": "380fdd8fdcb9d397ff6edda2492dbb27ce82e89b9bb598496acef66f22660977",
    "rawSHA256": "db40eabd44ee1e81f0c8d036444ddb0ea005f40dda490ae4490b88548bf48a29",
    "gzipBytes": 27244,
    "rawBytes": 271094
  }
});
const sha=b=>createHash('sha256').update(b).digest('hex');
export function decodeDualStateEvidence(name,bytes){
 const p=Object.hasOwn(pins,name)?pins[name]:null;
 if(!p||!Buffer.isBuffer(bytes)||bytes.length!==p.gzipBytes||sha(bytes)!==p.gzipSHA256)throw Error('gzip_digest_mismatch');
 const raw=gunzipSync(bytes,{maxOutputLength:p.rawBytes});
 if(raw.length!==p.rawBytes||sha(raw)!==p.rawSHA256)throw Error('raw_digest_mismatch');
 return raw;
}
export function readDualStateEvidence(name){
 const p=Object.hasOwn(pins,name)?pins[name]:null;
 if(!p)throw Error('unknown_evidence');
 const f=new URL(name+'.gz',root);
 if(statSync(f).size!==p.gzipBytes)throw Error('gzip_size_mismatch');
 return decodeDualStateEvidence(name,readFileSync(f));
}

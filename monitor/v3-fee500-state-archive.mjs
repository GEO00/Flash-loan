// Fixed compressed archive identities; bounded exact bytes only.
import {readFileSync,statSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
const root=new URL('../docs/evidence/',import.meta.url);
const pins=Object.freeze({
  "base-2026-12-31-v3-fee500-state-preflight-result.json": {
    "gzipSHA256": "3671b039e9b3a6a7ac6ae6ea67fc9b9e2d7f3499077707203ece1fa93bd399f1",
    "rawSHA256": "67f1efe8eb741033c922489ce01e4cdcb8f4bf817347516e01cb458f77cfc796",
    "gzipBytes": 37019,
    "rawBytes": 130144
  },
  "base-2026-12-31-v3-fee500-state-state-result.json": {
    "gzipSHA256": "584838df70b9d518ff3eba5cb2e5d25c14f054f796e9b58bb0579756087191db",
    "rawSHA256": "81c2bffd870f14a2881159b153159e05e7cd3a4cecb0bea7a6279c5dd42b9d22",
    "gzipBytes": 77492,
    "rawBytes": 525959
  },
  "base-2026-12-31-v3-fee500-state-state-journal.jsonl": {
    "gzipSHA256": "1b57656ae81f073b503c9fe36175b083fd9ec6186541cba1b6d8568934882247",
    "rawSHA256": "a335fca432655cc5878505433edf015260e6483ffb6c653887b98934bc49f73b",
    "gzipBytes": 55649,
    "rawBytes": 328231
  },
  "base-2026-12-31-v3-fee500-state-preflight-journal.jsonl": {
    "gzipSHA256": "dcc302d9ddbf6aec5b12d24f41aec3cae62ff4dc8bd82ea4036317093feb672d",
    "rawSHA256": "5499045aaa9ddf15c660b4890a9ee8a8f30abba6ce1fad4c0d78cde9a38e9e46",
    "gzipBytes": 35736,
    "rawBytes": 121795
  },
  "base-2026-12-31-v3-fee500-state-reconciliation.json": {
    "gzipSHA256": "40a474bd965ae5fa137efe5b2425c4dd8e64a25dfdbb8083b3683ec528d08fe8",
    "rawSHA256": "23436c84d80e2f13b5ce54eba35a82aaaaa4a79c7ef6779ed4193a09dc4fb675",
    "gzipBytes": 21488,
    "rawBytes": 167476
  }
});
const sha=b=>createHash('sha256').update(b).digest('hex');
export function decodeFee500StateEvidence(name,bytes){
 const p=Object.hasOwn(pins,name)?pins[name]:null;
 if(!p||!Buffer.isBuffer(bytes)||bytes.length!==p.gzipBytes||sha(bytes)!==p.gzipSHA256)throw Error('gzip_digest_mismatch');
 const raw=gunzipSync(bytes,{maxOutputLength:p.rawBytes});
 if(raw.length!==p.rawBytes||sha(raw)!==p.rawSHA256)throw Error('raw_digest_mismatch');
 return raw;
}
export function readFee500StateEvidence(name){
 const p=Object.hasOwn(pins,name)?pins[name]:null;
 if(!p)throw Error('unknown_evidence');
 const f=new URL(name+'.gz',root);
 if(statSync(f).size!==p.gzipBytes)throw Error('gzip_size_mismatch');
 return decodeFee500StateEvidence(name,readFileSync(f));
}

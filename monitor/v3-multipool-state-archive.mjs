// Fixed compressed archive identities, bounded exact bytes only.
import {readFileSync,statSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
const root=new URL('../docs/evidence/',import.meta.url);
const pins=Object.freeze({
  "base-2026-12-31-v3-multipool-state-state-result.json": {
    "gzipSHA256": "c77d903f7ce958c528fb8bd20e57fffbb257cee9f487a373b3157c28b6035b3b",
    "rawSHA256": "3bc396c52e4157a826065276acee43b580361b921a0bd52b87c58a5552aa0c98",
    "gzipBytes": 184314,
    "rawBytes": 1200781
  },
  "base-2026-12-31-v3-multipool-state-preflight-result.json": {
    "gzipSHA256": "7b41ad979db5d821aba23026a97da35765b563f089c7e5434423bab65ef28dfe",
    "rawSHA256": "67b88906eb1c3198a9d9e08035b9b092a9380e89c175c01e7c143787b6ac5247",
    "gzipBytes": 107419,
    "rawBytes": 440130
  },
  "base-2026-12-31-v3-multipool-state-state-journal.jsonl": {
    "gzipSHA256": "cc14b9e43265b976826f1d8959b28161bf4056bfc2d02ca2b928ffc2f438a99d",
    "rawSHA256": "d092cdaab577a60fdb2accfc624e8ef80afaaf18bc80d86707fc34bfbb19cb45",
    "gzipBytes": 145979,
    "rawBytes": 822115
  },
  "base-2026-12-31-v3-multipool-state-preflight-journal.jsonl": {
    "gzipSHA256": "df180b7a7acd41802956d04e762f5724393a2b96fde9063989e7bca4f6118634",
    "rawSHA256": "7fc134dec8cca9798506c9e0a677642bf0903f8e42a585bd241f042510512911",
    "gzipBytes": 105097,
    "rawBytes": 416621
  },
  "base-2026-12-31-v3-multipool-state-reconciliation.json": {
    "gzipSHA256": "b0b6bf5ff3d7f66a41ee46c8eb760cf88dc8b1930cf3ae28cfc5889d203e037a",
    "rawSHA256": "10bd8e4d9c6a69a0519b1992cb0b49fc492a40d7ac0fd8f35c6661b4a01ecbbb",
    "gzipBytes": 73740,
    "rawBytes": 685970
  }
});
const declarations=Object.freeze({
  "base-2026-12-31-v3-multipool-state-state-declaration.json": {
    "rawSHA256": "74a173a5b0bb4601305bcfc117869ac6a3a2257231b4bee4da44d8a570fdee8a",
    "rawBytes": 79123
  },
  "base-2026-12-31-v3-multipool-state-preflight-declaration.json": {
    "rawSHA256": "10bab92334062c3e315d0de91c6631a119719b0b37267eaf700b70775b5aab44",
    "rawBytes": 51603
  }
});
const sha=b=>createHash('sha256').update(b).digest('hex');
export function decodeMultipoolStateEvidence(name,bytes){
 const p=Object.hasOwn(pins,name)?pins[name]:null;
 if(!p||!Buffer.isBuffer(bytes)||bytes.length!==p.gzipBytes||sha(bytes)!==p.gzipSHA256)throw Error('gzip_digest_mismatch');
 const raw=gunzipSync(bytes,{maxOutputLength:p.rawBytes});
 if(raw.length!==p.rawBytes||sha(raw)!==p.rawSHA256)throw Error('raw_digest_mismatch');
 return raw;
}
export function readMultipoolStateEvidence(name){
 const p=Object.hasOwn(pins,name)?pins[name]:null;
 if(!p)throw Error('unknown_evidence');
 const f=new URL(name+'.gz',root);
 if(statSync(f).size!==p.gzipBytes)throw Error('gzip_size_mismatch');
 return decodeMultipoolStateEvidence(name,readFileSync(f));
}
export function readMultipoolStateDeclaration(name){
 const p=Object.hasOwn(declarations,name)?declarations[name]:null;
 if(!p)throw Error('unknown_declaration');
 const f=new URL(name,root);
 if(statSync(f).size!==p.rawBytes)throw Error('declaration_size_mismatch');
 const raw=readFileSync(f);
 if(raw.length!==p.rawBytes||sha(raw)!==p.rawSHA256)throw Error('declaration_digest_mismatch');
 return raw;
}

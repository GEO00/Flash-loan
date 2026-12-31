// Fixed exact compressed WETH research evidence; original raw bytes preserved.
import {readFileSync,statSync,existsSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
const root=new URL('../docs/evidence/',import.meta.url);
const pins=Object.freeze({
  "base-2026-12-31-v3-weth-state-result.json": {
    "gzipSHA256": "8e36ece8eb6660b90f4c0aa1549cc73a39fbc7a791d71942f8e0a3a5769f718b",
    "rawSHA256": "6543d6ad87d359f37d0174a670f1a812983618dbe78692adfbf94dd2a1b5c07f",
    "gzipBytes": 108070,
    "rawBytes": 664863
  },
  "base-2026-12-31-v3-weth-preflight-result.json": {
    "gzipSHA256": "5ddbfa84865a66dedbec541a58a7e9d50baae60aed47690d9b629d60d88ac533",
    "rawSHA256": "c567b25b6f073ef2d5e07e1b9a92f4b6a05f39d53af93c98abc4ce578f5136e9",
    "gzipBytes": 38215,
    "rawBytes": 132383
  },
  "base-2026-12-31-v3-weth-event-result.json": {
    "gzipSHA256": "429c584942c8352f74a78703711b0cf08bf9cf39c5099dafd9cce89417ea12d4",
    "rawSHA256": "5b48bc93e3425c51c22ecff49ca8f86192d0777c55634f36b4806ebef718675b",
    "gzipBytes": 56280,
    "rawBytes": 297314
  },
  "base-2026-12-31-v3-weth-state-journal.jsonl": {
    "gzipSHA256": "1e77bde6798c802d918e736abf6639070b620a1b19897bf332becbf1c2907561",
    "rawSHA256": "7be796387fdfd4a7d37a5276ec899ad043092f709699e51d7b2ce867207411b3",
    "gzipBytes": 88769,
    "rawBytes": 458175
  },
  "base-2026-12-31-v3-weth-preflight-journal.jsonl": {
    "gzipSHA256": "9a28098c45967034dc85f9d05123006b468881f75f50558da3a12671c79ca2d3",
    "rawSHA256": "c2364aa6f27fee18608dada22c2222f6b7a2eb183219ac7aa122d84e857a65b7",
    "gzipBytes": 36928,
    "rawBytes": 123729
  },
  "base-2026-12-31-v3-weth-event-journal.jsonl": {
    "gzipSHA256": "2953ae36591d10bff72eec6e0d164042d2f9c1289f5f43631f77e2db4a207ac2",
    "rawSHA256": "97857e8b0551bc387593477994429daed173565b288ba2c7d0bf93778b40f18a",
    "gzipBytes": 50770,
    "rawBytes": 221017
  },
  "base-2026-12-31-v3-weth-reconciliation.json": {
    "gzipSHA256": "2e3fa8ca516734434ae81aeb5a252895cabf670c25d00ebccb804a61fa75fcfe",
    "rawSHA256": "3ac84ca0210e654239fbd39135e1c797ecf97bf3becfb37ce9a19beed82e2abb",
    "gzipBytes": 27093,
    "rawBytes": 269600
  }
});
const sha=b=>createHash('sha256').update(b).digest('hex');
export function decodeWethEvidence(name,gzipBytes){
 const pin=Object.hasOwn(pins,name)?pins[name]:null;
 if(!pin||!Buffer.isBuffer(gzipBytes)||gzipBytes.length!==pin.gzipBytes||sha(gzipBytes)!==pin.gzipSHA256)throw Error('compressed_evidence_digest_mismatch');
 const raw=gunzipSync(gzipBytes,{maxOutputLength:pin.rawBytes});
 if(raw.length!==pin.rawBytes||sha(raw)!==pin.rawSHA256)throw Error('raw_evidence_digest_mismatch');
 return raw;
}
export function readWethEvidence(name){
 const pin=Object.hasOwn(pins,name)?pins[name]:null;
 if(!pin)throw Error('unknown_weth_evidence');
 const file=new URL(name+'.gz',root);
 if(statSync(file).size!==pin.gzipBytes)throw Error('compressed_evidence_size_mismatch');
 return decodeWethEvidence(name,readFileSync(file));
}
export function wethEvidenceExists(name){
 if(!Object.hasOwn(pins,name))throw Error('unknown_weth_evidence');
 return existsSync(new URL(name+'.gz',root))||existsSync(new URL(name,root));
}

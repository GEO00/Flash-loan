// Normalize completed snapshots only; raw journal remains authoritative.
import {D,replay} from './v3-local-state.mjs';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
export async function normalizeArchive(a){
 await replay(a);
 return {declarationSHA256:a.declarationSHA256,sourceArchiveSHA256:a.sourceArchiveSHA256,provider:a.provider,status:a.status,bitmapEncoding:'0x-prefixed 256-bit hexadecimal',snapshots:a.snapshots.flatMap(s=>s.pools.map(p=>({poolAddress:p.pool,venue:p.venue,token0:D.token0,token1:D.token1,feePips:p.fee,tickSpacing:Number(p.tickSpacing),sqrtPriceX96:p.sqrtPriceX96,tick:Number(p.tick),liquidity:p.liquidity,bitmapWords:p.words.map(w=>({word:w.word,bitmap:w.bitmap,ticks:w.ticks.map(t=>({...t,tick:Number(t.tick)}))})),lmPool:p.lmPool??null,block:s.head}))),quoteParityVerified:false,executable:false};
}
const sha256=b=>createHash('sha256').update(b).digest('hex');
export async function readPinnedV3State(){
 const dir=new URL('../docs/evidence/',import.meta.url);
 const gz=readFileSync(new URL('base-2026-12-31-v3-local-state-result.json.gz',dir));
 if(sha256(gz)!=='81c6c2cda5d7e8f309ded73d00cbd0d77d026bee0b673b27cd875bd0f4e182c1')throw Error('state_archive_digest_mismatch');
 const raw=gunzipSync(gz,{maxOutputLength:2*1024*1024});
 if(sha256(raw)!=='a7517f2e2277513bb5c51da663a6864dcd0072d6edf497e3805c9218e27fa886')throw Error('state_archive_digest_mismatch');
 const result=await normalizeArchive(JSON.parse(raw));result.rawArchiveSHA256=sha256(raw);
 const saved=readFileSync(new URL('base-2026-12-31-v3-local-state-normalized.json',dir));
 if(sha256(saved)!=='68b3f8e059a6bc4029d553a1511b146d6190b447fb89259075c5f124c0f238a4'||JSON.stringify(result)!==JSON.stringify(JSON.parse(saved)))throw Error('normalized_state_digest_mismatch');
 return result;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{if(process.argv.length!==2)throw Error();console.log(JSON.stringify(await readPinnedV3State(),null,2));}
 catch{console.error('Fixed local-state archive unavailable');process.exitCode=1;}
}

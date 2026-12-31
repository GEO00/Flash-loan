// Frozen historical research scope. Declaration is independent of local model.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const data=readFileSync(new URL('../docs/evidence/base-2026-12-31-v3-four-pool-quote-declaration.json',import.meta.url));
export const FOUR_POOL_DECLARATION_SHA='1c9aa6894c35e2effbb47284b7ab10dbcf8e89caa5b745bc927af8dc57c52346';
if(createHash('sha256').update(data).digest('hex')!==FOUR_POOL_DECLARATION_SHA)throw Error('fixed_v2_declaration_changed');
const d=JSON.parse(data);
const freeze=o=>{if(o&&typeof o==='object'){for(const v of Object.values(o))freeze(v);Object.freeze(o);}return o;};
export const D=freeze(d);
const pools=new Map(D.pools.map(p=>[p.poolId,p]));
export const fixedPool=s=>pools.get(typeof s?.poolAddress==='string'?s.poolAddress.toLowerCase():'');
export function snapshotInScope(s){
 const p=fixedPool(s),b=s?.block,h=D.head;
 return !!p&&s.venue===p.venue&&s.token0?.toLowerCase()===p.token0&&s.token1?.toLowerCase()===p.token1&&
  s.feePips===String(p.feePips)&&s.tickSpacing===(p.feePips===100?1:10)&&b?.number===h.number&&
  b.hash?.toLowerCase()===h.hash&&b.parentHash?.toLowerCase()===h.parentHash&&b.timestampSeconds===h.timestampSeconds;
}

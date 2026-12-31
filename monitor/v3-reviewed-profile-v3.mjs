// Experimental immutable-scope amount research profile. No live admission.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {buildV3MarketScope,SOURCE_SHA} from './v3-market-scope.mjs';
import {D as Four} from './v3-four-pool-scope-v2.mjs';
const sha=b=>createHash('sha256').update(b).digest('hex');
export const SCOPE_SOURCE_SHA='58405ef77df38419e94d755ea1fcd83c8480623c1d2e895739942f9665f605f5';
if(sha(readFileSync(new URL('v3-market-scope.mjs',import.meta.url)))!==SCOPE_SOURCE_SHA)throw Error('reviewed_scope_source_changed');
const s=buildV3MarketScope('weth-cbbtc-usdc-common-low-fees-v2');
if(SOURCE_SHA!=='cf800fc31ab9735fe125bfc387e40511794628bdff726ea3cbfe36d997cd0701'||s.pools.length!==12||s.paths.length!==152||s.rows.length!==304)throw Error('reviewed_scope_denominator_changed');
const freeze=x=>{if(x&&typeof x==='object'){for(const v of Object.values(x))freeze(v);Object.freeze(x);}return x;};
export const REVIEWED_V3=freeze({...s,targetHead:Four.head,expectedQuoteLegOccurrences:864,maximumQuoteCalls:864,scopeSourceSHA256:SCOPE_SOURCE_SHA});
const poolMap=new Map(REVIEWED_V3.pools.map(p=>[p.poolId,p]));
const lower=x=>typeof x==='string'?x.toLowerCase():null;
const hash=x=>typeof x==='string'&&/^0x[0-9a-f]{64}$/i.test(x)&&!/^0x0+$/i.test(x);
const sha256=x=>typeof x==='string'&&/^[0-9a-f]{64}$/.test(x)&&!/^0+$/.test(x);
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
export const getReviewedPool=id=>poolMap.get(lower(id))??null;
export const exactReviewedHead=b=>b&&b.number===REVIEWED_V3.targetHead.number&&lower(b.hash)===REVIEWED_V3.targetHead.hash&&lower(b.parentHash)===REVIEWED_V3.targetHead.parentHash&&b.timestampSeconds===REVIEWED_V3.targetHead.timestampSeconds;
// Metadata carries exact direct observations (not assumed tier spacing), bound
// to an independently retained receipt and the snapshot source. The caller
// verifies/replays underlying archives; this function cannot establish origin.
export function assessReviewedV3Input(snapshot,observation){
 const p=getReviewedPool(snapshot?.poolAddress);
 if(!p)return 'pool_not_in_reviewed_scope';
 if(!exactReviewedHead(snapshot.block))return 'snapshot_block_mismatch';
 if(snapshot.venue!==p.venue||snapshot.feePips!==String(p.feePips)||lower(snapshot.token0)!==p.token0||lower(snapshot.token1)!==p.token1)return 'snapshot_identity_mismatch';
 if(!observation||observation.callerAttested!==true||!sha256(observation.metadataReceiptSHA256)||!sha256(observation.stateReceiptSHA256))return 'independent_metadata_missing';
 if(!exactReviewedHead(observation.block)||lower(observation.poolId)!==p.poolId||lower(observation.registeredPool)!==p.poolId||lower(observation.factory)!==lower(p.factory)||observation.venue!==p.venue||lower(observation.token0)!==p.token0||lower(observation.token1)!==p.token1||observation.feePips!==p.feePips)return 'metadata_identity_mismatch';
 if(!hash(observation.metadataRuntimeHash)||!hash(observation.stateRuntimeHash)||lower(observation.metadataRuntimeHash)!==lower(observation.stateRuntimeHash))return 'metadata_runtime_mismatch';
 if(!eq(observation.precision,p.precision))return 'metadata_precision_mismatch';
 // Explicit spacing from exact-head pool getter is mandatory even when prior
 // evidence exists. Factory spacing, when observed, must agree; unknown factory
 // spacing is separately declared, never fabricated as a getter result.
 const n=observation.tickSpacing;
 if(!Number.isInteger(n)||n<1||n>16383||snapshot.tickSpacing!==n||p.priorTickSpacing!==null&&n!==p.priorTickSpacing)return 'fee_spacing_unverified_or_mismatch';
 if(observation.factoryTickSpacing!==null&&observation.factoryTickSpacing!==n)return 'factory_spacing_unverified_or_mismatch';
 if(!Array.isArray(snapshot.bitmapWords)||!Number.isInteger(snapshot.tick)||!snapshot.bitmapWords.some(w=>w?.word===Math.floor(snapshot.tick/n/256)))return 'unknown_active_bitmap_word';
 return null;
}

// Post-freeze diagnostic only. Direct quote endpoints are NEVER inputs to plan.
// Endpoint inside the word range is necessary, not sufficient for local parity.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {verifyPinnedTwelveParity} from './v3-reviewed-pinned-parity-v3.mjs';
import {readVerifiedEvidence as readDirect} from './v3-12pool-direct.mjs';
import {tickAtSqrtPrice,sqrtPriceAtTick} from './v3-local-quote.mjs';
import {buildSparseBitmapExtensionPlan} from './v3-sparse-bitmap-extension-plan.mjs';
const PLAN_RAW_SHA='7f4d34b2adbc29cebe187d789736858e0b8c74af0bec28185711b6fe76ac2869';
const ensure=(ok,reason)=>{if(!ok)throw Error(reason)},sha=b=>createHash('sha256').update(b).digest('hex');
const key=l=>[l.poolId.toLowerCase(),l.tokenIn.toLowerCase(),l.amountInUnits].join('|');
export async function auditSparseBitmapExtensionPotential(){
 const raw=readFileSync(new URL('../docs/evidence/base-2026-12-31-v3-sparse-bitmap-extension-plan.json',import.meta.url));
 ensure(sha(raw)===PLAN_RAW_SHA,'plan_changed');const plan=JSON.parse(raw);
 ensure(JSON.stringify(plan)===JSON.stringify(await buildSparseBitmapExtensionPlan()),'topology_plan_replay_mismatch');
 const fixed=await verifyPinnedTwelveParity(),parity=fixed.parity,direct=await readDirect();
 ensure(parity.coverage.directUniqueQuotedLegs===341&&parity.coverage.uniqueLegs.local_withheld===38&&parity.coverage.rows.local_withheld===84,'corpus_changed');
 const selected=new Map(plan.pools.map(p=>[p.poolId,p])),withheld=new Map();
 for(const r of parity.independentLegs.filter(x=>x.status==='local_withheld')){
  const l=r.direct,p=selected.get(l.poolId);ensure(p&&r.local?.reasonCodes.length===1&&r.local.reasonCodes[0]==='unknown_bitmap_word','not_sparse_bitmap_abstention');
  const price=BigInt(l.sqrtPriceX96After),tick=tickAtSqrtPrice(price),words=new Set([Math.floor(tick/p.tickSpacing/256)]);
  if(price===sqrtPriceAtTick(tick))words.add(Math.floor((tick-1)/p.tickSpacing/256));
  const possibleEndpointWords=[...words].sort((a,b)=>a-b);
  const inside=possibleEndpointWords.some(w=>p.allWords.includes(w));
  const row={poolId:l.poolId,tokenIn:l.tokenIn,amountInUnits:l.amountInUnits,possibleEndpointWords,offsets:possibleEndpointWords.map(w=>w-p.centerWord),endpointPossiblyInsideFrozenRange:inside};
  withheld.set(key(l),row);
 }
 let rowsInside=0,rowsOutside=0;const poolCounts={};
 for(let i=0;i<direct.rows.length;i++){
  const d=direct.rows[i],p=parity.rows[i];ensure(d.principalUnits===p.principalUnits&&JSON.stringify(d.poolIds)===JSON.stringify(p.poolIds),'row_order_mismatch');
  if(p.status!=='local_withheld')continue;
  const misses=d.legs.map(l=>withheld.get(key(l))).filter(Boolean);ensure(misses.length>0,'route_without_known_blocker');
  if(misses.every(r=>r.endpointPossiblyInsideFrozenRange))rowsInside++;else rowsOutside++;
 }
 for(const r of withheld.values()){const c=poolCounts[r.poolId]??={localWithheld:0,endpointPossiblyInside:0,endpointOutside:0};c.localWithheld++;if(r.endpointPossiblyInsideFrozenRange)c.endpointPossiblyInside++;else c.endpointOutside++;}
 return {schemaVersion:1,source:'post_freeze_direct_endpoint_diagnostic_not_holdout',planSHA256:plan.planSHA256,priorDirectUniqueLegs:341,priorRetainedRoutes:304,withheldUniqueLegs:withheld.size,endpointPossiblyCoveredLegs:[...withheld.values()].filter(x=>x.endpointPossiblyInsideFrozenRange).length,endpointOutsideLegs:[...withheld.values()].filter(x=>!x.endpointPossiblyInsideFrozenRange).length,withheldRoutes:84,endpointPossiblyCoveredRoutes:rowsInside,endpointOutsideRoutes:rowsOutside,poolCounts,maximumOriginReads:plan.schedule.length,minimumPacingTimeMs:(plan.schedule.length-1)*plan.policy.paceMs,rows:[...withheld.values()],currentVerified:false,executable:false,notice:'Only optimistic necessary endpoint coverage of existing known direct corpus. No predicted quote parity or new independent holdout. Outside-range cases must remain withheld; no automatic expansion.'};
}

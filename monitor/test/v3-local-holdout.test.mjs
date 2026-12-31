import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {D,run,replay,requestFor,decode,verifyPinnedHoldout} from '../v3-local-holdout.mjs';
const artifact=new URL('../../docs/evidence/base-2026-12-31-v3-local-holdout-result.json',import.meta.url);
test('frozen denominator, fixed targets, exact hash, order and size',()=>{
 assert.equal(D.rows.length,8);assert.equal(D.rows.filter(r=>r.priorControl).length,1);
 assert.deepEqual([...new Set(D.rows.map(r=>r.amount))],['10000000','100000000','1000000000','10000000000']);
 for(const r of D.rows){
  assert.notEqual(...r.order);
  for(let i=0;i<2;i++){const [tx,h]=requestFor(r.order[i],i,r.amount);assert.equal(tx.to,D.venues[r.order[i]].quoter);assert.equal(h,D.head.hash);assert.equal(tx.data.length,330);}
 }
 assert.throws(()=>requestFor(0,0,'0'));
 assert.throws(()=>decode('0x'));
});
test('transport failure preserves all planned rows and never retries',async()=>{
 let calls=0;const a=await run(async()=>{calls++;throw Object.assign(Error('blocked'),{safeCode:'http_429'});},{wait:async()=>{}});
 assert.equal(calls,1);assert.equal(a.requests,1);assert.equal(a.failure,'http_429');assert.equal(a.rows.length,8);assert.ok(a.rows.every(r=>r.status==='not_attempted'));assert.equal(a.executable,false);
});
test('actual archive raw exact-hash replays and every planned row retained',async()=>{
 const archive=JSON.parse(fs.readFileSync(artifact));const a=await replay(archive);
 assert.equal(a.rows.length,8);assert.ok(a.requests<=19);assert.equal(a.executable,false);
 for(const r of a.rows){
  if(r.legs.length===2&&r.legs[1].actual){assert.equal(r.legs[1].input,r.legs[0].actual.amount);assert.equal(r.returnedUnits,r.legs[1].actual.amount);}
  for(const l of r.legs){if(l.status==='exact'){assert.equal(l.local.amountOutUnits,l.actual.amount);assert.equal(l.local.finalSqrtPriceX96,l.actual.sqrtPriceX96);assert.equal(l.local.initializedTicksCrossed,l.actual.initializedTicksCrossed);}}
 }
 if(a.status==='observed'){assert.equal(a.requests,19);assert.ok(a.rows.every(r=>r.legs.length===2));}
 const mutant=structuredClone(archive);mutant.rows[0].status='not_correct';await assert.rejects(()=>replay(mutant));
});

test('pinned actual independent size direction results preserve missing bitmap and real tick crossing',async()=>{
 const a=await verifyPinnedHoldout();assert.equal(a.requests,19);assert.equal(a.status,'observed');
 assert.equal(a.rows.filter(r=>r.status==='exact').length,6);
 assert.equal(a.rows.filter(r=>r.status==='model_abstains').length,2);
 assert.equal(a.rows.flatMap(r=>r.legs).filter(l=>l.status==='exact').length,13);
 assert.equal(a.rows.flatMap(r=>r.legs).filter(l=>l.status==='model_abstains').length,3);
 assert.ok(a.rows.every(r=>BigInt(r.grossUsdcUnits)<0n));
 assert.ok(a.rows.flatMap(r=>r.legs).some(l=>l.status==='exact'&&l.inversePriceTick!==-1&&l.actual.initializedTicksCrossed>1));
});

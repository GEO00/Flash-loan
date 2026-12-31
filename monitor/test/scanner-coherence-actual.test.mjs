import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,mkdtemp,rm} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {appendScan,readHistory} from '../history.mjs';
import {candidateHeadRejection} from '../candidate-head-policy.mjs';

test('actual repaired scanner result remains archived and superseded through history persistence',async()=>{
 const b=await readFile(new URL('../../docs/evidence/base-2026-12-31-scanner-coherence-result.json',import.meta.url));
 assert.equal(createHash('sha256').update(b).digest('hex'),'1e573bad8e4042f2d988827ade3008a43e0e24a47a65ec4032b77739cd78c80f');
 const a=JSON.parse(b);assert.equal(a.block.number,'77441962');assert.equal(a.observedHead.number,'77441968');
 assert.equal(a.freshness,'superseded_by_observed_head');assert.deepEqual(a.loanAvailability,{status:'unverified'});assert.equal(a.executable,false);
 assert.equal(a.routes.length,2);assert.ok(a.routes.every(r=>r.status==='quoted'&&r.assessment==='superseded_quote_estimate_only'));
 assert.deepEqual(a.routes.map(r=>r.estimatedNetUsdc),['-8.654183','-9.972673']);
 const normalized=b=>({number:BigInt(b.number),idHash:b.hash,time:Date.parse(b.timestamp)});
 assert.equal(candidateHeadRejection({mode:'live',expected:normalized(a.block),head:normalized(a.observedHead),nowMs:Date.parse(a.scannedAt),maxAge:120000}),'live_head_advanced');
 const dir=await mkdtemp(join(tmpdir(),'flash-coherence-'));
 try{
  const path=join(dir,'history.jsonl');await appendScan(a,path);const h=await readHistory(path);
  assert.equal(h.records.length,1);assert.equal(h.records[0].freshness,'superseded_by_observed_head');assert.equal(h.records[0].observedHead.number,a.observedHead.number);
 }finally{await rm(dir,{recursive:true,force:true});}
});

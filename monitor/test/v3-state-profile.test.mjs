import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {getV3StateProfile,validateV3StateProfile,validateV3StateArchive} from '../v3-state-profile.mjs';
import {readWethEvidence} from '../v3-weth-archive-bytes.mjs';
import {replay as replayStable} from '../v3-local-state.mjs';
import {replay as replayWeth} from '../v3-weth-state.mjs';
const dir=new URL('../../docs/evidence/',import.meta.url),raw=name=>readFileSync(new URL(name,dir)),gz=name=>gunzipSync(raw(name+'.gz'),{maxOutputLength:4*1024*1024});
const stable='base-2026-12-31-v3-local-state',pre='base-2026-12-31-v3-weth-preflight',weth='base-2026-12-31-v3-weth-state';
function input(stem){
 const declarationBytes=raw(stem+'-declaration.json'), d=JSON.parse(declarationBytes), reader=stem===stable?gz:readWethEvidence;
 return {declarationBytes,upstreamBytes:stem===stable?raw(d.sourceArchive):readWethEvidence(d.sourceArchive),archiveBytes:reader(stem+'-result.json'),journalBytes:reader(stem+'-journal.jsonl'),anchorPreflightBytes:d.preflightArchive?readWethEvidence(d.preflightArchive):null};
}
test('actual historical registry and full declared schedule reconstruct without decoding twice',async()=>{
 for(const [id,stem,n] of [['stable_historical_v1',stable,103],['weth_preflight_v1',pre,27],['weth_historical_v1',weth,77]]){
  const p=getV3StateProfile(id),v=validateV3StateProfile(p),bytes=input(stem),a=validateV3StateArchive(p,bytes);
  assert.equal(v.status,'declared_scope_valid');assert.equal(v.schedule.length,n);assert.equal(a.status,'historical_scope_reconstructed',a.reason);assert.equal(a.requests,n);
  assert.equal(a.executable,false);assert.equal(a.currentVerified,false);
  if(stem===stable){assert.equal(a.strictPacingPassed,true);assert.equal(a.minGapMs,500);await replayStable(JSON.parse(bytes.archiveBytes));}
  else if(stem===pre){assert.equal(a.strictPacingPassed,false);assert.deepEqual(a.paceViolations,[{id:20,gapMs:499,requiredMs:500}]);}
  else {assert.equal(a.strictPacingPassed,false);assert.equal(a.minGapMs,500);assert.deepEqual(a.preflightPaceViolations,[{id:20,gapMs:499,requiredMs:500}]);await replayWeth(JSON.parse(bytes.archiveBytes));}
 }
});
test('experimental profile mutants cannot expand reviewed scope or inherit production permission',()=>{
 const mutations=[
  p=>p.tokens.reverse(),p=>p.tokens[0].decimals=6,p=>p.pools[0].pool='0x0000000000000000000000000000000000000001',
  p=>p.pools[0].venue='unreviewed',p=>p.pools[0].feePips=500,p=>p.pools[0].factory=p.pools[1].factory,
  p=>p.pools[0].lens=p.pools[1].lens,p=>p.pools[0].bitmapWords.push(-789),p=>p.pools[0].bitmapWords.reverse(),
  p=>p.blocks.reverse(),p=>p.blocks[1].timestampSeconds++,p=>p.bounds.paceMs=0,p=>p.bounds.maxReads++,
  p=>p.origin.archiveSHA256='0'.repeat(64),p=>p.executable=true,p=>p.id='experimental'
 ];
 for(const mutate of mutations){const p=getV3StateProfile('weth_historical_v1');mutate(p);const v=validateV3StateProfile(p);assert.equal(v.status,'withheld');assert.equal(v.executable,false);}
 assert.throws(()=>getV3StateProfile('__proto__'),/unknown_profile/);
});
test('experimental archive mutations fail closed on source bytes and cross-scope',()=>{
 const p=getV3StateProfile('weth_historical_v1'),d=input(weth);
 for(const key of ['declarationBytes','upstreamBytes','archiveBytes','journalBytes','anchorPreflightBytes']){
  const b=Buffer.from(d[key]);b[0]^=1;assert.equal(validateV3StateArchive(p,{...d,[key]:b}).status,'withheld');
 }
 assert.equal(validateV3StateArchive(p,input(stable)).status,'withheld');
 assert.equal(validateV3StateArchive(p,{...d,anchorPreflightBytes:null}).status,'withheld');
});

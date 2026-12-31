import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {candidateHeadRejection} from '../candidate-head-policy.mjs';

const bytes=readFileSync(new URL('../../docs/evidence/base-2026-12-31-event-quote-result.json',import.meta.url));
const snapshot=JSON.parse(bytes);
const normalized=h=>({number:BigInt(h.number),idHash:h.hash,time:h.timestampSeconds*1000});
test('actual event-triggered quote evidence is rejected as live across every candidate length',()=>{
 assert.equal(createHash('sha256').update(bytes).digest('hex'),'3769b5622edbe02592c3cbfae4e44ac5ff3227b6be7bed2cc10481b59d02936d');
 for(const a of snapshot.attempts){
  assert.equal(a.freshness,'superseded_by_observed_head');
  const target=normalized(a.head),latest=normalized(snapshot.heads.find(h=>h.number===a.latestHeadAtCompletion)),nowMs=Date.parse(snapshot.startedAt)+a.completedElapsedMs;
  assert.equal(candidateHeadRejection({mode:'live',expected:target,head:latest,nowMs,maxAge:120000}),'live_head_advanced');
  assert.equal(candidateHeadRejection({mode:'historical',expected:target,head:latest,nowMs,maxAge:120000}),null);
 }
 assert.equal(snapshot.attempts[0].head.timestampSeconds,snapshot.heads.find(h=>h.number===snapshot.attempts[0].latestHeadAtCompletion).timestampSeconds);
});
test('same identity is necessary but not sufficient; timestamps and observed head freshness still checked',()=>{
 const expected={number:5n,idHash:'0x'+'12'.repeat(32),time:100000},nowMs=100200,maxAge=120000;
 const ask=(head,mode='live',now=nowMs)=>candidateHeadRejection({mode,expected,head,nowMs:now,maxAge});
 assert.equal(ask(expected),null);
 assert.equal(ask(null),'invalid_live_observed_head');
 assert.equal(ask({...expected,number:6n,idHash:'0x'+'34'.repeat(32)}),'live_head_advanced');
 assert.equal(ask({...expected,number:6n}),'invalid_live_observed_head');
 assert.equal(ask({...expected,time:expected.time+1000}),'invalid_live_observed_head');
 assert.equal(ask(expected,'live',220001),'stale_or_future_live_block');
 assert.equal(ask(expected,'historical'),'invalid_historical_head_or_block');
});

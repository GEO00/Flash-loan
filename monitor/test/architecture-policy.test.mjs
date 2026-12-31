import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {auditRuntimeBoundaries,RUNTIME_BOUNDARIES} from '../architecture-policy.mjs';
const root=new URL('../',import.meta.url);const read=rel=>fs.readFileSync(new URL(rel,root),'utf8');
function mutate(file,addition){return auditRuntimeBoundaries({read:p=>read(p)+(p===file?'\n'+addition:'')});}
test('actual runtime entrypoint literal dependency closure is reviewed; experimental local graph not reachable',()=>{
 const a=auditRuntimeBoundaries();
 assert.equal(a.status,'within_reviewed_static_boundaries');assert.deepEqual(a.violations,[]);
 assert.equal(a.rows.length,5);assert.deepEqual(a.rows.map(r=>r.observedModules),[2,4,2,13,41]);
 // Only the pure archive budget projector may reach the server; the
 // persistent reservation ledger and origin collectors stay unreachable.
 assert.deepEqual(a.rows.filter(r=>r.modules.includes('paper-monitor-budget.mjs')).map(r=>r.entrypoint),['server.mjs']);
 assert.deepEqual(a.rows.filter(r=>r.modules.includes('additional-archive-budget.mjs')).map(r=>r.entrypoint),['server.mjs']);
 assert.deepEqual(a.rows.filter(r=>r.modules.includes('weth-depth-size-ceiling.mjs')).map(r=>r.entrypoint),['server.mjs']);
 assert.ok(a.rows.every(r=>r.modules.every(p=>!p.includes('weth-depth-shock')&&!p.includes('weth-depth-size-replay')&&!p.includes('weth-depth-fee'))));
 assert.ok(a.rows.every(r=>r.modules.every(p=>p!=='paper-budget-ledger.mjs'&&p!=='retrospective-range-ledger.mjs'&&!p.includes('curve-ng-two-coin-view-experiment')&&!p.includes('spot-endpoint-runner')&&!p.includes('stage-b2-runner')&&!p.includes('receipt-root-runner')&&!p.includes('shock-range-parity')&&!p.includes('cl-qualification-runner')&&!p.includes('curve-ng-registry-discovery'))));
 assert.ok(a.rows.every(r=>r.modules.every(p=>!p.includes('local-quote-v2')&&!p.includes('route-search-v2')&&!p.includes('four-pool-v2'))));
 // Only offline replay/identity math is reachable, not the collector runner.
 for(const mod of ['v4-identity-observation.mjs','v4-identity-state.mjs','v3-local-quote.mjs','header-log-bloom.mjs','v4-quoter-identity.mjs','v4-quote-study.mjs','v4-quote-study-observation.mjs','v4-event-census.mjs','v4-event-decoder.mjs','aero-token-registry-observation.mjs'])assert.deepEqual(a.rows.filter(r=>r.modules.includes(mod)).map(r=>r.entrypoint),['server.mjs']);
 assert.ok(a.rows.every(r=>!r.modules.includes('v4-identity-observation-runner.mjs')&&!r.modules.includes('maverick-identity.mjs')&&!r.modules.includes('v4-quoter-identity-runner.mjs')&&!r.modules.includes('v4-quote-study-runner.mjs')&&!r.modules.includes('v4-event-census-runner.mjs')&&!r.modules.includes('aero-token-registry-runner.mjs')));
 assert.equal(a.executable,false);
});
test('synthetic forbidden dependency mutations in actual runtime sources are identified without reading target',()=>{
 for(const [addition,code] of [
  ["import './v3-local-quote-v2.mjs';",'unreviewed_runtime_dependency'],
  ["export {x} from './local-route-search-v2.mjs';",'unreviewed_runtime_dependency'],
  ["const z=async()=>import('./v3-four-pool-v2-parity.mjs');",'unreviewed_runtime_dependency'],
  ["const z=async p=>import(p);",'computed_dependency'],
  ["import x from 'node:child_process';",'forbidden_external_dependency'],
  ["import x from 'web3';",'unreviewed_external_dependency'],
  ["import x from '../secrets.mjs';",'unreviewed_runtime_path'],
  ["import {Wallet as W} from 'ethers';",'signing_import'],
  ["const z=new ethers.Wallet('not_a_key');",'signing_constructor'],
  ["const z=()=>rpc('eth_sendRawTransaction',[]);",'write_rpc_literal'],
  ["const z=()=>wallet.signTransaction({});",'signing_or_broadcast_call']
 ]){
  const a=mutate('scanner.mjs',addition);
  assert.equal(a.status,'unreviewed',addition);
  assert.ok(a.violations.some(v=>v.code===code&&v.entrypoint==='scanner.mjs'),addition);
 }
});
test('transitive permitted intermediary cannot introduce unreviewed path and unresolved source withheld',()=>{
 const a=mutate('candidate-head-policy.mjs',"import './v3-four-pool-scope-v2.mjs';");
 assert.equal(a.status,'unreviewed');
 assert.ok(a.violations.some(v=>v.entrypoint==='scanner.mjs'&&v.file==='v3-four-pool-scope-v2.mjs'));
 const b=auditRuntimeBoundaries({read:p=>{if(p==='scanner.mjs')throw Error('missing');return read(p);}});
 assert.ok(b.violations.some(v=>v.code==='runtime_source_unavailable'));
});

test('frozen header assertion exception does not permit edited dynamic require or origin runner',()=>{
 const modified=mutate('header-log-bloom.mjs',"const x=(p)=>require(p);");
 assert.ok(modified.violations.some(v=>v.entrypoint==='server.mjs'&&v.code==='computed_dependency'));
 const runner=mutate('v4-identity-observation.mjs',"import './v4-identity-observation-runner.mjs';");
 assert.ok(runner.violations.some(v=>v.entrypoint==='server.mjs'&&v.file==='v4-identity-observation-runner.mjs'&&v.code==='unreviewed_runtime_dependency'));
 for(const [from,runnerFile] of [['v4-quoter-identity.mjs','v4-quoter-identity-runner.mjs'],['v4-quote-study-observation.mjs','v4-quote-study-runner.mjs'],['v4-event-census.mjs','v4-event-census-runner.mjs'],['aero-token-registry-observation.mjs','aero-token-registry-runner.mjs']]){
  const a=mutate(from,"import './"+runnerFile+"';");
  assert.ok(a.violations.some(v=>v.entrypoint==='server.mjs'&&v.file===runnerFile&&v.code==='unreviewed_runtime_dependency'));
 }
});

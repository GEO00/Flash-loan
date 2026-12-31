import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {deriveFixtureDeclaration,deriveDeclaration,projectJournal,replayEvidence} from '../weth-prospective-spot.mjs';
import {AGGREGATE_ABI} from '../v3-temporal-spot-aggregate.mjs';
import {normalizeHead} from '../canonical-head-sample.mjs';
const arch=n=>JSON.parse(gunzipSync(readFileSync(new URL('../../docs/evidence/base-2026-12-31-'+n+'-result.json.gz',import.meta.url))));
const flow=arch('v3-flow-stratified-spot'),stream=arch('v3-shock-stream'),rawHeaders=stream.journal.filter(x=>x.direction==='receive').map(x=>JSON.parse(x.raw)).map(x=>x.params?.result).filter(x=>x?.parentHash);
const hcore=raw=>{const h=normalizeHead(raw);return {number:h.number,hash:h.hash,parentHash:h.parentHash,timestampSeconds:h.timestampSeconds};};
const head=n=>hcore(rawHeaders.find(x=>BigInt(x.number)===BigInt(n)));
const anchor=n=>{const event=head(n),parent=head(n-1);return {selectedBlock:event.number,expectedHash:event.hash,event,parent,exactLogIdentityMatched:true,status:'historical_exact_selected_anchor'};};
const good=anchor(77512349),other=anchor(77512431),select=(sign,x)=>({sign,selected:x?{blockNumber:x.selectedBlock,blockHash:x.expectedHash}:null});
const plan=async xs=>deriveFixtureDeclaration({selection:[select('positive',xs[0]),select('negative',xs[1])],anchors:xs.filter(Boolean)});
const at=i=>new Date(Date.parse('2026-12-31T07:01:00.000Z')+i*600).toISOString();
const rangeFixtureBlock=flow.blocks.find(x=>x.head.number==='77512349'),flowRows=flow.journal.filter(r=>r.headHash===rangeFixtureBlock.head.hash);
const fixtureResult=(s)=>{
 if(s.role==='chain')return '0x2105';
 if(s.role==='pre_header'||s.role==='post_header')return rawHeaders.find(h=>h.hash===s.head.hash);
 if(s.role==='runtime')return flowRows.find(r=>r.role==='runtime'&&r.params[0].toLowerCase()===s.address).result;
 // Explicit synthetic transport: historical aggregate children at a different
 // head are re-encoded to exercise decode only; not an actual receipt there.
 const old=flowRows.filter(r=>r.role==='aggregate')[s.chunkIndex], [,rows]=AGGREGATE_ABI.decodeFunctionResult('multicall',old.result);
 return AGGREGATE_ABI.encodeFunctionResult('multicall',[BigInt(s.head.number),rows]);
};
function journal(d){return d.requests.map((s,i)=>({id:s.id,method:s.method,params:s.params,role:s.role,headHash:s.head?.hash??null,startedAt:at(i),finishedAt:new Date(Date.parse(at(i))+30).toISOString(),result:fixtureResult(s)}));}
const project=(d,j)=>projectJournal(d,j,{startedAt:at(0),finishedAt:at(j.length),sourceType:'synthetic_transport_fixture'});
test('four distinct exact heads freeze 45 origin, 140 getter children, 96 retained rows and chronological order',async()=>{
 const d=await plan([good,other]);assert.equal(d.plannedHeads,4);assert.equal(d.bounds.maxOriginReads,45);assert.equal(d.plannedRows,96);assert.equal(d.plannedSubcalls,140);assert.deepEqual(d.blocks.map(b=>b.head.number),['77512348','77512349','77512430','77512431']);assert.ok(d.blocks.every(b=>b.rows.length===24&&b.runtime.length===7&&b.chunks[0].length===24&&b.chunks[1].length===11));assert.ok(d.requests.every(s=>['eth_chainId','eth_getBlockByNumber','eth_getCode','eth_call'].includes(s.method)));assert.equal(d.networkAuthorized,false);
});
test('shared heads dedup, missing strata and empty cohort explicit; no wire for zero',async()=>{
 const both=await plan([good,good]);assert.equal(both.plannedHeads,2);assert.equal(both.bounds.maxOriginReads,23);assert.equal(both.strata.length,2);
 const empty=await plan([null,null]);assert.equal(empty.bounds.maxOriginReads,0);assert.equal(project(empty,[]).status,'no_qualified_anchors');assert.ok(empty.strata.every(x=>x.status==='no_qualifying_event'));
 const withheld=await deriveFixtureDeclaration({selection:[select('positive',good),select('negative',null)],anchors:[{...good,status:'withheld_unreconciled'}]});assert.equal(withheld.requests.length,0);assert.equal(withheld.strata[0].status,'withheld_unreconciled_anchor');
});
test('actual prior byte fixtures exercised as labeled synthetic, no quote, all 48 rows retained; independent replay',async()=>{
 const d=await plan([good,null]),j=journal(d),a=project(d,j);assert.equal(a.status,'observed_aggregate_spot_liquidity_only');assert.equal(a.sourceType,'synthetic_transport_fixture');assert.equal(a.coverage.completeHeads,2);assert.equal(a.coverage.plannedRows,48);assert.equal(a.coverage.withheldRows,0);assert.equal(a.coverage.grossNonpositiveCeilings+a.coverage.referenceFeeNonpositiveCeilings+a.coverage.assumedReserveNonpositiveCeilings+a.coverage.inconclusiveCeilings,48);assert.equal(a.exactQuoteAttempted,false);assert.equal(a.currentVerified,false);assert.equal(a.executable,false);assert.deepEqual(replayEvidence(a,d,j),a);
 assert.throws(()=>projectJournal(d,j,{startedAt:at(0),finishedAt:at(j.length),sourceType:'actual_historical_aggregate_spot_liquidity'}),/source_type/);
});
test('a late canonical or ABI mismatch withholds head economics; all following rows retained and no journal after failure',async()=>{
 const d=await plan([good,null]),j=journal(d);const post=d.requests.findIndex(x=>x.role==='post_header');const bad=structuredClone(j.slice(0,post+1));bad[post].result=rawHeaders.find(x=>x.hash===good.event.hash);
 const a=project(d,bad);assert.equal(a.status,'partial_or_unavailable');assert.equal(a.coverage.withheldRows,48);assert.ok(a.blocks.every(b=>b.rows.every(r=>r.returnedUpperUnits===null)));assert.throws(()=>project(d,[...bad,j[post+1]]),/journal_after_failure/);
 const wrong=structuredClone(j.slice(0,3));wrong[2].params[1]=good.event.hash;assert.throws(()=>project(d,wrong),/journal_scope/);
 const paced=structuredClone(j.slice(0,2));paced[1].startedAt=paced[0].finishedAt;assert.throws(()=>project(d,paced),/journal_time_or_shape/);
});
test('no caller-supplied fake actual range pins; fixture anchor identity enforced',async()=>{
 await assert.rejects(deriveDeclaration({rangeArtifact:Buffer.from('x'),journalArtifact:Buffer.from('x'),declarationArtifact:Buffer.from('x'),pins:{}}),/source_digest_missing/);
 await assert.rejects(deriveFixtureDeclaration({selection:[select('positive',good),select('negative',null)],anchors:[{...good,parent:other.parent}]}),/anchor_identity/);
});
test('sealed fresh actual range derives only two exact selected heads, missing opposite stratum retained; no positive authorization',async()=>{
 const {buildManifest}=await import('../weth-prospective-spot-runner.mjs'),m=await buildManifest(),prefix='../../docs/evidence/base-2026-12-31-weth-prospective-';
 const raw=n=>readFileSync(new URL(prefix+n,import.meta.url)),d=await deriveDeclaration({rangeArtifact:raw('range-result.json.gz'),journalArtifact:raw('range-journal.jsonl.gz'),declarationArtifact:raw('range-declaration.json'),pins:m.sourcePins});
 assert.deepEqual(d,JSON.parse(raw('spot-declaration.json')));assert.deepEqual(m,JSON.parse(raw('spot-manifest.json')));
 assert.deepEqual(d.blocks.map(b=>b.head.number),['77547769','77547770']);assert.equal(d.strata[1].status,'no_qualifying_event');assert.equal(d.plannedRows,48);assert.equal(d.plannedSubcalls,70);assert.equal(m.bounds.maxOriginReads,23);assert.equal(m.networkAuthorized,false);
 const bad=Buffer.from(raw('range-result.json.gz'));bad[0]^=1;await assert.rejects(deriveDeclaration({rangeArtifact:bad,journalArtifact:raw('range-journal.jsonl.gz'),declarationArtifact:raw('range-declaration.json'),pins:m.sourcePins}),/range_compressed_digest/);
});
test('locked actual manifest transport rejects arbitrary/faster scope with mock fetch only',async()=>{
 const {buildManifest,privateTransport}=await import('../weth-prospective-spot-runner.mjs'),m=await buildManifest();let calls=0,t=Date.parse('2026-12-31T06:54:00.000Z');
 const fetcher=async()=>{calls++;return new Response(JSON.stringify({jsonrpc:'2.0',id:1,result:'0x2105'}),{status:200});};
 const options={fetcher,now:()=>t},fake='https://base-mainnet.g.alchemy.com/v2/fixture_key';
 await assert.rejects(privateTransport('https://wrong.invalid/v2/fixture_key',m,options),/dedicated_required/);
 const rpc=await privateTransport(fake,m,options);assert.equal(await rpc({jsonrpc:'2.0',id:1,method:'eth_chainId',params:[]}), '0x2105');
 await assert.rejects(rpc({jsonrpc:'2.0',id:2,method:'eth_getBlockByNumber',params:['0x49f48c1',false]}),/fixed_scope_refused|transport_pace_violation/);assert.equal(calls,1);
 await assert.rejects(rpc({jsonrpc:'2.0',id:2,method:'eth_getBlockByNumber',params:['latest',false]}),/fixed_scope_refused/);assert.equal(calls,1);
});

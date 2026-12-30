import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {readOperationsReview} from '../operations-review.mjs';

const source = await readFile(new URL('../public/operations.js',import.meta.url),'utf8');
const html = await readFile(new URL('../public/operations.html',import.meta.url),'utf8');
const {validateOperationsReview,buildRows,filterRows,money,parseReserve} = await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));

test('operator projection validates the real archive and preserves distinct denominators',async()=>{
 const data=validateOperationsReview(await readOperationsReview());
 assert.equal(data.counts.quotedPathSizeObservations,104);
 assert.equal(data.counts.rawQuotedPathSizeReceipts,134);
 assert.equal(data.counts.repeatedPathSizeReceipts,30);
 assert.equal(data.counts.executedTradesInResearch,0);
 assert.equal(data.counts.positiveGross,0);
 assert.equal(data.counts.completedSamples,5);
 assert.equal(data.counts.unavailableSamples,1);
 const rows=buildRows(data);
 assert.equal(rows.length,6);
 assert.equal(rows.filter(r=>r.lane==='baseline').reduce((n,r)=>n+r.quotedCycles,0),81);
 assert.equal(rows.find(r=>r.lane==='six').quotedCycles,2);
 assert.equal(rows.find(r=>r.lane==='expanded').quotedCycles,21);
 assert.equal(rows.reduce((n,r)=>n+r.quotedCycles,0),104);
 assert.equal(rows.find(r=>r.status==='unavailable').bestNetUsdcUnits,null);
 assert.equal(rows.find(r=>r.lane==='expanded').bestGrossUsdcUnits,'-303323224');
 assert.equal(rows.find(r=>r.lane==='expanded').bestNetUsdcUnits,'-303873224');
 const six=rows.find(r=>r.lane==='six');
 assert.equal(six.bestGrossUsdcUnits,six.details.reduce((a,b)=>a===null||BigInt(b.grossUsdcUnits)>BigInt(a)?b.grossUsdcUnits:a,null));
 assert.equal(six.details.length,2);
 assert.equal(rows.find(r=>r.lane==='expanded').details.length,21);
 assert.ok(Array.isArray(data.sourceArchives)&&data.sourceArchives.length===4);
 for(const row of data.sourceArchives){const name=row.name??row.source;const hash=row.sha??row.sha256??row.sourceSHA256;assert.match(name,/^base-2026-12-30-/);assert.match(hash,/^[0-9a-f]{64}$/);}
});
test('filters, search, sort and unknown rows work against the real archive',async()=>{
 const rows=buildRows(await readOperationsReview());
 assert.equal(filterRows(rows,{size:'100'}).length,2);
 assert.equal(filterRows(rows,{search:'wstETH'}).length,1);
 assert.deepEqual(filterRows(rows,{lane:'six',search:'uniswap-v2'}).map(r=>r.id),['six']);
 assert.equal(filterRows(rows,{search:'absent token'}).length,0);
 const sorted=filterRows(rows);
 assert.equal(sorted[0].bestNetUsdcUnits,'-125354');
 assert.equal(sorted.at(-1).status,'unavailable');
 assert.equal(filterRows(rows,{sort:'archive'})[2].status,'unavailable');
 assert.equal(filterRows(rows,{sort:'gross'})[0].bestGrossUsdcUnits,'-25354');
});
test('formatting and reserve input use exact base units and never coerce missing costs',()=>{
 assert.equal(money(null),'—');
 assert.equal(money('-25354'),'−0.025354 USDC');
 assert.equal(money('10000001'),'10.000001 USDC');
 assert.equal(money('9007199254740993123456'),'9,007,199,254,740,993.123456 USDC');
 assert.equal(money('0'),'0.00 USDC');
 assert.equal(parseReserve('0.05'),50000n);
 assert.equal(parseReserve('0.000001'),1n);
 assert.equal(parseReserve('0'),0n);
 for(const v of ['', '0.0000001','-1','1e5','NaN','+2','01','1,000'])assert.equal(parseReserve(v),null);
 assert.throws(()=>money('1.2'));
});
test('malformed counts, financial claims or executable flags fail closed',async()=>{
 const original=await readOperationsReview();
 const mutations=[
  d=>d.executable=true,
  d=>d.actualExecutionVerified=true,
  d=>d.actualGasMeasured=true,
  d=>d.metrics.realizedProfit='0',
  d=>d.metrics.successRate=100,
  d=>d.metrics.aiAccuracy=.9,
  d=>d.counts.quotedPathSizeObservations=134,
  d=>d.counts.rawQuotedPathSizeReceipts=104,
  d=>d.counts.positiveGross=1,
  d=>d.testCounts.total++,
  d=>d.samples[0].bestGrossUsdcUnits='1',
  d=>d.expandedAsset.paths.pop(),
  d=>d.sixFamily.counts.additional+=1,
  d=>d.observedLenderFeeBps='-1'
 ];
 for(const mutate of mutations){const data=structuredClone(original);mutate(data);assert.throws(()=>validateOperationsReview(data));}
});
test('operations front end has a read-only fetch and preserves original surface areas',()=>{
 assert.ok(html.includes('id="overview"')&&html.includes('id="routes"')&&html.includes('id="performance"')&&html.includes('id="risk"')&&html.includes('id="analytics"')&&html.includes('id="parameters"'));
 assert.ok(html.includes('href="/research"'));
 assert.ok(html.includes('EXECUTION LOCKED'));
 assert.ok(html.includes('Read historical evidence')||html.includes('Reading historical evidence'));
 assert.equal((source.match(/fetch\(/g)||[]).length,1);
 assert.match(source,/fetch\('\/api\/operations-review',\{method:'GET'/);
 assert.doesNotMatch(source,/eth_send|window\.ethereum|privateKey|\/api\/scan|method:'POST'|innerHTML/);
 assert.doesNotMatch(html,/https?:\/\/|\bonclick\s*=|<script(?![^>]+src="\/operations\.js")[^>]*>/i);
});

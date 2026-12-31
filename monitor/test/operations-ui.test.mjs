import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {readOperationsReview} from '../operations-review.mjs';

const source = await readFile(new URL('../public/operations.js',import.meta.url),'utf8');
const html = await readFile(new URL('../public/operations.html',import.meta.url),'utf8');
const {validateOperationsReview,validateResearchProgress,renderResearchProgress,buildRows,filterRows,money,parseReserve} = await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));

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


const progressFixture=async()=>{
 const combined=JSON.parse(await readFile(new URL('../../docs/evidence/size-holdout-2-alchemy/combined-analysis.json',import.meta.url),'utf8'));
 const heads=JSON.parse(await readFile(new URL('../../docs/evidence/base-2026-12-31-alchemy-head-sample.json',import.meta.url),'utf8'));
 return {
  asOfUtc:'2026-12-31T00:18:00Z',testCounts:{total:408,monitor:323,localEvm:69,legacy:16,sourceTree:'2568a15aa1610ee358624bed538d8547a3ef2b97'},
  holdout:{sampleCount:3,quotedRows:144,declaredRows:144,positiveGross:0,positiveAfterAssumedCosts:0,positiveZeroFeeCounterfactual:0,bestEstimatedNetUsdcUnits:'-55665',gasAssumptionUsdcUnits:'50000',loanFeeBps:'5',samples:combined.samples.map(s=>({blockNumber:s.block.number,blockTimestamp:s.block.timestamp,quotedRows:s.quoted,declaredRows:s.declared,provider:s.provider,bestEstimatedNetUsdcUnits:s.best.netAssumedGas}))},
  headStream:{received:40,contiguousTransitions:39,gaps:0,medianInterArrivalMs:200,p95InterArrivalMs:234,unsubscribed:true,startedAt:heads.startedAt,finishedAt:heads.finishedAt},
  eventRead:{watchedPools:39,reads:9,observedLogCount:0,priorQuoteKeyAccepted:false},
  notice:'Fixed historical evidence only; separate denominators, no live trading or measured returns.'
 };
};
test('optional research progress validates independently and never merges denominators',async()=>{
 const original=await readOperationsReview();delete original.researchProgress;
 assert.equal(validateOperationsReview(original),original);
 assert.equal(Object.hasOwn(original,'researchProgress'),false);
 const p=await progressFixture();
 assert.equal(validateResearchProgress(p),p);
 const d={...original,researchProgress:p};
 assert.equal(validateOperationsReview(d).counts.quotedPathSizeObservations,104);
 assert.equal(d.researchProgress.holdout.quotedRows,144);
 assert.equal(buildRows(d).reduce((n,r)=>n+r.quotedCycles,0),104);
 assert.equal(money(d.researchProgress.holdout.bestEstimatedNetUsdcUnits),'−0.055665 USDC');
 const integrated=await readOperationsReview();
 if(Object.hasOwn(integrated,'researchProgress')){
  assert.equal(validateOperationsReview(integrated),integrated);
  assert.equal(integrated.researchProgress.holdout.quotedRows,144);
  assert.equal(integrated.researchProgress.headStream.medianInterArrivalMs,200);
 }
});
test('research progress malformed evidence and unsupported positive or live claims fail closed',async()=>{
 const p=await progressFixture();const original=await readOperationsReview();
 const mutations=[
  d=>d.asOfUtc='2026-02-30T00:18:00Z',
  d=>d.asOfUtc='2026-12-29T00:00:00Z',
  d=>d.testCounts.total++,
  d=>d.testCounts.sourceTree='not-a-tree',
  d=>d.holdout.sampleCount++,
  d=>d.holdout.quotedRows=143,
  d=>d.holdout.samples[0].quotedRows=49,
  d=>d.holdout.samples[1].blockNumber=d.holdout.samples[0].blockNumber,
  d=>d.holdout.samples[1].provider='Unknown endpoint',
  d=>d.holdout.samples[1].bestEstimatedNetUsdcUnits='0.01',
  d=>d.holdout.samples[2].bestEstimatedNetUsdcUnits='1',
  d=>d.holdout.bestEstimatedNetUsdcUnits='-55855',
  d=>d.holdout.positiveGross=1,
  d=>d.holdout.positiveAfterAssumedCosts=1,
  d=>d.holdout.positiveZeroFeeCounterfactual=1,
  d=>d.holdout.gasAssumptionUsdcUnits=null,
  d=>d.holdout.loanFeeBps='-5',
  d=>d.headStream.contiguousTransitions=40,
  d=>d.headStream.gaps=1,
  d=>d.headStream.p95InterArrivalMs=199,
  d=>d.headStream.unsubscribed=false,
  d=>d.headStream.finishedAt=d.headStream.startedAt,
  d=>d.eventRead.priorQuoteKeyAccepted=true,
  d=>d.eventRead.observedLogCount=-1,
  d=>d.liveTrading=true
 ];
 for(const mutate of mutations){const data=structuredClone(p);mutate(data);assert.throws(()=>validateOperationsReview({...original,researchProgress:data}));}
 assert.throws(()=>validateOperationsReview({...original,researchProgress:null}));
});
test('research lane renders validated actual amounts and cadence, then hides and clears when absent',async()=>{
 class Node {
  constructor(){this.textContent='';this.children=[];this.hidden=false;this.className='';}
  append(...nodes){this.children.push(...nodes);}
  replaceChildren(...nodes){this.children=[...nodes];}
 }
 const ids=new Map([...html.matchAll(/id="([^"]+)"/g)].map(m=>[m[1],new Node()]));
 const root={getElementById:id=>{assert.ok(ids.has(id),'DOM id '+id);return ids.get(id);},createElement:()=>new Node()};
 const p=await progressFixture();
 renderResearchProgress(p,root);
 const $=id=>ids.get(id);
 assert.equal($('research-progress').hidden,false);
 assert.equal($('holdout-coverage').textContent,'144 / 144');
 assert.equal($('holdout-gross').textContent,'0');
 assert.equal($('holdout-net-positive').textContent,'0');
 assert.equal($('holdout-zero-fee').textContent,'0');
 assert.equal($('holdout-best-net').textContent,'−0.055665 USDC');
 assert.equal($('holdout-best-net').className,'negative');
 assert.match($('holdout-cost-basis').textContent,/assumed 0.05 USDC gas reserve/);
 assert.equal($('head-cadence').textContent,'200 ms');
 assert.match($('head-note').textContent,/not quote or execution latency/);
 assert.equal($('head-p95').textContent,'234 ms');
 assert.equal($('head-received').textContent,'40');
 assert.equal($('head-contiguous').textContent,'39');
 assert.equal($('head-gaps').textContent,'0');
 assert.match($('event-note').textContent,/9 exact reads, 39 watched historical pools, 0 returned logs/);
 assert.equal($('event-old-quote').textContent,'Rejected');
 assert.equal($('progress-tests').textContent,'408');
 assert.equal($('holdout-samples').children.length,3);
 assert.match($('holdout-samples').children[0].children[1].textContent,/Public Base HTTPS/);
 assert.match($('holdout-samples').children[2].children[1].textContent,/Dedicated Alchemy HTTPS/);
 assert.match($('progress-as-of').textContent,/not connected to a live bot/);
 renderResearchProgress(undefined,root);
 assert.equal($('research-progress').hidden,true);
 for(const id of ['holdout-coverage','holdout-best-net','head-cadence','progress-tests','progress-notice'])assert.equal($(id).textContent,'');
 assert.deepEqual($('holdout-samples').children,[]);
});

test('optional event-trigger evidence rejects current trading claims and reports superseded quote samples separately',async()=>{
 const p=await progressFixture();
 const eventQuote={attempts:3,completed:3,superseded:3,sameLatestObservedHead:0,durationMs:[535,484,484],grossUsdcUnits:'-1126',estimatedNetUsdcUnits:'-56126',assumedGasReserveUsdcUnits:'50000',loanFeeBps:'5',startedAt:'2026-12-31T00:46:32.639Z',finishedAt:'2026-12-31T00:46:36.955Z'};
 const progress={...p,asOfUtc:'2026-12-31T00:47:00Z',eventQuote};
 assert.equal(validateResearchProgress(progress),progress);
 const original=await readOperationsReview();
 assert.equal(validateOperationsReview({...original,researchProgress:progress}).counts.quotedPathSizeObservations,104);
 for(const mutate of [q=>q.sameLatestObservedHead=1,q=>q.superseded=2,q=>q.completed=4,q=>q.durationMs.pop(),q=>q.durationMs[0]=-1,q=>q.grossUsdcUnits='1',q=>q.estimatedNetUsdcUnits='-1',q=>q.finishedAt='2026-12-31T00:48:00Z']){
  const x=structuredClone(progress);mutate(x.eventQuote);assert.throws(()=>validateResearchProgress(x));
 }
 class Node {constructor(){this.textContent='';this.children=[];this.hidden=false;this.className='';}append(...nodes){this.children.push(...nodes);}replaceChildren(...nodes){this.children=[...nodes];}}
 const ids=new Map([...html.matchAll(/id="([^"]+)"/g)].map(m=>[m[1],new Node()]));
 const $=id=>ids.get(id),root={getElementById:$,createElement:()=>new Node()};
 renderResearchProgress(progress,root);
 assert.equal($('event-quote').hidden,false);
 assert.equal($('event-quote-superseded').textContent,'3 / 3');
 assert.match($('event-quote-note').textContent,/newer observed head.*No current trading signal/);
 assert.equal($('event-quote-same-head').textContent,'0');
 assert.equal($('event-quote-duration').textContent,'535 / 484 / 484 ms');
 assert.equal($('event-quote-gross').textContent,'−0.001126 USDC');
 assert.equal($('event-quote-net').textContent,'−0.056126 USDC');
 assert.equal($('progress-tests').textContent,'408');
 renderResearchProgress(p,root);
 assert.equal($('event-quote').hidden,true);
 for(const id of ['event-quote-net','event-quote-superseded','event-quote-duration'])assert.equal($(id).textContent,'');
});

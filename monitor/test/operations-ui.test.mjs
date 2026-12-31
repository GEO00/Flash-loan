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

const v3ResearchFixture=()=>({
 localV3:{parityLegs:6,parityMatched:6,stateReads:103,poolSnapshots:6,recordedPaths:90,medianUs:234,p95Us:655,localOnly:true},
 sizeDirectionHoldout:{actualPaths:8,priorControl:1,newPaths:7,localMatchedNew:5,abstainedNew:2,actualLegs:16,localExactLegs:13,localAbstainedLegs:3,mismatches:0,grossPositive:0,sameBlockOnly:true},
 aggregateState:{historicalBlocks:3,serialReads:103,aggregateReads:13,gettersMatched:84,gettersTotal:84,perCallMs:[227.1,165.3,228],sourceBytecodeEquivalence:false},
 liveLocal:{attempts:3,completed:3,dataReads:9,originRequests:12,quotedRows:6,supersededRows:6,sameHeadRows:0,durationMs:[296,414,297],localOnly:true,observedCurrentQuoter:false,positiveCandidates:0}
});
test('V3 research is optional as one complete lane and malformed observations fail closed',async()=>{
 const old=await progressFixture(),p={...old,...v3ResearchFixture()};
 assert.equal(validateResearchProgress(old),old);
 assert.equal(validateResearchProgress(p),p);
 const d=await readOperationsReview();assert.equal(validateOperationsReview({...d,researchProgress:p}).counts.quotedPathSizeObservations,104);
 assert.equal(buildRows({...d,researchProgress:p}).reduce((n,r)=>n+r.quotedCycles,0),104);
 assert.equal(p.holdout.quotedRows,144);
 for(const key of Object.keys(v3ResearchFixture())){
  const partial=structuredClone(p);delete partial[key];assert.throws(()=>validateResearchProgress(partial));
 }
 const mutations=[
  x=>x.localV3=null,x=>x.localV3.parityMatched--,x=>x.localV3.localOnly=false,x=>x.localV3.medianUs=0,x=>x.localV3.p95Us=200,
  x=>x.sizeDirectionHoldout.newPaths++,x=>x.sizeDirectionHoldout.abstainedNew--,x=>x.sizeDirectionHoldout.localAbstainedLegs--,x=>x.sizeDirectionHoldout.mismatches=1,x=>x.sizeDirectionHoldout.grossPositive=1,x=>x.sizeDirectionHoldout.sameBlockOnly=false,
  x=>x.aggregateState.serialReads=102,x=>x.aggregateState.aggregateReads=104,x=>x.aggregateState.gettersMatched--,x=>x.aggregateState.perCallMs.pop(),x=>x.aggregateState.perCallMs[0]='227.1',x=>x.aggregateState.perCallMs[0]=Infinity,x=>x.aggregateState.sourceBytecodeEquivalence=true,
  x=>x.liveLocal.completed=4,x=>x.liveLocal.dataReads=13,x=>x.liveLocal.sameHeadRows=1,x=>x.liveLocal.supersededRows--,x=>x.liveLocal.durationMs.pop(),x=>x.liveLocal.durationMs[0]=-1,x=>x.liveLocal.observedCurrentQuoter=true,x=>x.liveLocal.positiveCandidates=1,x=>x.liveLocal.localOnly=false,x=>x.liveLocal.realizedProfit='1'
 ];
 for(const mutate of mutations){const x=structuredClone(p);mutate(x);assert.throws(()=>validateResearchProgress(x));}
});
test('V3 lane shows compute separately from acquisition and abstention, clears on older archive or unavailable state',async()=>{
 class Node{constructor(){this.textContent='';this.children=[];this.hidden=false;this.className='';}append(...nodes){this.children.push(...nodes);}replaceChildren(...nodes){this.children=[...nodes];}}
 const ids=new Map([...html.matchAll(/id="([^"]+)"/g)].map(m=>[m[1],new Node()]));
 const $=id=>{assert.ok(ids.has(id),id);return ids.get(id);},root={getElementById:$,createElement:()=>new Node()};
 const old=await progressFixture(),p={...old,...v3ResearchFixture()};
 renderResearchProgress(p,root);
 assert.equal($('v3-research').hidden,false);
 assert.equal($('holdout-coverage').textContent,'144 / 144');
 assert.equal($('v3-compute').textContent,'0.234 ms median · 0.655 ms p95');
 assert.equal($('v3-parity').textContent,'6 / 6 exact legs');
 assert.equal($('v3-pools').textContent,'103 reads · 6 pool snapshots');
 assert.equal($('v3-recorded').textContent,'90');
 assert.equal($('v3-holdout').textContent,'8 paths · 1 prior control · 7 new');
 assert.equal($('v3-holdout-paths').textContent,'5 matched · 2 abstained');
 assert.equal($('v3-holdout-legs').textContent,'13 exact · 3 abstained / 16');
 assert.equal($('v3-holdout-mismatch').textContent,'0');
 assert.equal($('v3-holdout-gross').textContent,'0');
 assert.equal($('v3-state-reads').textContent,'103 serial → 13 aggregate');
 assert.equal($('v3-state-getters').textContent,'84 / 84 across 3 blocks');
 assert.equal($('v3-state-duration').textContent,'227.1 / 165.3 / 228 ms');
 assert.equal($('v3-local-attempts').textContent,'3 / 3');
 assert.equal($('v3-local-requests').textContent,'9 data reads · 12 origin requests');
 assert.equal($('v3-local-rows').textContent,'6 / 6 superseded · 0 same head');
 assert.equal($('v3-local-duration').textContent,'296 / 414 / 297 ms');
 assert.equal($('v3-local-positive').textContent,'0');
 assert.match(html,/already-loaded historical state; excludes RPC and execution/);
 assert.match(html,/No current on-chain quoter observation or same-head signal/);
 assert.match(html,/Do not add them together/);
 renderResearchProgress(old,root);assert.equal($('v3-research').hidden,true);
 for(const [id,node] of ids)if(id.startsWith('v3-')&&id!=='v3-research'&&id!=='v3-title')assert.equal(node.textContent,'');
 renderResearchProgress(p,root);renderResearchProgress(undefined,root);
 assert.equal($('v3-research').hidden,true);assert.equal($('research-progress').hidden,true);assert.equal($('v3-local-rows').textContent,'');
});

const wethEventResearchFixture=()=>({
 asOfUtc:'2026-12-31T02:24:00Z',blocks:16,nonemptyBlocks:12,totalLogs:23,pancakeLogs:15,uniswapLogs:8,coveredStateMatched:2,coveredStateTotal:2,qualifiedState:false,strictPreflightPassed:false,preflightGapMs:499,preflightRequiredMs:500,headerResponsesRehashed:32,addressChecksExcluded:15,addressChecksPossible:17,addressChecksAligned:32,counterfactualLogReadsAvoided:4,actualLogReadsAvoided:0,actualQuotePaths:8,localMatchedPaths:8,actualQuoteLegs:16,localExactLegs:16,grossPositive:0,quoteOriginRequests:33,currentVerified:false,executable:false
});
test('WETH event cohort is optional, independently dated and rejects unsupported state, count, execution and savings claims',async()=>{
 const older={...await progressFixture(),...v3ResearchFixture()},p={...older,wethEventResearch:wethEventResearchFixture()};
 assert.equal(validateResearchProgress(older),older);
 assert.equal(validateResearchProgress(p),p);
 assert.ok(Date.parse(p.wethEventResearch.asOfUtc)>Date.parse(p.asOfUtc));
 const d=await readOperationsReview();
 assert.equal(validateOperationsReview({...d,researchProgress:p}).counts.quotedPathSizeObservations,104);
 assert.equal(buildRows({...d,researchProgress:p}).reduce((n,r)=>n+r.quotedCycles,0),104);
 assert.equal(p.holdout.quotedRows,144);assert.equal(p.localV3.parityLegs,6);
 const mutations=[
  x=>x.asOfUtc='2026-02-30T02:24:00Z',x=>x.blocks++,x=>x.nonemptyBlocks=17,x=>x.totalLogs++,x=>x.pancakeLogs++,x=>x.coveredStateMatched--,
  x=>x.qualifiedState=true,x=>x.strictPreflightPassed=true,x=>x.preflightGapMs=500,x=>x.preflightRequiredMs=499,x=>x.headerResponsesRehashed--,
  x=>x.addressChecksExcluded++,x=>x.addressChecksAligned--,x=>x.counterfactualLogReadsAvoided=5,x=>x.actualLogReadsAvoided=4,
  x=>x.localMatchedPaths--,x=>x.actualQuoteLegs--,x=>x.localExactLegs--,x=>x.grossPositive=1,x=>x.quoteOriginRequests=0,x=>x.currentVerified=true,x=>x.executable=true,x=>x.profit='1',x=>delete x.strictPreflightPassed
 ];
 for(const mutate of mutations){const x=structuredClone(p);mutate(x.wethEventResearch);assert.throws(()=>validateResearchProgress(x));}
 assert.throws(()=>validateResearchProgress({...p,wethEventResearch:null}));
});
test('WETH lane preserves failure and scoped bloom limitations, separate date, measured vs hypothetical requests and clears stale data',async()=>{
 class Node{constructor(){this.textContent='';this.children=[];this.hidden=false;this.className='';}append(...nodes){this.children.push(...nodes);}replaceChildren(...nodes){this.children=[...nodes];}}
 const ids=new Map([...html.matchAll(/id="([^"]+)"/g)].map(m=>[m[1],new Node()]));
 const $=id=>{assert.ok(ids.has(id),id);return ids.get(id);},root={getElementById:$,createElement:()=>new Node()};
 const older={...await progressFixture(),...v3ResearchFixture()},p={...older,wethEventResearch:wethEventResearchFixture()};
 renderResearchProgress(p,root);
 assert.equal($('weth-event-research').hidden,false);
 assert.equal($('v3-research').hidden,false);
 assert.equal($('holdout-coverage').textContent,'144 / 144');
 assert.match($('weth-date').textContent,/02:24:00 UTC/);
 assert.doesNotMatch($('progress-as-of').textContent,/02:24:00/);
 assert.equal($('weth-logs').textContent,'23 returned logs');
 assert.equal($('weth-blocks').textContent,'12 / 16');
 assert.equal($('weth-venues').textContent,'15 PancakeSwap · 8 Uniswap');
 assert.equal($('weth-state').textContent,'2 / 2 pools matched numerically');
 assert.equal($('weth-preflight').textContent,'499 ms < 500 ms required');
 assert.equal($('weth-header-count').textContent,'32');
 assert.equal($('weth-addresses').textContent,'15 excluded · 17 possible');
 assert.equal($('weth-aligned').textContent,'32');
 assert.equal($('weth-counterfactual').textContent,'4');
 assert.equal($('weth-actual-avoided').textContent,'0');
 assert.equal($('weth-paths').textContent,'8 / 8');
 assert.equal($('weth-legs').textContent,'16 / 16');
 assert.equal($('weth-positive').textContent,'0');
 assert.equal($('weth-requests').textContent,'33');
 assert.match(html,/strict preflight failed. Not execution-ready/);
 assert.match(html,/No proof of independently verified consensus, provider log completeness or unchanged pool state/);
 assert.match(html,/Potential skipped requests are counterfactual, not measured savings/);
 renderResearchProgress(older,root);assert.equal($('weth-event-research').hidden,true);assert.equal($('v3-research').hidden,false);
 for(const [id,node] of ids)if(id.startsWith('weth-')&&id!=='weth-event-research'&&id!=='weth-title')assert.equal(node.textContent,'');
 renderResearchProgress(p,root);renderResearchProgress(undefined,root);
 assert.equal($('weth-event-research').hidden,true);assert.equal($('research-progress').hidden,true);assert.equal($('weth-logs').textContent,'');
});

const dualStreamResearchFixture=()=>({
 asOfUtc:'2026-12-31T04:00:00Z',heads:6,scopeLogs:12,headsUnsubscribed:true,logsUnsubscribed:true,matchedLogs:12,matchedBlocks:6,exactBlocks:6,localArrivalOffsetMinMs:2,localArrivalOffsetMaxMs:8,teardownLogs:4,exactReads:19,firstNonemptyOrderedLogs:3,coveredStateMatched:2,coveredStateTotal:2,strictPreflightPassed:true,preflightMinObservedMs:520,preflightRequiredMs:500,preflightPaceViolations:0,projectionIterations:60,projectionMedianUs:5337,projectionP95Us:15471,projectionMatchedRoutes:4,broaderPools:4,broaderFeePips:[100,500],broaderOriginReads:77,broaderUniqueQuoteCalls:32,broaderRows:24,grossPositive:0,feePositive:0,assumedReservePositive:0,assumedGasReserveUsdcUnits:'50000',loanFeeBps:5,loanCapacityUsdcUnits:'21766013520072',localComparedPaths:4,localExactPaths:4,localComparedLegs:8,localExactLegs:8,notComparedNon100Rows:20,currentVerified:false,executable:false
});
test('dual-stream optional research lane preserves older denominators and rejects unsupported state, coverage, savings or trading claims',async()=>{
 const older={...await progressFixture(),...v3ResearchFixture(),wethEventResearch:wethEventResearchFixture()},p={...older,dualStreamResearch:dualStreamResearchFixture()};
 assert.equal(validateResearchProgress(older),older);
 assert.equal(validateResearchProgress(p),p);
 assert.ok(Date.parse(p.dualStreamResearch.asOfUtc)>Date.parse(p.wethEventResearch.asOfUtc));
 const d=await readOperationsReview();
 assert.equal(validateOperationsReview({...d,researchProgress:p}).counts.quotedPathSizeObservations,104);
 assert.equal(buildRows({...d,researchProgress:p}).reduce((n,r)=>n+r.quotedCycles,0),104);
 assert.equal(p.holdout.quotedRows,144);assert.equal(p.localV3.parityLegs,6);assert.equal(p.wethEventResearch.totalLogs,23);
 const mutations=[
  x=>x.asOfUtc='2026-02-30T04:00:00Z',x=>x.heads++,x=>x.scopeLogs++,x=>x.headsUnsubscribed=false,x=>x.logsUnsubscribed=false,x=>x.matchedBlocks--,x=>x.exactReads--,x=>x.localArrivalOffsetMaxMs=1,x=>x.localArrivalOffsetMinMs=-1,x=>x.teardownLogs=0,
  x=>x.firstNonemptyOrderedLogs=13,x=>x.coveredStateMatched--,x=>x.strictPreflightPassed=false,x=>x.preflightMinObservedMs=499,x=>x.preflightPaceViolations=1,x=>x.projectionIterations=0,x=>x.projectionP95Us=1000,
  x=>x.broaderPools=5,x=>x.broaderFeePips.push(3000),x=>x.broaderOriginReads=31,x=>x.broaderUniqueQuoteCalls=23,x=>x.broaderRows=25,x=>x.grossPositive=1,x=>x.feePositive=1,x=>x.assumedReservePositive=1,x=>x.assumedGasReserveUsdcUnits='-1',x=>x.loanFeeBps=10001,x=>x.loanCapacityUsdcUnits='0',
  x=>x.localExactPaths--,x=>x.localComparedLegs--,x=>x.localExactLegs--,x=>x.notComparedNon100Rows--,x=>x.currentVerified=true,x=>x.executable=true,x=>x.profit='1',x=>delete x.strictPreflightPassed
 ];
 for(const mutate of mutations){const x=structuredClone(p);mutate(x.dualStreamResearch);assert.throws(()=>validateResearchProgress(x));}
 assert.throws(()=>validateResearchProgress({...p,dualStreamResearch:null}));
});
test('dual-stream lane displays separately dated observations, CPU-only timings, wider historical quotes and local coverage limitation',async()=>{
 class Node{constructor(){this.textContent='';this.children=[];this.hidden=false;this.className='';}append(...nodes){this.children.push(...nodes);}replaceChildren(...nodes){this.children=[...nodes];}}
 const ids=new Map([...html.matchAll(/id="([^"]+)"/g)].map(m=>[m[1],new Node()]));
 const $=id=>{assert.ok(ids.has(id),id);return ids.get(id);},root={getElementById:$,createElement:()=>new Node()};
 const older={...await progressFixture(),...v3ResearchFixture(),wethEventResearch:wethEventResearchFixture()},p={...older,dualStreamResearch:dualStreamResearchFixture()};
 renderResearchProgress(p,root);
 assert.equal($('dual-stream-research').hidden,false);
 assert.equal($('weth-event-research').hidden,false);
 assert.equal($('v3-research').hidden,false);
 assert.equal($('holdout-coverage').textContent,'144 / 144');
 assert.match($('dual-date').textContent,/04:00:00 UTC/);
 assert.match($('weth-date').textContent,/02:24:00 UTC/);
 assert.equal($('dual-stream').textContent,'6 heads · 12 scoped logs');
 assert.equal($('dual-reconcile').textContent,'12 / 12 logs · 6 / 6 blocks · 19 reads');
 assert.equal($('dual-offset').textContent,'2–8 ms');
 assert.equal($('dual-teardown').textContent,'Both unsubscribed · 4 teardown logs retained separately');
 assert.equal($('dual-state').textContent,'2 / 2 pools · 3 ordered logs');
 assert.equal($('dual-pacing').textContent,'520 ms ≥ 500 ms · 0 violations');
 assert.equal($('dual-cpu').textContent,'5.337 ms median / 15.471 ms p95 · 4 estimates × 60 iterations');
 assert.equal($('dual-routes').textContent,'24 ordered routes · 4 pools · 100/500 pip tiers');
 assert.equal($('dual-calls').textContent,'32 unique quotes · 77 origin reads');
 assert.equal($('dual-gross').textContent,'0');
 assert.equal($('dual-fee').textContent,'0');
 assert.equal($('dual-net').textContent,'0');
 assert.equal($('dual-local-paths').textContent,'4 / 4');
 assert.equal($('dual-local-legs').textContent,'8 / 8');
 assert.equal($('dual-local-uncompared').textContent,'20');
 assert.match($('dual-aave').textContent,/21,766,013.520072 USDC capacity, 5 bps fee; assumed 0.05 USDC gas reserve/);
 assert.match($('dual-aave').textContent,/Neither current borrowing availability nor measured transaction cost is established/);
 assert.match(html,/Arrival offset is not network latency/);
 assert.match(html,/Offline CPU timing excludes acquiring state/);
 assert.match(html,/no current quote evaluation, live trade, measured execution costs or realized return/);
 renderResearchProgress(older,root);assert.equal($('dual-stream-research').hidden,true);assert.equal($('weth-event-research').hidden,false);
 for(const [id,node] of ids)if(id.startsWith('dual-')&&id!=='dual-stream-research'&&id!=='dual-title')assert.equal(node.textContent,'');
 renderResearchProgress(p,root);renderResearchProgress(undefined,root);
 assert.equal($('dual-stream-research').hidden,true);assert.equal($('research-progress').hidden,true);assert.equal($('dual-routes').textContent,'');
});

const fourPoolV2Fixture=()=>({
 asOfUtc:'2026-12-31T04:01:00Z',historicalBlocks:1,stateOriginReads:66,preflightOriginReads:27,stateGetterOriginReads:39,preflightMinObservedMs:521,stateMinObservedMs:520,requiredPaceMs:500,strictPacingPassed:true,actualRoutes:24,localMatchedRoutes:24,uniqueDirectLegs:32,localExactUniqueLegs:32,fee100Legs:16,fee500Legs:16,abstainedLegs:0,mismatchLegs:0,uniqueLocalQuotes:32,cacheHits:16,grossPositive:0,currentVerified:false,executable:false
});
test('later full four-pool V2 comparison keeps old research frozen and validates exact scope, pacing, reads and quote parity',async()=>{
 const older={...await progressFixture(),...v3ResearchFixture(),wethEventResearch:wethEventResearchFixture(),dualStreamResearch:dualStreamResearchFixture()},p={...older,fourPoolV2Research:fourPoolV2Fixture()};
 assert.equal(validateResearchProgress(older),older);assert.equal(validateResearchProgress(p),p);
 const d=await readOperationsReview();assert.equal(validateOperationsReview({...d,researchProgress:p}).counts.quotedPathSizeObservations,104);
 assert.equal(p.holdout.quotedRows,144);assert.equal(p.dualStreamResearch.localComparedPaths,4);assert.equal(p.dualStreamResearch.notComparedNon100Rows,20);
 const mutations=[
  x=>x.asOfUtc='2026-12-31T04:00:00Z',x=>x.asOfUtc='invalid',x=>x.historicalBlocks=2,x=>x.stateOriginReads++,x=>x.preflightOriginReads++,x=>x.stateGetterOriginReads++,x=>x.preflightMinObservedMs=499,x=>x.stateMinObservedMs=499,x=>x.requiredPaceMs=522,x=>x.strictPacingPassed=false,x=>x.actualRoutes--,x=>x.localMatchedRoutes--,x=>x.uniqueDirectLegs--,x=>x.localExactUniqueLegs--,x=>x.fee100Legs--,x=>x.fee500Legs--,x=>x.abstainedLegs=1,x=>x.mismatchLegs=1,x=>x.uniqueLocalQuotes--,x=>x.cacheHits--,x=>x.grossPositive=1,x=>x.currentVerified=true,x=>x.executable=true,x=>x.profit='1',x=>delete x.strictPacingPassed
 ];
 for(const mutate of mutations){const x=structuredClone(p);mutate(x.fourPoolV2Research);assert.throws(()=>validateResearchProgress(x));}
 const missing=structuredClone(p);delete missing.dualStreamResearch;assert.throws(()=>validateResearchProgress(missing));
 assert.throws(()=>validateResearchProgress({...p,fourPoolV2Research:null}));
});
test('later four-pool results render inside prior dual lane without replacing old counts and clear separately on archive changes',async()=>{
 class Node{constructor(){this.textContent='';this.children=[];this.hidden=false;this.className='';}append(...nodes){this.children.push(...nodes);}replaceChildren(...nodes){this.children=[...nodes];}}
 const ids=new Map([...html.matchAll(/id="([^"]+)"/g)].map(m=>[m[1],new Node()]));
 const $=id=>{assert.ok(ids.has(id),id);return ids.get(id);},root={getElementById:$,createElement:()=>new Node()};
 const older={...await progressFixture(),...v3ResearchFixture(),wethEventResearch:wethEventResearchFixture(),dualStreamResearch:dualStreamResearchFixture()},p={...older,fourPoolV2Research:fourPoolV2Fixture()};
 renderResearchProgress(p,root);
 assert.equal($('fourpool-v2-research').hidden,false);
 assert.equal($('dual-stream-research').hidden,false);
 assert.match($('fourpool-v2-date').textContent,/04:01:00 UTC/);assert.match($('dual-date').textContent,/04:00:00 UTC/);
 assert.equal($('dual-local-paths').textContent,'4 / 4');assert.equal($('dual-local-uncompared').textContent,'20');
 assert.equal($('fourpool-v2-parity').textContent,'24 / 24 routes · 32 / 32 unique exact legs');
 assert.equal($('fourpool-v2-legs').textContent,'16 legs at 100 pips · 16 at 500 pips · 0 mismatches · 0 abstentions');
 assert.equal($('fourpool-v2-state').textContent,'Independent fee500 state: 66 origin reads (27 preflight, 39 state). Strict pacing passed: 521 / 520 ms observed ≥ 500 ms required.');
 assert.equal($('fourpool-v2-computations').textContent,'32 unique local quote computations · 16 cache hits');
 assert.equal($('fourpool-v2-limits').textContent,'0 gross-positive routes; no execution or cost measurement.');
 assert.match(html,/One fixed historical block. A later model comparison, not a change to the earlier 100-pip-only checkpoint/);
 assert.match(html,/No current market eligibility, production readiness or permission to trade is established/);
 renderResearchProgress(older,root);assert.equal($('fourpool-v2-research').hidden,true);assert.equal($('dual-stream-research').hidden,false);
 for(const [id,node] of ids)if(id.startsWith('fourpool-v2-')&&id!=='fourpool-v2-research'&&id!=='fourpool-v2-title')assert.equal(node.textContent,'');
 renderResearchProgress(p,root);renderResearchProgress(undefined,root);
 assert.equal($('fourpool-v2-research').hidden,true);assert.equal($('research-progress').hidden,true);assert.equal($('fourpool-v2-parity').textContent,'');
});

const twelvePoolResearchFixture=()=>({
 asOfUtc:'2026-12-31T03:23:00Z',historicalBlocks:1,pools:12,tokens:3,feePips:[100,500],plannedRows:304,quotedRows:288,unavailableRows:16,clippedUniqueQuoteKeys:4,unsearchedRows:0,incomplete:false,tenPlanned:152,tenQuoted:152,thousandPlanned:152,thousandQuoted:136,thousandTwoHopPlanned:24,thousandTwoHopQuoted:24,thousandThreeHopPlanned:128,thousandThreeHopQuoted:112,originReads:405,newQuoteReads:313,priorQuoteSeeds:32,cacheHits:535,minObservedPaceMs:520,grossPositive:0,feePositive:0,assumedReservePositive:0,bestTenGrossUsdcUnits:'-1744',bestThousandGrossUsdcUnits:'-626362',loanFeeBps:5,assumedGasReserveUsdcUnits:'50000',historicalLoanReference:true,localParityVerified:false,currentVerified:false,executable:false
});
const priorTwelveFixture=async()=>({...await progressFixture(),...v3ResearchFixture(),wethEventResearch:wethEventResearchFixture(),dualStreamResearch:{...dualStreamResearchFixture(),asOfUtc:'2026-12-31T02:54:00Z'},fourPoolV2Research:{...fourPoolV2Fixture(),asOfUtc:'2026-12-31T03:05:00Z'}});
test('twelve-pool quote-only expansion validates separately without combining denominators or promoting unverified local parity',async()=>{
 const older=await priorTwelveFixture(),p={...older,twelvePoolResearch:twelvePoolResearchFixture()};
 assert.equal(validateResearchProgress(older),older);assert.equal(validateResearchProgress(p),p);
 const d=await readOperationsReview();assert.equal(validateOperationsReview({...d,researchProgress:p}).counts.quotedPathSizeObservations,104);
 assert.equal(buildRows({...d,researchProgress:p}).reduce((n,r)=>n+r.quotedCycles,0),104);
 assert.equal(p.holdout.quotedRows,144);assert.equal(p.fourPoolV2Research.localMatchedRoutes,24);assert.equal(p.dualStreamResearch.localComparedPaths,4);
 const mutations=[
  x=>x.asOfUtc='2026-12-31T03:05:00Z',x=>x.historicalBlocks=2,x=>x.pools=13,x=>x.tokens=2,x=>x.feePips=[100],
  x=>x.plannedRows++,x=>x.quotedRows++,x=>x.unavailableRows--,x=>x.clippedUniqueQuoteKeys=0,x=>x.unsearchedRows=1,x=>x.incomplete=true,
  x=>x.tenPlanned--,x=>x.tenQuoted--,x=>x.thousandPlanned++,x=>x.thousandQuoted++,x=>x.thousandTwoHopQuoted--,x=>x.thousandThreeHopQuoted++,x=>x.originReads=312,x=>x.priorQuoteSeeds--,x=>x.cacheHits=0,x=>x.minObservedPaceMs=499,
  x=>x.grossPositive=1,x=>x.feePositive=1,x=>x.assumedReservePositive=1,x=>x.bestTenGrossUsdcUnits='0',x=>x.bestThousandGrossUsdcUnits='1',x=>x.loanFeeBps=10001,x=>x.assumedGasReserveUsdcUnits='-50000',x=>x.historicalLoanReference=false,x=>x.localParityVerified=true,x=>x.currentVerified=true,x=>x.executable=true,x=>x.profit='1',x=>delete x.incomplete
 ];
 for(const mutate of mutations){const x=structuredClone(p);mutate(x.twelvePoolResearch);assert.throws(()=>validateResearchProgress(x));}
 const missing=structuredClone(p);delete missing.fourPoolV2Research;assert.throws(()=>validateResearchProgress(missing));
 assert.throws(()=>validateResearchProgress({...p,twelvePoolResearch:null}));
});
test('twelve-pool coverage shows size-specific unavailable triangles, quote-only economics and observed pacing',async()=>{
 class Node{constructor(){this.textContent='';this.children=[];this.hidden=false;this.className='';}append(...nodes){this.children.push(...nodes);}replaceChildren(...nodes){this.children=[...nodes];}}
 const ids=new Map([...html.matchAll(/id="([^"]+)"/g)].map(m=>[m[1],new Node()]));
 const $=id=>{assert.ok(ids.has(id),id);return ids.get(id);},root={getElementById:$,createElement:()=>new Node()};
 const older=await priorTwelveFixture(),p={...older,twelvePoolResearch:twelvePoolResearchFixture()};
 renderResearchProgress(p,root);
 assert.equal($('twelvepool-research').hidden,false);
 assert.equal($('fourpool-v2-research').hidden,false);
 assert.match($('fourpool-v2-date').textContent,/03:05:00 UTC/);
 assert.match($('twelvepool-date').textContent,/03:23:00 UTC/);
 assert.equal($('fourpool-v2-parity').textContent,'24 / 24 routes · 32 / 32 unique exact legs');
 assert.equal($('twelvepool-coverage').textContent,'288 / 304 quoted · 16 unavailable');
 assert.match($('twelvepool-scope').textContent,/12 pools · 3 tokens · 100\/500 pip tiers/);
 assert.match($('twelvepool-scope').textContent,/0 unsearched/);
 assert.equal($('twelvepool-small').textContent,'152 / 152 · best gross −0.001744 USDC');
 assert.equal($('twelvepool-large').textContent,'136 / 152 · best gross −0.626362 USDC');
 assert.equal($('twelvepool-two-hop').textContent,'24 / 24 at $1,000');
 assert.equal($('twelvepool-three-hop').textContent,'112 / 128 at $1,000');
 assert.equal($('twelvepool-unavailable').textContent,'4 keys · 16 affected $1,000 triangles');
 assert.equal($('twelvepool-reads').textContent,'405 origin · 313 new quotes · 32 prior same-hash seeds · 535 hits');
 assert.equal($('twelvepool-pacing').textContent,'Passed · 520 ms ≥ 500 ms required');
 assert.equal($('twelvepool-positive').textContent,'0 / 0 / 0');
 assert.match($('twelvepool-costs').textContent,/5 bps fee · assumed 0.05 USDC gas reserve/);
 assert.match($('twelvepool-costs').textContent,/Full local arithmetic parity is not verified/);
 assert.match(html,/Unavailable quote paths are not zero returns or unsearched paths/);
 renderResearchProgress(older,root);assert.equal($('twelvepool-research').hidden,true);assert.equal($('fourpool-v2-research').hidden,false);
 for(const [id,node] of ids)if(id.startsWith('twelvepool-')&&id!=='twelvepool-research'&&id!=='twelvepool-title')assert.equal(node.textContent,'');
 renderResearchProgress(p,root);renderResearchProgress(undefined,root);
 assert.equal($('twelvepool-research').hidden,true);assert.equal($('research-progress').hidden,true);assert.equal($('twelvepool-coverage').textContent,'');
});

const twelvePoolLocalFixture=()=>({
 asOfUtc:'2026-12-31T03:40:00Z',historicalBlocks:1,stateOriginReads:226,preflightOriginReads:89,stateGetterOriginReads:137,preflightMinObservedMs:520,stateMinObservedMs:520,requiredPaceMs:500,strictPacingPassed:true,newStateEntries:8,totalReviewedStateEntries:12,retainedRows:304,exactRows:204,localWithheldRows:84,directUnavailableRows:16,mismatchRows:0,actualUniqueQuotedLegs:341,exactLegs:303,localWithheldLegs:38,unknownBitmapWordLegs:38,mismatchLegs:0,directUnavailableKeys:4,directUnavailableBothWithheld:4,localQuotesWithoutDirect:0,uniqueLocalQuotes:287,cacheHits:479,localQuotedRows:204,localWithheldTotalRows:100,localUnsearchedRows:0,currentVerified:false,executable:false
});
test('twelve-pool later local comparison is optional and preserves quote-only facts, bounded omissions and zero mismatch claims',async()=>{
 const older={...await priorTwelveFixture(),twelvePoolResearch:twelvePoolResearchFixture()},p={...older,twelvePoolLocalResearch:twelvePoolLocalFixture()};
 assert.equal(validateResearchProgress(older),older);assert.equal(validateResearchProgress(p),p);
 const d=await readOperationsReview();assert.equal(validateOperationsReview({...d,researchProgress:p}).counts.quotedPathSizeObservations,104);
 assert.equal(buildRows({...d,researchProgress:p}).reduce((n,r)=>n+r.quotedCycles,0),104);
 assert.equal(p.holdout.quotedRows,144);assert.equal(p.fourPoolV2Research.localMatchedRoutes,24);assert.equal(p.twelvePoolResearch.quotedRows,288);assert.equal(p.twelvePoolResearch.localParityVerified,false);
 const mutations=[
  x=>x.asOfUtc='2026-12-31T03:23:00Z',x=>x.historicalBlocks=2,x=>x.stateOriginReads++,x=>x.preflightOriginReads++,x=>x.stateGetterOriginReads++,x=>x.preflightMinObservedMs=499,x=>x.stateMinObservedMs=499,x=>x.strictPacingPassed=false,x=>x.newStateEntries=9,x=>x.totalReviewedStateEntries=11,
  x=>x.retainedRows++,x=>x.exactRows++,x=>x.localWithheldRows--,x=>x.directUnavailableRows--,x=>x.mismatchRows=1,x=>x.actualUniqueQuotedLegs--,x=>x.exactLegs++,x=>x.localWithheldLegs--,x=>x.unknownBitmapWordLegs=37,x=>x.mismatchLegs=1,
  x=>x.directUnavailableKeys--,x=>x.directUnavailableBothWithheld--,x=>x.localQuotesWithoutDirect=1,x=>x.uniqueLocalQuotes=0,x=>x.cacheHits=0,x=>x.localQuotedRows++,x=>x.localWithheldTotalRows--,x=>x.localUnsearchedRows=1,x=>x.currentVerified=true,x=>x.executable=true,x=>x.profit='1',x=>delete x.unknownBitmapWordLegs
 ];
 for(const mutate of mutations){const x=structuredClone(p);mutate(x.twelvePoolLocalResearch);assert.throws(()=>validateResearchProgress(x));}
 const missing=structuredClone(p);delete missing.twelvePoolResearch;assert.throws(()=>validateResearchProgress(missing));
 assert.throws(()=>validateResearchProgress({...p,twelvePoolLocalResearch:null}));
});
test('later twelve-pool local lane shows exact and withheld rows and legs, never turns unknown bitmap into successful parity',async()=>{
 class Node{constructor(){this.textContent='';this.children=[];this.hidden=false;this.className='';}append(...nodes){this.children.push(...nodes);}replaceChildren(...nodes){this.children=[...nodes];}}
 const ids=new Map([...html.matchAll(/id="([^"]+)"/g)].map(m=>[m[1],new Node()]));
 const $=id=>{assert.ok(ids.has(id),id);return ids.get(id);},root={getElementById:$,createElement:()=>new Node()};
 const older={...await priorTwelveFixture(),twelvePoolResearch:twelvePoolResearchFixture()},p={...older,twelvePoolLocalResearch:twelvePoolLocalFixture()};
 renderResearchProgress(p,root);
 assert.equal($('twelvepool-local-research').hidden,false);
 assert.equal($('twelvepool-research').hidden,false);
 assert.match($('twelvepool-date').textContent,/03:23:00 UTC/);assert.match($('twelvepool-local-date').textContent,/03:40:00 UTC/);
 assert.equal($('twelvepool-coverage').textContent,'288 / 304 quoted · 16 unavailable');
 assert.match($('twelvepool-costs').textContent,/Full local arithmetic parity is not verified/);
 assert.equal($('twelvepool-local-parity').textContent,'204 / 304 retained routes exact · 0 mismatches');
 assert.match($('twelvepool-local-state').textContent,/8 new pool-state entries · 12 total reviewed. 226 origin reads \(89 preflight, 137 state\). Strict pacing passed: 520 \/ 520 ms ≥ 500 ms required/);
 assert.equal($('twelvepool-local-routes').textContent,'204 exact · 84 local-only withheld · 16 direct unavailable');
 assert.equal($('twelvepool-local-legs').textContent,'303 / 341 exact · 38 withheld (unknown bitmap word) · 0 mismatches');
 assert.equal($('twelvepool-local-clipped').textContent,'4 / 4 withheld by both · 0 local quotes without direct comparison');
 assert.equal($('twelvepool-local-computations').textContent,'287 unique · 479 cache hits');
 assert.equal($('twelvepool-local-coverage').textContent,'100 total withheld routes · 0 unsearched. The earlier quote-only checkpoint is unchanged.');
 assert.match(html,/Missing bitmap words cause deliberate abstention: no zero substitution/);
 assert.match(html,/Exact matches cover only evaluated quotes, not the entire planned scope/);
 renderResearchProgress(older,root);assert.equal($('twelvepool-local-research').hidden,true);assert.equal($('twelvepool-research').hidden,false);
 for(const [id,node] of ids)if(id.startsWith('twelvepool-local-')&&id!=='twelvepool-local-research'&&id!=='twelvepool-local-title')assert.equal(node.textContent,'');
 renderResearchProgress(p,root);renderResearchProgress(undefined,root);
 assert.equal($('twelvepool-local-research').hidden,true);assert.equal($('research-progress').hidden,true);assert.equal($('twelvepool-local-parity').textContent,'');
});

const crossFamilyResearchFixture=()=>({
 asOfUtc:'2026-12-31T03:28:00Z',historicalBlocks:1,pools:5,originReads:79,independentDirectViews:25,plannedRoutes:20,quotedRoutes:20,nonV3Routes:18,grossPositive:0,feePositive:0,assumedReservePositive:0,bestGrossUsdcUnits:'-2046',bestNonV3GrossUsdcUnits:'-5336',loanFeeBps:5,assumedGasReserveUsdcUnits:'50000',newAeroFeeObservations:5,newAeroFeeBps:30,newAeroExactDirectLegs:5,newAeroUsageRefs:8,sourceBytecodeEquivalence:false,mixedVenueLocalParityVerified:false,currentVerified:false,executable:false
});
const priorCrossFamilyFixture=async()=>({...await priorTwelveFixture(),twelvePoolResearch:twelvePoolResearchFixture(),twelvePoolLocalResearch:{...twelvePoolLocalFixture(),asOfUtc:'2026-12-31T03:27:00Z'}});
test('cross-family historical sample is optional and rejects unsupported route counts, profits and mixed-family local parity',async()=>{
 const older=await priorCrossFamilyFixture(),p={...older,crossFamilyResearch:crossFamilyResearchFixture()};
 assert.equal(validateResearchProgress(older),older);assert.equal(validateResearchProgress(p),p);
 const d=await readOperationsReview();assert.equal(validateOperationsReview({...d,researchProgress:p}).counts.quotedPathSizeObservations,104);
 assert.equal(buildRows({...d,researchProgress:p}).reduce((n,r)=>n+r.quotedCycles,0),104);
 assert.equal(p.holdout.quotedRows,144);assert.equal(p.twelvePoolResearch.quotedRows,288);assert.equal(p.twelvePoolLocalResearch.exactRows,204);
 const mutations=[
  x=>x.asOfUtc='2026-12-31T03:27:00Z',x=>x.historicalBlocks=2,x=>x.pools=6,x=>x.originReads=24,x=>x.independentDirectViews=0,x=>x.plannedRoutes++,x=>x.quotedRoutes--,x=>x.nonV3Routes--,
  x=>x.grossPositive=1,x=>x.feePositive=1,x=>x.assumedReservePositive=1,x=>x.bestGrossUsdcUnits='0',x=>x.bestNonV3GrossUsdcUnits='-1000',x=>x.loanFeeBps=10001,x=>x.assumedGasReserveUsdcUnits='-50',
  x=>x.newAeroFeeObservations--,x=>x.newAeroFeeBps=10001,x=>x.newAeroExactDirectLegs--,x=>x.newAeroUsageRefs--,x=>x.sourceBytecodeEquivalence=true,x=>x.mixedVenueLocalParityVerified=true,x=>x.currentVerified=true,x=>x.executable=true,x=>x.profit='1'
 ];
 for(const mutate of mutations){const x=structuredClone(p);mutate(x.crossFamilyResearch);assert.throws(()=>validateResearchProgress(x));}
 const missing=structuredClone(p);delete missing.twelvePoolLocalResearch;assert.throws(()=>validateResearchProgress(missing));
 assert.throws(()=>validateResearchProgress({...p,crossFamilyResearch:null}));
});
test('cross-family lane shows historical direct quotes, scoped new Aero formula parity and separate economics',async()=>{
 class Node{constructor(){this.textContent='';this.children=[];this.hidden=false;this.className='';}append(...nodes){this.children.push(...nodes);}replaceChildren(...nodes){this.children=[...nodes];}}
 const ids=new Map([...html.matchAll(/id="([^"]+)"/g)].map(m=>[m[1],new Node()]));
 const $=id=>{assert.ok(ids.has(id),id);return ids.get(id);},root={getElementById:$,createElement:()=>new Node()};
 const older=await priorCrossFamilyFixture(),p={...older,crossFamilyResearch:crossFamilyResearchFixture()};
 renderResearchProgress(p,root);
 assert.equal($('crossfamily-research').hidden,false);
 assert.equal($('twelvepool-local-research').hidden,false);
 assert.match($('twelvepool-local-date').textContent,/03:27:00 UTC/);assert.match($('crossfamily-date').textContent,/03:28:00 UTC/);
 assert.equal($('twelvepool-local-parity').textContent,'204 / 304 retained routes exact · 0 mismatches');
 assert.equal($('crossfamily-coverage').textContent,'20 / 20 ordered $10 routes · 18 involving non-V3');
 assert.match($('crossfamily-scope').textContent,/5 observed pool identities/);
 assert.match($('crossfamily-scope').textContent,/Uniswap V3, PancakeSwap V3, legacy Aerodrome, Uniswap V2 and new Aero/);
 assert.equal($('crossfamily-best').textContent,'−0.002046 USDC');
 assert.equal($('crossfamily-nonv3-best').textContent,'−0.005336 USDC');
 assert.equal($('crossfamily-positive').textContent,'0 / 0 / 0');
 assert.equal($('crossfamily-reads').textContent,'79 origin reads · 25 unique direct views');
 assert.equal($('crossfamily-aero-fee').textContent,'5 distinct input/context reads · 30 bps');
 assert.equal($('crossfamily-aero-parity').textContent,'5 unique exact views · 8 route leg references');
 assert.match($('crossfamily-limits').textContent,/Historical Aave fee reference 5 bps · assumed 0.05 USDC gas reserve/);
 assert.match($('crossfamily-limits').textContent,/source-bytecode equivalence and mixed-venue local parity are not established/);
 assert.match(html,/does not establish local parity for legacy Aero or V2/);
 renderResearchProgress(older,root);assert.equal($('crossfamily-research').hidden,true);assert.equal($('twelvepool-local-research').hidden,false);
 for(const [id,node] of ids)if(id.startsWith('crossfamily-')&&id!=='crossfamily-research'&&id!=='crossfamily-title')assert.equal(node.textContent,'');
 renderResearchProgress(p,root);renderResearchProgress(undefined,root);
 assert.equal($('crossfamily-research').hidden,true);assert.equal($('research-progress').hidden,true);assert.equal($('crossfamily-coverage').textContent,'');
});

const searchEfficiencyFixture=()=>({
 asOfUtc:'2026-12-31T03:51:00Z',plannedRows:304,exactRows:204,withheldRows:100,timedPairs:40,v3MedianUs:77605,v4MedianUs:20935,v3P95Us:140217,v4P95Us:29228,equalEntireGraphs:80,boundNonpositiveRows:266,boundInconclusiveRows:38,directQuotedRows:288,directBoundViolations:0,distinctQuotedLegs:341,legBoundViolations:0,spotWithheldRows:0,networkTimingIncluded:false,currentVerified:false,executable:false
});
const eurcResearchFixture=()=>({
 asOfUtc:'2026-12-31T03:51:00Z',plannedRows:60,quotedRows:24,unavailableRows:36,registeredPools:6,originReads:102,readCap:122,attemptedViews:52,viewCap:72,contractReverts:20,bestTenGrossUsdcUnits:'-3100',bestThousandGrossUsdcUnits:'-496257',grossPositive:0,feePositive:0,assumedReservePositive:0,loanFeeBps:5,assumedGasReserveUsdcUnits:'50000',requiredPaceMs:500,minObservedPaceMs:520,currentVerified:false,executable:false
});
test('latest search efficiency and EURC samples validate independently and retain earlier research denominators',async()=>{
 const older={...await priorCrossFamilyFixture(),crossFamilyResearch:crossFamilyResearchFixture()},p={...older,searchEfficiencyResearch:searchEfficiencyFixture(),eurcResearch:eurcResearchFixture()};
 assert.equal(validateResearchProgress(older),older);assert.equal(validateResearchProgress(p),p);
 assert.equal(validateResearchProgress({...older,searchEfficiencyResearch:p.searchEfficiencyResearch}).searchEfficiencyResearch.equalEntireGraphs,80);
 assert.equal(validateResearchProgress({...older,eurcResearch:p.eurcResearch}).eurcResearch.quotedRows,24);
 const original=await readOperationsReview();assert.equal(validateOperationsReview({...original,researchProgress:p}).counts.quotedPathSizeObservations,104);
 assert.equal(buildRows({...original,researchProgress:p}).reduce((n,r)=>n+r.quotedCycles,0),104);
 assert.equal(p.holdout.quotedRows,144);assert.equal(p.twelvePoolLocalResearch.exactRows,204);assert.equal(p.crossFamilyResearch.quotedRoutes,20);
 const efficiencyMutations=[
  x=>x.asOfUtc='2026-12-31T03:27:00Z',x=>x.plannedRows++,x=>x.exactRows++,x=>x.withheldRows=0,x=>x.timedPairs++,x=>x.equalEntireGraphs=40,x=>x.v4MedianUs=0,x=>x.v4MedianUs=x.v3MedianUs,x=>x.v4P95Us=x.v3P95Us,x=>x.v3P95Us=1,x=>x.boundNonpositiveRows++,x=>x.boundInconclusiveRows--,x=>x.spotWithheldRows=100,x=>x.directQuotedRows--,x=>x.directBoundViolations=1,x=>x.distinctQuotedLegs--,x=>x.legBoundViolations=1,x=>x.networkTimingIncluded=true,x=>x.currentVerified=true,x=>x.executable=true,x=>x.profit='1'
 ];
 for(const mutate of efficiencyMutations){const x=structuredClone(p);mutate(x.searchEfficiencyResearch);assert.throws(()=>validateResearchProgress(x));}
 const eurcMutations=[
  x=>x.asOfUtc='invalid',x=>x.plannedRows++,x=>x.quotedRows++,x=>x.unavailableRows--,x=>x.registeredPools=7,x=>x.originReads=123,x=>x.readCap=101,x=>x.attemptedViews=73,x=>x.viewCap=51,x=>x.contractReverts=53,x=>x.bestTenGrossUsdcUnits='0',x=>x.bestThousandGrossUsdcUnits='1',x=>x.grossPositive=1,x=>x.feePositive=1,x=>x.assumedReservePositive=1,x=>x.loanFeeBps=10001,x=>x.assumedGasReserveUsdcUnits='-1',x=>x.minObservedPaceMs=499,x=>x.currentVerified=true,x=>x.executable=true,x=>x.profit='1'
 ];
 for(const mutate of eurcMutations){const x=structuredClone(p);mutate(x.eurcResearch);assert.throws(()=>validateResearchProgress(x));}
 assert.throws(()=>validateResearchProgress({...p,searchEfficiencyResearch:null}));
 assert.throws(()=>validateResearchProgress({...p,eurcResearch:null}));
});
test('latest evidence summary separates CPU-only graph runs, conditional screening, and the negative EURC historical sample',async()=>{
 class Node{constructor(){this.textContent='';this.children=[];this.hidden=false;this.className='';}append(...nodes){this.children.push(...nodes);}replaceChildren(...nodes){this.children=[...nodes];}}
 const ids=new Map([...html.matchAll(/id="([^"]+)"/g)].map(m=>[m[1],new Node()]));
 const $=id=>{assert.ok(ids.has(id),id);return ids.get(id);},root={getElementById:$,createElement:()=>new Node()};
 const older={...await priorCrossFamilyFixture(),crossFamilyResearch:crossFamilyResearchFixture()},p={...older,searchEfficiencyResearch:searchEfficiencyFixture(),eurcResearch:eurcResearchFixture()};
 renderResearchProgress(p,root);
 assert.equal($('recent-research').hidden,false);assert.equal($('efficiency-research').hidden,false);assert.equal($('eurc-research').hidden,false);
 assert.match($('efficiency-date').textContent,/03:51:00 UTC/);assert.match($('eurc-date').textContent,/03:51:00 UTC/);
 assert.match($('crossfamily-date').textContent,/03:28:00 UTC/);assert.equal($('holdout-coverage').textContent,'144 / 144');
 assert.equal($('efficiency-median').textContent,'77.605 ms → 20.935 ms median');
 assert.equal($('efficiency-p95').textContent,'95th percentile: 140.217 ms → 29.228 ms');
 assert.equal($('efficiency-equal').textContent,'80 matched runs · 40 timed pairs');
 assert.equal($('efficiency-coverage').textContent,'304 retained · 204 exact · 100 withheld');
 assert.equal($('efficiency-bounds').textContent,'266 nonpositive · 38 inconclusive');
 assert.equal($('efficiency-direct').textContent,'288 direct quoted routes · 0 violations');
 assert.equal($('efficiency-legs').textContent,'341 actual quoted legs · 0 violations');
 assert.match($('efficiency-limits').textContent,/0 spot-screen withheld rows \(separate metric from 100 local quote abstentions\)/);
 assert.match($('efficiency-limits').textContent,/adds no new quote count/);
 assert.match(html,/CPU timing only, not network or execution latency/);
 assert.equal($('eurc-coverage').textContent,'24 / 60 quoted · 36 unavailable');
 assert.match($('eurc-positive').textContent,/6 registered pools · 0 gross-positive, 0 after estimated fee, 0 after assumed reserve. All quoted gross results negative/);
 assert.equal($('eurc-ten').textContent,'−0.0031 USDC');assert.equal($('eurc-thousand').textContent,'−0.496257 USDC');
 assert.equal($('eurc-reads').textContent,'102 / 122');assert.equal($('eurc-views').textContent,'52 / 72');
 assert.equal($('eurc-reverts').textContent,'20');assert.equal($('eurc-pacing').textContent,'Passed · 520 ms ≥ 500 ms required');
 assert.match($('eurc-costs').textContent,/5 bps · assumed 0.05 USDC gas reserve/);
 renderResearchProgress({...older,eurcResearch:p.eurcResearch},root);assert.equal($('recent-research').hidden,false);assert.equal($('efficiency-research').hidden,true);assert.equal($('eurc-research').hidden,false);
 renderResearchProgress({...older,searchEfficiencyResearch:p.searchEfficiencyResearch},root);assert.equal($('recent-research').hidden,false);assert.equal($('efficiency-research').hidden,false);assert.equal($('eurc-research').hidden,true);
 renderResearchProgress(older,root);assert.equal($('recent-research').hidden,true);assert.equal($('crossfamily-research').hidden,false);
 for(const [id,node] of ids)if((id.startsWith('efficiency-')||id.startsWith('eurc-'))&&!id.endsWith('-research')&&!id.endsWith('-title'))assert.equal(node.textContent,'');
 renderResearchProgress(p,root);assert.throws(()=>renderResearchProgress({...p,eurcResearch:{...p.eurcResearch,currentVerified:true}},root));
 assert.equal($('recent-research').hidden,true);assert.equal($('research-progress').hidden,true);assert.equal($('efficiency-median').textContent,'');assert.equal($('eurc-coverage').textContent,'');
 renderResearchProgress(p,root);renderResearchProgress(undefined,root);assert.equal($('recent-research').hidden,true);assert.equal($('research-progress').hidden,true);
});

const screenedPipelineFixture=()=>({
 asOfUtc:'2026-12-31T03:54:00Z',plannedRows:304,screenedRows:266,inconclusiveRows:38,localQuotedRows:0,localWithheldRows:38,fullUniqueQuoteCalls:287,screenUniqueQuoteCalls:2,fullMedianUs:24436,screenMedianUs:4133,fullP95Us:70962,screenP95Us:19048,timedPairs:40,matchedOutputs:80,networkTimingIncluded:false,currentVerified:false,executable:false
});
test('conditional screened pipeline is optional and cannot convert screened or inconclusive rows to quote results',async()=>{
 const older={...await priorCrossFamilyFixture(),crossFamilyResearch:crossFamilyResearchFixture(),searchEfficiencyResearch:searchEfficiencyFixture(),eurcResearch:eurcResearchFixture()},p={...older,screenedPipelineResearch:screenedPipelineFixture()};
 assert.equal(validateResearchProgress(older),older);assert.equal(validateResearchProgress(p),p);
 const original=await readOperationsReview();assert.equal(validateOperationsReview({...original,researchProgress:p}).counts.quotedPathSizeObservations,104);
 assert.equal(buildRows({...original,researchProgress:p}).reduce((n,r)=>n+r.quotedCycles,0),104);
 assert.equal(p.holdout.quotedRows,144);assert.equal(p.searchEfficiencyResearch.exactRows,204);assert.equal(p.eurcResearch.quotedRows,24);
 const mutations=[
  x=>x.asOfUtc='2026-12-31T03:51:00Z',x=>x.plannedRows--,x=>x.screenedRows++,x=>x.inconclusiveRows--,x=>x.localQuotedRows=1,x=>x.localWithheldRows--,x=>x.fullUniqueQuoteCalls--,x=>x.screenUniqueQuoteCalls=0,x=>x.screenUniqueQuoteCalls=287,x=>x.fullMedianUs=0,x=>x.screenMedianUs=x.fullMedianUs,x=>x.fullP95Us=1,x=>x.screenP95Us=x.fullP95Us,x=>x.timedPairs++,x=>x.matchedOutputs--,x=>x.networkTimingIncluded=true,x=>x.currentVerified=true,x=>x.executable=true,x=>x.profit='1'
 ];
 for(const mutate of mutations){const x=structuredClone(p);mutate(x.screenedPipelineResearch);assert.throws(()=>validateResearchProgress(x));}
 const missing=structuredClone(p);delete missing.searchEfficiencyResearch;assert.throws(()=>validateResearchProgress(missing));
 assert.throws(()=>validateResearchProgress({...p,screenedPipelineResearch:null}));
});
test('screened pipeline summary retains earlier benchmark and labels distinct workloads, null returns and local-only calls',async()=>{
 class Node{constructor(){this.textContent='';this.children=[];this.hidden=false;this.className='';}append(...nodes){this.children.push(...nodes);}replaceChildren(...nodes){this.children=[...nodes];}}
 const ids=new Map([...html.matchAll(/id="([^"]+)"/g)].map(m=>[m[1],new Node()]));
 const $=id=>{assert.ok(ids.has(id),id);return ids.get(id);},root={getElementById:$,createElement:()=>new Node()};
 const older={...await priorCrossFamilyFixture(),crossFamilyResearch:crossFamilyResearchFixture(),searchEfficiencyResearch:searchEfficiencyFixture(),eurcResearch:eurcResearchFixture()},p={...older,screenedPipelineResearch:screenedPipelineFixture()};
 renderResearchProgress(p,root);
 assert.equal($('recent-research').hidden,false);assert.equal($('efficiency-research').hidden,false);assert.equal($('eurc-research').hidden,false);assert.equal($('screened-pipeline-research').hidden,false);
 assert.match($('screened-pipeline-date').textContent,/03:54:00 UTC/);assert.match($('efficiency-date').textContent,/03:51:00 UTC/);
 assert.equal($('efficiency-median').textContent,'77.605 ms → 20.935 ms median');
 assert.equal($('screened-pipeline-median').textContent,'24.436 ms → 4.133 ms median CPU');
 assert.equal($('screened-pipeline-timing').textContent,'95th percentile 70.962 ms → 19.048 ms · 40 pairs · 80 independently validated outputs');
 assert.equal($('screened-pipeline-calls').textContent,'287 → 2 unique local exact-amount calls');
 assert.equal($('screened-pipeline-coverage').textContent,'304 retained · 266 conditionally screened · 38 inconclusive, 38 locally withheld · 0 local quotes returned');
 assert.match(html,/Different workloads, independently checked; not identical graph outputs/);
 assert.match(html,/Screened rows have null returns, not quotes/);
 assert.match(html,/Local calls are not measured RPC savings/);
 renderResearchProgress(older,root);assert.equal($('screened-pipeline-research').hidden,true);assert.equal($('efficiency-research').hidden,false);assert.equal($('eurc-research').hidden,false);
 for(const [id,node] of ids)if(id.startsWith('screened-pipeline-')&&!id.endsWith('-research')&&!id.endsWith('-title'))assert.equal(node.textContent,'');
 renderResearchProgress(p,root);assert.throws(()=>renderResearchProgress({...p,screenedPipelineResearch:{...p.screenedPipelineResearch,localQuotedRows:1}},root));
 assert.equal($('screened-pipeline-research').hidden,true);assert.equal($('recent-research').hidden,true);assert.equal($('screened-pipeline-median').textContent,'');
 renderResearchProgress(p,root);renderResearchProgress(undefined,root);assert.equal($('screened-pipeline-research').hidden,true);assert.equal($('research-progress').hidden,true);
});

const temporalSpotFixture=()=>({
 asOfUtc:'2026-12-31T04:23:06.958Z',sourceStatus:'observed',historicalHeads:3,originReads:64,validatedGetters:264,poolHeadObservations:36,middleIndependentMatches:88,aggregateOnlyHeads:2,elapsedMs:51786,requiredPaceMs:520,minObservedPaceMs:525,conditionalRows:912,nonpositiveCeilings:821,inconclusiveCeilings:91,withheldCeilings:0,
 heads:[{blockNumber:'77457375',conditionalRows:304,nonpositiveCeilings:271,inconclusiveCeilings:33,independentMatches:0},{blockNumber:'77474371',conditionalRows:304,nonpositiveCeilings:266,inconclusiveCeilings:38,independentMatches:88},{blockNumber:'77486951',conditionalRows:304,nonpositiveCeilings:284,inconclusiveCeilings:20,independentMatches:0}],newDirectQuoteCallsInSpotCohort:0,currentVerified:false,executable:false
});
const costCeilingFixture=()=>({
 asOfUtc:'2026-12-31T04:24:00Z',historicalBlocks:1,plannedRows:304,feeOnlyNonpositiveRows:266,feeOnlyInconclusiveRows:38,feeAndAssumedBudgetNonpositiveRows:285,feeAndAssumedBudgetInconclusiveRows:19,directUnavailableRows:16,loanFeeBps:5,assumedGasReserveUsdcUnits:'50000',currentVerified:false,executable:false
});
const priorTemporalFixture=async()=>({...await priorCrossFamilyFixture(),crossFamilyResearch:crossFamilyResearchFixture(),searchEfficiencyResearch:searchEfficiencyFixture(),eurcResearch:eurcResearchFixture(),screenedPipelineResearch:screenedPipelineFixture()});
test('temporal spot and conditional cost screen validate scope, separate middle getter proof, and preserve prior observations',async()=>{
 const older=await priorTemporalFixture(),p={...older,temporalSpotResearch:temporalSpotFixture(),costCeilingResearch:costCeilingFixture()};
 assert.equal(validateResearchProgress(older),older);assert.equal(validateResearchProgress(p),p);
 assert.equal(validateResearchProgress({...older,temporalSpotResearch:p.temporalSpotResearch}).temporalSpotResearch.newDirectQuoteCallsInSpotCohort,0);
 const original=await readOperationsReview();assert.equal(validateOperationsReview({...original,researchProgress:p}).counts.quotedPathSizeObservations,104);
 assert.equal(buildRows({...original,researchProgress:p}).reduce((n,r)=>n+r.quotedCycles,0),104);
 assert.equal(p.holdout.quotedRows,144);assert.equal(p.twelvePoolResearch.quotedRows,288);assert.equal(p.eurcResearch.quotedRows,24);
 const temporalMutations=[
  x=>x.asOfUtc='invalid',x=>x.sourceStatus='synthetic',x=>x.historicalHeads=4,x=>x.originReads=0,x=>x.validatedGetters--,x=>x.poolHeadObservations--,x=>x.middleIndependentMatches--,x=>x.aggregateOnlyHeads=0,x=>x.elapsedMs=0,x=>x.minObservedPaceMs=519,
  x=>x.conditionalRows++,x=>x.nonpositiveCeilings++,x=>x.inconclusiveCeilings--,x=>x.withheldCeilings=1,x=>x.heads.pop(),x=>x.heads[0].independentMatches=88,x=>x.heads[1].independentMatches=0,x=>x.heads[2].independentMatches=88,x=>x.heads[2].blockNumber=x.heads[1].blockNumber,x=>x.heads[0].conditionalRows++,x=>x.heads[1].inconclusiveCeilings++,x=>x.newDirectQuoteCallsInSpotCohort=1,x=>x.currentVerified=true,x=>x.executable=true,x=>x.profit='1'
 ];
 for(const mutate of temporalMutations){const x=structuredClone(p);mutate(x.temporalSpotResearch);assert.throws(()=>validateResearchProgress(x));}
 const costMutations=[
  x=>x.asOfUtc='2026-12-31T04:23:00Z',x=>x.historicalBlocks=2,x=>x.plannedRows++,x=>x.feeOnlyNonpositiveRows++,x=>x.feeOnlyInconclusiveRows--,x=>x.feeAndAssumedBudgetNonpositiveRows++,x=>x.feeAndAssumedBudgetInconclusiveRows--,x=>x.directUnavailableRows=305,x=>x.loanFeeBps=10001,x=>x.assumedGasReserveUsdcUnits='0',x=>x.currentVerified=true,x=>x.executable=true,x=>x.profit='1'
 ];
 for(const mutate of costMutations){const x=structuredClone(p);mutate(x.costCeilingResearch);assert.throws(()=>validateResearchProgress(x));}
 const missing=structuredClone(p);delete missing.temporalSpotResearch;assert.throws(()=>validateResearchProgress(missing));
 assert.throws(()=>validateResearchProgress({...p,temporalSpotResearch:null}));
 assert.throws(()=>validateResearchProgress({...p,costCeilingResearch:null}));
});
test('temporal section renders real observations separately, middle-only parity, zero new quote calls and assumption-sensitive cost ceiling',async()=>{
 class Node{constructor(){this.textContent='';this.children=[];this.hidden=false;this.className='';}append(...nodes){this.children.push(...nodes);}replaceChildren(...nodes){this.children=[...nodes];}}
 const ids=new Map([...html.matchAll(/id="([^"]+)"/g)].map(m=>[m[1],new Node()]));
 const $=id=>{assert.ok(ids.has(id),id);return ids.get(id);},root={getElementById:$,createElement:()=>new Node()};
 const older=await priorTemporalFixture(),p={...older,temporalSpotResearch:temporalSpotFixture(),costCeilingResearch:costCeilingFixture()};
 renderResearchProgress(p,root);
 assert.equal($('recent-research').hidden,false);assert.equal($('temporal-spot-research').hidden,false);assert.equal($('temporal-cost-research').hidden,false);assert.equal($('screened-pipeline-research').hidden,false);
 assert.match($('temporal-spot-date').textContent,/04:23:06 UTC/);assert.match($('temporal-cost-date').textContent,/04:24:00 UTC/);
 assert.equal($('temporal-spot-summary').textContent,'912 conditional rows · 821 nonpositive gross ceilings · 91 inconclusive');
 assert.equal($('temporal-spot-getters').textContent,'3 historical heads · 36 pool/head observations · 264 validated getter results');
 assert.equal($('temporal-spot-origin').textContent,'64 actual origin reads in 51.786 s · minimum pace 525 ms ≥ 520 ms required');
 assert.match($('temporal-spot-direct').textContent,/88 \/ 88 independently compared raw getter results matched at middle head ONLY · 2 aggregate-only outer heads · 0 new direct quote calls in spot cohort/);
 assert.equal($('temporal-spot-earlier').textContent,'Block 77457375 · 271 nonpositive / 33 inconclusive');
 assert.equal($('temporal-spot-middle').textContent,'Block 77474371 · 266 nonpositive / 38 inconclusive');
 assert.equal($('temporal-spot-later').textContent,'Block 77486951 · 284 nonpositive / 20 inconclusive');
 assert.match($('temporal-cost-gross').textContent,/266 nonpositive \/ 38 inconclusive/);
 assert.match($('temporal-cost-estimate').textContent,/285 nonpositive \/ 19 inconclusive only under fee \+ assumed budget/);
 assert.match($('temporal-cost-assumptions').textContent,/304 retained rows, including 16 unavailable direct rows. Historical fee reference 5 bps · assumed 0.05 USDC gas budget; not measured execution cost/);
 assert.match(html,/Outer heads are aggregate-only, not direct getter or exact quote comparisons/);
 assert.match(html,/Conditional only; no measured gas/);
 renderResearchProgress({...older,temporalSpotResearch:p.temporalSpotResearch},root);assert.equal($('temporal-spot-research').hidden,false);assert.equal($('temporal-cost-research').hidden,true);
 renderResearchProgress(older,root);assert.equal($('temporal-spot-research').hidden,true);assert.equal($('screened-pipeline-research').hidden,false);
 for(const [id,node] of ids)if((id.startsWith('temporal-spot-')||id.startsWith('temporal-cost-'))&&!id.endsWith('-research')&&!id.endsWith('-title'))assert.equal(node.textContent,'');
 renderResearchProgress(p,root);assert.throws(()=>renderResearchProgress({...p,temporalSpotResearch:{...p.temporalSpotResearch,newDirectQuoteCallsInSpotCohort:1}},root));
 assert.equal($('temporal-spot-research').hidden,true);assert.equal($('temporal-cost-research').hidden,true);assert.equal($('temporal-spot-summary').textContent,'');
 renderResearchProgress(p,root);renderResearchProgress(undefined,root);assert.equal($('recent-research').hidden,true);assert.equal($('research-progress').hidden,true);
});

const temporalDirectFixture=()=>({
 asOfUtc:'2026-12-31T04:32:03.583Z',historicalHeads:2,plannedFollowupRows:53,quotedRows:47,unavailableRows:6,conditionalExcludedRows:555,existingMiddleRows:304,originReads:87,quoteViews:78,cacheHits:67,elapsedMs:60154,requiredPaceMs:520,minObservedPaceMs:526,grossPositive:0,feePositive:0,assumedReservePositive:0,boundViolations:0,loanFeeBps:5,assumedGasReserveUsdcUnits:'50000',
 heads:[{blockNumber:'77457375',plannedRows:33,quotedRows:27,unavailableRows:6,conditionalExcludedRows:271,bestTenGrossUsdcUnits:'-109',bestTenAfterFeeUsdcUnits:'-5109',bestTenAfterReserveUsdcUnits:'-55109',bestThousandGrossUsdcUnits:'-8897370',bestThousandAfterFeeUsdcUnits:'-9397370',bestThousandAfterReserveUsdcUnits:'-9447370'},{blockNumber:'77486951',plannedRows:20,quotedRows:20,unavailableRows:0,conditionalExcludedRows:284,bestTenGrossUsdcUnits:'-2389554',bestTenAfterFeeUsdcUnits:'-2394554',bestTenAfterReserveUsdcUnits:'-2444554',bestThousandGrossUsdcUnits:'-905981027',bestThousandAfterFeeUsdcUnits:'-906481027',bestThousandAfterReserveUsdcUnits:'-906531027'}],
 sourceStatus:'observed',currentVerified:false,executable:false
});
test('temporal outer-head direct follow-up validates actual selected rows, separate exclusions, fixed-size costs and no current claims',async()=>{
 const older={...await priorTemporalFixture(),temporalSpotResearch:temporalSpotFixture(),costCeilingResearch:costCeilingFixture()},p={...older,temporalDirectResearch:temporalDirectFixture()};
 assert.equal(validateResearchProgress(older),older);assert.equal(validateResearchProgress(p),p);
 const original=await readOperationsReview();assert.equal(validateOperationsReview({...original,researchProgress:p}).counts.quotedPathSizeObservations,104);
 assert.equal(buildRows({...original,researchProgress:p}).reduce((n,r)=>n+r.quotedCycles,0),104);
 assert.equal(p.holdout.quotedRows,144);assert.equal(p.twelvePoolResearch.quotedRows,288);assert.equal(p.temporalSpotResearch.newDirectQuoteCallsInSpotCohort,0);
 const mutations=[
  x=>x.asOfUtc='2026-12-31T04:23:00Z',x=>x.sourceStatus='synthetic',x=>x.historicalHeads=3,x=>x.plannedFollowupRows++,x=>x.quotedRows++,x=>x.unavailableRows--,x=>x.conditionalExcludedRows++,x=>x.existingMiddleRows++,x=>x.originReads=77,x=>x.quoteViews=0,x=>x.cacheHits=0,x=>x.elapsedMs=0,x=>x.requiredPaceMs=500,x=>x.minObservedPaceMs=519,
  x=>x.grossPositive=1,x=>x.feePositive=1,x=>x.assumedReservePositive=1,x=>x.boundViolations=1,x=>x.loanFeeBps=10001,x=>x.assumedGasReserveUsdcUnits='0',x=>x.heads.pop(),x=>x.heads[0].blockNumber='77474371',x=>x.heads[0].plannedRows++,x=>x.heads[1].conditionalExcludedRows--,x=>x.heads[0].unavailableRows--,x=>x.heads[0].bestTenGrossUsdcUnits='0',x=>x.heads[1].bestTenAfterFeeUsdcUnits='-2394553',x=>x.heads[0].bestThousandAfterReserveUsdcUnits='-9447369',x=>x.currentVerified=true,x=>x.executable=true,x=>x.profit='1'
 ];
 for(const mutate of mutations){const x=structuredClone(p);mutate(x.temporalDirectResearch);assert.throws(()=>validateResearchProgress(x));}
 const missing=structuredClone(p);delete missing.temporalSpotResearch;assert.throws(()=>validateResearchProgress(missing));
 assert.throws(()=>validateResearchProgress({...p,temporalDirectResearch:null}));
});
test('outer-head direct follow-up is independently dated and shows negative quote outcomes without rewriting spot bounds',async()=>{
 class Node{constructor(){this.textContent='';this.children=[];this.hidden=false;this.className='';}append(...nodes){this.children.push(...nodes);}replaceChildren(...nodes){this.children=[...nodes];}}
 const ids=new Map([...html.matchAll(/id="([^"]+)"/g)].map(m=>[m[1],new Node()]));
 const $=id=>{assert.ok(ids.has(id),id);return ids.get(id);},root={getElementById:$,createElement:()=>new Node()};
 const older={...await priorTemporalFixture(),temporalSpotResearch:temporalSpotFixture(),costCeilingResearch:costCeilingFixture()},p={...older,temporalDirectResearch:temporalDirectFixture()};
 renderResearchProgress(p,root);
 assert.equal($('temporal-direct-research').hidden,false);assert.equal($('temporal-spot-research').hidden,false);assert.equal($('temporal-cost-research').hidden,false);
 assert.match($('temporal-direct-date').textContent,/04:32:03 UTC/);assert.match($('temporal-spot-date').textContent,/04:23:06 UTC/);
 assert.equal($('temporal-spot-summary').textContent,'912 conditional rows · 821 nonpositive gross ceilings · 91 inconclusive');
 assert.match($('temporal-spot-direct').textContent,/0 new direct quote calls in spot cohort/);
 assert.equal($('temporal-direct-summary').textContent,'47 / 53 actual quotes · 6 unavailable');
 assert.equal($('temporal-direct-exclusions').textContent,'555 conditionally excluded, not quoted · 304 prior middle-head rows unchanged');
 assert.match($('temporal-direct-origin').textContent,/87 origin reads · 78 unique direct views · 67 cache hits · 60.154 s · min pace 526 ms ≥ 520 ms/);
 assert.match($('temporal-direct-positive').textContent,/0 gross-positive · 0 after historical fee · 0 after assumed reserve · 0 bound violations among tested outcomes/);
 assert.equal($('temporal-direct-earlier').textContent,'Block 77457375 · 27 / 33 quoted · 6 unavailable');
 assert.equal($('temporal-direct-earlier-gross').textContent,'−0.000109 USDC / −8.89737 USDC');
 assert.equal($('temporal-direct-later').textContent,'Block 77486951 · 20 / 20 quoted · 0 unavailable');
 assert.equal($('temporal-direct-later-gross').textContent,'−2.389554 USDC / −905.981027 USDC');
 assert.equal($('temporal-direct-net-ten').textContent,'−0.055109 USDC / −2.444554 USDC');
 assert.equal($('temporal-direct-net-thousand').textContent,'−9.44737 USDC / −906.531027 USDC');
 assert.match($('temporal-direct-costs').textContent,/Historical Aave fee reference 5 bps · assumed 0.05 USDC gas reserve/);
 assert.match(html,/Direct quotes cover only selected inconclusive routes; conditional exclusions were not quoted/);
 renderResearchProgress(older,root);assert.equal($('temporal-direct-research').hidden,true);assert.equal($('temporal-cost-research').hidden,false);
 for(const [id,node] of ids)if(id.startsWith('temporal-direct-')&&!id.endsWith('-research')&&!id.endsWith('-title'))assert.equal(node.textContent,'');
 renderResearchProgress(p,root);assert.throws(()=>renderResearchProgress({...p,temporalDirectResearch:{...p.temporalDirectResearch,grossPositive:1}},root));
 assert.equal($('temporal-direct-research').hidden,true);assert.equal($('temporal-direct-summary').textContent,'');
 renderResearchProgress(p,root);renderResearchProgress(undefined,root);assert.equal($('recent-research').hidden,true);assert.equal($('research-progress').hidden,true);
});

const aeroRegistryFixture=()=>({
 asOfUtc:'2026-12-31T04:51:51.314Z',blockNumber:'77486951',originReads:59,elapsedMs:41758,requiredPaceMs:520,minObservedPaceMs:526,enabledSpacings:[1,10,50,100,150,200,250],lookupSlots:45,nonzeroLookups:14,basicNonzero:4,clNonzero:10,zeroLookups:31,unknownLookups:0,priorRuntimeMatches:4,unapprovedObservedRuntimes:1,pairs:[{pair:'USDC/EURC',nonzero:4,basic:1,cl:3},{pair:'USDC/USDbC',nonzero:1,basic:0,cl:1},{pair:'EURC/USDbC',nonzero:0,basic:0,cl:0},{pair:'USDC/WETH',nonzero:5,basic:2,cl:3},{pair:'USDC/cbBTC',nonzero:4,basic:1,cl:3}],sourceStatus:'observed_registry_only',quoteAttempted:false,poolRuntimeVerified:false,sourceBytecodeEquivalence:false,currentVerified:false,executable:false
});
const directEvidenceLedgerFixture=()=>({
 asOfUtc:'2026-12-31T04:52:00Z',sourceArchives:6,sourceOccurrences:1400,distinctStructuralKeys:1066,repeatedOccurrences:334,distinctBlockHashes:4,directNumericKeys:457,directUnavailableOnlyKeys:58,conditionalOnlyKeys:551,conflictingKeys:0,directPlusConditionalKeys:4,carriedMiddleOccurrences:304,grossPositiveKeys:0,sourceContextEquivalence:false,currentVerified:false,executable:false
});
const priorRegistryFixture=async()=>({...await priorTemporalFixture(),temporalSpotResearch:temporalSpotFixture(),costCeilingResearch:costCeilingFixture(),temporalDirectResearch:temporalDirectFixture()});
test('Aero registry discovery and deduplicated ledger are optional, separate and reject quote, runtime and execution promotion',async()=>{
 const older=await priorRegistryFixture(),p={...older,aeroRegistryResearch:aeroRegistryFixture(),directEvidenceLedgerResearch:directEvidenceLedgerFixture()};
 assert.equal(validateResearchProgress(older),older);assert.equal(validateResearchProgress(p),p);
 assert.equal(validateResearchProgress({...older,aeroRegistryResearch:p.aeroRegistryResearch}).aeroRegistryResearch.nonzeroLookups,14);
 assert.equal(validateResearchProgress({...older,directEvidenceLedgerResearch:p.directEvidenceLedgerResearch}).directEvidenceLedgerResearch.distinctStructuralKeys,1066);
 const original=await readOperationsReview();assert.equal(validateOperationsReview({...original,researchProgress:p}).counts.quotedPathSizeObservations,104);assert.equal(buildRows({...original,researchProgress:p}).reduce((n,r)=>n+r.quotedCycles,0),104);
 assert.equal(p.holdout.quotedRows,144);assert.equal(p.temporalDirectResearch.quotedRows,47);assert.equal(p.twelvePoolResearch.quotedRows,288);
 const registryMutations=[
  x=>x.asOfUtc='invalid',x=>x.blockNumber='0',x=>x.originReads=0,x=>x.elapsedMs=0,x=>x.minObservedPaceMs=519,x=>x.enabledSpacings.pop(),x=>x.enabledSpacings[3]=50,x=>x.lookupSlots++,x=>x.nonzeroLookups++,x=>x.basicNonzero++,x=>x.clNonzero++,x=>x.zeroLookups--,x=>x.unknownLookups=1,x=>x.priorRuntimeMatches=5,x=>x.unapprovedObservedRuntimes=0,
  x=>x.pairs.pop(),x=>x.pairs[0].pair='WETH/EURC',x=>x.pairs[0].basic=3,x=>x.pairs[1].cl++,x=>x.pairs[4].nonzero--,x=>x.sourceStatus='observed',x=>x.quoteAttempted=true,x=>x.poolRuntimeVerified=true,x=>x.sourceBytecodeEquivalence=true,x=>x.currentVerified=true,x=>x.executable=true,x=>x.price='1'
 ];
 for(const mutate of registryMutations){const x=structuredClone(p);mutate(x.aeroRegistryResearch);assert.throws(()=>validateResearchProgress(x));}
 const ledgerMutations=[
  x=>x.asOfUtc='invalid',x=>x.sourceArchives=0,x=>x.sourceOccurrences++,x=>x.distinctStructuralKeys++,x=>x.repeatedOccurrences--,x=>x.distinctBlockHashes=0,x=>x.directNumericKeys++,x=>x.directUnavailableOnlyKeys++,x=>x.conditionalOnlyKeys--,x=>x.conflictingKeys=1,x=>x.directPlusConditionalKeys=516,x=>x.carriedMiddleOccurrences=1401,x=>x.grossPositiveKeys=1,x=>x.sourceContextEquivalence=true,x=>x.currentVerified=true,x=>x.executable=true,x=>x.profit='1'
 ];
 for(const mutate of ledgerMutations){const x=structuredClone(p);mutate(x.directEvidenceLedgerResearch);assert.throws(()=>validateResearchProgress(x));}
 assert.throws(()=>validateResearchProgress({...p,aeroRegistryResearch:null}));assert.throws(()=>validateResearchProgress({...p,directEvidenceLedgerResearch:null}));
});
test('registry and evidence ledger render exact scoped counts and limitations; independent absent and malformed states clear',async()=>{
 class Node{constructor(){this.textContent='';this.children=[];this.hidden=false;this.className='';}append(...nodes){this.children.push(...nodes);}replaceChildren(...nodes){this.children=[...nodes];}}
 const ids=new Map([...html.matchAll(/id="([^"]+)"/g)].map(m=>[m[1],new Node()]));
 const $=id=>{assert.ok(ids.has(id),id);return ids.get(id);},root={getElementById:$,createElement:()=>new Node()};
 const older=await priorRegistryFixture(),p={...older,aeroRegistryResearch:aeroRegistryFixture(),directEvidenceLedgerResearch:directEvidenceLedgerFixture()};
 renderResearchProgress(p,root);
 assert.equal($('recent-research').hidden,false);assert.equal($('aero-registry-research').hidden,false);assert.equal($('evidence-ledger-research').hidden,false);assert.equal($('temporal-direct-research').hidden,false);
 assert.match($('aero-registry-date').textContent,/04:51:51 UTC/);assert.match($('evidence-ledger-date').textContent,/04:52:00 UTC/);
 assert.equal($('aero-registry-summary').textContent,'14 / 45 nonzero lookup addresses · 31 zero · 0 unknown');
 assert.equal($('aero-registry-types').textContent,'4 Basic · 10 concentrated liquidity (CL). 7 enabled CL spacings: 1, 10, 50, 100, 150, 200, 250.');
 assert.equal($('aero-registry-eurc').textContent,'4 nonzero · 1 Basic / 3 CL');
 assert.equal($('aero-registry-bridged').textContent,'1 nonzero · 0 Basic / 1 CL');
 assert.equal($('aero-registry-crossstable').textContent,'0 nonzero · 0 Basic / 0 CL');
 assert.equal($('aero-registry-weth').textContent,'5 nonzero · 2 Basic / 3 CL');
 assert.equal($('aero-registry-cbbtc').textContent,'4 nonzero · 1 Basic / 3 CL');
 assert.match($('aero-registry-reads').textContent,/Block 77486951 · 59 reads · 41.758 s · min pace 526 ms ≥ 520 ms/);
 assert.match($('aero-registry-runtime').textContent,/4 prior runtime fingerprints matched; 1 newly observed CL runtime remains unapproved. No pool runtime verification or source-bytecode equivalence; no quotes attempted/);
 assert.match(html,/Registry lookups identify addresses only/);
 assert.equal($('evidence-ledger-summary').textContent,'1066 distinct structural keys · 1400 source occurrences');
 assert.equal($('evidence-ledger-overlap').textContent,'6 archives · 4 block hashes · 334 repeated occurrences · 0 conflicts');
 assert.equal($('evidence-ledger-numeric').textContent,'457 numeric · 0 gross-positive');
 assert.equal($('evidence-ledger-unavailable').textContent,'58');assert.equal($('evidence-ledger-conditional').textContent,'551');assert.equal($('evidence-ledger-reused').textContent,'304');
 assert.match($('evidence-ledger-compatible').textContent,/4 observed compatible keys; source contexts not proven equivalent/);
 assert.match(html,/not a market-wide hit rate. Conditional keys are not numeric quotes/);
 renderResearchProgress({...older,aeroRegistryResearch:p.aeroRegistryResearch},root);assert.equal($('aero-registry-research').hidden,false);assert.equal($('evidence-ledger-research').hidden,true);
 renderResearchProgress({...older,directEvidenceLedgerResearch:p.directEvidenceLedgerResearch},root);assert.equal($('aero-registry-research').hidden,true);assert.equal($('evidence-ledger-research').hidden,false);
 renderResearchProgress(older,root);assert.equal($('aero-registry-research').hidden,true);assert.equal($('evidence-ledger-research').hidden,true);assert.equal($('temporal-direct-research').hidden,false);
 for(const [id,node] of ids)if((id.startsWith('aero-registry-')||id.startsWith('evidence-ledger-'))&&!id.endsWith('-research')&&!id.endsWith('-title'))assert.equal(node.textContent,'');
 renderResearchProgress(p,root);assert.throws(()=>renderResearchProgress({...p,aeroRegistryResearch:{...p.aeroRegistryResearch,quoteAttempted:true}},root));
 assert.equal($('aero-registry-research').hidden,true);assert.equal($('evidence-ledger-research').hidden,true);assert.equal($('aero-registry-summary').textContent,'');
 renderResearchProgress(p,root);renderResearchProgress(undefined,root);assert.equal($('recent-research').hidden,true);assert.equal($('research-progress').hidden,true);
});

const aeroBasicIdentityFixture=()=>({
 asOfUtc:'2026-12-31T04:56:12.741Z',blockNumber:'77486951',originReads:89,readCap:89,elapsedMs:68221,requiredPaceMs:520,minObservedPaceMs:525,identityOnlyPools:4,balanceReserveMatches:4,stableDefaultFeeBps:5,volatileDefaultFeeBps:30,rawZeroOverridesObserved:3,pools:[{pair:'USDC/EURC',factoryRole:'volatile',token0:'EURC',token1:'USDC',decimals0:6,decimals1:6,reserve0Units:'1006',reserve1Units:'996',balanceReserveMatched:true,rawFeeOverride:'0'},{pair:'USDC/WETH',factoryRole:'stable',token0:'WETH',token1:'USDC',decimals0:18,decimals1:6,reserve0Units:'0',reserve1Units:'0',balanceReserveMatched:true,rawFeeOverride:null},{pair:'USDC/WETH',factoryRole:'volatile',token0:'WETH',token1:'USDC',decimals0:18,decimals1:6,reserve0Units:'1593156355605670463243',reserve1Units:'2617146663074',balanceReserveMatched:true,rawFeeOverride:'0'},{pair:'USDC/cbBTC',factoryRole:'volatile',token0:'USDC',token1:'cbBTC',decimals0:6,decimals1:8,reserve0Units:'638322731327',reserve1Units:'1254489234',balanceReserveMatched:true,rawFeeOverride:'0'}],sourceStatus:'observed_identity_only',quoteAttempted:false,effectiveFeeVerified:false,sourceBytecodeEquivalence:false,currentVerified:false,executable:false
});
const shockStreamFixture=()=>({
 asOfUtc:'2026-12-31T04:54:34.627Z',startedAt:'2026-12-31T04:52:37.547Z',captureDurationMs:117080,heads:570,scopeLogs:551,controls:5,bothAcknowledged:true,bothUnsubscribed:true,integrityIssues:0,thresholdNativeUsdcUnits:'1000000000',provisionalTriggers:2,triggers:[{blockNumber:'77511951',pair:'WETH/USDC',venue:'pancakeswap-v3',feePips:100,signedNativeUsdcDeltaUnits:'1223692500',logIndex:'24'},{blockNumber:'77511964',pair:'WETH/USDC',venue:'uniswap-v3',feePips:500,signedNativeUsdcDeltaUnits:'3055040000',logIndex:'8'}],sourceStatus:'observed',selectionStatus:'observed_shock_anchors_requires_exact_reconciliation',providerCompletenessProven:false,currentVerified:false,executable:false
});
const shockExactFixture=()=>({
 asOfUtc:'2026-12-31T04:57:17.257Z',originReads:11,readCap:11,elapsedMs:11679,requiredPaceMs:520,minObservedPaceMs:528,originalTriggers:2,reconciledTriggers:2,missingTriggers:0,scopedLogs:8,prePostHeaderPairs:4,anchors:[{blockNumber:'77511951',pair:'WETH/USDC',venue:'pancakeswap-v3',feePips:100,exactLogCount:3},{blockNumber:'77511964',pair:'WETH/USDC',venue:'uniswap-v3',feePips:500,exactLogCount:5}],sourceStatus:'all_observed_triggers_reconciled',providerCompletenessProven:false,currentVerified:false,executable:false
});
const priorShockFixture=async()=>({...await priorRegistryFixture(),aeroRegistryResearch:aeroRegistryFixture(),directEvidenceLedgerResearch:directEvidenceLedgerFixture()});
test('identity-only reserves and provisional/exact shock archives validate independently without authorizing quotes or current trading',async()=>{
 const older=await priorShockFixture(),p={...older,aeroBasicIdentityResearch:aeroBasicIdentityFixture(),shockStreamResearch:shockStreamFixture(),shockExactResearch:shockExactFixture()};
 assert.equal(validateResearchProgress(older),older);assert.equal(validateResearchProgress(p),p);
 assert.equal(validateResearchProgress({...older,aeroBasicIdentityResearch:p.aeroBasicIdentityResearch}).aeroBasicIdentityResearch.identityOnlyPools,4);
 assert.equal(validateResearchProgress({...older,shockStreamResearch:p.shockStreamResearch}).shockStreamResearch.scopeLogs,551);
 const original=await readOperationsReview();assert.equal(validateOperationsReview({...original,researchProgress:p}).counts.quotedPathSizeObservations,104);assert.equal(buildRows({...original,researchProgress:p}).reduce((n,r)=>n+r.quotedCycles,0),104);
 assert.equal(p.temporalDirectResearch.quotedRows,47);assert.equal(p.directEvidenceLedgerResearch.directNumericKeys,457);
 const basicMutations=[
  x=>x.asOfUtc='2026-12-31T04:51:00Z',x=>x.blockNumber='77486952',x=>x.originReads++,x=>x.readCap--,x=>x.elapsedMs=0,x=>x.minObservedPaceMs=519,x=>x.identityOnlyPools=5,x=>x.balanceReserveMatches=3,x=>x.stableDefaultFeeBps=10001,x=>x.rawZeroOverridesObserved=0,x=>x.pools.pop(),x=>x.pools[0].factoryRole='stable',x=>x.pools[1].reserve0Units='-1',x=>x.pools[2].decimals0=6,x=>x.pools[2].reserve1Units=2617146663074,x=>x.pools[2].balanceReserveMatched=false,x=>x.pools[3].rawFeeOverride='5',x=>x.sourceStatus='observed',x=>x.quoteAttempted=true,x=>x.effectiveFeeVerified=true,x=>x.sourceBytecodeEquivalence=true,x=>x.currentVerified=true,x=>x.executable=true,x=>x.profit='1'
 ];
 const shockMutations=[
  x=>x.asOfUtc='2026-12-31T04:54:34.628Z',x=>x.startedAt='invalid',x=>x.captureDurationMs--,x=>x.heads=0,x=>x.scopeLogs=0,x=>x.controls=4,x=>x.bothAcknowledged=false,x=>x.bothUnsubscribed=false,x=>x.integrityIssues=1,x=>x.provisionalTriggers=1,x=>x.thresholdNativeUsdcUnits='0',x=>x.triggers.pop(),x=>x.triggers[0].venue='uniswap-v3',x=>x.triggers[1].feePips=100,x=>x.triggers[1].blockNumber=x.triggers[0].blockNumber,x=>x.triggers[0].signedNativeUsdcDeltaUnits='999',x=>x.triggers[1].logIndex='-8',x=>x.sourceStatus='synthetic',x=>x.selectionStatus='verified',x=>x.providerCompletenessProven=true,x=>x.currentVerified=true,x=>x.executable=true,x=>x.profit='1'
 ];
 const exactMutations=[
  x=>x.asOfUtc='2026-12-31T04:54:00Z',x=>x.originReads=10,x=>x.elapsedMs=0,x=>x.minObservedPaceMs=519,x=>x.originalTriggers=1,x=>x.reconciledTriggers=1,x=>x.missingTriggers=1,x=>x.scopedLogs=7,x=>x.prePostHeaderPairs=3,x=>x.anchors.pop(),x=>x.anchors[0].venue='uniswap-v3',x=>x.anchors[1].blockNumber='77511965',x=>x.anchors[1].exactLogCount=6,x=>x.sourceStatus='observed',x=>x.providerCompletenessProven=true,x=>x.currentVerified=true,x=>x.executable=true,x=>x.profit='1'
 ];
 for(const [key,mutations] of [['aeroBasicIdentityResearch',basicMutations],['shockStreamResearch',shockMutations],['shockExactResearch',exactMutations]])for(const mutate of mutations){const x=structuredClone(p);mutate(x[key]);assert.throws(()=>validateResearchProgress(x));}
 const missingRegistry=structuredClone(p);delete missingRegistry.aeroRegistryResearch;assert.throws(()=>validateResearchProgress(missingRegistry));
 const missingStream=structuredClone(p);delete missingStream.shockStreamResearch;assert.throws(()=>validateResearchProgress(missingStream));
});
test('Stage B reserves keep exact decimal precision and shock evidence labels distinct provisional capture and exact reconciliation',async()=>{
 class Node{constructor(){this.textContent='';this.children=[];this.hidden=false;this.className='';}append(...nodes){this.children.push(...nodes);}replaceChildren(...nodes){this.children=[...nodes];}}
 const ids=new Map([...html.matchAll(/id="([^"]+)"/g)].map(m=>[m[1],new Node()]));
 const $=id=>{assert.ok(ids.has(id),id);return ids.get(id);},root={getElementById:$,createElement:()=>new Node()};
 const older=await priorShockFixture(),p={...older,aeroBasicIdentityResearch:aeroBasicIdentityFixture(),shockStreamResearch:shockStreamFixture(),shockExactResearch:shockExactFixture()};
 renderResearchProgress(p,root);
 for(const id of ['recent-research','aero-registry-research','aero-stageb-research','shock-stream-research','shock-exact-research','evidence-ledger-research'])assert.equal($(id).hidden,false);
 assert.match($('aero-stageb-date').textContent,/04:56:12 UTC/);assert.match($('shock-stream-date').textContent,/04:52:37 UTC.*04:54:34 UTC/);assert.match($('shock-exact-date').textContent,/04:57:17 UTC/);
 assert.equal($('aero-stageb-summary').textContent,'4 identity-only pools · 4 / 4 reserve/balance matches');
 assert.match($('aero-stageb-reads').textContent,/Block 77486951 · 89 \/ 89 reads · 68.221 s · min pace 525 ms ≥ 520 ms/);
 assert.equal($('aero-stageb-eurc').textContent,'0.000996 USDC + 0.001006 EURC');
 assert.equal($('aero-stageb-stableweth').textContent,'0 USDC + 0 WETH');
 assert.equal($('aero-stageb-weth').textContent,'2,617,146.663074 USDC + 1,593.156355605670463243 WETH');
 assert.equal($('aero-stageb-cbbtc').textContent,'638,322.731327 USDC + 12.54489234 cbBTC');
 assert.match($('aero-stageb-fees').textContent,/stable 5 bps, volatile 30 bps. Not effective fees. 3 raw override values were zero; zero override is not a zero swap fee/);
 assert.equal($('shock-stream-summary').textContent,'570 heads · 551 scoped logs · 117.080 s');
 assert.match($('shock-stream-control').textContent,/5 controls · both subscriptions acknowledged and unsubscribed · 0 recorded integrity issues; provider completeness not proven/);
 assert.match($('shock-stream-first').textContent,/Block 77511951 · WETH\/USDC · pancakeswap-v3 100 pip · log 24 · \+1,223.6925 USDC signed movement/);
 assert.match($('shock-stream-second').textContent,/Block 77511964 · WETH\/USDC · uniswap-v3 500 pip · log 8 · \+3,055.04 USDC signed movement/);
 assert.equal($('shock-exact-summary').textContent,'2 / 2 reconciled · 0 missing · 8 scoped logs');
 assert.match($('shock-exact-reads').textContent,/11 \/ 11 origin reads · 11.679 s · min pace 528 ms ≥ 520 ms · 4 pre\/post header pairs/);
 assert.equal($('shock-exact-first').textContent,'Block 77511951 · WETH/USDC · pancakeswap-v3 100 pip · 3 exact scoped logs');
 assert.equal($('shock-exact-second').textContent,'Block 77511964 · WETH/USDC · uniswap-v3 500 pip · 5 exact scoped logs');
 assert.match(html,/event observation, not profit or a quote/);assert.match(html,/not proof of provider completeness, quote outputs, profit or current eligibility/);
 const noExact=structuredClone(p);delete noExact.shockExactResearch;renderResearchProgress(noExact,root);assert.equal($('shock-stream-research').hidden,false);assert.equal($('shock-exact-research').hidden,true);
 renderResearchProgress(older,root);for(const id of ['aero-stageb-research','shock-stream-research','shock-exact-research'])assert.equal($(id).hidden,true);assert.equal($('aero-registry-research').hidden,false);
 for(const [id,node] of ids)if((id.startsWith('aero-stageb-')||id.startsWith('shock-stream-')||id.startsWith('shock-exact-'))&&!id.endsWith('-research')&&!id.endsWith('-title'))assert.equal(node.textContent,'');
 renderResearchProgress(p,root);assert.throws(()=>renderResearchProgress({...p,shockExactResearch:{...p.shockExactResearch,providerCompletenessProven:true}},root));
 assert.equal($('shock-exact-research').hidden,true);assert.equal($('shock-exact-summary').textContent,'');
 renderResearchProgress(p,root);renderResearchProgress(undefined,root);assert.equal($('recent-research').hidden,true);assert.equal($('research-progress').hidden,true);
});

const shockDirectFixture=()=>({
 asOfUtc:'2026-12-31T05:02:31.603Z',historicalHeads:4,originReads:197,readCap:197,elapsedMs:141273,requiredPaceMs:520,minObservedPaceMs:525,plannedRows:48,quotedRows:48,unavailableRows:0,quotedViews:80,cacheHits:16,pairedRoutes:24,improvedPairs:11,worsenedPairs:13,unchangedPairs:0,grossPositive:0,feePositive:0,assumedReservePositive:0,loanFeeBps:5,assumedGasReserveUsdcUnits:'50000',heads:[{blockNumber:'77511950',anchorIndex:0,phase:'parent',bestTenGrossUsdcUnits:'-1157',bestThousandGrossUsdcUnits:'-577300'},{blockNumber:'77511951',anchorIndex:0,phase:'event',bestTenGrossUsdcUnits:'-1701',bestThousandGrossUsdcUnits:'-612633'},{blockNumber:'77511963',anchorIndex:1,phase:'parent',bestTenGrossUsdcUnits:'-2600',bestThousandGrossUsdcUnits:'-405810'},{blockNumber:'77511964',anchorIndex:1,phase:'event',bestTenGrossUsdcUnits:'-2690',bestThousandGrossUsdcUnits:'-414687'}],pairedImprovements:[{anchorIndex:0,maxTenGrossChangeUsdcUnits:'3048',maxThousandGrossChangeUsdcUnits:'304698'},{anchorIndex:1,maxTenGrossChangeUsdcUnits:'1399',maxThousandGrossChangeUsdcUnits:'139780'}],sourceStatus:'observed',providerCompletenessProven:false,currentVerified:false,executable:false
});
const priorShockDirectFixture=async()=>({...await priorShockFixture(),aeroBasicIdentityResearch:aeroBasicIdentityFixture(),shockStreamResearch:shockStreamFixture(),shockExactResearch:shockExactFixture()});
test('historical shock direct quotes validate paired parent/event scope, negative outcomes and separate improvements',async()=>{
 const older=await priorShockDirectFixture(),p={...older,shockDirectResearch:shockDirectFixture()};
 assert.equal(validateResearchProgress(older),older);assert.equal(validateResearchProgress(p),p);
 const original=await readOperationsReview();assert.equal(validateOperationsReview({...original,researchProgress:p}).counts.quotedPathSizeObservations,104);assert.equal(buildRows({...original,researchProgress:p}).reduce((n,r)=>n+r.quotedCycles,0),104);
 assert.equal(p.shockStreamResearch.scopeLogs,551);assert.equal(p.shockExactResearch.reconciledTriggers,2);assert.equal(p.temporalDirectResearch.quotedRows,47);
 const mutations=[
  x=>x.asOfUtc='2026-12-31T04:57:00Z',x=>x.historicalHeads=3,x=>x.originReads=196,x=>x.readCap=196,x=>x.elapsedMs=0,x=>x.minObservedPaceMs=519,x=>x.plannedRows++,x=>x.quotedRows--,x=>x.unavailableRows=1,x=>x.quotedViews--,x=>x.cacheHits--,x=>x.pairedRoutes++,x=>x.improvedPairs++,x=>x.worsenedPairs--,x=>x.unchangedPairs=1,x=>x.grossPositive=1,x=>x.feePositive=1,x=>x.assumedReservePositive=1,x=>x.loanFeeBps=10001,x=>x.assumedGasReserveUsdcUnits='0',
  x=>x.heads.pop(),x=>x.heads[0].blockNumber='77511949',x=>x.heads[1].phase='parent',x=>x.heads[2].anchorIndex=0,x=>x.heads[3].bestThousandGrossUsdcUnits='0',x=>x.heads[1].bestTenGrossUsdcUnits='1',x=>x.pairedImprovements.pop(),x=>x.pairedImprovements[0].maxThousandGrossChangeUsdcUnits='-1',x=>x.pairedImprovements[1].anchorIndex=0,x=>x.sourceStatus='synthetic',x=>x.providerCompletenessProven=true,x=>x.currentVerified=true,x=>x.executable=true,x=>x.profit='1'
 ];
 for(const mutate of mutations){const x=structuredClone(p);mutate(x.shockDirectResearch);assert.throws(()=>validateResearchProgress(x));}
 const missing=structuredClone(p);delete missing.shockExactResearch;assert.throws(()=>validateResearchProgress(missing));
 assert.throws(()=>validateResearchProgress({...p,shockDirectResearch:null}));
});
test('shock quote comparison renders separately from capture and reconciliation, including negative gross and positive-but-loss improvements',async()=>{
 class Node{constructor(){this.textContent='';this.children=[];this.hidden=false;this.className='';}append(...nodes){this.children.push(...nodes);}replaceChildren(...nodes){this.children=[...nodes];}}
 const ids=new Map([...html.matchAll(/id="([^"]+)"/g)].map(m=>[m[1],new Node()]));
 const $=id=>{assert.ok(ids.has(id),id);return ids.get(id);},root={getElementById:$,createElement:()=>new Node()};
 const older=await priorShockDirectFixture(),p={...older,shockDirectResearch:shockDirectFixture()};
 renderResearchProgress(p,root);
 assert.equal($('shock-quote-research').hidden,false);assert.equal($('shock-stream-research').hidden,false);assert.equal($('shock-exact-research').hidden,false);
 assert.match($('shock-quote-date').textContent,/05:02:31 UTC/);assert.match($('shock-exact-date').textContent,/04:57:17 UTC/);
 assert.equal($('shock-quote-summary').textContent,'48 / 48 quoted · 24 paired route / size comparisons · 0 unavailable');
 assert.match($('shock-quote-changes').textContent,/11 improved · 13 worsened · 0 unchanged. All gross quotes negative; 0 gross-positive, 0 after historical fee, 0 after assumed reserve/);
 assert.match($('shock-quote-reads').textContent,/4 historical heads · 197 \/ 197 origin reads · 80 unique direct views · 16 cache hits · 141.273 s · min pace 525 ms ≥ 520 ms/);
 assert.equal($('shock-quote-first-ten').textContent,'−0.001157 USDC → −0.001701 USDC');
 assert.equal($('shock-quote-first-thousand').textContent,'−0.5773 USDC → −0.612633 USDC');
 assert.equal($('shock-quote-second-ten').textContent,'−0.0026 USDC → −0.00269 USDC');
 assert.equal($('shock-quote-second-thousand').textContent,'−0.40581 USDC → −0.414687 USDC');
 assert.match($('shock-quote-improvements').textContent,/first anchor \+0.003048 USDC \(\$10\), \+0.304698 USDC \(\$1,000\); second \+0.001399 USDC \(\$10\), \+0.13978 USDC \(\$1,000\). Still negative/);
 assert.match($('shock-quote-costs').textContent,/Historical Aave fee reference 5 bps · assumed 0.05 USDC gas reserve/);
 assert.match(html,/Parent to event historical comparisons are not causal proof or a current signal. An improvement can still be a loss/);
 renderResearchProgress(older,root);assert.equal($('shock-quote-research').hidden,true);assert.equal($('shock-exact-research').hidden,false);
 for(const [id,node] of ids)if(id.startsWith('shock-quote-')&&!id.endsWith('-research')&&!id.endsWith('-title'))assert.equal(node.textContent,'');
 renderResearchProgress(p,root);assert.throws(()=>renderResearchProgress({...p,shockDirectResearch:{...p.shockDirectResearch,grossPositive:1}},root));
 assert.equal($('shock-quote-research').hidden,true);assert.equal($('shock-quote-summary').textContent,'');
 renderResearchProgress(p,root);renderResearchProgress(undefined,root);assert.equal($('recent-research').hidden,true);assert.equal($('research-progress').hidden,true);
});

const aeroCbBtcFixture=()=>({
 asOfUtc:'2026-12-31T05:04:51.968Z',blockNumber:'77486951',plannedRows:16,conditionalQuotedRows:16,unavailableRows:0,originReads:143,readCap:143,elapsedMs:101938,requiredPaceMs:520,minObservedPaceMs:525,fixedPreQuoteReads:66,postHeaderReads:1,v3UniqueViews:16,aeroUniqueContexts:10,aeroFeeCalls:30,aeroOutputCalls:30,cacheHits:6,matchingAeroContexts:10,baseFeeBps:30,totalFeeBps:30,metaquoterFeeBps:30,mevFeeBps:0,toxicContexts:0,grossPositive:0,feePositive:0,assumedReservePositive:0,bestTenGrossUsdcUnits:'-21476',bestTenAfterFeeUsdcUnits:'-26476',bestTenAfterReserveUsdcUnits:'-76476',bestThousandGrossUsdcUnits:'-4276344',bestThousandAfterFeeUsdcUnits:'-4776344',bestThousandAfterReserveUsdcUnits:'-4826344',loanFeeBps:5,assumedGasReserveUsdcUnits:'50000',actualConsumedInputVerified:false,sourceStatus:'observed_conditional_view_chains',currentVerified:false,executable:false
});
const priorAeroCbBtcFixture=async()=>({...await priorShockDirectFixture(),shockDirectResearch:shockDirectFixture()});
test('Aero cbBTC conditional direct views validate exact call accounting, scoped parity and assumed costs without claiming atomic input consumption',async()=>{
 const older=await priorAeroCbBtcFixture(),p={...older,aeroCbBtcResearch:aeroCbBtcFixture()};
 assert.equal(validateResearchProgress(older),older);assert.equal(validateResearchProgress(p),p);
 const original=await readOperationsReview();assert.equal(validateOperationsReview({...original,researchProgress:p}).counts.quotedPathSizeObservations,104);assert.equal(buildRows({...original,researchProgress:p}).reduce((n,r)=>n+r.quotedCycles,0),104);
 assert.equal(p.directEvidenceLedgerResearch.directNumericKeys,457);assert.equal(p.shockDirectResearch.quotedRows,48);assert.equal(p.aeroBasicIdentityResearch.identityOnlyPools,4);
 const mutations=[
  x=>x.asOfUtc='2026-12-31T04:55:00Z',x=>x.blockNumber='77486952',x=>x.plannedRows++,x=>x.conditionalQuotedRows--,x=>x.unavailableRows=1,x=>x.originReads--,x=>x.readCap--,x=>x.elapsedMs=0,x=>x.requiredPaceMs=500,x=>x.minObservedPaceMs=519,x=>x.fixedPreQuoteReads--,x=>x.postHeaderReads=0,x=>x.v3UniqueViews--,x=>x.aeroUniqueContexts--,x=>x.aeroFeeCalls--,x=>x.aeroOutputCalls--,x=>x.cacheHits--,x=>x.matchingAeroContexts--,x=>x.baseFeeBps=31,x=>x.totalFeeBps=31,x=>x.metaquoterFeeBps=31,x=>x.mevFeeBps=1,x=>x.toxicContexts=1,
  x=>x.grossPositive=1,x=>x.feePositive=1,x=>x.assumedReservePositive=1,x=>x.bestTenGrossUsdcUnits='0',x=>x.bestTenAfterFeeUsdcUnits='-26475',x=>x.bestThousandAfterReserveUsdcUnits='-4826343',x=>x.loanFeeBps=10001,x=>x.assumedGasReserveUsdcUnits='0',x=>x.actualConsumedInputVerified=true,x=>x.sourceStatus='observed',x=>x.currentVerified=true,x=>x.executable=true,x=>x.profit='1'
 ];
 for(const mutate of mutations){const x=structuredClone(p);mutate(x.aeroCbBtcResearch);assert.throws(()=>validateResearchProgress(x));}
 const missing=structuredClone(p);delete missing.aeroBasicIdentityResearch;assert.throws(()=>validateResearchProgress(missing));
 assert.throws(()=>validateResearchProgress({...p,aeroCbBtcResearch:null}));
});
test('later mixed Aero/V3 cbBTC quote lane separates conditional view chains, scoped parity and gross/estimated costs from prior ledger',async()=>{
 class Node{constructor(){this.textContent='';this.children=[];this.hidden=false;this.className='';}append(...nodes){this.children.push(...nodes);}replaceChildren(...nodes){this.children=[...nodes];}}
 const ids=new Map([...html.matchAll(/id="([^"]+)"/g)].map(m=>[m[1],new Node()]));
 const $=id=>{assert.ok(ids.has(id),id);return ids.get(id);},root={getElementById:$,createElement:()=>new Node()};
 const older=await priorAeroCbBtcFixture(),p={...older,aeroCbBtcResearch:aeroCbBtcFixture()};
 renderResearchProgress(p,root);
 assert.equal($('aero-cbbtc-research').hidden,false);assert.equal($('aero-stageb-research').hidden,false);assert.equal($('evidence-ledger-research').hidden,false);assert.equal($('shock-quote-research').hidden,false);
 assert.match($('aero-cbbtc-date').textContent,/05:04:51 UTC/);assert.match($('aero-stageb-date').textContent,/04:56:12 UTC/);
 assert.equal($('aero-cbbtc-summary').textContent,'16 / 16 conditional view chains · 0 unavailable');
 assert.match($('aero-cbbtc-reads').textContent,/Block 77486951 · 143 \/ 143 origin reads · 101.938 s · min pace 525 ms ≥ 520 ms · 66 prequote \+ 1 post-header reads/);
 assert.equal($('aero-cbbtc-contexts').textContent,'16 unique V3 views · 10 unique Aero input contexts · 30 fee + 30 output calls · 6 cache hits');
 assert.match($('aero-cbbtc-parity').textContent,/10 \/ 10 contexts matched all three output views against fee-first local arithmetic. Sender-argument base\/total\/metaquoter fee 30\/30\/30 bps, MEV fee 0 bps, 0 toxic contexts; not actual swap fee measurement/);
 assert.equal($('aero-cbbtc-ten').textContent,'−0.021476 USDC / −0.026476 USDC / −0.076476 USDC');
 assert.equal($('aero-cbbtc-thousand').textContent,'−4.276344 USDC / −4.776344 USDC / −4.826344 USDC');
 assert.match($('aero-cbbtc-costs').textContent,/All gross and cost estimates negative: 0 gross-positive, 0 after historical fee, 0 after assumed reserve. Aave reference 5 bps · assumed 0.05 USDC gas reserve, not measured/);
 assert.equal($('evidence-ledger-numeric').textContent,'457 numeric · 0 gross-positive');
 assert.match(html,/Conditional non-atomic chained views only: no actual input consumption, atomic swap, current eligibility or realized return/);
 assert.match(html,/This later cohort is not included in the earlier structural-key ledger/);
 renderResearchProgress(older,root);assert.equal($('aero-cbbtc-research').hidden,true);assert.equal($('aero-stageb-research').hidden,false);
 for(const [id,node] of ids)if(id.startsWith('aero-cbbtc-')&&!id.endsWith('-research')&&!id.endsWith('-title'))assert.equal(node.textContent,'');
 renderResearchProgress(p,root);assert.throws(()=>renderResearchProgress({...p,aeroCbBtcResearch:{...p.aeroCbBtcResearch,actualConsumedInputVerified:true}},root));
 assert.equal($('aero-cbbtc-research').hidden,true);assert.equal($('aero-cbbtc-summary').textContent,'');
 renderResearchProgress(p,root);renderResearchProgress(undefined,root);assert.equal($('recent-research').hidden,true);assert.equal($('research-progress').hidden,true);
});

const shockReceiptFixture=()=>({
 asOfUtc:'2026-12-31T05:17:14.045Z',originReads:17,elapsedMs:14817,minObservedPaceMs:526,plannedReceipts:8,matchedReceipts:8,returnedLogs:24,transferEvents:16,swapEvents:8,matchingTransferClaims:8,supplementalMatches:8,reportedTransactionPositions:377,blocks:[{blockNumber:'77511951',reportedTransactions:210,checkedReceipts:3,matchingHeaderLists:4},{blockNumber:'77511964',reportedTransactions:167,checkedReceipts:5,matchingHeaderLists:4}],transactionRootProven:false,receiptRootProven:false,providerCompletenessProven:false,transactionBoundaryStateVerified:false,balanceChangesIndependentlyVerified:false,currentVerified:false,executable:false
});
const priorReceiptFixture=async()=>({...await priorAeroCbBtcFixture(),aeroCbBtcResearch:aeroCbBtcFixture()});
test('selected receipt identity and emitted claim lane rejects changed scope and unproved root, completeness or balance claims',async()=>{
 const older=await priorReceiptFixture(),p={...older,shockReceiptResearch:shockReceiptFixture()};
 assert.equal(validateResearchProgress(older),older);assert.equal(validateResearchProgress(p),p);
 const original=await readOperationsReview();assert.equal(validateOperationsReview({...original,researchProgress:p}).counts.quotedPathSizeObservations,104);assert.equal(buildRows({...original,researchProgress:p}).reduce((n,r)=>n+r.quotedCycles,0),104);
 assert.equal(p.shockDirectResearch.quotedRows,48);assert.equal(p.directEvidenceLedgerResearch.directNumericKeys,457);
 const mutations=[
  x=>x.asOfUtc='2026-12-31T04:57:00Z',x=>x.originReads--,x=>x.elapsedMs=0,x=>x.minObservedPaceMs=519,x=>x.plannedReceipts++,x=>x.matchedReceipts--,x=>x.returnedLogs--,x=>x.transferEvents--,x=>x.swapEvents--,x=>x.matchingTransferClaims--,x=>x.supplementalMatches--,x=>x.reportedTransactionPositions--,x=>x.blocks.pop(),x=>x.blocks[0].blockNumber='77511950',x=>x.blocks[1].checkedReceipts--,x=>x.blocks[1].matchingHeaderLists--,x=>x.transactionRootProven=true,x=>x.receiptRootProven=true,x=>x.providerCompletenessProven=true,x=>x.transactionBoundaryStateVerified=true,x=>x.balanceChangesIndependentlyVerified=true,x=>x.currentVerified=true,x=>x.executable=true,x=>x.profit='1'
 ];
 for(const mutate of mutations){const x=structuredClone(p);mutate(x.shockReceiptResearch);assert.throws(()=>validateResearchProgress(x));}
 const missing=structuredClone(p);delete missing.shockExactResearch;assert.throws(()=>validateResearchProgress(missing));assert.throws(()=>validateResearchProgress({...p,shockReceiptResearch:null}));
});
test('receipt lane displays provider-selected receipts and emitted claims without turning reported lists into full block proof',async()=>{
 class Node{constructor(){this.textContent='';this.children=[];this.hidden=false;this.className='';}append(...nodes){this.children.push(...nodes);}replaceChildren(...nodes){this.children=[...nodes];}}
 const ids=new Map([...html.matchAll(/id="([^"]+)"/g)].map(m=>[m[1],new Node()]));
 const $=id=>{assert.ok(ids.has(id),id);return ids.get(id);},root={getElementById:$,createElement:()=>new Node()};
 const older=await priorReceiptFixture(),p={...older,shockReceiptResearch:shockReceiptFixture()};
 renderResearchProgress(p,root);
 assert.equal($('shock-receipt-research').hidden,false);assert.equal($('shock-quote-research').hidden,false);
 assert.match($('shock-receipt-date').textContent,/05:17:14 UTC/);assert.match($('shock-quote-date').textContent,/05:02:31 UTC/);
 assert.equal($('shock-receipt-summary').textContent,'8 / 8 selected receipt identities matched');
 assert.equal($('shock-receipt-reads').textContent,'17 origin reads · 14.817 s · minimum observed pace 526 ms');
 assert.equal($('shock-receipt-logs').textContent,'24 returned · 16 Transfer / 8 Swap');
 assert.equal($('shock-receipt-transfer').textContent,'8 / 8 two-token emitted claim matches');
 assert.equal($('shock-receipt-supplement').textContent,'8 / 8 bloom / index consistency matches');
 assert.equal($('shock-receipt-first').textContent,'Block 77511951 · 3 checked of 210 reported positions · 4 agreeing header lists');
 assert.equal($('shock-receipt-second').textContent,'Block 77511964 · 5 checked of 167 reported positions · 4 agreeing header lists');
 assert.match($('shock-receipt-position').textContent,/8 selected receipts out of 377 provider-reported transaction positions; this is not a full-block coverage or completeness estimate/);
 assert.match(html,/Transaction and receipt trie roots, provider completeness, transaction-boundary state and actual balance changes are not independently verified/);
 renderResearchProgress(older,root);assert.equal($('shock-receipt-research').hidden,true);assert.equal($('shock-quote-research').hidden,false);
 for(const [id,node] of ids)if(id.startsWith('shock-receipt-')&&!id.endsWith('-research')&&!id.endsWith('-title'))assert.equal(node.textContent,'');
 renderResearchProgress(p,root);assert.throws(()=>renderResearchProgress({...p,shockReceiptResearch:{...p.shockReceiptResearch,receiptRootProven:true}},root));
 assert.equal($('shock-receipt-research').hidden,true);assert.equal($('shock-receipt-summary').textContent,'');
});

const paperBudgetFixture=()=>({
 asOfUtc:'2026-12-31T05:20:00Z',distinctWssSessions:3,totalKnownWssBytes:1716280,estimatedTotalCentiCu:6877120,shockPayloadCuPerSecond:569.29,continuous30DayCu:1475600717,freeMonthlyCu:30000000,actualAccountUsageCu:null,actualRemainingQuotaCu:null,sampledWssMinutesPerDay:15,sampledWssStudyCu:20703600,sampledWssWithReserveCu:26703600,sharedReserveCu:6000000,maxBlocksPerRange:10,nominalBlockMs:200,retrospectiveScenarios:[30,60,300].map(intervalSeconds=>({intervalSeconds,nominalBlocksPerInterval:5*intervalSeconds,plannedRangesPerInterval:intervalSeconds/2,continuousStudyCu:129900000,continuousWithReserveCu:135900000,sampledStudyCu:1650000,sampledWithReserveCu:7650000})),archivedShockRangeComparison:{observedHeads:570,observedContiguousBlocks:570,plannedLogCalls:57,plannedHeaderReads:4,plannedChainReads:1,plannedOriginReads:62,estimatedCu:3500,wssEstimatedCentiCu:6669252,actualRetrospectiveReads:0,coverageVerified:false,currentVerified:false,executable:false},coverageVerified:false,currentVerified:false,executable:false
});
test('paper budget separates observed bytes from published-rate estimates, unknown quota, and bounded 10-block retrospective ranges',async()=>{
 const older={...await priorReceiptFixture(),shockReceiptResearch:shockReceiptFixture()},p={...older,paperBudgetResearch:paperBudgetFixture()};
 assert.equal(validateResearchProgress(older),older);assert.equal(validateResearchProgress(p),p);
 const original=await readOperationsReview();assert.equal(validateOperationsReview({...original,researchProgress:p}).counts.quotedPathSizeObservations,104);assert.equal(buildRows({...original,researchProgress:p}).reduce((n,r)=>n+r.quotedCycles,0),104);
 assert.equal(p.directEvidenceLedgerResearch.directNumericKeys,457);assert.equal(p.shockReceiptResearch.matchedReceipts,8);
 const mutations=[
  x=>x.asOfUtc='invalid',x=>x.distinctWssSessions=4,x=>x.totalKnownWssBytes++,x=>x.estimatedTotalCentiCu++,x=>x.shockPayloadCuPerSecond='569.29',x=>x.continuous30DayCu=100,x=>x.freeMonthlyCu=31000000,x=>x.actualAccountUsageCu=0,x=>x.actualRemainingQuotaCu=30000000,x=>x.sampledWssMinutesPerDay=30,x=>x.sampledWssWithReserveCu--,x=>x.sharedReserveCu=0,x=>x.maxBlocksPerRange=300,x=>x.nominalBlockMs=1000,x=>x.retrospectiveScenarios.pop(),x=>x.retrospectiveScenarios[1].plannedRangesPerInterval=1,x=>x.retrospectiveScenarios[0].continuousStudyCu=100,x=>x.retrospectiveScenarios[2].sampledWithReserveCu--,x=>x.archivedShockRangeComparison.plannedLogCalls=1,x=>x.archivedShockRangeComparison.plannedOriginReads--,x=>x.archivedShockRangeComparison.estimatedCu--,x=>x.archivedShockRangeComparison.actualRetrospectiveReads=62,x=>x.archivedShockRangeComparison.coverageVerified=true,x=>x.coverageVerified=true,x=>x.currentVerified=true,x=>x.executable=true
 ];
 for(const mutate of mutations){const x=structuredClone(p);mutate(x.paperBudgetResearch);assert.throws(()=>validateResearchProgress(x));}
 assert.throws(()=>validateResearchProgress({...p,paperBudgetResearch:null}));
});
test('budget display identifies range cap, unconfirmed quota, expensive continuous scenarios and zero actual retrospective reads',async()=>{
 class Node{constructor(){this.textContent='';this.children=[];this.hidden=false;this.className='';}append(...nodes){this.children.push(...nodes);}replaceChildren(...nodes){this.children=[...nodes];}}
 const ids=new Map([...html.matchAll(/id="([^"]+)"/g)].map(m=>[m[1],new Node()]));
 const $=id=>{assert.ok(ids.has(id),id);return ids.get(id);},root={getElementById:$,createElement:()=>new Node()};
 const older={...await priorReceiptFixture(),shockReceiptResearch:shockReceiptFixture()},p={...older,paperBudgetResearch:paperBudgetFixture()};
 renderResearchProgress(p,root);
 assert.equal($('paper-budget-research').hidden,false);assert.equal($('shock-receipt-research').hidden,false);
 assert.match($('paper-budget-date').textContent,/05:20:00 UTC/);
 assert.equal($('paper-budget-payload').textContent,'1,716,280 observed notification bytes');
 assert.equal($('paper-budget-estimate').textContent,'3 distinct archived WSS sessions · 68,771.20 CU modeled usage including control calls');
 assert.equal($('paper-budget-rate').textContent,'569.29 CU/s modeled');
 assert.equal($('paper-budget-continuous').textContent,'1,475,600,717 CU if sampled traffic persisted');
 assert.match($('paper-budget-free').textContent,/30,000,000 CU published allowance, not confirmed remaining/);
 assert.equal($('paper-budget-actual').textContent,'Unknown · not accessed');
 assert.equal($('paper-budget-sampled').textContent,'15 min/day · 20,703,600 CU study + 6,000,000 CU reserve = 26,703,600 CU');
 assert.match($('paper-budget-range').textContent,/10 blocks maximum per free Base getLogs range; nominal 200 ms blocks/);
 assert.equal($('paper-budget-scenarios').children.length,3);
 assert.equal($('paper-budget-scenarios').children[1].children[0].textContent,'60 s · 300 nominal blocks / 30 capped ranges');
 assert.match($('paper-budget-scenarios').children[1].children[1].textContent,/129,900,000 CU continuous \/ 135,900,000 CU with reserve; 1,650,000 CU sampled \/ 7,650,000 CU with reserve/);
 assert.match($('paper-budget-shock-backfill').textContent,/570 observed contiguous heads: 57 log calls \+ 4 header reads \+ 1 chain read = 62 modeled origin reads, 3,500 CU vs 66,692.52 CU modeled WSS. 0 retrospective reads actually made; coverage unverified/);
 assert.match(html,/CU estimates use observed notification bytes and published rates, not provider billing/);
 renderResearchProgress(older,root);assert.equal($('paper-budget-research').hidden,true);assert.equal($('shock-receipt-research').hidden,false);assert.equal($('paper-budget-scenarios').children.length,0);
 renderResearchProgress(p,root);assert.throws(()=>renderResearchProgress({...p,paperBudgetResearch:{...p.paperBudgetResearch,actualRemainingQuotaCu:30000000}},root));
 assert.equal($('paper-budget-research').hidden,true);assert.equal($('paper-budget-payload').textContent,'');
});

const shockReceiptRootFixture=()=>({
 asOfUtc:'2026-12-31T05:24:21.866Z',originReads:7,readCap:7,elapsedMs:8273,minObservedPaceMs:527,completeBlocks:2,verifiedReceiptCount:377,verifiedLogCount:964,depositCount:4,verifiedScopedLogCount:8,matchingSampledReceipts:8,blocks:[{blockNumber:'77511951',verifiedReceiptCount:210,verifiedLogCount:454,depositCount:2,verifiedScopedLogCount:3},{blockNumber:'77511964',verifiedReceiptCount:167,verifiedLogCount:510,depositCount:2,verifiedScopedLogCount:5}],receiptContentsCommitted:true,transactionBodyRootVerified:false,fullStateVerified:false,intermediateStateVerified:false,providerCompletenessProven:false,currentVerified:false,executable:false
});
const priorReceiptRootFixture=async()=>({...await priorReceiptFixture(),shockReceiptResearch:shockReceiptFixture(),paperBudgetResearch:paperBudgetFixture()});
test('later complete historical receipt reconstruction validates two original blocks without upgrading transaction body or state proof',async()=>{
 const older=await priorReceiptRootFixture(),p={...older,shockReceiptRootResearch:shockReceiptRootFixture()};
 assert.equal(validateResearchProgress(older),older);assert.equal(validateResearchProgress(p),p);
 const original=await readOperationsReview();assert.equal(validateOperationsReview({...original,researchProgress:p}).counts.quotedPathSizeObservations,104);
 assert.equal(p.shockReceiptResearch.matchedReceipts,8);assert.equal(p.shockReceiptResearch.receiptRootProven,false);
 const mutations=[x=>x.asOfUtc='2026-12-31T05:17:00Z',x=>x.originReads--,x=>x.readCap++,x=>x.elapsedMs=0,x=>x.minObservedPaceMs=519,x=>x.completeBlocks=1,x=>x.verifiedReceiptCount--,x=>x.verifiedLogCount++,x=>x.depositCount++,x=>x.verifiedScopedLogCount--,x=>x.matchingSampledReceipts--,x=>x.blocks.pop(),x=>x.blocks[0].blockNumber='77511950',x=>x.blocks[1].verifiedReceiptCount++,x=>x.blocks[0].verifiedScopedLogCount--,x=>x.blocks[1].verifiedLogCount--,x=>x.receiptContentsCommitted=false,x=>x.transactionBodyRootVerified=true,x=>x.fullStateVerified=true,x=>x.intermediateStateVerified=true,x=>x.providerCompletenessProven=true,x=>x.currentVerified=true,x=>x.executable=true,x=>x.profit='1'];
 for(const mutate of mutations){const x=structuredClone(p);mutate(x.shockReceiptRootResearch);assert.throws(()=>validateResearchProgress(x));}
 const missing=structuredClone(p);delete missing.shockReceiptResearch;assert.throws(()=>validateResearchProgress(missing));
});
test('receipt root display confirms committed contents against two observed headers while preserving sampled receipt limitations',async()=>{
 class Node{constructor(){this.textContent='';this.children=[];this.hidden=false;this.className='';}append(...nodes){this.children.push(...nodes);}replaceChildren(...nodes){this.children=[...nodes];}}
 const ids=new Map([...html.matchAll(/id="([^"]+)"/g)].map(m=>[m[1],new Node()]));
 const $=id=>{assert.ok(ids.has(id),id);return ids.get(id);},root={getElementById:$,createElement:()=>new Node()};
 const older=await priorReceiptRootFixture(),p={...older,shockReceiptRootResearch:shockReceiptRootFixture()};
 renderResearchProgress(p,root);
 assert.equal($('receipt-root-research').hidden,false);assert.equal($('shock-receipt-research').hidden,false);assert.equal($('paper-budget-research').hidden,false);
 assert.match($('receipt-root-date').textContent,/05:24:21 UTC/);
 assert.equal($('receipt-root-summary').textContent,'2 exact receipt roots matched · 377 committed receipt contents');
 assert.equal($('receipt-root-reads').textContent,'7 / 7 origin reads · 8.273 s · min pace 527 ms');
 assert.match($('receipt-root-scoped').textContent,/964 receipt logs · 4 deposit receipts · 8 scoped logs · 8 earlier sampled identities matched. Contents committed against the two observed historical headers/);
 assert.equal($('receipt-root-first').textContent,'Block 77511951 · 210 receipts · 454 logs · 2 deposits · 3 scoped');
 assert.equal($('receipt-root-second').textContent,'Block 77511964 · 167 receipts · 510 logs · 2 deposits · 5 scoped');
 assert.equal($('shock-receipt-summary').textContent,'8 / 8 selected receipt identities matched');
 assert.match(html,/does not prove transaction bodies or their trie, transaction-boundary state, independent balances, current eligibility or profit/);
 renderResearchProgress(older,root);assert.equal($('receipt-root-research').hidden,true);assert.equal($('shock-receipt-research').hidden,false);
 for(const [id,node] of ids)if(id.startsWith('receipt-root-')&&!id.endsWith('-research')&&!id.endsWith('-title'))assert.equal(node.textContent,'');
 renderResearchProgress(p,root);assert.throws(()=>renderResearchProgress({...p,shockReceiptRootResearch:{...p.shockReceiptRootResearch,transactionBodyRootVerified:true}},root));
 assert.equal($('receipt-root-research').hidden,true);assert.equal($('receipt-root-summary').textContent,'');
});

const shockRangeParityFixture=()=>({
 asOfUtc:'2026-12-31T05:25:30.513Z',originReads:62,readCap:62,elapsedMs:51506,minObservedPaceMs:527,rangeCalls:57,maxBlocksPerRange:10,scopedPools:14,comparedBlocks:570,comparedPoolBlockCells:7980,withheldBlocks:0,archivedWssLogs:551,rangeReturnedLogs:551,matchingLogs:551,wssOnly:0,rangeOnly:0,conflicts:0,matchingEmptyBlocks:341,methodCuEstimate:3500,wssEstimatedCentiCu:6669252,canonicalEndpointsMatched:true,providerCompletenessProven:false,headerConsensusIndependentlyVerified:false,transactionBoundaryStateVerified:false,currentVerified:false,executable:false
});
test('actual range parity preserves archived budget counterfactual and WSS scopes and rejects billing/completeness promotion',async()=>{
 const older={...await priorReceiptRootFixture(),shockReceiptRootResearch:shockReceiptRootFixture()},p={...older,shockRangeParityResearch:shockRangeParityFixture()};
 assert.equal(validateResearchProgress(older),older);assert.equal(validateResearchProgress(p),p);
 const original=await readOperationsReview();assert.equal(validateOperationsReview({...original,researchProgress:p}).counts.quotedPathSizeObservations,104);
 assert.equal(p.paperBudgetResearch.archivedShockRangeComparison.actualRetrospectiveReads,0);assert.equal(p.shockStreamResearch.scopeLogs,551);
 const mutations=[x=>x.asOfUtc='2026-12-31T05:20:00Z',x=>x.originReads--,x=>x.readCap++,x=>x.elapsedMs=0,x=>x.minObservedPaceMs=519,x=>x.rangeCalls=1,x=>x.maxBlocksPerRange=300,x=>x.scopedPools--,x=>x.comparedBlocks--,x=>x.comparedPoolBlockCells--,x=>x.withheldBlocks=1,x=>x.archivedWssLogs--,x=>x.rangeReturnedLogs--,x=>x.matchingLogs--,x=>x.wssOnly=1,x=>x.rangeOnly=1,x=>x.conflicts=1,x=>x.matchingEmptyBlocks=571,x=>x.methodCuEstimate--,x=>x.wssEstimatedCentiCu--,x=>x.canonicalEndpointsMatched=false,x=>x.providerCompletenessProven=true,x=>x.headerConsensusIndependentlyVerified=true,x=>x.transactionBoundaryStateVerified=true,x=>x.currentVerified=true,x=>x.executable=true,x=>x.billing='measured'];
 for(const mutate of mutations){const x=structuredClone(p);mutate(x.shockRangeParityResearch);assert.throws(()=>validateResearchProgress(x));}
 const missing=structuredClone(p);delete missing.paperBudgetResearch;assert.throws(()=>validateResearchProgress(missing));
});
test('actual range comparison shows matching provider returns separately from old theoretical plan, cost model and current state',async()=>{
 class Node{constructor(){this.textContent='';this.children=[];this.hidden=false;this.className='';}append(...nodes){this.children.push(...nodes);}replaceChildren(...nodes){this.children=[...nodes];}}
 const ids=new Map([...html.matchAll(/id="([^"]+)"/g)].map(m=>[m[1],new Node()]));
 const $=id=>{assert.ok(ids.has(id),id);return ids.get(id);},root={getElementById:$,createElement:()=>new Node()};
 const older={...await priorReceiptRootFixture(),shockReceiptRootResearch:shockReceiptRootFixture()},p={...older,shockRangeParityResearch:shockRangeParityFixture()};
 renderResearchProgress(p,root);
 assert.equal($('range-archive-research').hidden,false);assert.equal($('paper-budget-research').hidden,false);
 assert.match($('range-archive-date').textContent,/05:25:30 UTC/);
 assert.equal($('range-archive-summary').textContent,'551 / 551 archived WSS logs matched by actual range queries');
 assert.equal($('range-archive-reads').textContent,'62 / 62 actual origin reads · 57 ranges at max 10 blocks · 51.506 s · min pace 527 ms');
 assert.equal($('range-archive-matches').textContent,'570 / 570 compared blocks · 14 pools · 7,980 pool/block cells · 341 both-empty blocks · 0 WSS-only, 0 range-only, 0 conflicts, 0 withheld. Canonical endpoints matched.');
 assert.match($('range-archive-costs').textContent,/3,500 CU modeled method cost vs 66,692.52 CU modeled WSS byte \+ controls \(19.1× ratio\). Actual provider billing and independent completeness/);
 assert.match($('paper-budget-shock-backfill').textContent,/0 retrospective reads actually made; coverage unverified in this earlier planning checkpoint/);
 assert.match(html,/Provider-reported consistency is not independent completeness or live monitoring/);
 renderResearchProgress(older,root);assert.equal($('range-archive-research').hidden,true);assert.equal($('paper-budget-research').hidden,false);
 for(const [id,node] of ids)if(id.startsWith('range-archive-')&&!id.endsWith('-research')&&!id.endsWith('-title'))assert.equal(node.textContent,'');
 renderResearchProgress(p,root);assert.throws(()=>renderResearchProgress({...p,shockRangeParityResearch:{...p.shockRangeParityResearch,providerCompletenessProven:true}},root));
 assert.equal($('range-archive-research').hidden,true);assert.equal($('range-archive-summary').textContent,'');
 renderResearchProgress(p,root);renderResearchProgress(undefined,root);assert.equal($('recent-research').hidden,true);assert.equal($('research-progress').hidden,true);
});

const curveNgFixture=()=>({"asOfUtc":"2026-12-31T05:47:19.833Z","blockNumber":"77486951","originReads":74,"elapsedMs":57100,"minObservedPaceMs":530,"registrySlots":8,"scheduledPools":4,"excludedPools":4,"accountingMatches":8,"zeroBalancePools":1,"capRows":32,"conditionalCapRows":16,"withheldCapRows":16,"belowInputQuantityRows":16,"sourceRuntimeMatches":4,"sourceExactByteMatches":0,"pools":[{"index":0,"tokenOrder":["USDbC","USDC"],"poolBalanceUnits":["1015296","985245"],"adminBalanceUnits":["0","1"],"tokenHoldingUnits":["1015296","985246"],"aPrecise":"10000","nominalOutputCapUsdcToUsdbcUnits":"1015296","nominalOutputCapUsdbcToUsdcUnits":"985246"},{"index":1,"tokenOrder":["USDC","USDbC"],"poolBalanceUnits":["0","0"],"adminBalanceUnits":["0","0"],"tokenHoldingUnits":["0","0"],"aPrecise":"10000","nominalOutputCapUsdcToUsdbcUnits":"0","nominalOutputCapUsdbcToUsdcUnits":"0"},{"index":2,"tokenOrder":["USDbC","USDC"],"poolBalanceUnits":["103032","97007"],"adminBalanceUnits":["0","0"],"tokenHoldingUnits":["103032","97007"],"aPrecise":"20000","nominalOutputCapUsdcToUsdbcUnits":"103032","nominalOutputCapUsdbcToUsdcUnits":"97007"},{"index":3,"tokenOrder":["USDC","USDbC"],"poolBalanceUnits":["99965","108045"],"adminBalanceUnits":["0","0"],"tokenHoldingUnits":["99965","108045"],"aPrecise":"20000","nominalOutputCapUsdcToUsdbcUnits":"108045","nominalOutputCapUsdbcToUsdcUnits":"99965"}],"sourceBytecodeEquivalent":false,"reservesVerified":false,"consumedInputVerified":false,"quoteAttempted":false,"usableLiquidityInferred":null,"profit":null,"currentVerified":false,"executable":false});
const shockSpotEndpointFixture=()=>({"asOfUtc":"2026-12-31T05:49:41.006Z","originReads":41,"readCap":41,"elapsedMs":29234,"minObservedPaceMs":525,"completeHeads":4,"observedPoolHeadRows":16,"plannedPoolHeadRows":16,"actualGetterReads":32,"activeTerminalMatches":4,"silentEndpointEqual":4,"activeTerminalMismatches":0,"silentEndpointDiffer":0,"withheldComparisons":0,"sourceRuntimeMatches":16,"publicExactMatches":0,"actualCommonBoundaryRows":0,"conditionalOnly":true,"sourceBytecodeEquivalence":false,"writerInvariantVerified":false,"intermediateStateVerified":false,"currentVerified":false,"executable":false,"comparisons":[{"anchorIndex":0,"venue":"pancakeswap-v3","feePips":100,"status":"terminal_event_fields_match_endpoint","parentHead":"77511950","eventHead":"77511951","parentTick":-202266,"eventTick":-202263,"parentSqrtPriceX96":"3213311009106997049425918","eventSqrtPriceX96":"3213801077017423481207719","parentLiquidity":"197792417990925131","eventLiquidity":"198046109435185128"},{"anchorIndex":0,"venue":"uniswap-v3","feePips":100,"status":"terminal_event_fields_match_endpoint","parentHead":"77511950","eventHead":"77511951","parentTick":-202267,"eventTick":-202264,"parentSqrtPriceX96":"3213155768329529567739904","eventSqrtPriceX96":"3213732957398070104177055","parentLiquidity":"22391009277055567","eventLiquidity":"22391009277055567"},{"anchorIndex":0,"venue":"pancakeswap-v3","feePips":500,"status":"silent_endpoint_values_equal_only","parentHead":"77511950","eventHead":"77511951","parentTick":-202264,"eventTick":-202264,"parentSqrtPriceX96":"3213727532731798304855821","eventSqrtPriceX96":"3213727532731798304855821","parentLiquidity":"20426103825253299","eventLiquidity":"20426103825253299"},{"anchorIndex":0,"venue":"uniswap-v3","feePips":500,"status":"silent_endpoint_values_equal_only","parentHead":"77511950","eventHead":"77511951","parentTick":-202265,"eventTick":-202265,"parentSqrtPriceX96":"3213584512551199338135552","eventSqrtPriceX96":"3213584512551199338135552","parentLiquidity":"1074937875082617763","eventLiquidity":"1074937875082617763"},{"anchorIndex":1,"venue":"pancakeswap-v3","feePips":100,"status":"terminal_event_fields_match_endpoint","parentHead":"77511963","eventHead":"77511964","parentTick":-202261,"eventTick":-202260,"parentSqrtPriceX96":"3214133417698559628148087","eventSqrtPriceX96":"3214344169158395246541940","parentLiquidity":"198046109435185127","eventLiquidity":"198173129023154282"},{"anchorIndex":1,"venue":"uniswap-v3","feePips":100,"status":"silent_endpoint_values_equal_only","parentHead":"77511963","eventHead":"77511964","parentTick":-202261,"eventTick":-202261,"parentSqrtPriceX96":"3214142213348845960553180","eventSqrtPriceX96":"3214142213348845960553180","parentLiquidity":"22415863272944669","eventLiquidity":"22415863272944669"},{"anchorIndex":1,"venue":"pancakeswap-v3","feePips":500,"status":"silent_endpoint_values_equal_only","parentHead":"77511963","eventHead":"77511964","parentTick":-202264,"eventTick":-202264,"parentSqrtPriceX96":"3213727532731798304855821","eventSqrtPriceX96":"3213727532731798304855821","parentLiquidity":"20426103825253299","eventLiquidity":"20426103825253299"},{"anchorIndex":1,"venue":"uniswap-v3","feePips":500,"status":"terminal_event_fields_match_endpoint","parentHead":"77511963","eventHead":"77511964","parentTick":-202265,"eventTick":-202263,"parentSqrtPriceX96":"3213584512551199338135552","eventSqrtPriceX96":"3213809571309117027547823","parentLiquidity":"1074937875082617763","eventLiquidity":"1074937875082617763"}]});
test('Curve standard pool resource triage and independent spot endpoints are optional; unavailable and intermediate proofs fail closed',async()=>{
 const older=await priorReceiptRootFixture(),p={...older,curveNgResearch:curveNgFixture(),shockSpotEndpointResearch:shockSpotEndpointFixture()};
 assert.equal(validateResearchProgress(older),older);assert.equal(validateResearchProgress(p),p);
 const bare=await progressFixture();assert.equal(validateResearchProgress({...bare,curveNgResearch:p.curveNgResearch}).curveNgResearch.scheduledPools,4);assert.equal(validateResearchProgress({...bare,shockSpotEndpointResearch:p.shockSpotEndpointResearch}).shockSpotEndpointResearch.observedPoolHeadRows,16);
 const original=await readOperationsReview();assert.equal(validateOperationsReview({...original,researchProgress:p}).counts.quotedPathSizeObservations,104);assert.equal(buildRows({...original,researchProgress:p}).reduce((n,r)=>n+r.quotedCycles,0),104);
 const mutations=[
  x=>x.asOfUtc='invalid',x=>x.originReads=0,x=>x.elapsedMs=0,x=>x.minObservedPaceMs=519,x=>x.registrySlots--,x=>x.scheduledPools=8,x=>x.excludedPools=0,x=>x.accountingMatches--,x=>x.zeroBalancePools=0,x=>x.capRows++,x=>x.conditionalCapRows++,x=>x.withheldCapRows=0,x=>x.belowInputQuantityRows--,x=>x.sourceRuntimeMatches--,x=>x.sourceExactByteMatches=1,x=>x.pools.pop(),x=>x.pools[0].tokenOrder.reverse(),x=>x.pools[0].poolBalanceUnits[0]=1015296,x=>x.pools[0].adminBalanceUnits[1]='0',x=>x.pools[1].tokenHoldingUnits[1]='1',x=>x.pools[2].nominalOutputCapUsdcToUsdbcUnits='1',x=>x.pools[3].aPrecise='0',x=>x.sourceBytecodeEquivalent=true,x=>x.reservesVerified=true,x=>x.consumedInputVerified=true,x=>x.quoteAttempted=true,x=>x.usableLiquidityInferred=0,x=>x.profit='1',x=>x.currentVerified=true,x=>x.executable=true
 ];
 const endpointMutations=[x=>x.asOfUtc='invalid',x=>x.originReads--,x=>x.readCap--,x=>x.elapsedMs=0,x=>x.minObservedPaceMs=519,x=>x.completeHeads=3,x=>x.observedPoolHeadRows--,x=>x.plannedPoolHeadRows--,x=>x.actualGetterReads--,x=>x.activeTerminalMatches--,x=>x.silentEndpointEqual--,x=>x.activeTerminalMismatches=1,x=>x.silentEndpointDiffer=1,x=>x.withheldComparisons=1,x=>x.sourceRuntimeMatches--,x=>x.publicExactMatches=1,x=>x.actualCommonBoundaryRows=1,x=>x.conditionalOnly=false,x=>x.comparisons.pop(),x=>x.comparisons[0].anchorIndex=1,x=>x.comparisons[0].parentHead='77511949',x=>x.comparisons[2].eventTick++,x=>x.comparisons[2].eventLiquidity='0',x=>x.comparisons[0].eventSqrtPriceX96='0',x=>x.comparisons[0].eventTick='-202263',x=>x.sourceBytecodeEquivalence=true,x=>x.writerInvariantVerified=true,x=>x.intermediateStateVerified=true,x=>x.currentVerified=true,x=>x.executable=true];
 for(const mutate of mutations){const x=structuredClone(p);mutate(x.curveNgResearch);assert.throws(()=>validateResearchProgress(x));}
 for(const mutate of endpointMutations){const x=structuredClone(p);mutate(x.shockSpotEndpointResearch);assert.throws(()=>validateResearchProgress(x));}
});
test('Curve and spot endpoint lanes retain exact displayed balances, source limitations and independently hide stale data',async()=>{
 class Node{constructor(){this.textContent='';this.children=[];this.hidden=false;this.className='';}append(...nodes){this.children.push(...nodes);}replaceChildren(...nodes){this.children=[...nodes];}}
 const ids=new Map([...html.matchAll(/id="([^"]+)"/g)].map(m=>[m[1],new Node()]));
 const $=id=>{assert.ok(ids.has(id),id);return ids.get(id);},root={getElementById:$,createElement:()=>new Node()};
 const older=await progressFixture(),p={...older,curveNgResearch:curveNgFixture(),shockSpotEndpointResearch:shockSpotEndpointFixture()};
 renderResearchProgress(p,root);assert.equal($('recent-research').hidden,false);assert.equal($('curve-b2-research').hidden,false);assert.equal($('shock-endpoint-research').hidden,false);
 assert.match($('curve-b2-date').textContent,/05:47:19 UTC/);assert.equal($('curve-b2-summary').textContent,'4 / 8 standard pools observed · 4 nonstandard EURC slots withheld');
 assert.match($('curve-b2-reads').textContent,/Block 77486951 · 74 fixed reads · 57.100 s · min pace 530 ms/);
 assert.equal($('curve-b2-0').textContent,'1.015296 USDbC + 0.985245 USDC');assert.equal($('curve-b2-1').textContent,'0 USDC + 0 USDbC');
 assert.equal($('curve-b2-2').textContent,'0.103032 USDbC + 0.097007 USDC');assert.equal($('curve-b2-3').textContent,'0.099965 USDC + 0.108045 USDbC');
 assert.match($('curve-b2-accounting').textContent,/8 \/ 8 raw holding = balance \+ admin matches · 1 observed zero-balance pool/);
 assert.match($('curve-b2-caps').textContent,/32 nominal holding-cap rows · 16 conditional, 16 withheld; 16 conditional caps below requested nominal input quantity/);
 assert.equal($('curve-b2-raw').children.length,4);assert.match($('curve-b2-raw').children[0].children[1].textContent,/Raw pool 1015296 \/ 985245 · admin 0 \/ 1 · holdings 1015296 \/ 985246/);
 assert.match($('curve-b2-raw').children[0].children[2].textContent,/USDC→USDbC 1015296 raw, reverse 985246 raw/);
 assert.match($('shock-endpoint-date').textContent,/05:49:41 UTC/);
 assert.equal($('shock-endpoint-summary').textContent,'16 / 16 pool/head observations · 4 exact historical heads');
 assert.equal($('shock-endpoint-reads').textContent,'41 / 41 origin reads · 32 getter reads · 29.234 s · min pace 525 ms');
 assert.equal($('shock-endpoint-comparisons').textContent,'4 terminal event field matches · 4 silent parent/event endpoints equal only · 0 terminal mismatches · 0 silent differences · 0 withheld');
 assert.match($('shock-endpoint-source').textContent,/16 historical runtime matches, 0 exact source-byte equivalences established; 0 actual common-boundary rows/);
 assert.equal($('shock-endpoint-raw').children.length,8);assert.match($('shock-endpoint-raw').children[2].children[1].textContent,/Silent parent\/event endpoints equal only/);
 assert.match(html,/Nonstandard EURC rows are withheld, not zero/);assert.match(html,/Matching terminal events and silent-pool endpoints do not establish unchanged intermediate state/);
 renderResearchProgress({...older,curveNgResearch:p.curveNgResearch},root);assert.equal($('curve-b2-research').hidden,false);assert.equal($('shock-endpoint-research').hidden,true);
 renderResearchProgress({...older,shockSpotEndpointResearch:p.shockSpotEndpointResearch},root);assert.equal($('curve-b2-research').hidden,true);assert.equal($('shock-endpoint-research').hidden,false);
 renderResearchProgress(older,root);assert.equal($('recent-research').hidden,true);assert.equal($('curve-b2-raw').children.length,0);assert.equal($('shock-endpoint-raw').children.length,0);
 renderResearchProgress(p,root);assert.throws(()=>renderResearchProgress({...p,curveNgResearch:{...p.curveNgResearch,quoteAttempted:true}},root));assert.equal($('curve-b2-research').hidden,true);assert.equal($('shock-endpoint-research').hidden,true);
});

function flowScreenFixture(){
 return {asOfUtc:'2026-12-31T05:54:16.902Z',originReads:78,readCap:78,elapsedMs:61358,minObservedPaceMs:525,completeHeads:6,observedPoolHeads:28,aggregateSubcalls:243,plannedRows:168,grossNonpositiveCeilings:138,referenceFeeNonpositiveCeilings:6,assumedReserveNonpositiveCeilings:10,inconclusiveCeilings:14,withheldRows:0,sourceSwaps:504,priorQuoteExcludedSwaps:9,eligibleSwaps:495,selectedStrata:8,largestObservedWethFlowUnits:'33355328565',cbBtcInconclusiveCeilings:14,loanFeeBps:5,assumedGasReserveUsdcUnits:'50000',laterPartitionIsNotBlindHoldout:true,exactQuoteAttempted:false,independentDirectGetterParityAtNewHeads:false,providerCompletenessProven:false,sourceBytecodeEquivalent:false,currentVerified:false,candidateEligible:false,executable:false};
}
test('flow-selected screen validates independent conditional counts and denies stronger claims',async()=>{
 const old=await progressFixture(),p={...old,flowScreenResearch:flowScreenFixture()};
 assert.equal(validateResearchProgress(p).flowScreenResearch.plannedRows,168);
 assert.equal(validateResearchProgress(old).flowScreenResearch,undefined);
 const changes=[{originReads:79},{plannedRows:169},{inconclusiveCeilings:13},{withheldRows:1},{eligibleSwaps:496},{selectedStrata:7},{largestObservedWethFlowUnits:'-33355328565'},{loanFeeBps:0},{assumedGasReserveUsdcUnits:'0'},{laterPartitionIsNotBlindHoldout:false},{exactQuoteAttempted:true},{independentDirectGetterParityAtNewHeads:true},{currentVerified:true},{candidateEligible:true},{sourceBytecodeEquivalent:true},{providerCompletenessProven:true},{executable:true},{inventedProfit:1}];
 for(const m of changes)assert.throws(()=>validateResearchProgress({...p,flowScreenResearch:{...p.flowScreenResearch,...m}}));
});
test('flow-selected screen shows disjoint ceiling counts without profit and clears stale or invalid data',async()=>{
 class Node{constructor(){this.textContent='';this.children=[];this.hidden=false;this.className='';}append(...nodes){this.children.push(...nodes);}replaceChildren(...nodes){this.children=[...nodes];}}
 const ids=new Map([...html.matchAll(/id="([^"]+)"/g)].map(m=>[m[1],new Node()]));
 const $=id=>{assert.ok(ids.has(id),id);return ids.get(id);},root={getElementById:$,createElement:()=>new Node()};
 const old=await progressFixture(),p={...old,flowScreenResearch:flowScreenFixture()};
 renderResearchProgress(p,root);
 assert.equal($('recent-research').hidden,false);assert.equal($('flow-screen-research').hidden,false);assert.equal($('curve-b2-research').hidden,true);
 assert.match($('flow-screen-date').textContent,/05:54:16 UTC/);
 assert.equal($('flow-screen-summary').textContent,'168 conditional rows · 14 inconclusive (all cbBTC)');
 assert.match($('flow-screen-selection').textContent,/504 returned swaps · 9 excluded from earlier quoted heads · 495 eligible · 8 selected strata/);
 assert.match($('flow-screen-reads').textContent,/78 \/ 78 origin reads · 6 historical heads · 28 pool\/head observations · 243 aggregate child observations · 61.358 s · min pace 525 ms/);
 assert.match($('flow-screen-coverage').textContent,/138 gross-nonpositive ceilings · 6 further nonpositive after reference fee · 10 further nonpositive with assumed reserve · 14 inconclusive · 0 withheld/);
 assert.equal($('flow-screen-largest').textContent,'Largest selected WETH signed flow: +33,355.328565 USDC (not profit).');
 assert.match($('flow-screen-limits').textContent,/5 bps · assumed 0.05 USDC reserve, not measured gas. No direct quote attempted/);
 assert.match(html,/Flow magnitude is not profit. Conditional ceilings are not direct quotes/);
 renderResearchProgress(old,root);assert.equal($('recent-research').hidden,true);assert.equal($('flow-screen-research').hidden,true);assert.equal($('flow-screen-largest').textContent,'');
 renderResearchProgress(p,root);assert.throws(()=>renderResearchProgress({...p,flowScreenResearch:{...p.flowScreenResearch,candidateEligible:true}},root));assert.equal($('flow-screen-research').hidden,true);assert.equal($('flow-screen-summary').textContent,'');
});

test('later follow-up and separate Curve lanes validate and render without claiming execution',async()=>{
 const old=await progressFixture(),screen=flowScreenFixture(),direct={asOfUtc:'2026-12-31T06:00:38.028Z',originReads:201,readCap:201,elapsedMs:143037,minObservedPaceMs:525,plannedRows:168,plannedFollowupRows:14,conditionalDeclines:154,quotedRows:14,unavailableRows:0,withheldOrNotAttemptedRows:0,quoteReads:20,cacheHits:8,positiveGrossRows:0,positiveAfterReferenceFeeRows:0,positiveAfterAssumedReserveRows:0,completeHeads:4,loanFeeBps:5,assumedGasReserveUsdcUnits:'50000',bestGrossConditionalUsdcUnits:'-2345341',bestAfterReferenceFeeConditionalUsdcUnits:'-2350341',bestAfterAssumedReserveConditionalUsdcUnits:'-2400341',actualConsumedInputVerified:false,loanAvailability:'unknown',actualExecutionGasUsdcUnits:null,sourceBytecodeEquivalent:false,currentVerified:false,candidateEligible:false,executable:false};
 const cont={asOfUtc:'2026-12-31T05:55:45.376Z',blockNumber:'77486951',registryOriginReads:18,holdingOriginReads:23,priorSlots:8,newSlots:8,observedHoldingRows:8,belowThresholdRows:8,zeroHoldingRows:6,minimumRawUnitsPerToken:'10000000',registryMembershipVerified:false,poolRuntimeVerified:false,reservesVerified:false,usableLiquidityInferred:false,sourceBytecodeEquivalence:false,quoteAttempted:false,currentVerified:false,executable:false};
 const legacy={asOfUtc:'2026-12-31T05:57:04.749Z',blockNumber:'77486951',originReads:39,plannedCoins:4,reconciledCoins:4,coins:[
 ['USDC',6,'26538926972','26539201918','274946'],['USDbC',6,'25983929003','25984028752','99749'],['axlUSDC',6,'26351222125','26351288567','66442'],['crvUSD',18,'42320410023193646525074','42320672435506817538033','262412313171012959']].map(([symbol,decimals,storedBalanceRaw,holdingRaw,adminResidueRaw])=>({symbol,decimals,storedBalanceRaw,holdingRaw,adminResidueRaw})),sourceBytecodeEquivalence:false,tokenBehaviorVerified:false,fullDepthVerified:false,withdrawabilityVerified:false,quoteAttempted:false,currentVerified:false,candidateEligible:false,executable:false};
 const p={...old,flowScreenResearch:screen,flowDirectResearch:direct,curveContinuationResearch:cont,curveLegacyResearch:legacy};
 assert.equal(validateResearchProgress(p).flowDirectResearch.quotedRows,14);
 assert.throws(()=>validateResearchProgress({...old,flowDirectResearch:direct}));
 for(const m of [{quotedRows:15},{actualConsumedInputVerified:true},{bestGrossConditionalUsdcUnits:'1'},{loanAvailability:'verified'},{actualExecutionGasUsdcUnits:'50000'}])assert.throws(()=>validateResearchProgress({...p,flowDirectResearch:{...direct,...m}}));
 assert.throws(()=>validateResearchProgress({...p,curveContinuationResearch:{...cont,usableLiquidityInferred:true}}));
 const bad=structuredClone(legacy);bad.coins[0].adminResidueRaw='0';assert.throws(()=>validateResearchProgress({...p,curveLegacyResearch:bad}));
 class Node{constructor(){this.textContent='';this.children=[];this.hidden=false;this.className='';}append(...nodes){this.children.push(...nodes);}replaceChildren(...nodes){this.children=[...nodes];}}
 const ids=new Map([...html.matchAll(/id="([^"]+)"/g)].map(m=>[m[1],new Node()]));
 const $=id=>{assert.ok(ids.has(id),id);return ids.get(id);},root={getElementById:$,createElement:()=>new Node()};
 renderResearchProgress(p,root);assert.equal($('flow-direct-research').hidden,false);assert.equal($('curve-cont-research').hidden,false);assert.equal($('curve-legacy-research').hidden,false);
 assert.match($('flow-direct-summary').textContent,/14 \/ 14 conditional views quoted · all negative · 154 earlier conditional declines retained unquoted/);
 assert.match($('flow-direct-values').textContent,/−2.345341 USDC · after reference fee −2.350341 USDC · after assumed reserve −2.400341 USDC/);
 assert.match($('curve-cont-summary').textContent,/8 \/ 8 continuation rows below threshold · 6 zero holdings/);
 assert.equal($('curve-legacy-coins').children.length,4);assert.match($('curve-legacy-coins').children[3].children[0].textContent,/42,320\.410023193646525074 crvUSD stored/);
 renderResearchProgress(old,root);assert.equal($('flow-direct-research').hidden,true);assert.equal($('curve-cont-research').hidden,true);assert.equal($('curve-legacy-research').hidden,true);assert.equal($('curve-legacy-coins').children.length,0);
});

test('legacy Curve later comparison is independent, exact costs stay nominal, and invalid claims fail closed',async()=>{
 const old=await progressFixture(),x={asOfUtc:'2026-12-31T06:06:22.405Z',blockNumber:'77486951',originReads:51,readCap:53,elapsedMs:37454,minObservedPaceMs:525,plannedRows:8,quotedRows:8,unavailableRows:0,uniqueQuoteViews:14,cacheHits:2,grossPositive:0,feePositive:0,assumedReservePositive:0,bestTenGrossUsdcUnits:'-525',bestTenAfterFeeUsdcUnits:'-5525',bestTenAfterReserveUsdcUnits:'-55525',bestThousandGrossUsdcUnits:'-202489',bestThousandAfterFeeUsdcUnits:'-702489',bestThousandAfterReserveUsdcUnits:'-752489',loanFeeBps:5,assumedGasReserveUsdcUnits:'50000',curveAPrecise:'37500',curveFeeRaw:'100000',curveFeeDenominator:'10000000000',canonicalRecheckMatched:true,localArithmeticVerified:false,actualConsumedInputVerified:false,loanAvailability:'unknown',actualExecutionGasUsdcUnits:null,currentVerified:false,candidateEligible:false,executable:false};
 const p={...old,curveLegacyCompareResearch:x};assert.equal(validateResearchProgress(p).curveLegacyCompareResearch.quotedRows,8);
 for(const m of [{quotedRows:9},{originReads:54},{actualConsumedInputVerified:true},{bestTenGrossUsdcUnits:'1'},{bestTenAfterFeeUsdcUnits:'-5526'},{loanAvailability:'confirmed'},{actualExecutionGasUsdcUnits:'50000'},{localArithmeticVerified:true},{currentVerified:true},{executable:true}])assert.throws(()=>validateResearchProgress({...p,curveLegacyCompareResearch:{...x,...m}}));
 class Node{constructor(){this.textContent='';this.children=[];this.hidden=false;this.className='';}append(...nodes){this.children.push(...nodes);}replaceChildren(...nodes){this.children=[...nodes];}}
 const ids=new Map([...html.matchAll(/id="([^"]+)"/g)].map(m=>[m[1],new Node()]));const $=id=>{assert.ok(ids.has(id),id);return ids.get(id);},root={getElementById:$,createElement:()=>new Node()};
 renderResearchProgress(p,root);assert.equal($('curve-legacy-compare-research').hidden,false);assert.equal($('curve-legacy-research').hidden,true);
 assert.equal($('curve-legacy-compare-summary').textContent,'8 / 8 conditional views quoted · all gross negative · 0 unavailable');
 assert.match($('curve-legacy-compare-reads').textContent,/51 \/ 53 origin reads · 14 unique quote views · 2 cache hits · 37.454 s · min pace 525 ms/);
 assert.equal($('curve-legacy-compare-ten').textContent,'−0.000525 / −0.005525 / −0.055525 USDC');
 assert.equal($('curve-legacy-compare-thousand').textContent,'−0.202489 / −0.702489 / −0.752489 USDC');
 assert.match($('curve-legacy-compare-limits').textContent,/Nominal native USDC only; no peg/);
 renderResearchProgress(old,root);assert.equal($('curve-legacy-compare-research').hidden,true);assert.equal($('curve-legacy-compare-ten').textContent,'');
 renderResearchProgress(p,root);assert.throws(()=>renderResearchProgress({...p,curveLegacyCompareResearch:{...x,executable:true}},root));assert.equal($('curve-legacy-compare-research').hidden,true);
});

test('first-view retrospective counterfactual preserves archived direct quotes and makes zero actual savings explicit',async()=>{
 const old=await progressFixture(),screen=flowScreenFixture(),direct={asOfUtc:'2026-12-31T06:00:38.028Z',originReads:201,readCap:201,elapsedMs:143037,minObservedPaceMs:525,plannedRows:168,plannedFollowupRows:14,conditionalDeclines:154,quotedRows:14,unavailableRows:0,withheldOrNotAttemptedRows:0,quoteReads:20,cacheHits:8,positiveGrossRows:0,positiveAfterReferenceFeeRows:0,positiveAfterAssumedReserveRows:0,completeHeads:4,loanFeeBps:5,assumedGasReserveUsdcUnits:'50000',bestGrossConditionalUsdcUnits:'-2345341',bestAfterReferenceFeeConditionalUsdcUnits:'-2350341',bestAfterAssumedReserveConditionalUsdcUnits:'-2400341',actualConsumedInputVerified:false,loanAvailability:'unknown',actualExecutionGasUsdcUnits:null,sourceBytecodeEquivalent:false,currentVerified:false,candidateEligible:false,executable:false};
 const x={asOfUtc:direct.asOfUtc,plannedRows:168,priorConditionalDeclines:154,hypotheticalGrossExcludedRows:14,actualQuotedRows:14,actualOriginReads:201,actualUniqueQuoteReads:20,actualUniqueFirstViewReads:6,actualUniqueSecondViewReads:14,hypotheticalAvoidableUniqueSecondReads:14,hypotheticalRequiredUniqueQuoteReads:6,hypotheticalOriginReads:187,actualSavedReads:0,actualSavedCU:0,maxTenReturnedUpperUsdcUnits:'7654742',maxThousandReturnedUpperUsdcUnits:'94895383',counterfactualOnly:true,actualQuoteAttemptedInThisReplay:false,currentVerified:false,candidateEligible:false,executable:false};
 const p={...old,flowScreenResearch:screen,flowDirectResearch:direct,firstViewResourceResearch:x};assert.equal(validateResearchProgress(p).firstViewResourceResearch.actualQuotedRows,14);assert.throws(()=>validateResearchProgress({...old,firstViewResourceResearch:x}));
 for(const m of [{actualSavedReads:14},{actualSavedCU:100},{counterfactualOnly:false},{actualQuoteAttemptedInThisReplay:true},{hypotheticalOriginReads:186},{maxTenReturnedUpperUsdcUnits:'10000001'},{actualUniqueQuoteReads:21},{asOfUtc:'2026-12-31T06:01:00Z'}])assert.throws(()=>validateResearchProgress({...p,firstViewResourceResearch:{...x,...m}}));
 class Node{constructor(){this.textContent='';this.children=[];this.hidden=false;this.className='';}append(...nodes){this.children.push(...nodes);}replaceChildren(...nodes){this.children=[...nodes];}}
 const ids=new Map([...html.matchAll(/id="([^"]+)"/g)].map(m=>[m[1],new Node()]));const $=id=>{assert.ok(ids.has(id),id);return ids.get(id);},root={getElementById:$,createElement:()=>new Node()};
 renderResearchProgress(p,root);assert.equal($('flow-direct-research').hidden,false);assert.equal($('first-view-resource-research').hidden,false);
 assert.match($('first-view-resource-date').textContent,/Retrospective source checkpoint · .*06:00:38 UTC/);
 assert.match($('first-view-resource-summary').textContent,/14 existing quoted rows would be conditionally excluded; all 14 actual quotes remain in the archive/);
 assert.match($('first-view-resource-reads').textContent,/20 actual unique quote reads \(6 first views, 14 second views\).*201 → 187 origin reads/);
 assert.match($('first-view-resource-ceiling').textContent,/10 USDC input → 7.654742 USDC; 1,000 USDC input → 94.895383 USDC/);
 assert.match($('first-view-resource-limits').textContent,/0 actual reads saved, 0 actual CU saved/);
 const without={...p};delete without.firstViewResourceResearch;renderResearchProgress(without,root);assert.equal($('first-view-resource-research').hidden,true);assert.equal($('flow-direct-research').hidden,false);assert.equal($('first-view-resource-summary').textContent,'');
});

test('later verified engineering checkpoint separates Python counts from previous historical totals and current readiness',async()=>{
 const old=await progressFixture(),x={sourceCommit:'ae00114ccecf28a24af70105008a0e7ad37ee0b6',sourceTree:'0dd34f252cd7f7bf88d4a7f7dcb061cd66698757',monitorTests:855,monitorFullSuiteTests:854,monitorFinalArchiveTests:1,localEvmTests:69,legacyTests:16,javascriptAndEvmTests:940,pythonTests:4,totalVerifiedChecks:944,syntaxFiles:378,boundaries:5,currentCandidateVerified:false,sourceStatus:'previous_independently_verified_engineering_checkpoint'};
 const p={...old,verifiedCheckpointResearch:x};assert.equal(validateResearchProgress(p).verifiedCheckpointResearch.totalVerifiedChecks,944);
 for(const m of [{totalVerifiedChecks:945},{javascriptAndEvmTests:944},{monitorFullSuiteTests:855},{sourceCommit:'unknown'},{sourceStatus:'current'},{currentCandidateVerified:true},{asOfUtc:'2026-12-31T06:04:00Z'}])assert.throws(()=>validateResearchProgress({...p,verifiedCheckpointResearch:{...x,...m}}));
 class Node{constructor(){this.textContent='';this.children=[];this.hidden=false;this.className='';}append(...nodes){this.children.push(...nodes);}replaceChildren(...nodes){this.children=[...nodes];}}
 const ids=new Map([...html.matchAll(/id="([^"]+)"/g)].map(m=>[m[1],new Node()]));const $=id=>{assert.ok(ids.has(id),id);return ids.get(id);},root={getElementById:$,createElement:()=>new Node()};
 renderResearchProgress(p,root);assert.equal($('verified-checkpoint-research').hidden,false);assert.equal($('progress-tests').textContent,String(old.testCounts.total));
 assert.equal($('verified-checkpoint-total').textContent,'944 passing combined checks');assert.match($('verified-checkpoint-breakdown').textContent,/940 JS \/ EVM checks \+ 4 Python checks · 855 monitor \(854 full suite \+ 1 final archive\), 69 local EVM, 16 legacy/);
 assert.match($('verified-checkpoint-scope').textContent,/378 files syntax-checked; 5 boundaries checked separately/);
 assert.match($('verified-checkpoint-source').textContent,/ae00114ccecf28a24af70105008a0e7ad37ee0b6 · tree 0dd34f252cd7f7bf88d4a7f7dcb061cd66698757/);
 renderResearchProgress(old,root);assert.equal($('verified-checkpoint-research').hidden,true);assert.equal($('verified-checkpoint-total').textContent,'');assert.equal($('progress-tests').textContent,String(old.testCounts.total));
});

test('additional archived method-budget subset is non-additive, preserves earlier resources and denies savings or authorization',async()=>{
 const older=await priorReceiptRootFixture(),x={asOfUtc:'2026-12-31T06:06:22.404Z',completedRuns:16,observedOriginRequests:1069,estimatedMethodCu:28116,observedExactHashViewRecords:916,distinctExactMethodParamKeys:804,crossRunRepeatedKeys:77,crossRunRepeatedOccurrences:112,conflictingKeys:0,withinRunRepeatOccurrences:0,nominalRepeatMethodCu:2576,actualRequestsSaved:0,actualCuSaved:0,safeToReuseEstablished:false,actualBilledCu:null,actualRemainingQuota:null,paidPlanAuthorized:false,currentVerified:false,executable:false};
 const p={...older,additionalArchiveBudgetResearch:x};assert.equal(validateResearchProgress(p).additionalArchiveBudgetResearch.observedOriginRequests,1069);
 const bare=await progressFixture();assert.throws(()=>validateResearchProgress({...bare,additionalArchiveBudgetResearch:x}));
 for(const m of [{observedExactHashViewRecords:917},{crossRunRepeatedOccurrences:113},{nominalRepeatMethodCu:28117},{actualRequestsSaved:112},{actualCuSaved:2576},{conflictingKeys:1},{withinRunRepeatOccurrences:1},{safeToReuseEstablished:true},{actualBilledCu:28116},{actualRemainingQuota:123},{paidPlanAuthorized:true},{currentVerified:true},{executable:true}])assert.throws(()=>validateResearchProgress({...p,additionalArchiveBudgetResearch:{...x,...m}}));
 class Node{constructor(){this.textContent='';this.children=[];this.hidden=false;this.className='';}append(...nodes){this.children.push(...nodes);}replaceChildren(...nodes){this.children=[...nodes];}}
 const ids=new Map([...html.matchAll(/id="([^"]+)"/g)].map(m=>[m[1],new Node()]));const $=id=>{assert.ok(ids.has(id),id);return ids.get(id);},root={getElementById:$,createElement:()=>new Node()};
 renderResearchProgress(p,root);assert.equal($('paper-budget-research').hidden,false);assert.equal($('archive-method-budget-research').hidden,false);
 assert.match($('archive-method-budget-date').textContent,/06:06:22 UTC/);assert.equal($('archive-method-budget-summary').textContent,'16 archived journals · 1,069 observed origin requests · 28,116 modeled method CU');
 assert.match($('archive-method-budget-reads').textContent,/916 exact-hash view records · 804 distinct method\/parameter keys · 77 repeated across runs \(112 repeat occurrences, 2,576 nominal method CU\) · 0 conflicting keys/);
 assert.match($('archive-method-budget-limits').textContent,/not additive to other lanes or total account usage; excludes WSS\/account-wide traffic. Safe reuse not established: 0 actual requests and 0 actual CU saved/);assert.match($('archive-method-budget-limits').textContent,/No paid plan authorization/);
 assert.equal($('paper-budget-actual').textContent,'Unknown · not accessed');
 renderResearchProgress(older,root);assert.equal($('archive-method-budget-research').hidden,true);assert.equal($('archive-method-budget-summary').textContent,'');assert.equal($('paper-budget-research').hidden,false);
});

function wethDepthFixture(){return {asOfUtc:'2026-12-31T06:22:22.909Z',originReads:93,readCap:93,elapsedMs:75069,minObservedPaceMs:527,plannedHeads:2,completeHeads:2,marginalRows:8,marginalExcludedRows:4,marginalInconclusiveRows:4,withheldRows:0,tightenedRows:8,tightenedExcludedRows:6,tightenedInconclusiveRows:2,fiveThousandGrossExcludedRows:4,sizeDomainRawUnits:['10000000','5000000000'],allSizeExcludedDirections:2,aeroReserveWethRaw:'1593011130878944466313',aeroReserveUsdcRaw:'2617385252424',loanFeeBps:5,assumedGasReserveUsdcUnits:'50000',heads:[{blockNumber:'77512003',uniSqrtPriceX96:'3214688251168228629454310',uniTick:-202258,uniActiveLiquidityRaw:'3017483508766168607',survivingThousandAfterReserveUpperUsdcUnits:'571114'},{blockNumber:'77512004',uniSqrtPriceX96:'3215030356163104004209675',uniTick:-202256,uniActiveLiquidityRaw:'3017483508766168607',survivingThousandAfterReserveUpperUsdcUnits:'784203'}],actualAeroFeeUnknown:true,actualQuoteAttempted:false,actualConsumedInputVerified:false,loanAvailability:'unknown',actualExecutionGasUsdcUnits:null,currentVerified:false,candidateEligible:false,executable:false};}
test('WETH depth ceilings preserve marginal vs tightened denominators and positive upper bounds remain inconclusive',async()=>{
 const old=await progressFixture(),x=wethDepthFixture();
 const p={...old,wethDepthResearch:x};assert.equal(validateResearchProgress(p).wethDepthResearch.tightenedExcludedRows,6);
 for(const m of [{sizeDomainRawUnits:['10000000','5000000001']},{allSizeExcludedDirections:3},{originReads:94},{tightenedExcludedRows:7},{marginalRows:9},{actualAeroFeeUnknown:false},{actualQuoteAttempted:true},{actualConsumedInputVerified:true},{loanAvailability:'verified'},{actualExecutionGasUsdcUnits:'0'},{candidateEligible:true},{currentVerified:true},{executable:true}])assert.throws(()=>validateResearchProgress({...p,wethDepthResearch:{...x,...m}}));
 const bad=structuredClone(x);bad.heads[1].survivingThousandAfterReserveUpperUsdcUnits='-1';assert.throws(()=>validateResearchProgress({...p,wethDepthResearch:bad}));
 class Node{constructor(){this.textContent='';this.children=[];this.hidden=false;this.className='';}append(...nodes){this.children.push(...nodes);}replaceChildren(...nodes){this.children=[...nodes];}}
 const ids=new Map([...html.matchAll(/id="([^"]+)"/g)].map(m=>[m[1],new Node()]));const $=id=>{assert.ok(ids.has(id),id);return ids.get(id);},root={getElementById:$,createElement:()=>new Node()};
 renderResearchProgress(p,root);assert.equal($('recent-research').hidden,false);assert.equal($('weth-depth-research').hidden,false);
 assert.equal($('weth-depth-summary').textContent,'6 / 8 conditionally excluded after saturation ceiling · 2 inconclusive');
 assert.match($('weth-depth-reads').textContent,/93 \/ 93 origin reads · 2 \/ 2 historical heads · 75.069 s · min pace 527 ms/);
 assert.match($('weth-depth-ceilings').textContent,/4 \/ 8 marginal ceilings excluded · 4 inconclusive before tightening · 0 withheld. All 4 5,000 USDC rows gross-excluded.*2 directions excluded over the conditional 10\.00–5,000\.00 USDC domain; not an optimum or guarantee/);
 assert.match($('weth-depth-reserves').textContent,/1,593.011130878944466313 WETH \+ 2,617,385.252424 USDC/);
 assert.equal($('weth-depth-heads').children.length,2);assert.match($('weth-depth-heads').children[0].children[0].textContent,/77512003 · 1,000 USDC AERO→UNI conditional upper \+0.571114 USDC/);assert.match($('weth-depth-heads').children[1].children[0].textContent,/77512004 · 1,000 USDC AERO→UNI conditional upper \+0.784203 USDC/);assert.match($('weth-depth-heads').children[0].children[1].textContent,/not a quote or attainable return/);
 assert.match($('weth-depth-limits').textContent,/unknown actual Aero fee.*Positive ceilings are inconclusive, not profit/);
 renderResearchProgress(old,root);assert.equal($('weth-depth-research').hidden,true);assert.equal($('weth-depth-heads').children.length,0);
});

test('later WETH fee-only observations exclude the two exact contexts without replacing zero-fee bounds or implying execution',async()=>{
 const old=await progressFixture(),depth=wethDepthFixture(),x={asOfUtc:'2026-12-31T06:27:17.325Z',originReads:39,readCap:39,elapsedMs:33125,minObservedPaceMs:528,plannedContexts:2,observedContexts:2,observedFeeGetters:6,plannedPriorRows:8,priorConditionallyExcludedRows:6,contextConditionallyExcludedRows:2,contextConditionallyInconclusiveRows:0,nominalPrincipalUsdcUnits:'1000000000',observedBaseFeeBps:30,totalZeroSenderFeeBps:30,totalMetaquoterArgumentFeeBps:30,totalFeeMevBps:0,totalFeeToxic:false,loanFeeBps:5,assumedGasReserveUsdcUnits:'50000',heads:[{blockNumber:'77512003',priorZeroFeeAfterReserveUpperUsdcUnits:'571114',contextGrossUpperUsdcUnits:'-1881106',contextAfterReferenceFeeUpperUsdcUnits:'-2381106',contextAfterAssumedReserveUpperUsdcUnits:'-2431106'},{blockNumber:'77512004',priorZeroFeeAfterReserveUpperUsdcUnits:'784203',contextGrossUpperUsdcUnits:'-1668656',contextAfterReferenceFeeUpperUsdcUnits:'-2168656',contextAfterAssumedReserveUpperUsdcUnits:'-2218656'}],actualEffectiveExecutionFeeVerified:false,actualQuoteAttempted:false,actualConsumedInputVerified:false,loanAvailability:'unknown',actualExecutionGasUsdcUnits:null,currentVerified:false,candidateEligible:false,executable:false};
 const p={...old,wethDepthResearch:depth,wethDepthFeeResearch:x};assert.equal(validateResearchProgress(p).wethDepthFeeResearch.contextConditionallyExcludedRows,2);assert.throws(()=>validateResearchProgress({...old,wethDepthFeeResearch:x}));
 for(const m of [{originReads:40},{observedFeeGetters:5},{contextConditionallyExcludedRows:3},{totalFeeMevBps:1},{totalFeeToxic:true},{actualEffectiveExecutionFeeVerified:true},{actualQuoteAttempted:true},{actualConsumedInputVerified:true},{currentVerified:true},{executable:true}])assert.throws(()=>validateResearchProgress({...p,wethDepthFeeResearch:{...x,...m}}));
 const bad=structuredClone(x);bad.heads[0].priorZeroFeeAfterReserveUpperUsdcUnits='1';assert.throws(()=>validateResearchProgress({...p,wethDepthFeeResearch:bad}));
 class Node{constructor(){this.textContent='';this.children=[];this.hidden=false;this.className='';}append(...nodes){this.children.push(...nodes);}replaceChildren(...nodes){this.children=[...nodes];}}
 const ids=new Map([...html.matchAll(/id="([^"]+)"/g)].map(m=>[m[1],new Node()]));const $=id=>{assert.ok(ids.has(id),id);return ids.get(id);},root={getElementById:$,createElement:()=>new Node()};
 renderResearchProgress(p,root);assert.equal($('weth-depth-fee-research').hidden,false);assert.equal($('weth-depth-research').hidden,false);
 assert.match($('weth-depth-summary').textContent,/6 \/ 8 conditionally excluded after saturation ceiling · 2 inconclusive/);
 assert.match($('weth-depth-fee-summary').textContent,/6 prior exclusions \+ 2 new context-specific conditional exclusions · 0 inconclusive/);
 assert.match($('weth-depth-fee-reads').textContent,/39 \/ 39 origin reads · 2 \/ 2 contexts · 6 fee getters.*30 bps base \/ 30 bps zero-sender \/ 30 bps metaquoter-argument; MEV 0 bps, toxic false/);
 assert.equal($('weth-depth-fee-heads').children.length,2);assert.match($('weth-depth-fee-heads').children[0].children[1].textContent,/\+0.571114 USDC; later contextual gross upper −1.881106 USDC, after reference fee −2.381106 USDC, after assumed reserve −2.431106 USDC/);assert.match($('weth-depth-fee-heads').children[1].children[1].textContent,/\+0.784203 USDC; later contextual gross upper −1.668656 USDC, after reference fee −2.168656 USDC, after assumed reserve −2.218656 USDC/);
 assert.match($('weth-depth-fee-limits').textContent,/no amount-out quote, effective execution fee.*only to these exact heads, amount and fee contexts/);
 renderResearchProgress({...old,wethDepthResearch:depth},root);assert.equal($('weth-depth-fee-research').hidden,true);assert.equal($('weth-depth-fee-heads').children.length,0);assert.equal($('weth-depth-research').hidden,false);
});

test('later checkpoint 982 is separate and seven unavailable public reference checks are not silently passed',async()=>{
 const old=await progressFixture(),prior={sourceCommit:'ae00114ccecf28a24af70105008a0e7ad37ee0b6',sourceTree:'0dd34f252cd7f7bf88d4a7f7dcb061cd66698757',monitorTests:855,monitorFullSuiteTests:854,monitorFinalArchiveTests:1,localEvmTests:69,legacyTests:16,javascriptAndEvmTests:940,pythonTests:4,totalVerifiedChecks:944,syntaxFiles:378,boundaries:5,currentCandidateVerified:false,sourceStatus:'previous_independently_verified_engineering_checkpoint'},x={sourceCommit:'9d5b9f3345b763efb52416d107a9893cf8f2646f',sourceTree:'3fbe099fd93ece0a797d5f73cfc7653479793254',monitorTests:889,localEvmTests:69,legacyTests:16,javascriptAndEvmTests:974,pythonTests:8,totalVerifiedChecks:982,syntaxFiles:398,boundaries:5,optionalPublicReferenceTestsNotRegistered:7,registeredFailures:0,registeredSkips:0,currentCandidateVerified:false,sourceStatus:'later_verified_engineering_checkpoint'};
 const p={...old,verifiedCheckpointResearch:prior,laterVerifiedCheckpointResearch:x};assert.equal(validateResearchProgress(p).laterVerifiedCheckpointResearch.totalVerifiedChecks,982);
 assert.throws(()=>validateResearchProgress({...old,laterVerifiedCheckpointResearch:x}));
 for(const m of [{totalVerifiedChecks:989},{optionalPublicReferenceTestsNotRegistered:0},{registeredSkips:7},{registeredFailures:1},{currentCandidateVerified:true}])assert.throws(()=>validateResearchProgress({...p,laterVerifiedCheckpointResearch:{...x,...m}}));
 class Node{constructor(){this.textContent='';this.children=[];this.hidden=false;this.className='';}append(...nodes){this.children.push(...nodes);}replaceChildren(...nodes){this.children=[...nodes];}}
 const ids=new Map([...html.matchAll(/id="([^"]+)"/g)].map(m=>[m[1],new Node()]));const $=id=>{assert.ok(ids.has(id),id);return ids.get(id);},root={getElementById:$,createElement:()=>new Node()};
 renderResearchProgress(p,root);assert.equal($('verified-checkpoint-total').textContent,'944 passing combined checks');assert.equal($('later-checkpoint-total').textContent,'982 passing combined checks');assert.match($('later-checkpoint-breakdown').textContent,/974 JS \/ EVM checks \+ 8 Python checks/);assert.match($('later-checkpoint-scope').textContent,/7 prior optional public-reference tests unavailable\/not registered/);assert.equal($('progress-tests').textContent,String(old.testCounts.total));
 renderResearchProgress({...old,verifiedCheckpointResearch:prior},root);assert.equal($('later-checkpoint-research').hidden,true);assert.equal($('verified-checkpoint-research').hidden,false);
});
function stageCHoldingsFixture(){return {asOfUtc:'2026-12-31T06:50:09.369Z',blockNumber:'77486951',originReads:14,readCap:14,elapsedMs:12191,minObservedPaceMs:526,registrySlots:35,selectedPools:2,excludedZeroInRange:1,plannedHoldings:4,observedHoldings:4,priorRuntimeFingerprintMatches:6,linkedLibraryRuntimeBytes:18261,linkedLibraryFingerprintObserved:true,pools:[{pair:'USDC/EURC',spacing:1,holdings:[{symbol:'EURC',decimals:6,holdingRaw:'135038173235'},{symbol:'USDC',decimals:6,holdingRaw:'30694718856'}]},{pair:'USDC/USDbC',spacing:1,holdings:[{symbol:'USDC',decimals:6,holdingRaw:'4931148997'},{symbol:'USDbC',decimals:6,holdingRaw:'2995037218'}]}],excludedPair:'USDC/WETH',excludedInRangeLiquidityRaw:'0',sourceBytecodeEquivalence:false,swapSpendabilityVerified:false,usableLiquidityVerified:false,quoteAttempted:false,hookInvoked:false,effectiveFeeVerified:false,actualConsumedInputVerified:false,currentVerified:false,candidateEligible:false,executable:false};}
test('Aero spacing-1 holding screen renders four literal amounts and never implies usable depth, fees or zero balances in excluded pool',async()=>{
 const old=await priorRegistryFixture(),r=aeroRegistryFixture(),x=stageCHoldingsFixture();
 const p={...old,aeroRegistryResearch:r,aeroClHoldingsResearch:x};assert.equal(validateResearchProgress(p).aeroClHoldingsResearch.observedHoldings,4);assert.throws(()=>validateResearchProgress({...old,aeroClHoldingsResearch:x}));
 for(const m of [{originReads:15},{observedHoldings:5},{sourceBytecodeEquivalence:true},{swapSpendabilityVerified:true},{usableLiquidityVerified:true},{quoteAttempted:true},{hookInvoked:true},{effectiveFeeVerified:true},{actualConsumedInputVerified:true},{excludedInRangeLiquidityRaw:'1'},{currentVerified:true},{executable:true}])assert.throws(()=>validateResearchProgress({...p,aeroClHoldingsResearch:{...x,...m}}));
 class Node{constructor(){this.textContent='';this.children=[];this.hidden=false;this.className='';}append(...nodes){this.children.push(...nodes);}replaceChildren(...nodes){this.children=[...nodes];}}
 const ids=new Map([...html.matchAll(/id="([^"]+)"/g)].map(m=>[m[1],new Node()]));const $=id=>{assert.ok(ids.has(id),id);return ids.get(id);},root={getElementById:$,createElement:()=>new Node()};
 renderResearchProgress(p,root);assert.equal($('aero-stagec-research').hidden,false);assert.equal($('aero-stagec-summary').textContent,'4 / 4 literal token holdings observed · 2 selected CL pools');assert.match($('aero-stagec-reads').textContent,/14 \/ 14 origin reads · 12.191 s · min pace 526 ms.*18,261 bytes fingerprint observed.*zero in-range liquidity alone does not prove empty balances/);
 assert.equal($('aero-stagec-pools').children.length,2);assert.equal($('aero-stagec-pools').children[0].children[1].textContent,'135,038.173235 EURC + 30,694.718856 USDC');assert.equal($('aero-stagec-pools').children[1].children[1].textContent,'4,931.148997 USDC + 2,995.037218 USDbC');
 renderResearchProgress({...old,aeroRegistryResearch:r},root);assert.equal($('aero-stagec-research').hidden,true);assert.equal($('aero-stagec-pools').children.length,0);
});

function prospectiveWethFixture(){return {asOfUtc:'2026-12-31T06:55:33.887Z',rangeAsOfUtc:'2026-12-31T06:53:32.470Z',rangeOriginReads:42,rangeReadCap:47,rangeElapsedMs:31073,rangeMinObservedPaceMs:527,firstBlock:'77547743',lastBlock:'77548042',sampledBlocks:300,poolBlockCells:1200,returnedLogs:75,returnedSwaps:69,positiveEligibleEvents:1,negativeEligibleEvents:0,selectedVenue:'pancakeswap-v3',selectedFeePips:100,selectedSignedUsdcUnits:'1068295668',parentBlock:'77547769',eventBlock:'77547770',exactAnchorsReconciled:1,spotOriginReads:23,spotReadCap:23,spotElapsedMs:19142,spotMinObservedPaceMs:535,spotHeads:2,poolHeadObservations:8,aggregateChildReads:70,plannedRows:48,grossNonpositiveRows:46,referenceFeeNonpositiveRows:2,inconclusiveRows:0,withheldRows:0,loanFeeBps:5,assumedGasReserveUsdcUnits:'50000',loanAvailability:'unknown',actualExecutionGasUsdcUnits:null,heads:[{blockNumber:'77547769',bestTenGrossUpperUsdcUnits:'-1851',bestTenAfterReferenceFeeUpperUsdcUnits:'-6851',bestTenAfterReserveUpperUsdcUnits:'-56851',bestThousandGrossUpperUsdcUnits:'-185038',bestThousandAfterReferenceFeeUpperUsdcUnits:'-685038',bestThousandAfterReserveUpperUsdcUnits:'-735038'},{blockNumber:'77547770',bestTenGrossUpperUsdcUnits:'337',bestTenAfterReferenceFeeUpperUsdcUnits:'-4663',bestTenAfterReserveUpperUsdcUnits:'-54663',bestThousandGrossUpperUsdcUnits:'33797',bestThousandAfterReferenceFeeUpperUsdcUnits:'-466203',bestThousandAfterReserveUpperUsdcUnits:'-516203'}],actualQuoteAttempted:false,independentDirectGetterParityAtNewHeads:false,providerCompletenessProven:false,headerConsensusIndependentlyVerified:false,transactionBoundaryStateVerified:false,currentVerified:false,candidateEligible:false,executable:false};}
test('fresh prospective WETH range and spot-only ceilings stay separate from prior flow results and make flow non-profit explicit',async()=>{
 const old=await progressFixture(),x=prospectiveWethFixture();
 const p={...old,prospectiveWethResearch:x};assert.equal(validateResearchProgress(p).prospectiveWethResearch.plannedRows,48);
 for(const m of [{sampledBlocks:301},{poolBlockCells:1201},{rangeOriginReads:48},{returnedSwaps:76},{selectedSignedUsdcUnits:'-1068295668'},{eventBlock:'77547771'},{spotOriginReads:24},{grossNonpositiveRows:45},{referenceFeeNonpositiveRows:3},{actualQuoteAttempted:true},{independentDirectGetterParityAtNewHeads:true},{actualExecutionGasUsdcUnits:'0'},{providerCompletenessProven:true},{headerConsensusIndependentlyVerified:true},{transactionBoundaryStateVerified:true},{currentVerified:true},{candidateEligible:true},{executable:true}])assert.throws(()=>validateResearchProgress({...p,prospectiveWethResearch:{...x,...m}}));
 class Node{constructor(){this.textContent='';this.children=[];this.hidden=false;this.className='';}append(...nodes){this.children.push(...nodes);}replaceChildren(...nodes){this.children=[...nodes];}}
 const ids=new Map([...html.matchAll(/id="([^"]+)"/g)].map(m=>[m[1],new Node()]));const $=id=>{assert.ok(ids.has(id),id);return ids.get(id);},root={getElementById:$,createElement:()=>new Node()};
 renderResearchProgress(p,root);assert.equal($('recent-research').hidden,false);assert.equal($('prospective-weth-research').hidden,false);assert.equal($('flow-screen-research').hidden,true);
 assert.match($('prospective-weth-date').textContent,/06:53:32 UTC; spot finish .*06:55:33 UTC/);
 assert.equal($('prospective-weth-summary').textContent,'48 conditional rows · 46 gross nonpositive · 2 further nonpositive after reference fee · 0 inconclusive');
 assert.match($('prospective-weth-range').textContent,/42 \/ 47 origin reads · 300 blocks \(77547743–77548042\) · 1,200 pool\/block cells · 75 returned logs, 69 swaps/);
 assert.match($('prospective-weth-event').textContent,/1 positive eligible event, 0 negative eligible retained. Selected pancakeswap-v3 100 pip · \+1,068.295668 USDC signed USDC flow \(not profit\)/);
 assert.match($('prospective-weth-spot').textContent,/23 \/ 23 spot-only reads · 2 exact heads · 8 pool\/head observations · 70 aggregate child getters · 19.142 s · min pace 535 ms/);
 assert.equal($('prospective-weth-heads').children.length,2);assert.match($('prospective-weth-heads').children[1].children[1].textContent,/\+0.000337 \/ −0.004663 \/ −0.054663 USDC/);assert.match($('prospective-weth-heads').children[1].children[2].textContent,/\+0.033797 \/ −0.466203 \/ −0.516203 USDC/);
 assert.match($('prospective-weth-limits').textContent,/No direct quotes, borrowing availability, current market or execution result/);
 renderResearchProgress(old,root);assert.equal($('prospective-weth-research').hidden,true);assert.equal($('prospective-weth-event').textContent,'');
});

test('Stage C configuration preserves literal holdings and forbids zero-cache fee or full source proof',async()=>{
 const old=await priorRegistryFixture(),r=aeroRegistryFixture(),h=stageCHoldingsFixture(),x={asOfUtc:'2026-12-31T06:57:16.775Z',blockNumber:'77486951',originReads:17,readCap:17,elapsedMs:13622,minObservedPaceMs:525,selectedPools:2,plannedGetters:11,observedGetters:11,sourceRuntimeMatches:4,runtimeRechecks:3,defaultScalingFactorRaw:'0',defaultFeeCapRawPips:'50000',secondsAgo:120,recordCallGasLimit:250000,mevTaxModulePointerObserved:true,clPoolTapePointerObserved:true,pointerInvocations:0,pools:[{pair:'USDC/EURC',baseFeeRawPips:'60',feeCapRawPips:'500',scalingFactorRaw:'1900000',initialFeeEnabled:false,initialFeeRawPips:'0',storedBlockFeeRawPips:'0'},{pair:'USDC/USDbC',baseFeeRawPips:'53',feeCapRawPips:'200',scalingFactorRaw:'1400000',initialFeeEnabled:false,initialFeeRawPips:'0',storedBlockFeeRawPips:'0'}],sourceBytecodeEquivalence:false,independentCompilerRebuild:false,zeroCacheIsEffectiveFee:false,quoteAttempted:false,hookDispatchInvoked:false,effectiveFeeVerified:false,actualConsumedInputVerified:false,currentVerified:false,candidateEligible:false,executable:false};
 const p={...old,aeroRegistryResearch:r,aeroClHoldingsResearch:h,aeroClConfigResearch:x};assert.equal(validateResearchProgress(p).aeroClConfigResearch.observedGetters,11);
 assert.throws(()=>validateResearchProgress({...old,aeroRegistryResearch:r,aeroClConfigResearch:x}));
 for(const m of [{originReads:18},{observedGetters:12},{pointerInvocations:1},{zeroCacheIsEffectiveFee:true},{sourceBytecodeEquivalence:true},{independentCompilerRebuild:true},{effectiveFeeVerified:true},{hookDispatchInvoked:true},{quoteAttempted:true},{actualConsumedInputVerified:true},{currentVerified:true},{executable:true}])assert.throws(()=>validateResearchProgress({...p,aeroClConfigResearch:{...x,...m}}));
 class Node{constructor(){this.textContent='';this.children=[];this.hidden=false;this.className='';}append(...nodes){this.children.push(...nodes);}replaceChildren(...nodes){this.children=[...nodes];}}
 const ids=new Map([...html.matchAll(/id="([^"]+)"/g)].map(m=>[m[1],new Node()]));const $=id=>{assert.ok(ids.has(id),id);return ids.get(id);},root={getElementById:$,createElement:()=>new Node()};
 renderResearchProgress(p,root);assert.equal($('aero-stagec-config-research').hidden,false);assert.equal($('aero-stagec-research').hidden,false);
 assert.equal($('aero-stagec-config-summary').textContent,'11 / 11 raw configuration getters · 2 pools');assert.match($('aero-stagec-config-reads').textContent,/17 \/ 17 origin reads · 13.622 s · min pace 525 ms. 4 public verifier stored-byte matches.*3 runtime rechecks/);
 assert.equal($('aero-stagec-config-pools').children.length,2);assert.match($('aero-stagec-config-pools').children[0].children[1].textContent,/Base 60 pips · cap 500 pips · scale 1900000 · initial disabled \(raw 0\) · block-fee cache 0 raw pips. Not applied fees/);
 assert.match($('aero-stagec-config-pools').children[1].children[1].textContent,/Base 53 pips · cap 200 pips · scale 1400000/);assert.match($('aero-stagec-config-limits').textContent,/MEV\/tape pointers observed; 0 invocations. Zero cache does not mean zero fee/);
 renderResearchProgress({...old,aeroRegistryResearch:r,aeroClHoldingsResearch:h},root);assert.equal($('aero-stagec-config-research').hidden,true);assert.equal($('aero-stagec-research').hidden,false);
});

test('first boundary envelope preserves quote archive denominators and conditional assumptions',async()=>{
 const old=await progressFixture(),w=prospectiveWethFixture(),x={asOfUtc:'2026-12-31T07:02:00Z',historicalPlannedRows:304,historicalActualRows:288,historicalUnavailableRows:16,historicalRouteViolations:0,historicalUniqueLegs:341,historicalLegViolations:0,freshRows:48,freshGrossNonpositiveRows:47,allSizeConditionalExcludedRows:48,bestGrossUpperUsdcUnits:'244',eventThousandGrossUpperUsdcUnits:'-91575',eventThousandAfterAssumedReserveUpperUsdcUnits:'-141575',assumedReserveUsdcUnits:'50000',actualQuoteAttempted:false,currentVerified:false,executable:false};
 const p={...old,prospectiveWethResearch:w,firstBoundaryResearch:x};assert.equal(validateResearchProgress(p).firstBoundaryResearch.freshRows,48);
 for(const m of [{historicalActualRows:289},{historicalLegViolations:1},{freshGrossNonpositiveRows:48},{allSizeConditionalExcludedRows:49},{actualQuoteAttempted:true},{executable:true}])assert.throws(()=>validateResearchProgress({...p,firstBoundaryResearch:{...x,...m}}));
 class Node{constructor(){this.textContent='';this.children=[];this.hidden=false;this.className='';}append(...nodes){this.children.push(...nodes);}replaceChildren(...nodes){this.children=[...nodes];}}
 const ids=new Map([...html.matchAll(/id="([^"]+)"/g)].map(m=>[m[1],new Node()]));const $=id=>{assert.ok(ids.has(id),id);return ids.get(id);},root={getElementById:$,createElement:()=>new Node()};
 renderResearchProgress(p,root);assert.equal($('prospective-tick-envelope-research').hidden,false);assert.match($('prospective-tick-envelope-summary').textContent,/47 \/ 48 fresh gross nonpositive · 48 \/ 48 conditionally excluded/);
 assert.match($('prospective-tick-envelope-validation').textContent,/288 actual historical routes of 304 retained · 16 unavailable; 341 unique observed legs/);
 assert.match($('prospective-tick-envelope-bounds').textContent,/\+0.000244 USDC; event 1,000 USDC gross upper −0.091575 USDC and after assumed reserve −0.141575 USDC/);assert.match($('prospective-tick-envelope-limits').textContent,/zero modeled funding fee and assumed 0.05 USDC reserve, not actual quote/);
 renderResearchProgress({...old,prospectiveWethResearch:w},root);assert.equal($('prospective-tick-envelope-research').hidden,true);
});

test('1039 prior verified engineering checkpoint remains separate from 982 and earlier counts',async()=>{
 const old=await progressFixture(),prior={sourceCommit:'ae00114ccecf28a24af70105008a0e7ad37ee0b6',sourceTree:'0dd34f252cd7f7bf88d4a7f7dcb061cd66698757',monitorTests:855,monitorFullSuiteTests:854,monitorFinalArchiveTests:1,localEvmTests:69,legacyTests:16,javascriptAndEvmTests:940,pythonTests:4,totalVerifiedChecks:944,syntaxFiles:378,boundaries:5,currentCandidateVerified:false,sourceStatus:'previous_independently_verified_engineering_checkpoint'},later={sourceCommit:'9d5b9f3345b763efb52416d107a9893cf8f2646f',sourceTree:'3fbe099fd93ece0a797d5f73cfc7653479793254',monitorTests:889,localEvmTests:69,legacyTests:16,javascriptAndEvmTests:974,pythonTests:8,totalVerifiedChecks:982,syntaxFiles:398,boundaries:5,optionalPublicReferenceTestsNotRegistered:7,registeredFailures:0,registeredSkips:0,currentCandidateVerified:false,sourceStatus:'later_verified_engineering_checkpoint'},x={sourceCommit:'a74d63fb27fbc23d0acf655eb562089a8a827314',sourceTree:'8b8227ed5e627db94879b6be3ed4d4c878128b25',monitorTests:946,localEvmTests:69,legacyTests:16,javascriptAndEvmTests:1031,pythonTests:8,totalVerifiedChecks:1039,syntaxFiles:425,boundaries:5,optionalPublicReferenceTestsNotRegistered:7,registeredFailures:0,registeredSkips:0,currentCandidateVerified:false,sourceStatus:'latest_previous_verified_engineering_checkpoint'};
 const p={...old,verifiedCheckpointResearch:prior,laterVerifiedCheckpointResearch:later,latestVerifiedCheckpointResearch:x};assert.equal(validateResearchProgress(p).latestVerifiedCheckpointResearch.totalVerifiedChecks,1039);
 for(const m of [{totalVerifiedChecks:1046},{optionalPublicReferenceTestsNotRegistered:0},{registeredSkips:7},{registeredFailures:1},{currentCandidateVerified:true}])assert.throws(()=>validateResearchProgress({...p,latestVerifiedCheckpointResearch:{...x,...m}}));
 class Node{constructor(){this.textContent='';this.children=[];this.hidden=false;this.className='';}append(...nodes){this.children.push(...nodes);}replaceChildren(...nodes){this.children=[...nodes];}}
 const ids=new Map([...html.matchAll(/id="([^"]+)"/g)].map(m=>[m[1],new Node()]));const $=id=>{assert.ok(ids.has(id),id);return ids.get(id);},root={getElementById:$,createElement:()=>new Node()};
 renderResearchProgress(p,root);assert.equal($('verified-1039-total').textContent,'1,039 passing combined checks');assert.equal($('verified-checkpoint-total').textContent,'944 passing combined checks');assert.equal($('later-checkpoint-total').textContent,'982 passing combined checks');assert.match($('verified-1039-breakdown').textContent,/1,031 JS \/ EVM checks \+ 8 Python/);assert.match($('verified-1039-scope').textContent,/7 optional public-reference checks unavailable\/not registered/);
 renderResearchProgress(old,root);assert.equal($('verified-1039-research').hidden,true);
});

function stableActivityFixture(){
 const pools=[['USDC/EURC','aero-new-cl',null],['USDC/USDbC','aero-new-cl',null],['USDC/EURC','uniswap-v3',100],['USDC/EURC','uniswap-v3',500],['USDC/EURC','pancakeswap-v3',100],['USDC/EURC','pancakeswap-v3',500],['USDC/USDbC','uniswap-v3',100],['USDC/USDbC','pancakeswap-v3',100]];
 return {asOfUtc:'2026-12-31T07:24:08.954Z',originReads:107,readCap:117,elapsedMs:67557,minObservedPaceMs:527,completed:true,status:'observed_historical_range_flow_only',failure:null,firstBlock:'77556034',lastBlock:'77557033',plannedBlocks:1000,plannedPoolBlockCells:8000,rawRetainedRangeBlocks:1000,sampledBlocks:1000,poolBlockCells:8000,returnedLogs:0,returnedSwaps:0,selectedPools:0,exactAnchorsReconciled:0,perPool:pools.map(([pair,venue,feePips],i)=>({pair,venue,role:i<2?'new_cl_sample':'ordinary_context_only',feePips,tickSpacing:i<2?1:null,returnedLogs:0,returnedSwaps:0,unclassifiedSwaps:0,positiveNativeUsdc:0,negativeNativeUsdc:0,zeroNativeUsdc:0,selectedSignedUsdcUnits:null,eventBlock:null,parentBlock:null})),currentRuntimeIdentityVerified:false,providerCompletenessProven:false,headerConsensusIndependentlyVerified:false,transactionBoundaryStateVerified:false,exactQuoteAttempted:false,currentVerified:false,candidateEligible:false,executable:false};
}
test('stable activity complete zero-return archive stays bounded and per-pool activity is explicit',async()=>{
 const old=await progressFixture(),x=stableActivityFixture(),p={...old,stableClEventResearch:x};assert.equal(validateResearchProgress(p).stableClEventResearch.returnedSwaps,0);
 for(const m of [{originReads:118},{sampledBlocks:999},{poolBlockCells:7999},{selectedPools:1},{returnedLogs:1},{providerCompletenessProven:true},{currentRuntimeIdentityVerified:true},{exactQuoteAttempted:true},{currentVerified:true},{executable:true}])assert.throws(()=>validateResearchProgress({...p,stableClEventResearch:{...x,...m}}));
 const bad=structuredClone(x);bad.perPool[3].pair='USDC/USDbC';assert.throws(()=>validateResearchProgress({...p,stableClEventResearch:bad}));
 class Node{constructor(){this.textContent='';this.children=[];this.hidden=false;this.className='';}append(...nodes){this.children.push(...nodes);}replaceChildren(...nodes){this.children=[...nodes];}}
 const ids=new Map([...html.matchAll(/id="([^"]+)"/g)].map(m=>[m[1],new Node()]));const $=id=>{assert.ok(ids.has(id),id);return ids.get(id);},root={getElementById:$,createElement:()=>new Node()};
 renderResearchProgress(p,root);assert.equal($('stable-activity-research').hidden,false);assert.equal($('stable-activity-summary').textContent,'1,000 historical blocks · 8,000 observed pool/block cells · 0 returned swaps');
 assert.match($('stable-activity-reads').textContent,/107 \/ 117 origin reads · 67.557 s · min pace 527 ms.*77556034–77557033 · 0 returned logs, 0 swaps/);
 assert.match($('stable-activity-selection').textContent,/0 new CL pools with selected nonzero signed native USDC event · 0 exact anchor reconciliations/);
 assert.equal($('stable-activity-pools').children.length,8);assert.match($('stable-activity-pools').children[0].children[0].textContent,/USDC\/EURC · aero-new-cl spacing 1 · new CL scope/);assert.match($('stable-activity-pools').children[7].children[0].textContent,/ordinary context only/);
 assert.match($('stable-activity-limits').textContent,/zero returned logs do not prove no market activity/);
 renderResearchProgress(old,root);assert.equal($('stable-activity-research').hidden,true);assert.equal($('stable-activity-pools').children.length,0);
});
test('partial stable activity archive never substitutes zero for unknown reconciled logs or swaps',async()=>{
 const old=await progressFixture(),x={...stableActivityFixture(),completed:false,status:'partial_or_unavailable',failure:{id:1,role:'chain',reason:'fixture unavailable'},originReads:1,elapsedMs:700,minObservedPaceMs:null,firstBlock:null,lastBlock:null,rawRetainedRangeBlocks:0,sampledBlocks:0,poolBlockCells:0,returnedLogs:null,returnedSwaps:null,perPool:null};
 const p={...old,stableClEventResearch:x};assert.equal(validateResearchProgress(p).stableClEventResearch.returnedSwaps,null);
 assert.throws(()=>validateResearchProgress({...p,stableClEventResearch:{...x,returnedSwaps:0}}));
 class Node{constructor(){this.textContent='';this.children=[];this.hidden=false;this.className='';}append(...nodes){this.children.push(...nodes);}replaceChildren(...nodes){this.children=[...nodes];}}
 const ids=new Map([...html.matchAll(/id="([^"]+)"/g)].map(m=>[m[1],new Node()]));const $=id=>{assert.ok(ids.has(id),id);return ids.get(id);},root={getElementById:$,createElement:()=>new Node()};
 renderResearchProgress(p,root);assert.match($('stable-activity-summary').textContent,/Partial or unavailable.*unreconciled results unknown/);assert.match($('stable-activity-reads').textContent,/min pace unknown.*block window unknown · returned log\/swap counts unknown/);assert.equal($('stable-activity-pools').children.length,0);assert.match($('stable-activity-limits').textContent,/Stopped: fixture unavailable/);
});

function v4IdentityFixture(){
 const rows=[
  ['WETH/USDC 100/1','0xf97566d3f65c048c9fa568ac3346c7970fd8030e62eeb5c0bdf409fe17c7c511',100],
  ['WETH/USDC 500/10','0x90333bb05c258fe0dddb2840ef66f1a05165aa7dac6815d24e807cc6ebd943a0',500],
  ['USDC/cbBTC 100/1','0x4ca7dd5d68319a4b73b14d821d8ebd621c1c5cf6b2d40016d3e37240aa954fd2',100],
  ['USDC/cbBTC 500/10','0x12d76c5c8ec8edffd3c143995b0aa43fe44a6d71eb9113796272909e54b8e078',500]
 ].map(([name,poolId,fee],i)=>({name,poolId,status:'parity_state_observation',
  activeLiquidity:i===0?'12345678901234567890':'0',sqrtPriceX96:i===0?'79228162514264337593543950336':'0',
  lpFeePips:i===0?fee:0,protocolFeeZeroForOnePips:i===0?17:0,protocolFeeOneForZeroPips:i===0?29:0}));
 return {asOfUtc:'2026-12-31T07:54:00.000Z',status:'historical_identity_observed',blockNumber:'77557043',
  blockHash:'0x8801b211284942d2ee062b248a0f1716bf39afa4d5279b0d5f75a69829e13fc1',originReads:28,originReadCap:28,
  canonicalRecheckMatched:true,managerRuntimeMatchesVerifier:true,stateViewRuntimeMatchesVerifier:true,rows,failureReason:null,
  sourceBytecodeEquivalence:false,initializationEventVerified:false,quoteAttempted:false,currentVerified:false,candidateEligible:false,executable:false};
}
function v4RenderHarness(){
 class Node{constructor(){this.textContent='';this.children=[];this.hidden=false;this.className='';}append(...nodes){this.children.push(...nodes);}replaceChildren(...nodes){this.children=[...nodes];}}
 const ids=new Map([...html.matchAll(/id="([^"]+)"/g)].map(m=>[m[1],new Node()]));
 const $=id=>{assert.ok(ids.has(id),id);return ids.get(id);};
 return {$,root:{getElementById:$,createElement:()=>new Node()}};
}
test('fixed V4 identity fixture renders exact four keys and raw historical state, never profit or depth proof',async()=>{
 const old=await progressFixture(),x=v4IdentityFixture(),p={...old,v4IdentityResearch:x};
 assert.equal(validateResearchProgress(p).v4IdentityResearch.rows[0].activeLiquidity,'12345678901234567890');
 const {$,root}=v4RenderHarness();renderResearchProgress(p,root);
 assert.equal($('v4-identity-research').hidden,false);assert.equal($('recent-research').hidden,false);
 assert.match($('v4-identity-summary').textContent,/4 fixed keys · 1 nonzero state observations · 3 zero state observations/);
 assert.match($('v4-identity-reads').textContent,/28 \/ 28 origin reads · historical block 77557043 · before\/after header matched/);
 assert.match($('v4-identity-runtime').textContent,/manager runtime: matched verifier archive.*StateView runtime: matched verifier archive/);
 assert.equal($('v4-identity-block').textContent,x.blockHash);
 const list=$('v4-identity-rows').children;assert.equal(list.length,4);
 assert.match(list[0].children[1].textContent,/0xf97566d3f65c048c9fa568ac3346c7970fd8030e62eeb5c0bdf409fe17c7c511/);
 assert.match(list[0].children[2].textContent,/usable depth unknown · raw active liquidity 12345678901234567890/);
 assert.match(list[0].children[3].textContent,/LP fee 100 pips · directional protocol fees 17 \/ 29 pips/);
 assert.match(list[1].children[2].textContent,/Zero storage\/view state; registration unknown/);
 assert.match($('v4-identity-limits').textContent,/Zero state is not proof of no pool; nonzero state and raw liquidity are not usable depth/);
 assert.match($('v4-identity-limits').textContent,/No initialization event, current verification, executable quote or profit verified/);
 $('v4-identity-details').open=true;renderResearchProgress(old,root);
 assert.equal($('v4-identity-research').hidden,true);assert.equal($('v4-identity-details').open,false);
 assert.equal($('v4-identity-rows').children.length,0);assert.equal($('v4-identity-summary').textContent,'');
});
test('partial fixed V4 identity fixture withholds unreconciled numerics and preserves absent runtime',async()=>{
 const old=await progressFixture(),x=v4IdentityFixture();Object.assign(x,{status:'partial_or_unavailable',originReads:13,canonicalRecheckMatched:false,failureReason:'http_429'});
 x.rows=x.rows.map((r,i)=>({...r,status:i===0?'withheld_no_final_header':'not_attempted',activeLiquidity:null,sqrtPriceX96:null,lpFeePips:null,protocolFeeZeroForOnePips:null,protocolFeeOneForZeroPips:null}));
 const p={...old,v4IdentityResearch:x},{$,root}=v4RenderHarness();validateResearchProgress(p);renderResearchProgress(p,root);
 assert.match($('v4-identity-summary').textContent,/all unreconciled pool state withheld/);
 assert.match($('v4-identity-reads').textContent,/13 \/ 28.*final header not reconciled/);
 assert.match($('v4-identity-rows').children[0].children[2].textContent,/Partial data withheld/);
 assert.match($('v4-identity-rows').children[1].children[2].textContent,/Not attempted. State unavailable/);
 assert.match($('v4-identity-limits').textContent,/Stopped: http_429/);
 const early={...x,originReads:3,managerRuntimeMatchesVerifier:false,stateViewRuntimeMatchesVerifier:null,failureReason:'public_verifier_runtime_mismatch',rows:x.rows.map(r=>({...r,status:'not_attempted'}))};
 renderResearchProgress({...old,v4IdentityResearch:early},root);assert.match($('v4-identity-runtime').textContent,/did not match verifier archive.*StateView runtime: unavailable/);
 for(const update of [{canonicalRecheckMatched:true},{failureReason:null},{originReads:3},{status:'historical_identity_observed'}])assert.throws(()=>validateResearchProgress({...old,v4IdentityResearch:{...x,...update}}));
 for(const r of [{activeLiquidity:'0'},{status:'parity_state_observation'},{status:'withheld_no_final_header'}]){
  const bad=structuredClone(x);Object.assign(bad.rows[1],r);assert.throws(()=>validateResearchProgress({...old,v4IdentityResearch:bad}));
 }
});
test('V4 fixed-key lane rejects altered counts, anchor, runtime, key, state width and eligibility flags',async()=>{
 const old=await progressFixture(),x=v4IdentityFixture();
 for(const m of [{originReads:27},{originReadCap:29},{blockNumber:'77557044'},
  {blockHash:'0x'+'ff'.repeat(32)},{canonicalRecheckMatched:false},{managerRuntimeMatchesVerifier:false},{stateViewRuntimeMatchesVerifier:null},
  {sourceBytecodeEquivalence:true},{initializationEventVerified:true},{quoteAttempted:true},{currentVerified:true},{candidateEligible:true},{executable:true}])
  assert.throws(()=>validateResearchProgress({...old,v4IdentityResearch:{...x,...m}}));
 for(const [index,m] of [[0,{name:'unapproved key'}],[1,{poolId:x.rows[0].poolId}],[0,{activeLiquidity:(1n<<128n).toString()}],
  [0,{activeLiquidity:'-0'}],[0,{sqrtPriceX96:'4295128738'}],[0,{lpFeePips:500}],[0,{protocolFeeOneForZeroPips:1001}],
  [1,{activeLiquidity:'1'}],[1,{lpFeePips:500}],[0,{status:'not_attempted'}]]){
  const bad=structuredClone(x);Object.assign(bad.rows[index],m);assert.throws(()=>validateResearchProgress({...old,v4IdentityResearch:bad}));
 }
});

// Synthetic UI-only fixtures: values below are deliberately invented and do
// not represent the later historical archive or market observations.
const finiteNumericKeys=['firstOutputUnits','secondOutputUnits','grossDeltaUnits','illustrativeLoanFeeUnits','illustrativeAfterCostsDeltaUnits','illustrativeZeroLoanFeeAfterReserveDeltaUnits','firstSimulatedGasUnits','secondSimulatedGasUnits'];
function v4FiniteFixture(){
 const a='0x4ca7dd5d68319a4b73b14d821d8ebd621c1c5cf6b2d40016d3e37240aa954fd2',b='0x12d76c5c8ec8edffd3c143995b0aa43fe44a6d71eb9113796272909e54b8e078';
 const rows=['10000','100000','1000000','10000000','12500000','20000000','50000000','100000000'].flatMap(principalUnits=>[
  {rowId:principalUnits+':500-100',principalUnits,order:[b,a]},
  {rowId:principalUnits+':100-500',principalUnits,order:[a,b]}
 ]).map((r,i)=>{
  const principal=BigInt(r.principalUnits),gross=i===0?100n:i===2?51000n:-1n,fee=(principal*5n+9999n)/10000n;
  return {...r,status:'historical_two_leg_nominal_outputs',firstOutputUnits:'100',secondOutputUnits:String(principal+gross),grossDeltaUnits:String(gross),illustrativeLoanFeeUnits:String(fee),illustrativeAfterCostsDeltaUnits:String(gross-fee-50000n),illustrativeZeroLoanFeeAfterReserveDeltaUnits:String(gross-50000n),firstSimulatedGasUnits:'12345',secondSimulatedGasUnits:'23456'};
 });
 Object.assign(rows[1],{status:'first_leg_unavailable',...Object.fromEntries(finiteNumericKeys.map(k=>[k,null]))});
 Object.assign(rows[3],{status:'second_leg_unavailable',...Object.fromEntries(finiteNumericKeys.filter(k=>!['firstOutputUnits','firstSimulatedGasUnits'].includes(k)).map(k=>[k,null]))});
 return {asOfUtc:'2026-12-31T08:36:00.000Z',status:'historical_v4_simulation_observed',blockNumber:'77557043',blockHash:'0x8801b211284942d2ee062b248a0f1716bf39afa4d5279b0d5f75a69829e13fc1',identityComplete:true,canonicalRecheckMatched:true,originReads:37,originReadCap:38,quoteReads:31,plannedRows:16,completeRows:14,unavailableRows:2,notObservedRows:0,positiveGrossRows:2,positiveAfterCostsRows:1,rows,failureReason:null,sourceBytecodeEquivalence:false,independentlyVerifiedInitialized:false,tokenBehaviorVerified:false,settledInputVerified:false,realExecutionFeesVerified:false,loanAvailabilityVerified:false,currentVerified:false,candidateEligible:false,executable:false};
}
test('synthetic V4 finite-size fixture renders all sixteen fixed rows and exact illustrative costs, never atomic profit',async()=>{
 const old=await progressFixture(),x=v4FiniteFixture(),p={...old,v4FiniteSizeResearch:x},{$,root}=v4RenderHarness();
 assert.equal(validateResearchProgress(p).v4FiniteSizeResearch.rows[2].illustrativeAfterCostsDeltaUnits,'950');
 renderResearchProgress(p,root);
 assert.equal($('v4-finite-research').hidden,false);assert.equal($('recent-research').hidden,false);
 assert.match($('v4-finite-summary').textContent,/14 \/ 16 two-leg simulated rows · 2 unavailable/);
 assert.match($('v4-finite-reads').textContent,/37 \/ 38 origin reads · 31 simulated quote calls.*before\/after header matched/);
 assert.match($('v4-finite-results').textContent,/2 positive nominal gross · 1 positive under illustrative costs. Not verified profit/);
 assert.equal($('v4-finite-block').textContent,x.blockHash);
 const list=$('v4-finite-rows').children;assert.equal(list.length,16);
 assert.match(list[0].children[0].textContent,/0.01 USDC · 500\/10 → 100\/1 · USDC → cbBTC → USDC/);
 assert.match(list[0].children[1].textContent,/0.000001 cbBTC · closing output 0.0101 USDC/);
 assert.match(list[0].children[2].textContent,/Nominal gross \+0.0001 USDC.*fee 0.000005 USDC.*−0.049905 USDC/);
 assert.match(list[0].children[3].textContent,/Zero-loan-fee sensitivity.*−0.0499 USDC.*12345 \/ 23456 units/);
 assert.match(list[1].children[1].textContent,/First simulated leg unavailable; second not dispatched/);
 assert.match(list[3].children[1].textContent,/Second simulated leg unavailable; gross and costs unknown/);
 assert.match($('v4-finite-limits').textContent,/two separate reverted historical model calls, not an atomic or settled swap/);
 assert.match($('v4-finite-limits').textContent,/5 bps rounded up; assumed 0.05 USDC reserve/);
 assert.match($('v4-finite-limits').textContent,/no loan availability, initialization event, token behavior, settlement, current quote, executable route or actual profit verified/);
 $('v4-finite-details').open=true;const without={...old};delete without.v4FiniteSizeResearch;renderResearchProgress(without,root);
 assert.equal($('v4-finite-research').hidden,true);assert.equal($('v4-finite-details').open,false);
 assert.equal($('v4-finite-rows').children.length,0);assert.equal($('v4-finite-results').textContent,'');
});
test('synthetic V4 partial finite-size fixture withholds all unreconciled figures and keeps unattempted rows',async()=>{
 const old=await progressFixture(),x=v4FiniteFixture();
 Object.assign(x,{status:'partial_or_unavailable',canonicalRecheckMatched:false,originReads:8,quoteReads:3,completeRows:0,unavailableRows:2,notObservedRows:14,positiveGrossRows:null,positiveAfterCostsRows:null,failureReason:'provider_rpc_error'});
 x.rows=x.rows.map((r,i)=>({...r,status:i<2?'withheld_no_final_header':'not_observed',...Object.fromEntries(finiteNumericKeys.map(k=>[k,null]))}));
 const p={...old,v4FiniteSizeResearch:x},{$,root}=v4RenderHarness();validateResearchProgress(p);renderResearchProgress(p,root);
 assert.match($('v4-finite-summary').textContent,/2 attempted rows withheld · 14 not observed/);
 assert.match($('v4-finite-results').textContent,/counts unknown \(not zero\)/);
 assert.match($('v4-finite-reads').textContent,/final header not reconciled/);
 assert.match($('v4-finite-rows').children[0].children[1].textContent,/Attempted row withheld/);
 assert.match($('v4-finite-rows').children[2].children[1].textContent,/Not observed; no numeric result/);
 assert.match($('v4-finite-limits').textContent,/Stopped: provider_rpc_error/);
 for(const m of [{positiveGrossRows:0},{positiveAfterCostsRows:0},{quoteReads:5},{unavailableRows:3},{canonicalRecheckMatched:true},{failureReason:null},{identityComplete:false}]){
  assert.throws(()=>validateResearchProgress({...old,v4FiniteSizeResearch:{...x,...m}}));
 }
 for(const [index,m] of [[0,{firstOutputUnits:'0'}],[1,{grossDeltaUnits:'1'}],[0,{status:'not_observed'}],[2,{status:'withheld_no_final_header'}]]){
  const bad=structuredClone(x);Object.assign(bad.rows[index],m);assert.throws(()=>validateResearchProgress({...old,v4FiniteSizeResearch:bad}));
 }
 const early={...x,identityComplete:false,originReads:3,quoteReads:0,unavailableRows:0,notObservedRows:16,rows:x.rows.map(r=>({...r,status:'not_observed'})),failureReason:'runtime_mismatch'};
 renderResearchProgress({...old,v4FiniteSizeResearch:early},root);assert.match($('v4-finite-reads').textContent,/Quoter identity gate incomplete/);
});
test('V4 finite-size UI rejects out-of-order rows, invalid output/cost arithmetic, bad denominators and promotion flags',async()=>{
 const old=await progressFixture(),x=v4FiniteFixture();
 for(const m of [{originReads:36},{originReadCap:39},{quoteReads:30},{plannedRows:15},{completeRows:13},{positiveGrossRows:0},{positiveAfterCostsRows:0},{blockNumber:'77557044'},{blockHash:'0x'+'ff'.repeat(32)},{identityComplete:false},{canonicalRecheckMatched:false},{failureReason:'bogus'},{sourceBytecodeEquivalence:true},{independentlyVerifiedInitialized:true},{tokenBehaviorVerified:true},{settledInputVerified:true},{realExecutionFeesVerified:true},{loanAvailabilityVerified:true},{currentVerified:true},{candidateEligible:true},{executable:true}]){
  assert.throws(()=>validateResearchProgress({...old,v4FiniteSizeResearch:{...x,...m}}));
 }
 for(const [index,m] of [[0,{rowId:x.rows[1].rowId}],[0,{order:x.rows[1].order}],[0,{principalUnits:'01'}],[0,{firstOutputUnits:'0'}],[0,{firstOutputUnits:'100000001'}],[0,{secondOutputUnits:(1n<<127n).toString()}],[0,{firstSimulatedGasUnits:'5000001'}],[0,{grossDeltaUnits:'0'}],[0,{illustrativeLoanFeeUnits:'4'}],[0,{illustrativeAfterCostsDeltaUnits:'0'}],[0,{illustrativeZeroLoanFeeAfterReserveDeltaUnits:'0'}],[1,{firstOutputUnits:'0'}],[3,{secondOutputUnits:'0'}]]){
  const bad=structuredClone(x);Object.assign(bad.rows[index],m);assert.throws(()=>validateResearchProgress({...old,v4FiniteSizeResearch:bad}));
 }
});

// Synthetic event census fixture, not a provider observation.
function v4EventFixture(){
 const keys=[
 ['WETH/USDC 100/1','0xf97566d3f65c048c9fa568ac3346c7970fd8030e62eeb5c0bdf409fe17c7c511'],
 ['WETH/USDC 500/10','0x90333bb05c258fe0dddb2840ef66f1a05165aa7dac6815d24e807cc6ebd943a0'],
 ['USDC/cbBTC 100/1','0x4ca7dd5d68319a4b73b14d821d8ebd621c1c5cf6b2d40016d3e37240aa954fd2'],
 ['USDC/cbBTC 500/10','0x12d76c5c8ec8edffd3c143995b0aa43fe44a6d71eb9113796272909e54b8e078']
 ];
 const rows=keys.map(([name,poolId],i)=>({poolId,name,eventCounts:{Initialize:0,Swap:i===0?3:i===1?1:0,ModifyLiquidity:i===0?1:0,Donate:i===1?1:0,ProtocolFeeUpdated:0},classifiedSwapCount:i===0?2:0,unclassifiedSwapCount:i<2?1:0,selectedAnchor:i===0?{blockNumber:'77556034',blockHash:'0x'+'ab'.repeat(32),transactionHash:'0x'+'cd'.repeat(32),transactionIndex:'0',logIndex:'1',usdcDeltaUnits:'-170141183460469231731687303715884105728'}:null}));
 return {asOfUtc:'2026-12-31T08:50:00.000Z',status:'historical_v4_event_census_observed',firstBlock:'77556034',lastBlock:'77557033',originReads:109,originReadCap:109,plannedRanges:100,completedRanges:100,canonicalRecheckMatched:true,totalEvents:6,classifiedSwaps:2,unclassifiedSwaps:2,rows,failureReason:null,sourceBytecodeEquivalence:false,independentCompletenessVerified:false,initializationEventRegistrationIndependentlyVerified:false,settlementVerified:false,currentVerified:false,candidateEligible:false,executable:false};
}
test('V4 event census synthetic complete fixture renders exact counts and raw signed anchor; absent lane clears card',async()=>{
 const old=await progressFixture(),x=v4EventFixture(),p={...old,v4EventCensusResearch:x},{$,root}=v4RenderHarness();
 validateResearchProgress(p);renderResearchProgress(p,root);
 assert.equal($('v4-event-research').hidden,false);assert.equal($('recent-research').hidden,false);
 assert.match($('v4-event-summary').textContent,/6 returned events · 2 classified swaps/);
 assert.match($('v4-event-reads').textContent,/109 \/ 109 origin reads · 100 \/ 100 ranges completed.*before\/after headers matched/);
 assert.match($('v4-event-results').textContent,/2 returned swaps not classified/);
 const list=$('v4-event-rows').children;assert.equal(list.length,4);
 assert.equal(list[0].children[0].textContent,'WETH/USDC 100/1');
 assert.match(list[0].children[2].textContent,/Swap 3 · ModifyLiquidity 1/);
 assert.match(list[0].children[4].textContent,/-170141183460469231731687303715884105728 raw units \(signed; not a fill or profit\)/);
 assert.match(list[0].children[5].textContent,/77556034 · transaction index 0 · log index 1/);
 assert.match(list[1].children[4].textContent,/No classified swap anchor in returned logs/);
 assert.match($('v4-event-limits').textContent,/negative is caller input, positive caller output/);
 assert.match($('v4-event-limits').textContent,/No independent event completeness, initialization registration, source\/bytecode equivalence, settlement/);
 assert.match($('v4-event-limits').textContent,/No quote calls/);
 const positive=structuredClone(x);positive.rows[0].selectedAnchor.usdcDeltaUnits='170141183460469231731687303715884105727';
 renderResearchProgress({...old,v4EventCensusResearch:positive},root);assert.match($('v4-event-rows').children[0].children[4].textContent,/\+170141183460469231731687303715884105727 raw units/);
 $('v4-event-details').open=true;const without={...old};delete without.v4EventCensusResearch;
 renderResearchProgress(without,root);assert.equal($('v4-event-research').hidden,true);assert.equal($('v4-event-details').open,false);assert.equal($('v4-event-rows').children.length,0);assert.equal($('v4-event-results').textContent,'');
});
test('V4 event census synthetic partial fixture withholds every numeric result and anchor even after all ranges',async()=>{
 const old=await progressFixture(),x=v4EventFixture(),{$,root}=v4RenderHarness();
 Object.assign(x,{status:'partial_or_unavailable',originReads:108,canonicalRecheckMatched:false,totalEvents:null,classifiedSwaps:null,unclassifiedSwaps:null,failureReason:'recheck_failed'});
 x.rows=x.rows.map(r=>({...r,eventCounts:null,classifiedSwapCount:null,unclassifiedSwapCount:null,selectedAnchor:null}));
 const p={...old,v4EventCensusResearch:x};validateResearchProgress(p);renderResearchProgress(p,root);
 assert.match($('v4-event-summary').textContent,/event counts withheld/);
 assert.match($('v4-event-results').textContent,/unknown \(not zero\)/);
 assert.match($('v4-event-reads').textContent,/100 \/ 100 raw range responses retained.*final headers not reconciled/);
 assert.match($('v4-event-rows').children[0].children[2].textContent,/counts and anchor withheld/);
 assert.match($('v4-event-limits').textContent,/Stopped: recheck_failed/);
 for(const m of [{totalEvents:0},{classifiedSwaps:0},{unclassifiedSwaps:0},{canonicalRecheckMatched:true},{failureReason:null},{originReads:2}]){
  assert.throws(()=>validateResearchProgress({...old,v4EventCensusResearch:{...x,...m}}));
 }
 for(const m of [{eventCounts:v4EventFixture().rows[0].eventCounts},{classifiedSwapCount:0},{selectedAnchor:v4EventFixture().rows[0].selectedAnchor}]){
  const bad=structuredClone(x);Object.assign(bad.rows[0],m);assert.throws(()=>validateResearchProgress({...old,v4EventCensusResearch:bad}));
 }
 const early={...x,originReads:0,completedRanges:0,failureReason:'not_started'};validateResearchProgress({...old,v4EventCensusResearch:early});
});
test('V4 event census rejects scope, counts, raw anchor numeric tampering and promotional claims',async()=>{
 const old=await progressFixture(),x=v4EventFixture();
 // Distinct rows cannot claim a common block-global log position or contradictory tx identities.
 for(const anchorChange of [{},{logIndex:'2',transactionHash:'0x'+'ef'.repeat(32)},{logIndex:'2',blockNumber:'77556035'}]){
  const bad=structuredClone(x);bad.rows[1].classifiedSwapCount=1;bad.rows[1].unclassifiedSwapCount=0;bad.classifiedSwaps=3;bad.unclassifiedSwaps=1;
  bad.rows[1].selectedAnchor={...x.rows[0].selectedAnchor,...anchorChange};assert.throws(()=>validateResearchProgress({...old,v4EventCensusResearch:bad}));
 }
 for(const m of [{plannedRanges:99},{completedRanges:99},{originReadCap:110},{originReads:108},{totalEvents:5},{classifiedSwaps:1},{unclassifiedSwaps:0},{firstBlock:'77556033'},{lastBlock:'77557034'},{canonicalRecheckMatched:false},{sourceBytecodeEquivalence:true},{independentCompletenessVerified:true},{initializationEventRegistrationIndependentlyVerified:true},{settlementVerified:true},{currentVerified:true},{candidateEligible:true},{executable:true}]){
  assert.throws(()=>validateResearchProgress({...old,v4EventCensusResearch:{...x,...m}}));
 }
 for(const m of [{poolId:x.rows[1].poolId},{name:'unapproved'},{classifiedSwapCount:0},{eventCounts:{...x.rows[0].eventCounts,Swap:2}},{eventCounts:{...x.rows[0].eventCounts,Initialize:2}},{selectedAnchor:null}]){
  const bad=structuredClone(x);Object.assign(bad.rows[0],m);assert.throws(()=>validateResearchProgress({...old,v4EventCensusResearch:bad}));
 }
 for(const m of [{blockNumber:'77556033'},{blockNumber:'77557034'},{blockHash:'0x'+'00'.repeat(32)},{transactionHash:'0xabc'},{transactionIndex:0},{logIndex:'01'},{logIndex:'18446744073709551616'},{usdcDeltaUnits:'0'},{usdcDeltaUnits:'-0'},{usdcDeltaUnits:'1.2'},{usdcDeltaUnits:1},{usdcDeltaUnits:'170141183460469231731687303715884105728'}]){
  const bad=structuredClone(x);Object.assign(bad.rows[0].selectedAnchor,m);assert.throws(()=>validateResearchProgress({...old,v4EventCensusResearch:bad}));
 }
});

// Synthetic address-qualified registry projection. Invented token code and
// pool lookups, with the actual predeclared identity scope and factory pins.
function aeroAddressRegistryFixture(){
 const tokens=[
  ['new_aero','0x3f5bf3edac59d650d8fdf9657a71f2f904a3a4ee','New AERO (source-identified)',null,8],
  ['legacy_aero','0x940181a94a35a4569e4529a3cdfb74e38fd98631','Legacy AERO (address control)',null,18],
  ['usdc','0x833589fcd6edb6e08f4c7c32d4f71b54bda02913','USDC',6,6],
  ['weth','0x4200000000000000000000000000000000000006','WETH',18,18]
 ].map(([tokenId,address,displayName,expectedDecimals,decimals],i)=>({tokenId,address,displayName,expectedDecimals,decimals,runtime:{bytes:400+i,sha256:'ab'.repeat(32),keccak256:'0x'+'cd'.repeat(32)},codeReceiptJournalId:6+i,precisionReceiptJournalId:10+i,tokenBehaviorVerified:false,tokenSymbolVerified:false,sourceBytecodeEquivalence:false}));
 const factories=[
  ['stable','0x78589e876edcebdce72ee3436ab3c9ad3a7cef2d',11002,'2eac0b98f1300bd06c61790ddf0dd5cb9983efb3bcfa4012d6e94954a4d68f1a','0x3b34cd7ed303be01986b097c49f1a29d211783ef63f5e920db0ffb9291396cc2'],
  ['volatile','0x8e6a9fcd1d638cc760ffba397605fe3355de76d2',11002,'9b51923b1a3d0854177d2aec17ce34d443abf46831b5331ffc5f428204bd7dad','0x975417bdbc8e5df051479a271f5a03582df5f09f179771c68e2708dddeb56ef0'],
  ['cl','0x9cb220581b91b0c83223012fe69688b92ad07a76',9547,'900dd0737867952f7a419bf2ce1f03f9d91399c8dfe14302714c2013ee18ff98','0x6c09090837ace0aefe6bfa24a3bc772d13a9775b7e3109c9fece534a0ce053a6']
 ].map(([factoryRole,address,bytes,sha256,keccak256],i)=>({factoryRole,address,bytes,sha256,keccak256,priorReceiptId:4+i,receiptJournalId:3+i,priorRuntimeFingerprintMatched:true,sourceBytecodeEquivalence:false}));
 const sorted=[1,10,50,100,150,200,250];
 const lookups=tokens.slice(0,2).flatMap(t=>tokens.slice(2).flatMap(ref=>factories.flatMap(f=>(f.factoryRole==='cl'?sorted:[null]).map(tickSpacing=>{
  const pairId=t.tokenId+'/'+ref.tokenId;return {slotId:pairId+'|'+f.factoryRole+(tickSpacing===null?'':':'+tickSpacing),pairId,tokenId:t.tokenId,tokenAddress:t.address,referenceTokenId:ref.tokenId,referenceTokenAddress:ref.address,factoryRole:f.factoryRole,factoryAddress:f.address,tickSpacing};
 })))).map((r,i)=>({...r,status:[0,1,18].includes(i)?'nonzero_factory_lookup_observed':'zero_address_observed',poolAddress:[0,1,18].includes(i)?'0x'+(i+10).toString(16).padStart(40,'0'):null,receiptJournalId:15+i,poolRuntimeVerified:false,registryMembershipVerified:false}));
 const perToken=tokens.slice(0,2).map((t,i)=>({tokenId:t.tokenId,address:t.address,plannedSlots:18,nonzeroLookupRows:2-i,zeroAddressRows:16+i}));
 return {asOfUtc:'2026-12-31T09:26:00.000Z',status:'observed_registry_only',blockNumber:'77557033',blockHash:'0x473dda42980c98a908c96e799ff3a182ba4d08f74bb0fc786b75aa695418b55e',originReads:51,originReadCap:51,failureReason:null,sourceType:'historical_aero_address_qualified_registry',canonicalRecheckMatched:true,plannedSlots:36,rawRetainedLookupSlots:36,reconciledSlots:36,nonzeroLookupRows:3,zeroAddressRows:33,perToken,lookups,tokens,factories,enabledSpacings:{original:[250,1,10,50,100,150,200],sorted,count:7,receiptJournalId:14},poolRuntimeVerified:false,tokenBehaviorVerified:false,sourceBytecodeEquivalence:false,registryMembershipVerified:false,feeContextVerified:false,providerCompletenessVerified:false,currentVerified:false,candidateEligible:false,executable:false};
}
test('address-qualified Aero registry synthetic complete DOM shows distinct token IDs, all scoped slots and exact evidence',async()=>{
 const old=await progressFixture(),x=aeroAddressRegistryFixture(),p={...old,aeroTokenRegistryObservation:x},{$,root}=v4RenderHarness();
 validateResearchProgress(p);renderResearchProgress(p,root);
 assert.equal($('aero-token-registry-research').hidden,false);assert.equal($('recent-research').hidden,false);
 assert.match($('aero-token-registry-summary').textContent,/3 \/ 36 nonzero lookup slots · 33 zero address/);
 assert.match($('aero-token-registry-reads').textContent,/51 \/ 51 origin reads · 36 \/ 36 raw lookup responses retained · final header matched/);
 assert.equal($('aero-token-registry-hash').textContent,x.blockHash);
 const list=$('aero-token-registry-rows').children;assert.equal(list.length,14);
 assert.match(list[0].children[0].textContent,/New AERO \(source-identified\) · 8 observed decimals/);
 assert.equal(list[0].children[1].textContent,x.tokens[0].address);
 assert.equal(list[1].children[1].textContent,x.tokens[1].address);
 assert.match(list[4].children[0].textContent,/Basic stable factory · prior fingerprint matched/);
 assert.match(list[7].children[2].textContent,/Returned order: 250, 1, 10, 50, 100, 150, 200/);
 assert.match(list[8].children[0].textContent,/New AERO · 2 \/ 18 nonzero · 16 zero/);
 assert.match(list[9].children[1].textContent,new RegExp(x.lookups[0].poolAddress+' · journal #15'));
 assert.match(list[9].children[3].textContent,/CL spacing 1 · zero address returned · journal #17/);
 assert.ok([9,10,12,13].every(i=>list[i].children.length===10));
 assert.match(list[11].children[0].textContent,/Legacy AERO · 1 \/ 18 nonzero · 17 zero/);
 assert.match($('aero-token-registry-limits').textContent,/same modern factories, not the old deployment/);
 assert.match($('aero-token-registry-limits').textContent,/not independently verified pool membership, code, liquidity, depth, activity, quote, fee context or executable opportunity/);
 const allZero=structuredClone(x);allZero.nonzeroLookupRows=0;allZero.zeroAddressRows=36;
 allZero.perToken=allZero.perToken.map(r=>({...r,nonzeroLookupRows:0,zeroAddressRows:18}));
 allZero.lookups=allZero.lookups.map(r=>({...r,poolAddress:null,status:'zero_address_observed'}));
 renderResearchProgress({...old,aeroTokenRegistryObservation:allZero},root);
 assert.match($('aero-token-registry-summary').textContent,/0 \/ 36 nonzero lookup slots · 36 zero address/);
 assert.match($('aero-token-registry-rows').children[9].children[1].textContent,/zero address returned/);
 $('aero-token-registry-details').open=true;const without={...old};delete without.aeroTokenRegistryObservation;
 renderResearchProgress(without,root);
 assert.equal($('aero-token-registry-research').hidden,true);assert.equal($('aero-token-registry-details').open,false);assert.equal($('aero-token-registry-rows').children.length,0);assert.equal($('aero-token-registry-hash').textContent,'');
});
test('address-qualified Aero registry synthetic partial withholds rows, precision and all outcomes even with all lookups retained',async()=>{
 const old=await progressFixture(),x=aeroAddressRegistryFixture(),{$,root}=v4RenderHarness();
 const nullable=['nonzeroLookupRows','zeroAddressRows','perToken','lookups','tokens','factories','enabledSpacings'];
 Object.assign(x,{status:'partial_or_unavailable',canonicalRecheckMatched:false,reconciledSlots:0,failureReason:'header_identity_mismatch',...Object.fromEntries(nullable.map(k=>[k,null]))});
 const p={...old,aeroTokenRegistryObservation:x};validateResearchProgress(p);renderResearchProgress(p,root);
 assert.match($('aero-token-registry-summary').textContent,/lookup outcomes withheld/);
 assert.match($('aero-token-registry-reads').textContent,/36 \/ 36 raw lookup responses retained · final header not reconciled/);
 assert.match($('aero-token-registry-tokens').textContent,/unknown \(not zero\)/);
 assert.equal($('aero-token-registry-rows').children.length,0);
 for(const k of nullable){assert.throws(()=>validateResearchProgress({...old,aeroTokenRegistryObservation:{...x,[k]:aeroAddressRegistryFixture()[k]}}));}
 for(const m of [{failureReason:null},{canonicalRecheckMatched:true},{reconciledSlots:36},{originReads:5},{rawRetainedLookupSlots:37}])assert.throws(()=>validateResearchProgress({...old,aeroTokenRegistryObservation:{...x,...m}}));
 validateResearchProgress({...old,aeroTokenRegistryObservation:{...x,originReads:1,rawRetainedLookupSlots:0,failureReason:'wrong_chain'}});
});
test('address-qualified Aero registry rejects token/address aliasing, slot and receipt tampering, unsupported promotions',async()=>{
 const old=await progressFixture(),x=aeroAddressRegistryFixture();
 for(const m of [{blockNumber:'77557034'},{blockHash:'0x'+'ff'.repeat(32)},{sourceType:'live_registry'},{originReads:50},{originReadCap:52},{plannedSlots:37},{reconciledSlots:35},{rawRetainedLookupSlots:35},{nonzeroLookupRows:4},{zeroAddressRows:32},{poolRuntimeVerified:true},{tokenBehaviorVerified:true},{feeContextVerified:true},{sourceBytecodeEquivalence:true},{registryMembershipVerified:true},{providerCompletenessVerified:true},{currentVerified:true},{candidateEligible:true},{executable:true}])assert.throws(()=>validateResearchProgress({...old,aeroTokenRegistryObservation:{...x,...m}}));
 for(const [group,index,m] of [
  ['tokens',0,{address:x.tokens[1].address}],['tokens',0,{expectedDecimals:18}],['tokens',2,{decimals:18}],['tokens',1,{tokenSymbolVerified:true}],['tokens',0,{runtime:{bytes:0,sha256:'ab'.repeat(32),keccak256:'0x'+'cd'.repeat(32)}}],
  ['factories',0,{sha256:'aa'.repeat(32)}],['factories',1,{priorReceiptId:4}],['factories',2,{priorRuntimeFingerprintMatched:false}],
  ['lookups',0,{tokenId:'legacy_aero'}],['lookups',0,{poolAddress:x.lookups[1].poolAddress}],['lookups',0,{poolAddress:x.tokens[2].address}],['lookups',0,{poolAddress:'0x'+'0'.repeat(40)}],['lookups',0,{receiptJournalId:16}],['lookups',0,{poolAddress:null}],['lookups',2,{tickSpacing:10}],['lookups',2,{poolAddress:'0x'+'a'.repeat(40)}],['perToken',0,{nonzeroLookupRows:1,zeroAddressRows:17}]
 ]){const bad=structuredClone(x);Object.assign(bad[group][index],m);assert.throws(()=>validateResearchProgress({...old,aeroTokenRegistryObservation:bad}));}
 const bad=structuredClone(x);bad.enabledSpacings.original[0]=1;assert.throws(()=>validateResearchProgress({...old,aeroTokenRegistryObservation:bad}));
});

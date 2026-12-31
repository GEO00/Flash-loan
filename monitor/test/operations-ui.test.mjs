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

// Read-only browser projection. No wallet, bot, network provider or trading API.
// All financial quantities remain exact integer micro-USDC until display.
const SIGNED=/^-?(?:0|[1-9][0-9]{0,77})$/;
const DECIMAL=/^(?:0|[1-9][0-9]{0,11})(?:\.[0-9]{1,6})?$/;
const number=v=>Number.isSafeInteger(v)&&v>=0;
const integral=v=>typeof v==='string'&&SIGNED.test(v);
const quantity=v=>v===null||integral(v);
const nonempty=v=>typeof v==='string'&&v.length>0&&v.length<5000;
const sum=values=>values.reduce((a,b)=>a+b,0);
const recognizedMetrics=['realizedProfit','successRate','roi','mevSavings','tradingVolume','liquidity','marketDepth','aiAccuracy'];
const validSample=s=>s&&nonempty(s.label)&&nonempty(s.amountUsdc)&&DECIMAL.test(s.amountUsdc)&&number(s.quotedCycles)&&quantity(s.bestGrossUsdcUnits)&&quantity(s.bestNetUsdcUnits)&&nonempty(s.status)&&nonempty(s.source);
const validPath=p=>p&&Array.isArray(p.tokenOrder)&&p.tokenOrder.length===4&&p.tokenOrder.every(nonempty)&&Array.isArray(p.venueOrder)&&p.venueOrder.length===3&&p.venueOrder.every(nonempty)&&Array.isArray(p.poolIds)&&p.poolIds.length===3&&p.poolIds.every(nonempty);
const validPathRows=rows=>Array.isArray(rows)&&rows.length<=200&&rows.every(p=>p&&validPath(p.bestPath)&&integral(p.grossUsdcUnits)&&integral(p.netUsdcUnits)&&quantity(p.zeroFeeWithGasUsdcUnits));
function maxValue(rows,key){return rows.length?rows.reduce((a,r)=>a===null||BigInt(r[key])>BigInt(a)?r[key]:a,null):null;}
export function validateOperationsReview(d){
 if(!d||d.mode!=='historical_operations_review'||d.executable!==false||d.chainId!==8453||d.actualGasMeasured!==false||d.actualExecutionVerified!==false||!nonempty(d.blockNumber)||!/^\d+$/.test(d.blockNumber)||!nonempty(d.blockTimestamp)||!Number.isFinite(Date.parse(d.blockTimestamp))||!nonempty(d.notice))throw Error('Invalid historical operations review');
 if(!d.counts||!['quotedPathSizeObservations','positiveGross','executedTradesInResearch','completedSamples','unavailableSamples'].every(k=>number(d.counts[k]))||d.counts.executedTradesInResearch!==0||d.counts.positiveGross!==0)throw Error('Invalid historical evidence counts');
 if(!Array.isArray(d.samples)||d.samples.length>40||!d.samples.every(validSample)||d.samples.some(s=>s.bestGrossUsdcUnits!==null&&BigInt(s.bestGrossUsdcUnits)>0n))throw Error('Invalid quote samples');
 if(!d.metrics||!recognizedMetrics.every(k=>d.metrics[k]===null))throw Error('Unverified performance measures must be unavailable');
 const t=d.testCounts;if(!t||!['monitor','localEvm','legacy','total'].every(k=>number(t[k]))||t.monitor+t.localEvm+t.legacy!==t.total)throw Error('Invalid test count');
 if(!quantity(d.observedLenderFeeBps)||!quantity(d.assumedGasReserveUsdcUnits)||[d.observedLenderFeeBps,d.assumedGasReserveUsdcUnits].some(v=>v!==null&&BigInt(v)<0n))throw Error('Invalid recorded cost basis');
 const six=d.sixFamily,expanded=d.expandedAsset;
 if(six&&(!validPathRows(six.additionalPaths)||six.executable!==false||six.blockNumber!==d.blockNumber||six.blockTimestamp!==d.blockTimestamp||!number(six.counts?.additional)||!number(six.counts?.repeated)||!number(six.counts?.quotedCycles)||six.counts.additional!==six.additionalPaths.length||six.counts.quotedCycles!==six.counts.repeated+six.counts.additional||six.counts.grossPositive!==0||six.additionalPaths.some(r=>BigInt(r.grossUsdcUnits)>0n)||!Array.isArray(six.assetPair)||!six.assetPair.every(nonempty)||!DECIMAL.test(six.amountUsdc)||!nonempty(six.source)))throw Error('Invalid six-family evidence');
 if(expanded&&(!validPathRows(expanded.paths)||expanded.executable!==false||expanded.blockNumber!==d.blockNumber||expanded.blockTimestamp!==d.blockTimestamp||!number(expanded.counts?.quotedCycles)||expanded.counts.quotedCycles!==expanded.paths.length||expanded.counts.grossPositive!==0||expanded.paths.some(r=>BigInt(r.grossUsdcUnits)>0n)||!Array.isArray(expanded.assetPair)||!expanded.assetPair.every(nonempty)||!DECIMAL.test(expanded.amountUsdc)||!nonempty(expanded.source)))throw Error('Invalid expanded asset evidence');
 const baseline=sum(d.samples.map(s=>s.quotedCycles));
 const unique=baseline+(six?.counts.additional??0)+(expanded?.counts.quotedCycles??0);
 if(d.counts.quotedPathSizeObservations!==unique||d.counts.completedSamples!==d.samples.filter(s=>s.status!=='unavailable').length+(six?1:0)+(expanded?1:0)||d.counts.unavailableSamples!==d.samples.filter(s=>s.status==='unavailable').length)throw Error('Inconsistent research denominators');
 if(d.counts.rawQuotedPathSizeReceipts!==undefined&&d.counts.rawQuotedPathSizeReceipts!==unique+(six?.counts.repeated??0))throw Error('Inconsistent raw receipts');
 return d;
}
export function money(v,{unit=true,plus=false}={}){
 if(v===null||v===undefined)return '—';
 if(!integral(v))throw Error('Invalid USDC units');
 const n=BigInt(v),abs=n<0n?-n:n,whole=String(abs/1000000n).replace(/\B(?=(\d{3})+(?!\d))/g,','),frac=String(abs%1000000n).padStart(6,'0').replace(/0+$/,'');
 return (n<0n?'−':plus&&n>0n?'+':'')+whole+(frac?'.'+frac:'.00')+(unit?' USDC':'');
}
export function parseReserve(v){
 if(typeof v!=='string'||!DECIMAL.test(v))return null;
 const [whole,fraction='']=v.split('.');
 return BigInt(whole)*1000000n+BigInt(fraction.padEnd(6,'0')||'0');
}
export function buildRows(d){
 validateOperationsReview(d);
 const baseline=d.samples.map((s,i)=>({...s,id:'baseline-'+i,lane:'baseline',laneLabel:'Baseline archive',details:[]}));
 const six=d.sixFamily,expanded=d.expandedAsset;
 if(six){
  const paths=six.additionalPaths;
  baseline.push({id:'six',lane:'six',laneLabel:'Additional six-family paths',label:six.assetPair.join(' / '),amountUsdc:six.amountUsdc,quotedCycles:six.counts.additional,bestGrossUsdcUnits:maxValue(paths,'grossUsdcUnits'),bestNetUsdcUnits:maxValue(paths,'netUsdcUnits'),status:'observed_partial',source:six.source,sourceSHA256:six.sourceSHA256,counts:six.counts,details:paths,notice:six.notice,requestCount:six.requestCount,elapsedMs:six.elapsedMs});
 }
 if(expanded){
  const paths=expanded.paths;
  baseline.push({id:'expanded',lane:'expanded',laneLabel:'Expanded asset archive',label:expanded.assetPair.join(' / '),amountUsdc:expanded.amountUsdc,quotedCycles:expanded.counts.quotedCycles,bestGrossUsdcUnits:maxValue(paths,'grossUsdcUnits'),bestNetUsdcUnits:maxValue(paths,'netUsdcUnits'),status:'observed_partial',source:expanded.source,sourceSHA256:expanded.sourceSHA256,counts:expanded.counts,details:paths,notice:expanded.notice,requestCount:expanded.requestCount,elapsedMs:expanded.elapsedMs});
 }
 return baseline;
}
export function filterRows(rows,{search='',size='',lane='',sort='net'}={}){
 const query=String(search).trim().toLowerCase();
 const filtered=rows.filter(r=>(!size||r.amountUsdc===size)&&(!lane||r.lane===lane)&&(!query||[r.label,r.source,r.laneLabel,...(r.bestPath?.tokenOrder??[]),...(r.bestPath?.venueOrder??[]),...r.details.flatMap(p=>[...p.bestPath.tokenOrder,...p.bestPath.venueOrder,...p.bestPath.poolIds])].join(' ').toLowerCase().includes(query)));
 const k=sort==='gross'?'bestGrossUsdcUnits':'bestNetUsdcUnits';
 if(sort!=='archive')filtered.sort((a,b)=>a[k]===null?b[k]===null?0:1:b[k]===null?-1:BigInt(a[k])>BigInt(b[k])?-1:BigInt(a[k])<BigInt(b[k])?1:0);
 return filtered;
}
function el(tag,text='',className=''){const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(className)n.className=className;return n;}
const svgNS='http://www.w3.org/2000/svg';
function svg(tag,attrs){const n=document.createElementNS(svgNS,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));return n;}
function labelFor(r){return r.status==='unavailable'?'Unavailable':r.bestGrossUsdcUnits===null?'Unassessed':BigInt(r.bestGrossUsdcUnits)<=0n?'Non-positive':'Quote only';}
function costClass(v){return v===null?'unavailable':BigInt(v)<0n?'negative':BigInt(v)>0n?'positive':'';}
function chartBar(value,max){
 const n=svg('svg',{viewBox:'0 0 1000 18',preserveAspectRatio:'none','aria-hidden':'true'}),v=BigInt(value),abs=v<0n?-v:v,w=max>0n?Number(abs*1000n/max):0;
 for(const x of [0,250,500,750,999])n.append(svg('line',{x1:x,x2:x,y1:0,y2:18,stroke:'#344056','stroke-width':2}));
 n.append(svg('rect',{x:1000-w,y:3,width:w,height:12,rx:2,fill:v>0n?'#66deb6':'#f28c9c'}));return n;
}
function applyDate(t){return new Date(t).toLocaleString('en-GB',{timeZone:'UTC',dateStyle:'medium',timeStyle:'medium'})+' UTC';}
function createDetail(container,row,d){
 container.replaceChildren();container.hidden=false;
 const head=el('div','', 'section-head'),title=el('div');title.append(el('h3',row.label+' · '+row.amountUsdc+' USDC'),el('p',row.laneLabel+' · block '+d.blockNumber));head.append(title);
 const close=el('button','Close','button quiet');close.type='button';close.addEventListener('click',()=>{container.hidden=true;container.dispatchEvent(new Event('archive-detail-close'));});head.append(close);container.append(head);
 const dl=el('dl');
 const pair=(k,v)=>{const x=el('div');x.append(el('dt',k),el('dd',v));dl.append(x);};
 pair('Observed quote count',String(row.quotedCycles));pair('Best gross',money(row.bestGrossUsdcUnits));pair('Best estimated net',money(row.bestNetUsdcUnits));pair('Archive source',row.source);
 if(row.sourceSHA256)pair('SHA-256',row.sourceSHA256);
 if(row.bestPath&&validPath(row.bestPath)){pair('Best quoted token order',row.bestPath.tokenOrder.join(' → '));pair('Venue order',row.bestPath.venueOrder.join(' → '));}
 if(row.counts){
  for(const [k,v] of [['Possible cycles',row.counts.possibleCycles],['Pruned cycles',row.counts.prunedCycles],['Blocked cycles',row.counts.blockedCycles],['Failed closures',row.counts.failedClosures],['Repeated paths',row.counts.repeated]])if(number(v))pair(k,String(v));
 }else for(const [k,v] of [['Possible cycles',row.possibleCycles],['Attempted closures',row.attemptedClosures],['Pruned cycles',row.prunedCycles],['Blocked cycles',row.blockedCycles],['Failed closures',row.failedClosures]])if(number(v))pair(k,String(v));
 if(number(row.requestCount))pair('Recorded read receipts',String(row.requestCount));
 if(number(row.elapsedMs))pair('Observed read duration',(row.elapsedMs/1000).toFixed(3)+' s');
 if(row.originalAssessmentMismatchCount)pair('Reclassified assessments',String(row.originalAssessmentMismatchCount));
 container.append(dl);
 if(row.bestPath&&validPath(row.bestPath)){const pools=el('details'),s=el('summary','Best quoted path pool addresses');pools.append(s,...row.bestPath.poolIds.map((p,i)=>el('p','Leg '+(i+1)+': '+p)));container.append(pools);}
 if(row.details.length){const group=el('details'),s=el('summary','Inspect '+row.details.length+' exact ordered path quotes');group.append(s);
  for(const p of row.details){const detail=el('details');detail.append(el('summary',p.bestPath.tokenOrder.join(' → ')+' · gross '+money(p.grossUsdcUnits)),el('p',p.bestPath.venueOrder.join(' → ')+' · estimated net '+money(p.netUsdcUnits)+' · zero-fee sensitivity '+money(p.zeroFeeWithGasUsdcUnits)));for(const id of p.bestPath.poolIds)detail.append(el('code',id),el('br'));group.append(detail);}container.append(group);
 }
 container.append(el('p',row.notice??'Historical same-block quote evidence only. No trade, P&L, actual execution cost, or validated outcome.'));
}
function boot(){
 const $=id=>document.getElementById(id),put=(id,v)=>{$(id).textContent=v;};
 const ids=['observations','positive','executed','coverage-main','baseline-count','six-count','expanded-count','test-total','test-breakdown','loan-fee','gas-reserve','snapshot-block','snapshot-time'];
 let data=null,rows=[],selected='',loadVersion=0;
 const clearView=()=>{
  for(const id of ids)put(id,'—');put('snapshot-time','No validated archive');
  put('filtered-count','—');put('candidate-note','Awaiting validated quote evidence.');
  put('repeat-note','Repeated paths and unknown outcomes remain separate.');put('gas-performance','Reserve assumptions are not actual costs.');
  put('archive-notice','All values require validated archival evidence.');
  $('gross-chart').replaceChildren(el('div','No validated quote data yet.','chart-empty'));
  $('coverage-bars').replaceChildren();$('route-rows').replaceChildren(el('tr'));const cell=el('td','No validated historical evidence.');cell.colSpan=7;$('route-rows').firstChild.append(cell);
  $('route-detail').hidden=true;$('scenario-select').replaceChildren(el('option','No validated archive'));$('scenario-select').firstChild.value='';
  $('size-filter').replaceChildren(el('option','All sizes'));$('size-filter').firstChild.value='';
  put('margin-result','—');put('margin-note','Illustrative only; no verified quote evidence.');$('export-json').disabled=true;
 };
 const renderMargin=()=>{
  const row=rows.find(r=>r.id===$('scenario-select').value),reserve=parseReserve($('margin').value);
  if(!row||row.bestNetUsdcUnits===null){put('margin-result','—');put('margin-note','No validated estimated net for this sample.');return;}
  if(reserve===null){put('margin-result','—');put('margin-note','Enter a nonnegative USDC amount with at most six decimal places.');return;}
  const adjusted=String(BigInt(row.bestNetUsdcUnits)-reserve);
  put('margin-result',money(adjusted));$('margin-result').className=costClass(adjusted);
  put('margin-note','Illustrative reserve only, on top of the archive’s gas assumption; not measured execution economics.');
 };
 const renderTable=()=>{
  if(!data)return;
  const visible=filterRows(rows,{search:$('search').value,size:$('size-filter').value,lane:$('lane-filter').value,sort:$('sort-filter').value}),body=$('route-rows');
  body.replaceChildren();put('filtered-count',visible.length+' / '+rows.length+' samples');
  if(!visible.length){const tr=el('tr'),td=el('td','No matching archived samples.');td.colSpan=7;tr.append(td);body.append(tr);}
  for(const row of visible){const tr=el('tr');if(selected===row.id)tr.className='selected-row';
   const asset=el('td');asset.append(el('strong',row.label),el('small',row.laneLabel));tr.append(asset);
   for(const v of [row.amountUsdc+' USDC',String(row.quotedCycles)])tr.append(el('td',v));
   tr.append(el('td',money(row.bestGrossUsdcUnits,{unit:false}),costClass(row.bestGrossUsdcUnits)),el('td',money(row.bestNetUsdcUnits,{unit:false}),costClass(row.bestNetUsdcUnits)),el('td',labelFor(row),row.status==='unavailable'?'unavailable':'negative'));
   const td=el('td'),button=el('button','Inspect','route-button');button.type='button';button.setAttribute('aria-label','Inspect '+row.label+' '+row.amountUsdc+' USDC '+row.laneLabel);button.addEventListener('click',()=>{selected=row.id;renderTable();createDetail($('route-detail'),row,data);$('route-detail').scrollIntoView({block:'nearest'});});td.append(button);tr.append(td);body.append(tr);
  }
  if(!visible.some(r=>r.id===selected)){$('route-detail').hidden=true;selected='';}
 };
 const render=(d)=>{
  rows=buildRows(d);data=d;selected='';$('route-detail').hidden=true;const grossRows=rows.filter(r=>r.bestGrossUsdcUnits!==null);
  put('snapshot-block','Block '+d.blockNumber);put('snapshot-time',applyDate(d.blockTimestamp));
  put('observations',String(d.counts.quotedPathSizeObservations));put('positive',String(d.counts.positiveGross));put('executed',String(d.counts.executedTradesInResearch));
  put('coverage-main',String(d.counts.quotedPathSizeObservations));const baseline=sum(d.samples.map(s=>s.quotedCycles)),six=d.sixFamily?.counts.additional??0,expanded=d.expandedAsset?.counts.quotedCycles??0;
  put('baseline-count',String(baseline));put('six-count',d.sixFamily?String(six):'Unavailable');put('expanded-count',d.expandedAsset?String(expanded):'Unavailable');
  const coverage=$('coverage-bars');coverage.replaceChildren();const graph=svg('svg',{viewBox:'0 0 '+Math.max(1,d.counts.quotedPathSizeObservations)+' 8',preserveAspectRatio:'none','aria-hidden':'true'});let offset=0;for(const [count,fill] of [[baseline,'#66deb6'],[six,'#6aa9fb'],[expanded,'#b09af5']]){graph.append(svg('rect',{x:offset,y:0,width:count,height:8,fill}));offset+=count;}coverage.append(graph);
  put('repeat-note',d.counts.completedSamples+' completed sample reports · '+d.counts.unavailableSamples+' unavailable. '+(d.sixFamily?d.sixFamily.counts.repeated+' repeats excluded from distinct path/size count.':'Six-family evidence unavailable.'));
  const chart=$('gross-chart');chart.replaceChildren();const bars=el('div','','chart-rows');let max=0n;for(const r of grossRows){const v=BigInt(r.bestGrossUsdcUnits),a=v<0n?-v:v;if(a>max)max=a;}
  for(const r of grossRows){const item=el('div','','chart-row'),label=el('div',r.label,'chart-label');label.append(el('small',r.amountUsdc+' USDC'+(r.lane==='six'?' · additional paths':'')));const track=el('div','','track');track.append(chartBar(r.bestGrossUsdcUnits,max));item.append(label,track,el('div',money(r.bestGrossUsdcUnits,{unit:false}), 'chart-value '+costClass(r.bestGrossUsdcUnits)));bars.append(item);}chart.append(grossRows.length?bars:el('p','No validated gross quotes.'));
  put('candidate-note',d.counts.positiveGross+' gross-positive quote observations; profitable execution remains unverified.');
  put('loan-fee',d.observedLenderFeeBps===null?'Unavailable':d.observedLenderFeeBps+' bps');put('gas-reserve',money(d.assumedGasReserveUsdcUnits));put('gas-performance','Recorded assumption: '+money(d.assumedGasReserveUsdcUnits)+'. No measured execution gas.');
  put('test-total',String(d.testCounts.total));put('test-breakdown',d.testCounts.monitor+' monitor · '+d.testCounts.localEvm+' local EVM · '+d.testCounts.legacy+' legacy.'+(d.testCounts.asOfCommit?' At '+d.testCounts.asOfCommit.slice(0,8)+'.':'')+' Checks are not an audit or execution claim.');
  put('archive-notice',d.notice);$('export-json').disabled=false;
  const size=$('size-filter'),old=size.value;size.replaceChildren();const all=el('option','All sizes');all.value='';size.append(all);for(const v of [...new Set(rows.map(r=>r.amountUsdc))].sort((a,b)=>Number(a)-Number(b))){const opt=el('option',v+' USDC');opt.value=v;size.append(opt);}size.value=[...size.options].some(o=>o.value===old)?old:'';
  const sc=$('scenario-select');sc.replaceChildren();for(const r of filterRows(rows).filter(r=>r.bestNetUsdcUnits!==null)){const opt=el('option',r.label+' · '+r.amountUsdc+' USDC · '+r.laneLabel);opt.value=r.id;sc.append(opt);}if(!sc.options.length){const opt=el('option','No complete quote');opt.value='';sc.append(opt);}renderMargin();renderTable();
 };
 const setState=(message,kind)=>{const n=$('load-state');n.className='status-strip '+kind;n.replaceChildren(el('span','','pulse'),el('span',message));};
 async function fetchArchive(){
  const version=++loadVersion;$('reload').disabled=true;$('export-json').disabled=true;setState('Reading archived evidence…','');
  try{const res=await fetch('/api/operations-review',{method:'GET',cache:'no-store',credentials:'same-origin'});if(!res.ok)throw Error('Archive unavailable');const candidate=validateOperationsReview(await res.json());if(version!==loadVersion)return;render(candidate);setState('Historical evidence loaded · single pinned block · no live trading or RPC control','ready');}
  catch{if(version!==loadVersion)return;data=null;rows=[];selected='';clearView();setState('Archive unavailable or invalid. Financial and execution measures are withheld.','error');}
  finally{if(version===loadVersion)$('reload').disabled=false;}
 }
 $('reload').addEventListener('click',fetchArchive);
 $('filters').addEventListener('submit',e=>e.preventDefault());
 $('filters').addEventListener('reset',()=>{setTimeout(renderTable,0);});
 for(const id of ['search','size-filter','lane-filter','sort-filter'])$(id).addEventListener(id==='search'?'input':'change',renderTable);
 $('route-detail').addEventListener('archive-detail-close',()=>{selected='';renderTable();});
 $('sensitivity').addEventListener('submit',e=>e.preventDefault());$('scenario-select').addEventListener('change',renderMargin);$('margin').addEventListener('input',renderMargin);
 $('export-json').addEventListener('click',()=>{
  if(!data)return;const blob=new Blob([JSON.stringify(data,null,2)+'\n'],{type:'application/json'}),url=URL.createObjectURL(blob),link=el('a');link.href=url;link.download='flash-loan-operations-block-'+data.blockNumber+'.json';document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),5000);
 });
 function highlight(){const current=location.hash||'#overview';for(const a of document.querySelectorAll('.rail nav a')){const active=a.getAttribute('href')===current;a.classList.toggle('active',active);if(active)a.setAttribute('aria-current','location');else a.removeAttribute('aria-current');}}
 window.addEventListener('hashchange',highlight);highlight();clearView();fetchArchive();
}
if(typeof document!=='undefined')boot();

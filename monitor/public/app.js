'use strict';
const form=document.querySelector('#scan'), status=document.querySelector('#status'), block=document.querySelector('#block'), quotes=document.querySelector('#quotes'), button=form.querySelector('button'), context=document.querySelector('#snapshot-context');
const feeReference=document.querySelector('#fee-reference');
const inputs=Array.from(form.querySelectorAll('input'));
let scanning=false;
let lastSnapshot=null;
function el(tag,text='',cls=''){const node=document.createElement(tag);node.textContent=text;if(cls)node.className=cls;return node;}
function metric(title,value,classes=''){const wrap=el('div','','metric'),caption=el('small',title),numeric=el('span',value,'number');if(classes)numeric.classList.add(classes);wrap.append(caption,numeric);return wrap;}
function decimal(value,{signed=false}={}){
  return typeof value==='string' && (signed?/^-?\d{1,18}(?:\.\d{1,18})?$/:/^\d{1,18}(?:\.\d{1,18})?$/).test(value);
}
function sign(value){
  if(!decimal(value,{signed:true}))return 'unsupported';
  if(/^\-?0+(?:\.0+)?$/.test(value))return 'neutral';
  return value.startsWith('-')?'negative':'positive';
}
function signed(value){return sign(value)==='positive'?'+'+value:value;}
function utc(value){
  const date=new Date(value);
  return Number.isFinite(date.getTime())?date.toISOString().replace('T',' ').replace(/\.\d{3}Z$/,' UTC'):'Unknown time';
}
function timeNode(value){const text=el('time',utc(value));if(Number.isFinite(Date.parse(value)))text.dateTime=value;return text;}
function validBlock(value){return value&&typeof value.number==='string'&&/^\d{1,24}$/.test(value.number)&&typeof value.hash==='string'&&/^0x[0-9a-f]{64}$/i.test(value.hash)&&typeof value.timestamp==='string'&&Number.isFinite(Date.parse(value.timestamp));}
// Legacy archive rows remain readable but never establish currentness. A
// versioned completion observation must carry matching block identity and
// time; missing or contradictory fields cannot become a same-head badge.
function completionFreshness(data){
  if(!Object.hasOwn(data,'freshness')&&!Object.hasOwn(data,'observedHead'))return 'legacy_unverified';
  const h=data.observedHead,b=data.block,clock=Date.parse(data.scannedAt);
  if(!validBlock(h)||!validBlock(b)||!Number.isFinite(clock)||! /^[1-9]\d{0,15}$/.test(h.number)||! /^[1-9]\d{0,15}$/.test(b.number)||
    BigInt(h.number)>BigInt(Number.MAX_SAFE_INTEGER)||BigInt(b.number)>BigInt(Number.MAX_SAFE_INTEGER)||
    /^0x0+$/i.test(h.hash)||/^0x0+$/i.test(b.hash)||data.executable===true)return null;
  const n=BigInt(h.number),old=BigInt(b.number),t=Date.parse(h.timestamp),previous=Date.parse(b.timestamp);
  if(clock-t>120000||clock-t < -15000||clock-previous>120000||clock-previous < -15000||
    n<old||t<previous||(n===old&&(h.hash.toLowerCase()!==b.hash.toLowerCase()||t!==previous))||
    (n>old&&h.hash.toLowerCase()===b.hash.toLowerCase()))return null;
  const derived=n>old?'superseded_by_observed_head':'same_latest_observed_head';
  return data.freshness===derived?derived:null;
}
function completionLabel(data){
  const freshness=completionFreshness(data);
  if(freshness==='superseded_by_observed_head')return 'A newer head (block '+data.observedHead.number+') was observed before completion. Historical quote only.';
  if(freshness==='same_latest_observed_head')return 'Matched the latest observed head at completion, not a live feed.';
  return 'Completion head unverified; quote is not a current opportunity.';
}
function quoteStyle(value){const kind=sign(value);return kind==='positive'?'what-if-positive':kind;}
function validRoute(route,{history=false}={}){
  if(!route||route.executable===true||typeof route.buy!=='string'||typeof route.sell!=='string'||!['quoted','unavailable'].includes(route.status))return false;
  if(route.status==='unavailable')return true;
  if(!decimal(route.outputUsdc)||!decimal(route.grossSpreadUsdc,{signed:true}))return false;
  if(history)return true;
  return (route.estimatedNetUsdc===null||decimal(route.estimatedNetUsdc,{signed:true}));
}
function validScan(data,{history=false}={}){
  if(!data||data.executable===true||data.mode!=='read_only'||data.chainId!==8453||!validBlock(data.block)||!decimal(data.inputUsdc)||!['complete','partial','unavailable'].includes(data.status)||!Array.isArray(data.routes)||data.routes.length<1||data.routes.length>20||!data.routes.every(r=>validRoute(r,{history})))return false;
  if(completionFreshness(data)===null)return false;
  if(history)return true;
  if(completionFreshness(data)!=='legacy_unverified'&&(data.executable!==false||data.loanAvailability?.status!=='unverified'||data.routes.some(r=>r.status==='quoted'&&
    r.assessment!==(data.freshness==='superseded_by_observed_head'?'superseded_quote_estimate_only':r.estimatedNetUsdc===null?'costs_unknown':'what_if_cost_estimate_only'))))return false;
  const a=data.assumptions;
  if(!(a&&(a.loanFeeBps===null||typeof a.loanFeeBps==='string'&&/^\d{1,4}$/.test(a.loanFeeBps))&&(a.gasUsdc===null||decimal(a.gasUsdc))))return false;
  // A net estimate is only allowed when both explicit costs exist.
  const hasCosts=a.loanFeeBps!==null&&a.gasUsdc!==null;
  return data.routes.every(r=>r.status!=='quoted'||(hasCosts?r.estimatedNetUsdc!==null:r.estimatedNetUsdc===null));
}
function validateInput(input){
  const value=input.value;
  let message='';
  if(input.name==='loanFeeBps'){
    if(value!==''&&(!/^\d{1,4}$/.test(value)||Number(value)>1000))message='Enter a whole number from 0 to 1000, or leave blank.';
  }else if(value!==''||input.name==='amount'){
    if(!/^\d{1,6}(?:\.\d{1,6})?$/.test(value))message='Enter an amount with up to six decimal places.';
    else{
      const [whole,fraction='']=value.split('.');
      const units=BigInt(whole)*1000000n+BigInt(fraction.padEnd(6,'0'));
      if(units>(100000n*1000000n)||(input.name==='amount'&&units===0n))message=input.name==='amount'?'Enter between 0.000001 and 100,000 USDC.':'Enter between 0 and 100,000 USDC, or leave blank.';
    }
  }
  input.setCustomValidity(message);
  if(message)input.setAttribute('aria-invalid','true');else input.removeAttribute('aria-invalid');
  return !message;
}
function clearContext(){context.hidden=true;context.replaceChildren();}
function snapshotContext(data){
  clearContext();
  const {loanFeeBps,gasUsdc}=data.assumptions;
  const summary=el('div','','snapshot-summary');
  summary.append(metric('Quoted amount',data.inputUsdc+' USDC'),metric('Loan fee assumption',loanFeeBps===null?'Not entered':loanFeeBps+' bps'),metric('Gas assumption',gasUsdc===null?'Not entered':gasUsdc+' USDC'));
  const details=el('details','','source-details');details.append(el('summary','Snapshot source'));
  const source=el('p','Block time: ');source.append(timeNode(data.block.timestamp));
  const completed=el('p','Scan completed: ');completed.append(timeNode(data.scannedAt));
  details.append(source,completed,el('p','Block hash: '+data.block.hash,'hash'),el('p',completionLabel(data)));
  if(data.observedHead){
    const final=el('p','Completion head: block '+data.observedHead.number+' · ');final.append(timeNode(data.observedHead.timestamp));
    details.append(final,el('p','Completion head hash: '+data.observedHead.hash,'hash'));
  }
  context.append(summary,details);context.hidden=false;
}
function display(data,settings){
  if(!validScan(data))throw new Error('Unrecognized market response');
  const reference=data.loanFeeReference;
  feeReference.textContent=reference?.status==='observed'&&typeof reference.basisPoints==='string'&&/^\d{1,4}$/.test(reference.basisPoints)?'Aave V3 reports '+reference.basisPoints+' bps at this block. Loan availability not verified; this reference is not applied automatically.':'Aave V3 fee reference unavailable.';
  block.replaceChildren(el('strong','Block '+data.block.number),timeNode(data.block.timestamp));
  snapshotContext(data);
  quotes.replaceChildren();quotes.classList.remove('empty');
  for(const route of data.routes){
    const row=el('article','','route');const title=el('div','','route-name');title.append(el('strong',route.buy),el('small','Then '+route.sell));row.append(title);
    if(route.status!=='quoted'){
      row.append(el('p','Quote unavailable: '+(typeof route.reason==='string'?route.reason:'no usable price returned.'),'unsupported route-reason'));quotes.append(row);continue;
    }
    row.append(metric('Returned USDC',route.outputUsdc));
    row.append(metric('Gross spread USDC',signed(route.grossSpreadUsdc),quoteStyle(route.grossSpreadUsdc)));
    const net=route.estimatedNetUsdc;
    row.append(metric('What-if net USDC',net===null?'Unknown':signed(net),net===null?'unsupported':quoteStyle(net)));
    quotes.append(row);
  }
  const quoted=data.routes.filter(r=>r.status==='quoted').length;
  const baseMessage=quoted===data.routes.length?'All '+quoted+' routes quoted.':quoted===0?'No usable quotes.':quoted+' of '+data.routes.length+' routes quoted.';
  const message=baseMessage+' '+completionLabel(data)+' '+(data.assumptions.loanFeeBps===null||data.assumptions.gasUsdc===null?'Net estimate withheld (what-if): enter both costs.':'What-if net uses your cost assumptions, not measured execution costs.')+' Loan availability and execution are unverified.';
  lastSnapshot={message,settings};status.textContent=message;
}
for(const input of inputs){
  input.addEventListener('input',()=>{
    validateInput(input);
    if(lastSnapshot&&!scanning){
      const unchanged=inputs.every(field=>lastSnapshot.settings.get(field.name)===field.value);
      status.textContent=unchanged?lastSnapshot.message:'Settings changed. Displayed results still use the previous snapshot settings.';
    }
  });
  input.addEventListener('blur',()=>validateInput(input));
}
form.addEventListener('submit',async e=>{
  e.preventDefault();
  if(scanning)return;
  if(!inputs.map(validateInput).every(Boolean)){form.reportValidity();return;}
  // Capture settings before disabling inputs; disabled controls are omitted from FormData.
  const params=new URLSearchParams(new FormData(form));
  scanning=true;lastSnapshot=null;
  for(const input of inputs)input.disabled=true;
  button.disabled=true;button.textContent='Scanning…';quotes.setAttribute('aria-busy','true');
  feeReference.textContent='Reading Aave V3 fee reference…';status.textContent='Reading public Base state…';block.textContent='Waiting for a block';clearContext();quotes.classList.add('empty');quotes.textContent='Waiting for fresh quotes.';
  try{
    const r=await fetch('/api/scan?'+params,{cache:'no-store',signal:AbortSignal.timeout(100000)});
    const data=await r.json();
    if(!r.ok)throw new Error(typeof data?.error==='string'?data.error:'Scan failed');
    display(data,params);
  }catch(e){
    feeReference.textContent='No verified current fee reference.';status.textContent='Scan unavailable: '+(e.name==='TimeoutError'?'request timed out':e.message);quotes.classList.add('empty');quotes.textContent='No market snapshot returned. Try again.';block.textContent='No verified current block';clearContext();
  }finally{
    scanning=false;for(const input of inputs)input.disabled=false;button.disabled=false;button.textContent='Scan Base →';quotes.removeAttribute('aria-busy');
  }
});
const historyEl=document.querySelector('#history'), historyStatus=document.querySelector('#history-status'), historyButton=document.querySelector('#history-refresh');
let historyLoading=false;
async function loadHistory(){
 if(historyLoading)return;
 historyLoading=true;historyButton.disabled=true;historyButton.textContent='Reading…';historyEl.setAttribute('aria-busy','true');historyStatus.textContent='Reading local history…';
 historyEl.classList.add('empty');historyEl.textContent='Reading local history…';
 try{
  const result=await fetch('/api/history',{cache:'no-store',signal:AbortSignal.timeout(10000)});
  if(!result.ok)throw Error('History unavailable');
  const data=await result.json();
  if(!Array.isArray(data?.records))throw Error('Malformed history');
  const limit=100;const records=data.records.slice(0,limit).filter(r=>validScan(r,{history:true}));
  const rejected=(Number.isSafeInteger(data.rejected)&&data.rejected>=0?data.rejected:0)+Math.min(data.records.length,limit)-records.length;
  historyStatus.textContent=records.length+' historical snapshot'+(records.length===1?'':'s')+(rejected?' · '+rejected+' invalid record(s) ignored.':'.');
  if(!records.length){historyEl.textContent='No usable recorded watcher scans yet.';return;}
  historyEl.replaceChildren();historyEl.classList.remove('empty');
  for(const scan of records){
   const row=el('article','','route history-row');
   const title=el('div','','route-name');title.append(el('strong','Block '+scan.block.number),timeNode(scan.block.timestamp),el('small',scan.inputUsdc+' USDC · Historical'),el('small',completionLabel(scan)));
   row.append(title);
   for(const route of scan.routes)row.append(metric(route.buy+' first · gross',route.status==='quoted'?signed(route.grossSpreadUsdc)+' USDC':'Unavailable',route.status==='quoted'?quoteStyle(route.grossSpreadUsdc):'unsupported'));
   historyEl.append(row);
  }
 }catch{historyStatus.textContent='History unavailable.';historyEl.textContent='Local history could not be loaded. Refresh to retry.';}
 finally{historyLoading=false;historyButton.disabled=false;historyButton.textContent='Refresh';historyEl.removeAttribute('aria-busy');}
}
historyButton.addEventListener('click',loadHistory);
loadHistory();

// Historical local summary of the bounded dynamic path archive. This section
// never requests a live dynamic scan; the backend serves the recorded review.
const triangleEl=document.querySelector('#triangle-review');
const triangleStatus=document.querySelector('#triangle-status');
const triangleBlock=document.querySelector('#triangle-block');
const triangleButton=document.querySelector('#triangle-refresh');
const triangleCounts=['possibleCycles','prunedCycles','blockedCycles','attemptedClosures','quotedCycles','failedClosures'];
const triangleMoney=['bestGrossUsdcUnits','bestNetUsdcUnits','counterfactualZeroFeeWithGasUnits'];
const triangleAssets=new Set(['WETH','cbBTC','EURC','USDbC','cbETH','wstETH','rETH','bridgedDAI','bridgedUSDT']);
let triangleLoading=false;
function countValue(value){return Number.isSafeInteger(value)&&value>=0;}
function rawUsdc(value){
  return typeof value==='string'&&/^(?:0|-?[1-9]\d{0,77})$/.test(value);
}
function rawUnitText(value){
  if(value===null)return 'Unavailable';
  const n=BigInt(value),abs=n<0n?-n:n;
  const whole=abs/1000000n,rest=String(abs%1000000n).padStart(6,'0').replace(/0+$/,'');
  return (n<0n?'-':n>0n?'+':'')+whole+(rest?'.'+rest:'')+' USDC';
}
function unitStyle(value){
  if(value===null)return 'unsupported';
  const n=BigInt(value);return n<0n?'negative':n>0n?'positive':'neutral';
}
function validHistoricalTime(value){
  return typeof value==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value)&&
    Number.isFinite(Date.parse(value))&&new Date(value).toISOString()===value;
}
function validTriangleReview(data){
  if(!data||data.mode!=='historical_triangle_review'||data.chainId!==8453||data.executable!==false||
    typeof data.blockNumber!=='string'||!/^[1-9]\d{0,15}$/.test(data.blockNumber)||!validHistoricalTime(data.blockTimestamp)||
    typeof data.notice!=='string'||!data.notice||data.notice.length>4000||!Array.isArray(data.samples)||
    data.samples.length<1||data.samples.length>12||!data.total)return false;
  let completed=0,unavailable=0,quotesTotal=0,positiveLowerBound=0,positiveUpperBound=0;
  for(const sample of data.samples){
    if(!sample||typeof sample.label!=='string'||!sample.label||sample.label.length>100||
      !decimal(sample.amountUsdc)||typeof sample.source!=='string'||!/^[a-zA-Z0-9_.-]{1,160}\.json$/.test(sample.source)||
      !['observed_partial','observed_complete','unavailable'].includes(sample.status)||
      !triangleMoney.every(key=>sample[key]===null||rawUsdc(sample[key])))return false;
    if(sample.status==='unavailable'){
      if(!triangleCounts.every(key=>sample[key]===null||(key==='quotedCycles'&&sample[key]===0))||!triangleMoney.every(key=>sample[key]===null)||
        ![null,0].includes(sample.originalAssessmentMismatchCount))return false;
      unavailable++;continue;
    }
    if(!triangleCounts.every(key=>countValue(sample[key]))||
      !countValue(sample.originalAssessmentMismatchCount)||sample.originalAssessmentMismatchCount>sample.quotedCycles||
      sample.possibleCycles!==sample.prunedCycles+sample.blockedCycles+sample.attemptedClosures||
      sample.attemptedClosures!==sample.quotedCycles+sample.failedClosures)return false;
    if((sample.quotedCycles===0&&triangleMoney.some(key=>sample[key]!==null))||
      (sample.quotedCycles>0&&sample.bestGrossUsdcUnits===null))return false;
    // Net and the zero-loan-fee counterfactual may be absent, but if known,
    // neither can exceed gross when costs are nonnegative. These are maxima
    // over recorded quotes only, not an exhaustive optimum.
    const gross=sample.bestGrossUsdcUnits===null?null:BigInt(sample.bestGrossUsdcUnits);
    if(gross!==null&&triangleMoney.slice(1).some(key=>sample[key]!==null&&BigInt(sample[key])>gross))return false;
    completed++;quotesTotal+=sample.quotedCycles;
    if(gross!==null&&gross>0n){positiveLowerBound++;positiveUpperBound+=sample.quotedCycles;}
  }
  const totals=data.total;
  return countValue(totals.completedSamples)&&countValue(totals.unavailableSamples)&&countValue(totals.quotedCycles)&&countValue(totals.grossPositiveCount)&&
    Number.isSafeInteger(quotesTotal)&&totals.completedSamples===completed&&totals.unavailableSamples===unavailable&&
    totals.quotedCycles===quotesTotal&&totals.grossPositiveCount>=positiveLowerBound&&totals.grossPositiveCount<=positiveUpperBound;
}
function validBestPath(path){
  if(!path||!Array.isArray(path.tokenOrder)||path.tokenOrder.length!==4||
    path.tokenOrder[0]!=='USDC'||path.tokenOrder[3]!=='USDC'||
    !triangleAssets.has(path.tokenOrder[1])||!triangleAssets.has(path.tokenOrder[2])||path.tokenOrder[1]===path.tokenOrder[2]||
    !Array.isArray(path.venueOrder)||path.venueOrder.length!==3||
    !Array.from(path.venueOrder).every(v=>typeof v==='string'&&/^[a-zA-Z0-9][a-zA-Z0-9 ._-]{0,79}$/.test(v))||
    !Array.isArray(path.poolIds)||path.poolIds.length!==3||
    !Array.from(path.poolIds).every(a=>typeof a==='string'&&/^0x[0-9a-f]{40}$/i.test(a)&&!/^(?:0x)0{40}$/i.test(a)))return false;
  return new Set(path.poolIds.map(a=>a.toLowerCase())).size===3;
}
function coverageCell(title,value){return metric(title,value===null?'Unavailable':String(value));}
function renderTriangleSample(sample,blockNumber,blockTimestamp){
  const article=el('article','','triangle-sample');
  const head=el('div','','triangle-sample-head');
  const title=el('div');title.append(el('h3',sample.label),el('p',sample.amountUsdc+' USDC starting amount','quiet'));
  const state=sample.status==='unavailable'?'Report unavailable':sample.status==='observed_partial'?'Observed · partial coverage':'Observed · bounded coverage';
  head.append(title,el('span',state,'triangle-state'+(sample.status==='unavailable'?' triangle-state-unavailable':'')));
  article.append(head);
  if(sample.status==='unavailable'){
    article.append(el('p','No recorded results for this sample. Outcomes and coverage are unavailable, not zero.','quiet'));
  }else{
    article.append(el('p',sample.quotedCycles+' quoted cycles of '+sample.possibleCycles+' possible at this registered graph.','triangle-coverage-note'));
  }
  const values=el('div','','triangle-money');
  const corrected=sample.originalAssessmentMismatchCount>0;
  values.append(
    metric('Best gross spread',rawUnitText(sample.bestGrossUsdcUnits),unitStyle(sample.bestGrossUsdcUnits)),
    metric(corrected?'Best net · reclassified':'Best net estimate',rawUnitText(sample.bestNetUsdcUnits),unitStyle(sample.bestNetUsdcUnits)),
    metric('Zero-loan-fee case · after gas',rawUnitText(sample.counterfactualZeroFeeWithGasUnits),unitStyle(sample.counterfactualZeroFeeWithGasUnits))
  );
  article.append(values);
  const path=sample.status!=='unavailable'&&sample.quotedCycles>0&&validBestPath(sample.bestPath)?sample.bestPath:null;
  if(path){
    const route=el('div','','triangle-path');
    route.append(el('small','Best quoted path, not executed'),el('strong',path.tokenOrder.join(' → ')),
      el('p',path.venueOrder.join(' → '),'quiet'));
    article.append(route);
  }else if(sample.status!=='unavailable'&&sample.quotedCycles>0)article.append(el('p','Best quoted path detail unavailable.','quiet'));
  // A corrected label must be visible even when the details stay collapsed.
  if(corrected)article.append(el('p','Offline reclassification: '+sample.originalAssessmentMismatchCount+' original assessment(s) differ from the current gate.','triangle-correction'));
  const details=el('details','','triangle-details');
  details.append(el('summary','Coverage & evidence'));
  const coverage=el('div','','triangle-counts');
  coverage.append(coverageCell('Possible cycles',sample.possibleCycles),coverageCell('Pruned / unsearched',sample.prunedCycles),
    coverageCell('Blocked before closing',sample.blockedCycles),coverageCell('Attempted closures',sample.attemptedClosures),
    coverageCell('Quoted cycles',sample.status==='unavailable'?null:sample.quotedCycles),coverageCell('Failed closing quotes',sample.failedClosures));
  details.append(coverage);
  if(sample.status!=='unavailable'){
    details.append(el('p','Best values are maxima among observed quotes. Pruned, blocked or failed paths can hide other outcomes. The search is not exhaustive.','quiet'));
    if(corrected){
      details.append(el('p','Original stored assessment mismatch: '+sample.originalAssessmentMismatchCount+' route(s). Original records and labels are preserved. The net estimate above comes from offline reclassification by the current gate, not a changed quote, new RPC read or original stored assessment.','triangle-correction'));
    }else details.append(el('p','Original/current gate mismatch count: '+sample.originalAssessmentMismatchCount+'.','quiet'));
  }else details.append(el('p','No report was available to compare original and current gate assessments.','quiet'));
  const provenance=el('p','Block '+blockNumber+' · ');provenance.append(timeNode(blockTimestamp));
  const source=el('p','Archived source: ');source.append(el('code',sample.source));
  details.append(provenance,source);
  if(path){
    const pools=el('ol','','triangle-pools');
    for(const pool of path.poolIds){const item=el('li');item.append(el('code',pool));pools.append(item);}
    details.append(el('p','Best quoted path · pool identifiers in leg order'),pools);
  }
  article.append(details);
  return article;
}
function renderSixFamilyReview(data,blockNumber,blockTimestamp,originalQuotes){
  const section=el('section','','six-family-review');
  section.append(el('h3','Expanded six-family search'));
  const c=data?.counts;
  const valid=data?.mode==='historical_six_family_comparison'&&data.graphProfile==='base-historical-six-family-v1'&&
    data.executable===false&&data.blockNumber===blockNumber&&data.blockTimestamp===blockTimestamp&&
    data.amountUsdc==='100'&&Array.isArray(data.assetPair)&&data.assetPair.join('/')==='WETH/cbBTC'&&
    c&&['possibleCycles','prunedCycles','blockedCycles','attemptedClosures','quotedCycles','failedClosures','repeated','additional','conflicting','grossPositive'].every(k=>countValue(c[k]))&&
    c.possibleCycles===c.prunedCycles+c.blockedCycles+c.attemptedClosures&&c.attemptedClosures===c.quotedCycles+c.failedClosures&&
    c.quotedCycles===c.repeated+c.additional+c.conflicting&&c.conflicting===0&&c.grossPositive===0&&c.additional===2&&c.repeated<=originalQuotes&&
    countValue(data.requestCount)&&countValue(data.elapsedMs)&&data.elapsedMs>0&&
    rawUsdc(data.bestGrossUsdcUnits)&&rawUsdc(data.bestNetUsdcUnits)&&BigInt(data.bestGrossUsdcUnits)<0n&&
    BigInt(data.bestNetUsdcUnits)<=BigInt(data.bestGrossUsdcUnits)&&
    Array.isArray(data.additionalPaths)&&data.additionalPaths.length===c.additional&&c.additional<=10&&
    data.additionalPaths.every(r=>validBestPath(r.bestPath)&&r.bestPath.venueOrder.includes('uniswap-v2')&&
      [r.grossUsdcUnits,r.netUsdcUnits,r.zeroFeeWithGasUsdcUnits].every(rawUsdc)&&BigInt(r.grossUsdcUnits)<0n&&
      BigInt(r.netUsdcUnits)<=BigInt(r.zeroFeeWithGasUsdcUnits)&&BigInt(r.zeroFeeWithGasUsdcUnits)<=BigInt(r.grossUsdcUnits))&&
    [data.source,data.baselineSource].every(v=>typeof v==='string'&&/^[a-zA-Z0-9_.-]{1,160}\.json$/.test(v))&&
    [data.sourceSHA256,data.baselineSHA256].every(v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v))&&
    typeof data.notice==='string'&&data.notice.length<1500;
  if(!valid){section.append(el('p','Expanded archived comparison unavailable. Prior results are unchanged.','quiet'));return section;}
  section.append(el('p','WETH / cbBTC · 100 USDC · same historical block · partial coverage','quiet'));
  const counts=el('div','','triangle-rollup');
  counts.append(metric('Repeated exactly',String(c.repeated)),metric('Additional paths',String(c.additional)),metric('Gross-positive',String(c.grossPositive)));
  section.append(counts,el('p',c.quotedCycles+' total expanded quotes; repeats are not added to the original '+originalQuotes+'. Both additional paths lost money before costs.','triangle-result-note'));
  const metrics=el('div','','triangle-money');
  metrics.append(metric('Best gross',rawUnitText(data.bestGrossUsdcUnits),'negative'),metric('Best net estimate',rawUnitText(data.bestNetUsdcUnits),'negative'),
    metric('Recorded read duration',(data.elapsedMs/1000).toFixed(3)+' s'));
  section.append(metrics,el('p',data.requestCount+' historical RPC reads. This is measured archive acquisition, not live execution speed.','quiet'));
  const details=el('details','','triangle-details');details.append(el('summary','Compare additional paths & evidence'));
  for(const row of data.additionalPaths){
    const route=el('div','','triangle-path');
    route.append(el('strong',row.bestPath.tokenOrder.join(' → ')),el('p',row.bestPath.venueOrder.join(' → '),'quiet'));
    const money=el('div','','triangle-money');money.append(metric('Gross',rawUnitText(row.grossUsdcUnits),'negative'),
      metric('Net estimate',rawUnitText(row.netUsdcUnits),'negative'),metric('Zero loan fee · with gas',rawUnitText(row.zeroFeeWithGasUsdcUnits),'negative'));
    route.append(money);const pools=el('ol','','triangle-pools');
    for(const pool of row.bestPath.poolIds){const li=el('li');li.append(el('code',pool));pools.append(li);}
    route.append(pools);details.append(route);
  }
  const coverage=el('div','','triangle-counts');
  for(const [label,k] of [['Possible','possibleCycles'],['Pruned','prunedCycles'],['Blocked','blockedCycles'],['Attempted closures','attemptedClosures'],['Quoted','quotedCycles'],['Failed closures','failedClosures']])coverage.append(coverageCell(label,c[k]));
  details.append(coverage,el('p',data.notice,'quiet'),el('p','Expanded archive: '+data.source,'quiet'),el('code',data.sourceSHA256),
    el('p','Baseline archive: '+data.baselineSource,'quiet'),el('code',data.baselineSHA256));
  section.append(details);return section;
}
function renderExpandedAssetReview(data,blockNumber,blockTimestamp,originalQuotes){
  const section=el('section','','expanded-asset-review');
  section.append(el('h3','Additional asset research'));
  const c=data?.counts,paths=data?.paths;
  const valid=data?.mode==='historical_expanded_asset_sample'&&data.executable===false&&
    data.blockNumber===blockNumber&&data.blockTimestamp===blockTimestamp&&
    data.amountUsdc==='1000'&&Array.isArray(data.assetPair)&&data.assetPair.join('/')==='WETH/wstETH'&&
    c&&['registeredPools','unavailablePools','possibleCycles','prunedCycles','blockedCycles','attemptedClosures','quotedCycles','failedClosures','grossPositive'].every(k=>countValue(c[k]))&&
    c.possibleCycles===c.prunedCycles+c.blockedCycles+c.attemptedClosures&&c.attemptedClosures===c.quotedCycles+c.failedClosures&&
    c.grossPositive===0&&c.quotedCycles===21&&Array.isArray(paths)&&paths.length===c.quotedCycles&&
    countValue(data.requestCount)&&countValue(data.elapsedMs)&&data.elapsedMs>0&&
    rawUsdc(data.bestGrossUsdcUnits)&&rawUsdc(data.bestNetUsdcUnits)&&
    paths.every(r=>validBestPath(r.bestPath)&&r.bestPath.tokenOrder.slice(1,-1).sort().join('/')==='WETH/wstETH'&&
      [r.grossUsdcUnits,r.netUsdcUnits,r.zeroFeeWithGasUsdcUnits].every(rawUsdc)&&BigInt(r.grossUsdcUnits)<0n&&
      BigInt(r.netUsdcUnits)<=BigInt(r.zeroFeeWithGasUsdcUnits)&&BigInt(r.zeroFeeWithGasUsdcUnits)<=BigInt(r.grossUsdcUnits)&&
      BigInt(r.grossUsdcUnits)<=BigInt(data.bestGrossUsdcUnits)&&BigInt(r.netUsdcUnits)<=BigInt(data.bestNetUsdcUnits))&&
    paths.some(r=>r.grossUsdcUnits===data.bestGrossUsdcUnits)&&paths.some(r=>r.netUsdcUnits===data.bestNetUsdcUnits)&&
    new Set(paths.map(r=>r.bestPath.tokenOrder.join(':')+':'+r.bestPath.poolIds.map(a=>a.toLowerCase()).join(':'))).size===paths.length&&
    data.source==='base-2026-12-30-expanded-triangle-1-result.json'&&typeof data.sourceSHA256==='string'&&/^[a-f0-9]{64}$/.test(data.sourceSHA256)&&
    typeof data.notice==='string'&&data.notice.length<1500;
  if(!valid){section.append(el('p','Additional asset archive unavailable. Prior results are unchanged.','quiet'));return section;}
  section.append(el('p','WETH / wstETH · 1,000 USDC · same historical block · partial coverage','quiet'));
  const counts=el('div','','triangle-rollup');
  counts.append(metric('Additional paths',String(c.quotedCycles)),metric('Gross-positive',String(c.grossPositive)),metric('Actual read receipts',String(data.requestCount)));
  section.append(counts,el('p','All '+c.quotedCycles+' additional quotes had negative gross spread. Separate from the original '+originalQuotes+'-quote archive.','triangle-result-note'));
  const metrics=el('div','','triangle-money');
  metrics.append(metric('Best gross',rawUnitText(data.bestGrossUsdcUnits),'negative'),metric('Best net estimate',rawUnitText(data.bestNetUsdcUnits),'negative'),
    metric('Recorded read duration',(data.elapsedMs/1000).toFixed(3)+' s'));
  section.append(metrics);
  const details=el('details','','triangle-details');details.append(el('summary','Inspect all '+c.quotedCycles+' additional paths & evidence'));
  const coverage=el('div','','triangle-counts');
  for(const [label,k] of [['Registered pools','registeredPools'],['Unavailable pools','unavailablePools'],['Possible','possibleCycles'],['Pruned','prunedCycles'],['Blocked','blockedCycles'],['Attempted closures','attemptedClosures'],['Quoted','quotedCycles'],['Failed closures','failedClosures']])coverage.append(coverageCell(label,c[k]));
  details.append(coverage);
  for(const row of paths){
    const route=el('div','','triangle-path expanded-asset-path');
    route.append(el('strong',row.bestPath.tokenOrder.join(' → ')),el('p',row.bestPath.venueOrder.join(' → '),'quiet'));
    const costs=el('div','','triangle-money');
    costs.append(metric('Gross',rawUnitText(row.grossUsdcUnits),'negative'),metric('Net estimate',rawUnitText(row.netUsdcUnits),'negative'),
      metric('Zero loan fee · with gas',rawUnitText(row.zeroFeeWithGasUsdcUnits),'negative'));
    route.append(costs);
    const pools=el('ol','','triangle-pools');
    for(const pool of row.bestPath.poolIds){const li=el('li');li.append(el('code',pool));pools.append(li);}
    route.append(pools);details.append(route);
  }
  details.append(el('p',data.notice,'quiet'),el('p','Archive: '+data.source,'quiet'),el('code',data.sourceSHA256));
  section.append(details);return section;
}
function renderTriangleReview(data){
  if(!validTriangleReview(data))throw Error('Invalid historical path review');
  triangleBlock.replaceChildren(el('strong','Block '+data.blockNumber),timeNode(data.blockTimestamp));
  triangleEl.replaceChildren();triangleEl.classList.remove('empty');
  const {total}=data,summary=el('div','','triangle-rollup');
  summary.append(metric('Observed samples',total.completedSamples+' / '+data.samples.length),
    metric('Gross-quoted cycles',String(total.quotedCycles)),metric('Gross-positive cycles',String(total.grossPositiveCount),total.grossPositiveCount===0?'neutral':'positive'));
  const allNegative=total.quotedCycles>0&&data.samples.every(s=>s.status==='unavailable'||s.quotedCycles===0||BigInt(s.bestGrossUsdcUnits)<0n);
  triangleEl.append(summary);
  if(allNegative)triangleEl.append(el('p','All '+total.quotedCycles+' recorded quotes had negative gross spread, before loan fees and execution costs.','triangle-result-note'));
  else triangleEl.append(el('p','Gross-positive counts describe recorded quotes only, not executable opportunities or realized profit.','triangle-result-note'));
  if(Object.hasOwn(data,'sixFamily'))triangleEl.append(renderSixFamilyReview(data.sixFamily,data.blockNumber,data.blockTimestamp,total.quotedCycles));
  for(const sample of data.samples)triangleEl.append(renderTriangleSample(sample,data.blockNumber,data.blockTimestamp));
  if(Object.hasOwn(data,'expandedAsset'))triangleEl.append(renderExpandedAssetReview(data.expandedAsset,data.blockNumber,data.blockTimestamp,total.quotedCycles));
  const limits=el('details','','triangle-details triangle-limits');limits.append(el('summary','Research limitations'),el('p',data.notice));
  triangleEl.append(limits);
  triangleStatus.textContent=total.completedSamples+' completed observations, '+total.unavailableSamples+' unavailable · Historical only';
}
async function loadTriangleReview(){
  if(triangleLoading)return;
  triangleLoading=true;triangleButton.disabled=true;triangleButton.textContent='Reading…';triangleEl.setAttribute('aria-busy','true');
  triangleBlock.textContent='Archived review';triangleStatus.textContent='Reading archived observations…';triangleEl.classList.add('empty');triangleEl.textContent='Reading local historical review…';
  try{
    const response=await fetch('/api/triangle-review',{method:'GET',cache:'no-store',signal:AbortSignal.timeout(10000)});
    if(!response.ok)throw Error('Historical review unavailable');
    renderTriangleReview(await response.json());
  }catch{
    triangleBlock.textContent='Archived review';triangleStatus.textContent='Historical review unavailable';
    triangleEl.classList.add('empty');triangleEl.textContent='No verified archived path summary is available. Reload the record to retry.';
  }finally{
    triangleLoading=false;triangleButton.disabled=false;triangleButton.textContent='Reload record';triangleEl.removeAttribute('aria-busy');
  }
}
triangleButton.addEventListener('click',loadTriangleReview);
loadTriangleReview();

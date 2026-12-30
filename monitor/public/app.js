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
function validRoute(route,{history=false}={}){
  if(!route||typeof route.buy!=='string'||typeof route.sell!=='string'||!['quoted','unavailable'].includes(route.status))return false;
  if(route.status==='unavailable')return true;
  if(!decimal(route.outputUsdc)||!decimal(route.grossSpreadUsdc,{signed:true}))return false;
  if(history)return true;
  return (route.estimatedNetUsdc===null||decimal(route.estimatedNetUsdc,{signed:true}));
}
function validScan(data,{history=false}={}){
  if(!data||data.mode!=='read_only'||data.chainId!==8453||!validBlock(data.block)||!decimal(data.inputUsdc)||!['complete','partial','unavailable'].includes(data.status)||!Array.isArray(data.routes)||data.routes.length<1||data.routes.length>20||!data.routes.every(r=>validRoute(r,{history})))return false;
  if(history)return true;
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
  details.append(source,completed,el('p','Block hash: '+data.block.hash,'hash'));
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
    row.append(metric('Gross spread USDC',signed(route.grossSpreadUsdc),sign(route.grossSpreadUsdc)));
    const net=route.estimatedNetUsdc;
    row.append(metric('Estimated net USDC',net===null?'Unknown':signed(net),net===null?'unsupported':sign(net)));
    quotes.append(row);
  }
  const quoted=data.routes.filter(r=>r.status==='quoted').length;
  const baseMessage=quoted===data.routes.length?'All '+quoted+' routes quoted.':quoted===0?'No usable quotes.':quoted+' of '+data.routes.length+' routes quoted.';
  const message=baseMessage+' '+(data.assumptions.loanFeeBps===null||data.assumptions.gasUsdc===null?'Net estimate withheld: enter both costs.':'Net estimate uses your cost assumptions, not measured execution costs.');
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
   const title=el('div','','route-name');title.append(el('strong','Block '+scan.block.number),timeNode(scan.block.timestamp),el('small',scan.inputUsdc+' USDC · Historical'));
   row.append(title);
   for(const route of scan.routes)row.append(metric(route.buy+' first · gross',route.status==='quoted'?signed(route.grossSpreadUsdc)+' USDC':'Unavailable',route.status==='quoted'?sign(route.grossSpreadUsdc):'unsupported'));
   historyEl.append(row);
  }
 }catch{historyStatus.textContent='History unavailable.';historyEl.textContent='Local history could not be loaded. Refresh to retry.';}
 finally{historyLoading=false;historyButton.disabled=false;historyButton.textContent='Refresh';historyEl.removeAttribute('aria-busy');}
}
historyButton.addEventListener('click',loadHistory);
loadHistory();

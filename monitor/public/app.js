'use strict';
const form=document.querySelector('#scan'), status=document.querySelector('#status'), block=document.querySelector('#block'), quotes=document.querySelector('#quotes'), button=form.querySelector('button');
function el(tag,text='',cls=''){const node=document.createElement(tag);node.textContent=text;if(cls)node.className=cls;return node;}
function metric(title,value){const wrap=el('div'),caption=el('small',title),numeric=el('span',value,'number');wrap.append(caption,numeric);return wrap;}
function display(data){
  const feeReference=document.querySelector('#fee-reference');
  const reference=data.loanFeeReference;
  feeReference.textContent=reference?.status==='observed'?'Aave V3 protocol fee at this block: '+reference.basisPoints+' bps. Loan availability not verified; not automatically applied.':'Aave V3 fee reference unavailable.';
  block.textContent='Block '+data.block.number+' · '+new Date(data.block.timestamp).toISOString().slice(11,19)+' UTC';
  quotes.replaceChildren();quotes.classList.remove('empty');
  for(const route of data.routes){
    const row=el('article','','route');const title=el('div');title.append(el('strong',route.buy),el('small','→ '+route.sell));row.append(title);
    if(route.status!=='quoted'){row.append(el('p',route.reason,'unsupported'));quotes.append(row);continue;}
    row.append(metric('Returned USDC',route.outputUsdc));
    const gross=metric('Gross spread USDC',route.grossSpreadUsdc);gross.lastChild.classList.add(route.grossSpreadUsdc.startsWith('-')?'negative':'positive');row.append(gross);
    const net=metric('After assumed costs',route.estimatedNetUsdc===null?'Unknown':route.estimatedNetUsdc);
    net.lastChild.classList.add(route.estimatedNetUsdc===null?'unsupported':route.estimatedNetUsdc.startsWith('-')?'negative':'positive');row.append(net);quotes.append(row);
  }
  status.textContent=(data.status==='complete'?'Both routes quoted.':data.status==='partial'?'Only one route could be quoted.':'No usable quotes.')+' '+(data.assumptions.loanFeeBps===null||data.assumptions.gasUsdc===null?'Net estimate withheld: enter both costs.':'Net estimate uses your cost assumptions.');
}
form.addEventListener('submit',async e=>{
  e.preventDefault();document.querySelector('#fee-reference').textContent='Reading Aave V3 fee reference…';button.disabled=true;status.textContent='Reading public Base state…';block.textContent='Waiting for a block';quotes.classList.add('empty');quotes.textContent='Waiting for fresh quotes.';
  try{const params=new URLSearchParams(new FormData(form));const r=await fetch('/api/scan?'+params,{cache:'no-store',signal:AbortSignal.timeout(80000)});const data=await r.json();if(!r.ok)throw new Error(data.error||'Scan failed');display(data);}
  catch(e){document.querySelector('#fee-reference').textContent='No verified current fee reference.';status.textContent='Scan unavailable: '+e.message;quotes.textContent='No current market result. Try again.';block.textContent='No verified current block';}
  finally{button.disabled=false;}
});

const historyEl=document.querySelector('#history');
async function loadHistory(){
 historyEl.classList.add('empty');historyEl.textContent='Reading local history…';
 try{
  const result=await fetch('/api/history',{cache:'no-store'});
  if(!result.ok)throw Error('History unavailable');
  const data=await result.json();
  if(!data.records.length){historyEl.textContent='No recorded watcher scans yet.';return;}
  historyEl.replaceChildren();historyEl.classList.remove('empty');
  for(const scan of data.records){
   const row=el('article','','route');
   const title=el('div');title.append(el('strong','Block '+scan.block.number),el('small',scan.block.timestamp+' · '+scan.inputUsdc+' USDC'));
   row.append(title);
   for(const route of scan.routes)row.append(metric(route.buy.split(' · ')[0]+' first',route.status==='quoted'?route.grossSpreadUsdc+' USDC gross':'Unavailable'));
   historyEl.append(row);
  }
  if(data.rejected)historyEl.append(el('p',data.rejected+' invalid record(s) ignored.'));
 }catch{historyEl.textContent='Local history could not be loaded.';}
}
document.querySelector('#history-refresh').addEventListener('click',loadHistory);
loadHistory();

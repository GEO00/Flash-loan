/**
 * Lightweight offline controller/DOM contract smoke tests. Fixture responses
 * carry recorded coverage shapes and synthetic path labels/addresses for UI
 * testing only; no browser, public RPC, service, or transaction is used.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';

const app=await readFile(new URL('../public/app.js',import.meta.url),'utf8');
const html=await readFile(new URL('../public/index.html',import.meta.url),'utf8');
const source='base-2026-12-30-triangle-result.json';
const path=(a='WETH',b='cbBTC')=>({tokenOrder:['USDC',a,b,'USDC'],
  venueOrder:['uniswap-v3','pancakeswap-v3','aerodrome-classic'],
  poolIds:[1,2,3].map(i=>'0x'+String(i).repeat(40))});
function observed(overrides={}){
 return {label:'WETH / cbBTC',amountUsdc:'100',status:'observed_partial',possibleCycles:8550,prunedCycles:7274,
  blockedCycles:1242,attemptedClosures:34,quotedCycles:30,failedClosures:4,bestGrossUsdcUnits:'-25354',
  bestNetUsdcUnits:'-125354',counterfactualZeroFeeWithGasUnits:'-75354',originalAssessmentMismatchCount:0,
  source,bestPath:path(),...overrides};
}
function absent(){
 return {label:'EURC / USDbC',amountUsdc:'1000',status:'unavailable',possibleCycles:null,prunedCycles:null,
  blockedCycles:null,attemptedClosures:null,quotedCycles:0,failedClosures:null,bestGrossUsdcUnits:null,
  bestNetUsdcUnits:null,counterfactualZeroFeeWithGasUnits:null,originalAssessmentMismatchCount:0,source,bestPath:null};
}
function fixture(){
 return {mode:'historical_triangle_review',chainId:8453,blockNumber:'77189766',blockTimestamp:'2026-12-30T10:58:48.000Z',
  samples:[observed(),observed({amountUsdc:'1000',prunedCycles:7255,blockedCycles:1261,quotedCycles:29,failedClosures:5,
    bestGrossUsdcUnits:'-669552',bestNetUsdcUnits:'-1219552',counterfactualZeroFeeWithGasUnits:'-719552'}),
    absent(),observed({label:'WETH / cbETH',amountUsdc:'1000',possibleCycles:3648,prunedCycles:2682,
    blockedCycles:939,attemptedClosures:27,quotedCycles:22,failedClosures:5,bestGrossUsdcUnits:'-167222091',
    bestNetUsdcUnits:'-167772091',counterfactualZeroFeeWithGasUnits:'-167272091',originalAssessmentMismatchCount:22,
    source:'base-2026-12-30-expanded-triangle-0-result.json',bestPath:path('WETH','cbETH')})],
  total:{completedSamples:3,unavailableSamples:1,quotedCycles:81,grossPositiveCount:0},
  executable:false,notice:'Recorded observations, not executable opportunities.'};
}
class FakeElement{
 constructor(tag='div'){
  this.tagName=tag.toUpperCase();this.children=[];this.attrs=new Map();this.listeners=new Map();this.hidden=false;this.disabled=false;
  this._text='';this.className='';
  this.classList={add:(c)=>{this.className=[...new Set(this.className.split(/\s+/).filter(Boolean).concat(c))].join(' ');},
    remove:(c)=>{this.className=this.className.split(/\s+/).filter(x=>x&&x!==c).join(' ');}};
 }
 set textContent(s){this._text=String(s);this.children=[];}
 get textContent(){return this._text+this.children.map(c=>typeof c==='string'?c:c.textContent).join('');}
 // This test deliberately disallows HTML injection paths.
 set innerHTML(_){throw Error('innerHTML not allowed');}
 append(...nodes){this.children.push(...nodes);}
 replaceChildren(...nodes){this._text='';this.children=[...nodes];}
 addEventListener(name,fn){this.listeners.set(name,fn);}
 setAttribute(k,v){this.attrs.set(k,String(v));}
 removeAttribute(k){this.attrs.delete(k);}
 click(){return this.listeners.get('click')?.();}
 querySelector(){return this.button;}
 querySelectorAll(){return [];}
}
function elements(node,predicate){
 return (predicate(node)?[node]:[]).concat(node.children.flatMap(c=>typeof c==='string'?[]:elements(c,predicate)));
}
async function settle(){await new Promise(resolve=>setImmediate(resolve));await new Promise(resolve=>setImmediate(resolve));}
async function load(response,{ok=true}={}){
 const ids=new Map(),calls=[];
 const document={querySelector(id){if(!ids.has(id)){const e=new FakeElement();e.button=new FakeElement('button');ids.set(id,e);}return ids.get(id);},
  createElement(tag){return new FakeElement(tag);}};
 let next=response,available=ok;
 const fetch=async(url,options)=>{
  calls.push({url,method:options.method??'GET'});
  if(url==='/api/history')return {ok:true,json:async()=>({records:[],rejected:0})};
  if(url==='/api/triangle-review')return {ok:available,json:async()=>structuredClone(next)};
  throw Error('Unexpected external request');
 };
 vm.runInNewContext(app,{document,fetch,AbortSignal,URLSearchParams,FormData:class {},console});
 await settle();
 return {ids,calls,change(data){next=data;available=true;},fail(){available=false;}};
}

test('historical local section uses only GET and preserves scan/history markup; all four denominators rendered',async()=>{
 const {ids,calls}=await load(fixture());const section=ids.get('#triangle-review'),text=section.textContent;
 assert.ok(html.includes('id="scan-button"')&&html.includes('id="history"')&&html.includes('id="triangle-review"'));
 assert.deepEqual(calls.map(c=>c.url).sort(),['/api/history','/api/triangle-review']);assert.ok(calls.every(c=>c.method==='GET'));
 assert.match(ids.get('#triangle-status').textContent,/3 completed observations, 1 unavailable · Historical only/);
 assert.match(ids.get('#triangle-block').textContent,/77189766/);assert.match(ids.get('#triangle-block').textContent,/2026-12-30 10:58:48 UTC/);
 assert.match(text,/Gross-quoted cycles81/);assert.match(text,/Gross-positive cycles0/);
 assert.match(text,/All 81 recorded quotes had negative gross spread/);
 assert.match(text,/Best gross spread-0\.025354 USDC/);assert.match(text,/Best net estimate-0\.125354 USDC/);
 assert.match(text,/No recorded results for this sample/);
 assert.match(text,/Best net · reclassified-167\.772091 USDC/);
 assert.match(text,/Original stored assessment mismatch: 22 route/);
 assert.match(text,/stored labels|records and labels are preserved/);
 assert.match(text,/Possible cycles8550Pruned \/ unsearched7274Blocked before closing1242Attempted closures34Quoted cycles30Failed closing quotes4/);
 assert.equal(elements(section,n=>n.className==='triangle-sample').length,4);
 assert.ok(elements(section,n=>n.tagName==='DETAILS').length>=5);
 assert.match(text,/Best quoted path, not executedUSDC → WETH → cbBTC → USDC/);
 assert.ok(elements(section,n=>n.tagName==='CODE').some(n=>n.textContent==='0x'+'1'.repeat(40)));
 assert.equal(ids.get('#triangle-refresh').disabled,false);
 assert.equal(ids.get('#history').textContent,'No usable recorded watcher scans yet.');
});

test('malformed or nonhistorical response withheld and reload recovers without requesting a live scan',async()=>{
 const bad=fixture();bad.samples[0].possibleCycles=1;
 const {ids,calls,change,fail}=await load(bad);
 assert.match(ids.get('#triangle-status').textContent,/unavailable/);
 assert.match(ids.get('#triangle-review').textContent,/No verified archived path summary/);
 change(fixture());await ids.get('#triangle-refresh').click();await settle();
 assert.match(ids.get('#triangle-review').textContent,/All 81 recorded quotes/);
 fail();await ids.get('#triangle-refresh').click();await settle();
 assert.match(ids.get('#triangle-status').textContent,/unavailable/);
 assert.doesNotMatch(ids.get('#triangle-review').textContent,/81 recorded/);
 assert.equal(calls.filter(c=>c.url==='/api/triangle-review').length,3);
 assert.ok(calls.every(c=>c.method==='GET'));
 const invalid=fixture();invalid.executable=true;
 change(invalid);await ids.get('#triangle-refresh').click();await settle();
 assert.match(ids.get('#triangle-status').textContent,/unavailable/);
});

test('text is escaped through DOM textContent and malformed best-path details are withheld',async()=>{
 const dirty=fixture();dirty.samples[0].label='<img src=x onerror=alert(1)>';
 dirty.samples[0].bestPath.venueOrder[0]='<script>bad()</script>';
 const {ids}=await load(dirty);const section=ids.get('#triangle-review');
 assert.match(section.textContent,/<img src=x onerror=alert\(1\)>/);
 assert.match(section.textContent,/Best quoted path detail unavailable/);
 assert.doesNotMatch(section.textContent,/<script>bad/);
 assert.equal(elements(section,n=>n.tagName==='IMG'||n.tagName==='SCRIPT').length,0);
});

// Optional integration smoke from a real locally exported readTriangleReview
// response. The normal test above remains independent of evidence files.
if(process.env.FLASH_TRIANGLE_REVIEW_JSON)test('actual archived API summary renders all three quoted paths without a browser',async()=>{
 const payload=JSON.parse(await readFile(process.env.FLASH_TRIANGLE_REVIEW_JSON,'utf8'));
 const {ids}=await load(payload),section=ids.get('#triangle-review');
 assert.match(ids.get('#triangle-status').textContent,/3 completed observations, 1 unavailable/);
 assert.match(section.textContent,/All 81 recorded quotes had negative gross spread/);
 assert.equal(elements(section,n=>n.className==='triangle-path').length,5);
 assert.match(section.textContent,/32 total expanded quotes; repeats are not added to the original 81/);
 assert.match(section.textContent,/USDC → cbETH → WETH → USDC/);
 assert.match(section.textContent,/pancakeswap-v3/);
 assert.match(section.textContent,/Best net · reclassified-167\.772091 USDC/);
 assert.match(section.textContent,/Original stored assessment mismatch: 22 route/);
});

if(process.env.FLASH_TRIANGLE_REVIEW_JSON)test('actual expanded archive invalid or absent does not conceal the original results',async()=>{
 const payload=JSON.parse(await readFile(process.env.FLASH_TRIANGLE_REVIEW_JSON,'utf8'));
 const {ids,change}=await load(payload),section=ids.get('#triangle-review');
 for(const changeData of [x=>x.sixFamily=null,x=>x.sixFamily.counts.additional=32,x=>x.sixFamily.executable=true]){
  const bad=structuredClone(payload);changeData(bad);change(bad);await ids.get('#triangle-refresh').click();await settle();
  assert.match(section.textContent,/Expanded archived comparison unavailable/);
  assert.match(section.textContent,/All 81 recorded quotes/);
  assert.doesNotMatch(section.textContent,/123.214 s/);
 }
});

test('actual wstETH sample is separately rendered with all 21 routes; invalid archive does not replace baseline',async()=>{
 const {readTriangleReview}=await import('../triangle-review.mjs');
 const payload=await readTriangleReview();
 const {ids,calls,change}=await load(payload),section=ids.get('#triangle-review');
 assert.match(section.textContent,/All 81 recorded quotes had negative gross spread/);
 assert.match(section.textContent,/All 21 additional quotes had negative gross spread/);
 assert.match(section.textContent,/101\.705 s/);
 assert.match(section.textContent,/-303\.323224 USDC/);
 assert.match(section.textContent,/-303\.873224 USDC/);
 assert.equal(elements(section,n=>n.className==='triangle-path expanded-asset-path').length,21);
 assert.equal(elements(section,n=>n.className==='triangle-sample').length,4);
 for(const alter of [x=>x.expandedAsset=null,x=>x.expandedAsset.counts.quotedCycles=22,x=>x.expandedAsset.paths[1]=x.expandedAsset.paths[0],x=>x.expandedAsset.paths[0].grossUsdcUnits='1',x=>x.expandedAsset.executable=true]){
  const bad=structuredClone(payload);alter(bad);change(bad);await ids.get('#triangle-refresh').click();await settle();
  assert.match(section.textContent,/Additional asset archive unavailable/);
  assert.match(section.textContent,/All 81 recorded quotes/);
  assert.doesNotMatch(section.textContent,/-303\.873224 USDC/);
 }
 assert.ok(calls.every(c=>c.method==='GET'&&['/api/history','/api/triangle-review'].includes(c.url)));
});

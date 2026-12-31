// Fixed archive arithmetic parity. No RPC or mutation, no replay admission.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {performance} from 'node:perf_hooks';
import {Interface} from 'ethers';
import {readPinnedV3State} from './v3-local-state-normalize.mjs';
import {projectEventRouteArchive} from './event-route-envelope.mjs';
import {quoteLocalV3,tickAtSqrtPrice,sqrtPriceAtTick} from './v3-local-quote.mjs';
const dir=new URL('../docs/evidence/',import.meta.url);
const hash=b=>createHash('sha256').update(b).digest('hex');
const DECLARATION_SHA='b31a9909ec76c8c9c72c32141515759777335227a43d657dce27e981aaf1ebac';
const decl=readFileSync(new URL('base-2026-12-31-v3-local-parity-declaration.json',dir));
if(hash(decl)!==DECLARATION_SHA)throw Error('parity_declaration_changed');
const d=JSON.parse(decl);
const ABI=new Interface(['function quoteExactInputSingle((address tokenIn,address tokenOut,uint256 amountIn,uint24 fee,uint160 sqrtPriceLimitX96)) returns (uint256 amountOut,uint160 sqrtPriceX96After,uint32 initializedTicksCrossed,uint256 gasEstimate)']);
const same=(a,b)=>typeof a==='string'&&typeof b==='string'&&a.toLowerCase()===b.toLowerCase();
function ensure(v){if(!v)throw Error('Fixed parity scope inconsistent');}
function reference(raw,input){
 ensure(typeof raw==='string'&&/^0x[0-9a-fA-F]{256}$/.test(raw));
 const [out,sqrt,crossed,ignored]=ABI.decodeFunctionResult('quoteExactInputSingle',raw);
 ensure(ABI.encodeFunctionResult('quoteExactInputSingle',[out,sqrt,crossed,ignored]).toLowerCase()===raw.toLowerCase());
 const tick=tickAtSqrtPrice(sqrt);
 return {amountOutUnits:String(out),finalSqrtPriceX96:String(sqrt),initializedTicksCrossed:Number(crossed),
  inferredInteriorTick:sqrtPriceAtTick(tick)===sqrt?null:tick,requiredConsumedInputUnits:input};
}
function compare(result,expected){
 return result.status==='quoted'&&result.executable===false&&result.amountOutUnits===expected.amountOutUnits&&
  result.finalSqrtPriceX96===expected.finalSqrtPriceX96&&result.initializedTicksCrossed===expected.initializedTicksCrossed&&
  result.consumedInputUnits===expected.requiredConsumedInputUnits&&expected.inferredInteriorTick!==null&&result.finalTick===expected.inferredInteriorTick;
}
async function prepare(){
 const aBytes=readFileSync(new URL('base-2026-12-31-event-quote-result.json',dir));
 ensure(hash(aBytes)===d.eventArchiveSHA256);
 const a=JSON.parse(aBytes),event=await projectEventRouteArchive(aBytes),state=await readPinnedV3State();
 ensure(state.rawArchiveSHA256===d.stateRawSHA256&&state.snapshots.length===6&&event.routes.length===3);
 return d.targetBlocks.map((number,i)=>{
  const e=event.routes[i],t=a.attempts[i],rows=a.journal.filter(r=>r.attempt===i),snapshots=state.snapshots.filter(s=>s.block.number===number);
  ensure(e.block.number===number&&snapshots.length===2&&rows.length===8&&e.route.legs.length===2&&e.quote.principalUnits===d.principalUnits);
  const legs=e.route.legs.map((l,j)=>{
   const s=snapshots.find(s=>same(s.poolAddress,l.poolId)&&s.venue===l.venue);
   ensure(s&&s.block.hash===e.block.hash&&s.feePips==='100'&&s.tick===-1&&l.descriptorId===s.venue+'-100');
   return {snapshot:s,leg:l,expected:reference(rows[5+j].result,l.amountInUnits)};
  });
  return {block:e.block,legs,originalMode:e.mode,originalDecision:e.assessment.status,originalReasonCodes:e.assessment.reasonCodes};
 });
}
function runPath(p){
 const rows=[];let input=d.principalUnits;
 for(const item of p.legs){
  const l=item.leg;
  // No fabricated second leg if the computed first leg fails or is partial.
  const actual=input===null?null:quoteLocalV3({snapshot:item.snapshot,tokenIn:l.tokenIn,amountInUnits:input});
  const matched=actual!==null&&input===l.amountInUnits&&compare(actual,item.expected);
  rows.push({poolId:l.poolId,venue:l.venue,tokenIn:l.tokenIn,tokenOut:l.tokenOut,inputUnits:input,reference:item.expected,local:actual,matched});
  input=actual?.status==='quoted'?actual.amountOutUnits:null;
 }
 return rows;
}
export async function comparePinnedLocalV3(){
 const paths=await prepare(),samples=paths.map(p=>({block:p.block,originalMode:p.originalMode,originalDecision:p.originalDecision,originalReasonCodes:p.originalReasonCodes,legs:runPath(p),executable:false}));
 const total=samples.reduce((x,s)=>x+s.legs.length,0),matched=samples.reduce((x,s)=>x+s.legs.filter(l=>l.matched).length,0);
 return {schemaVersion:1,declarationSHA256:DECLARATION_SHA,eventArchiveSHA256:d.eventArchiveSHA256,stateRawSHA256:d.stateRawSHA256,
  status:matched===total&&total===6?'exact_amount_parity':'parity_withheld',totalLegs:total,matchedLegs:matched,samples,
  actualExecutionVerified:false,gasParityVerified:false,currentFreshnessVerified:false,executable:false,
  notice:'Historical amount-only local arithmetic using verified fixed archived state snapshots. Final ticks inferred from interior sqrt prices; Pancake LM runtime hooks not validated. No new market observation, current route eligibility, gas or execution proof.'};
}
export async function benchmarkPinnedLocalV3(){
 const parity=await comparePinnedLocalV3();if(parity.status!=='exact_amount_parity')return {parity,status:'benchmark_withheld',measurementsUs:[],executable:false};
 const paths=await prepare(),measurementsUs=[];
 // Fixed repetitions, not dependent on measured speed or output.
 for(let repeat=0;repeat<30;repeat++)for(const p of paths){
  const start=performance.now();const r=runPath(p);const elapsedUs=Math.round((performance.now()-start)*1000);
  ensure(r.every(x=>x.matched));measurementsUs.push({repeat,blockNumber:p.block.number,elapsedUs});
 }
 const sorted=measurementsUs.map(x=>x.elapsedUs).sort((a,b)=>a-b),quantile=p=>sorted[Math.ceil(sorted.length*p)-1];
 return {schemaVersion:1,parity,status:'local_arithmetic_benchmark',measuredAt:new Date().toISOString(),measurementsUs,
  statsUs:{min:sorted[0],p50:quantile(.5),p95:quantile(.95),max:sorted.at(-1)},executable:false,
  notice:'90 two-leg path runs on already loaded historical snapshots. Local arithmetic and comparisons only, not state acquisition, decoding, source replay, network latency, live freshness or execution.'};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{ensure(process.argv.length===2||process.argv.length===3&&process.argv[2]==='--benchmark');console.log(JSON.stringify(process.argv[2]?await benchmarkPinnedLocalV3():await comparePinnedLocalV3(),null,2));}
 catch{console.error('Fixed local V3 parity unavailable');process.exitCode=1;}
}

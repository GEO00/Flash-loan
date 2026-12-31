// Research-only exact conditional one-step model of an actual archived swap.
// No bitmap is manufactured: ordinary interior movement within one spacing
// interval cannot cross an initialized usable tick. No actual swap mode or
// provider completeness is established. Independent terminal getters are
// compared only after the projection from the parent getter + event input.
// Source formulas: Uniswap v3-core SqrtPriceMath, SwapMath and TickMath.
import {Interface} from 'ethers';
import {pathToFileURL} from 'node:url';
import {sqrtPriceAtTick,tickAtSqrtPrice} from './v3-local-quote.mjs';
import {readVerifiedEvidence} from './weth-depth-shock-runner.mjs';
const dir=new URL('../docs/evidence/',import.meta.url),prefix='base-2026-12-31-weth-depth-shock-';
const pins=Object.freeze({rg:'e3c78574bff1618ea96e2e005db3ae862faa4bf1707bf4731f70900d58c4ec6a',rr:'1866d4cd5dac1e71cac988f0cb8e49fc9366ce53e184a4674513a2176c45ed31',jg:'a10e39400f8033e88d4ee806bb115fd3ac3859ed9e3656ec0830e55c045add32',jr:'5ff5e813b803e06dce2f72c79def597af77d7f9b693be722dc15b8223c0be496'});
const POOL='0xd0b53d9277642d899df5c87a3966a349a798f224',TX='0xa430f584998b3668514544f8b7df5d2c8cf9400a276a2b422bd52e59ad6cc6b3',Q=1n<<96n,F=1000000n;
const ABI=new Interface(['event Swap(address indexed sender,address indexed recipient,int256 amount0,int256 amount1,uint160 sqrtPriceX96,uint128 liquidity,int24 tick)']);
const ok=(v,r)=>{if(!v)throw Error(r)},ceil=(x,y)=>(x+y-1n)/y;
const uint=x=>{ok(typeof x==='string'&&/^(0|[1-9][0-9]*)$/.test(x)&&x.length<=78,'invalid_integer');return BigInt(x)};
const exact=(a,b)=>JSON.stringify(a)===JSON.stringify(b),lower=x=>typeof x==='string'?x.toLowerCase():null;
// Projection takes only the prior observed state and actual gross input. In
// this narrowly scoped direction (token1 in), an ordinary single partial
// step computes the next price directly and cannot cross any usable boundary.
export function projectConditionalFee500Step({parent,inputUnits}={}){
 try{
  ok(parent?.feePips===500&&parent.tickSpacing===10&&Number.isInteger(parent.tick),'wrong_fee_or_spacing');
  const p=uint(parent.sqrtPriceX96),L=uint(parent.liquidity),I=uint(inputUnits);
  ok(L>0n&&L<1n<<128n&&I>0n&&I<1n<<255n&&tickAtSqrtPrice(p)===parent.tick,'invalid_parent_or_input');
  const lo=Math.floor(parent.tick/10)*10,hi=lo+10;
  ok(lo>=-887270&&hi<=887270&&p>sqrtPriceAtTick(lo)&&p<sqrtPriceAtTick(hi),'parent_boundary_or_unknown_interval');
  const usable=I*999500n/F,y=p+usable*Q/L;
  ok(usable>0n&&y>p&&y<sqrtPriceAtTick(hi),'projected_boundary_or_no_movement');
  const required=ceil(L*(y-p),Q),output=L*Q*(y-p)/(p*y);
  // Ordinary exact-input partial-step semantics: any remainder is the fee.
  const fee=I-required;
  ok(output>0n&&required===usable&&fee===ceil(required*500n,999500n),'rounding_or_noncanonical_fee');
  return {status:'conditional_interior_exact_input_projection',inputUnits:String(I),inputExcludingFeeUnits:String(required),feeUnits:String(fee),outputUnits:String(output),sqrtPriceX96:String(y),tick:tickAtSqrtPrice(y),liquidity:String(L),spacingInterval:[lo,hi],initializedBoundaryCrossingsUnderAssumption:0,currentVerified:false,executable:false};
 }catch(e){return {status:'withheld',reason:/^[a-z_]+$/.test(e?.message)?e.message:'invalid_projection',currentVerified:false,executable:false};}
}
function comparable(p){return {sqrtPriceX96:p.sqrtPriceX96,tick:p.tick,liquidity:p.liquidity};}
function snapshot(b){
 const o=b.observation,v=b.values.filter(x=>x.role==='v3_slot0'),fee=b.values.filter(x=>x.role==='v3_fee'),spacing=b.values.filter(x=>x.role==='v3_tickSpacing'),liq=b.values.filter(x=>x.role==='v3_liquidity');
 ok(b.canonicalRecheckMatched&&v.length===1&&fee.length===1&&spacing.length===1&&liq.length===1&&fee[0].decoded[0]==='500'&&spacing[0].decoded[0]==='10'&&v[0].decoded[0]===o.uniSqrtPriceX96&&Number(v[0].decoded[1])===o.uniTick&&liq[0].decoded[0]===o.uniActiveLiquidity,'getter_scope');
 return {feePips:500,tickSpacing:10,sqrtPriceX96:o.uniSqrtPriceX96,tick:o.uniTick,liquidity:o.uniActiveLiquidity};
}
export async function replayFee500InteriorStep(){
 const a=await readVerifiedEvidence(new URL(prefix+'result.json.gz',dir),pins.rg,pins.rr,new URL(prefix+'journal.jsonl.gz',dir),pins.jg,pins.jr);
 ok(a.sourceType==='actual_historical_depth_identity_only'&&a.status==='observed_depth_identity_only'&&a.requests===93&&a.failure===null&&a.blocks.length===2&&a.executable===false,'archive_scope');
 const [pre,post]=a.blocks;ok(pre.head.number==='77512003'&&post.head.number==='77512004'&&post.head.parentHash===pre.head.hash,'head_scope');
 const lr=a.journal.filter(x=>x.method==='eth_getLogs');
 ok(lr.length===2&&lr[0].params[0].blockHash===pre.head.hash&&lr[1].params[0].blockHash===post.head.hash&&lr.every(r=>r.params[0].address.includes(POOL)&&Array.isArray(r.result)),'log_scope');
 const scoped=lr[1].result.filter(l=>lower(l.address)===POOL);ok(lr[0].result.length===0&&lr[1].result.length===6&&scoped.length===1,'selected_event_scope');
 const l=scoped[0];ok(l.removed===false&&l.blockHash===post.head.hash&&l.transactionHash===TX&&l.logIndex==='0x2','event_identity');
 const e=ABI.parseLog({topics:l.topics,data:l.data});ok(e?.name==='Swap'&&e.args.amount0<0n&&e.args.amount1>0n,'event_direction');
 const encoded=ABI.encodeEventLog(e.fragment,e.args);ok(lower(encoded.data)===lower(l.data)&&exact(encoded.topics.map(lower),l.topics.map(lower)),'event_encoding');
 const parent=snapshot(pre),projected=projectConditionalFee500Step({parent,inputUnits:String(e.args.amount1)});
 const event={inputUnits:String(e.args.amount1),outputUnits:String(-e.args.amount0),sqrtPriceX96:String(e.args.sqrtPriceX96),tick:Number(e.args.tick),liquidity:String(e.args.liquidity)};
 const terminal=snapshot(post),eventMatches=projected.status==='conditional_interior_exact_input_projection'&&projected.inputUnits===event.inputUnits&&projected.outputUnits===event.outputUnits&&exact(comparable(projected),comparable(event)),independentTerminalMatches=exact(comparable(projected),comparable(terminal));
 return {schemaVersion:1,sourceType:'actual_archived_fee500_conditional_interior_step',archivePins:pins,headBefore:pre.head,headAfter:post.head,poolId:POOL,transactionHash:TX,logIndex:2,scopedObservedEvents:1,allReturnedEventsAtAfter:lr[1].result.length,parent,projected,event,terminal,eventMatches,independentTerminalMatches,actualHistoricalExactInputModeVerified:false,completeTickBitmapObservedAtTheseHeads:false,actualFullAmountStateTransitionVerified:false,providerCompletenessProven:false,transactionBoundaryStateVerified:false,sourceBytecodeEquivalence:false,currentVerified:false,candidateEligible:false,executable:false,interpretation:'Actual parent and independent terminal getters plus one provider-observed scoped Swap support the conditional ordinary interior exact-input projection. No bitmap at these heads or full state, actual call mode, log completeness, intra-block state or profitability is established.'};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)console.log(JSON.stringify(await replayFee500InteriorStep(),null,2));

// Historical B2 reserve/configuration research declaration only; no transport.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {Interface,getAddress} from 'ethers';
import {readVerifiedEvidence,declaration as b1Declaration} from './curve-ng-stage-b1-runner.mjs';
const dir=new URL('../docs/evidence/',import.meta.url),prefix='base-2026-12-31-curve-ng-stage-b1-';
const sha=b=>createHash('sha256').update(b).digest('hex'),ok=(x,r)=>{if(!x)throw Error(r)};
const pins=Object.freeze({result:'91ee579525826058a44032e312f8ca59e22fae6cdc40ad74d0f556c310e042d0',journal:'f904ab18aa07d1529467b41ab97f6375861ff37aaa61b17a7004b200a6a383ae',runner:'c9d31c437f8b831a694aeb0caab22df6bb84cc24d6375ba53d4dc7daf622c29e',runnerDeclaration:'96c9d26056edd7053aa8d9dffae97ce52058f89168f6d21076297da311d7255e'});
ok(sha(readFileSync(new URL('./curve-ng-stage-b1-runner.mjs',import.meta.url)))===pins.runner&&sha(readFileSync(new URL(prefix+'runner-declaration.json',dir)))===pins.runnerDeclaration,'b1_source_pin');
const a=readVerifiedEvidence(new URL(prefix+'result.json.gz',dir),pins.result,new URL(prefix+'journal.jsonl.gz',dir),pins.journal);
ok(a.sourceType==='historical_exact_hash_identity_observation'&&a.status==='observed_identity_only'&&a.requests===101&&a.canonicalRecheckMatched&&a.rows.length===8&&a.failure===null,'b1_scope');
const orig=b1Declaration(),stageA=JSON.parse(readFileSync(new URL('base-2026-12-31-curve-ng-registry-discovery-declaration.json',dir)));
const roles=stageA.contracts,head=a.head,tag='0x'+BigInt(head.number).toString(16),tokens=stageA.tokens.filter(t=>['USDC','USDbC'].includes(t.symbol)),known=new Set(tokens.map(t=>t.address));
const slots=a.rows.map(r=>{
 const v=r.values,chosen=r.status==='plain_identity_observed_requires_reserve_and_source_review';
 if(chosen)ok(r.pair==='USDC/USDbC'&&v.is_meta===false&&v.get_n_coins==='2'&&v.get_coins.length===2&&v.get_coins.every(x=>known.has(x))&&v.get_decimals.join()==='6,6'&&v.get_pool_asset_types.join()==='0,0'&&v.get_implementation_address===roles.plainImplementation&&typeof v.runtimeKeccak256==='string','eligible_b1_scope');
 else ok(r.pair==='USDC/EURC'&&r.status==='withheld_identity_or_asset_scope'&&r.reasonCodes.join()==='asset_types_unknown_or_nonstandard','unexpected_b1_exclusion');
 return {pair:r.pair,index:r.index,poolAddress:r.poolAddress,tokenOrder:v.get_coins,decimals:v.get_decimals,assetTypes:v.get_pool_asset_types,priorPoolRuntimeKeccak256:v.runtimeKeccak256,b1Status:r.status,b1ReasonCodes:r.reasonCodes,b1ReceiptIds:r.receiptIds,scheduled:chosen,status:chosen?'planned_reserve_observations_only':'withheld_nonstandard_asset_type',sourceBytecodeEquivalent:false,quoteAttempted:false,candidateEligible:false,executable:false};
});
ok(slots.filter(x=>x.scheduled).length===4,'fixed_standard_scope');
export const B2_ABI=new Interface([
 'function views_implementation() view returns(address)','function math_implementation() view returns(address)','function decimals() view returns(uint8)',
 'function N_COINS() view returns(uint256)','function coins(uint256) view returns(address)','function A_precise() view returns(uint256)','function fee() view returns(uint256)','function offpeg_fee_multiplier() view returns(uint256)','function admin_fee() view returns(uint256)','function get_balances() view returns(uint256[])','function stored_rates() view returns(uint256[])',
 'function get_balances(address) view returns(uint256[])','function get_admin_balances(address) view returns(uint256[])','function get_fees(address) view returns(uint256,uint256)','function balanceOf(address) view returns(uint256)'
]);
const view=(to,fn,args=[])=>({method:'eth_call',params:[{to:getAddress(to),data:B2_ABI.encodeFunctionData(fn,args)},head.hash],fn}),runtime=(to,extra)=>({method:'eth_getCode',params:[getAddress(to),head.hash],address:to,...extra});
const schedule=[{method:'eth_chainId',params:[],role:'chain'},{method:'eth_getBlockByNumber',params:[tag,false],role:'pre_header'},
 ...Object.entries(roles).map(([contractRole,address])=>runtime(address,{role:'role_runtime',contractRole})),
 ...['views','math'].map(contractRole=>({...view(roles.factory,contractRole+'_implementation'),role:'pointer',contractRole,address:roles[contractRole]})),
 ...tokens.flatMap(token=>[runtime(token.address,{role:'token_runtime_observation',token}),{...view(token.address,'decimals'),role:'token_precision',token}]),
 ...slots.flatMap((slot,row)=>slot.scheduled?[runtime(slot.poolAddress,{role:'pool_runtime_recheck',row,expectedKeccak256:slot.priorPoolRuntimeKeccak256}),
  {...view(slot.poolAddress,'N_COINS'),role:'coin_count',row},
  ...slot.tokenOrder.map((address,index)=>({...view(slot.poolAddress,'coins',[index]),role:'ordered_coin',row,index,address})),
  ...['A_precise()','fee()','offpeg_fee_multiplier()','admin_fee()','get_balances()','stored_rates()'].map(fn=>({...view(slot.poolAddress,fn),role:'pool_observation',row})),
  {...view(roles.factory,'get_balances(address)',[slot.poolAddress]),role:'factory_balance_crosscheck',row},
  {...view(roles.factory,'get_admin_balances(address)',[slot.poolAddress]),role:'factory_admin_balance_observation',row},
  {...view(roles.factory,'get_fees(address)',[slot.poolAddress]),role:'factory_fee_crosscheck',row},
  ...slot.tokenOrder.map((address,index)=>({...view(address,'balanceOf',[slot.poolAddress]),role:'token_holding_observation',row,index,address}))
 ]:[]),{method:'eth_getBlockByNumber',params:[tag,false],role:'post_header'}];
ok(schedule.length===74,'fixed_b2_budget');
export function declaration(){return structuredClone({schemaVersion:1,profileId:'curve-ng-stage-b2-standard-reserve-observation-v1',mode:'offline_manifest_no_transport',chainId:8453,head,b1Pins:pins,b1PlanDeclarationSHA256:orig.planSHA256,slots,contracts:roles,tokens,bounds:{maxOriginReads:74,minPaceMs:520,plannedWaitMs:525,maxResponseBytes:600000,timeoutMs:12000,retries:0},schedule,sourceBytecodeEquivalent:false,reservesVerified:false,consumedInputVerified:false,quoteAttempted:false,networkAllowed:false,currentVerified:false,candidateEligible:false,executable:false});}
export const declarationBytes=()=>Buffer.from(JSON.stringify(declaration(),null,2)+'\n');

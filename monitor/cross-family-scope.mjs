// Offline scope planning only. No RPC, executable candidates, combined
// reserve arithmetic, actual fee/availability or executable route inference.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {volatileInputArithmetic} from './aero-volatile-arithmetic.mjs';
const dir=new URL('../docs/evidence/',import.meta.url);
const BLOCK='77189766', HASH='0x2dc52ed7d37dc820ef69f7b2cf5bf65bced2ab52a5e02f39ce05476bf7e183b0';
export const TOKENS=Object.freeze({WETH:'0x4200000000000000000000000000000000000006',USDC:'0x833589fcd6edb6e08f4c7c32d4f71b54bda02913',cbBTC:'0xcbb7c0000ab88b473b1f5afd9ef808440eed33bf'});
const pin=Object.freeze({
 'six-family':'cf800fc31ab9735fe125bfc387e40511794628bdff726ea3cbfe36d997cd0701',
 'matrix':'41cbc57505310dbbf6a4d1ff5d11529d1c2fc7ac9251acf0d1039e1f8d577042',
 'aero-volatile-parity':'516332b4a98e4fa81c246b1365b319f60a52193d56233b198f4746c0f25219eb',
 'uniswap-v2-reference':'dc2e033ace7e8c0517920b57f3b10de3daf08ed5e262b16083a743f046febb71'
});
const specs=[
 {id:'uniswap-v3-100',venue:'uniswap-v3',model:'concentrated_v3',fee:'100',feeUnit:'pips',factory:'0x33128a8fc17869897dce68ed026d694621f6fdfd',view:'0x3d4e44eb1374240ce5f1b871ab261cd16335b76a'},
 {id:'pancakeswap-v3-100',venue:'pancakeswap-v3',model:'concentrated_v3',fee:'100',feeUnit:'pips',factory:'0x0bfbcf9fa4f9c56b0f40a671ad40e0805a091865',view:'0xb048bbc1ee6b733fffcfb9e9cef7375518e25997'},
 {id:'aerodrome-classic-false',venue:'aerodrome-classic',model:'legacy_aero_volatile',fee:null,feeUnit:null,factory:'0x420dd381b31aef6683db6b902084cb0ffecE40da'.toLowerCase(),view:'0xcf77a3ba9a5ca399b7c97c74d54e5b1beb874e43'},
 {id:'uniswap-v2-pair',venue:'uniswap-v2',model:'uniswap_v2',fee:'30',feeUnit:'bps_source_semantics_only',factory:'0x8909dc15e40173ff4699343b6eb8132c65e18ec6',view:'0x4752ba5dbc23f44d87826276bf6fd6b1c372ad24'}
];
const ensure=(condition,label)=>{if(!condition)throw Error(label)};
function archive(k){
 const b=readFileSync(new URL('base-2026-12-30-'+k+'-result.json',dir));ensure(createHash('sha256').update(b).digest('hex')===pin[k],'archive_digest_mismatch');return JSON.parse(b);
}
const atBlock=b=>b?.number===BLOCK&&b?.hash?.toLowerCase()===HASH;
const pair=(t0,t1)=>[t0,t1].sort();
function poolFrom(report,spec,t0,t1){
 const [a,b]=pair(t0,t1), matches=report.discovery.filter(r=>r.id===spec.id&&r.venue===spec.venue&&r.token0===a&&r.token1===b);
 ensure(matches.length===1,'registry_scope_mismatch');const r=matches[0];
 ensure(r.status==='registered'&&/^0x[0-9a-f]{40}$/.test(r.address),'historical_registration_missing');
 return {...spec,address:r.address,token0:a,token1:b,registration:'archived_factory_discovery',currentRegistrationVerified:false,currentRuntimeVerified:false};
}
export function scope(){
 const six=archive('six-family').report,matrix=archive('matrix'),aero=archive('aero-volatile-parity').result,v2=archive('uniswap-v2-reference').result;
 ensure([six.block,aero.block,v2.block].every(atBlock)&&six.discovery.length===60&&six.discoveryFailures.length===0&&aero.status==='fixed_read_only_view_parity_matched'&&v2.status==='quoted','scope_evidence_unavailable');
 const pairs=[[TOKENS.WETH,TOKENS.USDC],[TOKENS.USDC,TOKENS.cbBTC],[TOKENS.WETH,TOKENS.cbBTC]].map(([t0,t1])=>({tokens:pair(t0,t1),pools:specs.map(s=>poolFrom(six,s,t0,t1))}));
 const pools=pairs[0].pools;
 ensure(v2.poolAddress.toLowerCase()===pools.find(p=>p.venue==='uniswap-v2').address,'v2_registry_disagreement');
 ensure(aero.pool.toLowerCase()==='0x800eb395b577b234c5065c8e0ccb0f3a1401b2c2'&&aero.runtime.length===6,'aero_scope_mismatch');
 const parity=aero.rows.map(r=>{
  const out=volatileInputArithmetic({reserve0:BigInt(aero.storedReserves.reserve0Units),reserve1:BigInt(aero.storedReserves.reserve1Units),tokenInIndex:r.tokenInIndex,grossInput:BigInt(r.grossInputUnits),feeBps:BigInt(r.directTotalFeeBps)});
  ensure(r.exactParity&&out.formulaOutputUnits.toString()===r.directTotalQuoteUnits,'aero_arithmetic_disagreement');return {direction:r.tokenInIndex,inputUnits:r.grossInputUnits,directViewUnits:r.directTotalQuoteUnits,arithmeticUnits:out.formulaOutputUnits.toString()};
 });
 const byRole=Object.fromEntries(aero.runtime.map(r=>[r.role,r]));
 const newAero={id:'aero-new-v2-volatile',venue:'aero-new',model:'new_aero_volatile',fee:null,feeUnit:null,address:aero.pool.toLowerCase(),factory:byRole.factory.address.toLowerCase(),view:byRole.metaquoter.address.toLowerCase(),token0:TOKENS.WETH,token1:TOKENS.USDC,registration:'archived_factory_registry_and_runtime_observation',runtimeHistorical:aero.runtime,feeReference:'30 bps historical direct/metaquoter contexts only; per amount/caller view required',currentRegistrationVerified:false,currentRuntimeVerified:false};
 const phaseOne=[...pools,newAero];ensure(new Set(phaseOne.map(p=>p.address)).size===5,'duplicate_pool');
 const paths=phaseOne.flatMap(a=>phaseOne.filter(b=>b.address!==a.address).map(b=>({poolIds:[a.address,b.address],models:[a.model,b.model],tokenOrder:[TOKENS.USDC,TOKENS.WETH,TOKENS.USDC],principalUnits:'10000000',requiresNonV3:a.model!=='concentrated_v3'||b.model!=='concentrated_v3',currentVerified:false,executable:false})));
 const old=matrix.samples.find(s=>s.requested.pair==='WETH').report;
 ensure(atBlock(old.block),'matrix_scope_mismatch');
 const prior=old.routes.filter(r=>phaseOne.some(p=>p.address===r.buyPool?.poolAddress)&&phaseOne.some(p=>p.address===r.sellPool?.poolAddress)).map(r=>({principalUsdc:r.amountUsdc,buyPool:r.buyPool.poolAddress,sellPool:r.sellPool.poolAddress,status:r.status,returnedUnits:r.returnedUnits}));
 return {schemaVersion:1,sourceSHA256:pin,referenceBlock:{number:BLOCK,hash:HASH},scopeSelection:'Frozen registry, direct historical view support, known V3 arithmetic comparators; no selection by gross spread.',phaseOne:{pools:phaseOne,paths,coverage:{poolCount:5,orderedPaths:20,nonV3InvolvedPaths:18,maxFirstLegRequests:5,maxSecondLegRequests:20,maxDirectQuoteReads:25,priorObservedRowsAtDifferentSizes:prior.length,priorObservedRowsAtFixedSize:0},priorHistoricalRows:prior,newAeroHistoricalArithmeticParity:parity},phaseTwoRegistryOnly:pairs.slice(1),limits:{currentRegistrationVerified:false,currentFeeVerified:false,currentRuntimeVerified:false,loanAvailability:'unknown',actualGas:'unknown',sourceBytecodeEquivalence:false,combinedArithmeticVerified:false,executionEligible:false},executable:false};
}
if(process.argv[1]&&new URL(import.meta.url).pathname===process.argv[1])console.log(JSON.stringify(scope(),null,2));

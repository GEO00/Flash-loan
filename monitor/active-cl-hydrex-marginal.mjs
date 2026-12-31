// Offline only: exact historical marginal rate comparison, never execution.
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {replay as replayAero} from './aero-active-cl-state.mjs';
import {replay as replayHydrex} from './hydrex-pool-state.mjs';
import {replay as replayControl} from './weth-usdc-lowfee-control-state.mjs';
const sha=b=>createHash('sha256').update(b).digest('hex');
const evidence=new URL('../docs/evidence/',import.meta.url);
const gate=(v,r)=>{if(!v)throw Error(r)};
const header='0x473dda42980c98a908c96e799ff3a182ba4d08f74bb0fc786b75aa695418b55e';
const USDC='0x833589fcd6edb6e08f4c7c32d4f71b54bda02913',AERO='0x3f5bf3edac59d650d8fdf9657a71f2f904a3a4ee',WETH='0x4200000000000000000000000000000000000006';
const lowfeeSource=Object.freeze({prefix:'base-2026-12-31-weth-usdc-lowfee-control-state-',manifest:'12ea2a64fa2265ac5d48775809dcce3c3a44fb2adcf339a234c47a7f91f8cdef',rg:'f0171704ebedce5bef15be56b7e51907c183ff0023cc3c53615292da7a76fb70',rr:'10d408cb181d210d5c2ca7c4043690c7626e5837034dd72221d1ba3e724a43ad',jg:'1f7de5e01b21c7c06e654d78c2efc320a5c3cde37c465585a51b12039bf34e5a',jr:'fb1774df37497d72810de34a1c78aaf1bc5aac260704de9e3b339a100e4ffced'});
const source=Object.freeze([
 Object.freeze({prefix:'base-2026-12-31-aero-active-cl-state-',manifest:'7bbc36f7d6193465b88c2ad97bb6a81c08a584e36ae5cccabebbaadca8da4f85',rg:'48435a7d404c581f1d74cdaf2ce3ed3f2266fe78edae0420dc5d6f79af2d2aa7',rr:'f3d929b212822025a4e3e678cc3a8906951bfb47b6a754fef38018d7ab329447',jg:'f253b22d7e46f0abba43599a13a89f524144e8d156fdd94c5ef9fbaaf6842b1f',jr:'0b3b0829b44f7dc97e6f802ded2c50b99b9316d400a156403fac85ef351bbcd4'}),
 Object.freeze({prefix:'base-2026-12-31-hydrex-pool-state-',manifest:'bf6e646959f412fcb4a137284ec310362ccf888f1ae54c32c649b7a9d696da2c',rg:'fee95f6f5c4319ebe118c2b3a1f66b49cd8e69085817b9ad61d491bed816899e',rr:'b0d58c7c8371b4d47f3ee6b0fabfa6b5d4dc9c089db5e3b973c5296d18841ecb',jg:'dae7a23538cc9df90e5f9a6f8a76f63bf77467b717150292dabae3839f1a53a3',jr:'420c1377b5f6a1c3e8aa01603e78d9e2f048c0f83cacab2979c3688c56a3fc55'})
]);
function readArchive(s,read=path=>readFileSync(new URL(path,evidence))){
 const readOne=(name,expected,raw)=>{
  const b=read(s.prefix+name);gate(Buffer.isBuffer(b)&&b.length<=4*1024*1024&&sha(b)===expected,'archive_digest');
  if(!raw)return b;
  const z=gunzipSync(b,{maxOutputLength:4*1024*1024});gate(sha(z)===raw,'raw_digest');return z;
 };
 const m=JSON.parse(readOne('manifest.json',s.manifest)),a=JSON.parse(readOne('result.json.gz',s.rg,s.rr)),j=readOne('journal.jsonl.gz',s.jg,s.jr).toString().trimEnd().split('\n').map(JSON.parse);
 return {m,a,j};
}
const gcd=(a,b)=>{while(b){[a,b]=[b,a%b]}return a};
const fraction=(n,d)=>{gate(n>0n&&d>0n,'invalid_ratio');const g=gcd(n,d);return [n/g,d/g]};
const sqrt=x=>{gate(typeof x==='string'&&/^[1-9][0-9]{0,48}$/.test(x),'invalid_q96');const v=BigInt(x);gate(v<2n**160n,'invalid_q96');return v};
function exactRate(x,y){
 const [n,d]=fraction(x,y);
 // Scaled integer truncation toward zero, explicitly not a quote or return.
 return {numerator:n.toString(),denominator:d.toString(),marginalDeltaPartsPerBillion:((n-d)*1000000000n/d).toString(),direction:n>=d?'nonnegative_fee_free_marginal':'negative_fee_free_marginal'};
}
export function marginalRatio(aeroUsdcSqrt,aeroWethSqrt,hydrexWethUsdcSqrt){
 const a=sqrt(aeroUsdcSqrt),b=sqrt(aeroWethSqrt),c=sqrt(hydrexWethUsdcSqrt);
 const n=b*b*c*c,d=a*a*(2n**192n);
 return {forward:exactRate(n,d),reverse:exactRate(d,n)};
}
export function readMarginalEvidence(read){
 const ca=readArchive(source[0],read),ch=readArchive(source[1],read);
 const a=replayAero(ca.a,ca.m,ca.j),h=replayHydrex(ch.a,ch.m,ch.j);
 gate(a.failure===null&&h.failure===null&&a.status==='observed_raw_state_and_configuration_only'&&h.status==='observed_historical_pool_state_only'&&a.head.hash===header&&h.head.hash===header,'identity_scope');
 const p=a.projection.selectedPools,q=a.projection.values;
 const aU=p.find(x=>x.pairId==='new_aero/usdc'),aW=p.find(x=>x.pairId==='new_aero/weth'),wU=h.projection.rows.find(x=>x.pairId==='weth_usdc');
 gate(aU?.token0===AERO&&aU?.token1===USDC&&aW?.token0===AERO&&aW?.token1===WETH&&wU?.token0===WETH&&wU?.token1===USDC,'token_cycle');
 const readSqrt=p=>{const xs=q.filter(x=>x.role==='slot0'&&x.poolAddress===p.poolAddress);gate(xs.length===1,'missing_sqrt');return xs[0].values[0]};
 const values={aeroUsdcSqrt:readSqrt(aU),aeroWethSqrt:readSqrt(aW),hydrexWethUsdcSqrt:wU.globalState.sqrtPriceX96};
 return {sourceType:'historical_same_header_fee_free_marginal_ratio',blockNumber:'77557033',blockHash:header,pools:[aU.poolAddress,aW.poolAddress,wU.address],tokenOrder:[USDC,AERO,WETH,USDC],values,...marginalRatio(values.aeroUsdcSqrt,values.aeroWethSqrt,values.hydrexWethUsdcSqrt),quoteAttempted:false,feeContextVerified:false,finiteSizeVerified:false,loanAvailability:'unknown',currentVerified:false,candidateEligible:false,profitDetermined:false,executable:false};
}
export function readLowfeeComparison(read){
 const active=readMarginalEvidence(read),c=readArchive(lowfeeSource,read),r=replayControl(c.a,c.m,c.j);
 gate(r.failure===null&&r.status==='observed_historical_lowfee_control_state_only'&&r.head.hash===header&&r.projection.canonicalRecheckMatched&&r.projection.rows.length===2,'control_scope');
 const controls=r.projection.rows.map(x=>{
  gate(x.status==='raw_state_observed'&&x.token0===WETH&&x.token1===USDC&&x.feePips===100&&x.standardMarginalInputsPresent===true,'control_identity');
  const result=marginalRatio(active.values.aeroUsdcSqrt,active.values.aeroWethSqrt,x.slot0.sqrtPriceX96);
  const n=BigInt(result.forward.numerator)*999847n*999046n*999900n,d=BigInt(result.forward.denominator)*1000000n**3n;
  return {venue:x.venue,pool:x.poolId,observedFixedFeePips:x.feePips,externalLmHookPointerPresent:x.externalLmHookPointerPresent,rawSqrtPriceX96:x.slot0.sqrtPriceX96,...result,illustrativeBase153_954_100PipsDelta:exactRate(n,d),illustrativeContextOnly:true,feeContextVerified:false,finiteSizeVerified:false,candidateEligible:false,executable:false};
 });
 return {sourceType:'historical_same_header_fee_free_marginal_comparison',blockHash:header,controls,hydrexComparison:active,allCostsVerified:false,currentVerified:false,profitDetermined:false,executable:false};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)console.log(JSON.stringify(process.argv[2]==='--compare-lowfee'?readLowfeeComparison():readMarginalEvidence(),null,2));

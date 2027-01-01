// Immutable offline proposal + transcript validator only. No acquisition
// capability, network, environment access, process invocation or authority.
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {types as utilTypes} from 'node:util';
import {Interface,encodeBytes32String,keccak256} from 'ethers';
import {reconstructHeaderHash} from './header-log-bloom.mjs';
import {decodeSlot0} from './aero-new-cl-qualification.mjs';
import {buildAeroSmallestBundleEventChronology} from './aero-smallest-bundle-event-chronology.mjs';
import {readAeroSmallestBundleCoordinateGap} from './aero-smallest-bundle-coordinate-gap.mjs';
import {replay as replayActivity,normalizeRange} from './aero-token-pool-activity.mjs';
import {replay as replayIdentity} from './aero-token-pool-identity.mjs';
import {replay as replayRegistry} from './aero-token-registry-observation.mjs';
import {replay as replayBasic} from './aero-token-basic-fee-aware.mjs';
import {replay as replayCL} from './aero-active-cl-state.mjs';

const sha=b=>createHash('sha256').update(b).digest('hex'),eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),ok=(v,r)=>{if(!v)throw Error(r);};
const bytes=x=>Buffer.from(JSON.stringify(x,null,2)+'\n');
const journalBytes=j=>Buffer.from(j.map(x=>JSON.stringify(x)+'\n').join(''));
const freeze=x=>{if(x&&typeof x==='object'){Object.values(x).forEach(freeze);Object.freeze(x);}return x;};
// Inspect descriptors before serialization or any caller-provided value read.
// Reject proxies, accessor/hidden/symbol keys and serialization hooks. This
// accepts ordinary parsed JSON trees only, with bounded traversal and size.
function requirePlainJSON(root,maxBytes,reason){
 let nodes=0,stringBytes=0;const stack=new Set();
 const visit=(x,depth)=>{
  ok(++nodes<=200000&&depth<=24,reason);
  if(x===null||typeof x==='boolean')return;
  if(typeof x==='string'){stringBytes+=Buffer.byteLength(x);ok(stringBytes<=maxBytes,reason);return;}
  if(typeof x==='number'){ok(Number.isFinite(x)&&!Object.is(x,-0),reason);return;}
  ok(typeof x==='object'&&!utilTypes.isProxy(x)&&!stack.has(x),reason);
  const array=Array.isArray(x),proto=Object.getPrototypeOf(x);
  ok(proto===(array?Array.prototype:Object.prototype),reason);
  const descriptors=Object.getOwnPropertyDescriptors(x),keys=Reflect.ownKeys(descriptors);
  ok(keys.every(k=>typeof k==='string'),reason);
  stack.add(x);
  if(array){
   const length=descriptors.length;
   ok(Object.hasOwn(descriptors,'length')&&length&&Object.hasOwn(length,'value')&&!length.enumerable&&Number.isSafeInteger(length.value)&&length.value>=0&&length.value<=200000&&keys.length===length.value+1,reason);
   for(let i=0;i<length.value;i++){
    const d=descriptors[String(i)];
    ok(Object.hasOwn(descriptors,String(i))&&d&&d.enumerable&&Object.hasOwn(d,'value'),reason);
    visit(d.value,depth+1);
   }
  }else{
   for(const k of keys){
    const d=descriptors[k];
    ok(!['toJSON','__proto__','constructor','prototype'].includes(k)&&d.enumerable&&Object.hasOwn(d,'value'),reason);
    stringBytes+=Buffer.byteLength(k);ok(stringBytes<=maxBytes,reason);
    visit(d.value,depth+1);
   }
  }
  stack.delete(x);
 };
 visit(root,0);
}

const dir=new URL('../docs/evidence/',import.meta.url);
const archivePins=freeze({
 'aero-token-pool-activity':{manifest:'fc21e9118af48940d42cc6fe9daa8192370e91e61b47910a8aa0544b63d1748c',rg:'3abf2591baddb693bb05772206fb719e6720b53f674888fa337e141043e17fa8',rr:'8dd76f0dc30a824f618d155c7023f0ba7e209618fa6ad111e84c84d823b4d00f',jg:'be5fa5f22ee3d1c57fd84c40b11187a5e424e5ce3269b40db122a7159a88eea1',jr:'26782499c311cc9a8e2fba912d920309afde14b5799c6ba84b566d1ba67b4d39',requests:105},
 'aero-token-pool-identity':{manifest:'335add63d25157b3d677dfa21832d6780c3bc9b2ee4b4b93f29eb5930f686860',rg:'224fa9734922b2c1b438234517ffb71ce2a432d9430c43380972fc35f11d6d7a',rr:'3d2b27bef0634c0d710314c80d0ddbc6e0fa28414fc8223fd2c98ec387e8995e',jg:'513fb0f7ec9716628bf951be8a866fac69196f430cf2d711314467f4201a2882',jr:'de9a652dedd9b538fcfa2d5ad783a0f4ad83498d997bb7d85786ee01a1f9c33a',requests:68},
 'aero-token-registry':{manifest:'2a59a71d3b363e2aeab5682e31a6c2efe6bcbb72163698d66a43de208d0e86b7',rg:'747dfd237c47e22bf3c9e85abcab958f5c26dbcb7fef28b3ddd8763445388449',rr:'0c71b12c1204edc2da95b11f5f82e1718009daad3d26041ebaa88190f5193e3a',jg:'440aa11e7da8b7f0bf57831d16bdb5eb80896c4609633c425624cffaedeb3d1d',jr:'8a1d2bb956cf1d892b17b7504c2416e0cfc718a524046764c61b89a36af7a0e2',requests:51},
 'aero-token-basic-fee-aware':{manifest:'8e34b4820d803a1d18a029f12206298b15824b3f868cacf562b81057739d1272',rg:'37ba3589a98732e380dad2efb2b96b4b08311372c5bccdb3b3ee61de265bb515',rr:'9a1b254b5d952be3e2d916cfabb20ab0f2e376a3838f5b0e186ef73bd2a4058f',jg:'aabba5dea22950bbdf33975df57cf9eac3c2e6ac642697b6433b223c4871d145',jr:'59e3129e9e0f073c08ac6c3ae7b893bb446da68ca3a065955b17ca9aa4e1c14b',requests:119},
 'aero-active-cl-state':{manifest:'7bbc36f7d6193465b88c2ad97bb6a81c08a584e36ae5cccabebbaadca8da4f85',rg:'48435a7d404c581f1d74cdaf2ce3ed3f2266fe78edae0420dc5d6f79af2d2aa7',rr:'f3d929b212822025a4e3e678cc3a8906951bfb47b6a754fef38018d7ab329447',jg:'f253b22d7e46f0abba43599a13a89f524144e8d156fdd94c5ef9fbaaf6842b1f',jr:'0b3b0829b44f7dc97e6f802ded2c50b99b9316d400a156403fac85ef351bbcd4',requests:25}
});
const sourcePins=freeze({
 '../docs/AERO_FIRST_CROSS_POOL_EVENT_STATE_SCOPE.md':'b441e54cb8e01e50c473089bf3675ffd056eab04a5967c2c37c456a25771ddbc',
 './aero-smallest-bundle-event-chronology.mjs':'b7c0c345cd9c9e791b729a40968129d4cccb0f305658f3f5d5edd9d128fe082b',
 './aero-smallest-bundle-coordinate-gap.mjs':'80e8cf66624f9f9921984fa4a1cac57fbdd02594d33af96150344bd6302b1f01',
 './aero-token-pool-activity.mjs':'d07cf6aa3cadf3626a4ff0134176b53beb1302b343efad454ffd3e98e52e33e8',
 './aero-token-pool-identity.mjs':'4f75ff99a0797b139c3231d6df72fab96811de942bfeff4da837b38fc1745c50',
 './aero-token-registry-observation.mjs':'391d711a609ca40549222fb821158e8b66a010e7dadeee1770cbdc210579f192',
 './aero-token-basic-fee-aware.mjs':'7cfdcc5cc3aeafd80f1fc999bfd551a8d161d5fcbab9c4a84547f8239c5b5be9',
 './aero-active-cl-state.mjs':'347a4573da7161348dc3d025751be651c4ff6bdc75427cabd512254092e4c370',
 './header-log-bloom.mjs':'35c8e4bb10775a267132f4d2c00620cc4484a41f3657ee2ade8c1fef5044a0d5',
 './aero-new-cl-qualification.mjs':'8f83b78a9108f0b48aff59f41b695d0e10745c51986bca8c7196cff4f631f35a',
 './v3-local-quote.mjs':'8c4136f8d4f3071f138c0e4dfb2d0af82b1b9b7ec5c4c28593e00b6bc6e7c15b'
});
const runtimePins=freeze(Object.fromEntries([
 ['BF','0x8e6a9fcd1d638cc760ffba397605fe3355de76d2',11002,'9b51923b1a3d0854177d2aec17ce34d443abf46831b5331ffc5f428204bd7dad','975417bdbc8e5df051479a271f5a03582df5f09f179771c68e2708dddeb56ef0','registry',4],
 ['BI','0x0526cf035c1156b5c598b0d3c2445e38af2e8bde',20148,'fcf9af68da796223efd06dd4c49a13515b7637a18d51ac81dd9e960c209d3e43','15269fbb3aca4305485be2669a8394ec6a14c75181e1eb4c2d46c5b1ee2a7782','identity',4],
 ['B','0xf634058dc94e6bf8e828e27621320c423bc8b18e',45,'a5f2ee00a27d5787630fdbe0d6346f07bfa1342236ea0f13ecd2c531532ca96d','7604f8b17690bd85de7be0b616a0c999322a6d44ae6f6786c314e5644c78a06a','identity',6],
 ['CF','0x9cb220581b91b0c83223012fe69688b92ad07a76',9547,'900dd0737867952f7a419bf2ce1f03f9d91399c8dfe14302714c2013ee18ff98','6c09090837ace0aefe6bfa24a3bc772d13a9775b7e3109c9fece534a0ce053a6','registry',5],
 ['CI','0x1642634c8cb1c9f1b84c9a1a08534f8c3f4e89f8',24315,'428a094db337bf5b8ce4bc30dcad2e60e440cb832e69af79d652301cc561cced','041172c7cbffc45627f9dd52727a0124cd6eeb2b5830ab392df54f71a6948693','identity',5],
 ['C','0x422df9aa896e883c9cdcbad309c0785b7364a1cf',45,'90f82bbb40a3b92859c124a0af00f988b6510f785bb0ed677e9fa33fd0da8cb7','55e3735acd886d76160bfd959db31dd476e73e46e8a0d70ac36e4c53ef5a2a45','identity',8],
 ['T0','0x3f5bf3edac59d650d8fdf9657a71f2f904a3a4ee',3513,'2ed9911b8a3578e225118bb3ee48db5e27d9ce05bd0968d30bdb9ec750dfe347','4a7a844a493b672816a8adadf8500083dd100dd25976803f3964c079a819d0b9','registry',6],
 ['T1','0x833589fcd6edb6e08f4c7c32d4f71b54bda02913',1852,'98d785fcb1bf847f287adc2310759fd94cc13e754b974bc72131382e8266f607','a6705a10bb756b5dea144591118be77d7af0c3eee3bf2dfe2583dcb0364fefab','registry',8]
].map(([k,address,bytes,sha256,keccak,archive,originId])=>[k,{address,bytes,sha256,keccak:'0x'+keccak,archive,originId}])));
const A=k=>runtimePins[k].address,H='0xc0ed888afe87ed1acf01d9f19bb850159e3ce434',ZERO_ADDRESS='0x'+'0'.repeat(40);
const anchors=freeze({
 P:{number:'77556266',numberHex:'0x49f6a2a',hash:'0x223512034299c6acc43b3e60cc29e7f06c56d8464bfa3d20a0cd507ce8fffa7b'},
 E:{number:'77556267',numberHex:'0x49f6a2b',hash:'0x76e7022a9b50050eea1384b01bdf4528797a29fee93ad3701bf86fa1613a9f44'}
});
const flags=freeze({networkAuthorized:false,quoteAuthorized:false,ownerApproved:false,actualOriginProven:false,actualNewStateObserved:false,sourceBytecodeEquivalence:false,tokenBehaviorVerified:false,actualEffectiveFeeVerified:false,transactionBoundaryStateVerified:false,providerCompletenessProven:false,headerConsensusIndependentlyVerified:false,currentVerified:false,actualFullInputVerified:false,exactQuoteEligible:false,candidateEligible:false,executable:false,profitDetermined:false,inclusionVerified:false,opportunityPersistenceVerified:false});
const limits=freeze({maximumOriginAttempts:63,delayMs:545,minimumPostCompletionSpacingMs:535,timeoutMs:12000,maximumElapsedMs:180000,maxResponseBytes:600000,maxJournalBytes:6*1024*1024,maxResultBytes:12*1024*1024});
const fnRows=freeze([
 ['T0','t0_decimals','decimals()','0x313ce567',['uint8'],[],['18']],
 ['T1','t1_decimals','decimals()','0x313ce567',['uint8'],[],['6']],
 ['BF','basic_implementation','implementation()','0x5c60da1b',['address'],[],[A('BI')]],
 ['BF','basic_lookup','getPool(address,address)','0x531aa03e',['address'],[A('T0'),A('T1')],[A('B')]],
 ['BF','basic_factory_membership','isPool(address)','0x5b16ebb7',['bool'],[A('B')],[true]],
 ['B','basic_factory','factory()','0xc45a0155',['address'],[],[A('BF')]],
 ['B','basic_type','POOL_TYPE()','0x648da859',['bytes32'],[],[encodeBytes32String('V2_VOLATILE')]],
 ['B','basic_metadata','metadata()','0x392f37e9',['uint256','uint256','uint256','uint256','address','address'],[],null],
 ['B','basic_reserves','getReserves()','0x0902f1ac',['uint256','uint256','uint256'],[],null],
 ['CF','cl_implementation','poolImplementation()','0xcefa7799',['address'],[],[A('CI')]],
 ['CF','cl_lookup','getPool(address,address,int24)','0x28af8d0b',['address'],[A('T0'),A('T1'),100],[A('C')]],
 ['CF','cl_factory_membership','isPool(address)','0x5b16ebb7',['bool'],[A('C')],[true]],
 ['C','cl_factory','factory()','0xc45a0155',['address'],[],[A('CF')]],
 ['C','cl_token0','token0()','0x0dfe1681',['address'],[],[A('T0')]],
 ['C','cl_token1','token1()','0xd21220a7',['address'],[],[A('T1')]],
 ['C','cl_tick_spacing','tickSpacing()','0xd0c93a7c',['int24'],[],['100']],
 ['CF','cl_default_hook','defaultSwapHook()','0xbc61849d',['address'],[],[H]],
 ['CF','cl_raw_hook_override','poolSwapHook(address)','0xa30e8371',['address'],[A('C')],[ZERO_ADDRESS]],
 ['CF','cl_resolved_hook','getPoolSwapHook(address)','0xd8f75299',['address'],[A('C')],[H]],
 ['C','cl_slot0','slot0()','0x3850c7bd',['uint160','int24','uint16','uint16','uint16','bool'],[],null],
 ['C','cl_liquidity','liquidity()','0x1a686502',['uint128'],[],null]
]);
const ifaces=new Map(fnRows.map(([,role,fn,selector,out])=>{
 const iface=new Interface(['function '+fn+' view returns('+out.join(',')+')']);
 ok(iface.getFunction(fn).selector===selector,'selector_binding');
 return [role,iface];
}));
const clone=k=>'0x363d3d373d3d3d363d73'+A(k).slice(2)+'5af43d82803e903d91602b57fd5bf3';
function verifyCode(alias,raw){
 const p=runtimePins[alias];ok(p&&typeof raw==='string'&&/^0x(?:[0-9a-f]{2})+$/i.test(raw)&&raw.length===2+2*p.bytes,'runtime_length');
 const b=Buffer.from(raw.slice(2),'hex');
 ok(sha(b)===p.sha256&&keccak256(b)===p.keccak,'runtime_digest');
 if(alias==='B'||alias==='C')ok(raw.toLowerCase()===clone(alias==='B'?'BI':'CI'),'clone_mismatch');
 return{bytes:b.length,sha256:p.sha256,keccak:p.keccak};
}
function readPrior(k,replay){
 const p=archivePins[k],prefix='base-2026-12-31-'+k+'-';
 const read=(n,d)=>{const b=readFileSync(new URL(prefix+n,dir));ok(b.length<=48*1024*1024&&sha(b)===d,'prior_archive_digest');return b};
 const z=(n,g,r)=>{const b=gunzipSync(read(n,g),{maxOutputLength:48*1024*1024});ok(sha(b)===r,'prior_archive_raw_digest');return b};
 const m=JSON.parse(read('manifest.json',p.manifest)),a=JSON.parse(z('result.json.gz',p.rg,p.rr)),j=z('journal.jsonl.gz',p.jg,p.jr).toString().trimEnd().split('\n').map(JSON.parse);
 ok(eq(a.journal,j),'prior_journal_binding');
 const v=replay(a,m,j);ok(v.requests===p.requests&&v.failure===null&&v.currentVerified===false&&v.executable===false,'prior_archive_scope');return v;
}
function schedule(){
 const head=(anchor,phase)=>({anchor,role:phase+'_header',method:'eth_getBlockByNumber',params:[anchors[anchor].numberHex,false],expected:{number:anchors[anchor].number,hash:anchors[anchor].hash,relationship:'require P/E pair and final canonical hash equality'}});
 const state=anchor=>{
  const tag={blockHash:anchors[anchor].hash,requireCanonical:true};
  return [...Object.entries(runtimePins).map(([alias,p])=>({anchor,role:'runtime_'+alias,method:'eth_getCode',params:[p.address,tag],expected:{targetAlias:alias,bytes:p.bytes,sha256:p.sha256,keccak:p.keccak}})),
   ...fnRows.map(([alias,role,fn,selector,types,args,bindings])=>({anchor,role,method:'eth_call',params:[{to:A(alias),data:ifaces.get(role).encodeFunctionData(fn,args)},tag],expected:{targetAlias:alias,function:fn,selector,returnTypes:types,bindings}}))];
 };
 const rows=[{anchor:null,role:'chain',method:'eth_chainId',params:[],expected:{chainId:'0x2105'}},head('P','pre'),head('E','pre'),...state('P'),...state('E'),head('P','post'),head('E','post')].map((r,i)=>({id:i+1,...r}));
 ok(rows.length===63&&rows.filter(r=>r.method==='eth_call').length===42&&rows.filter(r=>r.method==='eth_getCode').length===16,'schedule_bound');
 return rows;
}
let memo;
export function buildAeroFirstCrossPoolStateManifest(){
 if(memo)return memo;
 for(const [p,h] of Object.entries(sourcePins))ok(sha(readFileSync(new URL(p,import.meta.url)))===h,'source_pin_mismatch');
 const priorActivity=readPrior('aero-token-pool-activity',replayActivity),priorIdentity=readPrior('aero-token-pool-identity',replayIdentity),priorRegistry=readPrior('aero-token-registry',replayRegistry);
 const priorBasic=readPrior('aero-token-basic-fee-aware',replayBasic),priorCL=readPrior('aero-active-cl-state',replayCL);
 const chrono=buildAeroSmallestBundleEventChronology(),coord=readAeroSmallestBundleCoordinateGap(),priorHash=chrono.window.providerObservedEndpoints.last.hash;
 ok(priorIdentity.head.hash===priorHash&&priorRegistry.head.hash===priorHash&&priorBasic.head.hash===priorHash&&priorCL.head.hash===priorHash&&coord.anchor.hash===priorHash&&priorActivity.endpoints.last.hash===priorHash&&coord.frozenBundle.eligiblePaths===0&&eq(coord.frozenBundle.poolAddresses,[A('C'),A('B')]),'prior_same_anchor');
 for(const [alias,p] of Object.entries(runtimePins)){
  const r=(p.archive==='identity'?priorIdentity:priorRegistry).journal.find(r=>r.id===p.originId);
  ok(r?.method==='eth_getCode'&&r.params[0].toLowerCase()===p.address&&r.params[1]===priorHash,'prior_code_preimage');
  verifyCode(alias,r.result);
 }
 const eventGroups=chrono.observedEventBlockGroups.filter(b=>b.crossPool);
 ok(eventGroups.length===4&&eventGroups[0].blockNumber===anchors.E.number&&eventGroups[0].blockHash===anchors.E.hash&&BigInt(anchors.P.number)+1n===BigInt(anchors.E.number),'earliest_cross_pool_binding');
 const selectedEvents=chrono.events.filter(e=>[anchors.P.number,anchors.E.number].includes(e.blockNumber));
 ok(eq(selectedEvents.map(e=>[e.poolAddress,e.blockNumber,e.blockHash,e.transactionIndex,e.logIndex,e.transactionHash]),[
  [A('B'),anchors.P.number,anchors.P.hash,'2','6','0xf857e80554938a8a1c5446ec044d2c83b61603a951d32b35a7be8f545e687fb6'],
  [A('B'),anchors.E.number,anchors.E.hash,'5','15','0x2d918d8c8f13ca1da92bd00b4df0ec4bc2bcb903dedc384a5b0fb331582d5e30'],
  [A('C'),anchors.E.number,anchors.E.hash,'9','31','0xd8142f14b053f50d35d4ce18549c08f9e279c5279ed53eb683334ccb0007b4f9'],
  [A('C'),anchors.E.number,anchors.E.hash,'14','48','0x37fc585bdc62b3143bb5a79820511f60f829ac2f3ff673b43cd30791fe24fcb0']
 ]),'selected_event_binding');
 const retained=priorActivity.journal.filter(j=>j.role==='range').flatMap(j=>normalizeRange(j.result,Number(BigInt(j.params[0].fromBlock)),Number(BigInt(j.params[0].toBlock)))).filter(e=>[anchors.P.number,anchors.E.number].includes(e.blockNumber));
 ok(retained.filter(e=>e.blockHash===anchors.P.hash).length===2&&retained.filter(e=>e.blockHash===anchors.E.hash).length===4,'retained_event_scope');
 const emitted=retained.filter(e=>e.poolAddress===A('C')&&e.blockHash===anchors.E.hash).map(e=>({sqrtPriceX96:e.fields.sqrtPriceX96,liquidity:e.fields.liquidity,tick:e.fields.tick,transactionHash:e.transactionHash,logIndex:e.logIndex}));
 ok(eq(emitted.map(e=>[e.sqrtPriceX96,e.liquidity,e.tick]),[['52213127515951125587081','4573756864503623000','-284665'],['52212721024805382867935','4573756864503623000','-284665']]),'emitted_tuple_binding');
 memo=freeze({schemaVersion:1,profile:'aero_first_cross_pool_event_endpoints_offline_plan',purpose:'Identity-bound raw post-block coordinate comparison only',status:'offline_proposal_not_authorized',window:{startUtc:null,endUtc:null,kind:'placeholder_not_authority'},chainId:8453,anchors,runtimePins,comparisonHookAddress:H,hookAddressIsNotRequestTarget:true,sourcePins,archivePins,planModuleSHA256:sha(readFileSync(new URL('./aero-first-cross-pool-state-plan.mjs',import.meta.url))),priorIdentityAnchorHash:priorHash,selectedEvents,lastEventCLTuple:emitted.at(-1),limits,requests:schedule(),modeledComputeUnits:1492,unitsAreNotActualBilling:true,newRpcRequests:0,newQuoteRequests:0,...flags});
 return memo;
}
export const digestAeroFirstCrossPoolStateManifest=()=>sha(bytes(buildAeroFirstCrossPoolStateManifest()));
const normalize=v=>typeof v==='bigint'?String(v):typeof v==='string'?v.toLowerCase():v;
function decodeFixedRead(row,raw){
 if(row.method==='eth_getCode')return verifyCode(row.expected.targetAlias,raw);
 ok(row.method==='eth_call','unsupported_isolated_read');
 const iface=ifaces.get(row.role),fn=row.expected.function;
 ok(typeof raw==='string'&&/^0x(?:[0-9a-f]{2})+$/i.test(raw)&&raw.length===2+64*row.expected.returnTypes.length,'abi_length');
 let v;try{const d=iface.decodeFunctionResult(fn,raw);ok(iface.encodeFunctionResult(fn,d).toLowerCase()===raw.toLowerCase(),'abi_noncanonical');v=Array.from(d,normalize);}catch{throw Error('abi_noncanonical');}
 if(row.expected.bindings!==null)ok(eq(v,row.expected.bindings),'getter_binding');
 if(row.role==='basic_metadata')ok(v[0]==='1000000000000000000'&&v[1]==='1000000'&&v[4]===A('T0')&&v[5]===A('T1'),'metadata_binding');
 if(row.role==='cl_slot0'){
  try{const d=decodeSlot0(raw);ok(d.unlocked===true,'slot0_invalid');}catch{throw Error('slot0_invalid');}
 }
 return v;
}
// Pure fixed-row structural inspection, not an observed value at either
// proposed anchor. Headers are deliberately unavailable via this seam.
export function inspectOfflineCrossPoolReadResponse(id,raw){
 ok(Number.isSafeInteger(id)&&id>=1&&id<=63,'unsupported_isolated_read');
 const row=buildAeroFirstCrossPoolStateManifest().requests[id-1];
 ok(row?.id===id&&['eth_call','eth_getCode'].includes(row.method),'unsupported_isolated_read');
 return {id,role:row.role,fixtureInspectionOnly:true,value:decodeFixedRead(row,raw),...flags};
}
const date=s=>typeof s==='string'&&Number.isFinite(Date.parse(s))&&new Date(Date.parse(s)).toISOString()===s;
const shape=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&eq(Object.keys(x).sort(),keys.slice().sort());
const safeErrors=new Set(['transport_error','response_too_large','response_read_error','credential_echo_refused','malformed_json','provider_rpc_error','transport_failed','transport_time_budget','timeout','canonical_form_rejected','fixed_scope_refused','invalid_utf8']);
const validationErrors=new Set(['wrong_chain','header_binding','header_reconstruction','header_relationship','post_header_binding','runtime_length','runtime_digest','clone_mismatch','unsupported_isolated_read','abi_length','abi_noncanonical','getter_binding','metadata_binding','reserve_metadata_mismatch','reserve_timestamp_invalid','slot0_invalid']);
function header(row,raw){
 const a=anchors[row.anchor];ok(raw&&raw.hash===a.hash&&raw.number===a.numberHex&&typeof raw.parentHash==='string'&&/^0x[0-9a-f]{64}$/.test(raw.parentHash)&&typeof raw.timestamp==='string'&&/^0x(?:0|[1-9a-f][0-9a-f]{0,15})$/.test(raw.timestamp)&&Array.isArray(raw.transactions)&&raw.transactions.every(t=>typeof t==='string'&&/^0x[0-9a-f]{64}$/.test(t)),'header_binding');
 let h;try{h=reconstructHeaderHash(raw);}catch{throw Error('header_reconstruction');}
 ok(h===a.hash,'header_reconstruction');
 return {number:a.number,hash:h,parentHash:raw.parentHash,timestampSeconds:String(BigInt(raw.timestamp))};
}
const rational=(numerator,denominator)=>({numerator:String(numerator),denominator:String(denominator)});
function pairProjection(s,lastTuple){
 const at=k=>{
  const x=s[k],m=x.basic_metadata,r=x.basic_reserves,c=x.cl_slot0,liq=x.cl_liquidity[0],r0=BigInt(r[0]),r1=BigInt(r[1]),sqrt=BigInt(c[0]);
  const N=r1*(2n**192n),D=r0*sqrt*sqrt,comparable=r0>0n&&r1>0n&&sqrt>0n&&c[5]===true;
  return {header:x.pre,basic:{metadata:{scale0:m[0],scale1:m[1],reserve0:r[0],reserve1:r[1],token0:m[4],token1:m[5]},reserveTimestamp:r[2]},cl:{sqrtPriceX96:c[0],tick:c[1],observationIndex:c[2],observationCardinality:c[3],observationCardinalityNext:c[4],unlocked:c[5],activeLiquidity:liq},rawCoordinateComparison:comparable?{basicOverCL:rational(N,D),relativeCoordinateGapBps:rational(10000n*(N-D),D)}:null};
 };
 const P=at('P'),E=at('E'),p=P.rawCoordinateComparison?.relativeCoordinateGapBps,e=E.rawCoordinateComparison?.relativeCoordinateGapBps;
 const delta=p&&e?rational(BigInt(e.numerator)*BigInt(p.denominator)-BigInt(p.numerator)*BigInt(e.denominator),BigInt(p.denominator)*BigInt(e.denominator)):null;
 return {P,E,signedGapDifferenceEminusPBps:delta,ECLLastReturnedEventReconciliation:{expected:lastTuple,observed:{sqrtPriceX96:E.cl.sqrtPriceX96,liquidity:E.cl.activeLiquidity,tick:E.cl.tick},matches:[E.cl.sqrtPriceX96,E.cl.activeLiquidity,E.cl.tick].every((v,i)=>v===[lastTuple.sqrtPriceX96,lastTuple.liquidity,lastTuple.tick][i]),interpretation:'Endpoint agreement only. Mismatch retained; neither proves transaction-local state.'},interpretation:'Supplied offline transcript validation and descriptive raw coordinate ratio only; not actual origin, marginal quote, fee or settlement.',...flags};
}
// Accepts a finite supplied journal only. Absolute execution window remains
// absent; pacing and elapsed checks are transcript structure, not authority.
export function replayAeroFirstCrossPoolStateJournal(manifest,journal){
 const fixed=buildAeroFirstCrossPoolStateManifest();
 requirePlainJSON(manifest,2*1024*1024,'manifest_json_data');
 requirePlainJSON(journal,limits.maxJournalBytes,'journal_json_data');
 ok(eq(manifest,fixed),'manifest_mismatch');
 ok(Array.isArray(journal)&&journal.length<=63,'journal_scope');
 let jb;try{jb=journalBytes(journal);}catch{throw Error('journal_invalid');}
 ok(jb.length<=limits.maxJournalBytes,'journal_archive_cap');
 const s={P:{},E:{}};
 let failure=null,accepted=0,prev=null,start=null,canonicalRecheckMatched=false;
 const fail=(id,role,reason)=>{failure={id,role,reason};};
 for(let i=0;i<journal.length;i++){
  const row=fixed.requests[i],x=journal[i],fields=['result','error'].filter(k=>x&&Object.hasOwn(x,k));
  if(failure)break;
  if(fields.length!==1||!shape(x,['id','anchor','role','method','params','startedAt','finishedAt',fields[0]])||!['id','anchor','role','method','params'].every(k=>eq(x[k],row[k]))){fail(row.id,row.role,'journal_scope');break;}
  const st=Date.parse(x.startedAt),en=Date.parse(x.finishedAt);
  if(start===null)start=st;
  if(!date(x.startedAt)||!date(x.finishedAt)||en<st||(prev!==null&&st-prev<limits.minimumPostCompletionSpacingMs)||en-start>limits.maximumElapsedMs||en-st>limits.timeoutMs){fail(row.id,row.role,'journal_timing');break;}
  prev=en;
  if(fields[0]==='error'){fail(row.id,row.role,safeErrors.has(x.error)?x.error:'unrecognized_error_code');continue;}
  if(Buffer.byteLength(JSON.stringify(x.result)??'')>limits.maxResponseBytes){fail(row.id,row.role,'response_too_large');continue;}
  try{
   if(row.role==='chain')ok(x.result==='0x2105','wrong_chain');
   else if(row.method==='eth_getBlockByNumber'){
    const h=header(row,x.result),a=s[row.anchor];
    if(row.role==='pre_header'){
     a.pre=h;if(row.anchor==='E')ok(s.P.pre&&h.parentHash===s.P.pre.hash&&BigInt(h.timestampSeconds)>=BigInt(s.P.pre.timestampSeconds),'header_relationship');
    }else{
     ok(eq(h,a.pre),'post_header_binding');a.post=h;
     if(row.anchor==='E'){
      ok(s.P.post&&h.parentHash===s.P.post.hash&&BigInt(h.timestampSeconds)>=BigInt(s.P.post.timestampSeconds),'header_relationship');
      canonicalRecheckMatched=true;
     }
    }
   }else{
    const v=decodeFixedRead(row,x.result),a=s[row.anchor];a[row.role]=v;
    if(row.role==='basic_reserves'){
     ok(a.basic_metadata?.[2]===v[0]&&a.basic_metadata?.[3]===v[1],'reserve_metadata_mismatch');
     ok(a.pre&&BigInt(v[2])<=BigInt(a.pre.timestampSeconds),'reserve_timestamp_invalid');
    }
   }
   accepted++;
  }catch(e){fail(row.id,row.role,validationErrors.has(e?.message)?e.message:'invalid_response');}
 }
 if(!failure&&accepted!==63){const next=fixed.requests[accepted];fail(next.id,next.role,'fixed_acquisition_incomplete');}
 const complete=!failure&&accepted===63&&canonicalRecheckMatched;
 const result={schemaVersion:1,status:complete?'offline_transcript_validated_raw_state_only':'partial_or_unavailable',failure,projection:complete?pairProjection(s,fixed.lastEventCLTuple):null,manifestSHA256:digestAeroFirstCrossPoolStateManifest(),journalSHA256:sha(jb),validatedRows:accepted,suppliedRows:journal.length,trailingRowsAfterTerminalFailure:failure?Math.max(0,journal.length-failure.id):0,canonicalRecheckMatched:complete,actualOriginProven:false,newRpcRequests:0,newQuoteRequests:0,...flags};
 ok(bytes(result).length<=limits.maxResultBytes,'result_archive_cap');
 return result;
}

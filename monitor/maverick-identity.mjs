// Maverick V2 identity research only. Static request specification and pure
// response decoding; deliberately no provider, dynamic target, quote, or trade.
// Quoter-embedded interfaces are public verifier evidence, NOT proof of the
// deployed factory implementation or pagination semantics at this block.
import { Interface, ZeroAddress } from 'ethers';

export const MAVERICK_IDENTITY_ABI = new Interface([
  'function decimals() view returns(uint8)',
  'function poolByTokenCount(address,address,address) view returns(uint256)',
  'function lookup(address,address,uint256,uint256) view returns(address[])',
]);
const contracts = Object.freeze({
  factory:'0x0a7e848aca42d879ef06507fca0e7b33a0a63c1e',
  lens:'0x6a9eb38de5d349fe751e0adb4c0d9d391f94cc8d',
  quoter:'0xb40afdb85a07f37ae217e7d6462e609900dd8d7a',
});
const tokens = Object.freeze([
  Object.freeze({symbol:'USDC',address:'0x833589fcd6edb6e08f4c7c32d4f71b54bda02913',decimals:6}),
  Object.freeze({symbol:'WETH',address:'0x4200000000000000000000000000000000000006',decimals:18}),
  Object.freeze({symbol:'cbBTC',address:'0xcbb7c0000ab88b473b1f5afd9ef808440eed33bf',decimals:8}),
]);
const tokenBySymbol = s => tokens.find(t=>t.symbol===s).address;
const pairs = Object.freeze([
  Object.freeze({pair:'WETH/USDC',tokenAddresses:Object.freeze([tokenBySymbol('WETH'),tokenBySymbol('USDC')])}),
  Object.freeze({pair:'USDC/cbBTC',tokenAddresses:Object.freeze([tokenBySymbol('USDC'),tokenBySymbol('cbBTC')])}),
]);
const head = Object.freeze({number:'77511951',hash:'0x6c163cf6181f96e8718db397f5175d3dc5694b587e8ff266ad2e9964dbb73bb8',parentHash:'0xcfa88da95bea822d381a70ae469c774617915e5898cfc4930eb07881a7b31d5c',timestampSeconds:1798692765});
const maxPage = 9;
const identities = new Set([...Object.values(contracts),...tokens.map(t=>t.address)]);
const fail = (ok,reason) => {if(!ok) throw new Error(reason);};
const header = role => ({role,method:'eth_getBlockByNumber',params:['0x'+BigInt(head.number).toString(16),false]});
const call = (role,to,fn,args=[],metadata={}) => ({role,method:'eth_call',params:[{to,data:MAVERICK_IDENTITY_ABI.encodeFunctionData(fn,args)},head.hash],...metadata});

export function maverickIdentityDeclaration(){
  // Fresh copies preserve identical scope on each invocation, even when a
  // caller mutates a returned manifest. [0,8] accepts the union of inclusive
  // and exclusive conventions, and does NOT assume which is implemented.
  const requests = [
    {role:'chain',method:'eth_chainId',params:[]},header('pre_header'),
    ...Object.entries(contracts).map(([contractRole,address])=>({role:'runtime',contractRole,method:'eth_getCode',params:[address,head.hash]})),
    ...tokens.map(token=>call('precision',token.address,'decimals',[],{token:token.symbol,expectedDecimals:token.decimals})),
    ...pairs.map(p=>call('pair_count',contracts.factory,'poolByTokenCount',[...p.tokenAddresses,ZeroAddress],{pair:p.pair})),
    ...pairs.map(p=>call('pair_page',contracts.factory,'lookup',[...p.tokenAddresses,0,8],{pair:p.pair})),
    header('post_header'),
  ];
  fail(requests.length===13,'request_count_mismatch');
  return structuredClone({schemaVersion:1,profileId:'maverick-v2-fixed-pair-identity-draft-v1',purpose:'Bounded historical identity-only proposal; no subsequent pool calls, quotes, or inferred registry completeness',chainId:8453,head,anchorEvidence:{path:'docs/evidence/base-2026-12-31-v3-shock-exact-declaration.json',sha256:'5dbe765a4f6fc416eb49d56515edce9334401e1025983c6affba3cd89a22548a'},contracts,tokens,pairs,requests,
    sourceEvidence:{officialDeployment:'https://docs.mav.xyz/technical-reference/contract-addresses/v2-contract-addresses',publicQuoterVerifier:'https://sourcify.dev/server/v2/contract/8453/0xb40AfdB85a07f37aE217E7D6462e609900dD8D7A?fields=all',quoterVerifierRawSHA256:'0085735df4c24a7dae895e6be24e6a3d4386d24af48a94f423df626407b5c52d',quoterArchivedRuntimeSHA256:'070891409a7c4d21a3673034381aa9b987de02e98fbb4d024546b6eb247b1240',factoryInterfaceSHA256:'ade3e88d37fff0bbd429ef9b67d7024f6a502aeaab8cc54b513622beaf1e227e',factoryVerification:'public_verifier_unmatched',lensVerification:'unavailable',factoryDeploymentSourceVerified:false,paginationSemanticsVerified:false,quoterHistoricalRuntimeVerified:false},
    bounds:{maxOriginReads:13,paceMs:525,minimumObservedPaceMs:520,timeoutMs:10000,wallClockCapMs:120000,maxResponseBytes:600000,pageStartIndex:0,pageEndIndex:8,maxPageEntries:maxPage,noRetry:true,noReplacement:true},
    status:'draft_not_authorized_for_acquisition',registryMembershipVerified:false,quoteAttempted:false,candidateEligible:false,executable:false});
}

export function decodeMaverickPairCount(raw){
  fail(typeof raw==='string'&&/^0x[0-9a-fA-F]{64}$/.test(raw),'count_abi_invalid');
  // Canonical uint256, retain as a decimal string rather than a lossy Number.
  return BigInt(raw).toString();
}

export function decodeMaverickPairPage(raw){
  fail(typeof raw==='string'&&/^0x(?:[0-9a-fA-F]{64}){2,11}$/.test(raw),'page_abi_invalid');
  fail(BigInt('0x'+raw.slice(2,66))===32n,'page_offset_invalid');
  const n=BigInt('0x'+raw.slice(66,130));
  fail(n<=BigInt(maxPage),'page_count_over_cap');
  fail(raw.length===2+64*(2+Number(n)),'page_length_invalid');
  const entries=[];
  for(let i=0;i<Number(n);i++){
    const word=raw.slice(130+i*64,194+i*64);
    fail(/^0{24}[0-9a-fA-F]{40}$/.test(word),'page_address_padding_invalid');
    const address='0x'+word.slice(24).toLowerCase();
    // Preserve duplicate/aliased nonzero addresses for explicit projection.
    fail(address!==ZeroAddress,'page_zero_address');
    entries.push(address);
  }
  fail(MAVERICK_IDENTITY_ABI.encodeFunctionResult('lookup',[entries]).toLowerCase()===raw.toLowerCase(),'page_noncanonical');
  return entries;
}

const observed = (raw,decoder) => {
  if(raw===null||raw===undefined)return {status:'unobserved',value:null,error:null};
  try{return {status:'observed',value:decoder(raw),error:null};}
  catch(e){return {status:'invalid',value:null,error:/^(count|page)_[a-z_]+$/.test(e.message)?e.message:'decode_failed'};}
};

export function projectMaverickPairPages(input){
  fail(Array.isArray(input)&&input.length<=pairs.length,'row_scope_invalid');
  const map=new Map();
  for(const row of input){
    fail(row&&typeof row==='object'&&pairs.some(p=>p.pair===row.pair)&&!map.has(row.pair),'row_scope_invalid');
    map.set(row.pair,row);
  }
  const rows=pairs.map(({pair,tokenAddresses})=>{
    const raw=map.get(pair)??{};
    const count=observed(raw.countRaw,decodeMaverickPairCount),page=observed(raw.pageRaw,decodeMaverickPairPage);
    return {pair,tokenAddresses:[...tokenAddresses],count,page,status:'unavailable',issues:[],countPageAgreement:null,registryCompletenessVerified:false,registryMembershipVerified:false,poolRuntimeVerified:false,sourceBytecodeEquivalence:false,quoteAttempted:false,candidateEligible:false,executable:false};
  });
  const occurrences=new Map();
  for(const row of rows){
    if(row.page.status!=='observed')continue;
    for(const address of row.page.value){
      if(!occurrences.has(address))occurrences.set(address,[]);
      occurrences.get(address).push(row);
      if(identities.has(address)&&!row.issues.includes('contract_or_token_alias'))row.issues.push('contract_or_token_alias');
    }
  }
  for(const list of occurrences.values())if(list.length>1){
    const distinct=new Set(list.map(r=>r.pair));
    for(const row of new Set(list)){
      if(list.filter(r=>r===row).length>1&&!row.issues.includes('duplicate_within_page'))row.issues.push('duplicate_within_page');
      if(distinct.size>1&&!row.issues.includes('cross_pair_alias'))row.issues.push('cross_pair_alias');
    }
  }
  for(const row of rows){
    const {count,page}=row;
    if(count.status==='observed'&&page.status==='observed'){
      const n=BigInt(count.value),length=BigInt(page.value.length);
      row.countPageAgreement=n===length;
      if(n<length)row.issues.push('page_exceeds_reported_count');
      else if(n>length)row.issues.push('reported_count_exceeds_page');
    }
    if(count.status==='invalid'||page.status==='invalid')row.status='invalid_response_withheld';
    else if(row.issues.some(x=>x!=='reported_count_exceeds_page'))row.status='conflicting_observations_withheld';
    else if(count.status!=='observed'||page.status!=='observed')row.status='partial_observation';
    else if(row.issues.length)row.status='partial_reported_page';
    else row.status=page.value.length===0?'empty_reported_page':'nonempty_reported_page';
    if(count.status==='unobserved'&&page.status==='unobserved')row.status='unavailable';
  }
  return {schemaVersion:1,rows,coverage:{plannedPairs:pairs.length,countsObserved:rows.filter(r=>r.count.status==='observed').length,pagesObserved:rows.filter(r=>r.page.status==='observed').length,reportedNonzeroEntries:rows.reduce((n,r)=>n+(r.page.value?.length??0),0),distinctReportedAddresses:occurrences.size,registryCompletenessVerified:false,allPoolsEnumerated:false},factoryDeploymentSourceVerified:false,paginationSemanticsVerified:false,registryMembershipVerified:false,quoteAttempted:false,candidateEligible:false,executable:false};
}

import test from 'node:test';
import assert from 'node:assert/strict';
import { MAVERICK_IDENTITY_ABI as ABI, maverickIdentityDeclaration as declaration, decodeMaverickPairCount as count, decodeMaverickPairPage as page, projectMaverickPairPages as project } from '../maverick-identity.mjs';

const a='0x0000000000000000000000000000000000001234', b='0x0000000000000000000000000000000000002345';
const c=n=>ABI.encodeFunctionResult('poolByTokenCount',[n]), p=addresses=>ABI.encodeFunctionResult('lookup',[addresses]);
const r=(pair,n,addresses)=>({pair,countRaw:n===null?null:c(n),pageRaw:addresses===null?null:p(addresses)});
const word=n=>BigInt(n).toString(16).padStart(64,'0');

test('fixed historical draft: exactly thirteen origin reads, known factory only, no follow-on targets or quote',()=>{
 const d=declaration(), {requests:s}=d;
 assert.equal(d.head.number,'77511951');assert.equal(d.chainId,8453);assert.equal(s.length,13);assert.equal(d.bounds.maxOriginReads,13);
 assert.deepEqual(s.map(x=>x.role),['chain','pre_header','runtime','runtime','runtime','precision','precision','precision','pair_count','pair_count','pair_page','pair_page','post_header']);
 assert(s.slice(2,12).every(x=>x.params[1]===d.head.hash));
 assert.deepEqual(s[1].params,s.at(-1).params);
 for(const x of s.slice(8,12)){
  assert.equal(x.params[0].to,d.contracts.factory);
  const countCall=x.role==='pair_count', which=countCall?'poolByTokenCount':'lookup';
  const args=ABI.decodeFunctionData(which,x.params[0].data), pair=d.pairs.find(y=>x.pair===y.pair);
  assert.deepEqual(Array.from(args).slice(0,2).map(y=>y.toLowerCase()),pair.tokenAddresses);
  assert.equal(x.params[0].data.slice(0,10),countCall?'0xb4c991c6':'0xe262790d');
  if(countCall)assert.equal(args[2],'0x0000000000000000000000000000000000000000');
  else assert.deepEqual(Array.from(args).slice(2),[0n,8n]);
 }
 assert.equal(d.sourceEvidence.factoryDeploymentSourceVerified,false);assert.equal(d.sourceEvidence.paginationSemanticsVerified,false);assert.equal(d.status,'draft_not_authorized_for_acquisition');assert.equal(d.executable,false);
 d.requests[9].params[0].to=a;d.tokens[0].decimals=99;assert.equal(declaration().requests[9].params[0].to,d.contracts.factory);assert.equal(declaration().tokens[0].decimals,6);
});

test('count accepts the full uint256 range as exact decimal string, rejects noncanonical length and hex',()=>{
 assert.equal(count(c(0n)),'0');assert.equal(count(c(2n**256n-1n)),(2n**256n-1n).toString());
 for(const raw of [null,1,{},'0x','0x1','0x'+word(1)+word(0),'0x'+'z'.repeat(64),'  '+c(1)])assert.throws(()=>count(raw),/count_abi_invalid/);
});

test('page preserves source order, duplicate entries and both zero and maximum shape-valid lengths',()=>{
 assert.deepEqual(page(p([])),[]);assert.deepEqual(page(p([b,a,b])),[b,a,b]);
 const nine=Array.from({length:9},(_,i)=>'0x'+String(i+1).padStart(40,'0'));assert.deepEqual(page(p(nine)),nine);
});

test('page fails closed on offset, declared length, cap, dirty address padding, zero, truncated and trailing bytes',()=>{
 for(const [raw,reason] of [
  ['0x'+word(64)+word(0),'page_offset_invalid'],['0x'+word(32)+word(10),'page_count_over_cap'],['0x'+word(32)+word(1),'page_length_invalid'],
  ['0x'+word(32)+word(1)+'1'.repeat(24)+a.slice(2),'page_address_padding_invalid'],['0x'+word(32)+word(1)+word(0),'page_zero_address'],
  [p([a]).slice(0,-2),'page_abi_invalid'],[p([a])+word(0),'page_length_invalid'],[p(Array(10).fill(a)),'page_abi_invalid'],[[], 'page_abi_invalid'],
 ])assert.throws(()=>page(raw),new RegExp(reason));
});

test('equal count/page and empty page never establish complete enumeration or absent registry, including count zero',()=>{
 const x=project([r('WETH/USDC',1,[a]),r('USDC/cbBTC',0,[])]);
 assert.deepEqual(x.rows.map(y=>y.status),['nonempty_reported_page','empty_reported_page']);
 assert(x.rows.every(y=>y.countPageAgreement&&!y.registryMembershipVerified&&!y.registryCompletenessVerified&&!y.executable));
 assert.deepEqual(x.coverage,{plannedPairs:2,countsObserved:2,pagesObserved:2,reportedNonzeroEntries:1,distinctReportedAddresses:1,registryCompletenessVerified:false,allPoolsEnumerated:false});
 assert.equal(x.factoryDeploymentSourceVerified,false);assert.equal(x.paginationSemanticsVerified,false);assert.equal(x.candidateEligible,false);
});

test('keeps partial counts, oversized count and absent peers distinct; invalid and missing are never zero',()=>{
 const x=project([r('WETH/USDC',2n**256n-1n,[a])]);
 assert.equal(x.rows[0].status,'partial_reported_page');assert.equal(x.rows[0].count.value,(2n**256n-1n).toString());assert.equal(x.rows[0].countPageAgreement,false);
 assert.equal(x.rows[1].status,'unavailable');assert.equal(x.rows[1].count.value,null);assert.equal(x.rows[1].page.value,null);
 const y=project([{pair:'WETH/USDC',countRaw:'0x',pageRaw:p([a])},r('USDC/cbBTC',null,[])]);
 assert.equal(y.rows[0].status,'invalid_response_withheld');assert.equal(y.rows[0].count.error,'count_abi_invalid');assert.deepEqual(y.rows[0].page.value,[a]);
 assert.equal(y.rows[1].status,'partial_observation');assert.equal(y.rows[1].count.status,'unobserved');
});

test('withholds duplicates, cross-pair aliases, known token/contract aliases and impossible count shape without deleting source entries',()=>{
 const d=declaration(), x=project([r('WETH/USDC',2,[a,a,b]),r('USDC/cbBTC',3,[b,d.contracts.factory,d.tokens[0].address])]);
 assert(x.rows.every(y=>y.status==='conflicting_observations_withheld'));
 assert.deepEqual(x.rows[0].issues,['duplicate_within_page','cross_pair_alias','page_exceeds_reported_count']);
 assert.deepEqual(x.rows[1].issues,['contract_or_token_alias','cross_pair_alias']);
 assert.deepEqual(x.rows[0].page.value,[a,a,b]);assert.equal(x.coverage.reportedNonzeroEntries,6);assert.equal(x.coverage.distinctReportedAddresses,4);
});

test('invalid caller row scope is refused, and no unknown pair can be added',()=>{
 for(const raw of [null,{},[r('USDC/WETH',1,[a])],[r('WETH/USDC',1,[a]),r('WETH/USDC',1,[b])],[null]])assert.throws(()=>project(raw),/row_scope_invalid/);
});

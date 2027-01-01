import test from 'node:test';
import assert from 'node:assert/strict';
import {getCreateAddress,keccak256,AbiCoder,toBeHex} from 'ethers';
import {mkdtempSync,writeFileSync,existsSync,rmSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {buildProxyManifest,readFiniteSourceWitness,readActualV4PathWitness,readPendingDenimPlan,readPendingDenimContinuationPlan,readPendingDenimFinalCompletionPlan,readFailedDenimContinuation,readActualDenimWitness,DENIM_FINAL_COMPLETION_MANIFEST,DENIM_FINAL_ACTUAL_ARCHIVE,ACTUAL_BOOTSTRAP_PUBLIC_PIN,DENIM_SECOND_TERMINAL_ARCHIVE,manifestBytes,manifestSHA256,readParentWitness,readFactoryStorageSourceWitness,validateFactoryStorageWord,readParentOnlyStartupSourceWitness,validateReadyBootstrapPublicArtifact,validateReadyScopeApproval,buildReadyScopeReviewCandidate,PROXY_EXECUTION_ADMISSION_ENABLED,qualifyRequest,createMockParentReadGate,originBudgetAllows,PARENT,CONTRACTS,LIMITS,START,END} from '../first-candidate-parent-read-proxy.mjs';
const sender='0x1111111111111111111111111111111111111111',probe=getCreateAddress({from:sender,nonce:0}).toLowerCase(),m=buildProxyManifest(sender,probe),w=readParentWitness();
const endpoint='https://base-mainnet.g.alchemy.com/v2/not-real-fixture_123456789',t0=Date.parse(START)+1000;
const q=(method,params,id=1)=>({jsonrpc:'2.0',id,method,params});
const state={blockHash:PARENT.hash,requireCanonical:true};
function mock({behavior=null,start=t0,sleepHook=null}={}){
 let t=start;const calls=[],audit=[];
 const gate=createMockParentReadGate({m,endpoint,now:()=>t,sleep:async ms=>{if(sleepHook)await sleepHook(ms);t+=ms},audit:x=>audit.push(x),fetcher:async(url,options)=>{
  const request=JSON.parse(options.body);calls.push({request,time:t});assert.equal(url,endpoint);assert.equal(options.redirect,'error');assert.equal(options.method,'POST');assert.ok(options.signal instanceof AbortSignal);
  t+=10;
  if(behavior){const b=behavior(request,options);if(b!==undefined)return b;}
  const result=request.method==='eth_chainId'?'0x2105':request.method==='eth_getBlockByNumber'?w.header:request.method==='eth_getBlockByHash'?w.header:request.method==='eth_getBalance'?'0x0':request.method==='eth_getTransactionCount'?'0x0':request.method==='eth_getCode'?'0x':request.method==='eth_getStorageAt'?'0x'+'0'.repeat(24)+CONTRACTS.axisImplementation.slice(2):null;
  return new Response(JSON.stringify({jsonrpc:'2.0',id:request.id,result}));
 }});
 return {gate,calls,audit,advance:n=>{t+=n}};
}
test('frozen source and exact parent, incomplete lazy-state policy cannot claim production readiness',()=>{
 assert.equal(m.productionProxyReady,false);assert.equal(m.localSettlementReady,false);assert.ok(m.unresolvedDependencies.includes('denim_system_startup_and_predecessor_header_if_required'));assert.equal(m.startupPredecessorAdmitted,false);
 assert.deepEqual(m.parent,PARENT);assert.equal(w.header.transactions.length,14);assert.equal(m.localSender,sender);assert.equal(m.probeAddress,probe);assert.equal(m.createNonce,0);assert.deepEqual(m.freshAccountPreflight.addresses,[sender,probe]);assert.match(manifestSHA256(m),/^[a-f0-9]{64}$/);
 assert.throws(()=>buildProxyManifest(CONTRACTS.axis,probe),/local_probe_scope/);assert.throws(()=>buildProxyManifest(sender,CONTRACTS.axis),/local_probe_scope/);for(const actor of m.excludedOriginalActors)assert.throws(()=>buildProxyManifest(actor,getCreateAddress({from:actor,nonce:0}).toLowerCase()),/local_probe_scope/);
 const mutated=structuredClone(m);mutated.productionProxyReady=true;
 assert.throws(()=>qualifyRequest(q('eth_chainId',[]),mutated),/manifest_scope/);
});
test('exact parent number, hash and canonical object normalized; no latest/predecessor/full tx bodies/pending',()=>{
 const valid=['eth_getBalance','eth_getTransactionCount','eth_getCode'];
 for(const method of valid)for(const tag of [PARENT.number,PARENT.hash,{blockHash:PARENT.hash},{blockNumber:PARENT.number},state])assert.deepEqual(qualifyRequest(q(method,[sender,tag]),m).params,[sender,state]);
 for(const tag of ['latest','pending','safe','finalized','0x49d77c2',PARENT.parentHash,{blockHash:PARENT.hash,requireCanonical:false}])assert.throws(()=>qualifyRequest(q('eth_getBalance',[sender,tag]),m),/unpinned_state/);
 for(const params of [['latest',false],[PARENT.parentHash,false],['0x49d77c2',false]])assert.throws(()=>qualifyRequest(q('eth_getBlockByNumber',params),m),/unpinned_header/);
 assert.throws(()=>qualifyRequest(q('eth_getBlockByHash',[PARENT.hash,true]),m),/header_bodies_refused/);
});
test('only exact reviewed address and storage policy, no guessed USDC slot or unpinned dependency',()=>{
 const slot=m.storageKeys[CONTRACTS.axis][0];
 assert.deepEqual(qualifyRequest(q('eth_getStorageAt',[CONTRACTS.axis,slot,state]),m).params,[CONTRACTS.axis,slot,state]);
 assert.deepEqual(qualifyRequest(q('eth_getProof',[CONTRACTS.axis,[slot],state]),m).params,[CONTRACTS.axis,[slot],state]);
 assert.throws(()=>qualifyRequest(q('eth_getStorageAt',[CONTRACTS.usdc,'0x0',state]),m),/unknown_storage_key/);
 assert.deepEqual(qualifyRequest(q('eth_getCode',[CONTRACTS.usdcImplementation,state]),m).params,[CONTRACTS.usdcImplementation,state]);
 assert.throws(()=>qualifyRequest(q('eth_getCode',[m.excludedUSDCAdmin,state]),m),/unknown_address/);
 assert.throws(()=>qualifyRequest(q('eth_getStorageAt',[CONTRACTS.manager,'0x0',state]),m),/unknown_storage_key/);
 assert.throws(()=>qualifyRequest(q('eth_getProof',[CONTRACTS.axis,[slot,slot],state]),m),/unknown_storage_key/);
 for(const method of ['eth_call','eth_sendRawTransaction','eth_sendTransaction','personal_sign','debug_traceTransaction','trace_replayTransaction','anvil_setStorageAt','anvil_impersonateAccount','evm_mine','eth_getAccountInfo','anvil_nodeInfo','eth_getTransactionByHash'])assert.throws(()=>qualifyRequest(q(method,[]),m),/method_not_allowed/);
});
test('actual header fixture preflight precedes lazy reads, canonical state tags, duplicate cache, final header and minimum spacing',async()=>{
 const x=mock();assert.equal((await x.gate.prepare()).preflighted,true);assert.deepEqual(x.calls.map(c=>c.request.method),['eth_chainId','eth_getBlockByNumber','eth_getCode','eth_getTransactionCount','eth_getBalance','eth_getCode','eth_getTransactionCount','eth_getBalance']);
 assert.equal((await x.gate.handle(q('eth_blockNumber',[]))).result,PARENT.number);assert.equal((await x.gate.handle(q('eth_gasPrice',[]))).result,PARENT.baseFeePerGas);
 const a=await x.gate.handle(q('eth_getBalance',[CONTRACTS.v3,PARENT.number]));assert.equal(a.result,'0x0');assert.deepEqual(x.calls.at(-1).request.params,[CONTRACTS.v3,state]);
 assert.equal((await x.gate.handle(q('eth_getBalance',[CONTRACTS.v3,PARENT.hash],2))).result,'0x0');assert.equal(x.calls.length,9);
 const final=await x.gate.finalize();assert.equal(final.finalHeaderMatched,true);assert.equal(final.failure,null);assert.equal(final.origins,10);
 assert.ok(x.calls.slice(1).every((r,i)=>r.time-(x.calls[i].time+10)>=LIMITS.minPaceMs));assert.equal(x.audit.filter(a=>a.status==='attempted').length,10);assert.equal(x.audit.filter(a=>a.status==='observed').length,10);assert.equal(x.audit.filter(a=>a.status==='same_anchor_cache').length,1);
 assert.ok(x.audit.filter(a=>a.status==='fixed_metadata').every(a=>a.synthetic));
});
test('batch hidden write or unknown key terminal stops before any additional origin',async()=>{
 for(const bad of [q('eth_sendRawTransaction',['0xsignedstuff']),q('eth_getStorageAt',[CONTRACTS.usdc,'0x0',state]),q('eth_getBalance',[sender,'latest']),q('eth_getCode',['0x'+'3'.repeat(40),state])]){
  const x=mock();await x.gate.prepare();await x.gate.handle([q('eth_getBalance',[sender,state],5),bad]);assert.equal(x.gate.state().closed,true);assert.equal(x.calls.length,8);
  await x.gate.handle(q('eth_getBalance',[sender,state]));assert.equal(x.calls.length,8);assert.equal((await x.gate.finalize()).finalHeaderMatched,false);
  assert.doesNotMatch(JSON.stringify(x.audit),/signedstuff/);
 }
});
test('bad parent reconstruction or wrong chain cannot authorize any state origin',async()=>{
 for(const [method,result] of [['eth_chainId','0x1'],['eth_getBlockByNumber',{...w.header,gasUsed:'0x0'}]]){
  const x=mock({behavior:r=>r.method===method?new Response(JSON.stringify({jsonrpc:'2.0',id:r.id,result})):undefined});
  assert.equal((await x.gate.prepare()).preflighted,false);assert.equal(x.gate.state().closed,true);assert.equal(x.calls.length,method==='eth_chainId'?1:2);assert.equal((await x.gate.handle(q('eth_getBalance',[sender,state]))).error.code,-32000);
 }
});
test('credential echoes, malformed envelope, HTTP refusal, unknown code/state and deadlines are terminal',async()=>{
 const key=endpoint.split('/').at(-1);
 for(const behavior of [
  r=>r.method==='eth_getBalance'&&r.params[0]===CONTRACTS.v3?new Response(JSON.stringify({jsonrpc:'2.0',id:r.id,result:key})):undefined,
  r=>r.method==='eth_getBalance'&&r.params[0]===CONTRACTS.v3?new Response('{"jsonrpc":"2.0","id":'+r.id+',"result":"\\u006e'+key.slice(1)+'"}'):undefined,
  r=>r.method==='eth_getBalance'&&r.params[0]===CONTRACTS.v3?new Response(JSON.stringify({jsonrpc:'2.0',id:r.id,error:{code:-32000,message:'sensitive error'}})):undefined,
  r=>r.method==='eth_getBalance'&&r.params[0]===CONTRACTS.v3?new Response('secret response',{status:429}):undefined
 ]){
  const x=mock({behavior});await x.gate.prepare();assert.ok((await x.gate.handle(q('eth_getBalance',[CONTRACTS.v3,state]))).error);assert.equal(x.gate.state().closed,true);assert.doesNotMatch(JSON.stringify(x.audit),/not-real-fixture|sensitive error|secret response/);assert.equal(x.calls.length,9);
 }
 const x=mock();await x.gate.prepare();x.advance(LIMITS.maxTimeMs);assert.ok((await x.gate.handle(q('eth_getBalance',[sender,state]))).error);assert.equal(x.calls.length,8);
 for(const start of [Date.parse(START)-1,Date.parse(END)])assert.throws(()=>mock({start}),/start_window_closed/);
});

test('CLI refuses an exactly hash-approved but incomplete manifest before audit or origin',()=>{
 const dir=mkdtempSync(join(tmpdir(),'parent-proxy-blocked-')),manifest=join(dir,'scope.json'),audit=join(dir,'audit.jsonl');
 const script=fileURLToPath(new URL('../first-candidate-parent-read-proxy.mjs',import.meta.url));
 try{writeFileSync(manifest,manifestBytes(m));const r=spawnSync(process.execPath,[script,'--run',manifest,manifestSHA256(m),audit],{encoding:'utf8',env:{PATH:process.env.PATH},timeout:20000});assert.equal(r.status,1);assert.match(r.stderr,/unavailable or incomplete/);assert.equal(existsSync(audit),false);assert.doesNotMatch(r.stdout,/ready/);}
 finally{rmSync(dir,{recursive:true,force:true})}
});

test('concurrent forbidden batch while pacing never spends a new origin',async()=>{
 let armed=false,wake,entered;const atWait=new Promise(r=>entered=r),paused=new Promise(r=>wake=r);
 const x=mock({sleepHook:async()=>{if(armed){entered();await paused;}}});await x.gate.prepare();armed=true;
 const pending=x.gate.handle(q('eth_getBalance',[CONTRACTS.v3,state]));await atWait;
 await x.gate.handle([q('eth_getBalance',[sender,state]),q('eth_sendRawTransaction',['unsafe'])]);assert.equal(x.gate.state().closed,true);
 wake();assert.ok((await pending).error);assert.equal(x.calls.length,8);assert.equal(x.gate.state().origins,8);assert.equal((await x.gate.finalize()).finalHeaderMatched,false);
});
test('stop during in-flight provider await aborts transport and withholds response even when mock ignores abort',async()=>{
 let entered,wake,signal;const atFetch=new Promise(r=>entered=r),pause=new Promise(r=>wake=r);
 const x=mock({behavior:(r,options)=>r.method==='eth_getBalance'&&r.params[0]===CONTRACTS.v3?(async()=>{signal=options.signal;entered();await pause;return new Response(JSON.stringify({jsonrpc:'2.0',id:r.id,result:'0x0'}));})():undefined});
 await x.gate.prepare();const pending=x.gate.handle(q('eth_getBalance',[CONTRACTS.v3,state]));await atFetch;
 x.gate.stop();assert.equal(signal.aborted,true);wake();assert.ok((await pending).error);assert.equal(x.calls.length,9);assert.equal(x.audit.filter(r=>r.origin===9&&r.status==='observed').length,0);assert.equal(x.audit.filter(r=>r.origin===9&&r.status==='withheld').length,1);assert.equal((await x.gate.finalize()).finalHeaderMatched,false);
});
const fakeProof=(address,keys=[],{codeHash=m.historicalRuntimePins[address]?.keccak256??keccak256('0x'),balance='0x0',nonce='0x0',values=[]}={})=>({address,accountProof:['0xc0'],balance,codeHash,nonce,storageHash:'0x'+'0'.repeat(64),storageProof:keys.map((key,i)=>({key,value:values[i]??'0x0',proof:['0xc0']}))});
const wrap=(r,result)=>new Response(JSON.stringify({jsonrpc:'2.0',id:r.id,result}));
test('proof shape requires pinned code hash and AXIS implementation slot; no storage trie verification asserted',async()=>{
 const slot=m.storageKeys[CONTRACTS.axis][0],correct=fakeProof(CONTRACTS.axis,[slot],{values:[CONTRACTS.axisImplementation]});
 for(const [p,accept] of [[correct,true],[{...correct,codeHash:'0x'+'1'.repeat(64)},false],[{...correct,storageProof:[{...correct.storageProof[0],value:'0x1'}]},false]]){
  const x=mock({behavior:r=>r.method==='eth_getProof'?wrap(r,p):undefined});await x.gate.prepare();const out=await x.gate.handle(q('eth_getProof',[CONTRACTS.axis,[slot],state]));assert.equal(!out.error,accept);assert.equal(x.gate.state().closed,!accept);assert.equal(m.storageProofCryptographicallyVerified,false);
 }
});
test('cross-method proof/balance/nonce/storage contradictions terminal in either order',async()=>{
 for(const [first,second] of [
  [q('eth_getBalance',[CONTRACTS.v3,state]),q('eth_getProof',[CONTRACTS.v3,[],state])],
  [q('eth_getProof',[CONTRACTS.v3,[],state]),q('eth_getTransactionCount',[CONTRACTS.v3,state])],
  [q('eth_getStorageAt',[CONTRACTS.manager,m.storageKeys[CONTRACTS.manager][1],state]),q('eth_getProof',[CONTRACTS.manager,[m.storageKeys[CONTRACTS.manager][1]],state])],
  [q('eth_getProof',[CONTRACTS.manager,[m.storageKeys[CONTRACTS.manager][1]],state]),q('eth_getStorageAt',[CONTRACTS.manager,m.storageKeys[CONTRACTS.manager][1],state])]
 ]){
  const x=mock({behavior:r=>{
   if(r.method==='eth_getProof')return wrap(r,fakeProof(r.params[0],r.params[1],{balance:'0x1',nonce:'0x1',values:['0x1']}));
   if(r.method==='eth_getStorageAt')return wrap(r,'0x'+'0'.repeat(64));
  }});
  await x.gate.prepare();assert.ok(!(await x.gate.handle(first)).error);assert.ok((await x.gate.handle(second)).error);assert.equal(x.gate.state().failure,'inconsistent_parent_state');
 }
});
test('mandatory fresh account preflight refuses nonempty sender before readiness; postflight origin reserved',async()=>{
 const x=mock({behavior:r=>r.method==='eth_getCode'&&r.params[0]===sender?wrap(r,'0x6000'):undefined});
 assert.equal((await x.gate.prepare()).preflighted,false);assert.equal(x.calls.length,3);assert.equal(x.gate.state().closed,true);
 assert.equal(originBudgetAllows(238,'lazy_state'),true);assert.equal(originBudgetAllows(239,'lazy_state'),false);assert.equal(originBudgetAllows(239,'postflight_parent'),true);assert.equal(originBudgetAllows(240,'postflight_parent'),false);
});

test('actual six-origin USDC identity and finite machine-derived token/layout keys, only requisite manager scope allowed',()=>{
 const wit=readFiniteSourceWitness(),abi=AbiCoder.defaultAbiCoder(),hash=(address,slot)=>keccak256(abi.encode(['address','uint256'],[address,BigInt(slot)]));
 assert.equal(m.usdcHistoricalIdentity.implementation,CONTRACTS.usdcImplementation);assert.equal(m.usdcHistoricalIdentity.admin,m.excludedUSDCAdmin);
 assert.equal(m.historicalRuntimePins[CONTRACTS.usdcImplementation].bytes,23464);assert.equal(m.historicalRuntimePins[CONTRACTS.usdcImplementation].keccak256,'0x11b75a237997ab8328f65b2d5a55c10f0346d0a175741ed42ddf4f2c66b9e873');
 assert.equal(wit.identity.implementation,CONTRACTS.usdcImplementation);assert.deepEqual(m.derivedPolicy.tokenAccounts,[sender,probe,CONTRACTS.v3,CONTRACTS.manager,CONTRACTS.hook]);
 const axis=m.storageKeys[CONTRACTS.axis],usdc=m.storageKeys[CONTRACTS.usdc];
 assert.equal(axis.length,8);assert.equal(usdc.length,11);
 for(const account of m.derivedPolicy.tokenAccounts){assert.ok(axis.includes(hash(account,m.derivedPolicy.axisNamespace)));assert.ok(usdc.includes(hash(account,9)));}
 for(const spender of [CONTRACTS.v3,CONTRACTS.manager]){
  assert.ok(axis.includes(hash(spender,hash(probe,BigInt(m.derivedPolicy.axisNamespace)+1n))));assert.ok(usdc.includes(hash(spender,hash(probe,10))));
  assert.throws(()=>qualifyRequest(q('eth_getStorageAt',[CONTRACTS.axis,hash(spender,hash(sender,BigInt(m.derivedPolicy.axisNamespace)+1n)),state]),m),/unknown_storage_key/);
  assert.throws(()=>qualifyRequest(q('eth_getStorageAt',[CONTRACTS.usdc,hash(spender,hash(sender,10)),state]),m),/unknown_storage_key/);
 }
 assert.equal(m.storageKeys[CONTRACTS.v3].length,21);assert.equal(m.storageKeys[CONTRACTS.hook].length,1);assert.equal(m.storageKeys[CONTRACTS.manager].length,5);assert.equal(Object.keys(m.pendingStorageKeys).length,0);assert.equal(m.excludedStorageKeys[CONTRACTS.manager].length,3);
 for(const key of m.excludedStorageKeys[CONTRACTS.manager])assert.throws(()=>qualifyRequest(q('eth_getStorageAt',[CONTRACTS.manager,key,state]),m),/unknown_storage_key/);
 assert.ok(!m.storageKeys[CONTRACTS.factory]);assert.equal(m.productionProxyReady,false);assert.equal(m.localSettlementReady,false);assert.equal(m.storageProofCryptographicallyVerified,false);
 assert.throws(()=>buildProxyManifest(m.excludedUSDCAdmin,getCreateAddress({from:m.excludedUSDCAdmin,nonce:0}).toLowerCase()),/local_probe_scope/);
});
test('USDC proxy implementation and admin raw/proof words exact, wrong values withheld',async()=>{
 const address=CONTRACTS.usdc,keys=m.storageKeys[address].slice(0,2),values=[CONTRACTS.usdcImplementation,m.excludedUSDCAdmin];
 const correct=fakeProof(address,keys,{values});
 for(const [p,accepted] of [[correct,true],[{...correct,storageProof:[{...correct.storageProof[0],value:'0x1'},correct.storageProof[1]]},false],[{...correct,storageProof:[correct.storageProof[0],{...correct.storageProof[1],value:'0x1'}]},false]]){
  const x=mock({behavior:r=>r.method==='eth_getProof'?wrap(r,p):undefined});await x.gate.prepare();const z=await x.gate.handle(q('eth_getProof',[address,keys,state]));assert.equal(!z.error,accepted);assert.equal(x.gate.state().closed,!accepted);
 }
 for(const [key,value] of keys.map((k,i)=>[k,values[i]])){
  const good=mock({behavior:r=>r.method==='eth_getStorageAt'?wrap(r,toBeHex(BigInt(value),32)):undefined});await good.gate.prepare();assert.ok(!(await good.gate.handle(q('eth_getStorageAt',[address,key,state]))).error);
  const bad=mock({behavior:r=>r.method==='eth_getStorageAt'?wrap(r,toBeHex(1,32)):undefined});await bad.gate.prepare();assert.ok((await bad.gate.handle(q('eth_getStorageAt',[address,key,state]))).error);
 }
});
test('cross-proof storageHash inconsistent for same anchored account withheld, identical digest accepted',async()=>{
 const address=CONTRACTS.axis,k=m.storageKeys[address][0],keys=[[],[k]],proof=(r,changed)=>({...fakeProof(address,r.params[1],{values:[CONTRACTS.axisImplementation]}),storageHash:'0x'+(changed&&r.params[1].length?'1':'0').repeat(64)});
 for(const changed of [false,true]){
  const x=mock({behavior:r=>r.method==='eth_getProof'?wrap(r,proof(r,changed)):undefined});await x.gate.prepare();
  assert.ok(!(await x.gate.handle(q('eth_getProof',[address,keys[0],state]))).error);
  const second=await x.gate.handle(q('eth_getProof',[address,keys[1],state]));assert.equal(!!second.error,changed);assert.equal(x.gate.state().failure,changed?'inconsistent_parent_state':null);
 }
});

test('actual V4 parent replay binds strict zero-protocol no-crossing path and exact observed manager/hook words',async()=>{
 const v=readActualV4PathWitness(),p=v.projection;
 assert.equal(m.v4ActualArchive.rr,'be910f2eab1bfb75adf7ca42337ed9f5fa647d6d41a5ea77be09abe0c2bb0a82');assert.deepEqual(m.v4HistoricalPath,v);
 assert.equal(p.path.strictOneWordNoCrossing,true);assert.equal(p.path.activeWord,-1180);assert.equal(p.slot0.protocolFeePacked,0);assert.equal(p.path.conditionalNominal.outputRaw,'1502519');assert.equal(p.path.conditionalNominal.conditionalOnly,true);
 const slots=Object.values(v.slots);
 for(const r of slots){
  const good=mock({behavior:q=>q.method==='eth_getStorageAt'?wrap(q,r.word):undefined});await good.gate.prepare();assert.equal((await good.gate.handle(q('eth_getStorageAt',[r.address,r.key,state]))).result,r.word);
  const bad=mock({behavior:q=>q.method==='eth_getStorageAt'?wrap(q,toBeHex(BigInt(r.word)+1n,32)):undefined});await bad.gate.prepare();assert.ok((await bad.gate.handle(q('eth_getStorageAt',[r.address,r.key,state]))).error);assert.equal(bad.gate.state().closed,true);
 }
 const slot=v.slots['parent_bitmap_-1180'],correct=fakeProof(slot.address,[slot.key],{values:['0x'+BigInt(slot.word).toString(16)]});
 const x=mock({behavior:r=>r.method==='eth_getProof'?wrap(r,correct):undefined});await x.gate.prepare();assert.ok(!(await x.gate.handle(q('eth_getProof',[slot.address,[slot.key],state]))).error);
 const y=mock({behavior:r=>r.method==='eth_getProof'?wrap(r,{...correct,storageProof:[{...correct.storageProof[0],value:'0x0'}]}):undefined});await y.gate.prepare();assert.ok((await y.gate.handle(q('eth_getProof',[slot.address,[slot.key],state]))).error);
});
test('Denim companion account-only proposal explicitly pending; all four accounts, proof and storage rejected',()=>{
 const p=m.pendingSystemAccountOnlyPolicy;
 assert.deepEqual(Object.values(p.addresses),['0x0000000000000000000000000000000000000000','0x4200000000000000000000000000000000000019','0x420000000000000000000000000000000000001a','0x420000000000000000000000000000000000001b']);
 assert.deepEqual(p.methods,['eth_getCode','eth_getTransactionCount','eth_getBalance']);assert.equal(p.accountReadsAdmitted,false);assert.equal(p.storageAdmitted,false);assert.equal(p.implementationAdmitted,false);assert.equal(p.proofAdmitted,false);
 for(const address of Object.values(p.addresses)){
  for(const method of p.methods)assert.throws(()=>qualifyRequest(q(method,[address,state]),m),/unknown_address/);
  assert.throws(()=>qualifyRequest(q('eth_getProof',[address,[],state]),m),/unknown_address/);assert.throws(()=>qualifyRequest(q('eth_getStorageAt',[address,'0x0',state]),m),/unknown_address/);
 }
 assert.equal(m.productionProxyReady,false);assert.equal(m.localSettlementReady,false);
});

test('contradicted original Denim plan only, excludes every system actor and derives 13 slots without unreviewed proof',()=>{
 const p=readPendingDenimPlan(),a=p.addresses;
 assert.equal(p.manifestSHA256,'9482a009e5c4aef149207289b49ec9962eed6f2cac48adcad9f6457a8737a528');assert.equal(p.actualArchiveVerified,false);assert.equal(m.systemWitness,null);assert.equal(m.systemScopeDerivedFromActual,false);assert.equal(m.localWindowApproved,false);
 assert.ok(Date.parse(m.startUtc)>=Date.parse('2027-01-01T02:45:00.000Z'));
 assert.deepEqual(Object.keys(p.storageKeys).sort(),[a.baseTime,a.l1Block].sort());assert.deepEqual(p.storageKeys[a.baseTime].slice(-1),[toBeHex(0,32)]);assert.deepEqual(p.storageKeys[a.l1Block].slice(2),[0,1,2,3,4,5,7,8].map(n=>toBeHex(n,32)));
 assert.equal(Object.values(p.storageKeys).flat().length,13);assert.equal(p.codeContracts.length,4);assert.equal(p.accountOnly.length,5);assert.equal(Object.keys(p.codePins).length,9);
 assert.equal(p.proxyAdminReadAdmitted,false);assert.equal(p.proofAdmitted,false);assert.equal(p.originalHypothesisSuperseded,true);assert.equal(p.correctedImplementationAdmitted,false);assert.ok(m.excludedSystemActors.includes(p.observedCorrectedImplementation));
 assert.throws(()=>qualifyRequest(q('eth_getCode',[p.observedCorrectedImplementation,state]),m),/unknown_address/);
 for(const address of Object.values(a)){
  assert.ok(m.excludedSystemActors.includes(address));
  assert.throws(()=>buildProxyManifest(address,getCreateAddress({from:address,nonce:0}).toLowerCase()),/local_sender_scope|local_probe_scope/);
  assert.throws(()=>qualifyRequest(q('eth_getCode',[address,state]),m),/unknown_address/);
 }
 assert.ok(!m.storageKeys[a.l1Block]);assert.ok(!m.storageKeys[a.baseTime]);assert.equal(m.productionProxyReady,false);assert.equal(m.localSettlementReady,false);
});
test('actual Denim final completion archive requires five separately supplied digests, not arbitrary admission booleans or fixture promotion',()=>{
 const fake='0'.repeat(64);
 for(const d of [undefined,{}, {rg:fake,rr:fake,jg:fake}, {rg:fake,rr:fake,jg:fake,jr:fake,ready:true}])assert.throws(()=>readActualDenimWitness(d),/denim_approved_final_completion_digests_required/);
 // Fixed path only. Before acquisition it is missing; after acquisition a
 // wrong supplied gzip digest still fails closed. Never writes test data there.
 const digests={manifest:'12'.repeat(32),rg:'23'.repeat(32),rr:'34'.repeat(32),jg:'45'.repeat(32),jr:'56'.repeat(32)};
 for(const d of [{...digests,rg:fake},{...digests,rr:digests.rg},{...digests,jr:digests.manifest}])assert.throws(()=>readActualDenimWitness(d),/denim_approved_final_completion_digests_required/);
 assert.throws(()=>readActualDenimWitness({...digests,manifest:'9482a009e5c4aef149207289b49ec9962eed6f2cac48adcad9f6457a8737a528'}),/denim_partial_archives_not_admissible/);
 assert.throws(()=>readActualDenimWitness({rg:fake,rr:fake,jg:fake,jr:fake}),/denim_approved_final_completion_digests_required/);assert.throws(()=>readActualDenimWitness(DENIM_SECOND_TERMINAL_ARCHIVE),/denim_partial_archives_not_admissible/);
 assert.throws(()=>readActualDenimWitness(digests),/ENOENT|denim_final_completion_archive_digest|denim_final_completion_manifest_required/);
 const altered=structuredClone(m);altered.systemWitness={actualArchiveVerified:true};altered.productionProxyReady=true;assert.throws(()=>qualifyRequest(q('eth_chainId',[]),altered),/manifest_scope/);
 const attempted=structuredClone(m);attempted.systemWitness={actualArchiveVerified:true,archiveDigests:digests};assert.throws(()=>qualifyRequest(q('eth_chainId',[]),attempted),/ENOENT|denim_final_completion_archive_digest|denim_final_completion_manifest_required/);
});

test('frozen continuation manifest binds corrected source and exactly 3 rechecks plus 26 unrequested roles without admission',()=>{
 const pin='cdc95426f8b7fb0126eff92d024c5da10b32eda3291f2697d4ee2f1d8b947a08';
 const x=readPendingDenimContinuationPlan(pin),old=readPendingDenimPlan();
 assert.equal(x.manifest.requests.length,29);assert.equal(x.correctedRequests.length,35);assert.equal(x.manifest.priorTerminal.failure.reason,'implementation_slot_mismatch');assert.deepEqual(x.manifest.requests.slice(0,3).map(r=>r.previousOrigin),[1,2,9]);
 assert.deepEqual(x.manifest.requests.slice(3).map(r=>r.previousOrigin),Array.from({length:26},(_,i)=>10+i));
 assert.equal(x.plan.addresses.l1BlockImplementation,'0x8bde8f549f56d405f07e1aa15df9e1fc69839881');assert.equal(x.plan.codePins[x.plan.addresses.l1BlockImplementation].bytes,1813);
 assert.equal(Object.hasOwn(x.plan.codePins,old.addresses.l1BlockImplementation),false);assert.equal(x.plan.actualArchiveVerified,false);
 assert.equal(m.systemWitness,null);assert.equal(m.productionProxyReady,false);assert.throws(()=>readPendingDenimContinuationPlan(old.manifestSHA256),/denim_continuation_manifest_required/);
});

test('exact terminal27 beneficiary nonce8 source and five-origin final plan remain unadmitted',()=>{
 const second=readFailedDenimContinuation();assert.equal(second.summary.requests,27);assert.equal(second.summary.failure.reason,'beneficiary_nonce_nonzero');assert.equal(second.summary.zeroBeneficiaryNonce,'0x8');assert.equal(second.summary.zeroBeneficiaryCode,'0x');assert.equal(second.summary.actualCombinedRolesComplete,false);
 const x=readPendingDenimFinalCompletionPlan(DENIM_FINAL_COMPLETION_MANIFEST);
 assert.equal(x.manifest.requests.length,5);assert.equal(x.correctedRequests.length,35);assert.deepEqual(x.manifest.requests.map(r=>r.previousContinuationOrigin),[1,2,27,28,29]);assert.deepEqual(x.manifest.requests.map(r=>r.previousOrigin),[1,2,33,34,35]);assert.equal(x.plan.zeroBeneficiaryNonce,'0x8');assert.equal(x.plan.actualArchiveVerified,false);
 assert.equal(m.systemWitness,null);assert.equal(m.productionProxyReady,false);assert.throws(()=>readPendingDenimFinalCompletionPlan(DENIM_SECOND_TERMINAL_ARCHIVE.manifest),/denim_final_completion_manifest_required/);
});

test('factory source and archived getters bind only two expected raw storage words; factory proofs remain denied',()=>{
 const f=readFactoryStorageSourceWitness();
 assert.equal(f.sourcePin.sha256,'5b352879a32d700395f8974ae1801bfaddba1aee94ccc099620424a067a95c00');
 assert.equal(f.runtimePin.bytes,24535);assert.equal(f.directRawStorageObserved,false);assert.equal(f.reverseMappingAdmitted,false);
 assert.deepEqual(f.storageWords.map(r=>r.key),['0xed324b35f62fdc77c78de53d91bcd4cfa30253fdc1a2199dc3fa055cb62342f9','0xfb8cf1d12598d1a039dd1d106665851a96aadf67d0d9ed76fceea282119208b7']);
 for(const r of f.storageWords){assert.equal(validateFactoryStorageWord(f,r.key,r.word),true);assert.equal(validateFactoryStorageWord(f,r.key,'0x0'),false);assert.throws(()=>qualifyRequest(q('eth_getStorageAt',[CONTRACTS.factory,r.key,state]),m),/unknown_storage_key/);}
 assert.equal(validateFactoryStorageWord(f,f.storageWords[1].key,'0xa'),true);assert.equal(validateFactoryStorageWord(f,'0x'+'f'.repeat(64),'0xa'),false);
 assert.throws(()=>qualifyRequest(q('eth_getProof',[CONTRACTS.factory,[],state]),m),/factory_proof_refused/);
 assert.throws(()=>qualifyRequest(q('eth_getProof',[CONTRACTS.factory,[f.storageWords[0].key],state]),m),/factory_proof_refused/);
 assert.equal(PROXY_EXECUTION_ADMISSION_ENABLED,false);assert.equal(m.readyPolicyCandidateQualified,false);assert.equal(m.derivedPolicy.factoryProofAdmitted,false);
});
test('startup and reviewed scope are parent-only and bootstrap/final-completion evidence cannot be substituted',()=>{
 const x=readParentOnlyStartupSourceWitness();assert.equal(x.sourcePin.sha256,'ba0157e2bbb16dd6f90078ba22c9b73e27f4794062f4b0e23cecc78fdcd08d46');assert.equal(x.predecessorAdmitted,false);assert.equal(x.actualStartupVerified,false);assert.equal(x.startupValidationDepositsSourceExpected,true);
 const h='12'.repeat(32),g='34'.repeat(32),boot={schemaVersion:1,profile:'first_candidate_nonsecret_dev_bootstrap_v1',source:'actual_disposable_nonfork_local_account_only',owner:sender,probe,createNonce:0,seedSHA256:h,readCount:7,localChainId:31337,noTransactions:true,noSigning:true,actualForkVerified:false,settlementVerified:false,executionAdmitted:false};
 assert.deepEqual(validateReadyBootstrapPublicArtifact(boot,sender,probe),{owner:sender,probe,seedSHA256:h,createNonce:0});
 for(const patch of [{owner:CONTRACTS.axis},{createNonce:1},{actualForkVerified:true},{seedSHA256:'0'.repeat(64)}])assert.throws(()=>validateReadyBootstrapPublicArtifact({...boot,...patch},sender,probe),/ready_scope_actual_bootstrap_public_actor/);
 const expected={localSender:sender,probeAddress:probe,seedSHA256:h,bootstrapArtifactSHA256:g,denimArchiveDigests:{manifest:DENIM_FINAL_COMPLETION_MANIFEST},factorySourceSHA256:h,startupSourceSHA256:g,proxySourceSHA256:h,runnerSourceSHA256:g,supervisorSourceSHA256:h},review={schemaVersion:1,profile:'first_candidate_parent_only_ready_scope_review_v1',parentHash:PARENT.hash,chainId:8453,localExecutionChainId:31337,localMiner:'0x'+'0'.repeat(40),startUtc:START,endUtc:END,independentScopeReviewed:true,windowReviewed:true,oneAttempt:true,predecessorDenied:true,unknownReadsDenied:true,executionAuthorized:false,...expected};
 assert.equal(validateReadyScopeApproval(review,expected),true);
 for(const patch of [{parentHash:'0x'+'0'.repeat(64)},{predecessorDenied:false},{unknownReadsDenied:false},{windowReviewed:false},{executionAuthorized:true},{localSender:CONTRACTS.axis},{factorySourceSHA256:g}])assert.throws(()=>validateReadyScopeApproval({...review,...patch},expected),/ready_scope_review/);
 assert.throws(()=>buildProxyManifest(sender,probe,null,{bootstrapArtifactSHA256:h,scopeApprovalArtifactSHA256:g}),/ready_scope_final_actual_required/);
 assert.throws(()=>buildReadyScopeReviewCandidate({arbitrary:true}),/ready_scope_candidate_input/);
});

test('actual completed final5 independently binds 35 roles, corrected runtime, nonce8 and finite disabled proxy scope',()=>{
 const x=readActualDenimWitness(DENIM_FINAL_ACTUAL_ARCHIVE),zero='0x'+'0'.repeat(40);
 assert.equal(x.actualArchiveVerified,true);assert.equal(x.priorMismatchesPreserved,true);assert.equal(x.firstTerminalOrigins,9);assert.equal(x.secondTerminalOrigins,27);assert.equal(x.actualFinalCompletionOrigins,5);assert.equal(x.combinedUniqueRoles,35);
 assert.equal(x.storageWords.length,13);assert.equal(Object.keys(x.runtimePins).length,9);assert.equal(Object.keys(x.nativeMetadata).length,5);assert.equal(x.nativeMetadata[zero].nonce,'0x8');assert.equal(BigInt(x.nativeMetadata[zero].balance),17745498747622581831n);
 assert.equal(x.runtimePins['0x8bde8f549f56d405f07e1aa15df9e1fc69839881'].bytes,1813);assert.equal(Object.hasOwn(x.runtimePins,'0x3ba4007f5c922fbb33c454b41ea7a1f11e83df2c'),false);
 const pending=buildProxyManifest(sender,probe,DENIM_FINAL_ACTUAL_ARCHIVE);
 assert.equal(pending.systemScopeDerivedFromActual,true);assert.equal(pending.readyPolicyCandidateQualified,false);assert.equal(pending.localMiner,zero);assert.equal(pending.productionProxyReady,false);assert.equal(pending.localSettlementReady,false);assert.equal(pending.localWindowApproved,false);assert.equal(pending.readyScopeWitness,null);
 assert.throws(()=>qualifyRequest(q('eth_getProof',[CONTRACTS.factory,[],state]),pending),/factory_proof_refused/);
 assert.equal(qualifyRequest(q('eth_getTransactionCount',[zero,state]),pending).params[0],zero);
 assert.throws(()=>readActualDenimWitness({...DENIM_FINAL_ACTUAL_ARCHIVE,rg:'12'.repeat(32)}),/denim_final_completion_archive_pin/);
});

test('actual public bootstrap and actual final archive derive exact disabled review template without private seed',()=>{
 const b=buildReadyScopeReviewCandidate({bootstrapArtifactSHA256:ACTUAL_BOOTSTRAP_PUBLIC_PIN.sha256,denimArchiveDigests:DENIM_FINAL_ACTUAL_ARCHIVE});
 assert.equal(b.localSender,ACTUAL_BOOTSTRAP_PUBLIC_PIN.owner);assert.equal(b.probeAddress,ACTUAL_BOOTSTRAP_PUBLIC_PIN.probe);assert.equal(b.seedSHA256,ACTUAL_BOOTSTRAP_PUBLIC_PIN.seedSHA256);assert.equal(b.localMiner,'0x'+'0'.repeat(40));assert.equal(b.independentScopeReviewed,false);assert.equal(b.windowReviewed,false);assert.equal(b.executionAuthorized,false);assert.equal(b.oneAttempt,true);assert.equal(b.predecessorDenied,true);assert.equal(b.unknownReadsDenied,true);
 assert.throws(()=>buildReadyScopeReviewCandidate({bootstrapArtifactSHA256:'12'.repeat(32),denimArchiveDigests:DENIM_FINAL_ACTUAL_ARCHIVE}),/ready_scope_bootstrap_digest/);
});

import test from 'node:test';import assert from 'node:assert/strict';
import {getCreateAddress} from 'ethers';
import {SUPERVISOR_ENABLED,FLAGS,PIN,PARENT,WINDOW,preflightSummary,validateFlags,verifyBinaryBytes,verifyActorBinding,checkChildEnvironmentKeys,verifyProcessSnapshot,verifyListenerSnapshot,verifyPortsVacant,validateFixtureSequence} from '../first-candidate-local-supervisor-preflight.mjs';
const sha='1'.repeat(64),uid=1000,env=['HOME','TMPDIR'],proxyEnv=[...env,'BASE_RPC_URL'],t=Date.parse(WINDOW.start)+1;
const p=(pid,pin=PIN)=>({pid,uid,startTicks:'123',exeDev:'7',exeInode:String(pid+100),exeBytes:pin.bytes,exeSHA256:pin.sha});
const proxy=p(101),node=p(102),runner=p(103);
const l=port=>({tcp4:'0: 0100007F:'+port.toString(16)+' 00000000:0000 0A 0 0 0 0 0 99',tcp6:'',links:['socket:[99]']});
const r=(kind,fields={})=>({kind,at:t,fixture:true,...fields});
const seq=[
 r('ports_vacant',{tcp4:'',tcp6:''}),r('permanent_attempt_reserved',{exclusiveCreate:true,fsync:true,mode:0o600,manifestSHA256:sha}),
 r('proxy_started',{identity:proxy,noShell:true,envKeys:proxyEnv}),r('proxy_ready',{identity:proxy,listener:l(38551),ready:true,parent:PARENT,manifestSHA256:sha}),
 r('anvil_started',{identity:node,noShell:true,flags:FLAGS,envKeys:env}),r('anvil_ready',{identity:node,listener:l(38552),chainId:31337,parent:PARENT,emptyPool:true,oneDevAccount:true,noAutomine:true}),
 r('runner_started',{identity:runner,noShell:true,envKeys:env,anvilIdentity:node,proxyIdentity:proxy}),r('runner_exited',{pid:runner.pid,exitCode:0}),
 r('anvil_terminated',{pid:node.pid,identityCheckBeforeSignal:true,exited:true,portVacant:true}),r('proxy_postflight',{parent:PARENT,finalHeaderMatched:true,originBudgetWithinLimit:true,noWrites:true}),
 r('proxy_terminated',{pid:proxy.pid,exited:true,portVacant:true,sharedLockReleasedByOwner:true}),r('evidence_retained',{markerStillPresent:true,logsCredentialScreened:true,journalSHA256:sha,proxyAuditSHA256:sha,noMnemonicSaved:true})
];
test('disabled preflight exposes precise mnemonic bootstrap blocker and cannot certify actual launch',()=>{
 assert.equal(SUPERVISOR_ENABLED,false);assert.equal(preflightSummary().mnemonicReview.explicitMnemonicEnvBinding,false);assert.ok(preflightSummary().unresolvedDependencies.includes('prelaunch_dev_actor_address_unavailable_without_secret_argv'));
 assert.equal(validateFixtureSequence(seq,{manifestSHA256:sha,uid}).syntheticSequenceComplete,true);assert.equal(validateFixtureSequence(seq,{manifestSHA256:sha,uid}).actualRuntimeVerified,false);
});
test('exact startup flags immutable, wrong binary, arbitrary endpoint, explicit seed and override fail',()=>{
 assert.equal(validateFlags(FLAGS),true);for(const v of ['--mnemonic','--fork-state-by-number','--auto-impersonate','--fork-transaction-hash'])assert.throws(()=>validateFlags([...FLAGS,v]));
 assert.throws(()=>verifyBinaryBytes(Buffer.alloc(1)));const bad=FLAGS.map(x=>x==='http://127.0.0.1:38551'?'https://other.invalid':x);assert.throws(()=>validateFlags(bad));
});
test('upstream key only in proxy environment, no inherited wallet/network variables',()=>{
 assert.equal(checkChildEnvironmentKeys('anvil',env),true);assert.equal(checkChildEnvironmentKeys('proxy',proxyEnv),true);
 for(const key of ['BASE_RPC_URL','MNEMONIC','PRIVATE_KEY','HTTP_PROXY','NODE_OPTIONS','PATH'])assert.throws(()=>checkChildEnvironmentKeys('anvil',[...env,key]));
 assert.throws(()=>checkChildEnvironmentKeys('proxy',env));assert.throws(()=>checkChildEnvironmentKeys('runner',proxyEnv));
});
test('nonce0 derivation and actor exclusions using fixed public fixture addresses',()=>{
 const a='0x'+'1'.repeat(40),b=getCreateAddress({from:a,nonce:0}).toLowerCase(),c='0x'+'2'.repeat(40);
 assert.equal(verifyActorBinding(a,b,c),true);assert.throws(()=>verifyActorBinding(a,c,b));assert.throws(()=>verifyActorBinding(a,b,c,[a]));assert.throws(()=>verifyActorBinding(a,b,a));
});
test('listener port and PID/inode/start/UID mutation rejected',()=>{
 assert.equal(verifyListenerSnapshot({...l(38552),port:38552}),true);
 assert.throws(()=>verifyListenerSnapshot({...l(38552),port:38552,links:[]}));
 assert.throws(()=>verifyListenerSnapshot({...l(38552),port:38552,tcp4:l(38552).tcp4.replace('0100007F','00000000')}));
 assert.throws(()=>verifyPortsVacant(l(38551).tcp4,''));
 for(const [key,value] of [['pid',999],['uid',0],['startTicks','125'],['exeInode','1'],['exeSHA256',sha]])assert.throws(()=>verifyProcessSnapshot(node,{...node,[key]:value}));
});
test('fixture phases cannot skip permanent marker, postflight, cleanup, or extend clock',()=>{
 const bad=(i,patch)=>seq.map((x,j)=>i===j?{...x,...patch}:x);
 for(const [i,patch] of [[1,{fsync:false}],[3,{manifestSHA256:'2'.repeat(64)}],[5,{chainId:8453}],[8,{identityCheckBeforeSignal:false}],[9,{finalHeaderMatched:false}],[11,{noMnemonicSaved:false}],[11,{at:t+WINDOW.maximumElapsedMs+1}],[0,{fixture:false}]])assert.throws(()=>validateFixtureSequence(bad(i,patch),{manifestSHA256:sha,uid}));
 assert.throws(()=>validateFixtureSequence(seq.filter((_,i)=>i!==9),{manifestSHA256:sha,uid}));
 assert.equal(validateFixtureSequence(seq.slice(0,8),{manifestSHA256:sha,uid}).nextPhase,'anvil_terminated');
});
test('proposed nonsecret u64 seed design produces two fixed plans and only permits one public fixture account',async()=>{
 const {hypotheticalSeedFlags,validateHypotheticalSeedFlags,verifyBootstrapAccount}=await import('../first-candidate-local-supervisor-preflight.mjs');
 const seed='123456789',p=hypotheticalSeedFlags(seed);
 assert.equal(p.admitted,false);assert.ok(!p.bootstrap.includes('--fork-url'));assert.ok(p.bootstrap.includes('--quiet'));assert.ok(!p.fork.includes('--mnemonic-random'));assert.equal(p.fork.at(-1),seed);
 assert.equal(validateHypotheticalSeedFlags(seed,p.bootstrap,p.fork),true);
 for(const bad of ['0','-1','1e3','18446744073709551616','0x1','01'])assert.throws(()=>hypotheticalSeedFlags(bad));
 assert.throws(()=>validateHypotheticalSeedFlags(seed,[...p.bootstrap,'--config-out','file'],p.fork));
 assert.throws(()=>validateHypotheticalSeedFlags(seed,p.bootstrap,p.fork.map(x=>x===seed?'98765432':x)));
 const fixture={fixture:true,chainId:31337,accounts:['0x'+'3'.repeat(40)],nonce:'0x0',balance:'0x0',code:'0x',emptyPool:true,noAutomine:true};
 const x=verifyBootstrapAccount(fixture);assert.equal(x.probeAddress,getCreateAddress({from:fixture.accounts[0],nonce:0}).toLowerCase());assert.equal(x.actualAccountVerified,false);
 for(const patch of [{fixture:false},{chainId:8453},{nonce:'0x1'},{balance:'0x1'},{accounts:[fixture.accounts[0],fixture.accounts[0]]}])assert.throws(()=>verifyBootstrapAccount({...fixture,...patch}));
});

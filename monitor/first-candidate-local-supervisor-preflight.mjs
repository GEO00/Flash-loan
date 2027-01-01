// Offline coordinator design and fixture guards only. Deliberately no spawn,
// child process control, RPC, wallet generation, environment reads or writes.
import {createHash} from 'node:crypto';
import {getCreateAddress} from 'ethers';

export const SUPERVISOR_ENABLED=false;
export const SOURCE_MNEMONIC_REVIEW=Object.freeze({
 commit:'a85487150c92bfc121bd8e574288c60373253c0c',
 url:'https://raw.githubusercontent.com/foundry-rs/foundry/a85487150c92bfc121bd8e574288c60373253c0c/crates/anvil/src/cmd.rs',
 sha256:'cb291933a8b30fb262ee0dac75b05c119f4dc99e670d1f07364d831e634becc6',
 explicitMnemonicEnvBinding:false,randomMnemonicGeneratedAtNodeStartup:true,
 preLaunchAddressKnownWithApprovedFlags:false,
 deterministicUnsafeSeedSupported:true,seedType:'u64_nonsecret_dev_only',seedEntropyBits:128,seedRng:'rand 0.8.8 StdRng, rand_chacha 0.3.1, rand_core 0.6.4',
 sourceConfigSHA256:'d4fa7d9df142f789b23cf700d15ef0b66ebdf2248ea795af3e625e30591bb6d2',cargoLockSHA256:'036761e21df0ec3da47e78aeb926d93e094707f83eb7d867eb589d2f72612216',derivationPath:"m/44'/60'/0'/0/0",
 quietSuppressesStartupWalletOutput:true,configOutForbidden:true
});
export const PIN=Object.freeze({bytes:53110272,sha:'5740ddc7d7c1399926b0d6ef0622eb9aa27cc2091164f879cce521a27a333f2d'});
export const FLAGS=Object.freeze(['--network','base','--hardfork','base:denim','--chain-id','31337','--fork-block-number','77428675','--fork-url','http://127.0.0.1:38551','--no-fork-node-info','--no-bal','--no-create2','--no-storage-caching','--no-mining','--retries','0','--gas-price','5000000','--allow-equal-timestamps','--host','127.0.0.1','--port','38552','--accounts','1','--mnemonic-random']);
export const BOOTSTRAP_PORT=38553;
const seedString=x=>typeof x==='string'&&/^[1-9][0-9]{0,19}$/.test(x)&&BigInt(x)<=18446744073709551615n;
export function hypotheticalSeedFlags(seed){
 ok(seedString(seed),'unsafe_test_seed_out_of_range');
 // Explicitly proposed only. Same nonsecret seed in both isolated invocations,
 // no phrase or private key generated here. Both stdout/stderr discarded.
 return {fixtureDesignOnly:true,bootstrap:['--chain-id','31337','--host','127.0.0.1','--port',String(BOOTSTRAP_PORT),'--accounts','1','--balance','0','--no-mining','--no-create2','--quiet','--mnemonic-seed-unsafe',seed],fork:[...FLAGS.slice(0,-1),'--quiet','--balance','1','--mnemonic-seed-unsafe',seed],stdio:'discard_stdout_stderr',admitted:false};
}
export function validateHypotheticalSeedFlags(seed,bootstrap,fork){
 const p=hypotheticalSeedFlags(seed);ok(eq(p.bootstrap,bootstrap)&&eq(p.fork,fork),'seed_startup_flags_not_exact');return true;
}
export function verifyBootstrapAccount(fixture){
 ok(exact(fixture,['fixture','chainId','accounts','nonce','balance','code','emptyPool','noAutomine'])&&fixture.fixture===true&&fixture.chainId===31337&&Array.isArray(fixture.accounts)&&fixture.accounts.length===1&&address(fixture.accounts[0])&&fixture.nonce==='0x0'&&fixture.balance==='0x0'&&fixture.code==='0x'&&fixture.emptyPool===true&&fixture.noAutomine===true,'bootstrap_fixture_unqualified');
 return {fixture:true,publicAddress:fixture.accounts[0],probeAddress:getCreateAddress({from:fixture.accounts[0],nonce:0}).toLowerCase(),createNonce:0,actualAccountVerified:false};
}
export const PARENT='0x35b7981f2252d859831bcd44b0f58a16e8720250467d1b1d4a280bd7df93e980';
export const WINDOW=Object.freeze({start:'2027-01-01T01:45:00.000Z',end:'2027-01-01T02:15:00.000Z',maximumElapsedMs:480000});
const ok=(v,r)=>{if(!v)throw Error(r)},eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),digest=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),address=x=>typeof x==='string'&&/^0x[0-9a-f]{40}$/.test(x)&&!/^0x0{40}$/.test(x);
const exact=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&eq(Object.keys(x).sort(),keys.slice().sort());
const sha=x=>createHash('sha256').update(x).digest('hex');
export function verifyBinaryBytes(bytes){ok(Buffer.isBuffer(bytes)&&bytes.length===PIN.bytes&&sha(bytes)===PIN.sha,'anvil_binary_pin');return true;}
export function validateFlags(flags){ok(eq(flags,FLAGS),'startup_flags_not_exact');return true;}
export function verifyActorBinding(sender,probe,miner,excluded=[]){
 ok(address(sender)&&address(probe)&&address(miner)&&Array.isArray(excluded)&&excluded.every(address),'invalid_actor');
 ok(getCreateAddress({from:sender,nonce:0}).toLowerCase()===probe,'incorrect_nonce0_probe');
 ok(new Set([sender,probe,miner]).size===3&&[sender,probe,miner].every(a=>!excluded.includes(a)),'actor_alias_or_protocol_address');
 return true;
}
// Keys only: secret values are never accepted by the offline verifier.
export function checkChildEnvironmentKeys(kind,keys){
 const permitted=kind==='anvil'?['HOME','XDG_CONFIG_HOME','XDG_CACHE_HOME','XDG_DATA_HOME','TMPDIR','LANG']:kind==='proxy'?['HOME','XDG_CONFIG_HOME','XDG_CACHE_HOME','XDG_DATA_HOME','TMPDIR','LANG','BASE_RPC_URL']:kind==='runner'?['HOME','XDG_CONFIG_HOME','XDG_CACHE_HOME','XDG_DATA_HOME','TMPDIR','LANG']:null;
 ok(permitted&&Array.isArray(keys)&&new Set(keys).size===keys.length&&keys.every(k=>permitted.includes(k)),'child_environment_not_isolated');
 ok(keys.includes('HOME')&&keys.includes('TMPDIR')&&((kind==='proxy')===keys.includes('BASE_RPC_URL')),'child_environment_required_keys');
 return true;
}
function listeners(tcp,port,version){
 const p=port.toString(16).toUpperCase().padStart(4,'0');
 return tcp.split('\n').flatMap(line=>{const a=line.trim().split(/\s+/);return a[3]==='0A'&&a[1]?.toUpperCase().endsWith(':'+p)?[{version,ip:a[1].split(':')[0].toUpperCase(),inode:a[9]}]:[]});
}
export function verifyListenerSnapshot({tcp4,tcp6,links,port}){
 ok(typeof tcp4==='string'&&typeof tcp6==='string'&&Array.isArray(links)&&[38551,38552,BOOTSTRAP_PORT].includes(port),'listener_snapshot_invalid');
 const rows=[...listeners(tcp4,port,4),...listeners(tcp6,port,6)];
 ok(rows.length===1&&rows[0].version===4&&rows[0].ip==='0100007F'&&/^\d+$/.test(rows[0].inode??'')&&links.includes('socket:['+rows[0].inode+']'),'listener_not_owned_exclusive_ipv4');
 return true;
}
export function verifyPortsVacant(tcp4,tcp6){
 ok(typeof tcp4==='string'&&typeof tcp6==='string'&&[38551,38552,BOOTSTRAP_PORT].every(p=>listeners(tcp4,p,4).length+listeners(tcp6,p,6).length===0),'prelaunch_port_not_vacant');return true;
}
export function verifyProcessSnapshot(expected,actual){
 const fields=['pid','uid','startTicks','exeDev','exeInode','exeBytes','exeSHA256'];
 const valid=x=>exact(x,fields)&&Number.isSafeInteger(x.pid)&&x.pid>1&&Number.isSafeInteger(x.uid)&&x.uid>=0&&/^\d+$/.test(x.startTicks)&&/^\d+$/.test(String(x.exeDev))&&/^\d+$/.test(String(x.exeInode))&&Number.isSafeInteger(x.exeBytes)&&x.exeBytes>0&&digest(x.exeSHA256);
 ok(valid(expected)&&valid(actual)&&eq(expected,actual),'process_identity_replaced');return true;
}
export function preflightSummary(){
 return Object.freeze({profile:'first_candidate_local_supervisor_preflight_v1',enabled:SUPERVISOR_ENABLED,chainId:8453,localExecutionChainId:31337,parent:PARENT,anvilPin:PIN,flags:FLAGS,window:WINDOW,mnemonicReview:SOURCE_MNEMONIC_REVIEW,unresolvedDependencies:[
 'prelaunch_dev_actor_address_unavailable_without_secret_argv',
 'independently_reviewed_nonsecret_seed_bootstrap_and_exact_fork_flag_revision_required',
 'proxy_and_runner_execution_revisions_remain_independently_closed',
 'actual_op_parent_and_child_semantics_unverified'
 ],noRpc:true,noLaunch:true,noSigning:true,noWalletGeneration:true});
}
// Fixture-only state journal validator. Never executes any transition.
const ORDER=['ports_vacant','permanent_attempt_reserved','proxy_started','proxy_ready','anvil_started','anvil_ready','runner_started','runner_exited','anvil_terminated','proxy_postflight','proxy_terminated','evidence_retained'];
export function validateFixtureSequence(rows,{manifestSHA256,uid}){
 ok(Array.isArray(rows)&&rows.length<=ORDER.length&&digest(manifestSHA256)&&Number.isSafeInteger(uid)&&uid>=0,'fixture_sequence_schema');
 let last=0,anchor=0,proxy=null,node=null,runner=null;
 for(let i=0;i<rows.length;i++){
 const r=rows[i],kind=ORDER[i];ok(r&&r.fixture===true&&r.kind===kind&&Number.isSafeInteger(r.at)&&r.at>=last&&r.at>=Date.parse(WINDOW.start)&&r.at<Date.parse(WINDOW.end),'fixture_sequence_order');
 if(i===0)anchor=r.at;last=r.at;ok(r.at-anchor<=WINDOW.maximumElapsedMs,'fixture_sequence_budget');
 if(kind==='ports_vacant')verifyPortsVacant(r.tcp4,r.tcp6);
 if(kind==='permanent_attempt_reserved')ok(r.exclusiveCreate===true&&r.fsync===true&&r.mode===0o600&&r.manifestSHA256===manifestSHA256,'permanent_marker_required');
 if(kind==='proxy_started'){proxy=r.identity;ok(proxy?.uid===uid&&r.noShell===true,'proxy_process_start');verifyProcessSnapshot(proxy,proxy);checkChildEnvironmentKeys('proxy',r.envKeys);}
 if(kind==='proxy_ready'){verifyProcessSnapshot(proxy,r.identity);verifyListenerSnapshot({...r.listener,port:38551});ok(r.ready===true&&r.parent===PARENT&&r.manifestSHA256===manifestSHA256,'proxy_not_ready');}
 if(kind==='anvil_started'){node=r.identity;ok(node?.uid===uid&&node.exeBytes===PIN.bytes&&node.exeSHA256===PIN.sha&&r.noShell===true,'anvil_process_start');verifyProcessSnapshot(node,node);validateFlags(r.flags);checkChildEnvironmentKeys('anvil',r.envKeys);}
 if(kind==='anvil_ready'){verifyProcessSnapshot(node,r.identity);verifyListenerSnapshot({...r.listener,port:38552});ok(r.chainId===31337&&r.parent===PARENT&&r.emptyPool===true&&r.oneDevAccount===true&&r.noAutomine===true,'local_node_preflight');}
 if(kind==='runner_started'){runner=r.identity;ok(runner?.uid===uid&&r.noShell===true,'runner_process_start');verifyProcessSnapshot(runner,runner);checkChildEnvironmentKeys('runner',r.envKeys);verifyProcessSnapshot(node,r.anvilIdentity);verifyProcessSnapshot(proxy,r.proxyIdentity);}
 if(kind==='runner_exited')ok(r.pid===runner.pid&&Number.isInteger(r.exitCode),'runner_exit_unconfirmed');
 if(kind==='anvil_terminated')ok(r.pid===node.pid&&r.identityCheckBeforeSignal===true&&r.exited===true&&r.portVacant===true,'anvil_not_terminated');
 if(kind==='proxy_postflight')ok(r.parent===PARENT&&r.finalHeaderMatched===true&&r.originBudgetWithinLimit===true&&r.noWrites===true,'proxy_postflight_unqualified');
 if(kind==='proxy_terminated')ok(r.pid===proxy.pid&&r.exited===true&&r.portVacant===true&&r.sharedLockReleasedByOwner===true,'proxy_not_terminated');
 if(kind==='evidence_retained')ok(r.markerStillPresent===true&&r.logsCredentialScreened===true&&digest(r.journalSHA256)&&digest(r.proxyAuditSHA256)&&r.noMnemonicSaved===true,'evidence_not_retained');
 }
 return {fixture:true,validatedPhases:rows.length,nextPhase:ORDER[rows.length]??null,syntheticSequenceComplete:rows.length===ORDER.length,supervisorEnabled:false,actualRuntimeVerified:false,executionAdmitted:false};
}

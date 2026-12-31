import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {addressBloomIndices,assessHeaderLogScope,reconstructHeaderHash} from '../header-log-bloom.mjs';
import {readVerifiedEvidence} from '../v3-fixed-live-logs.mjs';
import {replayPinnedBloom,replayExtendedBloom,replayWethBloom} from '../v3-bloom-replay.mjs';
const archived=await readVerifiedEvidence();
const b=archived.blocks[0],header=archived.journal[1].result,addresses=archived.journal[2].params[0].address;
const evaluate=(h=header,expectedHead=b.head,scope=addresses,observedLogs=b.logs)=>assessHeaderLogScope({header:h,expectedHead,addresses:scope,observedLogs});
test('actual Base header hash and two address bloom indices match the pinned scope',()=>{
 assert.equal(reconstructHeaderHash(header),b.head.hash);
 assert.deepEqual(addressBloomIndices(addresses[0]),[1296,722,368]);
 assert.deepEqual(addressBloomIndices(addresses[1]),[589,2003,1086]);
 const out=evaluate();
 assert.equal(out.status,'all_scoped_addresses_excluded_by_header_bloom');
 assert.equal(out.currentVerified,false);assert.equal(out.executable,false);
 assert.equal(out.poolStateUnchangedProven,false);
 assert.equal(out.headerConsensusIndependentlyVerified,false);
});
test('one set of all three bits is a possible match only, not proof of logs',()=>{
 const modified={...header,logsBloom:'0x'+'f'.repeat(512)};
 modified.hash=reconstructHeaderHash(modified);
 const out=evaluate(modified,{...b.head,hash:modified.hash});
 assert.equal(out.status,'scoped_log_lookup_needed');
 assert.equal(out.rows[0].disposition,'may_have_logs');
 assert.equal(out.rows[1].disposition,'may_have_logs');
 assert.equal(out.providerLogCompletenessProven,false);
 // Positive exact three-bit membership is bit order-sensitive.
 const bits=addressBloomIndices(addresses[0]).reduce((n,i)=>n|(1n<<BigInt(i)),0n);
 const selective={...header,logsBloom:'0x'+bits.toString(16).padStart(512,'0')};
 selective.hash=reconstructHeaderHash(selective);
 const selected=evaluate(selective,{...b.head,hash:selective.hash});
 assert.deepEqual(selected.rows.map(x=>x.disposition),['may_have_logs','excluded_by_header_bloom']);
});
test('mutated bloom, other hash, incomplete header, scope aliases and inconsistent provider log fail closed',()=>{
 for(const h of [{...header,logsBloom:'0x'+'0'.repeat(512)},{...header,requestsHash:undefined},{...header,number:'0x00'},{...header,hash:'0x'+'1'.repeat(64)},{...header,extraData:'0x01'},{...header,parentHash:'0x'+'1'.repeat(64)}])assert.equal(evaluate(h).status,'unavailable');
 for(const scope of [[],[addresses[0],addresses[0].toUpperCase().replace('0X','0x')],['0x'+'0'.repeat(40)],['invalid']])assert.equal(evaluate(header,b.head,scope).status,'unavailable');
 assert.equal(evaluate(header,{...b.head,timestampSeconds:b.head.timestampSeconds+1}).status,'unavailable');
 assert.equal(evaluate(header,b.head,addresses,[{address:addresses[0],blockHash:b.head.hash,blockNumber:header.number,removed:false}]).status,'unavailable');
});
test('immutable actual five-block replay: ten provider headers and ten pool-address exclusions, no new observations',async()=>{
 const out=await replayPinnedBloom();
 assert.equal(out.verifiedHeaderResponses,10);assert.equal(out.scopedBlocks,5);assert.equal(out.excludedBlocks,5);assert.equal(out.addressChecks,10);assert.equal(out.excludedAddresses,10);
 assert.equal(out.actualLogReadsSkipped,0);assert.equal(out.skippedLogReadsCounterfactualOnly,5);
 const frozen=readFileSync(new URL('../../docs/evidence/base-2026-12-31-v3-header-bloom-reconciliation.json',import.meta.url));
 assert.deepEqual(JSON.parse(frozen),out);
 assert.equal(createHash('sha256').update(frozen).digest('hex'),'22fdcbd0bebd223e45322e136b6b1eb89d7818f9d680e96a1adb12a6b597e430');
 assert.equal(out.currentVerified,false);assert.equal(out.executable,false);
});
test('extended actual stablecoin cohort: 32 raw headers, 32 pool checks, all 16 address scopes excluded',async()=>{
 const out=await replayExtendedBloom();
 assert.equal(out.verifiedHeaderResponses,32);assert.equal(out.scopedBlocks,16);assert.equal(out.excludedBlocks,16);
 assert.equal(out.addressChecks,32);assert.equal(out.excludedAddresses,32);assert.equal(out.actualLogReadsSkipped,0);
 assert.equal(out.skippedLogReadsCounterfactualOnly,16);
 const frozen=readFileSync(new URL('../../docs/evidence/base-2026-12-31-v3-header-bloom-extended-reconciliation.json',import.meta.url));
 assert.equal(createHash('sha256').update(frozen).digest('hex'),'ce1bed33b01f1863f2a7a9de7200161fdb3dbc5d69bf3f2ded683f3ea954ebd1');
 assert.deepEqual(JSON.parse(frozen),out);
});
test('actual WETH nonempty cohort provides positive and negative bloom cross-checks',async()=>{
 const out=await replayWethBloom();
 assert.equal(out.verifiedHeaderResponses,32);
 assert.equal(out.scopedBlocks,16);assert.equal(out.nonemptyBlocks,12);assert.equal(out.actualReturnedLogs,23);
 assert.equal(out.addressChecks,32);assert.equal(out.excludedAddresses,15);
 assert.equal(out.possibleMembershipAddressChecks,17);assert.equal(out.possibleMembershipWithReturnedLogs,17);
 assert.equal(out.possibleMembershipWithoutReturnedLogs,0);assert.equal(out.excludedAddressWithReturnedLogs,0);
 assert.equal(out.excludedBlocks,4);assert.equal(out.skippedLogReadsCounterfactualOnly,4);assert.equal(out.actualLogReadsSkipped,0);
 assert.equal(out.currentVerified,false);assert.equal(out.executable,false);
 const frozen=readFileSync(new URL('../../docs/evidence/base-2026-12-31-v3-header-bloom-weth-reconciliation.json',import.meta.url));
 assert.equal(createHash('sha256').update(frozen).digest('hex'),'0586d50b31155b38546526500f3cead0b30943321afa072233466eea42eb5845');
 assert.deepEqual(JSON.parse(frozen),out);
});

import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {getCreateAddress} from 'ethers';
const sha=x=>createHash('sha256').update(x).digest('hex');
const E=new URL('../../docs/evidence/',import.meta.url);
test('actual disposable nonfork bootstrap is public-account-only and disabled source restored',()=>{
 const src=readFileSync(new URL('../first-candidate-offline-dev-bootstrap.mjs',import.meta.url));assert.equal(sha(src),'e90e68d40e52045a20a8e4ee2a2bc629f26c3261fb431078487d8ff5112dd5a1');
 assert.equal(sha(Buffer.from(src.toString().replace('export const OFFLINE_BOOTSTRAP_ENABLED=false;','export const OFFLINE_BOOTSTRAP_ENABLED=true;'))),'c1f3799aaec84eb1b7e5e1420dc76e34a494613453952dfd3d333e40e4f72c03');
 const raw=readFileSync(new URL('base-2027-01-01-first-candidate-offline-dev-bootstrap.json',E));assert.equal(sha(raw),'20dd374d6b5585b88f6efe9ed3c96516f51af04bde7d90ed9c0afaf9da52faca');
 const a=JSON.parse(raw),lock=JSON.parse(readFileSync(new URL('base-2027-01-01-first-candidate-offline-dev-bootstrap.permanent-attempt.lock',E)));
 assert.equal(a.source,'actual_disposable_nonfork_local_account_only');assert.equal(a.owner,'0x7ebc1cab194ddab9113c025b1eed956251037ca4');assert.equal(a.probe,getCreateAddress({from:a.owner,nonce:0}).toLowerCase());assert.equal(a.probe,'0x26e73c7495f73b38d46195aa592416c5f613161a');assert.equal(a.createNonce,0);assert.equal(a.readCount,7);assert.equal(a.localChainId,31337);assert.equal(a.seedSHA256,lock.seedSHA256);
 assert.equal(a.noTransactions,true);assert.equal(a.noSigning,true);assert.equal(a.actualForkVerified,false);assert.equal(a.settlementVerified,false);assert.equal(a.executionAdmitted,false);
 assert.deepEqual(Object.keys(a).sort(),['schemaVersion','profile','source','owner','probe','createNonce','seedSHA256','readCount','localChainId','noTransactions','noSigning','actualForkVerified','settlementVerified','executionAdmitted'].sort());
});

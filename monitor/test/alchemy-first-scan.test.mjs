import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';

test('dedicated provider actual first scanner report retains both same-block negative results',()=>{
 const raw=readFileSync(new URL('../../docs/evidence/base-2026-12-30-alchemy-first-scan.json',import.meta.url));
 assert.equal(createHash('sha256').update(raw).digest('hex'),'46e68273ec8aca151e4026dd59bbf685ec96ae5bc9afd7cea7e4dee404a191ef');
 const r=JSON.parse(raw);
 assert.equal(r.status,'complete');assert.equal(r.block.number,'77411824');
 assert.equal(r.block.hash,'0x1554694e7960da647d0aafc74bd29b0db9862a519310c59762865724f9bcd1f0');
 assert.equal(r.routes.length,2);
 assert.deepEqual(r.routes.map(x=>x.status),['quoted','quoted']);
 assert.deepEqual(r.routes.map(x=>x.grossSpreadUsdc),['-6.27318','-11.339158']);
 assert.deepEqual(r.routes.map(x=>x.estimatedNetUsdc),['-6.82318','-11.889158']);
 assert.doesNotMatch(raw.toString(),/base-mainnet\.g\.alchemy\.com\/v2\//i);
});

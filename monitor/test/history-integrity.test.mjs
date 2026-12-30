import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp, appendFile, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {appendScan,readHistory} from '../history.mjs';

const base = {
  mode:'read_only',chainId:8453,status:'complete',
  block:{number:'77174809',hash:'0x'+'a1'.repeat(32),timestamp:'2026-12-30T10:08:57.000Z'},
  scannedAt:'2026-12-30T10:08:58.363Z',inputUsdc:'1000.0',
  routes:[
    {buy:'Uniswap V3 · 0.05%',sell:'Aerodrome · volatile',status:'quoted',outputUsdc:'994.037773',grossSpreadUsdc:'-5.962227'},
    {buy:'Aerodrome · volatile',sell:'Uniswap V3 · 0.05%',status:'quoted',outputUsdc:'988.318419',grossSpreadUsdc:'-11.681581'}
  ]
};
const mutate=fn=>{const v=structuredClone(base);fn(v);return v;};
const corruptions=[
  ['contradictory gross return',v=>v.routes[0].grossSpreadUsdc='85.0'],
  ['nonpositive principal',v=>v.inputUsdc='0'],
  ['nonpositive output',v=>v.routes[0].outputUsdc='0'],
  ['sub-micro-unit output',v=>v.routes[0].outputUsdc='994.0377731'],
  ['duplicate direction',v=>v.routes[1]=structuredClone(v.routes[0])],
  ['unknown venue label',v=>v.routes[0].buy='Other'],
  ['complete with missing quote',v=>{v.routes[0]={...v.routes[0],status:'unavailable'};}],
  ['invalid capture relation',v=>v.scannedAt='2026-12-30T10:07:00.000Z'],
  ['stale capture during scan',v=>v.scannedAt='2026-12-30T10:12:00.000Z'],
  ['oversized block number',v=>v.block.number='99999999999999999999999999999']
];
test('history rejects false gross, precision, direction, status and source time records',async(t)=>{
  const dir=await mkdtemp(join(tmpdir(),'flash-history-integrity-'));t.after(()=>rm(dir,{recursive:true,force:true}));
  const path=join(dir,'scan.jsonl');
  await appendScan(base,path);
  for(const [name,fn] of corruptions){
    await assert.rejects(()=>appendScan(mutate(fn),path),/Invalid history record/,name);
    await appendFile(path,JSON.stringify(mutate(fn))+'\n');
  }
  const got=await readHistory(path);
  assert.equal(got.records.length,1);assert.equal(got.rejected,corruptions.length);
  assert.equal(got.records[0].routes[0].grossSpreadUsdc,'-5.962227');
});

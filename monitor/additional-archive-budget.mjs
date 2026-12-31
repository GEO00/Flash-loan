// Historical, read-only cost accounting. No provider connection, quota
// attestation, permission to spend, or runtime caching is granted here.
import { createHash } from 'node:crypto';
import { openSync, fstatSync, readSync, closeSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { isDeepStrictEqual } from 'node:util';
import { pathToFileURL } from 'node:url';

const root = new URL('../docs/evidence/', import.meta.url);
export const MANIFEST_NAME = 'base-2026-12-31-additional-archive-budget-manifest.json';
export const MANIFEST_SHA256 = '5904c5a8576801faf99fb675385a675fb60c79a6e2a3f037672adeb6806babdb';
const MAX = 12 * 1024 * 1024;
const sha = b => createHash('sha256').update(b).digest('hex');
const ok = v => { if (!v) throw Error('Additional archived request evidence unavailable or invalid'); };
const time = x => typeof x === 'string' && Number.isSafeInteger(Date.parse(x)) &&
  new Date(Date.parse(x)).toISOString() === x ? Date.parse(x) : null;
const nat = n => Number.isSafeInteger(n) && n >= 0;

function fixedRead(name, max) {
  ok(/^base-2026-12-31-[a-z0-9-]+\.(?:json|json\.gz|jsonl\.gz)$/.test(name) && nat(max) && max <= MAX);
  const fd = openSync(new URL(name, root), 'r');
  try {
    const st = fstatSync(fd);
    ok(st.isFile() && st.size <= max);
    const buf = Buffer.alloc(st.size + 1);
    let n = 0;
    while (n < buf.length) {
      const got = readSync(fd, buf, n, buf.length - n, null);
      if (!got) break;
      n += got;
    }
    ok(n === st.size);
    return buf.subarray(0, n);
  } finally { closeSync(fd); }
}
function manifest(bytes) {
  ok(Buffer.isBuffer(bytes) && sha(bytes) === MANIFEST_SHA256);
  const m = JSON.parse(bytes.toString('utf8'));
  ok(m.schemaVersion === 1 && m.sources.length === 16 && m.publishedMethodRateReference.billingNotObserved === true);
  return m;
}
function unpack(ref, bytes) {
  ok(Buffer.isBuffer(bytes) && bytes.length === ref.bytes && bytes.length <= MAX && sha(bytes) === ref.sha256 &&
    nat(ref.decodedBytes) && ref.decodedBytes <= MAX);
  const raw = gunzipSync(bytes, { maxOutputLength: ref.decodedBytes });
  ok(raw.length === ref.decodedBytes && sha(raw) === ref.decodedSHA256);
  return raw;
}
// Order only the object keys, not method parameters, calldata, casing or
// selector semantics. Exact hash-pinned view identity, not equivalence of
// independent observations or permission to skip a control/recheck.
function stable(v) {
  if (Array.isArray(v)) return v.map(stable);
  return v && typeof v === 'object'
    ? Object.fromEntries(Object.keys(v).sort().map(k => [k, stable(v[k])])) : v;
}
const inc = (o, k, n = 1) => { o[k] = (o[k] ?? 0) + n; };
export function projectAdditionalArchiveBudget(manifestBytes, files) {
  const m = manifest(manifestBytes), rates = m.publishedMethodRateReference.methodCu;
  ok(Array.isArray(files) && files.length === m.sources.length);
  const uniqueResults = new Set(), uniqueJournals = new Set(), intervals = [], viewKeys = new Map(), methods = {};
  const runs = m.sources.map((entry, i) => {
    ok(!uniqueResults.has(entry.result.sha256) && !uniqueJournals.has(entry.journal.sha256));
    uniqueResults.add(entry.result.sha256); uniqueJournals.add(entry.journal.sha256);
    const a = JSON.parse(unpack(entry.result, files[i]?.result).toString('utf8'));
    const text = unpack(entry.journal, files[i]?.journal).toString('utf8');
    ok(text.endsWith('\n'));
    const rows = text.trimEnd().split('\n').map(line => JSON.parse(line));
    ok(a.sourceType === entry.sourceType && a.status === entry.status && a.executable === false && a.currentVerified === false &&
      a.requests === entry.requests && rows.length === entry.requests && isDeepStrictEqual(rows, a.journal));
    ok(rows[0]?.method === 'eth_chainId' && isDeepStrictEqual(rows[0].params, []) && rows[0].result === '0x2105');
    let priorEnd = null, estimatedCu = 0;
    const perMethod = {};
    for (const [index, r] of rows.entries()) {
      const start = time(r.startedAt), finish = time(r.finishedAt);
      ok(r.id === index + 1 && start !== null && finish !== null && start <= finish &&
         (priorEnd === null || start >= priorEnd) && Object.hasOwn(rates, r.method) &&
         Array.isArray(r.params) && Object.hasOwn(r, 'result') && !Object.hasOwn(r, 'error'));
      priorEnd = finish; inc(perMethod, r.method); inc(methods, r.method);
      estimatedCu += rates[r.method];
      if (r.method === 'eth_call' || r.method === 'eth_getCode') {
        ok(r.params.length === 2 && typeof r.params[1] === 'string' && /^0x[0-9a-f]{64}$/i.test(r.params[1]));
        const key = JSON.stringify(stable([r.method, r.params]));
        const value = JSON.stringify(stable(r.result));
        const prior = viewKeys.get(key);
        if (prior) {
          prior.occurrences++;
          prior.runs.add(entry.id);
          if (prior.value !== value) prior.conflict = true;
        } else viewKeys.set(key, { method: r.method, value, occurrences: 1, runs: new Set([entry.id]), conflict: false });
      }
    }
    const first = rows[0].startedAt, last = rows.at(-1).finishedAt;
    intervals.push([time(first), time(last)]);
    return { id: entry.id, observedRequests: rows.length, methodCounts: perMethod, estimatedCu,
      firstRequestUtc: first, lastResponseUtc: last, journalSHA256: entry.journal.sha256 };
  });
  intervals.sort((a, b) => a[0] - b[0]);
  ok(intervals.every((v, i) => !i || v[0] >= intervals[i-1][1]));
  const keys = [...viewKeys.values()], crossRunRepeatByMethod = {};
  for (const k of keys) inc(crossRunRepeatByMethod, k.method, k.runs.size - 1);
  const conflicts = keys.filter(k => k.conflict).length;
  const crossRunRepeats = keys.reduce((n, k) => n + k.runs.size - 1, 0);
  const observedRecords = keys.reduce((n, k) => n + k.occurrences, 0);
  return {
    schemaVersion: 1, sourceType: 'archived_complete_read_only_method_accounting', manifestSHA256: MANIFEST_SHA256,
    sourceCheckpoint: m.sourceCheckpoint, sourceTree: m.sourceTree, completedRuns: runs.length,
    observedOriginRequests: runs.reduce((n,r) => n + r.observedRequests,0), methodCounts: methods,
    estimatedMethodCu: runs.reduce((n,r) => n + r.estimatedCu,0), rates: m.publishedMethodRateReference,
    exactHashViewOverlap: {
      observedRecords, distinctExactMethodParamKeys: keys.length, crossRunRepeatedKeys: keys.filter(k => k.runs.size > 1).length,
      crossRunRepeatedOccurrences: crossRunRepeats, crossRunRepeatByMethod, conflictingKeys: conflicts,
      withinRunRepeatOccurrences: observedRecords - keys.reduce((n,k) => n + k.runs.size,0),
      nominalRepeatMethodCu: Object.entries(crossRunRepeatByMethod).reduce((n,[k,v]) => n + rates[k]*v,0),
      actualRequestsSaved: 0, actualCuSaved: 0, safeToReuseEstablished: false
    },
    actualBilledCu: null, actualRemainingQuota: null, paidPlanAuthorized: false, currentVerified: false,
    executable: false, runs,
    limitations: [
      'Fixed subset only: 16 complete archived request journals; excludes other sessions, unarchived attempts, provider billing, websocket bytes and any account usage outside this set.',
      'Method CU values are published reference rates observed on 2026-12-31, not invoice evidence. Throughput CU is not billed method CU.',
      'Repeated exact hash-view keys are structural agreement across different observations, not safe cache equivalence. Identity, consistency and independent parity rechecks may be required; no actual savings or new provider authorization.'
    ]
  };
}
export function readAdditionalArchiveBudget() {
  const bytes = fixedRead(MANIFEST_NAME, 64*1024), m = manifest(bytes);
  return projectAdditionalArchiveBudget(bytes, m.sources.map(s => ({
    result: fixedRead(s.result.name, s.result.bytes), journal: fixedRead(s.journal.name, s.journal.bytes)
  })));
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    ok(process.argv.length === 2);
    console.log(JSON.stringify(readAdditionalArchiveBudget(), null, 2));
  } catch {
    console.error('Additional archived request evidence unavailable or invalid');
    process.exitCode = 1;
  }
}

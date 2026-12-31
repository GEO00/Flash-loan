import unittest,json,gzip,hashlib
from pathlib import Path
from collections import Counter
from replay_actual import main
class Actual(unittest.TestCase):
 def test_actual_replay(self):
  a=main();raw=gzip.decompress((Path(__file__).resolve().parents[3]/'docs'/'evidence'/'base-2026-12-31-size-interval-screen-result.json.gz').read_bytes());self.assertEqual(hashlib.sha256(raw).hexdigest(),'17a8f464f98a070273096a6547893df07f43bfd201f98fd6d20d32b11f8d5123');self.assertEqual(json.loads(json.dumps(a)),json.loads(raw))
  self.assertEqual(a['observedRowsByFamily'],{'flow':14,'legacy_curve':8,'prior_v3_holdout':8})
  self.assertEqual(Counter(g['family'] for g in a['groups']),{'flow':12,'legacy_curve':4,'prior_v3_holdout':2})
  flow=[g for g in a['groups'] if g['family']=='flow'];curve=[g for g in a['groups'] if g['family']=='legacy_curve'];prior=[g for g in a['groups'] if g['family']=='prior_v3_holdout']
  self.assertTrue(all(s['futureSizeResearchSuggestion'] is not None and s['conditionalPruningEnabled'] for g in flow for s in g['scenarios'].values()))
  self.assertTrue(all(s['futureSizeResearchSuggestion'] is None and not s['conditionalPruningEnabled'] for g in curve for s in g['scenarios'].values()))
  self.assertTrue(all(not s['unresolvedUnsampledIntervals'] and s['futureSizeResearchSuggestion'] is None for g in prior for s in g['scenarios'].values()))
  self.assertTrue(all(not s['averageMonotonicTheoryUsed'] and not s['executable'] for g in a['groups'] for s in g['scenarios'].values()))
  # All evaluated exact pairs nondecreasing; one-size evidence is null,
  # never a vacuous "passed" monotonicity test.
  self.assertEqual(sum(g['scenarios']['zero_cost_conditional']['observedMonotoneOutput'] is None for g in a['groups']),10)
  self.assertTrue(all(g['scenarios']['zero_cost_conditional']['observedMonotoneOutput'] is True for g in a['groups'] if g['observedSizes']>1))
if __name__=='__main__':unittest.main()

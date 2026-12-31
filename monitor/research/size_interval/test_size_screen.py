import unittest
from fractions import Fraction
from size_screen import screen
S='standard_v3_distinct_pools_same_hash_conditional'
class Tests(unittest.TestCase):
 def test_exact_anchor_and_multiple_ranges(self):
  a=screen([(10,7),(100,50)],[1,100],marginal_ratio=Fraction(11,10),conditional_monotone_scope=True,scope=S,bps=0,reserve=1)
  self.assertEqual(a['conditionalExcludedUnquotedIntervals'],[[1,9],[49,99]])
  self.assertEqual(a['unresolvedUnsampledIntervals'],[[11,48]])
  self.assertEqual(a['futureSizeResearchSuggestion']['principalUnits'],29)
 def test_counterexamples_and_no_extrapolation(self):
  # Even nondecreasing integer output can have increasing average.
  a=screen([(1,0),(2,1)],[1,5],marginal_ratio=Fraction(1,1),scope=S,conditional_monotone_scope=True)
  self.assertFalse(a['observedAverageNonincrease']);self.assertFalse(a['averageMonotonicTheoryUsed']);self.assertEqual(a['unresolvedUnsampledIntervals'],[[3,5]]);self.assertIsNone(a['futureSizeResearchSuggestion'])
  # A decreasing sample output contradicts monotone theorem. Withhold all.
  b=screen([(10,9),(20,8)],[1,20],marginal_ratio=Fraction(1,1),scope=S,conditional_monotone_scope=True)
  self.assertFalse(b['conditionalPruningEnabled']);self.assertIsNone(b['futureSizeResearchSuggestion'])
  c=screen([(10,12),(20,19)],[1,20],marginal_ratio=Fraction(1,1),scope=S,conditional_monotone_scope=True)
  self.assertFalse(c['conditionalPruningEnabled'])
 def test_missing_scope_never_inferred(self):
  a=screen([(10,9),(100,90)],[1,100],scope='curve_legacy_unverified',conditional_monotone_scope=False)
  self.assertTrue(a['observedMonotoneOutput']);self.assertFalse(a['conditionalPruningEnabled']);self.assertEqual(a['conditionalExcludedUnquotedIntervals'],[]);self.assertIsNone(a['futureSizeResearchSuggestion'])
if __name__=='__main__':unittest.main()

import unittest
from resource_triage import marginal_ceiling,triage,Q
F=dict(principal=10_000_000,first_view_output=9_000_000,first_view_accepted=True,second_price=2**96,second_fee=100,second_direction='zero_to_one',distinct_pools=True,same_historical_state=True,conditional_assumptions_attested=True,reference_fee_bps=5,assumed_reserve=50000)
class Test(unittest.TestCase):
 def test_integer_and_monotonic(self):
  for direction in ['zero_to_one','one_to_zero']:
   for price in [2**95,2**96,2**97]:
    vals=[marginal_ceiling(i,price,500,direction) for i in range(1,1001)]
    self.assertEqual(vals,sorted(vals))
  self.assertEqual(marginal_ceiling(10**7,2**96,100,'zero_to_one'),9999000)
  self.assertEqual(marginal_ceiling(10**7,2**97,100,'one_to_zero'),2499750)
 def test_withhold_unknown(self):
  for extra in [{'first_view_accepted':False},{'distinct_pools':False},{'same_historical_state':False},{'conditional_assumptions_attested':False},{'first_view_output':None},{'first_view_output':0},{'second_price':0},{'second_fee':3000},{'reference_fee_bps':None}]:
   r=triage(**(F|extra));self.assertEqual(r['status'],'withheld_incomplete_conditional_evidence');self.assertIsNone(r['conditionalReturnedUpperUnits'])
 def test_conditional_only(self):
  a=triage(**F);self.assertEqual(a['status'],'conditional_gross_excluded_unquoted');self.assertTrue(a['unquotedSecondLeg']);self.assertFalse(a['actualConsumedInputVerified']);self.assertIsNone(a['profit']);self.assertFalse(a['executable'])
  b=triage(**(F|{'first_view_output':10_004_000}));self.assertEqual(b['status'],'conditional_reference_fee_excluded_unquoted')
  c=triage(**(F|{'first_view_output':10_020_000}));self.assertEqual(c['status'],'conditional_assumed_reserve_excluded_unquoted')
  d=triage(**(F|{'first_view_output':11_000_000}));self.assertEqual(d['status'],'conditional_inconclusive_second_view_may_be_needed')
if __name__=='__main__':unittest.main()

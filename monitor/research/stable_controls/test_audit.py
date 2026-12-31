import unittest,json
from pathlib import Path
from audit import main
class Audit(unittest.TestCase):
 def test_actual_counts_and_scope(self):
  a=main();self.assertEqual(a,json.loads(Path(__file__).with_name('result.json').read_text()))
  self.assertEqual(a['eurcExact60']['statusCounts'],{'first_leg_unavailable':20,'quoted_historical_only':24,'second_leg_unavailable':16})
  self.assertEqual(sum(s['quoted'] for s in a['eurcExact60']['ordinary4PoolOnly'].values()),4)
  self.assertEqual(sum(s['quoted'] for s in a['usdBcPriorV3Holdout']['sizes'].values()),8)
  self.assertEqual(sum(s['quoted'] for s in a['legacyCurve4Pool']['sizes'].values()),8)
  self.assertEqual(a['priorOrdinaryStableActivity']['ordinaryStablePoolBlockCells'],3420)
  self.assertEqual(len(a['shortlist']),2);self.assertTrue(all(not s['quoteEligible'] for s in a['shortlist']))
  self.assertTrue(a['freshEventCountProposal']['futureQuoteCohortBlocked']);self.assertFalse(a['executable'])
if __name__=='__main__':unittest.main()

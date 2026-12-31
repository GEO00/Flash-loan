import unittest,json,gzip,hashlib
from pathlib import Path
from replay_actual import main
class TestActual(unittest.TestCase):
 def test_frozen_actual_replay(self):
  a=main();raw=gzip.decompress((Path(__file__).resolve().parents[3]/'docs'/'evidence'/'base-2026-12-31-v3-first-view-resource-triage.json.gz').read_bytes());self.assertEqual(hashlib.sha256(raw).hexdigest(),'7bd837f474359d9afb7b6fe3978afa03ead4806f8d4b7f3b57a8af44cb284aab');self.assertEqual(json.loads(json.dumps(a)),json.loads(raw))
  self.assertEqual(a['counts'],{'prior_conditional_decline_preserved':154,'conditional_gross_excluded_unquoted':14})
  self.assertEqual((a['actualUniqueQuoteReads'],a['hypotheticalRequiredUniqueQuoteReads'],a['hypotheticalAvoidableUniqueSecondReads'],a['actualSavedReads']),(20,6,14,0))
  self.assertTrue(all(r['sourceSecondViewWasActuallyRead'] for r in a['rows'] if r['hypotheticalSecondViewSkipped']))
if __name__=='__main__':unittest.main()

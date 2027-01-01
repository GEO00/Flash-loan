"""Inert data-only fixture tests. Never read actual environment or launch."""
import copy
import unittest
from unittest.mock import patch
import aero_first_cross_pool_held_context as h

D='a'*64
P='b'*64
START='2099-01-01T00:00:04.123Z'
END='2099-01-01T00:03:04.123Z'

def owner_review():
    o={'schemaVersion':1,'profile':'aero_first_cross_pool_fresh_owner_approval_v1','approvedAtUtc':'2099-01-01T00:00:00.123Z','approvedStartUtc':START,'approvedEndUtc':END,'scopeManifestSHA256':h.SCOPE,'sourceMessageId':'FixtureMessage_0001','maximumOriginAttempts':63,'readOnlyAuthorized':True,'retryAllowed':False,'noFork':True,'noWallet':True,'noTransactions':True,'noPaidServices':True}
    r={'schemaVersion':1,'profile':'aero_first_cross_pool_platform_review_v1','reviewedAtUtc':'2099-01-01T00:00:02.123Z','approvedStartUtc':START,'approvedEndUtc':END,'scopeManifestSHA256':h.SCOPE,'ownerApprovalReceiptSHA256':h.digest(h.canonical(o)),'maximumOriginAttempts':63,'readOnlyAuthorized':True,'sourceSanctionVerified':True,'managedEnvironmentAliasesVerified':True,'caMetadataAndPinVerified':True,'noTLSBypassVerified':True,'nodeBinaryVerified':True,'independentReviewComplete':True,'nodePin':h.NODE,'publicCAPin':h.CA,'draftSourcePins':{k:'c'*64 for k in h.SOURCE_FILES}}
    r['draftSourcePins']['scopePlan']=h.PLAN;r['draftSourcePins']['responseDecoder']=h.RESPONSE
    return o,r

def fixture_sources():
    return {'context':b'x\nexport const ACTUAL_CONTEXT_ENABLED=false;\nexport const APPROVED_PRIVATE_MANIFEST_SHA256=null;\nexport const APPROVED_PLATFORM_REVIEW_SHA256=null;\n','launcher':b'export const ACTUAL_LAUNCHER_ENABLED=false;\n','wireRunner':b'export const ACTUAL_WIRE_RUNNER_ENABLED=false;\n','scopePlan':b'fixture_plan','responseDecoder':b'fixture_decoder'}

class HeldContextTest(unittest.TestCase):
    def test_gate_before_io_and_launch(self):
        with patch.object(h.os,'open',side_effect=AssertionError('unexpected actual I/O')), patch.object(h,'_private_capabilities',side_effect=AssertionError('unexpected actual capability')), patch.object(h.subprocess,'Popen',side_effect=AssertionError('unexpected launch')):
            with self.assertRaises(h.Refused):h.hold('/tmp/aero-first-cross-pool-actual-fixture')
            with self.assertRaises(h.Refused):h._actual_gate()
            with self.assertRaises(h.Refused):h._bounded('fixture',100,0,(0o600,))
            with self.assertRaises(h.Refused):h._node_binary()
            with self.assertRaises(h.Refused):h._start_ticks()
            with self.assertRaises(h.Refused):h._restore_reviewed_sources('fixture',{}, {})
            with self.assertRaises(h.Refused):h._terminate_owned_child(None)
            with self.assertRaises(h.Refused):h._group_absent(1)
    def test_canonical_and_duplicate_rejection(self):
        self.assertEqual(h.parse_canonical(b'{"a":1}\n'),{'a':1})
        for raw in (b'{"a":1,"a":2}\n',b'{ "a":1}\n',b'{"a":NaN}\n',b'{"a":1}',b'\xff'):
            with self.assertRaises(Exception):h.parse_canonical(raw)
    def test_exact_receipt_binding_and_window(self):
        o,r=owner_review();s,e=h.approval_pair(o,r,h.digest(h.canonical(o)))
        self.assertEqual(e-s,180000);self.assertEqual(h.utc_text(s),START)
        for k,v in [('retryAllowed',True),('scopeManifestSHA256',P),('approvedEndUtc','2099-01-01T00:03:04.124Z'),('approvedAtUtc','2027-01-01T03:25:42.045Z')]:
            x={**o,k:v}; y={**r,'ownerApprovalReceiptSHA256':h.digest(h.canonical(x))}
            with self.assertRaises(h.Refused):h.approval_pair(x,y,h.digest(h.canonical(x)))
        for k,v in [('independentReviewComplete',False),('ownerApprovalReceiptSHA256',P),('maximumOriginAttempts',64)]:
            with self.assertRaises(h.Refused):h.approval_pair(o,{**r,k:v},h.digest(h.canonical(o)))
    def test_only_exact_reviewed_gate_lines_transform(self):
        s=fixture_sources();v=h.enabled_sources(s,D,P)
        self.assertIn(f"APPROVED_PRIVATE_MANIFEST_SHA256='{D}';".encode(),v['context'])
        self.assertIn(f"APPROVED_PLATFORM_REVIEW_SHA256='{P}';".encode(),v['context'])
        self.assertEqual(v['scopePlan'],s['scopePlan']);self.assertEqual(v['responseDecoder'],s['responseDecoder'])
        for wrong in (s['launcher']+s['launcher'],b'prefix '+s['launcher']):
            with self.assertRaises(h.Refused):h.enabled_sources({**s,'launcher':wrong},D,P)
    def test_group_decision_requires_absence_even_when_leader_exited(self):
        self.assertEqual(h.group_cleanup_decision(True,True,False),'clear')
        self.assertEqual(h.group_cleanup_decision(True,False,False),'withhold')
        self.assertEqual(h.group_cleanup_decision(True,False,True),'withhold')
        self.assertEqual(h.group_cleanup_decision(False,False,True),'terminate_owned')
        self.assertEqual(h.group_cleanup_decision(False,False,False),'withhold')
        self.assertEqual(h.group_cleanup_decision(False,True,True),'withhold')
        with self.assertRaises(h.Refused):h.group_cleanup_decision(1,True,False)
    def test_restoration_decision_preserves_unknown_edits(self):
        self.assertEqual(h.restoration_decision(b'disabled',b'disabled',b'enabled'),'already_disabled')
        self.assertEqual(h.restoration_decision(b'enabled',b'disabled',b'enabled'),'restore_reviewed_enabled')
        self.assertEqual(h.restoration_decision(b'user edit',b'disabled',b'enabled'),'preserve_unknown')
        self.assertEqual(h.restoration_decision(b'same',b'same',b'same'),'already_disabled')
        with self.assertRaises(h.Refused):h.restoration_decision('enabled',b'disabled',b'enabled')
    def test_release_exact_binding_no_source_or_pid_substitution(self):
        held={'schemaVersion':1,'profile':'aero_first_cross_pool_held_record_v1','privateManifestSHA256':D,'ownerApprovalReceiptSHA256':P,'platformReviewSHA256':'d'*64,'scopeManifestSHA256':h.SCOPE,'authorizedStartUtc':START,'authorizedEndUtc':END,'holderPid':12345,'holderStartTicks':'67890','capturedAtUtc':'2099-01-01T00:00:02.123Z'}
        pins={k:h.digest(v) for k,v in h.enabled_sources(fixture_sources(),D,'d'*64).items()};held['expectedEnabledSourcePins']=pins;hd=h.digest(h.canonical(held));at=h.utc_ms(START)
        r={k:held[k] for k in ('privateManifestSHA256','ownerApprovalReceiptSHA256','platformReviewSHA256','scopeManifestSHA256','authorizedStartUtc','authorizedEndUtc','holderPid','holderStartTicks')};r.update({'schemaVersion':1,'profile':'aero_first_cross_pool_held_release_v1','heldRecordSHA256':hd,'reviewedAtUtc':'2099-01-01T00:00:03.123Z','independentReviewComplete':True,'enabledSourcePins':pins})
        self.assertTrue(h.release_matches(r,held,hd,pins,at))
        for k,v in [('holderPid',1),('holderStartTicks','0'),('privateManifestSHA256',P),('heldRecordSHA256',P),('independentReviewComplete',False),('reviewedAtUtc','2099-01-01T00:00:01.123Z'),('enabledSourcePins',{**pins,'wireRunner':P})]:
            with self.assertRaises(h.Refused):h.release_matches({**r,k:v},held,hd,pins,at)
        with self.assertRaises(h.Refused):h.release_matches(r,held,hd,pins,h.utc_ms(END))

if __name__=='__main__':unittest.main()

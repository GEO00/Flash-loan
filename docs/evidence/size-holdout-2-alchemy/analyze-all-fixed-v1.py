"""Offline exact integer analysis of the immutable 3-block historical sample."""
from pathlib import Path
import json,hashlib,gzip
R=Path('../flash-loan-review/docs/evidence')
S=Path(__file__).resolve().parent
def load(p, compressed=False):
    raw=p.read_bytes()
    return (gzip.decompress(raw) if compressed else raw)
raws=[load(R/'base-2026-12-30-size-holdout-0-result.json'),load(R/'base-2026-12-30-size-holdout-1-alchemy-result.json.gz',True),load(S/'actual.json')]
hashes=[hashlib.sha256(r).hexdigest() for r in raws]
assert hashes[:2]==['b843771ad0553f7705d01fe451749b568b337b07edac841ee196527a335fad7c','e85234310ad9dc0c2b1241164f49dc2294c24dfaf514fd609abed492846ec4fd']
samples=[json.loads(r) for r in raws]
assert [a['targetBlock'] for a in samples]==['77194266','77198766','77207766']
assert [a['sampleIndex'] for a in samples]==[0,1,2]
assert all(a['declarationSHA256']=='1901e8a4cdd7055985ea94caccb3e3cedfca371e2e9529a9b942aee479acca06' and a['probeSHA256']=='2eccec47344f96ebbfd0de1c0f02eb03702fb3289930da3cfaa493bb02cbdf6f' for a in samples)
def key(row):
    return [row['asset'],row['amountUsdc'],row['buyPool']['id'],row['sellPool']['id']]
def brief(x):
    return {'route':key(x),'gross':x['grossUsdcUnits'],'netAssumedGas':x['estimatedNetUsdcUnits'],'netExtraMargin':str(int(x['estimatedNetUsdcUnits'])-50000) if x['estimatedNetUsdcUnits'] is not None else None}
def summary(rows):
    quoted=[x for x in rows if x['status']=='quoted']
    known=[x for x in quoted if x['estimatedNetUsdcUnits'] is not None]
    z=[x for x in quoted if x['counterfactualZeroLoanFeeNetUsdcUnits'] is not None]
    winner=max(known,key=lambda x:int(x['estimatedNetUsdcUnits']),default=None)
    return {'declared':len(rows),'quoted':len(quoted),'unavailable':len(rows)-len(quoted),'positiveGross':sum(int(x['grossUsdcUnits'])>0 for x in quoted),'positiveEstimated':sum(int(x['estimatedNetUsdcUnits'])>0 for x in known),'positiveEstimatedExtraMargin':sum(int(x['estimatedNetUsdcUnits'])>50000 for x in known),'positiveZeroFeeCounterfactual':sum(int(x['counterfactualZeroLoanFeeNetUsdcUnits'])>0 for x in z),'knownNet':len(known),'best':None if winner is None else brief(winner)}
allrows=[]
out={'sourceArchiveSHA256':hashes,'unit':'micro-USDC; 1 USDC=1000000','samples':[],'actualExecutionVerified':False,'gasBasis':'0.05 USDC assumed, extra margin 0.05 USDC illustrative','notLiveQuoteOrRepresentativeMarket':True}
for a in samples:
    assert a['error'] is None and a['stopped'] is None and a['report'] is not None
    rows=a['report']['routes']
    assert len(rows)==48 and len({tuple(key(x)) for x in rows})==48
    assert all(not x['executable'] for x in rows)
    allrows += rows
    s={'block':a['report']['block'],'requestCount':a['requestCount'],'provider':'public_base_https' if a['sampleIndex']==0 else a['provider'],**summary(rows),'perAssetSize':{f'{asset}:{size}':summary([x for x in rows if x['asset']==asset and x['amountUsdc']==size]) for asset in ['USDbC','WETH'] for size in ['10','100','1000','10000']}}
    out['samples'].append(s)
out['combined']=summary(allrows)
out['bestNetByAmountAcrossAllSamples']={size:summary([x for x in allrows if x['amountUsdc']==size]) for size in ['10','100','1000','10000']}
print(json.dumps(out,indent=2))

"""Offline source-pinned stable asset control comparison. No provider."""
import gzip,hashlib,json
from pathlib import Path
from collections import Counter
DIR=Path(__file__).resolve().parents[3]/'docs'/'evidence'
PINS={
'base-2026-12-30-matrix-result.json':'41cbc57505310dbbf6a4d1ff5d11529d1c2fc7ac9251acf0d1039e1f8d577042',
'base-2026-12-31-eurc-stable-cross-venue-result.json.gz':'2ad7c8ec67369f12217b780bd347da3e69ebe5b4797ebc4a2363c6257f305840',
'base-2026-12-31-v3-local-holdout-result.json':'72fcaf7df74f73bdae37c70b34a6e537b926e370322f79c1b844a525be0aacaa',
'base-2026-12-31-curve-legacy-4pool-compare-result.json.gz':'aa1dd0972aa24e12c8b95d21c37e977f68f16b0c76cffefd283cb6955fea06b2',
'base-2026-12-31-curve-ng-stage-b2-result.json.gz':'a77a98f0d48e710433829d7630fece864bb120d50aaeb883962dc0c4ac77859a',
'base-2026-12-31-curve-ng-continuation-holdings-result.json.gz':'adb2f521c88c046bf4ce81890e923370186e202004f94fd90a9f6ea9f3c57dbb',
'base-2026-12-31-aero-new-cl-qualification-result.json.gz':'230f189e248f6b090df42e7732bcdfb43d673e382217bcea5ee464bd2faf191f',
'base-2026-12-31-aero-cl-spacing1-holdings-result.json.gz':'4e732e3b5632091471428c004d95fe5cc73c43c66eb4937a44efc12718a152e8',
'base-2026-12-31-aero-cl-spacing1-hook-config-result.json.gz':'efb7e1e1ed860334cbdcf3434f2ef1d3c1b76471a9d5b3029e73779233fa48d8',
'base-2026-12-31-v3-shock-range-parity-result.json.gz':'f4124055f5820f9e10d36e3c7f4f313c0fbf1e15ac5f904959505409f39204c7'}
def get(name):
 b=(DIR/name).read_bytes();assert hashlib.sha256(b).hexdigest()==PINS[name]
 return json.loads(gzip.decompress(b) if name.endswith('.gz') else b)
def n(short):return get('base-2026-12-31-'+short+'-result.json.gz')
def summary(rows,principal,gross,ids,status):
 sizes={}
 for q in sorted({principal(r) for r in rows},key=int):
  subset=[r for r in rows if principal(r)==q];valid=[r for r in subset if status(r)]
  best=max(valid,key=lambda r:int(gross(r))) if valid else None
  bestgross=int(gross(best)) if best else None
  fee=(int(q)*5+9999)//10000
  sizes[q]={'planned':len(subset),'quoted':len(valid),'unavailable':len(subset)-len(valid),'positiveGross':sum(int(gross(r))>0 for r in valid),'bestPools':ids(best) if best else None,'bestGrossRaw':bestgross,'hypotheticalAfter5Bps':bestgross-fee if best else None,'hypotheticalAfter5BpsAndReserve':bestgross-fee-50000 if best else None,'hypotheticalAfterZeroFundingFeeAndReserve':bestgross-50000 if best else None}
 return sizes
def main():
 matrix=get('base-2026-12-30-matrix-result.json');mat={};known={}
 for s in matrix['samples']:
  pair=s['requested']['pair']
  if pair not in ['EURC','USDbC']:continue
  rows=s['report']['routes'];disc=s['report']['discovery'];mat[pair]={'head':s['report']['block'],'coverage':s['coverage'],'ordinaryRegistered':[p for p in disc if p['venue'] in ['uniswap-v3','pancakeswap-v3','sushi-v3'] and p['status']=='registered'],'sizes':summary(rows,lambda r:str(int(r['amountUsdc'])*10**6),lambda r:r['grossSpreadUsdcUnits'],lambda r:[r['buyPool']['id'],r['sellPool']['id']],lambda r:r['status']=='quoted')}
  known[pair]={p['id']:p['poolAddress'] for p in disc if p['status']=='registered'}
 eurc=n('eurc-stable-cross-venue');assert eurc['canonicalRecheckMatched'] and eurc['coverage']=={'plannedRows':60,'quotedRows':24,'unavailableRows':36}
 er=summary(eurc['rows'],lambda r:r['principalUnits'],lambda r:r['grossUsdcUnits'],lambda r:r['poolIds'],lambda r:r['status']=='quoted_historical_only')
 ordinary=summary([r for r in eurc['rows'] if r['models']==['v3','v3']],lambda r:r['principalUnits'],lambda r:r['grossUsdcUnits'],lambda r:r['poolIds'],lambda r:r['status']=='quoted_historical_only')
 hold=get('base-2026-12-31-v3-local-holdout-result.json');assert hold['status']=='observed' and len(hold['rows'])==8
 h=summary(hold['rows'],lambda r:r['amount'],lambda r:r['grossUsdcUnits'],lambda r:[l['poolAddress'] for l in r['legs']],lambda r:r['status'] in ['exact','model_abstains'])
 curve=n('curve-legacy-4pool-compare');assert curve['canonicalRecheckMatched'] and len(curve['rows'])==8
 cr=summary(curve['rows'],lambda r:r['principalUnits'],lambda r:r['grossUsdcUnits'],lambda r:r['poolIds'],lambda r:r['status']=='conditional_view_chain')
 ng=n('curve-ng-stage-b2');assert ng['canonicalRecheckMatched'] and len(ng['rows'])==8
 cont=n('curve-ng-continuation-holdings');assert cont['projection']['canonicalRecheckMatched']
 cl=n('aero-new-cl-qualification');holdings=n('aero-cl-spacing1-holdings');config=n('aero-cl-spacing1-hook-config')
 assert cl['canonicalRecheckMatched'] and holdings['canonicalRecheckMatched'] and config['canonicalRecheckMatched'] and cl['head']==holdings['head']==config['head']
 shortlisted=[]
 for pair,ids in [('EURC',['uniswap-v3-100','uniswap-v3-500','pancakeswap-v3-100','pancakeswap-v3-500']),('USDbC',['uniswap-v3-100','pancakeswap-v3-100'])]:
  p=next(x for x in cl['pools'] if x['pair']=='USDC/'+pair and x['tickSpacing']==1)
  shortlisted.append({'pair':pair,'newCLPool':p['poolAddress'],'ordinaryControls':[{'family':i,'poolAddress':known[pair][i]} for i in ids],'quoteEligible':False,'nextStage':'conditional_fresh_event_count_identity_only'})
 assert [len(s['ordinaryControls']) for s in shortlisted]==[4,2]
 range_result=n('v3-shock-range-parity');ordinary_ids={p['poolAddress'] for s in shortlisted for p in s['ordinaryControls']}
 cells=[c for b in range_result['blocks'] for c in b['cells'] if c['address'] in ordinary_ids]
 assert len(cells)==3420 and all(c['streamCount']==c['rangeCount']==0 for c in cells)
 activity={'observedHeads':570,'ordinaryStablePoolBlockCells':len(cells),'returnedScopedLogs':0,'providerCompletenessProven':False,'newCLNotWatchedInPriorScope':True}
 return {'pins':PINS,'matrix':mat,'eurcExact60':{'head':eurc['head'],'statusCounts':dict(Counter(r['status']for r in eurc['rows'])),'all':er,'ordinary4PoolOnly':ordinary},'usdBcPriorV3Holdout':{'headNumber':77438098,'sizes':h,'localAbstentions':sum(r['status']=='model_abstains' for r in hold['rows'])},'legacyCurve4Pool':{'head':curve['head'],'sizes':cr},'curveNG':{'head':ng['head'],'rawPoolBalances':[{'pool':r['poolAddress'],'values':r['values'].get('get_balances()'),'status':r['status']}for r in ng['rows']],'continuationCoverage':cont['projection']['coverage']},'newCL':{'head':cl['head'],'coverage':cl['coverage'],'holdingsCoverage':holdings['coverage'],'holdings':holdings['holdings'],'configCoverage':config['coverage'],'config':config['values']},'shortlist':shortlisted,'priorOrdinaryStableActivity':activity,'freshEventCountProposal':{'addressCount':8,'maxWindows':1,'maxSeconds':120,'maxRawNotificationBytes':5500000,'maxHeads':600,'maxLogs':2000,'networkAuthorized':False,'noQuote':True,'futureQuoteCohortBlocked':True,'futureTwoLegPathsWithCLAtMost':12,'futureNominalRowsAtMost':24},'actualCostsVerified':False,'candidateEligible':False,'executable':False}
if __name__=='__main__':print(json.dumps(main(),indent=2,sort_keys=True))

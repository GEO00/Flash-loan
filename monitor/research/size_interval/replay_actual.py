"""Pinned historical size interval replay (not a live query plan)."""
from pathlib import Path
import hashlib,json,gzip
from fractions import Fraction
from collections import defaultdict,Counter
from size_screen import screen
if not __debug__:
 raise RuntimeError('Historical replay requires validation assertions enabled')
DIR=Path(__file__).resolve().parents[3]/'docs'/'evidence'
PINS={
'base-2026-12-31-v3-flow-stratified-spot-result.json.gz':('85f6d6f1fb95a473c2a2faf58a458dc370b891afa3b09c2fa67bee03790107ba','76a3f647bd8574dfc6e458507dfcc7a138e5b2929ad7c3a37683998d0adca7a3'),
'base-2026-12-31-v3-flow-direct-followup-result.json.gz':('550d4e140dfb58308d81b7fb3fafe4d65164e2f790ee7820d314cf3fb12b4409','eddb3057f7399efa6eacda425a89b8e9290d29d40b23fadc6df4374f7252ec41'),
'base-2026-12-31-curve-legacy-4pool-compare-result.json.gz':('aa1dd0972aa24e12c8b95d21c37e977f68f16b0c76cffefd283cb6955fea06b2','55ea9e59156ecad7dd2109104ca6ce361de3d9740e3fa749918bb34e254879b7'),
'base-2026-12-31-curve-legacy-4pool-compare-manifest.json':('af3c997a9670d4c8362988a2a470f1e6760ff3057071ec7ff216f5b8796500aa',None),
'base-2026-12-31-v3-local-holdout-result.json':('72fcaf7df74f73bdae37c70b34a6e537b926e370322f79c1b844a525be0aacaa',None),
'base-2026-12-31-v3-local-holdout-declaration.json':('f6ec2d476a0cf7e62f743a518565a153ae2c81219a96fec4daed9cafef479baa',None),
'base-2026-12-31-v3-local-state-normalized.json':('68b3f8e059a6bc4029d553a1511b146d6190b447fb89259075c5f124c0f238a4',None)}
def read(name):
 b=(DIR/name).read_bytes();d,r=PINS[name];assert hashlib.sha256(b).hexdigest()==d
 if r:b=gzip.decompress(b);assert hashlib.sha256(b).hexdigest()==r
 return json.loads(b)
def get(short):return read('base-2026-12-31-'+short)
def ratio(pools,ids,token_order):
 assert len(set(ids))==2 and len(token_order)==3 and token_order[0]==token_order[-1]
 m=Fraction(1,1)
 for pid,t,u in zip(ids,token_order,token_order[1:]):
  p=pools[pid.lower()];t,u=t.lower(),u.lower();p0,p1=p['token0'].lower(),p['token1'].lower();fee=int(p['feePips']);price=int(p['sqrtPriceX96'])
  assert fee in [100,500] and 0<price<2**160 and p['venue'] in ['uniswap-v3','pancakeswap-v3']
  assert (t,u) in [(p0,p1),(p1,p0)]
  m*=Fraction(10**6-fee,10**6)*(Fraction(price*price,2**192) if t==p0 else Fraction(2**192,price*price))
 return m
def main():
 groups=[];flow=get('v3-flow-direct-followup-result.json.gz');spot=get('v3-flow-stratified-spot-result.json.gz')
 assert flow['status']=='observed_conditional_view_chains' and flow['coverage']['quotedRows']==14 and flow['failure'] is None
 for b in flow['blocks']:
  sb=next(x for x in spot['blocks'] if x['head']==b['head']);assert sb['canonicalRecheckMatched']
  grouped=defaultdict(list);pools={p['poolId']:p for p in sb['observation']['pools']}
  for row in b['rows']:
   if row['directStatus']!='conditional_historical_view_chain':continue
   assert b['canonicalRecheckMatched'] and row['actualConsumedInputVerified'] is False
   grouped[(tuple(row['poolIds']),tuple(row['tokenOrder']))].append((int(row['principalUnits']),int(row['returnedUnits'])))
  for (ids,tokens),samples in grouped.items():groups.append(('flow',b['head']['hash'],ids,tokens,samples,ratio(pools,ids,tokens),5))
 assert len(groups)==12 and sum(len(g[4]) for g in groups)==14
 c=get('curve-legacy-4pool-compare-result.json.gz');cm=get('curve-legacy-4pool-compare-manifest.json')
 assert c['status']=='observed' and c['canonicalRecheckMatched'] and c['failure'] is None and len(c['rows'])==8 and c['manifestSHA256']==PINS['base-2026-12-31-curve-legacy-4pool-compare-manifest.json'][0]
 grouped=defaultdict(list)
 for row in c['rows']:
  assert row['status']=='conditional_view_chain' and row['actualConsumedInputVerified'] is False
  grouped[(tuple(row['poolIds']),tuple(row['tokenOrder']))].append((int(row['principalUnits']),int(row['returnedUnits'])))
 assert len(grouped)==4
 for (ids,tokens),samples in grouped.items():groups.append(('legacy_curve',c['head']['hash'],ids,tokens,samples,None,5))
 v=get('v3-local-holdout-result.json');vd=get('v3-local-holdout-declaration.json');vs=get('v3-local-state-normalized.json')
 assert v['status']=='observed' and v['failure'] is None and v['requests']==19 and v['declarationSHA256']==PINS['base-2026-12-31-v3-local-holdout-declaration.json'][0] and vd['stateSHA256']==PINS['base-2026-12-31-v3-local-state-normalized.json'][0]
 grouped=defaultdict(list);pools={p['poolAddress'].lower():p for p in vs['snapshots'] if p['block']['hash']==vd['head']['hash'] and p['poolAddress'].lower() in {q['poolAddress'].lower() for q in vd['venues']}}
 assert len(pools)==2 and all(p['block']['hash']==vd['head']['hash'] for p in pools.values())
 for r in v['rows']:
  assert r['status'] in ['exact','model_abstains'] and len(r['legs'])==2
  first,second=r['legs'];assert first['actual']['amount']==second['input'] and second['actual']['amount']==r['returnedUnits']
  ids=tuple(l['poolAddress'].lower() for l in r['legs']);tokens=(vd['token0'].lower(),vd['token1'].lower(),vd['token0'].lower())
  grouped[(ids,tokens)].append((int(r['amount']),int(r['returnedUnits'])))
 assert len(grouped)==2
 for (ids,tokens),samples in grouped.items():groups.append(('prior_v3_holdout',vd['head']['hash'],ids,tokens,samples,ratio(pools,ids,tokens),None))
 out=[]
 for family,head,ids,tokens,samples,m,premium in groups:
  scope='standard_v3_distinct_pools_same_hash_conditional' if m else 'legacy_curve_context_unverified'
  domain=[10**7,max(q for q,_ in samples)]
  scenarios={'zero_cost_conditional':screen(samples,domain,marginal_ratio=m,conditional_monotone_scope=m is not None,scope=scope)}
  if premium is not None:scenarios['historical_reference_fee_and_assumed_reserve']=screen(samples,domain,marginal_ratio=m,conditional_monotone_scope=m is not None,scope=scope,bps=premium,reserve=50000)
  out.append({'family':family,'historicalHeadHash':head,'orderedPoolIds':ids,'tokenOrder':tokens,'observedSizes':len(samples),'historicalReferenceFeeBps':premium,'scenarios':scenarios})
 return {'mode':'offline_conditional_unsampled_size_interval_research','pins':PINS,'groups':out,'observedRowsByFamily':dict(Counter({k:sum(g['observedSizes'] for g in out if g['family']==k) for k in set(g['family'] for g in out)})),'actualQuoteAttempted':False,'candidateEligible':False,'executable':False,'profit':None}
if __name__=='__main__':print(json.dumps(main(),indent=2,sort_keys=True))

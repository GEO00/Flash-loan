"""Integer-only historical nominal size research. No provider or execution."""
from fractions import Fraction
MAX=2**256-1
def raw(n):
 if type(n)!=int or not 0<=n<=MAX:raise ValueError('invalid_raw')
 return n
def merge(ranges):
 out=[]
 for lo,hi in sorted(ranges):
  if lo>hi:continue
  if out and lo<=out[-1][1]+1:out[-1][1]=max(hi,out[-1][1])
  else:out.append([lo,hi])
 return out
def subtract(domain,ranges):
 lo,hi=domain;out=[];cursor=lo
 for a,b in merge(ranges):
  if b<cursor:continue
  if a>hi:break
  if a>cursor:out.append([cursor,min(a-1,hi)])
  cursor=max(cursor,b+1)
 if cursor<=hi:out.append([cursor,hi])
 return out
def ceil_cost(q,bps,reserve):return q+(q*bps+9999)//10000+reserve
def smallest_cover(value,bps,reserve,hi):
 if ceil_cost(hi,bps,reserve)<value:return None
 lo=1
 while lo<hi:
  mid=(lo+hi)//2
  if ceil_cost(mid,bps,reserve)>=value:hi=mid
  else:lo=mid+1
 return lo
def inspect_pairs(samples):
 monotone=True;avg_nonincrease=True;checks=[]
 for (q0,f0),(q1,f1) in zip(samples,samples[1:]):
  m=f0<=f1;a=f0*q1>=f1*q0
  monotone &=m;avg_nonincrease &=a
  checks.append({'lowerPrincipalUnits':q0,'higherPrincipalUnits':q1,'nominalOutputNondecreasing':m,'averageOutputNonincreasing':a})
 return monotone,avg_nonincrease,checks
def screen(samples,domain,*,marginal_ratio=None,conditional_monotone_scope=False,bps=0,reserve=0,scope='unverified'):
 """Intervals are inclusive raw units; exact observations kept separately.
 Monotonicity is an attested theorem assumption, never inferred from samples.
 No extrapolation beyond the greatest anchor; no average return theorem."""
 bps,reserve=raw(bps),raw(reserve);lo,hi=map(raw,domain)
 if lo<1 or lo>hi or bps>1000:raise ValueError('domain_or_cost_scope')
 pairs=sorted((raw(q),raw(f)) for q,f in samples)
 if not pairs or any(q==0 for q,_ in pairs) or len({q for q,_ in pairs})!=len(pairs):raise ValueError('anchor_scope')
 monotone,average,pairchecks=inspect_pairs(pairs)
 # The experimental V3 model must be scoped explicitly and internally
 # consistent with direct observations. Any observed contradiction with
 # either used bound disables all predictive interval pruning.
 allow=scope=='standard_v3_distinct_pools_same_hash_conditional' and conditional_monotone_scope is True
 m=marginal_ratio if type(marginal_ratio)==Fraction and marginal_ratio>0 else None
 bound_valid=m is not None and all(Fraction(f)<=m*q for q,f in pairs)
 active=allow and monotone and bound_valid
 caphi=min(hi,max(q for q,_ in pairs))
 sources=[];excluded=[]
 if active and lo<=caphi:
  # Linear marginal bound B(q)<=M*q. Using exact rational reference fee
  # lower bound (not rounded upward) makes this exclusion conservative.
  slope=m-Fraction(10000+bps,10000)
  end=caphi if slope<=0 else min(caphi,(Fraction(reserve,1)/slope).__floor__())
  if end>=lo:
   sources.append({'basis':'conditional_continuous_marginal_ceiling','interval':[lo,end]});excluded.append([lo,end])
  for q,f in pairs:
   upto=min(q,caphi)
   start=smallest_cover(f,bps,reserve,upto) if upto>=lo else None
   if start is not None and max(lo,start)<=upto:
    interval=[max(lo,start),upto];sources.append({'basis':'conditional_nondecreasing_output_anchor','anchorPrincipalUnits':q,'anchorNominalReturnedUnits':f,'interval':interval});excluded.append(interval)
 # Exact samples are not unquoted exclusions and must remain distinguishable.
 exact=[[q,q] for q,_ in pairs if lo<=q<=hi]
 conditional_only=[segment for a,b in merge(excluded) for segment in subtract([a,b],exact)]
 unresolved=subtract([lo,hi],conditional_only+exact)
 # A future size can alter the research decision only in the remaining
 # within-anchor modeled interval. This is a deterministic information
 # probe, not an optimizer/forecast and never a provider instruction.
 candidates=[[a,min(b,caphi)] for a,b in unresolved if a<=caphi]
 proposed=None
 if active and candidates:
  a,b=max(candidates,key=lambda r:(r[1]-r[0],-r[0]))
  proposed={'principalUnits':(a+b)//2,'interval':[a,b],'reason':'midpoint_of_widest_unresolved_raw_interval_not_profit_prediction'}
 return {'scope':scope,'domain':[lo,hi],'costScenario':{'referenceFeeBps':bps,'assumedReserveUnits':reserve,'actualCostsVerified':False},'samples':[{'principalUnits':q,'returnedUnits':f,'conditionalNominalGrossUnits':f-q,'conditionalAfterScenarioUnits':f-ceil_cost(q,bps,reserve)} for q,f in pairs],'observedAdjacentPairChecks':pairchecks,'observedMonotoneOutput':monotone if pairchecks else None,'observedAverageNonincrease':average if pairchecks else None,'averageMonotonicTheoryUsed':False,'conditionalPruningEnabled':active,'scopeBlocker':None if active else 'unverified_theorem_or_inconsistent_observations','continuousMarginalRatio':None if m is None else [m.numerator,m.denominator],'conditionalExclusionSources':sources,'conditionalExcludedUnquotedIntervals':conditional_only,'unresolvedUnsampledIntervals':unresolved,'futureSizeResearchSuggestion':proposed,'actualQuoteAttempted':False,'actualConsumedInputVerified':False,'currentVerified':False,'candidateEligible':False,'executable':False,'profit':None}

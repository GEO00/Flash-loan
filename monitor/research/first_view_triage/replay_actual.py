"""Independent retrospective resource-triage replay of already sealed cohorts."""
from pathlib import Path
import hashlib,gzip,json
from collections import Counter
from resource_triage import triage,marginal_ceiling
DIR=Path(__file__).resolve().parents[3]/'docs'/'evidence'
SPOT='base-2026-12-31-v3-flow-stratified-spot-'
DIRECT='base-2026-12-31-v3-flow-direct-followup-'
PINS={
 SPOT+'result.json.gz':('85f6d6f1fb95a473c2a2faf58a458dc370b891afa3b09c2fa67bee03790107ba','76a3f647bd8574dfc6e458507dfcc7a138e5b2929ad7c3a37683998d0adca7a3'),
 DIRECT+'manifest.json':('84dceb558877959c6df0d4aa899428c5b84ba68bd2ba0477634944cd87d39763',None),
 DIRECT+'result.json.gz':('550d4e140dfb58308d81b7fb3fafe4d65164e2f790ee7820d314cf3fb12b4409','eddb3057f7399efa6eacda425a89b8e9290d29d40b23fadc6df4374f7252ec41'),
 DIRECT+'journal.jsonl.gz':('f3339358588f1dc8bfbaa945b3a0c12b8896ad387863ea7b1e3c0452d8008ddf','fa488794cc0224fe87e9ce5337013f1cb3c6ef7093bb9b455df33a515d8200c9')}
def read(name):
 d,r=PINS[name];b=(DIR/name).read_bytes();assert hashlib.sha256(b).hexdigest()==d
 if r:
  b=gzip.decompress(b);assert hashlib.sha256(b).hexdigest()==r
 return b
def raw_quote(receipt):
 b=bytes.fromhex(receipt['result'][2:]);assert len(b)==128
 values=[int.from_bytes(b[i:i+32],'big') for i in range(0,128,32)]
 assert 0<values[0]<2**255 and 4295128740<values[1]<1461446703485210103287273052203988822378723970341 and values[2]<2**32 and values[3]>0
 return values
def main():
 s=json.loads(read(SPOT+'result.json.gz'));d=json.loads(read(DIRECT+'result.json.gz'));m=json.loads(read(DIRECT+'manifest.json'));j=[json.loads(l) for l in read(DIRECT+'journal.jsonl.gz').splitlines()]
 assert d['journal']==j and d['requests']==len(j)==201 and d['failure'] is None and d['status']=='observed_conditional_view_chains'
 assert d['actualConsumedInputVerified'] is False and d['actualExecutionGasUsdcUnits'] is None
 assert s['coverage']['inconclusiveCeilings']==14 and d['coverage']['quotedRows']==14
 rows=[];first_ids=set();all_second_ids=set();excluded_second_ids=set();needed_second_ids=set();per_first={}
 for b in d['blocks']:
  o=next(x for x in s['blocks'] if x['head']==b['head']);mb=next(x for x in m['blocks'] if x['head']==b['head']);assert o['canonicalRecheckMatched'] and len(b['rows'])==len(o['rows'])==len(mb['rows'])
  pools={p['poolId']:p for p in o['observation']['pools']}
  premium=int(o['observation']['premiumReferenceBps'])
  for r,orig,decl in zip(b['rows'],o['rows'],mb['rows']):
   assert all(r[k]==decl[k] for k in ['pair','principalUnits','poolIds','tokenOrder','sourceBoundStatus','selection'])
   assert all(r[k]==orig[k] for k in ['pair','principalUnits','poolIds','tokenOrder'])
   base={'head':b['head'],'pair':r['pair'],'principalUnits':r['principalUnits'],'poolIds':r['poolIds'],'tokenOrder':r['tokenOrder'],'sourceBoundStatus':r['sourceBoundStatus'],'originalDirectStatus':r['directStatus'],'sourceSecondViewWasActuallyRead':False,'hypotheticalSecondViewSkipped':False}
   if r['selection']!='all_inconclusive_followup':
    assert not r['legs'] and r['directStatus']=='conditional_decline_no_quote'
    rows.append(base|{'triageStatus':'prior_conditional_decline_preserved','firstViewReceiptId':None,'sourceSecondViewReceiptId':None,'conditionalReturnedUpperUnits':None});continue
   assert b['canonicalRecheckMatched'] and r['directStatus']=='conditional_historical_view_chain' and len(r['legs'])==2 and len(set(r['poolIds']))==2
   first,second=r['legs'];p1,p2=(pools[x] for x in r['poolIds']);assert p1['block']==p2['block']==b['head']
   assert first['status']==second['status']=='quoted' and not first['priceLimitClipped'] and not second['priceLimitClipped']
   first_id,second_id=first['receiptId'],second['receiptId'];first_receipt,second_receipt=j[first_id-1],j[second_id-1]
   for leg,receipt,pool in [(first,first_receipt,p1),(second,second_receipt,p2)]:
    assert receipt['id']==leg['receiptId'] and receipt['role']=='quote' and receipt['params'][1]==b['head']['hash']
    raw=receipt['params'][0]['data'];assert raw.startswith('0xc6a5026a') and len(raw)==330
    args=bytes.fromhex(raw[10:]);word=lambda i:int.from_bytes(args[i*32:(i+1)*32],'big')
    assert '0x'+args[12:32].hex()==leg['tokenIn'] and '0x'+args[44:64].hex()==leg['tokenOut'] and word(2)==int(leg['inputUnits']) and word(3)==pool['feePips'] and word(4)==0
    expected=next(q for q in mb['pools'] if q['poolId']==leg['poolId']);assert receipt['params'][0]['to'].lower()==expected['quoter'].lower()
    amt,price,ticks,gas=raw_quote(receipt)
    assert [amt,price,ticks,gas]==[int(leg['amountOutUnits']),int(leg['sqrtPriceX96After']),leg['initializedTicksCrossed'],int(leg['quoterGasEstimateUnits'])]
   assert first_receipt['context']['legIndex']==0 and second_receipt['context']['legIndex']==1 and second_receipt['context']['priorReceiptId']==first_id
   assert first['inputUnits']==r['principalUnits'] and second['inputUnits']==first['amountOutUnits']
   assert [first['tokenIn'],first['tokenOut'],second['tokenOut']]==r['tokenOrder']
   def direction(p,t,u):
    if (t,u)==(p['token0'],p['token1']):return 'zero_to_one'
    assert (t,u)==(p['token1'],p['token0']);return 'one_to_zero'
   fd=direction(p1,first['tokenIn'],first['tokenOut']);sd=direction(p2,second['tokenIn'],second['tokenOut'])
   nominal_first_upper=marginal_ceiling(int(r['principalUnits']),int(p1['sqrtPriceX96']),p1['feePips'],fd)
   assert nominal_first_upper==int(orig['legs'][0]['outputUpperUnits'])
   assert 0<int(first['amountOutUnits'])<=nominal_first_upper
   q=triage(principal=int(r['principalUnits']),first_view_output=int(first['amountOutUnits']),first_view_accepted=True,second_price=int(p2['sqrtPriceX96']),second_fee=p2['feePips'],second_direction=sd,distinct_pools=True,same_historical_state=True,conditional_assumptions_attested=True,reference_fee_bps=premium,assumed_reserve=50000)
   assert q['conditionalReturnedUpperUnits'] is not None and int(second['amountOutUnits'])==int(r['returnedUnits'])<=int(q['conditionalReturnedUpperUnits'])
   excluded=q['status'].endswith('_excluded_unquoted');first_ids.add(first_id);all_second_ids.add(second_id)
   (excluded_second_ids if excluded else needed_second_ids).add(second_id)
   pkey=(b['head']['number'],r['principalUnits'],first_id)
   per_first[pkey]={'headNumber':pkey[0],'principalUnits':pkey[1],'firstReceiptId':first_id,'firstPool':first['poolId'],'initialActiveLiquidityRaw':p1['activeLiquidity'],'initialSqrtPriceX96':p1['sqrtPriceX96'],'finalViewSqrtPriceX96':first['sqrtPriceX96After'],'initializedTicksCrossed':first['initializedTicksCrossed'],'nominalFirstOutputUpperUnits':str(nominal_first_upper),'observedFirstViewOutputUnits':first['amountOutUnits'],'observedOutputToCeilingBpsFloor':int(first['amountOutUnits'])*10000//nominal_first_upper}
   rows.append(base|{'triageStatus':q['status'],'firstViewReceiptId':first_id,'sourceSecondViewReceiptId':second_id,'sourceSecondViewWasActuallyRead':True,'hypotheticalSecondViewSkipped':excluded,'nominalFirstOutputUpperUnits':str(nominal_first_upper),'observedFirstViewOutputUnits':first['amountOutUnits'],'conditionalReturnedUpperUnits':q['conditionalReturnedUpperUnits'],'conditionalGrossUpperUnits':q['conditionalGrossUpperUnits'],'conditionalAfterReferenceFeeUpperUnits':q['conditionalAfterReferenceFeeUpperUnits'],'conditionalAfterAssumedReserveUpperUnits':q['conditionalAfterAssumedReserveUpperUnits'],'originalObservedReturnedUnits':r['returnedUnits'],'actualConsumedInputVerified':False,'actualExecutionGasUnits':None,'profit':None,'candidateEligible':False,'executable':False})
 assert len(rows)==168 and len(first_ids|all_second_ids)==20
 avoidable=excluded_second_ids-needed_second_ids-first_ids
 return {'sourcePins':PINS,'mode':'counterfactual_research_resource_triage_not_executed','rows':rows,'firstViewObservations':list(per_first.values()),'counts':dict(Counter(r['triageStatus'] for r in rows)),'actualUniqueQuoteReads':20,'actualUniqueFirstViewReads':len(first_ids),'actualUniqueSecondViewReads':len(all_second_ids),'hypotheticalAvoidableUniqueSecondReads':len(avoidable),'hypotheticalRequiredUniqueQuoteReads':len(first_ids|needed_second_ids),'actualSavedReads':0,'actualSavedCU':0,'actualQuoteAttemptedInThisReplay':False,'currentVerified':False,'candidateEligible':False,'executable':False}
if __name__=='__main__':print(json.dumps(main(),indent=2))

"""Pure conditional resource triage, no RPC, quote, eligibility or execution."""
from dataclasses import dataclass
F=10**6
Q=2**192
MAX=2**256-1
def raw(x):
 if type(x) is not int or not 0<=x<=MAX: raise ValueError('invalid_raw_integer')
 return x
def marginal_ceiling(amount,price,fee,direction):
 amount,price,fee=map(raw,(amount,price,fee))
 if not 0<price<2**160 or fee not in (100,500) or direction not in ('zero_to_one','one_to_zero'):raise ValueError('unsupported_price_fee_direction')
 # Per-step fixed fee ceil; sum net <= floor(total*(F-fee)/F).
 net=amount-(amount*fee+F-1)//F
 result=net*price*price//Q if direction=='zero_to_one' else net*Q//(price*price)
 return raw(result)
def triage(*,principal,first_view_output,first_view_accepted,second_price,second_fee,second_direction,distinct_pools,same_historical_state,conditional_assumptions_attested,reference_fee_bps,assumed_reserve):
 base={'status':'withheld_incomplete_conditional_evidence','conditionalReturnedUpperUnits':None,'conditionalGrossUpperUnits':None,'conditionalAfterReferenceFeeUpperUnits':None,'conditionalAfterAssumedReserveUpperUnits':None,'unquotedSecondLeg':True,'quoteAttempted':False,'candidateEligible':False,'executable':False,'currentVerified':False,'actualConsumedInputVerified':False,'actualExecutionGasUnits':None,'profit':None}
 try:
  principal=raw(principal); first_view_output=raw(first_view_output);premium=raw(reference_fee_bps);reserve=raw(assumed_reserve)
  if not principal or not first_view_output or premium>1000 or not all(x is True for x in [first_view_accepted,distinct_pools,same_historical_state,conditional_assumptions_attested]):return base
  ceiling=marginal_ceiling(first_view_output,second_price,second_fee,second_direction)
  gross=ceiling-principal;fee=(principal*premium+9999)//10000;after=gross-fee
  base.update(conditionalReturnedUpperUnits=str(ceiling),conditionalGrossUpperUnits=str(gross),conditionalAfterReferenceFeeUpperUnits=str(after),conditionalAfterAssumedReserveUpperUnits=str(after-reserve))
  base['status']='conditional_gross_excluded_unquoted' if gross<=0 else 'conditional_reference_fee_excluded_unquoted' if after<=0 else 'conditional_assumed_reserve_excluded_unquoted' if after-reserve<=0 else 'conditional_inconclusive_second_view_may_be_needed'
 except (ValueError,TypeError):pass
 return base

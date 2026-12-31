"""Independent offline raw ABI and integer ceiling audit. No network."""
import hashlib,json,gzip
from pathlib import Path
from collections import Counter
ROOT=Path(__file__).resolve().parents[2]/'docs'/'evidence'
NAME='base-2026-12-31-v3-flow-stratified-spot-'
def read(name,digest,raw_digest=None):
 b=(ROOT/name).read_bytes();assert hashlib.sha256(b).hexdigest()==digest
 if raw_digest:
  b=gzip.decompress(b);assert hashlib.sha256(b).hexdigest()==raw_digest
 return b
D=json.loads(read(NAME+'declaration.json','0ae70371df46e3b90f82e1b65b4c154a16484fa2c53d20c7f840f7571810c3a3'))
A=json.loads(read(NAME+'result.json.gz','85f6d6f1fb95a473c2a2faf58a458dc370b891afa3b09c2fa67bee03790107ba','76a3f647bd8574dfc6e458507dfcc7a138e5b2929ad7c3a37683998d0adca7a3'))
J=[json.loads(l) for l in read(NAME+'journal.jsonl.gz','a46769e651baf9d9e9da3e32f48ad9666b070368cbecac5f3370341a1a29caa5','41e6c2417d981883128cd61454cffa07fb33ed13183fe522a344c0c568b22528').splitlines()]
M=json.loads(read('base-2026-12-31-v3-flow-direct-followup-manifest.json','84dceb558877959c6df0d4aa899428c5b84ba68bd2ba0477634944cd87d39763'))
assert A['journal']==J and A['requests']==len(J)==78 and A['failure'] is None
for req,receipt in zip(D['requests'],J):
 assert all(req[k]==receipt[k] for k in ['id','method','params','role'])
assert all(A[k] is False for k in ['sourceBytecodeEquivalent','independentDirectGetterParityAtNewHeads','transactionBoundaryStateVerified','exactQuoteAttempted','currentVerified','candidateEligible','executable'])
def word(b,o):
 assert o%32==0 and 0<=o<=len(b)-32
 return int.from_bytes(b[o:o+32],'big')
def unpack_aggregate(raw):
 b=bytes.fromhex(raw[2:]);height=word(b,0);arr=word(b,32);n=word(b,arr);base=arr+32
 out=[]
 for i in range(n):
  start=base+word(b,base+32*i)
  assert word(b,start)==1
  gas=word(b,start+32);ptr=start+word(b,start+64);length=word(b,ptr)
  assert 0<gas<=600000 and ptr+32+length<=len(b)
  out.append((gas,'0x'+b[ptr+32:ptr+32+length].hex()))
 return height,out
def unpack_calls(data):
 b=bytes.fromhex(data[10:]);arr=word(b,0);n=word(b,arr);base=arr+32;out=[]
 for i in range(n):
  start=base+word(b,base+32*i);target='0x'+b[start+12:start+32].hex();gas=word(b,start+32);ptr=start+word(b,start+64);length=word(b,ptr)
  assert ptr+32+length<=len(b)
  out.append((target,gas,'0x'+b[ptr+32:ptr+32+length].hex()))
 return out
def scalar(sub):return int(sub['rawResult'],16)
def address(sub):return '0x'+sub['rawResult'][-40:].lower()
counts=Counter();all_rows={};max_ceiling=None;child_count=0;pool_count=0;precision_count=0
F=10**6;Q=2**192
for block in A['blocks']:
 assert block['canonicalRecheckMatched'] and block['observation']
 h=block['head']['number'];obs=block['observation'];subs=block['subs']
 for origin in {s['originJournalId'] for s in subs}:
  receipt=J[origin-1];assert receipt['headHash']==block['head']['hash'] and receipt['params'][1]==block['head']['hash']
  height,children=unpack_aggregate(receipt['result']);assert height==int(h)
  picked=[s for s in subs if s['originJournalId']==origin];calls=unpack_calls(receipt['params'][0]['data']);assert len(picked)==len(children)==len(calls) and {s['subcallIndex'] for s in picked}==set(range(len(calls)))
  for s in picked:
   assert children[s['subcallIndex']]==(int(s['gasUsed']),s['rawResult']);assert calls[s['subcallIndex']]==(s['target'].lower(),s['gasLimit'],s['callData']);child_count+=1
 def get(fn,pool):return next(s for s in subs if s['fn']==fn and s['poolId']==pool)
 decimal={s['target'].lower():scalar(s) for s in subs if s['fn']=='decimals'}
 precision_count+=len(decimal);assert set(decimal.values())<={6,8,18}
 premium=scalar(get('FLASHLOAN_PREMIUM_TOTAL',None));assert premium==int(obs['premiumReferenceBps'])==5
 pools={}
 for p in obs['pools']:
  id=p['poolId'];price=int(p['sqrtPriceX96']);slot=bytes.fromhex(get('slot0',id)['rawResult'][2:])
  assert price==word(slot,0)>0 and int.from_bytes(slot[32:64],'big',signed=True)==p['tick'] and word(slot,192)==1
  assert scalar(get('liquidity',id))==int(p['activeLiquidity'])>0
  assert scalar(get('fee',id))==p['feePips'] in [100,500]
  assert scalar(get('tickSpacing',id))==p['tickSpacing'] in [1,10]
  assert address(get('getPool',id))==id and address(get('factory',id))==p['factory']
  assert address(get('token0',id))==p['token0'] and address(get('token1',id))==p['token1']
  assert [decimal[p['token0']],decimal[p['token1']]]==p['precision']
  pools[id]=p;pool_count+=1
 for r in block['rows']:
  principal=int(r['principalUnits']);assert principal in [10**7,10**9]
  assert len(set(r['poolIds']))==2 and r['tokenOrder'][0]==r['tokenOrder'][-1]=='0x833589fcd6edb6e08f4c7c32d4f71b54bda02913'
  key=(h,r['pair'],principal,tuple(r['poolIds']))
  assert key not in all_rows
  amount=principal
  for i,pid in enumerate(r['poolIds']):
   p=pools[pid];t,u=r['tokenOrder'][i:i+2];leg=r['legs'][i];assert int(leg['inputUpperUnits'])==amount
   # Price is raw token1/token0, no human-decimal normalization. Fixed
   # fee ceil from gross is equivalent to subtract-floor net.
   fee=(amount*p['feePips']+F-1)//F;net=amount-fee;ratio=int(p['sqrtPriceX96'])**2
   assert (t,u) in [(p['token0'],p['token1']),(p['token1'],p['token0'])]
   amount=net*ratio//Q if t==p['token0'] else net*Q//ratio
   assert int(leg['outputUpperUnits'])==amount
   assert leg['poolId']==pid and leg['tokenIn']==t and leg['tokenOut']==u
  gross=amount-principal;loan_fee=(principal*premium+9999)//10000;after=gross-loan_fee;reserve=after-50000
  assert [int(r[k]) for k in ['returnedUpperUnits','grossUpperUsdcUnits','afterReferenceFeeUpperUsdcUnits','afterReferenceFeeAndAssumedReserveUpperUsdcUnits']]==[amount,gross,after,reserve]
  status='conditional_ceiling_'+('gross_nonpositive' if gross<=0 else 'reference_fee_nonpositive' if after<=0 else 'assumed_reserve_nonpositive' if reserve<=0 else 'inconclusive_not_a_quote')
  assert r['status']==status and r['loanAvailability']=='unknown' and r['actualExecutionGasUsdcUnits'] is None
  counts[status]+=1;all_rows[key]=(status,gross,reserve)
  if max_ceiling is None or reserve>max_ceiling[0]:max_ceiling=(reserve,key,gross)
assert child_count==243 and pool_count==28 and precision_count==13 and len(all_rows)==168
assert list(counts.values()) # explicit exact denominator below
selected=set();declined=set()
for b in M['blocks']:
 for r in b['rows']:
  key=(b['head']['number'],r['pair'],int(r['principalUnits']),tuple(r['poolIds']))
  assert key in all_rows
  assert (r['sourceBoundStatus'],int(r['grossUpperUsdcUnits']),int(r['afterReserveUpperUsdcUnits']))==all_rows[key]
  if all_rows[key][0].endswith('inconclusive_not_a_quote'):
   assert r['selection']=='all_inconclusive_followup';selected.add(key)
  else:
   assert r['selection']=='conditional_decline_no_quote';declined.add(key)
assert len(selected)==M['plannedFollowupRows']==14 and len(declined)==M['conditionalDeclines']==154 and selected|declined==set(all_rows)
assert max_ceiling[0]==5303974
print(json.dumps({'rawAggregateChildrenReconciled':child_count,'poolObservationsReconciled':pool_count,'precisionObservations':precision_count,'rows':len(all_rows),'counts':dict(counts),'selectedInconclusive':len(selected),'declined':len(declined),'maximumAfterReferenceAndReserveRaw':max_ceiling[0],'maximumKey':max_ceiling[1],'maximumGrossRaw':max_ceiling[2],'quoteAttempted':False,'currentVerified':False,'executable':False},indent=2))

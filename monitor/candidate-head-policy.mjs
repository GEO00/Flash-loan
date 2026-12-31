// Shared temporal/identity admission policy for the two- and three-leg
// read-only evidence gates. Inputs are normalized by the caller's schema
// validator: {number: bigint,idHash: lowercase hex,time: UTC milliseconds}.
// This is not independent chain verification or an authorization boundary.
const FUTURE_TOLERANCE_MS=15000;
const fresh=(time,nowMs,maxAge)=>time<=nowMs+FUTURE_TOLERANCE_MS&&nowMs-time<=maxAge;
export function candidateHeadRejection({mode,expected,head,nowMs,maxAge}){
 if(mode==='live'){
  if(!fresh(expected.time,nowMs,maxAge))return 'stale_or_future_live_block';
  // Base timestamps are whole seconds and multiple heads can share one.
  // A fresh old pinned block does not establish the latest observed head.
  if(head===null||!fresh(head.time,nowMs,maxAge)||head.number<expected.number||
     head.time<expected.time||(head.number===expected.number&&(head.idHash!==expected.idHash||head.time!==expected.time))||
     (head.number>expected.number&&head.idHash===expected.idHash))return 'invalid_live_observed_head';
  if(head.number>expected.number)return 'live_head_advanced';
 }else if(mode==='historical'){
  if(head===null||!fresh(head.time,nowMs,maxAge)||expected.number>=head.number||
     expected.time>head.time||expected.idHash===head.idHash)return 'invalid_historical_head_or_block';
 }else return 'invalid_mode_or_input';
 return null;
}

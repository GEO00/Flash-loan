// Research only. A correctly reconstructed header commits to its bloom;
// it does not independently establish canonicality, consensus validity,
// event-complete contract semantics, or freshness.
// References: Ethereum execution-specs bpo2 bloom.py and blocks.py;
// EIP-7685 final requestsHash field. Fixed observed 21-field header layout.
import { encodeRlp, keccak256, getBytes, toBeHex } from 'ethers';
const fail=()=>{throw Error('invalid_header_or_log_scope')};
const require=(v)=>{if(!v)fail()};
const bytes=(x,n)=>{require(typeof x==='string'&&new RegExp('^0x[0-9a-f]{'+(2*n)+'}$','i').test(x));return x.toLowerCase()};
const quantity=(x)=>{
 require(typeof x==='string'&&/^0x(?:0|[1-9a-f][0-9a-f]{0,63})$/i.test(x));
 const n=BigInt(x);return n===0n?'0x':toBeHex(n);
};
const variable=(x)=>{require(typeof x==='string'&&/^0x(?:[0-9a-f]{2}){0,256}$/i.test(x));return x.toLowerCase()};
const nonzeroHash=(x)=>{const h=bytes(x,32);require(!/^0x0{64}$/.test(h));return h};
const nonzeroAddress=(x)=>{const a=bytes(x,20);require(!/^0x0{40}$/.test(a));return a};
// Exact field order for the frozen post-requestsHash Base cohort.
// A change of header format must fail its observed hash comparison.
export function reconstructHeaderHash(h){
 require(h&&typeof h==='object'&&!Array.isArray(h));
 return keccak256(encodeRlp([
  bytes(h.parentHash,32),bytes(h.sha3Uncles,32),bytes(h.miner,20),
  bytes(h.stateRoot,32),bytes(h.transactionsRoot,32),bytes(h.receiptsRoot,32),bytes(h.logsBloom,256),
  quantity(h.difficulty),quantity(h.number),quantity(h.gasLimit),quantity(h.gasUsed),quantity(h.timestamp),
  variable(h.extraData),bytes(h.mixHash,32),bytes(h.nonce,8),quantity(h.baseFeePerGas),bytes(h.withdrawalsRoot,32),
  quantity(h.blobGasUsed),quantity(h.excessBlobGas),bytes(h.parentBeaconBlockRoot,32),bytes(h.requestsHash,32),
 ]));
}
export function addressBloomIndices(address){
 const k=getBytes(keccak256(nonzeroAddress(address)));
 return [0,2,4].map(i=>((k[i]<<8)|k[i+1])&2047);
}
export function assessHeaderLogScope({header,expectedHead,addresses,observedLogs}={}){
 try{
  require(header&&expectedHead&&Array.isArray(addresses)&&addresses.length>0&&addresses.length<=64);
  const hash=nonzeroHash(header.hash),expectedHash=nonzeroHash(expectedHead.hash);
  const parent=nonzeroHash(header.parentHash);
  require(hash===expectedHash&&hash!==parent&&parent===nonzeroHash(expectedHead.parentHash)
    &&typeof expectedHead.number==='string'&&/^[1-9]\d{0,15}$/.test(expectedHead.number)
    &&BigInt(header.number)===BigInt(expectedHead.number)
    &&Number.isSafeInteger(expectedHead.timestampSeconds)&&BigInt(header.timestamp)===BigInt(expectedHead.timestampSeconds)
    &&reconstructHeaderHash(header)===expectedHash);
  const scope=addresses.map(nonzeroAddress);require(new Set(scope).size===scope.length);
  const bloom=BigInt(bytes(header.logsBloom,256));
  const rows=scope.map(address=>{
   const indices=addressBloomIndices(address);
   const missingBits=indices.filter(i=>!(bloom&(1n<<BigInt(i))));
   return {address,indices,missingBits,disposition:missingBits.length?'excluded_by_header_bloom':'may_have_logs'};
  });
  // Optional retained log observations check only for impossible negative
  // membership, not completeness, correctness or ordering of positive logs.
  if(observedLogs!==undefined){
   require(Array.isArray(observedLogs)&&observedLogs.length<=256);
   for(const l of observedLogs){
    const address=nonzeroAddress(l?.address);const r=rows.find(r=>r.address===address);
    require(r&&r.disposition==='may_have_logs'&&l.removed===false&&nonzeroHash(l.blockHash)===hash
      &&typeof l.blockNumber==='string'&&/^0x(?:0|[1-9a-f][0-9a-f]{0,15})$/i.test(l.blockNumber)
      &&BigInt(l.blockNumber)===BigInt(expectedHead.number));
   }
  }
  const allExcluded=rows.every(r=>r.disposition==='excluded_by_header_bloom');
  return {status:allExcluded?'all_scoped_addresses_excluded_by_header_bloom':'scoped_log_lookup_needed',
    headerHashReconstructed:true,blockHash:hash,rows,
    allScopedAddressesExcluded:allExcluded,headerConsensusIndependentlyVerified:false,
    providerLogCompletenessProven:false,poolStateUnchangedProven:false,currentVerified:false,executable:false};
 }catch{
  return {status:'unavailable',headerHashReconstructed:false,blockHash:null,rows:[],
    allScopedAddressesExcluded:false,headerConsensusIndependentlyVerified:false,
    providerLogCompletenessProven:false,poolStateUnchangedProven:false,currentVerified:false,executable:false};
 }
}

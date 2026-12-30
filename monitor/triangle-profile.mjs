// Fixed named scope; default five-family reports and historical denominators
// retain their original interpretation. This profile is research only.
export const SIX_FAMILY_PROFILE='base-historical-six-family-v1';
export const SIX_FAMILY_IDS=Object.freeze(['uniswap-v3','aerodrome-classic','aerodrome-slipstream-v1','pancakeswap-v3','sushi-v3','uniswap-v2']);
export const SIX_FAMILY_SLOTS=Object.freeze([4,2,5,4,4,1]);
export const SIX_FAMILY_POOL_LIMIT=20;
export function triangleProfileLimits(profile){
 if(profile===undefined)return {maxPoolsPerPair:19,maxQuoteAttempts:190};
 if(profile===SIX_FAMILY_PROFILE)return {maxPoolsPerPair:SIX_FAMILY_POOL_LIMIT,maxQuoteAttempts:200};
 throw Error('Unknown triangle graph profile');
}

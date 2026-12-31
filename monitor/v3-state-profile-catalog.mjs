// Reviewed metadata from immutable historical archives, no runtime permission.
// New candidates require catalog review; registry IDs are not a trade allowlist.
const records={
  "stable_historical_v1": {
    "schemaVersion": 2,
    "id": "stable_historical_v1",
    "chainId": 8453,
    "provider": "alchemy_base_mainnet_api_key",
    "mode": "historical_read_only",
    "blockRule": "exact_hash_with_number_recheck",
    "blockContinuity": "ordered_fixed",
    "blocks": [
      {
        "number": "77438098",
        "hash": "0x9b2619141dd1fc32e198079733468cf48e629421d178d86532da11cee9c970ce",
        "parentHash": "0x3e5dd25d06f074485af6e9f8355bcf3d0e7be16b1b641396d55eea4b557e7683",
        "timestampSeconds": 1798677995
      },
      {
        "number": "77438101",
        "hash": "0x03489813da125abb70cdbd4ab4627bd025110b15170335dc71f674a99c68c8d0",
        "parentHash": "0xf1358a320f3ba46be235d09a771d62a23207c74996a9a992b856a9fc7bd505eb",
        "timestampSeconds": 1798677995
      },
      {
        "number": "77438104",
        "hash": "0x8772b107dddb6188e9b33ca10969e9887014828846690cafcb1b76c729fd7516",
        "parentHash": "0xc32c3b0c3562633c3d770f0d8e2f2ce931a64ae14618c9b27f7879512a0bd679",
        "timestampSeconds": 1798677996
      }
    ],
    "tokens": [
      {
        "address": "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913",
        "decimals": 6
      },
      {
        "address": "0xd9aAEc86B65D86f6A7B5B1b0c42FFA531710b6CA",
        "decimals": 6
      }
    ],
    "loanReference": "0xA238Dd80C259a72e81d7e4664a9801593F98d1c5",
    "pools": [
      {
        "venue": "pancakeswap-v3",
        "pool": "0x29ed55b18af0add137952cb3e29fb77b32fce426",
        "factory": "0x0BFbCF9fa4f9C56B0F40a671Ad40E0805A091865",
        "lens": "0x9a489505a00cE272eAa5e07Dba6491314CaE3796",
        "feePips": 100,
        "tickSpacing": 1,
        "bitmapWords": [
          -1,
          0
        ],
        "anchorTick": -1,
        "poolRuntimeKeccak256": "0xeedaccfb2e600d54faf338e87f57b210ec6e5274ff3684b68a092f31be66802b",
        "lensRuntimeKeccak256": "0xbf1bb07babb013f146395ed6e1127f8f48d598f1765bc660a91d7b164cf93ff8"
      },
      {
        "venue": "uniswap-v3",
        "pool": "0x06959273e9a65433de71f5a452d529544e07ddd0",
        "factory": "0x33128a8fC17869897dcE68Ed026d694621f6FDfD",
        "lens": "0x0CdeE061c75D43c82520eD998C23ac2991c9ac6d",
        "feePips": 100,
        "tickSpacing": 1,
        "bitmapWords": [
          -1,
          0
        ],
        "anchorTick": -1,
        "poolRuntimeKeccak256": "0x59b0d9a7008300846bbb24dde0b1ae4ddceceb4be3f31b2dbbaa5e60378cad40",
        "lensRuntimeKeccak256": "0xbf1bb07babb013f146395ed6e1127f8f48d598f1765bc660a91d7b164cf93ff8"
      }
    ],
    "bounds": {
      "maxReads": 110,
      "paceMs": 500,
      "maxResponseBytes": 600000,
      "timeoutMs": 12000,
      "retries": 0
    },
    "origin": {
      "sourceType": "historical_provider_archive",
      "declarationSHA256": "29db6a0dc050f1e204fed220638353cc3fac6eb8a61c51bd56ea82f5c54c06fe",
      "upstreamSHA256": "3769b5622edbe02592c3cbfae4e44ac5ff3227b6be7bed2cc10481b59d02936d",
      "archiveSHA256": "a7517f2e2277513bb5c51da663a6864dcd0072d6edf497e3805c9218e27fa886",
      "journalSHA256": "9fec388b350b0ce03a7ee089a96846f939b93520b91e152ece8063690458fd16",
      "anchorPreflightSHA256": null
    },
    "scopeKind": "bounded_state",
    "executable": false
  },
  "weth_preflight_v1": {
    "schemaVersion": 2,
    "id": "weth_preflight_v1",
    "chainId": 8453,
    "provider": "alchemy_base_mainnet_api_key",
    "mode": "historical_read_only",
    "blockRule": "exact_hash_with_number_recheck",
    "blockContinuity": "ordered_fixed",
    "blocks": [
      {
        "number": "77457375",
        "hash": "0xfc7e5a747a8fbe2d31c2c284ec929c32451c40a0a996a4e699427256339c7b5b",
        "parentHash": "0x551bbb044f5bf5efcabc5d6aa699c465e7656d3b5d2877e5ff41b421b0743bc1",
        "timestampSeconds": 1798681850
      }
    ],
    "tokens": [
      {
        "address": "0x4200000000000000000000000000000000000006",
        "decimals": 18
      },
      {
        "address": "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913",
        "decimals": 6
      }
    ],
    "loanReference": "0xA238Dd80C259a72e81d7e4664a9801593F98d1c5",
    "pools": [
      {
        "venue": "pancakeswap-v3",
        "pool": "0x72ab388e2e2f6facef59e3c3fa2c4e29011c2d38",
        "factory": "0x0BFbCF9fa4f9C56B0F40a671Ad40E0805A091865",
        "lens": "0x9a489505a00cE272eAa5e07Dba6491314CaE3796",
        "feePips": 100,
        "tickSpacing": 1,
        "bitmapWords": [],
        "anchorTick": -202305,
        "poolRuntimeKeccak256": "0xa7148c289366d3a41d1761f623df1fd29d317f03d0377023fd58d49942043e60",
        "lensRuntimeKeccak256": "0xbf1bb07babb013f146395ed6e1127f8f48d598f1765bc660a91d7b164cf93ff8"
      },
      {
        "venue": "uniswap-v3",
        "pool": "0xb4cb800910b228ed3d0834cf79d697127bbb00e5",
        "factory": "0x33128a8fC17869897dcE68Ed026d694621f6FDfD",
        "lens": "0x0CdeE061c75D43c82520eD998C23ac2991c9ac6d",
        "feePips": 100,
        "tickSpacing": 1,
        "bitmapWords": [],
        "anchorTick": -202305,
        "poolRuntimeKeccak256": "0xc4cf5547246c44150ee6b531697f4b80171a18ce116dcffd894d91ad81d7ad1d",
        "lensRuntimeKeccak256": "0xbf1bb07babb013f146395ed6e1127f8f48d598f1765bc660a91d7b164cf93ff8"
      }
    ],
    "bounds": {
      "maxReads": 27,
      "paceMs": 500,
      "maxResponseBytes": 600000,
      "timeoutMs": 12000,
      "retries": 0
    },
    "origin": {
      "sourceType": "historical_provider_archive",
      "declarationSHA256": "64724d955cd0699043a62428a6509032b13a11894f18df710e9a3defed202dbd",
      "upstreamSHA256": "5b48bc93e3425c51c22ecff49ca8f86192d0777c55634f36b4806ebef718675b",
      "archiveSHA256": "c567b25b6f073ef2d5e07e1b9a92f4b6a05f39d53af93c98abc4ce578f5136e9",
      "journalSHA256": "c2364aa6f27fee18608dada22c2222f6b7a2eb183219ac7aa122d84e857a65b7",
      "anchorPreflightSHA256": null
    },
    "scopeKind": "identity_preflight",
    "executable": false
  },
  "weth_historical_v1": {
    "schemaVersion": 2,
    "id": "weth_historical_v1",
    "chainId": 8453,
    "provider": "alchemy_base_mainnet_api_key",
    "mode": "historical_read_only",
    "blockRule": "exact_hash_with_number_recheck",
    "blockContinuity": "consecutive",
    "blocks": [
      {
        "number": "77457375",
        "hash": "0xfc7e5a747a8fbe2d31c2c284ec929c32451c40a0a996a4e699427256339c7b5b",
        "parentHash": "0x551bbb044f5bf5efcabc5d6aa699c465e7656d3b5d2877e5ff41b421b0743bc1",
        "timestampSeconds": 1798681850
      },
      {
        "number": "77457376",
        "hash": "0x45cb076a4b87d6942808d7ce30027184875095366ac14863cc2b811bbbb4548d",
        "parentHash": "0xfc7e5a747a8fbe2d31c2c284ec929c32451c40a0a996a4e699427256339c7b5b",
        "timestampSeconds": 1798681850
      }
    ],
    "tokens": [
      {
        "address": "0x4200000000000000000000000000000000000006",
        "decimals": 18
      },
      {
        "address": "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913",
        "decimals": 6
      }
    ],
    "loanReference": "0xA238Dd80C259a72e81d7e4664a9801593F98d1c5",
    "pools": [
      {
        "venue": "pancakeswap-v3",
        "pool": "0x72ab388e2e2f6facef59e3c3fa2c4e29011c2d38",
        "factory": "0x0BFbCF9fa4f9C56B0F40a671Ad40E0805A091865",
        "lens": "0x9a489505a00cE272eAa5e07Dba6491314CaE3796",
        "feePips": 100,
        "tickSpacing": 1,
        "bitmapWords": [
          -792,
          -791,
          -790
        ],
        "anchorTick": -202305,
        "poolRuntimeKeccak256": "0xa7148c289366d3a41d1761f623df1fd29d317f03d0377023fd58d49942043e60",
        "lensRuntimeKeccak256": "0xbf1bb07babb013f146395ed6e1127f8f48d598f1765bc660a91d7b164cf93ff8"
      },
      {
        "venue": "uniswap-v3",
        "pool": "0xb4cb800910b228ed3d0834cf79d697127bbb00e5",
        "factory": "0x33128a8fC17869897dcE68Ed026d694621f6FDfD",
        "lens": "0x0CdeE061c75D43c82520eD998C23ac2991c9ac6d",
        "feePips": 100,
        "tickSpacing": 1,
        "bitmapWords": [
          -792,
          -791,
          -790
        ],
        "anchorTick": -202305,
        "poolRuntimeKeccak256": "0xc4cf5547246c44150ee6b531697f4b80171a18ce116dcffd894d91ad81d7ad1d",
        "lensRuntimeKeccak256": "0xbf1bb07babb013f146395ed6e1127f8f48d598f1765bc660a91d7b164cf93ff8"
      }
    ],
    "bounds": {
      "maxReads": 77,
      "paceMs": 500,
      "maxResponseBytes": 600000,
      "timeoutMs": 12000,
      "retries": 0
    },
    "origin": {
      "sourceType": "historical_provider_archive",
      "declarationSHA256": "2b6f83ca0d6dc571f05f59d47f0bf20b8d52865b2a634c21e9ed5c588a17497a",
      "upstreamSHA256": "5b48bc93e3425c51c22ecff49ca8f86192d0777c55634f36b4806ebef718675b",
      "archiveSHA256": "6543d6ad87d359f37d0174a670f1a812983618dbe78692adfbf94dd2a1b5c07f",
      "journalSHA256": "7be796387fdfd4a7d37a5276ec899ad043092f709699e51d7b2ce867207411b3",
      "anchorPreflightSHA256": "c567b25b6f073ef2d5e07e1b9a92f4b6a05f39d53af93c98abc4ce578f5136e9"
    },
    "scopeKind": "bounded_state",
    "executable": false
  },
  "dual_weth_preflight_v2": {
    "schemaVersion": 2,
    "id": "dual_weth_preflight_v2",
    "chainId": 8453,
    "provider": "alchemy_base_mainnet_api_key",
    "mode": "historical_read_only",
    "blockRule": "exact_hash_with_number_recheck",
    "blockContinuity": "ordered_fixed",
    "blocks": [
      {
        "number": "77474370",
        "hash": "0xe2c128d9f0713c896fdddc8f9fefc44dace4e50cfcea21c41b3009c4e3c11b9c",
        "parentHash": "0x9d5505697f535092b31b2e7d4302eb8c7f67c8c8a524c7168f88ed0a469fb256",
        "timestampSeconds": 1798685249
      }
    ],
    "tokens": [
      {
        "address": "0x4200000000000000000000000000000000000006",
        "decimals": 18
      },
      {
        "address": "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913",
        "decimals": 6
      }
    ],
    "loanReference": "0xA238Dd80C259a72e81d7e4664a9801593F98d1c5",
    "pools": [
      {
        "venue": "pancakeswap-v3",
        "pool": "0x72ab388e2e2f6facef59e3c3fa2c4e29011c2d38",
        "factory": "0x0BFbCF9fa4f9C56B0F40a671Ad40E0805A091865",
        "lens": "0x9a489505a00cE272eAa5e07Dba6491314CaE3796",
        "feePips": 100,
        "tickSpacing": 1,
        "bitmapWords": [],
        "anchorTick": -202254,
        "poolRuntimeKeccak256": "0xa7148c289366d3a41d1761f623df1fd29d317f03d0377023fd58d49942043e60",
        "lensRuntimeKeccak256": "0xbf1bb07babb013f146395ed6e1127f8f48d598f1765bc660a91d7b164cf93ff8"
      },
      {
        "venue": "uniswap-v3",
        "pool": "0xb4cb800910b228ed3d0834cf79d697127bbb00e5",
        "factory": "0x33128a8fC17869897dcE68Ed026d694621f6FDfD",
        "lens": "0x0CdeE061c75D43c82520eD998C23ac2991c9ac6d",
        "feePips": 100,
        "tickSpacing": 1,
        "bitmapWords": [],
        "anchorTick": -202255,
        "poolRuntimeKeccak256": "0xc4cf5547246c44150ee6b531697f4b80171a18ce116dcffd894d91ad81d7ad1d",
        "lensRuntimeKeccak256": "0xbf1bb07babb013f146395ed6e1127f8f48d598f1765bc660a91d7b164cf93ff8"
      }
    ],
    "bounds": {
      "maxReads": 27,
      "paceMs": 500,
      "maxResponseBytes": 600000,
      "timeoutMs": 12000,
      "retries": 0
    },
    "origin": {
      "sourceType": "historical_provider_archive",
      "declarationSHA256": "97602114fe7ab6bc5491afba177e2fb8a24e820c1963036aa6f7aa2ae4b05cd8",
      "upstreamSHA256": "c43acfc8b2c63f01338ba47098314438cd9f8581d7ab72f27cca95b60b5318c6",
      "archiveSHA256": "85d31bcdf74824bfb9a8cb44fc4481950a7fa4eedf81740173deb97652ffb578",
      "journalSHA256": "f475f6826454ae7bd50de24c70355894b1bcb28a7dbfbe86b6b5639f78acd203",
      "anchorPreflightSHA256": null
    },
    "scopeKind": "identity_preflight",
    "executable": false
  },
  "dual_weth_historical_v2": {
    "schemaVersion": 2,
    "id": "dual_weth_historical_v2",
    "chainId": 8453,
    "provider": "alchemy_base_mainnet_api_key",
    "mode": "historical_read_only",
    "blockRule": "exact_hash_with_number_recheck",
    "blockContinuity": "consecutive",
    "blocks": [
      {
        "number": "77474370",
        "hash": "0xe2c128d9f0713c896fdddc8f9fefc44dace4e50cfcea21c41b3009c4e3c11b9c",
        "parentHash": "0x9d5505697f535092b31b2e7d4302eb8c7f67c8c8a524c7168f88ed0a469fb256",
        "timestampSeconds": 1798685249
      },
      {
        "number": "77474371",
        "hash": "0x5ba3eda65d650e85b9ed583aa0afa25197d7b9ce46252034ce55227ee3d05723",
        "parentHash": "0xe2c128d9f0713c896fdddc8f9fefc44dace4e50cfcea21c41b3009c4e3c11b9c",
        "timestampSeconds": 1798685249
      }
    ],
    "tokens": [
      {
        "address": "0x4200000000000000000000000000000000000006",
        "decimals": 18
      },
      {
        "address": "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913",
        "decimals": 6
      }
    ],
    "loanReference": "0xA238Dd80C259a72e81d7e4664a9801593F98d1c5",
    "pools": [
      {
        "venue": "pancakeswap-v3",
        "pool": "0x72ab388e2e2f6facef59e3c3fa2c4e29011c2d38",
        "factory": "0x0BFbCF9fa4f9C56B0F40a671Ad40E0805A091865",
        "lens": "0x9a489505a00cE272eAa5e07Dba6491314CaE3796",
        "feePips": 100,
        "tickSpacing": 1,
        "bitmapWords": [
          -792,
          -791,
          -790
        ],
        "anchorTick": -202254,
        "poolRuntimeKeccak256": "0xa7148c289366d3a41d1761f623df1fd29d317f03d0377023fd58d49942043e60",
        "lensRuntimeKeccak256": "0xbf1bb07babb013f146395ed6e1127f8f48d598f1765bc660a91d7b164cf93ff8"
      },
      {
        "venue": "uniswap-v3",
        "pool": "0xb4cb800910b228ed3d0834cf79d697127bbb00e5",
        "factory": "0x33128a8fC17869897dcE68Ed026d694621f6FDfD",
        "lens": "0x0CdeE061c75D43c82520eD998C23ac2991c9ac6d",
        "feePips": 100,
        "tickSpacing": 1,
        "bitmapWords": [
          -792,
          -791,
          -790
        ],
        "anchorTick": -202255,
        "poolRuntimeKeccak256": "0xc4cf5547246c44150ee6b531697f4b80171a18ce116dcffd894d91ad81d7ad1d",
        "lensRuntimeKeccak256": "0xbf1bb07babb013f146395ed6e1127f8f48d598f1765bc660a91d7b164cf93ff8"
      }
    ],
    "bounds": {
      "maxReads": 77,
      "paceMs": 500,
      "maxResponseBytes": 600000,
      "timeoutMs": 12000,
      "retries": 0
    },
    "origin": {
      "sourceType": "historical_provider_archive",
      "declarationSHA256": "09e5bd3997c697ae1fb9f3cf462d69edd4716b078294570cbdf46aa6c37bd27d",
      "upstreamSHA256": "c43acfc8b2c63f01338ba47098314438cd9f8581d7ab72f27cca95b60b5318c6",
      "archiveSHA256": "e634727e3a5b96318e08f93e508e972f55f5deb79c2e72167aa670e1c5d59c97",
      "journalSHA256": "cc951d2838ab752d39229eeef961d591490ce8c4226ad78cdd71fd53d1208d0a",
      "anchorPreflightSHA256": "85d31bcdf74824bfb9a8cb44fc4481950a7fa4eedf81740173deb97652ffb578"
    },
    "scopeKind": "bounded_state",
    "executable": false
  },
  "fee500_weth_preflight_v2": {
    "schemaVersion": 2,
    "id": "fee500_weth_preflight_v2",
    "chainId": 8453,
    "provider": "alchemy_base_mainnet_api_key",
    "mode": "historical_read_only",
    "blockRule": "exact_hash_with_number_recheck",
    "blockContinuity": "ordered_fixed",
    "blocks": [
      {
        "number": "77474371",
        "hash": "0x5ba3eda65d650e85b9ed583aa0afa25197d7b9ce46252034ce55227ee3d05723",
        "parentHash": "0xe2c128d9f0713c896fdddc8f9fefc44dace4e50cfcea21c41b3009c4e3c11b9c",
        "timestampSeconds": 1798685249
      }
    ],
    "tokens": [
      {
        "address": "0x4200000000000000000000000000000000000006",
        "decimals": 18
      },
      {
        "address": "0x833589fcd6edb6e08f4c7c32d4f71b54bda02913",
        "decimals": 6
      }
    ],
    "loanReference": "0xA238Dd80C259a72e81d7e4664a9801593F98d1c5",
    "pools": [
      {
        "venue": "pancakeswap-v3",
        "pool": "0xb775272e537cc670c65dc852908ad47015244eaf",
        "factory": "0x0BFbCF9fa4f9C56B0F40a671Ad40E0805A091865",
        "lens": "0x9a489505a00cE272eAa5e07Dba6491314CaE3796",
        "feePips": 500,
        "tickSpacing": 10,
        "bitmapWords": [],
        "anchorTick": -202252,
        "poolRuntimeKeccak256": "0x210d5c4061543ec6140d41c4a43f859840382fb0a8f9be34e710bfd55c13a73e",
        "lensRuntimeKeccak256": "0xbf1bb07babb013f146395ed6e1127f8f48d598f1765bc660a91d7b164cf93ff8"
      },
      {
        "venue": "uniswap-v3",
        "pool": "0xd0b53d9277642d899df5c87a3966a349a798f224",
        "factory": "0x33128a8fC17869897dcE68Ed026d694621f6FDfD",
        "lens": "0x0CdeE061c75D43c82520eD998C23ac2991c9ac6d",
        "feePips": 500,
        "tickSpacing": 10,
        "bitmapWords": [],
        "anchorTick": -202251,
        "poolRuntimeKeccak256": "0xcd06f61c6db6a1d8317548aaaa0aa83254624aec741534c51815810e977587ae",
        "lensRuntimeKeccak256": "0xbf1bb07babb013f146395ed6e1127f8f48d598f1765bc660a91d7b164cf93ff8"
      }
    ],
    "bounds": {
      "maxReads": 27,
      "paceMs": 500,
      "maxResponseBytes": 600000,
      "timeoutMs": 12000,
      "retries": 0
    },
    "origin": {
      "sourceType": "historical_provider_archive",
      "declarationSHA256": "f686b33d8bbdc42de4bb77c14014d3621c8bf39d22c543cdc9f67d285ebe7c4d",
      "upstreamSHA256": "b3a782874471a14fb2b2f375027eac18cdd8512dd24f338e84374aaa96f664a6",
      "archiveSHA256": "67f1efe8eb741033c922489ce01e4cdcb8f4bf817347516e01cb458f77cfc796",
      "journalSHA256": "5499045aaa9ddf15c660b4890a9ee8a8f30abba6ce1fad4c0d78cde9a38e9e46",
      "anchorPreflightSHA256": null
    },
    "scopeKind": "identity_preflight",
    "executable": false
  },
  "fee500_weth_historical_v2": {
    "schemaVersion": 2,
    "id": "fee500_weth_historical_v2",
    "chainId": 8453,
    "provider": "alchemy_base_mainnet_api_key",
    "mode": "historical_read_only",
    "blockRule": "exact_hash_with_number_recheck",
    "blockContinuity": "ordered_fixed",
    "blocks": [
      {
        "number": "77474371",
        "hash": "0x5ba3eda65d650e85b9ed583aa0afa25197d7b9ce46252034ce55227ee3d05723",
        "parentHash": "0xe2c128d9f0713c896fdddc8f9fefc44dace4e50cfcea21c41b3009c4e3c11b9c",
        "timestampSeconds": 1798685249
      }
    ],
    "tokens": [
      {
        "address": "0x4200000000000000000000000000000000000006",
        "decimals": 18
      },
      {
        "address": "0x833589fcd6edb6e08f4c7c32d4f71b54bda02913",
        "decimals": 6
      }
    ],
    "loanReference": "0xA238Dd80C259a72e81d7e4664a9801593F98d1c5",
    "pools": [
      {
        "venue": "pancakeswap-v3",
        "pool": "0xb775272e537cc670c65dc852908ad47015244eaf",
        "factory": "0x0BFbCF9fa4f9C56B0F40a671Ad40E0805A091865",
        "lens": "0x9a489505a00cE272eAa5e07Dba6491314CaE3796",
        "feePips": 500,
        "tickSpacing": 10,
        "bitmapWords": [
          -81,
          -80,
          -79
        ],
        "anchorTick": -202252,
        "poolRuntimeKeccak256": "0x210d5c4061543ec6140d41c4a43f859840382fb0a8f9be34e710bfd55c13a73e",
        "lensRuntimeKeccak256": "0xbf1bb07babb013f146395ed6e1127f8f48d598f1765bc660a91d7b164cf93ff8"
      },
      {
        "venue": "uniswap-v3",
        "pool": "0xd0b53d9277642d899df5c87a3966a349a798f224",
        "factory": "0x33128a8fC17869897dcE68Ed026d694621f6FDfD",
        "lens": "0x0CdeE061c75D43c82520eD998C23ac2991c9ac6d",
        "feePips": 500,
        "tickSpacing": 10,
        "bitmapWords": [
          -81,
          -80,
          -79
        ],
        "anchorTick": -202251,
        "poolRuntimeKeccak256": "0xcd06f61c6db6a1d8317548aaaa0aa83254624aec741534c51815810e977587ae",
        "lensRuntimeKeccak256": "0xbf1bb07babb013f146395ed6e1127f8f48d598f1765bc660a91d7b164cf93ff8"
      }
    ],
    "bounds": {
      "maxReads": 39,
      "paceMs": 500,
      "maxResponseBytes": 600000,
      "timeoutMs": 12000,
      "retries": 0
    },
    "origin": {
      "sourceType": "historical_provider_archive",
      "declarationSHA256": "a70e3c396dea4881cbeb92444922ae1103441ce6fceae0f05d6b7d9ecd71d2f8",
      "upstreamSHA256": "b3a782874471a14fb2b2f375027eac18cdd8512dd24f338e84374aaa96f664a6",
      "archiveSHA256": "81c2bffd870f14a2881159b153159e05e7cd3a4cecb0bea7a6279c5dd42b9d22",
      "journalSHA256": "a335fca432655cc5878505433edf015260e6483ffb6c653887b98934bc49f73b",
      "anchorPreflightSHA256": "67f1efe8eb741033c922489ce01e4cdcb8f4bf817347516e01cb458f77cfc796"
    },
    "scopeKind": "bounded_state",
    "executable": false
  }
};

const freeze=x=>{if(x&&typeof x==='object'){for(const v of Object.values(x))freeze(v);Object.freeze(x);}return x;};
export const CATALOG=freeze(records);

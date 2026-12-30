import { HardhatUserConfig } from "hardhat/config";
import "@nomicfoundation/hardhat-toolbox";
import "@nomicfoundation/hardhat-toolbox-viem";
import "@typechain/hardhat";
import "solidity-coverage";

// Historical contracts are retained for development review. Local compilation
// and tests do not require a private key, public fork or external transaction.
const config: HardhatUserConfig = {
  solidity: {
    version: "0.8.10",
    settings: { optimizer: { enabled: true, runs: 200 }, viaIR: true }
  },
  networks: { hardhat: { chainId: 31337 } },
  paths: { sources: "./contracts", tests: "./test", cache: "./cache", artifacts: "./artifacts" },
  gasReporter: { enabled: false }
};
export default config;

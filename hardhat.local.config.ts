import { HardhatUserConfig } from "hardhat/config";
import "@nomicfoundation/hardhat-toolbox";
const config: HardhatUserConfig = {
  solidity: { version: "0.8.10", settings: { optimizer: { enabled: true, runs: 200 } } },
  networks: { hardhat: { chainId: 31337 } },
  paths: { sources: "./contracts/research", tests: "./test/local", cache: "./.research-build/cache", artifacts: "./.research-build/artifacts" },
  typechain: { outDir: "./.research-build/typechain" },
  gasReporter: { enabled: false },
};
export default config;

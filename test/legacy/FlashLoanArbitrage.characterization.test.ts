import { expect } from "chai";
import { ethers, network } from "hardhat";
import { loadFixture } from "@nomicfoundation/hardhat-network-helpers";

/**
 * Historical contract characterization, NOT an execution or deployment test.
 * Test all transactions exclusively on the ephemeral Hardhat development chain.
 * The original test/FlashLoanArbitrage.test.ts is intentionally left intact as
 * the record of the historical, incompatible interface assumptions.
 */
describe("Historical FlashLoanArbitrage (local-only characterization, not production clearance)", function () {
  before(async function () {
    expect(network.name).to.equal("hardhat");
    expect((await ethers.provider.getNetwork()).chainId).to.equal(31337n);
  });

  async function fixture() {
    // The legacy constructor validates/stores some addresses but does not
    // verify or connect to these protocols. These are ONLY local test addresses.
    const [owner, other, factory, router, sushi, pancake, weth, quoter] = await ethers.getSigners();
    const args = [
      factory.address, router.address, sushi.address, pancake.address,
      50n, 100n, weth.address, quoter.address
    ] as const;
    const contractFactory = await ethers.getContractFactory("FlashLoanArbitrage", owner);
    const legacy = await contractFactory.deploy(...args);
    await legacy.waitForDeployment();
    const tokenFactory = await ethers.getContractFactory("ResearchToken", owner);
    const tokenA = await tokenFactory.deploy("Local synthetic A", "LSA");
    const tokenB = await tokenFactory.deploy("Local synthetic B", "LSB");
    await Promise.all([tokenA.waitForDeployment(), tokenB.waitForDeployment()]);
    const tokenAAddress = await tokenA.getAddress();
    const tokenBAddress = await tokenB.getAddress();
    return { owner, other, args, contractFactory, legacy, tokenA, tokenB, tokenAAddress, tokenBAddress };
  }

  it("stores actual eight-argument constructor values and initializer owner", async function () {
    const { owner, args, legacy } = await loadFixture(fixture);
    expect(await legacy.owner()).to.equal(owner.address);
    expect(await legacy.uniswapFactory()).to.equal(args[0]);
    expect(await legacy.swapRouter()).to.equal(args[1]);
    expect(await legacy.uniswapRouter()).to.equal(args[1]);
    expect(await legacy.sushiswapRouter()).to.equal(args[2]);
    expect(await legacy.pancakeswapRouter()).to.equal(args[3]);
    expect(await legacy.minProfitBps()).to.equal(args[4]);
    expect(await legacy.maxSlippageBps()).to.equal(args[5]);
    expect(await legacy.WETH()).to.equal(args[6]);
    expect(await legacy.UNISWAP_QUOTER_V2()).to.equal(args[7]);
    expect(await legacy.deadlineExtension()).to.equal(300n);
    expect(await legacy.paused()).to.equal(false);
    const recorder = await ethers.getContractAt("TradeRecorder", await legacy.tradeRecorder());
    expect(await recorder.getTotalTrades()).to.equal(0n);
  });

  it("rejects a missing factory or router", async function () {
    const { args, contractFactory } = await loadFixture(fixture);
    await expect(contractFactory.deploy(ethers.ZeroAddress, ...args.slice(1)))
      .to.be.revertedWith("Invalid factory");
    await expect(contractFactory.deploy(args[0], ethers.ZeroAddress, ...args.slice(2)))
      .to.be.revertedWith("Invalid router");
  });

  it("rejects invalid constructor minimum and slippage values", async function () {
    const { args, contractFactory } = await loadFixture(fixture);
    await expect(contractFactory.deploy(...args.slice(0, 4), 0n, ...args.slice(5)))
      .to.be.revertedWith("Min profit must be > 0");
    await expect(contractFactory.deploy(...args.slice(0, 5), 1001n, ...args.slice(6)))
      .to.be.revertedWith("Max slippage too high");
  });

  it("documents constructor/setter minimum-profit mismatch (legacy blocker)", async function () {
    const { args, contractFactory } = await loadFixture(fixture);
    const low = await contractFactory.deploy(...args.slice(0, 4), 1n, ...args.slice(5));
    await low.waitForDeployment();
    expect(await low.minProfitBps()).to.equal(1n);
    await expect(low.setMinProfitBps(1n)).to.be.revertedWith("Min profit too low");
  });

  it("owner can pause and unpause, repeated transitions are rejected", async function () {
    const { legacy } = await loadFixture(fixture);
    await (await legacy.pause()).wait();
    expect(await legacy.paused()).to.equal(true);
    await expect(legacy.pause()).to.be.revertedWith("Pausable: paused");
    await (await legacy.unpause()).wait();
    expect(await legacy.paused()).to.equal(false);
    await expect(legacy.unpause()).to.be.revertedWith("Pausable: not paused");
  });

  it("non-owner cannot pause or unpause", async function () {
    const { legacy, other } = await loadFixture(fixture);
    await expect(legacy.connect(other).getFunction("pause")()).to.be.revertedWith("Ownable: caller is not the owner");
    await (await legacy.pause()).wait();
    await expect(legacy.connect(other).getFunction("unpause")()).to.be.revertedWith("Ownable: caller is not the owner");
  });

  it("both token maps start empty", async function () {
    const { legacy, tokenAAddress, tokenBAddress } = await loadFixture(fixture);
    for (const token of [tokenAAddress, tokenBAddress]) {
      expect(await legacy.isTokenSupported(token)).to.equal(false);
      expect(await legacy.whitelistedTokens(token)).to.equal(false);
    }
  });

  it("owner can change the actual whitelist and revoke entries", async function () {
    const { legacy, tokenAAddress } = await loadFixture(fixture);
    await expect(legacy.whitelistToken(tokenAAddress, true))
      .to.emit(legacy, "TokenWhitelisted").withArgs(tokenAAddress, true);
    expect(await legacy.whitelistedTokens(tokenAAddress)).to.equal(true);
    await expect(legacy.whitelistToken(tokenAAddress, false))
      .to.emit(legacy, "TokenWhitelisted").withArgs(tokenAAddress, false);
    expect(await legacy.whitelistedTokens(tokenAAddress)).to.equal(false);
    await expect(legacy.whitelistToken(ethers.ZeroAddress, true)).to.be.revertedWith("Invalid token address");
  });

  it("non-owner cannot change whitelist or risk parameters", async function () {
    const { legacy, other, tokenAAddress } = await loadFixture(fixture);
    const stranger = legacy.connect(other);
    await expect(stranger.getFunction("whitelistToken")(tokenAAddress, true)).to.be.revertedWith("Ownable: caller is not the owner");
    await expect(stranger.getFunction("setMinProfitBps")(50n)).to.be.revertedWith("Ownable: caller is not the owner");
    await expect(stranger.getFunction("setMaxSlippageBps")(50n)).to.be.revertedWith("Ownable: caller is not the owner");
    await expect(stranger.getFunction("setDeadlineExtension")(60n)).to.be.revertedWith("Ownable: caller is not the owner");
  });

  it("documents that whitelisting does not enable supported-token routing (legacy blocker)", async function () {
    const { legacy, tokenAAddress, tokenBAddress } = await loadFixture(fixture);
    await (await legacy.whitelistToken(tokenAAddress, true)).wait();
    await (await legacy.whitelistToken(tokenBAddress, true)).wait();
    expect(await legacy.whitelistedTokens(tokenAAddress)).to.equal(true);
    expect(await legacy.whitelistedTokens(tokenBAddress)).to.equal(true);
    expect(await legacy.isTokenSupported(tokenAAddress)).to.equal(false);
    expect(await legacy.isTokenSupported(tokenBAddress)).to.equal(false);
    await expect(legacy.getOptimalPath(tokenAAddress, tokenBAddress)).to.be.revertedWith("Token in not supported");
  });

  it("enforces exposed setter bounds and records updates", async function () {
    const { legacy } = await loadFixture(fixture);
    await expect(legacy.setMinProfitBps(49n)).to.be.revertedWith("Min profit too low");
    await expect(legacy.setMinProfitBps(75n)).to.emit(legacy, "MinProfitUpdated").withArgs(50n, 75n);
    expect(await legacy.minProfitBps()).to.equal(75n);
    await expect(legacy.setMaxSlippageBps(1001n)).to.be.revertedWith("Max slippage too high");
    await expect(legacy.setMaxSlippageBps(200n)).to.emit(legacy, "MaxSlippageUpdated").withArgs(100n, 200n);
    expect(await legacy.maxSlippageBps()).to.equal(200n);
    await expect(legacy.setDeadlineExtension(3601n)).to.be.revertedWith("Extension too long");
    await expect(legacy.setDeadlineExtension(60n)).to.emit(legacy, "DeadlineExtensionUpdated").withArgs(300n, 60n);
    expect(await legacy.deadlineExtension()).to.equal(60n);
  });

  it("owner recovery transfers the full retained local mock-token balance", async function () {
    const { legacy, owner, tokenA, tokenB, tokenAAddress, tokenBAddress } = await loadFixture(fixture);
    const addr = await legacy.getAddress();
    await (await tokenA.mint(addr, 123n)).wait();
    // tokenB balance is zero; no transfer should be recorded for it.
    await expect(legacy.recoverStuckTokens([tokenAAddress, tokenBAddress], owner.address))
      .to.emit(legacy, "EmergencyWithdrawal").withArgs(tokenAAddress, owner.address, 123n);
    expect(await tokenA.balanceOf(addr)).to.equal(0n);
    expect(await tokenA.balanceOf(owner.address)).to.equal(123n);
    expect(await tokenB.balanceOf(owner.address)).to.equal(0n);
  });

  it("recovery rejects a non-owner, zero token and zero recipient", async function () {
    const { legacy, owner, other, tokenA, tokenAAddress } = await loadFixture(fixture);
    const addr = await legacy.getAddress();
    await (await tokenA.mint(addr, 123n)).wait();
    await expect(legacy.connect(other).getFunction("recoverStuckTokens")([tokenAAddress], other.address))
      .to.be.revertedWith("Ownable: caller is not the owner");
    await expect(legacy.recoverStuckTokens([tokenAAddress], ethers.ZeroAddress))
      .to.be.revertedWith("Invalid recipient");
    await expect(legacy.recoverStuckTokens([ethers.ZeroAddress], owner.address))
      .to.be.revertedWith("Invalid token");
    expect(await tokenA.balanceOf(addr)).to.equal(123n);
    expect(await tokenA.balanceOf(other.address)).to.equal(0n);
  });

  it("paused callback is refused; an unrelated ordinary caller is refused", async function () {
    const { legacy, other } = await loadFixture(fixture);
    // No protocol is contacted, and no actual flash loan is requested.
    await (await legacy.pause()).wait();
    await expect(legacy.connect(other).getFunction("uniswapV3FlashCallback")(0n, 0n, "0x"))
      .to.be.revertedWith("Pausable: paused");
    await (await legacy.unpause()).wait();
    // This is a narrow negative check; not a callback authentication proof.
    await expect(legacy.connect(other).getFunction("uniswapV3FlashCallback")(0n, 0n, "0x")).to.be.reverted;
  });

  it("documents absent historical Aave, token-management and path ABI members", async function () {
    const { legacy } = await loadFixture(fixture);
    for (const missing of [
      "POOL", "addSupportedToken", "removeSupportedToken", "withdrawToken",
      "_findOptimalV3Path", "executeOperation", "executeFlashLoan", "initFlash"
    ]) {
      expect(legacy.interface.hasFunction(missing), missing).to.equal(false);
    }
    expect(legacy.interface.hasFunction("uniswapV3FlashCallback")).to.equal(true);
    expect(legacy.interface.hasFunction("getOptimalPath")).to.equal(true);
    expect(legacy.interface.hasFunction("recoverStuckTokens")).to.equal(true);
  });

  it("documents unauthenticated historical recorder entries (legacy blocker)", async function () {
    const { legacy, other, tokenAAddress, tokenBAddress } = await loadFixture(fixture);
    const recorder = await ethers.getContractAt("TradeRecorder", await legacy.tradeRecorder(), other);
    // These are fictional, zero-value observations on the ephemeral test ledger.
    // An accepted record is NOT proof of an actual trade.
    const tx = await recorder.recordTrade(tokenAAddress, tokenBAddress, 0n, 0n, 0n,
      "Synthetic", "Synthetic", 0n, 0n, 0n, 0n, 0n);
    const receipt = await tx.wait();
    expect(await recorder.getTotalTrades()).to.equal(1n);
    const record = await recorder.getTrade(0n);
    expect(record.executor).to.equal(other.address);
    expect(record.transactionHash).not.to.equal(receipt!.hash);
    expect(record.blockNumber).to.equal(BigInt(receipt!.blockNumber));
  });
});

import { expect } from "chai";
import { ethers } from "hardhat";
import { loadFixture } from "@nomicfoundation/hardhat-network-helpers";

// This fixture uses an empty Hardhat chain and synthetic address-local mock
// bytecode. It does not inspect or change live/forked Base protocol state.
describe("Fixed Base adapter allowance boundary (synthetic non-fork)", function () {
  async function fixture() {
    const [owner]=await ethers.getSigners();
    const usdc="0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913";
    const weth="0x4200000000000000000000000000000000000006";
    const router="0x2626664c2603336E57B271c5C0b26F421741e481";
    expect((await ethers.provider.getNetwork()).chainId).to.equal(31337n);
    for(const address of [usdc,weth,router]) expect(await ethers.provider.getCode(address)).to.equal("0x");
    const seed=await (await ethers.getContractFactory("ResearchSettlementToken")).deploy("Mock","MOCK");
    const ordinary=await (await ethers.getContractFactory("ResearchToken")).deploy("Mock","MOCK");
    const fake=await (await ethers.getContractFactory("ResearchV3Router")).deploy();
    await ethers.provider.send("hardhat_setCode",[usdc,await ethers.provider.getCode(await seed.getAddress())]);
    await ethers.provider.send("hardhat_setCode",[weth,await ethers.provider.getCode(await ordinary.getAddress())]);
    await ethers.provider.send("hardhat_setCode",[router,await ethers.provider.getCode(await fake.getAddress())]);
    const input=await ethers.getContractAt("ResearchSettlementToken",usdc);
    const output=await ethers.getContractAt("ResearchToken",weth);
    const adapter=await (await ethers.getContractFactory("LocalBaseUniswapAdapter")).deploy();
    const address=await adapter.getAddress();
    await input.mint(owner.address,100);
    await output.mint(router,100);
    await input.approve(address,100);
    return {owner,usdc,weth,router,input,output,adapter,address};
  }
  it("clears router and caller allowances on ordinary exact settlement",async()=>{
    const f=await loadFixture(fixture);
    await f.adapter.swap(f.usdc,f.weth,100,100,f.owner.address);
    expect(await f.input.balanceOf(f.address)).to.equal(0);
    expect(await f.output.balanceOf(f.owner.address)).to.equal(100);
    expect(await f.input.allowance(f.owner.address,f.address)).to.equal(0);
    expect(await f.input.allowance(f.address,f.router)).to.equal(0);
  });
  it("rejects a router allowance falsely reported cleared by nonstandard token",async()=>{
    const f=await loadFixture(fixture);
    await f.input.setStickyApproval(f.address,f.router);
    await expect(f.adapter.swap(f.usdc,f.weth,100,100,f.owner.address)).to.be.revertedWith("Router allowance remains");
    expect(await f.input.balanceOf(f.owner.address)).to.equal(100);
    expect(await f.output.balanceOf(f.owner.address)).to.equal(0);
    expect(await f.input.allowance(f.address,f.router)).to.equal(0);
  });
});

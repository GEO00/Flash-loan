import { expect } from "chai";
import { ethers } from "hardhat";
import { loadFixture } from "@nomicfoundation/hardhat-network-helpers";

describe("Local flash loan settlement experiment", function () {
  async function makeFixture(adversarial=false) {
    const [owner, other]=await ethers.getSigners();
    const tokenFactory=await ethers.getContractFactory("ResearchToken");
    const asset=adversarial
      ? await (await ethers.getContractFactory("ResearchSettlementToken")).deploy("ResearchAsset","RA")
      : await tokenFactory.deploy("ResearchAsset","RA");
    const intermediate=await tokenFactory.deploy("ResearchIntermediate","RI");
    const pool=await (await ethers.getContractFactory("ResearchPool")).deploy();
    const adapterFactory=await ethers.getContractFactory("ResearchAdapter");
    const a=await adapterFactory.deploy(2,1);
    const b=await adapterFactory.deploy(55,100);
    const arb=await (await ethers.getContractFactory("LocalFlashArbitrage")).deploy(await pool.getAddress(), await asset.getAddress(), await intermediate.getAddress(), await a.getAddress(), await b.getAddress());
    const arbAddress=await arb.getAddress(), poolAddress=await pool.getAddress(), aAddress=await a.getAddress(), bAddress=await b.getAddress();
    await asset.mint(poolAddress,100_000);
    await asset.mint(bAddress,100_000);
    await intermediate.mint(aAddress,100_000);
    await intermediate.mint(bAddress,100_000);
    await asset.mint(aAddress,100_000);
    await asset.mint(arbAddress,17);
    await intermediate.mint(arbAddress,13);
    const request={amount:1000n,minIntermediate:1900n,minReturn:1070n,maxPremium:5n,minProfit:60n,deadline:BigInt((await ethers.provider.getBlock("latest"))!.timestamp+120),reverse:false};
    return { owner,other,asset,intermediate,pool,a,b,arb,arbAddress,poolAddress,aAddress,bAddress,request };
  }
  async function fixture(){return makeFixture(false);}
  async function adversarialFixture(){
    const f=await makeFixture(true);
    const asset=await ethers.getContractAt("ResearchSettlementToken",await f.asset.getAddress());
    return {...f,asset};
  }
  it("repays principal and premium, pays only realized token profit, preserves prior balances and clears approvals",async()=>{
    const f=await loadFixture(fixture);
    await expect(f.arb.execute(f.request)).to.emit(f.arb,"Settled").withArgs(f.owner.address,1000,5,95,false);
    expect(await f.asset.balanceOf(f.poolAddress)).to.equal(100005);
    expect(await f.asset.balanceOf(f.owner.address)).to.equal(95);
    expect(await f.asset.balanceOf(f.arbAddress)).to.equal(17);
    expect(await f.intermediate.balanceOf(f.arbAddress)).to.equal(13);
    expect(await f.asset.allowance(f.arbAddress,f.poolAddress)).to.equal(0);
    expect(await f.asset.allowance(f.arbAddress,f.aAddress)).to.equal(0);
    expect(await f.intermediate.allowance(f.arbAddress,f.bAddress)).to.equal(0);
  });
  it("reverts the entire round trip when realized profit falls below threshold",async()=>{
    const f=await loadFixture(fixture);
    await f.b.setRate(52,100);
    const before=await f.asset.balanceOf(f.poolAddress);
    await expect(f.arb.execute({...f.request,minReturn:1040n,minProfit:40n})).to.be.revertedWith("Insufficient net token profit");
    expect(await f.asset.balanceOf(f.poolAddress)).to.equal(before);
  });
  it("rejects arbitrary callbacks and unauthorized execution",async()=>{
    const f=await loadFixture(fixture);
    await expect(f.arb.connect(f.other).execute(f.request)).to.be.revertedWith("Ownable: caller is not the owner");
    await expect(f.arb.executeOperation(await f.asset.getAddress(),1000,5,f.other.address,"0x")).to.be.revertedWith("Untrusted callback");
  });
  it("rejects changed premium, expired requests, and pause",async()=>{
    const f=await loadFixture(fixture);
    await f.pool.setFee(100);
    await expect(f.arb.execute(f.request)).to.be.revertedWith("Terms changed");
    await expect(f.arb.execute({...f.request,deadline:1n})).to.be.revertedWith("Invalid deadline");
    await f.arb.pause();
    await expect(f.arb.execute(f.request)).to.be.revertedWith("Pausable: paused");
  });
  it("reverts slippage, dishonest adapter and missing repayment atomically",async()=>{
    const f=await loadFixture(fixture);
    await expect(f.arb.execute({...f.request,minIntermediate:2100n})).to.be.revertedWith("Slippage");
    await f.a.setLie(true);
    await expect(f.arb.execute(f.request)).to.be.revertedWith("Output mismatch");
    await f.a.setLie(false);
    await f.pool.setSkipRepayment(true);
    await expect(f.arb.execute(f.request)).to.be.revertedWith("Repayment balance mismatch");
    expect(await f.asset.balanceOf(f.poolAddress)).to.equal(100000);
    expect(await f.asset.balanceOf(f.arbAddress)).to.equal(17);
  });
  it("supports the reversed fixed-adapter round trip without spending retained tokens",async()=>{
    const f=await loadFixture(fixture);
    await expect(f.arb.execute({...f.request,reverse:true,minIntermediate:500n})).to.emit(f.arb,"Settled").withArgs(f.owner.address,1000,5,95,true);
    expect(await f.asset.balanceOf(f.arbAddress)).to.equal(17);
    expect(await f.intermediate.balanceOf(f.arbAddress)).to.equal(13);
  });
  it("refuses a second callback in the same loan and rolls all balances back",async()=>{
    const f=await loadFixture(fixture);
    await f.pool.setRepeatCallback(true);
    await expect(f.arb.execute(f.request)).to.be.revertedWith("Untrusted callback");
    expect(await f.asset.balanceOf(f.poolAddress)).to.equal(100000);
    expect(await f.asset.balanceOf(f.arbAddress)).to.equal(17);
  });
  it("recovery is owner-only and only while paused",async()=>{
    const f=await loadFixture(fixture);
    await expect(f.arb.recover(await f.asset.getAddress(),f.owner.address)).to.be.revertedWith("Pausable: not paused");
    await f.arb.pause();
    await expect(f.arb.connect(f.other).recover(await f.asset.getAddress(),f.other.address)).to.be.revertedWith("Ownable: caller is not the owner");
    await f.arb.recover(await f.asset.getAddress(),f.owner.address);
    expect(await f.asset.balanceOf(f.owner.address)).to.equal(17);
  });
  for (const fault of [1,2]) {
    it(`rejects dishonest profit payout (fault ${fault}), rolling retained balances and lender repayment back`,async()=>{
      const f=await loadFixture(adversarialFixture);
      await f.asset.mint(f.owner.address,29);
      await f.asset.setPayoutFault(f.arbAddress,f.owner.address,fault);
      await expect(f.arb.execute(f.request)).to.be.revertedWith("Profit payout mismatch");
      expect(await f.asset.balanceOf(f.owner.address)).to.equal(29);
      expect(await f.asset.balanceOf(f.poolAddress)).to.equal(100000);
      expect(await f.asset.balanceOf(f.arbAddress)).to.equal(17);
      expect(await f.intermediate.balanceOf(f.arbAddress)).to.equal(13);
      expect(await f.asset.allowance(f.arbAddress,f.poolAddress)).to.equal(0);
    });
  }
  it("rejects dishonest swap allowance cleanup before continuing to repayment",async()=>{
    const f=await loadFixture(adversarialFixture);
    await f.asset.setStickyApproval(f.arbAddress,f.aAddress);
    await expect(f.arb.execute(f.request)).to.be.revertedWith("Swap allowance remains");
    expect(await f.asset.allowance(f.arbAddress,f.aAddress)).to.equal(0);
    expect(await f.asset.balanceOf(f.poolAddress)).to.equal(100000);
    expect(await f.asset.balanceOf(f.arbAddress)).to.equal(17);
    expect(await f.intermediate.balanceOf(f.arbAddress)).to.equal(13);
  });

});

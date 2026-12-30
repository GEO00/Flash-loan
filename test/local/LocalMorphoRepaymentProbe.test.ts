import { expect } from "chai";
import { ethers } from "hardhat";
import { loadFixture } from "@nomicfoundation/hardhat-network-helpers";

// Local non-forked synthetic bytecode at the fixed documented addresses.
// This suite does NOT test an actual deployed Morpho contract, real liquidity,
// fees on Base or a trading route. It resets only the disposable Hardhat EVM.
describe("Local Morpho zero-fee repayment probe (synthetic non-fork)",function(){
  const MORPHO="0xBBBBBbbBBb9cC5e90e3b3Af64bdAF62C37EEFFCb";
  const USDC="0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913";
  const AMOUNT=1_000_000n;
  const BASE_BALANCE=10_000_000n;
  const RETAINED=17n;
  const OWNER=29n;
  const Fault={
    None:0,MissingCallback:1,WrongCallbackAmount:2,WrongCallbackData:3,ForeignCallback:4,
    RepeatCallback:5,ReplayPrevious:6,ShortLoan:7,ExtraLoan:8,SkipRepayment:9,
    PartialRepayment:10,ExtraFee:11,ReenterRun:12
  } as const;

  let localResetAllowed=false;
  before(async()=>{
    expect((await ethers.provider.getNetwork()).chainId).to.equal(31337n);
    const metadata=await ethers.provider.send("hardhat_metadata",[]);
    expect(metadata.forkedNetwork).to.equal(undefined);
    localResetAllowed=true;
    await ethers.provider.send("hardhat_reset",[]);
  });
  after(async()=>{if(localResetAllowed)await ethers.provider.send("hardhat_reset",[]);});

  async function install(name:string,address:string){
    expect(await ethers.provider.getCode(address)).to.equal("0x");
    const seed=await (await ethers.getContractFactory(name)).deploy();
    await seed.waitForDeployment();
    await ethers.provider.send("hardhat_setCode",[address,await ethers.provider.getCode(await seed.getAddress())]);
  }

  async function fixture(){
    const [owner,other]=await ethers.getSigners();
    await install("LocalPairFixtureToken",USDC);
    await install("LocalMorphoLenderFixture",MORPHO);
    const asset=await ethers.getContractAt("LocalPairFixtureToken",USDC);
    const lender=await ethers.getContractAt("LocalMorphoLenderFixture",MORPHO);
    await asset.setPrecision(6);
    const probeFactory=await ethers.getContractFactory("LocalMorphoRepaymentProbe");
    const probe=await probeFactory.deploy(),address=await probe.getAddress();
    const relay=await (await ethers.getContractFactory("LocalMorphoForeignCallbackFixture")).deploy();
    await lender.setForeignCaller(await relay.getAddress());
    await asset.mint(MORPHO,BASE_BALANCE);
    await asset.mint(address,RETAINED);
    await asset.mint(owner.address,OWNER);
    return {owner,other,asset,lender,probe,probeFactory,address};
  }
  type F=Awaited<ReturnType<typeof fixture>>;
  function payload(f:F,nonce:bigint,amount=AMOUNT){
    return ethers.AbiCoder.defaultAbiCoder().encode(["address","address","uint256","uint256"],[f.address,USDC,amount,nonce]);
  }
  async function unchanged(f:F,nonce=0n){
    expect(await f.asset.balanceOf(MORPHO)).to.equal(BASE_BALANCE);
    expect(await f.asset.balanceOf(f.address)).to.equal(RETAINED);
    expect(await f.asset.balanceOf(f.owner.address)).to.equal(OWNER);
    expect(await f.asset.allowance(f.address,MORPHO)).to.equal(0);
    expect(await f.probe.nonce()).to.equal(nonce);
  }

  it("repays exactly principal, no owner funding/fee or retained balance loss; successful requests bind distinct nonces",async()=>{
    const f=await loadFixture(fixture);
    expect(await f.probe.MORPHO()).to.equal(MORPHO);
    expect(await f.probe.USDC()).to.equal(USDC);
    expect(await f.probe.lenderCodeHash()).to.equal(ethers.keccak256(await ethers.provider.getCode(MORPHO)));
    expect(await f.probe.assetCodeHash()).to.equal(ethers.keccak256(await ethers.provider.getCode(USDC)));
    await expect(f.probe.run(AMOUNT)).to.emit(f.probe,"RepaymentObserved")
      .withArgs(AMOUNT,0,1,ethers.keccak256(payload(f,1n)));
    await unchanged(f,1n);
    expect(await f.lender.lastPayload()).to.equal(payload(f,1n));
    await expect(f.probe.run(AMOUNT)).to.emit(f.probe,"RepaymentObserved")
      .withArgs(AMOUNT,0,2,ethers.keccak256(payload(f,2n)));
    await unchanged(f,2n);
    expect(await f.lender.lastPayload()).to.equal(payload(f,2n));
  });
  it("rejects non-owner requests, unsolicited foreign calls and idle calls even from the fixed lender",async()=>{
    const f=await loadFixture(fixture);
    await expect(f.probe.connect(f.other).run(AMOUNT)).to.be.revertedWith("Ownable: caller is not the owner");
    await expect(f.probe.onMorphoFlashLoan(AMOUNT,payload(f,1n))).to.be.revertedWith("Untrusted callback");
    await expect(f.lender.invokeCallback(f.address,AMOUNT,payload(f,1n))).to.be.revertedWith("Untrusted callback");
    await unchanged(f);
  });
  it("rejects mismatched amount/data, missing or foreign callback and atomic nonce/balance changes",async()=>{
    const f=await loadFixture(fixture);
    for(const [fault,reason] of [
      [Fault.WrongCallbackAmount,"Unexpected loan terms"],
      [Fault.WrongCallbackData,"Unexpected loan terms"],
      [Fault.MissingCallback,"Missing callback"],
      [Fault.ForeignCallback,"Untrusted callback"]
    ] as const){
      await f.lender.setFault(fault);
      await expect(f.probe.run(AMOUNT)).to.be.revertedWith(reason);
      await unchanged(f);
    }
  });
  it("rejects duplicate and previously settled callbacks; repeated valid loans remain possible",async()=>{
    const f=await loadFixture(fixture);await f.probe.run(AMOUNT);await unchanged(f,1n);
    await f.lender.setFault(Fault.RepeatCallback);
    await expect(f.probe.run(AMOUNT)).to.be.revertedWith("Untrusted callback");await unchanged(f,1n);
    await f.lender.setFault(Fault.ReplayPrevious);
    await expect(f.probe.run(AMOUNT)).to.be.revertedWith("Unexpected loan terms");await unchanged(f,1n);
    expect(await f.lender.lastPayload()).to.equal(payload(f,1n));
    // The fixed lender cannot replay the same authenticated-looking data once idle.
    await expect(f.lender.invokeCallback(f.address,AMOUNT,payload(f,1n))).to.be.revertedWith("Untrusted callback");
    await f.lender.setFault(Fault.None);
    await f.probe.run(AMOUNT);await unchanged(f,2n);
  });
  it("rejects short/extra delivery, missing/partial repayment and an attempted nonzero fee",async()=>{
    const f=await loadFixture(fixture);
    for(const [fault,reason] of [
      [Fault.ShortLoan,"Borrowed balance mismatch"],
      [Fault.ExtraLoan,"Borrowed balance mismatch"],
      [Fault.SkipRepayment,"Exact repayment balance mismatch"],
      [Fault.PartialRepayment,"Exact repayment balance mismatch"],
      [Fault.ExtraFee,"ERC20: insufficient allowance"]
    ] as const){
      await f.lender.setFault(fault);
      await expect(f.probe.run(AMOUNT)).to.be.revertedWith(reason);
      await unchanged(f);
    }
  });
  it("rejects transfer-tax-like nonstandard behavior and a falsely retained lender allowance",async()=>{
    const f=await loadFixture(fixture);
    await f.asset.setPayoutFault(MORPHO,f.address,1);
    await expect(f.probe.run(AMOUNT)).to.be.revertedWith("Borrowed balance mismatch");await unchanged(f);
    await f.asset.setPayoutFault(f.address,MORPHO,2);
    await expect(f.probe.run(AMOUNT)).to.be.revertedWith("Exact repayment balance mismatch");await unchanged(f);
    await f.asset.setPayoutFault(ethers.ZeroAddress,ethers.ZeroAddress,0);
    await f.asset.setStickyApproval(f.address,MORPHO);
    await expect(f.probe.run(AMOUNT)).to.be.revertedWith("Repayment allowance remains");await unchanged(f);
    await f.asset.setStickyApproval(ethers.ZeroAddress,ethers.ZeroAddress);
    await f.probe.run(AMOUNT);await unchanged(f,1n);
  });
  it("single run guard blocks recursive owner-authorized run via a hostile fixed-address lender fixture",async()=>{
    const f=await loadFixture(fixture);
    // Fixture-only: make lender contract the owner so onlyOwner itself is
    // not the reason the recursive attempt fails.
    await f.probe.transferOwnership(MORPHO);
    await f.lender.setFault(Fault.ReenterRun);
    await expect(f.lender.runProbe(f.address,AMOUNT)).to.be.revertedWith("ReentrancyGuard: reentrant call");
    await unchanged(f);
  });
  it("rejects missing deployment code, wrong precision, and later changed runtime bytes",async()=>{
    const f=await loadFixture(fixture);
    await f.asset.setPrecision(18);
    await expect(f.probeFactory.deploy()).to.be.revertedWith("Asset precision mismatch");
    await expect(f.probe.run(AMOUNT)).to.be.revertedWith("Asset precision mismatch");
    await f.asset.setPrecision(6);
    await ethers.provider.send("hardhat_setCode",[MORPHO,"0x"]);
    await expect(f.probeFactory.deploy()).to.be.revertedWith("Missing Base contract");
    await expect(f.probe.run(AMOUNT)).to.be.revertedWith("Runtime code changed");
    await ethers.provider.send("hardhat_setCode",[MORPHO,"0x00"]);
    await expect(f.probe.run(AMOUNT)).to.be.revertedWith("Runtime code changed");
    expect(await f.probe.nonce()).to.equal(0);
  });
  it("rejects zero, oversized or insufficient fixed-unit lender principal without entering callback",async()=>{
    const f=await loadFixture(fixture);
    await expect(f.probe.run(0)).to.be.revertedWith("Invalid probe");
    await expect(f.probe.run((await f.probe.MAX_PRINCIPAL())+1n)).to.be.revertedWith("Invalid probe");
    await expect(f.probe.run(BASE_BALANCE+1n)).to.be.revertedWith("Insufficient lender balance");
    await unchanged(f);
  });
});

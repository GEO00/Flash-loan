import { expect } from "chai";
import { ethers, network } from "hardhat";
import { loadFixture } from "@nomicfoundation/hardhat-network-helpers";

// Empty local Hardhat chain only. The fixtures place synthetic bytecode at
// published addresses to exercise immutable binding and accounting guards;
// they do not call a live protocol or establish any real trading behavior.
const USDC="0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913";
const WETH="0x4200000000000000000000000000000000000006";
const CBBTC="0xcbB7C0000aB88B473b1f5aFd9ef808440eed33Bf";
const EURC="0x60a3E35Cc302bFA44Cb288Bc5a4F316Fdb1adb42";
const USDBC="0xd9aAEc86B65D86f6A7B5B1b0c42FFA531710b6CA";
const FACTORY="0xc35DADB65012eC5796536bD9864eD8773aBc74C4";
const ROUTER="0xFB7eF66a7e61224DD6FcD0D7d9C3be5C8B049b9f";
const INIT_HASH="0xe34f199b19b2b4f47f68442619d555527d244f78a3297ea89325f843f87b8b54";
const FEES=[100,500,3000,10000];
function poolFor(other:string,fee:number) {
  const sorted=[USDC,other].sort((a,b)=>a.toLowerCase().localeCompare(b.toLowerCase()));
  const salt=ethers.keccak256(ethers.AbiCoder.defaultAbiCoder().encode(
    ["address","address","uint24"],[...sorted,fee]
  ));
  return ethers.getCreate2Address(FACTORY,salt,INIT_HASH);
}
async function setEmptyCode(address:string,code:string) {
  expect(await ethers.provider.getCode(address)).to.equal("0x");
  await ethers.provider.send("hardhat_setCode",[address,code]);
}
describe("Sushi fixed Base local-only adapter (synthetic non-fork)",function() {
  // Other local suites place mock bytecode at some of these same addresses.
  // Reset only the explicitly non-forked in-process Hardhat chain, once per
  // suite. Never reset any connected node or externally forked network.
  let localReset=false;
  before(async()=>{
    expect(network.name).to.equal("hardhat");
    expect((await ethers.provider.getNetwork()).chainId).to.equal(31337n);
    expect((network.config as {forking?:unknown}).forking).to.equal(undefined);
    await network.provider.send("hardhat_reset");
    localReset=true;
  });
  after(async()=>{
    if(localReset) await network.provider.send("hardhat_reset");
  });
  async function fixture() {
    const [owner,other]=await ethers.getSigners();
    expect((await ethers.provider.getNetwork()).chainId).to.equal(31337n);
    const tokenSeed=await (await ethers.getContractFactory("ResearchSettlementToken")).deploy("Synthetic","SYN");
    const routerSeed=await (await ethers.getContractFactory("ResearchSushiRouter")).deploy();
    const factorySeed=await (await ethers.getContractFactory("ResearchSushiFactory")).deploy();
    const poolSeed=await (await ethers.getContractFactory("ResearchSushiPool")).deploy();
    const tokenCode=await ethers.provider.getCode(await tokenSeed.getAddress());
    const poolCode=await ethers.provider.getCode(await poolSeed.getAddress());
    await setEmptyCode(USDC,tokenCode);
    await setEmptyCode(WETH,tokenCode);
    await setEmptyCode(FACTORY,await ethers.provider.getCode(await factorySeed.getAddress()));
    await setEmptyCode(ROUTER,await ethers.provider.getCode(await routerSeed.getAddress()));
    const pool=poolFor(WETH,500);
    // Independent known deterministic address from the read-only test adapter.
    expect(pool.toLowerCase()).to.equal("0x57713f7716e0b0f65ec116912f834e49805480d2");
    await setEmptyCode(pool,poolCode);
    const factory=await ethers.getContractAt("ResearchSushiFactory",FACTORY);
    const router=await ethers.getContractAt("ResearchSushiRouter",ROUTER);
    await factory.setPool(USDC,WETH,500,pool);
    await router.configure(FACTORY,WETH,500);
    const input=await ethers.getContractAt("ResearchSettlementToken",USDC);
    const out=await ethers.getContractAt("ResearchSettlementToken",WETH);
    const Adapter=await ethers.getContractFactory("LocalBaseSushiAdapter");
    const adapter=await Adapter.deploy(WETH,500,pool);
    const adapterAddress=await adapter.getAddress();
    await input.mint(owner.address,1000);
    await out.mint(owner.address,1000);
    await input.mint(adapterAddress,7);
    await out.mint(adapterAddress,11);
    await input.mint(ROUTER,4000);
    await out.mint(ROUTER,4000);
    return {owner,other,tokenCode,poolCode,pool,factory,router,input,out,Adapter,adapter,adapterAddress};
  }
  async function baseline(f:Awaited<ReturnType<typeof fixture>>) {
    return {
      callerInput:await f.input.balanceOf(f.owner.address),callerOut:await f.out.balanceOf(f.owner.address),
      heldInput:await f.input.balanceOf(f.adapterAddress),heldOut:await f.out.balanceOf(f.adapterAddress),
      routerInput:await f.input.balanceOf(ROUTER),routerOut:await f.out.balanceOf(ROUTER),
      callerApproval:await f.input.allowance(f.owner.address,f.adapterAddress),
      routerApproval:await f.input.allowance(f.adapterAddress,ROUTER)
    };
  }
  async function forward(f:Awaited<ReturnType<typeof fixture>>,minOut=100) {
    return f.adapter.swap(USDC,WETH,100,minOut,f.owner.address);
  }
  it("matches immutable registry, settles both directions exactly, retains balances and clears approvals",async()=>{
    const f=await loadFixture(fixture);
    expect(await f.adapter.poolAddress()).to.equal(f.pool);
    expect(await f.adapter.intermediate()).to.equal(WETH);
    expect(await f.adapter.fee()).to.equal(500);
    expect(await f.adapter.FACTORY()).to.equal(FACTORY);
    expect(await f.adapter.ROUTER()).to.equal(ROUTER);
    await f.input.approve(f.adapterAddress,100);
    await forward(f);
    expect(await f.input.balanceOf(f.owner.address)).to.equal(900);
    expect(await f.out.balanceOf(f.owner.address)).to.equal(1100);
    expect(await f.input.balanceOf(f.adapterAddress)).to.equal(7);
    expect(await f.out.balanceOf(f.adapterAddress)).to.equal(11);
    expect(await f.input.allowance(f.owner.address,f.adapterAddress)).to.equal(0);
    expect(await f.input.allowance(f.adapterAddress,ROUTER)).to.equal(0);
    await f.out.approve(f.adapterAddress,100);
    await f.adapter.swap(WETH,USDC,100,100,f.owner.address);
    expect(await f.input.balanceOf(f.owner.address)).to.equal(1000);
    expect(await f.out.balanceOf(f.owner.address)).to.equal(1000);
    expect(await f.input.balanceOf(f.adapterAddress)).to.equal(7);
    expect(await f.out.balanceOf(f.adapterAddress)).to.equal(11);
    expect(await f.out.allowance(f.owner.address,f.adapterAddress)).to.equal(0);
    expect(await f.out.allowance(f.adapterAddress,ROUTER)).to.equal(0);
  });
  it("admits the four allowlisted intermediate assets and four standard immutable tiers only",async()=>{
    const f=await loadFixture(fixture);
    for(const token of [WETH,CBBTC,EURC,USDBC]) {
      if(token!==WETH) await setEmptyCode(token,f.tokenCode);
      for(const fee of FEES) {
        if(token===WETH && fee===500) continue;
        const expected=poolFor(token,fee);
        await setEmptyCode(expected,f.poolCode);
        await f.factory.setPool(USDC,token,fee,expected);
        const adapter=await f.Adapter.deploy(token,fee,expected);
        expect(await adapter.fee()).to.equal(fee);
        expect(await adapter.intermediate()).to.equal(token);
        expect(await adapter.poolAddress()).to.equal(expected);
      }
    }
    await expect(f.Adapter.deploy(USDC,500,f.pool)).to.be.revertedWith("Unsupported pair");
    await expect(f.Adapter.deploy(f.other.address,500,f.pool)).to.be.revertedWith("Unsupported pair");
    await expect(f.Adapter.deploy(WETH,20000,f.pool)).to.be.revertedWith("Unsupported fee");
  });
  it("rejects missing pool, wrong expected address, and registry result incompatible with CREATE2",async()=>{
    const f=await loadFixture(fixture);
    await expect(f.Adapter.deploy(WETH,500,ethers.ZeroAddress)).to.be.revertedWith("Pool registration mismatch");
    await expect(f.Adapter.deploy(WETH,500,f.other.address)).to.be.revertedWith("Pool registration mismatch");
    await expect(f.Adapter.deploy(WETH,3000,f.pool)).to.be.revertedWith("Pool registration mismatch");
    await f.factory.setPool(USDC,WETH,500,FACTORY);
    await expect(f.Adapter.deploy(WETH,500,FACTORY)).to.be.revertedWith("Pool registration mismatch");
  });
  it("rejects wrong router factory/WETH binding and checks changed binding/registration before swap",async()=>{
    const f=await loadFixture(fixture);
    await f.router.configure(f.other.address,WETH,500);
    await expect(f.Adapter.deploy(WETH,500,f.pool)).to.be.revertedWith("Router binding mismatch");
    await f.input.approve(f.adapterAddress,100);
    const before=await baseline(f);
    await expect(forward(f)).to.be.revertedWith("Router binding mismatch");
    expect(await baseline(f)).to.deep.equal(before);
    await f.router.configure(FACTORY,f.other.address,500);
    await expect(forward(f)).to.be.revertedWith("Router binding mismatch");
    await f.router.configure(FACTORY,WETH,500);
    await f.factory.setPool(USDC,WETH,500,ethers.ZeroAddress);
    await expect(forward(f)).to.be.revertedWith("Pool registration mismatch");
    expect(await baseline(f)).to.deep.equal(before);
  });
  it("denies arbitrary recipient, pair, zero/oversized input, zero floor and inexact caller approval",async()=>{
    const f=await loadFixture(fixture);
    const before=await baseline(f);
    await expect(f.adapter.swap(USDC,WETH,100,100,f.other.address)).to.be.revertedWith("Invalid swap");
    await expect(f.adapter.swap(USDC,USDBC,100,100,f.owner.address)).to.be.revertedWith("Unsupported pair");
    await expect(f.adapter.swap(USDC,WETH,0,1,f.owner.address)).to.be.revertedWith("Invalid swap");
    await expect(f.adapter.swap(USDC,WETH,2n**255n,1,f.owner.address)).to.be.revertedWith("Invalid swap");
    await expect(f.adapter.swap(USDC,WETH,100,0,f.owner.address)).to.be.revertedWith("Invalid swap");
    await expect(forward(f)).to.be.revertedWith("Caller approval must be exact");
    expect(await baseline(f)).to.deep.equal(before);
    await f.input.approve(f.adapterAddress,101);
    await expect(forward(f)).to.be.revertedWith("Caller approval must be exact");
  });
  it("atomically rejects slippage, partial input, dishonest amount, and output sent to adapter",async()=>{
    const f=await loadFixture(fixture);
    await f.input.approve(f.adapterAddress,100);
    const before=await baseline(f);
    await expect(forward(f,101)).to.be.revertedWith("Fixture slippage");
    expect(await baseline(f)).to.deep.equal(before);
    for(const [fault,message] of [[1,"Input not consumed exactly"],[2,"Output mismatch"],[3,"Retained output changed"],[4,"Retained output changed"]] as const) {
      await f.router.setFault(fault);
      await expect(forward(f)).to.be.revertedWith(message);
      expect(await baseline(f)).to.deep.equal(before);
    }
  });
  it("rejects nonstandard input transfer and nonstandard output underpayment",async()=>{
    const f=await loadFixture(fixture);
    await f.input.approve(f.adapterAddress,100);
    const before=await baseline(f);
    // Underpay the adapter; then receive 100 but debit the caller extra.
    for(const fault of [1,2]){
      await f.input.setPayoutFault(f.owner.address,f.adapterAddress,fault);
      await expect(forward(f)).to.be.revertedWith("Input transfer mismatch");
      expect(await baseline(f)).to.deep.equal(before);
    }
    await f.input.setPayoutFault(f.owner.address,f.adapterAddress,0);
    await f.out.setPayoutFault(ROUTER,f.owner.address,1);
    await expect(forward(f)).to.be.revertedWith("Output mismatch");
    expect(await baseline(f)).to.deep.equal(before);
  });
  it("rejects false approval clearance both caller-to-adapter and adapter-to-router",async()=>{
    const f=await loadFixture(fixture);
    await f.input.approve(f.adapterAddress,100);
    const before=await baseline(f);
    await f.input.setStickyApproval(f.owner.address,f.adapterAddress);
    await expect(forward(f)).to.be.revertedWith("Caller allowance remains");
    expect(await baseline(f)).to.deep.equal(before);
    await f.input.setStickyApproval(f.adapterAddress,ROUTER);
    await expect(forward(f)).to.be.revertedWith("Router allowance remains");
    expect(await baseline(f)).to.deep.equal(before);
  });
});

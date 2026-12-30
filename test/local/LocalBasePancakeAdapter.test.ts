import { expect } from "chai";
import { ethers, network } from "hardhat";
import { loadFixture, reset } from "@nomicfoundation/hardhat-network-helpers";

// All addresses are EMPTY local test accounts after a guarded reset.
// No actual Base state is loaded, no external RPC is used, and no signing
// or broadcasting occurs outside the disposable non-forked Hardhat chain.
describe("Local-only fixed PancakeSwap V3 adapter (synthetic settlement)", function () {
  const USDC="0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913";
  const WETH="0x4200000000000000000000000000000000000006";
  const CBBTC="0xcbB7C0000aB88B473b1f5aFd9ef808440eed33Bf";
  const EURC="0x60a3E35Cc302bFA44Cb288Bc5a4F316Fdb1adb42";
  const USDBC="0xd9aAEc86B65D86f6A7B5B1b0c42FFA531710b6CA";
  const FACTORY="0x0BFbCF9fa4f9C56B0F40a671Ad40E0805A091865";
  const ROUTER="0x1b81D678ffb9C0263b24A97847620C99d213eB14";
  let resetAllowed=false;

  before(async function(){
    expect(network.name).to.equal("hardhat");
    expect((await ethers.provider.getNetwork()).chainId).to.equal(31337n);
    const metadata=await ethers.provider.send("hardhat_metadata",[]);
    expect(metadata.forkedNetwork).to.equal(undefined);
    // Isolate address-local fixture code from preceding local suites.
    await reset();
    resetAllowed=true;
  });
  after(async function(){if(resetAllowed)await reset();});

  async function fixture(){
    const [owner,other]=await ethers.getSigners();
    for(const address of [USDC,WETH,CBBTC,EURC,USDBC,FACTORY,ROUTER]) {
      expect(await ethers.provider.getCode(address)).to.equal("0x");
    }
    const tokenSeed=await (await ethers.getContractFactory("ResearchSettlementToken")).deploy("Synthetic Test","MOCK");
    const factorySeed=await (await ethers.getContractFactory("ResearchPancakeFactory")).deploy();
    const routerSeed=await (await ethers.getContractFactory("ResearchPancakeRouter")).deploy(FACTORY);
    const poolFactory=await ethers.getContractFactory("ResearchPancakePool");
    const adapterFactory=await ethers.getContractFactory("LocalBasePancakeAdapter");
    for(const address of [USDC,WETH,CBBTC,EURC,USDBC]){
      await ethers.provider.send("hardhat_setCode",[address,await ethers.provider.getCode(await tokenSeed.getAddress())]);
    }
    await ethers.provider.send("hardhat_setCode",[FACTORY,await ethers.provider.getCode(await factorySeed.getAddress())]);
    await ethers.provider.send("hardhat_setCode",[ROUTER,await ethers.provider.getCode(await routerSeed.getAddress())]);
    const factory=await ethers.getContractAt("ResearchPancakeFactory",FACTORY);
    const router=await ethers.getContractAt("ResearchPancakeRouter",ROUTER);
    const pool=await poolFactory.deploy(FACTORY,USDC,WETH,500);
    const poolAddress=await pool.getAddress();
    await factory.setPool(USDC,WETH,500,poolAddress);
    const adapter=await adapterFactory.deploy(WETH,500,poolAddress);
    const adapterAddress=await adapter.getAddress();
    const input=await ethers.getContractAt("ResearchSettlementToken",USDC);
    const output=await ethers.getContractAt("ResearchSettlementToken",WETH);
    await input.mint(owner.address,200);
    await output.mint(owner.address,40);
    await input.mint(adapterAddress,17);
    await output.mint(adapterAddress,13);
    await input.mint(ROUTER,1000);
    await output.mint(ROUTER,1000);
    await input.approve(adapterAddress,100);
    return {owner,other,factory,router,pool,poolAddress,poolFactory,adapterFactory,adapter,adapterAddress,input,output};
  }

  async function assertRestored(f:Awaited<ReturnType<typeof fixture>>){
    expect(await f.input.balanceOf(f.owner.address)).to.equal(200);
    expect(await f.output.balanceOf(f.owner.address)).to.equal(40);
    expect(await f.input.balanceOf(f.adapterAddress)).to.equal(17);
    expect(await f.output.balanceOf(f.adapterAddress)).to.equal(13);
    expect(await f.input.balanceOf(ROUTER)).to.equal(1000);
    expect(await f.output.balanceOf(ROUTER)).to.equal(1000);
    expect(await f.input.allowance(f.owner.address,f.adapterAddress)).to.equal(100);
    expect(await f.input.allowance(f.adapterAddress,ROUTER)).to.equal(0);
    expect(await f.output.allowance(f.adapterAddress,ROUTER)).to.equal(0);
  }

  it("binds local registered pool, fixed addresses, pair and fee; exact eight-field ABI for both directions",async()=>{
    const f=await loadFixture(fixture);
    expect(await f.adapter.FACTORY()).to.equal(FACTORY);
    expect(await f.adapter.ROUTER()).to.equal(ROUTER);
    expect(await f.adapter.intermediate()).to.equal(WETH);
    expect(await f.adapter.poolAddress()).to.equal(f.poolAddress);
    expect(await f.adapter.fee()).to.equal(500);
    expect(await f.adapter.swap.staticCall(USDC,WETH,100,90,f.owner.address)).to.equal(100);
    const row=await (await f.adapter.swap(USDC,WETH,100,90,f.owner.address)).wait();
    expect(await f.router.lastTokenIn()).to.equal(USDC);
    expect(await f.router.lastTokenOut()).to.equal(WETH);
    expect(await f.router.lastRecipient()).to.equal(f.owner.address);
    expect(await f.router.lastFee()).to.equal(500);
    expect(await f.router.lastDeadline()).to.equal((await ethers.provider.getBlock(row!.blockNumber))!.timestamp);
    expect(await f.router.lastAmount()).to.equal(100);
    expect(await f.router.lastMinOut()).to.equal(90);
    expect(await f.router.lastPriceLimit()).to.equal(0);
    expect(await f.input.balanceOf(f.owner.address)).to.equal(100);
    expect(await f.output.balanceOf(f.owner.address)).to.equal(140);
    expect(await f.input.balanceOf(f.adapterAddress)).to.equal(17);
    expect(await f.output.balanceOf(f.adapterAddress)).to.equal(13);
    expect(await f.input.allowance(f.owner.address,f.adapterAddress)).to.equal(0);
    expect(await f.input.allowance(f.adapterAddress,ROUTER)).to.equal(0);
    await f.output.approve(f.adapterAddress,100);
    await f.adapter.swap(WETH,USDC,100,100,f.owner.address);
    expect(await f.router.lastTokenIn()).to.equal(WETH);
    expect(await f.router.lastTokenOut()).to.equal(USDC);
    expect(await f.input.balanceOf(f.owner.address)).to.equal(200);
    expect(await f.output.balanceOf(f.owner.address)).to.equal(40);
    expect(await f.input.balanceOf(f.adapterAddress)).to.equal(17);
    expect(await f.output.balanceOf(f.adapterAddress)).to.equal(13);
    expect(await f.input.balanceOf(ROUTER)).to.equal(1000);
    expect(await f.output.balanceOf(ROUTER)).to.equal(1000);
    expect(await f.output.allowance(f.owner.address,f.adapterAddress)).to.equal(0);
    expect(await f.output.allowance(f.adapterAddress,ROUTER)).to.equal(0);
  });

  it("supports every documented pair/tier constructor combination only with matching local registration",async()=>{
    const f=await loadFixture(fixture);
    for(const paired of [WETH,CBBTC,EURC,USDBC]){
      for(const fee of [100,500,2500,10000]){
        const pool=await f.poolFactory.deploy(FACTORY,USDC,paired,fee);
        await f.factory.setPool(USDC,paired,fee,await pool.getAddress());
        const adapter=await f.adapterFactory.deploy(paired,fee,await pool.getAddress());
        expect(await adapter.intermediate()).to.equal(paired);
        expect(await adapter.fee()).to.equal(fee);
        expect(await adapter.poolAddress()).to.equal(await pool.getAddress());
      }
    }
  });

  it("rejects unsupported pair/fee, absent registry, wrong expected pool and noncontract registry",async()=>{
    const f=await loadFixture(fixture);
    await expect(f.adapterFactory.deploy(USDC,500,f.poolAddress)).to.be.revertedWith("Unsupported pair");
    await expect(f.adapterFactory.deploy(f.other.address,500,f.poolAddress)).to.be.revertedWith("Unsupported pair");
    await expect(f.adapterFactory.deploy(WETH,3000,f.poolAddress)).to.be.revertedWith("Unsupported fee");
    await expect(f.adapterFactory.deploy(WETH,2500,f.poolAddress)).to.be.revertedWith("Pool registration mismatch");
    await expect(f.adapterFactory.deploy(WETH,500,f.other.address)).to.be.revertedWith("Pool registration mismatch");
    await f.factory.setPool(USDC,WETH,500,f.other.address);
    await expect(f.adapterFactory.deploy(WETH,500,f.other.address)).to.be.revertedWith("Pool registration mismatch");
  });

  it("does not accept merely present pool code with mismatched metadata",async()=>{
    const f=await loadFixture(fixture);
    for(const [factory,a,b,tier] of [
      [f.other.address,USDC,WETH,500],
      [FACTORY,USDC,EURC,500],
      [FACTORY,USDC,WETH,2500]
    ] as [string,string,string,number][]){
      const bad=await f.poolFactory.deploy(factory,a,b,tier);
      await f.factory.setPool(USDC,WETH,500,await bad.getAddress());
      await expect(f.adapterFactory.deploy(WETH,500,await bad.getAddress())).to.be.revertedWith("Pool metadata mismatch");
    }
  });

  it("rejects missing protocol code and inconsistent router factory identity",async()=>{
    const f=await loadFixture(fixture);
    const bad=await (await ethers.getContractFactory("ResearchPancakeRouter")).deploy(f.other.address);
    await ethers.provider.send("hardhat_setCode",[ROUTER,await ethers.provider.getCode(await bad.getAddress())]);
    await expect(f.adapterFactory.deploy(WETH,500,f.poolAddress)).to.be.revertedWith("Router factory mismatch");
    await ethers.provider.send("hardhat_setCode",[FACTORY,"0x"]);
    await expect(f.adapterFactory.deploy(WETH,500,f.poolAddress)).to.be.revertedWith("Missing protocol or token code");
  });

  it("rejects changed local registry and illegal recipient, pair or amounts before settlement",async()=>{
    const f=await loadFixture(fixture);
    await expect(f.adapter.swap(USDC,WETH,100,90,f.other.address)).to.be.revertedWith("Invalid swap");
    await expect(f.adapter.swap(USDC,CBBTC,100,90,f.owner.address)).to.be.revertedWith("Unsupported pair");
    await expect(f.adapter.swap(USDC,WETH,0,90,f.owner.address)).to.be.revertedWith("Invalid swap");
    await expect(f.adapter.swap(USDC,WETH,100,0,f.owner.address)).to.be.revertedWith("Invalid swap");
    await expect(f.adapter.swap(USDC,WETH,1n<<255n,90,f.owner.address)).to.be.revertedWith("Invalid swap");
    await f.factory.setPool(USDC,WETH,500,ethers.ZeroAddress);
    await expect(f.adapter.swap(USDC,WETH,100,90,f.owner.address)).to.be.revertedWith("Pool registration changed");
    await assertRestored(f);
  });

  it("partial router input consumption rolls back approvals, balances and outputs",async()=>{
    const f=await loadFixture(fixture);
    await f.router.setFault(1);
    await expect(f.adapter.swap(USDC,WETH,100,90,f.owner.address)).to.be.revertedWith("Input not consumed exactly");
    await assertRestored(f);
  });

  for(const fault of [2,3]){
    it(`dishonest router stated or received output (fault ${fault}) rolls back`,async()=>{
      const f=await loadFixture(fixture);
      await f.router.setFault(fault);
      await expect(f.adapter.swap(USDC,WETH,100,90,f.owner.address)).to.be.revertedWith("Output mismatch");
      await assertRestored(f);
    });
  }

  it("minimum output rejection is atomic",async()=>{
    const f=await loadFixture(fixture);
    await expect(f.adapter.swap(USDC,WETH,100,101,f.owner.address)).to.be.revertedWith("Test slippage");
    await assertRestored(f);
  });

  it("sticky token allowance cannot survive router cleanup",async()=>{
    const f=await loadFixture(fixture);
    await f.input.setStickyApproval(f.adapterAddress,ROUTER);
    await expect(f.adapter.swap(USDC,WETH,100,90,f.owner.address)).to.be.revertedWith("Router allowance remains");
    await assertRestored(f);
  });

  it("input sender extra debit despite exact receipt is rejected",async()=>{
    const f=await loadFixture(fixture);
    await f.input.setPayoutFault(f.owner.address,f.adapterAddress,2);
    await expect(f.adapter.swap(USDC,WETH,100,90,f.owner.address)).to.be.revertedWith("Input transfer mismatch");
    await assertRestored(f);
  });

  it("short output from a nonstandard local token is not mistaken for router stated output",async()=>{
    const f=await loadFixture(fixture);
    await f.output.setPayoutFault(ROUTER,f.owner.address,1);
    await expect(f.adapter.swap(USDC,WETH,100,90,f.owner.address)).to.be.revertedWith("Output mismatch");
    await assertRestored(f);
  });
});

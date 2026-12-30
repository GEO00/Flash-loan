import { expect } from "chai";
import { ethers } from "hardhat";
import { loadFixture } from "@nomicfoundation/hardhat-network-helpers";

// Address-local synthetic fixtures, not actual protocol pools or live state.
// Reset only the disposable non-forked Hardhat chain; never run on an RPC
// network or override code in an actual Base fork.
describe("Local fixed pair/parameter adapters (synthetic non-fork)",function(){
  const USDC="0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913";
  const WETH="0x4200000000000000000000000000000000000006";
  const CBBTC="0xcbB7C0000aB88B473b1f5aFd9ef808440eed33Bf";
  const EURC="0x60a3E35Cc302bFA44Cb288Bc5a4F316Fdb1adb42";
  const USDBC="0xd9aAEc86B65D86f6A7B5B1b0c42FFA531710b6CA";
  const UNI_FACTORY="0x33128a8fC17869897dcE68Ed026d694621f6FDfD";
  const UNI_ROUTER="0x2626664c2603336E57B271c5C0b26F421741e481";
  const AERO_FACTORY="0x420DD381b31aEf6683db6B902084cB0FFECe40Da";
  const AERO_ROUTER="0xcF77a3Ba9A5CA399B7c97c74d54e5b1Beb874E43";
  const ASSETS=[[USDC,6],[WETH,18],[CBBTC,8],[EURC,6],[USDBC,6]] as const;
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
    const sample=await (await ethers.getContractFactory(name)).deploy();
    await sample.waitForDeployment();
    const code=await ethers.provider.getCode(await sample.getAddress());
    await ethers.provider.send("hardhat_setCode",[address,code]);
  }
  async function fixture(){
    const [owner,other]=await ethers.getSigners();
    for(const [address,precision] of ASSETS){
      await install("LocalPairFixtureToken",address);
      const token=await ethers.getContractAt("LocalPairFixtureToken",address);
      await token.setPrecision(precision);
      await token.mint(owner.address,10_000_000);
      await token.mint(UNI_ROUTER,10_000_000);
      await token.mint(AERO_ROUTER,10_000_000);
    }
    await install("LocalPairFixtureV3Factory",UNI_FACTORY);
    await install("LocalPairFixtureV3Router",UNI_ROUTER);
    await install("LocalPairFixtureAeroFactory",AERO_FACTORY);
    await install("LocalPairFixtureAeroRouter",AERO_ROUTER);
    const uniFactory=await ethers.getContractAt("LocalPairFixtureV3Factory",UNI_FACTORY);
    const uniRouter=await ethers.getContractAt("LocalPairFixtureV3Router",UNI_ROUTER);
    const aeroFactory=await ethers.getContractAt("LocalPairFixtureAeroFactory",AERO_FACTORY);
    const aeroRouter=await ethers.getContractAt("LocalPairFixtureAeroRouter",AERO_ROUTER);
    await uniRouter.setFactory(UNI_FACTORY);
    const poolFactory=await ethers.getContractFactory("LocalPairFixturePool");
    const p=await poolFactory.deploy(), q=await poolFactory.deploy();
    const pool=await p.getAddress(), otherPool=await q.getAddress();
    const token=(address:string)=>ethers.getContractAt("LocalPairFixtureToken",address);
    const uniAdapter=await ethers.getContractFactory("LocalBasePairUniswapAdapter");
    const aeroAdapter=await ethers.getContractFactory("LocalBasePairAerodromeAdapter");
    return {owner,other,uniFactory,uniRouter,aeroFactory,aeroRouter,pool,otherPool,token,uniAdapter,aeroAdapter};
  }
  type F=Awaited<ReturnType<typeof fixture>>;
  async function makeUni(f:F,i=CBBTC,fee=500,out=2500){
    await f.uniFactory.setPair(USDC,i,fee,f.pool);
    await f.uniRouter.configure(USDC,i,fee,out,0);
    return f.uniAdapter.deploy(i,fee,f.pool);
  }
  async function makeAero(f:F,i=EURC,stable=true,out=1000000){
    await f.aeroFactory.setPair(USDC,i,stable,f.otherPool);
    await f.aeroRouter.configure(USDC,i,stable,AERO_FACTORY,f.otherPool,out,0);
    return f.aeroAdapter.deploy(i,stable,f.otherPool);
  }

  it("binds all four fixed intermediate assets, all four approved V3 fees, and both classic settings",async()=>{
    const f=await loadFixture(fixture);
    for(const [index,i] of [WETH,CBBTC,EURC,USDBC].entries()){
      const fee=[100,500,3000,10000][index], stable=index%2===1;
      const uni=await makeUni(f,i,fee), aero=await makeAero(f,i,stable);
      expect(await uni.intermediate()).to.equal(i);
      expect(await uni.poolAddress()).to.equal(f.pool);
      expect(await uni.router()).to.equal(UNI_ROUTER);
      expect(await uni.factory()).to.equal(UNI_FACTORY);
      expect(await uni.feeTier()).to.equal(fee);
      expect(await aero.intermediate()).to.equal(i);
      expect(await aero.poolAddress()).to.equal(f.otherPool);
      expect(await aero.factory()).to.equal(AERO_FACTORY);
      expect(await aero.router()).to.equal(AERO_ROUTER);
      expect(await aero.stable()).to.equal(stable);
    }
  });
  it("rejects unsupported principal/intermediate, fee, address code, decimals, and unregistered pool",async()=>{
    const f=await loadFixture(fixture);
    await expect(f.uniAdapter.deploy(USDC,500,f.pool)).to.be.revertedWith("Unsupported intermediate");
    await expect(f.aeroAdapter.deploy(f.other.address,false,f.pool)).to.be.revertedWith("Unsupported intermediate");
    await expect(f.uniAdapter.deploy(CBBTC,700,f.pool)).to.be.revertedWith("Unsupported fee tier");
    await expect(f.uniAdapter.deploy(CBBTC,500,f.other.address)).to.be.revertedWith("Invalid expected pool");
    await expect(f.uniAdapter.deploy(CBBTC,500,WETH)).to.be.revertedWith("Invalid expected pool");
    await expect(f.uniAdapter.deploy(CBBTC,500,f.pool)).to.be.revertedWith("Pool registration mismatch");
    await expect(f.aeroAdapter.deploy(EURC,true,f.pool)).to.be.revertedWith("Pool registration mismatch");
    await (await f.token(CBBTC)).setPrecision(18);
    await expect(f.uniAdapter.deploy(CBBTC,500,f.pool)).to.be.revertedWith("Token decimals mismatch");
  });
  it("binds exact registration including reverse direction, router factory, Aero isPool and actual router poolFor",async()=>{
    const f=await loadFixture(fixture);
    await f.uniFactory.setPair(USDC,CBBTC,500,f.pool);
    await expect(f.uniAdapter.deploy(CBBTC,500,f.otherPool)).to.be.revertedWith("Pool registration mismatch");
    await f.uniFactory.setOneDirection(CBBTC,USDC,500,f.otherPool);
    await expect(f.uniAdapter.deploy(CBBTC,500,f.pool)).to.be.revertedWith("Pool registration mismatch");
    await f.uniFactory.setPair(USDC,CBBTC,500,f.pool);
    await f.uniRouter.setFactory(AERO_FACTORY);
    await expect(f.uniAdapter.deploy(CBBTC,500,f.pool)).to.be.revertedWith("Router factory mismatch");
    await f.aeroFactory.setPair(USDC,EURC,true,f.otherPool);
    await f.aeroRouter.configure(USDC,EURC,true,AERO_FACTORY,f.pool,1000,0);
    await expect(f.aeroAdapter.deploy(EURC,true,f.otherPool)).to.be.revertedWith("Router pool mismatch");
    await f.aeroRouter.configure(USDC,EURC,true,AERO_FACTORY,f.otherPool,1000,0);
    await f.aeroFactory.setIsPool(f.otherPool,false);
    await expect(f.aeroAdapter.deploy(EURC,true,f.otherPool)).to.be.revertedWith("Pool registration mismatch");
  });
  it("swaps both directions using exact native-USDC and 8-decimal cbBTC raw units, preserving retained balances",async()=>{
    const f=await loadFixture(fixture), uni=await makeUni(f);
    const usdc=await f.token(USDC), btc=await f.token(CBBTC), adapter=await uni.getAddress();
    await usdc.mint(adapter,17);await btc.mint(adapter,13);
    await usdc.approve(adapter,1_000_000);
    const priorUsdc=await usdc.balanceOf(f.owner.address), priorBtc=await btc.balanceOf(f.owner.address);
    expect(await uni.swap.staticCall(USDC,CBBTC,1_000_000,2500,f.owner.address)).to.equal(2500);
    await uni.swap(USDC,CBBTC,1_000_000,2500,f.owner.address);
    expect(await usdc.balanceOf(f.owner.address)).to.equal(priorUsdc-1_000_000n);
    expect(await btc.balanceOf(f.owner.address)).to.equal(priorBtc+2500n);
    await f.uniRouter.configure(USDC,CBBTC,500,1_100_000,0);
    await btc.approve(adapter,2500);
    await uni.swap(CBBTC,USDC,2500,1_100_000,f.owner.address);
    expect(await usdc.balanceOf(f.owner.address)).to.equal(priorUsdc+100_000n);
    expect(await btc.balanceOf(f.owner.address)).to.equal(priorBtc);
    expect(await usdc.balanceOf(adapter)).to.equal(17);
    expect(await btc.balanceOf(adapter)).to.equal(13);
    expect(await usdc.allowance(adapter,UNI_ROUTER)).to.equal(0);
    expect(await btc.allowance(adapter,UNI_ROUTER)).to.equal(0);
  });
  it("classic stable and volatile routes carry exactly the immutable stability setting and fixed factory",async()=>{
    const f=await loadFixture(fixture);
    for(const stable of [true,false]){
      const i=stable?EURC:USDBC, aero=await makeAero(f,i,stable,1000);
      const input=await f.token(USDC),output=await f.token(i),address=await aero.getAddress();
      const prior=await output.balanceOf(f.owner.address);
      await input.mint(address,7);await output.mint(address,9);
      await input.approve(address,1000);
      await aero.swap(USDC,i,1000,1000,f.owner.address);
      expect(await output.balanceOf(f.owner.address)).to.equal(prior+1000n);
      expect(await input.balanceOf(address)).to.equal(7);
      expect(await output.balanceOf(address)).to.equal(9);
      expect(await input.allowance(address,AERO_ROUTER)).to.equal(0);
    }
  });
  it("rejects different recipient, pair, zero budget and changed registration before taking input",async()=>{
    const f=await loadFixture(fixture), uni=await makeUni(f);
    const input=await f.token(USDC),address=await uni.getAddress(), prior=await input.balanceOf(f.owner.address);
    await input.approve(address,100);
    await expect(uni.swap(USDC,CBBTC,100,1,f.other.address)).to.be.revertedWith("Invalid swap");
    await expect(uni.swap(USDC,WETH,100,1,f.owner.address)).to.be.revertedWith("Unsupported pair");
    await expect(uni.swap(USDC,CBBTC,0,1,f.owner.address)).to.be.revertedWith("Invalid swap");
    await expect(uni.swap(USDC,CBBTC,100,0,f.owner.address)).to.be.revertedWith("Invalid swap");
    await f.uniFactory.setPair(USDC,CBBTC,500,f.otherPool);
    await expect(uni.swap(USDC,CBBTC,100,1,f.owner.address)).to.be.revertedWith("Pool registration mismatch");
    expect(await input.balanceOf(f.owner.address)).to.equal(prior);
    const aero=await makeAero(f);
    await f.aeroRouter.configure(USDC,EURC,true,AERO_FACTORY,f.pool,1000,0);
    await expect(aero.swap(USDC,EURC,100,1,f.owner.address)).to.be.revertedWith("Router pool mismatch");
  });
  it("rejects partial input, underreported output, dishonest allowance cleanup and extra caller debit atomically",async()=>{
    const f=await loadFixture(fixture),uni=await makeUni(f,CBBTC,500,1000);
    const input=await f.token(USDC),output=await f.token(CBBTC),address=await uni.getAddress();
    await input.approve(address,1000);
    const priorInput=await input.balanceOf(f.owner.address),priorOutput=await output.balanceOf(f.owner.address);
    await f.uniRouter.configure(USDC,CBBTC,500,1000,1);
    await expect(uni.swap(USDC,CBBTC,1000,1000,f.owner.address)).to.be.revertedWith("Input not consumed exactly");
    await f.uniRouter.configure(USDC,CBBTC,500,1000,2);
    await expect(uni.swap(USDC,CBBTC,1000,1000,f.owner.address)).to.be.revertedWith("Output mismatch");
    await f.uniRouter.configure(USDC,CBBTC,500,1000,0);
    await input.setStickyApproval(address,UNI_ROUTER);
    await expect(uni.swap(USDC,CBBTC,1000,1000,f.owner.address)).to.be.revertedWith("Router allowance remains");
    await input.setStickyApproval(ethers.ZeroAddress,ethers.ZeroAddress);
    await input.setPayoutFault(f.owner.address,address,2);
    await expect(uni.swap(USDC,CBBTC,1000,1000,f.owner.address)).to.be.revertedWith("Input transfer mismatch");
    expect(await input.balanceOf(f.owner.address)).to.equal(priorInput);
    expect(await output.balanceOf(f.owner.address)).to.equal(priorOutput);
    expect(await input.allowance(address,UNI_ROUTER)).to.equal(0);
  });
  it("classic malformed returned route amounts and slippage roll back the entire swap",async()=>{
    const f=await loadFixture(fixture),aero=await makeAero(f,EURC,true,1000);
    const input=await f.token(USDC),output=await f.token(EURC),address=await aero.getAddress();
    await input.approve(address,1000);
    const beforeInput=await input.balanceOf(f.owner.address), beforeOutput=await output.balanceOf(f.owner.address);
    for(const fault of [1,2]){
      await f.aeroRouter.configure(USDC,EURC,true,AERO_FACTORY,f.otherPool,1000,fault);
      await expect(aero.swap(USDC,EURC,1000,1000,f.owner.address)).to.be.revertedWith("Unexpected route amounts");
    }
    await f.aeroRouter.configure(USDC,EURC,true,AERO_FACTORY,f.otherPool,999,0);
    await expect(aero.swap(USDC,EURC,1000,1000,f.owner.address)).to.be.revertedWith("Fixture slippage");
    expect(await input.balanceOf(f.owner.address)).to.equal(beforeInput);
    expect(await output.balanceOf(f.owner.address)).to.equal(beforeOutput);
    expect(await input.allowance(address,AERO_ROUTER)).to.equal(0);
  });
});

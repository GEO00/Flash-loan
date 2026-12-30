import { expect } from "chai";
import { ethers } from "hardhat";

// Actual local EVM callback and settlement, against synthetic fixed-address
// mock routers/factories and mock lender. No actual Base quotes or profitability.
describe("Bound pair adapter and atomic lender composition (synthetic non-fork)",function(){
  const USDC="0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913";
  const CBBTC="0xcbB7C0000aB88B473b1f5aFd9ef808440eed33Bf";
  const UNI_FACTORY="0x33128a8fC17869897dcE68Ed026d694621f6FDfD";
  const UNI_ROUTER="0x2626664c2603336E57B271c5C0b26F421741e481";
  const AERO_FACTORY="0x420DD381b31aEf6683db6B902084cB0FFECe40Da";
  const AERO_ROUTER="0xcF77a3Ba9A5CA399B7c97c74d54e5b1Beb874E43";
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
    await ethers.provider.send("hardhat_setCode",[address,await ethers.provider.getCode(await sample.getAddress())]);
  }

  it("settles borrower, owner, lender and two distinct registered adapters with exact cbBTC raw units",async()=>{
    const [owner]=await ethers.getSigners();
    for(const address of [USDC,CBBTC])await install("LocalPairFixtureToken",address);
    const asset=await ethers.getContractAt("LocalPairFixtureToken",USDC);
    const intermediate=await ethers.getContractAt("LocalPairFixtureToken",CBBTC);
    await asset.setPrecision(6);await intermediate.setPrecision(8);
    await install("LocalPairFixtureV3Factory",UNI_FACTORY);
    await install("LocalPairFixtureV3Router",UNI_ROUTER);
    await install("LocalPairFixtureAeroFactory",AERO_FACTORY);
    await install("LocalPairFixtureAeroRouter",AERO_ROUTER);
    const uniFactory=await ethers.getContractAt("LocalPairFixtureV3Factory",UNI_FACTORY);
    const uniRouter=await ethers.getContractAt("LocalPairFixtureV3Router",UNI_ROUTER);
    const aeroFactory=await ethers.getContractAt("LocalPairFixtureAeroFactory",AERO_FACTORY);
    const aeroRouter=await ethers.getContractAt("LocalPairFixtureAeroRouter",AERO_ROUTER);
    const poolFactory=await ethers.getContractFactory("LocalPairFixturePool");
    const pool=await (await poolFactory.deploy()).getAddress();
    const otherPool=await (await poolFactory.deploy()).getAddress();
    await uniRouter.setFactory(UNI_FACTORY);
    await uniFactory.setPair(USDC,CBBTC,500,pool);
    await uniRouter.configure(USDC,CBBTC,500,2500,0);
    await aeroFactory.setPair(USDC,CBBTC,false,otherPool);
    await aeroRouter.configure(USDC,CBBTC,false,AERO_FACTORY,otherPool,1_100_000,0);
    await intermediate.mint(UNI_ROUTER,2500);await asset.mint(AERO_ROUTER,1_100_000);
    const uni=await (await ethers.getContractFactory("LocalBasePairUniswapAdapter")).deploy(CBBTC,500,pool);
    const aero=await (await ethers.getContractFactory("LocalBasePairAerodromeAdapter")).deploy(CBBTC,false,otherPool);
    expect(await uni.poolAddress()).not.to.equal(await aero.poolAddress());
    const lender=await (await ethers.getContractFactory("ResearchPool")).deploy();
    const lenderAddress=await lender.getAddress(),uniAddress=await uni.getAddress(),aeroAddress=await aero.getAddress();
    const arb=await (await ethers.getContractFactory("LocalFlashArbitrage")).deploy(
      lenderAddress,USDC,CBBTC,uniAddress,aeroAddress);
    const address=await arb.getAddress();
    await asset.mint(lenderAddress,10_000_000);await asset.mint(owner.address,29);
    await asset.mint(address,17);await intermediate.mint(address,13);
    await asset.mint(uniAddress,7);await intermediate.mint(uniAddress,9);
    await asset.mint(aeroAddress,11);await intermediate.mint(aeroAddress,19);
    const before=await asset.balanceOf(owner.address);
    const request={amount:1_000_000n,minIntermediate:2500n,minReturn:1_090_000n,
      maxPremium:5000n,minProfit:90000n,
      deadline:BigInt((await ethers.provider.getBlock("latest"))!.timestamp+120),reverse:false};
    await expect(arb.execute(request)).to.emit(arb,"Settled").withArgs(owner.address,1_000_000,5000,95000,false);
    expect(await asset.balanceOf(address)).to.equal(17);
    expect(await intermediate.balanceOf(address)).to.equal(13);
    expect(await asset.balanceOf(lenderAddress)).to.equal(10_005_000);
    expect(await asset.balanceOf(owner.address)).to.equal(before+95000n);
    expect(await asset.allowance(address,lenderAddress)).to.equal(0);
    expect(await asset.allowance(address,uniAddress)).to.equal(0);
    expect(await intermediate.allowance(address,aeroAddress)).to.equal(0);
    expect(await asset.balanceOf(uniAddress)).to.equal(7);
    expect(await intermediate.balanceOf(uniAddress)).to.equal(9);
    expect(await asset.balanceOf(aeroAddress)).to.equal(11);
    expect(await intermediate.balanceOf(aeroAddress)).to.equal(19);
    expect(await asset.allowance(uniAddress,UNI_ROUTER)).to.equal(0);
    expect(await intermediate.allowance(aeroAddress,AERO_ROUTER)).to.equal(0);
  });
});

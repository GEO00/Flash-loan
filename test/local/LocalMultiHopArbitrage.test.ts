import { expect } from "chai";
import { ethers,network } from "hardhat";
import { loadFixture } from "@nomicfoundation/hardhat-network-helpers";

const USDC="0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913";
const WETH="0x4200000000000000000000000000000000000006";
const CBBTC="0xcbB7C0000aB88B473b1f5aFd9ef808440eed33Bf";
const EURC="0x60a3E35Cc302bFA44Cb288Bc5a4F316Fdb1adb42";
const USDBC="0xd9aAEc86B65D86f6A7B5B1b0c42FFA531710b6CA";
const assets=[USDC,WETH,CBBTC];
describe("Sealed-registry three-leg settlement (synthetic non-fork only)",function(){
  let reset=false;
  before(async()=>{
    expect(network.name).to.equal("hardhat");
    expect((await ethers.provider.getNetwork()).chainId).to.equal(31337n);
    expect((network.config as {forking?:unknown}).forking).to.equal(undefined);
    await network.provider.send("hardhat_reset");
    reset=true;
  });
  after(async()=>{if(reset)await network.provider.send("hardhat_reset");});

  async function fixture(){
    const [owner,other]=await ethers.getSigners();
    const seed=await (await ethers.getContractFactory("ResearchSettlementToken")).deploy("Synthetic","SYN");
    const tokenCode=await ethers.provider.getCode(await seed.getAddress());
    for(const t of assets){
      expect(await ethers.provider.getCode(t)).to.equal("0x");
      await network.provider.send("hardhat_setCode",[t,tokenCode]);
    }
    const tokens=await Promise.all(assets.map(t=>ethers.getContractAt("ResearchSettlementToken",t)));
    const [usdc,weth,cbbtc]=tokens;
    const lender=await (await ethers.getContractFactory("ResearchMultiHopLender")).deploy();
    const lenderAddress=await lender.getAddress();
    await usdc.mint(lenderAddress,100000);
    const Marker=await ethers.getContractFactory("ResearchMultiHopPoolMarker");
    const Adapter=await ethers.getContractFactory("ResearchMultiHopAdapter");
    const pairs=[
      {a:USDC,b:WETH,n:11,d:10},
      {a:WETH,b:CBBTC,n:11,d:10},
      {a:CBBTC,b:USDC,n:1,d:1},
      {a:USDC,b:WETH,n:12,d:10},
    ];
    const adapters=[];
    const entries=[];
    for(const p of pairs){
      const marker=await Marker.deploy();
      const markerAddress=await marker.getAddress();
      const adapter=await Adapter.deploy(p.a,p.b,markerAddress,p.n,p.d);
      const adapterAddress=await adapter.getAddress();
      adapters.push(adapter);
      entries.push({adapter:adapterAddress,poolAddress:markerAddress,
        token0:await adapter.token0(),token1:await adapter.token1()});
      for(const t of tokens)await t.mint(adapterAddress,100000);
    }
    const Exec=await ethers.getContractFactory("LocalMultiHopArbitrage");
    const executor=await Exec.deploy(lenderAddress,entries);
    const executorAddress=await executor.getAddress();
    await usdc.mint(executorAddress,11);
    await weth.mint(executorAddress,7);
    await cbbtc.mint(executorAddress,13);
    const now=(await ethers.provider.getBlock("latest"))!.timestamp;
    const request={amount:1000n,intermediateA:WETH,intermediateB:CBBTC,adapterIndices:[0,1,2],
      minOut:[1100n,1200n,1200n],maxPremium:5n,minProfit:100n,deadline:now+120};
    return {owner,other,tokens,usdc,weth,cbbtc,lender,lenderAddress,adapters,entries,Exec,executor,executorAddress,request,now,tokenCode};
  }
  type F=Awaited<ReturnType<typeof fixture>>;
  async function snapshot(f:F){
    const actors=[f.owner.address,f.executorAddress,f.lenderAddress,...f.entries.map(e=>e.adapter)];
    const balances=await Promise.all(f.tokens.flatMap(t=>actors.map(a=>t.balanceOf(a))));
    const allowances=await Promise.all(f.tokens.flatMap(t=>actors.slice(2).map(a=>t.allowance(f.executorAddress,a))));
    return {balances,allowances};
  }
  async function assertClean(f:F){
    expect(await f.usdc.balanceOf(f.executorAddress)).to.equal(11);
    expect(await f.weth.balanceOf(f.executorAddress)).to.equal(7);
    expect(await f.cbbtc.balanceOf(f.executorAddress)).to.equal(13);
    for(const t of f.tokens){
      expect(await t.allowance(f.executorAddress,f.lenderAddress)).to.equal(0);
      for(const e of f.entries)expect(await t.allowance(f.executorAddress,e.adapter)).to.equal(0);
    }
  }
  it("seals the discovered registry and settles exact three-leg route with retained balances and exact lender/payout",async()=>{
    const f=await loadFixture(fixture);
    expect(await f.executor.registryLength()).to.equal(4);
    const e=await f.executor.registryEntry(1);
    expect(e.adapter).to.equal(f.entries[1].adapter);
    expect(e.poolAddress).to.equal(f.entries[1].poolAddress);
    expect(await f.executor.execute.staticCall(f.request)).to.equal(205);
    await expect(f.executor.execute(f.request)).to.emit(f.executor,"Settled");
    expect(await f.usdc.balanceOf(f.owner.address)).to.equal(205);
    expect(await f.usdc.balanceOf(f.lenderAddress)).to.equal(100005);
    await assertClean(f);
  });
  it("selects an alternate approved registry edge and reverses the triangular path without asset leakage",async()=>{
    const f=await loadFixture(fixture);
    const alternative={...f.request,adapterIndices:[3,1,2],minOut:[1200n,1320n,1320n]};
    expect(await f.executor.execute.staticCall(alternative)).to.equal(315);
    await f.executor.execute(alternative);
    // Reverse the intermediate order and use the existing immutable pair
    // declarations in reverse direction; same asset closure, distinct indices.
    const reverse={...f.request,intermediateA:CBBTC,intermediateB:WETH,adapterIndices:[2,1,0],
      minOut:[1000n,1100n,1210n]};
    expect(await f.executor.execute.staticCall(reverse)).to.equal(205);
    await f.executor.execute(reverse);
    expect(await f.usdc.balanceOf(f.owner.address)).to.equal(520);
    expect(await f.usdc.balanceOf(f.lenderAddress)).to.equal(100010);
    await assertClean(f);
  });
  it("rejects invalid or duplicated declared registry targets, pairs and size during construction",async()=>{
    const f=await loadFixture(fixture);
    await expect(f.Exec.deploy(f.lenderAddress,[])).to.be.revertedWith("Registry size");
    await expect(f.Exec.deploy(f.lenderAddress,Array(17).fill(f.entries[0]))).to.be.revertedWith("Registry size");
    await expect(f.Exec.deploy(f.lenderAddress,[f.entries[0],f.entries[0],f.entries[2]])).to.be.revertedWith("Duplicate registry target");
    await expect(f.Exec.deploy(f.lenderAddress,[f.entries[0],
      {...f.entries[1],poolAddress:f.entries[0].poolAddress},f.entries[2]])).to.be.revertedWith("Duplicate registry target");
    await expect(f.Exec.deploy(f.lenderAddress,[f.entries[0],
      {...f.entries[1],token0:f.other.address},f.entries[2]])).to.be.revertedWith("Registry pair invalid");
    await expect(f.Exec.deploy(f.lenderAddress,[f.entries[0],
      {...f.entries[1],adapter:f.lenderAddress},f.entries[2]])).to.be.revertedWith("Registry target invalid");
    await expect(f.Exec.deploy(f.lenderAddress,[f.entries[0],
      {...f.entries[1],poolAddress:f.entries[3].poolAddress},f.entries[2]])).to.be.revertedWith("Registry binding changed");
  });
  it("rejects repeated assets, repeated registry entries, unknown adapter indices, wrong path and invalid terms before borrowing",async()=>{
    const f=await loadFixture(fixture);
    const before=await snapshot(f);
    const bad=[
      [{intermediateA:USDC},"Distinct allowlisted intermediates required"],
      [{intermediateA:f.other.address},"Distinct allowlisted intermediates required"],
      [{intermediateB:WETH},"Distinct allowlisted intermediates required"],
      [{adapterIndices:[0,0,2]},"Distinct registry indices required"],
      [{adapterIndices:[0,9,2]},"Unknown registry index"],
      [{adapterIndices:[0,2,1]},"Registry pair mismatch"],
      [{amount:0n},"Invalid request"],
      [{amount:100_000_000_001n},"Invalid request"],
      [{minOut:[0n,1200n,1200n]},"Invalid request"],
      [{minOut:[1100n,0n,1200n]},"Invalid request"],
      [{minProfit:0n},"Invalid request"],
      [{minOut:[1100n,1200n,1104n]},"Return floor too low"],
      [{deadline:f.now-1},"Invalid deadline"],
      [{deadline:f.now+600},"Invalid deadline"]
    ] as const;
    for(const [change,message] of bad)await expect(f.executor.execute({...f.request,...change})).to.be.revertedWith(message);
    expect(await snapshot(f)).to.deep.equal(before);
  });
  it("rejects external callbacks, non-owner execution, pause and changed registry binding/code",async()=>{
    const f=await loadFixture(fixture);
    const before=await snapshot(f);
    await expect(f.executor.executeOperation(USDC,1000,5,f.executorAddress,"0x")).to.be.revertedWith("Untrusted callback");
    await expect(f.executor.connect(f.other).execute(f.request)).to.be.revertedWith("Ownable: caller is not the owner");
    await f.executor.pause();
    await expect(f.executor.execute(f.request)).to.be.revertedWith("Pausable: paused");
    await f.executor.unpause();
    await f.adapters[1].setChangedBinding(true);
    await expect(f.executor.execute(f.request)).to.be.revertedWith("Registry binding changed");
    await f.adapters[1].setChangedBinding(false);
    expect(await snapshot(f)).to.deep.equal(before);
    // Preserve adapter getters but replace the registered pool's code on the
    // synthetic network. Constructor-bound runtime code identity must fail.
    await network.provider.send("hardhat_setCode",[f.entries[1].poolAddress,"0x60006000f3"]);
    await expect(f.executor.execute(f.request)).to.be.revertedWith("Registry code changed");
    expect(await snapshot(f)).to.deep.equal(before);
  });
  it("binds callback payload, initiator, asset, quantity, premium, single callback and repayment atomically",async()=>{
    const f=await loadFixture(fixture);
    const before=await snapshot(f);
    const failures=[
      [1,"Callback mismatch"],[2,"Untrusted callback"],[3,"Callback mismatch"],
      [4,"Terms changed"],[5,"Borrowed balance mismatch"],[6,"Missing callback"],
      [7,"Untrusted callback"],[8,"Repayment balance mismatch"]
    ] as const;
    for(const [fault,message] of failures){
      await f.lender.setFault(fault);
      await expect(f.executor.execute(f.request)).to.be.revertedWith(message);
      expect(await snapshot(f)).to.deep.equal(before);
    }
    await f.lender.setFault(0);
    await f.lender.setFee(60);
    await expect(f.executor.execute(f.request)).to.be.revertedWith("Terms changed");
    expect(await snapshot(f)).to.deep.equal(before);
  });
  it("enforces each leg floor, measured exact in/out, and no unexpected third-asset changes",async()=>{
    const f=await loadFixture(fixture);
    const before=await snapshot(f);
    for(let leg=0;leg<3;leg++){
      const floors=[...f.request.minOut];
      floors[leg]=10_000n;
      await expect(f.executor.execute({...f.request,minOut:floors})).to.be.revertedWith("Fixture slippage");
      expect(await snapshot(f)).to.deep.equal(before);
    }
    for(const [fault,message] of [[1,"Input mismatch"],[2,"Output mismatch"],[3,"Output mismatch"],
        [4,"First leg balance mismatch"],[5,"Registry binding changed"]] as const){
      await f.adapters[0].setFault(fault,CBBTC);
      await expect(f.executor.execute(f.request)).to.be.revertedWith(message);
      expect(await snapshot(f)).to.deep.equal(before);
    }
  });
  it("preserves unrelated code-present allowlisted assets across all route legs",async()=>{
    const f=await loadFixture(fixture);
    expect(await ethers.provider.getCode(EURC)).to.equal("0x");
    await network.provider.send("hardhat_setCode",[EURC,f.tokenCode]);
    const unrelated=await ethers.getContractAt("ResearchSettlementToken",EURC);
    await unrelated.mint(f.executorAddress,17);
    await unrelated.mint(f.entries[0].adapter,30);
    const before=await snapshot(f);
    await f.adapters[0].setFault(4,EURC);
    await expect(f.executor.execute(f.request)).to.be.revertedWith("Unrelated asset balance changed");
    expect(await unrelated.balanceOf(f.executorAddress)).to.equal(17);
    expect(await snapshot(f)).to.deep.equal(before);
    await f.adapters[0].setFault(0,ethers.ZeroAddress);
    await f.executor.execute(f.request);
    expect(await unrelated.balanceOf(f.executorAddress)).to.equal(17);
    await assertClean(f);
  });
  it("rejects a loss-making intermediate/return path without spending previously held tokens",async()=>{
    const f=await loadFixture(fixture);
    const before=await snapshot(f);
    await f.adapters[2].setRate(8,10);
    // A final floor covering max premium and positive minimum profit; the
    // actual loss-making last leg must fail atomically, not use preexisting USDC.
    await expect(f.executor.execute({...f.request,minOut:[1100n,1200n,1105n]})).to.be.revertedWith("Fixture slippage");
    expect(await snapshot(f)).to.deep.equal(before);
  });
  it("rejects deceptive swap and lender allowance clearances, and incorrect owner payout",async()=>{
    const f=await loadFixture(fixture);
    const before=await snapshot(f);
    await f.usdc.setStickyApproval(f.executorAddress,f.entries[0].adapter);
    await expect(f.executor.execute(f.request)).to.be.revertedWith("Swap allowance remains");
    expect(await snapshot(f)).to.deep.equal(before);
    await f.usdc.setStickyApproval(f.executorAddress,f.lenderAddress);
    // The lender's trusted mock sees exact transfer, but the executor detects
    // that repayment allowance falsely remained rather than being consumed.
    await expect(f.executor.execute(f.request)).to.be.revertedWith("Repayment allowance remains");
    expect(await snapshot(f)).to.deep.equal(before);
    await f.usdc.setStickyApproval(ethers.ZeroAddress,ethers.ZeroAddress);
    for(const fault of [1,2]){
      await f.usdc.setPayoutFault(f.executorAddress,f.owner.address,fault);
      await expect(f.executor.execute(f.request)).to.be.revertedWith("Profit payout mismatch");
      expect(await snapshot(f)).to.deep.equal(before);
    }
  });
  it("permits paused owner recovery of only the fixed asset with exact payout",async()=>{
    const f=await loadFixture(fixture);
    await expect(f.executor.recover(USDC)).to.be.revertedWith("Pausable: not paused");
    await f.executor.pause();
    await expect(f.executor.connect(f.other).recover(USDC)).to.be.revertedWith("Ownable: caller is not the owner");
    await expect(f.executor.recover(f.other.address)).to.be.revertedWith("Unavailable");
    await f.executor.recover(USDC);
    expect(await f.usdc.balanceOf(f.executorAddress)).to.equal(0);
    expect(await f.usdc.balanceOf(f.owner.address)).to.equal(11);
  });
});

import { expect } from "chai";
import { ethers } from "hardhat";
import { loadFixture } from "@nomicfoundation/hardhat-network-helpers";

const USDC="0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913";
const WETH="0x4200000000000000000000000000000000000006";
const CBBTC="0xcbB7C0000aB88B473b1f5aFd9ef808440eed33Bf";
const EURC="0x60a3E35Cc302bFA44Cb288Bc5a4F316Fdb1adb42";
const USDBC="0xd9aAEc86B65D86f6A7B5B1b0c42FFA531710b6CA";
const FACTORY="0x5e7BB104d84c7CB9B682AaC2F3d509f5F406809A";
const ROUTER="0xBE6D8f0d05cC4be24d5167a3eF062215bE6D18a5";
const TICK=100;
const AMOUNT=100n;
const RETAINED_IN=7n;
const RETAINED_OUT=9n;
const pair=[USDC,WETH];
const sorted=(a:string,b:string)=>a.toLowerCase()<b.toLowerCase()?[a,b]:[b,a];

// No fork or public RPC. Install synthetic runtime only in verified empty
// addresses on the local 31337 Hardhat chain. Never change real fork state.
describe("Local Base Slipstream adapter (synthetic non-fork)",function(){
    async function fixture() {
        const [owner,other]=await ethers.getSigners();
        expect((await ethers.provider.getNetwork()).chainId).to.equal(31337n);
        for(const address of [USDC,WETH,CBBTC,EURC,USDBC,FACTORY,ROUTER])expect(await ethers.provider.getCode(address)).to.equal("0x");
        const tokenSeed=await (await ethers.getContractFactory("ResearchSettlementToken")).deploy("Mock","TEST");
        const factorySeed=await (await ethers.getContractFactory("ResearchSlipstreamFactoryFixture")).deploy();
        const routerSeed=await (await ethers.getContractFactory("ResearchSlipstreamRouterFixture")).deploy();
        const tokenCode=await ethers.provider.getCode(await tokenSeed.getAddress());
        for(const address of [USDC,WETH,CBBTC,EURC,USDBC])await ethers.provider.send("hardhat_setCode",[address,tokenCode]);
        await ethers.provider.send("hardhat_setCode",[FACTORY,await ethers.provider.getCode(await factorySeed.getAddress())]);
        await ethers.provider.send("hardhat_setCode",[ROUTER,await ethers.provider.getCode(await routerSeed.getAddress())]);
        const factory=await ethers.getContractAt("ResearchSlipstreamFactoryFixture",FACTORY);
        const router=await ethers.getContractAt("ResearchSlipstreamRouterFixture",ROUTER);
        const input=await ethers.getContractAt("ResearchSettlementToken",USDC);
        const output=await ethers.getContractAt("ResearchSettlementToken",WETH);
        const pool=await (await ethers.getContractFactory("ResearchSlipstreamPoolFixture")).deploy(FACTORY,...sorted(...pair as [string,string]),TICK);
        const poolAddress=await pool.getAddress();
        await factory.setPool(USDC,WETH,TICK,poolAddress);
        const adapterFactory=await ethers.getContractFactory("LocalBaseSlipstreamAdapter");
        const adapter=await adapterFactory.deploy(WETH,TICK,poolAddress);
        const adapterAddress=await adapter.getAddress();
        await input.mint(owner.address,AMOUNT);
        await input.mint(adapterAddress,RETAINED_IN);
        await output.mint(adapterAddress,RETAINED_OUT);
        await output.mint(ROUTER,AMOUNT);
        await input.approve(adapterAddress,AMOUNT);
        return {owner,other,factory,router,input,output,poolAddress,adapterFactory,adapter,adapterAddress};
    }
    async function expectBefore(f:Awaited<ReturnType<typeof fixture>>){
        expect(await f.input.balanceOf(f.owner.address)).to.equal(AMOUNT);
        expect(await f.output.balanceOf(f.owner.address)).to.equal(0n);
        expect(await f.input.balanceOf(f.adapterAddress)).to.equal(RETAINED_IN);
        expect(await f.output.balanceOf(f.adapterAddress)).to.equal(RETAINED_OUT);
        expect(await f.input.allowance(f.owner.address,f.adapterAddress)).to.equal(AMOUNT);
        expect(await f.input.allowance(f.adapterAddress,ROUTER)).to.equal(0n);
        expect(await f.output.allowance(f.adapterAddress,ROUTER)).to.equal(0n);
    }
    it("uses exact signed tick and observed registered pool; consumes caller allowance, preserves retained balances and reverses pair",async()=>{
        const f=await loadFixture(fixture);
        expect(await f.adapter.intermediate()).to.equal(WETH);
        expect(await f.adapter.tickSpacing()).to.equal(BigInt(TICK));
        expect(await f.adapter.poolAddress()).to.equal(f.poolAddress);
        await f.adapter.swap(USDC,WETH,AMOUNT,AMOUNT,f.owner.address);
        expect(await f.input.balanceOf(f.owner.address)).to.equal(0n);
        expect(await f.output.balanceOf(f.owner.address)).to.equal(AMOUNT);
        expect(await f.input.balanceOf(f.adapterAddress)).to.equal(RETAINED_IN);
        expect(await f.output.balanceOf(f.adapterAddress)).to.equal(RETAINED_OUT);
        expect(await f.input.allowance(f.owner.address,f.adapterAddress)).to.equal(0n);
        expect(await f.input.allowance(f.adapterAddress,ROUTER)).to.equal(0n);
        await f.output.approve(f.adapterAddress,AMOUNT);
        await f.adapter.swap(WETH,USDC,AMOUNT,AMOUNT,f.owner.address);
        expect(await f.input.balanceOf(f.owner.address)).to.equal(AMOUNT);
        expect(await f.output.balanceOf(f.owner.address)).to.equal(0n);
        expect(await f.input.balanceOf(f.adapterAddress)).to.equal(RETAINED_IN);
        expect(await f.output.balanceOf(f.adapterAddress)).to.equal(RETAINED_OUT);
        expect(await f.output.allowance(f.owner.address,f.adapterAddress)).to.equal(0n);
        expect(await f.output.allowance(f.adapterAddress,ROUTER)).to.equal(0n);
    });
    it("permits only the documented five spacings and four fixed USDC intermediate assets with actual fixture registrations",async()=>{
        const f=await loadFixture(fixture);
        const combinations:[[string,number],[string,number],[string,number],[string,number],[string,number]]=[
            [WETH,1],[WETH,50],[CBBTC,100],[EURC,200],[USDBC,2000]
        ];
        for(const [other,spacing] of combinations){
            const pool=await (await ethers.getContractFactory("ResearchSlipstreamPoolFixture")).deploy(FACTORY,...sorted(USDC,other),spacing);
            const address=await pool.getAddress();
            await f.factory.setPool(USDC,other,spacing,address);
            const next=await f.adapterFactory.deploy(other,spacing,address);
            expect(await next.intermediate()).to.equal(other);
            expect(await next.tickSpacing()).to.equal(BigInt(spacing));
            expect(await next.poolAddress()).to.equal(address);
        }
        await expect(f.adapterFactory.deploy(f.other.address,TICK,f.poolAddress)).to.be.revertedWith("Unsupported intermediate");
        await expect(f.adapterFactory.deploy(USDC,TICK,f.poolAddress)).to.be.revertedWith("Unsupported intermediate");
        for(const spacing of [0,-1,5,3000])await expect(f.adapterFactory.deploy(WETH,spacing,f.poolAddress)).to.be.revertedWith("Unsupported tick spacing");
    });
    it("requires code, exact observed pool, valid local registration and matching immutable pool/router identities",async()=>{
        const f=await loadFixture(fixture);
        await expect(f.adapterFactory.deploy(WETH,TICK,f.other.address)).to.be.revertedWith("Observed pool mismatch");
        await f.factory.setPool(USDC,WETH,TICK,ethers.ZeroAddress);
        await expect(f.adapterFactory.deploy(WETH,TICK,ethers.ZeroAddress)).to.be.revertedWith("Pool not registered");
        await f.factory.setPool(USDC,WETH,TICK,f.other.address);
        await expect(f.adapterFactory.deploy(WETH,TICK,f.other.address)).to.be.revertedWith("Pool not registered");
        const wrong=await (await ethers.getContractFactory("ResearchSlipstreamPoolFixture")).deploy(FACTORY,...sorted(USDC,WETH),200);
        await f.factory.setPool(USDC,WETH,TICK,await wrong.getAddress());
        await expect(f.adapterFactory.deploy(WETH,TICK,await wrong.getAddress())).to.be.revertedWith("Pool identity mismatch");
        await f.factory.setPool(USDC,WETH,TICK,f.poolAddress);
        await f.router.setWrongFactory(true);
        await expect(f.adapterFactory.deploy(WETH,TICK,f.poolAddress)).to.be.revertedWith("Router identity mismatch");
        await f.router.setWrongFactory(false);
        await ethers.provider.send("hardhat_setCode",[ROUTER,"0x"]);
        await expect(f.adapterFactory.deploy(WETH,TICK,f.poolAddress)).to.be.revertedWith("Missing local protocol code");
    });
    it("refuses registration changes, unrelated pair, recipient substitution, unsafe amounts or oversized payer allowance",async()=>{
        const f=await loadFixture(fixture);
        await expect(f.adapter.swap(USDC,CBBTC,AMOUNT,AMOUNT,f.owner.address)).to.be.revertedWith("Unsupported pair");
        await expect(f.adapter.swap(USDC,WETH,AMOUNT,AMOUNT,f.other.address)).to.be.revertedWith("Invalid swap");
        await expect(f.adapter.swap(USDC,WETH,0,AMOUNT,f.owner.address)).to.be.revertedWith("Invalid swap");
        await expect(f.adapter.swap(USDC,WETH,1n<<255n,AMOUNT,f.owner.address)).to.be.revertedWith("Invalid swap");
        await expect(f.adapter.swap(USDC,WETH,AMOUNT,0,f.owner.address)).to.be.revertedWith("Invalid swap");
        await f.input.approve(f.adapterAddress,AMOUNT+1n);
        await expect(f.adapter.swap(USDC,WETH,AMOUNT,AMOUNT,f.owner.address)).to.be.revertedWith("Exact payer allowance required");
        await f.input.approve(f.adapterAddress,AMOUNT);
        await f.factory.setPool(USDC,WETH,TICK,ethers.ZeroAddress);
        await expect(f.adapter.swap(USDC,WETH,AMOUNT,AMOUNT,f.owner.address)).to.be.revertedWith("Pool registration changed");
        await expectBefore(f);
    });
    it("rolls back partial input, false output, underpayment, direct input refund and floor breach",async()=>{
        const cases:[[number,string],[number,string],[number,string],[number,string],[number,string]]=[
            [1,"Input not consumed exactly"],[2,"Output mismatch"],[3,"Output mismatch"],[4,"Input not consumed exactly"],[5,"Output mismatch"]
        ];
        for(const [fault,reason] of cases){
            const f=await loadFixture(fixture);
            await f.router.setFault(fault);
            await expect(f.adapter.swap(USDC,WETH,AMOUNT,AMOUNT,f.owner.address)).to.be.revertedWith(reason);
            await expectBefore(f);
            expect(await f.output.balanceOf(ROUTER)).to.equal(AMOUNT);
            expect(await f.input.balanceOf(ROUTER)).to.equal(0n);
        }
    });
    it("rolls back bad input transfer and sticky payer/router allowances",async()=>{
        for(const mode of ["transfer","payer","router"]){
            const f=await loadFixture(fixture);
            if(mode==="transfer")await f.input.setPayoutFault(f.owner.address,f.adapterAddress,1);
            if(mode==="payer")await f.input.setStickyApproval(f.owner.address,f.adapterAddress);
            if(mode==="router")await f.input.setStickyApproval(f.adapterAddress,ROUTER);
            const reason=mode==="transfer"?"Input transfer mismatch":mode==="payer"?"Payer allowance remains":"Router allowance remains";
            await expect(f.adapter.swap(USDC,WETH,AMOUNT,AMOUNT,f.owner.address)).to.be.revertedWith(reason);
            await expectBefore(f);
        }
    });
});

import { expect } from "chai";
import { ethers } from "hardhat";
import { readFileSync } from "node:fs";
const solc = require("solc");

// Non-forked local boundary checks only. The independent fork benchmark is
// responsible for actual Manager state, accounting and Morpho repayment.
describe("V4 published-cycle local probe boundary",function(){
  const source="contracts/research/LocalV4PublishedCycleProbe.sol";
  let artifact:any;
  before(async()=>{
    expect((await ethers.provider.getNetwork()).chainId).to.equal(31337n);
    const metadata=await ethers.provider.send("hardhat_metadata",[]);
    expect(metadata.forkedNetwork).to.equal(undefined);
    // Compile in memory with the installed offline compiler; never fetch a
    // compiler or overwrite existing shared artifacts.
    const out=JSON.parse(solc.compile(JSON.stringify({language:"Solidity",sources:{[source]:{content:readFileSync(source,"utf8")}},settings:{optimizer:{enabled:true,runs:200},evmVersion:"cancun",outputSelection:{"*":{"*":["abi","evm.bytecode.object","evm.deployedBytecode.object"]}}}})));
    expect((out.errors??[]).filter((x:any)=>x.severity==="error")).to.deep.equal([]);
    artifact=out.contracts[source].LocalV4PublishedCycleProbe;
    expect(artifact.evm.bytecode.object.length).to.be.greaterThan(0);
    expect(artifact.evm.deployedBytecode.object.length/2).to.be.lessThan(24576);
    const manager=new ethers.Interface(out.contracts[source].IV4CycleManager.abi);
    expect(manager.getFunction("unlock")!.selector).to.equal(ethers.id("unlock(bytes)").slice(0,10));
    expect(manager.getFunction("swap")!.selector).to.equal(ethers.id("swap((address,address,uint24,int24,address),(bool,int256,uint160),bytes)").slice(0,10));
    expect(manager.getFunction("settle")!.selector).to.equal(ethers.id("settle()").slice(0,10));
    expect(manager.getFunction("take")!.selector).to.equal(ethers.id("take(address,address,uint256)").slice(0,10));
  });
  it("exposes only fixed entrypoints and exact authenticated callbacks, no value, arbitrary target, or withdrawal",()=>{
    const f=artifact.abi.filter((x:any)=>x.type==="function");
    expect(f.filter((x:any)=>x.stateMutability!=="view"&&x.stateMutability!=="pure").map((x:any)=>x.name).sort()).to.deep.equal(["onMorphoFlashLoan","run","runDirect","unlockCallback"]);
    expect(f.every((x:any)=>x.stateMutability!=="payable")).to.equal(true);
    expect(artifact.abi.filter((x:any)=>["receive","fallback"].includes(x.type))).to.deep.equal([]);
    expect(artifact.abi.find((x:any)=>x.type==="constructor").inputs).to.deep.equal([]);
  });
  it("refuses deployment on empty disposable local chain rather than fabricating Base state",async()=>{
    expect(await ethers.provider.getCode("0x498581fF718922c3f8e6A244956aF099B2652b2b")).to.equal("0x");
    const [localOwner]=await ethers.getSigners();
    const factory=new ethers.ContractFactory(artifact.abi,"0x"+artifact.evm.bytecode.object,localOwner);
    await expect(factory.deploy()).to.be.revertedWithCustomError(factory,"Boundary");
  });
});

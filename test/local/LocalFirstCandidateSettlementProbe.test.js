const { expect } = require("chai");
const { ethers } = require("hardhat");
const { readFileSync } = require("node:fs");
const { createHash } = require("node:crypto");
const solc = require("solc");

// Synthetic empty-chain and offline ABI/compiler checks only. No fork,
// storage/state overrides, impersonation, token funding or settlement claim.
describe("First candidate historical settlement probe: synthetic boundary tests", () => {
  const sourcePath = "contracts/research/LocalFirstCandidateSettlementProbe.sol";
  const sourceSHA = "343094f222d7ded5e96f0ed5c8fc2f7296b6d5765ac10dfa825c13906482d4f9";
  const creationKeccak = "0x18b14caf50714df139f0a25bdc681b4c9850799a6ccade2feea0d1a42329b984";
  const templateRuntimeKeccak = "0x0d9fa527c52e3663ad35bd3a719f4af93b400384ec25fab54dbfb7175373dd9b";
  let artifact, outputs;
  before(async () => {
    expect((await ethers.provider.getNetwork()).chainId).to.equal(31337n);
    expect((await ethers.provider.send("hardhat_metadata", [])).forkedNetwork).to.equal(undefined);
    expect(solc.version()).to.equal("0.8.26+commit.8a97fa7a.Emscripten.clang");
    const source = readFileSync(sourcePath);
    expect(createHash("sha256").update(source).digest("hex")).to.equal(sourceSHA);
    const input = {language:"Solidity", sources:{[sourcePath]:{content:source.toString("utf8")}},
      settings:{optimizer:{enabled:true,runs:200},evmVersion:"cancun",
        outputSelection:{"*":{"*":["abi","evm.bytecode.object","evm.deployedBytecode.object","evm.deployedBytecode.immutableReferences"]}}}};
    const out = JSON.parse(solc.compile(JSON.stringify(input)));
    expect((out.errors || []).filter(x=>x.severity==="error")).to.deep.equal([]);
    outputs = out.contracts[sourcePath]; artifact = outputs.LocalFirstCandidateSettlementProbe;
  });
  it("reproduces the pinned bytecode/immutable template without writing artifacts", () => {
    expect(artifact.evm.bytecode.object.length/2).to.equal(13902);
    expect(ethers.keccak256("0x"+artifact.evm.bytecode.object)).to.equal(creationKeccak);
    expect(artifact.evm.deployedBytecode.object.length/2).to.equal(10174);
    expect(ethers.keccak256("0x"+artifact.evm.deployedBytecode.object)).to.equal(templateRuntimeKeccak);
    const refs=Object.values(artifact.evm.deployedBytecode.immutableReferences);
    expect(refs.length).to.equal(1); expect(refs[0].length).to.equal(5);
    for(const r of refs[0]) {
      expect(r.length).to.equal(32);
      expect(artifact.evm.deployedBytecode.object.slice(r.start*2,(r.start+r.length)*2)).to.equal("0".repeat(64));
    }
  });
  it("exposes only a zero-argument fixed run and callback entry points, no payable or token funding paths", () => {
    const abi=artifact.abi;
    const writers=abi.filter(x=>x.type==="function" && !["view","pure"].includes(x.stateMutability));
    expect(writers.map(x=>x.name).sort()).to.deep.equal(["run","uniswapV3SwapCallback","unlockCallback"]);
    expect(abi.filter(x=>["receive","fallback"].includes(x.type))).to.deep.equal([]);
    expect(abi.every(x=>x.stateMutability!=="payable")).to.equal(true);
    expect(abi.find(x=>x.type==="constructor").inputs).to.deep.equal([]);
    expect(writers.find(x=>x.name==="run").inputs).to.deep.equal([]);
    const i=new ethers.Interface(abi);
    expect(i.getFunction("uniswapV3SwapCallback").selector).to.equal("0xfa461e33");
    expect(i.getFunction("unlockCallback").selector).to.equal(ethers.id("unlockCallback(bytes)").slice(0,10));
    const e=i.getEvent("SettlementObserved");
    expect(e.inputs.map(x=>x.type)).to.deep.equal(["uint256","uint256","uint256","uint256"]);
    expect(e.inputs.map(x=>x.name)).to.deep.equal(["inputUsdc","intermediateAxis","returnedUsdc","residualUsdc"]);
    expect(e.inputs.every(x=>!x.indexed)).to.equal(true);
  });
  it("fixes source-specific V3/V4 swap ABI and ERC20 transfer-only surface", () => {
    const v3=new ethers.Interface(outputs.IFirstCandidateV3.abi);
    const v4=new ethers.Interface(outputs.IFirstCandidateManager.abi);
    const erc=new ethers.Interface(outputs.IFirstCandidateToken.abi);
    expect(v3.getFunction("swap").selector).to.equal(ethers.id("swap(address,bool,int256,uint160,bytes)").slice(0,10));
    expect(v4.getFunction("swap").selector).to.equal(ethers.id("swap((address,address,uint24,int24,address),(bool,int256,uint160),bytes)").slice(0,10));
    for(const f of ["unlock(bytes)","sync(address)","settle()","take(address,address,uint256)"]) {
      expect(v4.getFunction(f).selector).to.equal(ethers.id(f).slice(0,10));
    }
    expect(erc.getFunction("transfer").selector).to.equal("0xa9059cbb");
    expect(erc.hasFunction("transferFrom")).to.equal(false);
    expect(erc.hasFunction("approve")).to.equal(false);
  });
  it("refuses deployment on the synthetic non-fork node without modifying any contract state", async () => {
    for (const fixed of [
      "0xe1bfc5ada1125718b53b2affc638ba9981f6070f",
      "0x498581ff718922c3f8e6a244956af099b2652b2b",
      "0xb0b24b89db0dafbe43c5b40226b63a179f592880",
      "0x5be75e3b0aff5d1a042a5363ae36acb1d6d755ea",
      "0x833589fcd6edb6e08f4c7c32d4f71b54bda02913"
    ]) expect(await ethers.provider.getCode(fixed)).to.equal("0x");
    const [fixtureOwner]=await ethers.getSigners();
    const factory=new ethers.ContractFactory(artifact.abi,"0x"+artifact.evm.bytecode.object,fixtureOwner);
    const predicted=ethers.getCreateAddress({from:await fixtureOwner.getAddress(),nonce:await fixtureOwner.getNonce()});
    // EVM estimation simulates constructor rejection locally, sends no tx.
    const creation=await factory.getDeployTransaction();
    await expect(ethers.provider.estimateGas({...creation,from:await fixtureOwner.getAddress()})).to.be.revertedWithCustomError(factory,"Boundary");
    expect(await ethers.provider.getCode(predicted)).to.equal("0x");
  });
});

// SPDX-License-Identifier: MIT
pragma solidity 0.8.10;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "./LocalBasePancakeAdapter.sol";

// Test-only local synthetic ABI stand-ins, never public protocol substitutes.
// Tests inject this runtime code into EMPTY fixed-address accounts only on
// the ephemeral non-forked Hardhat chain.
contract ResearchPancakeFactory is IPancakeResearchFactory {
    mapping(address=>mapping(address=>mapping(uint24=>address))) private pools;
    constructor(){require(block.chainid==31337,"Local mock only");}
    function setPool(address a,address b,uint24 fee,address pool) external {
        require(block.chainid==31337,"Local mock only");
        pools[a][b][fee]=pool;pools[b][a][fee]=pool;
    }
    function getPool(address a,address b,uint24 fee) external view override returns(address) {
        require(block.chainid==31337,"Local mock only");
        return pools[a][b][fee];
    }
}

contract ResearchPancakePool is IPancakeResearchPool {
    address public immutable override factory;
    address public immutable override token0;
    address public immutable override token1;
    uint24 public immutable override fee;
    constructor(address factory_,address a,address b,uint24 fee_){
        require(block.chainid==31337,"Local mock only");
        factory=factory_;token0=a<b?a:b;token1=a<b?b:a;fee=fee_;
    }
}

contract ResearchPancakeRouter is IPancakeResearchRouter {
    using SafeERC20 for IERC20;
    address public immutable override factory;
    uint8 public fault; // 1 partial input; 2 dishonest stated output; 3 short output
    uint24 public lastFee;
    uint256 public lastDeadline;
    uint256 public lastAmount;
    uint256 public lastMinOut;
    uint160 public lastPriceLimit;
    address public lastTokenIn;
    address public lastTokenOut;
    address public lastRecipient;

    constructor(address factory_){
        require(block.chainid==31337,"Local mock only");
        factory=factory_;
    }
    function setFault(uint8 fault_) external {
        require(block.chainid==31337&&fault_<=3,"Local mock only or invalid fault");
        fault=fault_;
    }
    function exactInputSingle(Params calldata p) external payable override returns(uint256) {
        require(block.chainid==31337,"Local mock only");
        require(msg.value==0&&p.deadline==block.timestamp&&p.sqrtPriceLimitX96==0,"Test ABI mismatch");
        require(IPancakeResearchFactory(factory).getPool(p.tokenIn,p.tokenOut,p.fee)!=address(0),"Test missing pool");
        require(p.amountIn>=p.amountOutMinimum,"Test slippage");
        lastTokenIn=p.tokenIn;lastTokenOut=p.tokenOut;lastFee=p.fee;lastRecipient=p.recipient;
        lastDeadline=p.deadline;lastAmount=p.amountIn;lastMinOut=p.amountOutMinimum;lastPriceLimit=p.sqrtPriceLimitX96;
        IERC20(p.tokenIn).safeTransferFrom(msg.sender,address(this),p.amountIn-(fault==1?1:0));
        IERC20(p.tokenOut).safeTransfer(p.recipient,p.amountIn-(fault==3?1:0));
        return p.amountIn+(fault==2?1:0);
    }
}

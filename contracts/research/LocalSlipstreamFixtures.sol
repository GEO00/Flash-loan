// SPDX-License-Identifier: MIT
pragma solidity 0.8.10;
import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "./LocalBaseSlipstreamAdapter.sol";

// Deliberately synthetic fixture code. Only an empty Hardhat chain may use
// it; no real Base or locally forked protocol state should be overwritten.
contract ResearchSlipstreamFactoryFixture {
    mapping(address=>mapping(address=>mapping(int24=>address))) public getPool;
    constructor(){require(block.chainid==31337,"Local fixture only");}
    function setPool(address a,address b,int24 spacing,address pool) external {
        require(block.chainid==31337,"Local fixture only");
        getPool[a][b][spacing]=pool;
        getPool[b][a][spacing]=pool;
    }
}

contract ResearchSlipstreamPoolFixture {
    address public immutable factory;
    address public immutable token0;
    address public immutable token1;
    int24 public immutable tickSpacing;
    constructor(address f,address a,address b,int24 spacing) {
        require(block.chainid==31337,"Local fixture only");
        factory=f;token0=a;token1=b;tickSpacing=spacing;
    }
}

contract ResearchSlipstreamRouterFixture is ILocalSlipstreamRouter {
    using SafeERC20 for IERC20;
    address private constant FACTORY=0x5e7BB104d84c7CB9B682AaC2F3d509f5F406809A;
    address public constant override WETH9=0x4200000000000000000000000000000000000006;
    uint8 public fault;
    bool public wrongFactory;
    constructor(){require(block.chainid==31337,"Local fixture only");}
    function factory() external view override returns(address){return wrongFactory?address(1):FACTORY;}
    function setWrongFactory(bool wrong) external {require(block.chainid==31337,"Local fixture only");wrongFactory=wrong;}
    function setFault(uint8 value) external {require(block.chainid==31337 && value<=5,"Invalid fixture fault");fault=value;}

    function exactInputSingle(ExactInputSingleParams calldata p) external payable override returns(uint256) {
        require(block.chainid==31337,"Local fixture only");
        require(msg.value==0 && p.deadline==block.timestamp && p.sqrtPriceLimitX96==0,"Fixture ABI values");
        require(p.recipient!=address(0) && p.amountIn>1 && p.amountOutMinimum>0,"Fixture invalid swap");
        require(ILocalSlipstreamFactory(FACTORY).getPool(p.tokenIn,p.tokenOut,p.tickSpacing)!=address(0),"Fixture missing pool");
        uint256 consumed=fault==1?p.amountIn-1:p.amountIn;
        uint256 delivered=(fault==3||fault==5)?p.amountIn-1:p.amountIn;
        IERC20(p.tokenIn).safeTransferFrom(msg.sender,address(this),consumed);
        IERC20(p.tokenOut).safeTransfer(p.recipient,delivered);
        if(fault==4)IERC20(p.tokenIn).safeTransfer(p.recipient,1);
        if(fault==2)return delivered+1;
        if(fault==3)return p.amountIn;
        return delivered;
    }
}

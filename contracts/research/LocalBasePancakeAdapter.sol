// SPDX-License-Identifier: MIT
pragma solidity 0.8.10;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/security/ReentrancyGuard.sol";

// Fixed Base deployment addresses and exact Pancake V3 interface sources:
// https://developer.pancakeswap.finance/contracts/v3/addresses
// https://github.com/pancakeswap/pancake-v3-contracts/blob/main/projects/v3-periphery/contracts/interfaces/ISwapRouter.sol
// https://github.com/pancakeswap/pancake-v3-contracts/blob/main/projects/v3-periphery/contracts/base/PeripheryImmutableState.sol
// https://github.com/pancakeswap/pancake-v3-contracts/blob/main/projects/v3-core/contracts/PancakeV3Factory.sol
interface IPancakeResearchFactory {
    function getPool(address tokenA,address tokenB,uint24 fee) external view returns(address);
}
interface IPancakeResearchPool {
    function factory() external view returns(address);
    function token0() external view returns(address);
    function token1() external view returns(address);
    function fee() external view returns(uint24);
}
interface IPancakeResearchRouter {
    struct Params {
        address tokenIn;
        address tokenOut;
        uint24 fee;
        address recipient;
        uint256 deadline;
        uint256 amountIn;
        uint256 amountOutMinimum;
        uint160 sqrtPriceLimitX96;
    }
    function factory() external view returns(address);
    function exactInputSingle(Params calldata params) external payable returns(uint256 amountOut);
}

/// @notice Isolated local-chain-only research adapter. Not a deployable
/// mainnet/testnet integration, trade strategy, or proof of profitability.
/// @dev One immutable native USDC pair, one documented fee, one exact expected
/// registered pool. No arbitrary calldata, target, recipient, paths or assets.
contract LocalBasePancakeAdapter is ReentrancyGuard {
    using SafeERC20 for IERC20;
    address public constant USDC=0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913;
    address public constant WETH=0x4200000000000000000000000000000000000006;
    address public constant CBBTC=0xcbB7C0000aB88B473b1f5aFd9ef808440eed33Bf;
    address public constant EURC=0x60a3E35Cc302bFA44Cb288Bc5a4F316Fdb1adb42;
    address public constant USDBC=0xd9aAEc86B65D86f6A7B5B1b0c42FFA531710b6CA;
    address public constant FACTORY=0x0BFbCF9fa4f9C56B0F40a671Ad40E0805A091865;
    address public constant ROUTER=0x1b81D678ffb9C0263b24A97847620C99d213eB14;

    address public immutable intermediate;
    uint24 public immutable fee;
    address public immutable poolAddress;
    struct Balances {
        uint256 adapterIn;
        uint256 adapterOut;
        uint256 callerIn;
        uint256 callerOut;
    }

    constructor(address intermediate_,uint24 fee_,address expectedPool_) {
        require(block.chainid==31337,"Local Base fork only");
        require(intermediate_==WETH||intermediate_==CBBTC||intermediate_==EURC||intermediate_==USDBC,"Unsupported pair");
        require(fee_==100||fee_==500||fee_==2500||fee_==10000,"Unsupported fee");
        require(FACTORY.code.length>0&&ROUTER.code.length>0&&USDC.code.length>0&&intermediate_.code.length>0,"Missing protocol or token code");
        require(IPancakeResearchRouter(ROUTER).factory()==FACTORY,"Router factory mismatch");
        address registered=IPancakeResearchFactory(FACTORY).getPool(USDC,intermediate_,fee_);
        require(registered!=address(0)&&registered==expectedPool_&&registered.code.length>0,"Pool registration mismatch");
        require(registered!=USDC&&registered!=intermediate_&&registered!=FACTORY&&registered!=ROUTER,"Unexpected pool identity");
        IPancakeResearchPool identity=IPancakeResearchPool(registered);
        address token0=USDC<intermediate_?USDC:intermediate_;
        address token1=USDC<intermediate_?intermediate_:USDC;
        require(identity.factory()==FACTORY&&identity.token0()==token0&&identity.token1()==token1&&identity.fee()==fee_,"Pool metadata mismatch");
        intermediate=intermediate_;
        fee=fee_;
        poolAddress=registered;
    }

    function swap(address tokenIn,address tokenOut,uint256 amountIn,uint256 minOut,address recipient)
        external nonReentrant returns(uint256 output)
    {
        require(block.chainid==31337,"Local Base fork only");
        require(recipient==msg.sender&&amountIn>0&&amountIn<=uint256(type(int256).max)&&minOut>0,"Invalid swap");
        require((tokenIn==USDC&&tokenOut==intermediate)||(tokenIn==intermediate&&tokenOut==USDC),"Unsupported pair");
        require(poolAddress.code.length>0&&IPancakeResearchFactory(FACTORY).getPool(USDC,intermediate,fee)==poolAddress,"Pool registration changed");
        IERC20 input=IERC20(tokenIn);
        IERC20 out=IERC20(tokenOut);
        Balances memory before=Balances(input.balanceOf(address(this)),out.balanceOf(address(this)),
            input.balanceOf(msg.sender),out.balanceOf(msg.sender));
        require(before.callerIn>=amountIn,"Insufficient caller input");
        require(input.allowance(address(this),ROUTER)==0,"Prior router allowance");
        input.safeTransferFrom(msg.sender,address(this),amountIn);
        require(input.balanceOf(address(this))==before.adapterIn+amountIn&&input.balanceOf(msg.sender)==before.callerIn-amountIn,"Input transfer mismatch");
        input.safeApprove(ROUTER,amountIn);
        require(input.allowance(address(this),ROUTER)==amountIn,"Router allowance mismatch");
        uint256 stated=IPancakeResearchRouter(ROUTER).exactInputSingle(
            IPancakeResearchRouter.Params(tokenIn,tokenOut,fee,recipient,block.timestamp,amountIn,minOut,0)
        );
        input.safeApprove(ROUTER,0);
        require(input.allowance(address(this),ROUTER)==0,"Router allowance remains");
        require(input.balanceOf(address(this))==before.adapterIn&&input.balanceOf(msg.sender)==before.callerIn-amountIn,"Input not consumed exactly");
        require(out.balanceOf(address(this))==before.adapterOut,"Retained output mismatch");
        uint256 afterOutput=out.balanceOf(recipient);
        require(afterOutput>=before.callerOut,"Output balance decreased");
        output=afterOutput-before.callerOut;
        require(output==stated&&output>=minOut,"Output mismatch");
    }
}

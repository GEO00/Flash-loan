// SPDX-License-Identifier: MIT
pragma solidity 0.8.10;
import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/security/ReentrancyGuard.sol";

interface ILocalSlipstreamFactory {
    function getPool(address tokenA,address tokenB,int24 tickSpacing) external view returns(address);
}
interface ILocalSlipstreamPool {
    function factory() external view returns(address);
    function token0() external view returns(address);
    function token1() external view returns(address);
    function tickSpacing() external view returns(int24);
}
interface ILocalSlipstreamRouter {
    struct ExactInputSingleParams {
        address tokenIn;
        address tokenOut;
        int24 tickSpacing;
        address recipient;
        uint256 deadline;
        uint256 amountIn;
        uint256 amountOutMinimum;
        uint160 sqrtPriceLimitX96;
    }
    function factory() external view returns(address);
    function WETH9() external view returns(address);
    function exactInputSingle(ExactInputSingleParams calldata params) external payable returns(uint256 amountOut);
}

/// @notice Local simulation only. Never deploy this adapter on a public chain.
/// @dev Initial Aerodrome Slipstream Base generation only, native USDC and one
///      allowlisted intermediate asset. No caller-selected router, pool, path,
///      recipient, spacing, calldata or limit.
/// Sources:
/// https://github.com/aerodrome-finance/slipstream#initial-deployment
/// https://github.com/aerodrome-finance/slipstream/blob/main/contracts/periphery/interfaces/ISwapRouter.sol
/// https://github.com/aerodrome-finance/slipstream/blob/main/contracts/core/interfaces/pool/ICLPoolConstants.sol
/// https://github.com/aerodrome-finance/slipstream/blob/main/contracts/periphery/base/PeripheryImmutableState.sol
contract LocalBaseSlipstreamAdapter is ReentrancyGuard {
    using SafeERC20 for IERC20;

    address public constant USDC=0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913;
    address public constant WETH=0x4200000000000000000000000000000000000006;
    address public constant CBBTC=0xcbB7C0000aB88B473b1f5aFd9ef808440eed33Bf;
    address public constant EURC=0x60a3E35Cc302bFA44Cb288Bc5a4F316Fdb1adb42;
    address public constant USDBC=0xd9aAEc86B65D86f6A7B5B1b0c42FFA531710b6CA;
    address public constant FACTORY=0x5e7BB104d84c7CB9B682AaC2F3d509f5F406809A;
    address public constant ROUTER=0xBE6D8f0d05cC4be24d5167a3eF062215bE6D18a5;

    address public immutable intermediate;
    int24 public immutable tickSpacing;
    address public immutable poolAddress;
    struct BalanceSnapshot { uint256 heldInput; uint256 payerInput; uint256 recipientOutput; uint256 heldOutput; }

    constructor(address intermediate_,int24 tickSpacing_,address expectedPool_) {
        require(block.chainid==31337,"Local Base fork only");
        require(intermediate_==WETH || intermediate_==CBBTC || intermediate_==EURC || intermediate_==USDBC,"Unsupported intermediate");
        require(tickSpacing_==1 || tickSpacing_==50 || tickSpacing_==100 || tickSpacing_==200 || tickSpacing_==2000,"Unsupported tick spacing");
        require(USDC.code.length>0 && intermediate_.code.length>0 && FACTORY.code.length>0 && ROUTER.code.length>0,"Missing local protocol code");
        require(ILocalSlipstreamRouter(ROUTER).factory()==FACTORY && ILocalSlipstreamRouter(ROUTER).WETH9()==WETH,"Router identity mismatch");

        address pool=ILocalSlipstreamFactory(FACTORY).getPool(USDC,intermediate_,tickSpacing_);
        require(pool!=address(0) && pool.code.length>0 && pool!=FACTORY && pool!=ROUTER && pool!=USDC && pool!=intermediate_,"Pool not registered");
        require(pool==expectedPool_,"Observed pool mismatch");
        require(ILocalSlipstreamFactory(FACTORY).getPool(intermediate_,USDC,tickSpacing_)==pool,"Pool registration mismatch");
        (address t0,address t1)=USDC<intermediate_?(USDC,intermediate_):(intermediate_,USDC);
        ILocalSlipstreamPool observed=ILocalSlipstreamPool(pool);
        require(observed.factory()==FACTORY && observed.token0()==t0 && observed.token1()==t1 &&
            observed.tickSpacing()==tickSpacing_,"Pool identity mismatch");
        intermediate=intermediate_;
        tickSpacing=tickSpacing_;
        poolAddress=pool;
    }

    function swap(address tokenIn,address tokenOut,uint256 amountIn,uint256 minOut,address recipient)
        external nonReentrant returns(uint256 output)
    {
        require(block.chainid==31337,"Local Base fork only");
        require(recipient==msg.sender && amountIn>0 && amountIn<=uint256(type(int256).max) && minOut>0,"Invalid swap");
        require((tokenIn==USDC && tokenOut==intermediate)||(tokenIn==intermediate && tokenOut==USDC),"Unsupported pair");
        require(ILocalSlipstreamFactory(FACTORY).getPool(tokenIn,tokenOut,tickSpacing)==poolAddress,"Pool registration changed");

        IERC20 input=IERC20(tokenIn);
        IERC20 out=IERC20(tokenOut);
        BalanceSnapshot memory prior=BalanceSnapshot(input.balanceOf(address(this)),input.balanceOf(msg.sender),
            out.balanceOf(recipient),out.balanceOf(address(this)));
        require(input.allowance(address(this),ROUTER)==0 && out.allowance(address(this),ROUTER)==0,"Prior router allowance");
        require(input.allowance(msg.sender,address(this))==amountIn && prior.payerInput>=amountIn,"Exact payer allowance required");

        input.safeTransferFrom(msg.sender,address(this),amountIn);
        require(input.balanceOf(address(this))==prior.heldInput+amountIn &&
            input.balanceOf(msg.sender)==prior.payerInput-amountIn,"Input transfer mismatch");
        require(input.allowance(msg.sender,address(this))==0,"Payer allowance remains");

        input.safeApprove(ROUTER,amountIn);
        require(input.allowance(address(this),ROUTER)==amountIn,"Router approval mismatch");
        uint256 stated=ILocalSlipstreamRouter(ROUTER).exactInputSingle(
            ILocalSlipstreamRouter.ExactInputSingleParams(tokenIn,tokenOut,tickSpacing,recipient,block.timestamp,amountIn,minOut,0)
        );
        input.safeApprove(ROUTER,0);
        require(input.allowance(address(this),ROUTER)==0 && out.allowance(address(this),ROUTER)==0,"Router allowance remains");
        require(input.balanceOf(address(this))==prior.heldInput && input.balanceOf(msg.sender)==prior.payerInput-amountIn,"Input not consumed exactly");
        require(input.allowance(msg.sender,address(this))==0,"Payer allowance remains");

        uint256 receivedAfter=out.balanceOf(recipient);
        require(receivedAfter>=prior.recipientOutput && out.balanceOf(address(this))==prior.heldOutput,"Output balance mismatch");
        output=receivedAfter-prior.recipientOutput;
        require(output==stated && output>=minOut,"Output mismatch");
    }
}

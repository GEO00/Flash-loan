// SPDX-License-Identifier: MIT
pragma solidity 0.8.10;
import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/security/ReentrancyGuard.sol";

interface ISushiLocalFactory {
    function getPool(address tokenA,address tokenB,uint24 fee) external view returns(address);
}
interface ISushiLocalSwapRouter {
    // The official Sushi V3 SwapRouter uses the deadline-bearing tuple.
    // This is NOT Uniswap's seven-field SwapRouter02 interface.
    struct Params {
        address tokenIn; address tokenOut; uint24 fee; address recipient;
        uint256 deadline; uint256 amountIn; uint256 amountOutMinimum; uint160 sqrtPriceLimitX96;
    }
    function factory() external view returns(address);
    function WETH9() external view returns(address);
    function exactInputSingle(Params calldata params) external payable returns(uint256);
}

/// @notice Fixed-pair, fixed-pool research for disposable chain 31337 only.
/// @dev No arbitrary destination, router, calldata, fee, token or external target.
///      Official deployment and ABI: docs/evidence/SUSHI_LOCAL_ADAPTER.md.
contract LocalBaseSushiAdapter is ReentrancyGuard {
    using SafeERC20 for IERC20;
    address public constant USDC=0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913;
    address public constant WETH=0x4200000000000000000000000000000000000006;
    address public constant CBBTC=0xcbB7C0000aB88B473b1f5aFd9ef808440eed33Bf;
    address public constant EURC=0x60a3E35Cc302bFA44Cb288Bc5a4F316Fdb1adb42;
    address public constant USDBC=0xd9aAEc86B65D86f6A7B5B1b0c42FFA531710b6CA;
    address public constant FACTORY=0xc35DADB65012eC5796536bD9864eD8773aBc74C4;
    address public constant ROUTER=0xFB7eF66a7e61224DD6FcD0D7d9C3be5C8B049b9f;
    bytes32 private constant INIT_CODE_HASH=0xe34f199b19b2b4f47f68442619d555527d244f78a3297ea89325f843f87b8b54;

    address public immutable intermediate;
    uint24 public immutable fee;
    address public immutable poolAddress;

    struct Balances {
        uint256 adapterInput;
        uint256 callerInput;
        uint256 adapterOutput;
        uint256 callerOutput;
    }

    constructor(address intermediate_,uint24 fee_,address expectedPool_) {
        require(block.chainid==31337,"Local Base fork only");
        require(intermediate_==WETH || intermediate_==CBBTC || intermediate_==EURC || intermediate_==USDBC,"Unsupported pair");
        require(fee_==100 || fee_==500 || fee_==3000 || fee_==10000,"Unsupported fee");
        require(USDC.code.length>0 && intermediate_.code.length>0 && FACTORY.code.length>0 && ROUTER.code.length>0,"Missing protocol code");
        require(ISushiLocalSwapRouter(ROUTER).factory()==FACTORY && ISushiLocalSwapRouter(ROUTER).WETH9()==WETH,"Router binding mismatch");
        require(expectedPool_!=address(0) && expectedPool_.code.length>0 &&
                ISushiLocalFactory(FACTORY).getPool(USDC,intermediate_,fee_)==expectedPool_ &&
                _computedPool(intermediate_,fee_)==expectedPool_,"Pool registration mismatch");
        intermediate=intermediate_;
        fee=fee_;
        poolAddress=expectedPool_;
    }

    function _computedPool(address intermediate_,uint24 fee_) private pure returns(address) {
        (address token0,address token1)=USDC<intermediate_?(USDC,intermediate_):(intermediate_,USDC);
        return address(uint160(uint256(keccak256(abi.encodePacked(
            hex"ff",FACTORY,keccak256(abi.encode(token0,token1,fee_)),INIT_CODE_HASH
        )))));
    }

    function _verifyBindings() private view {
        require(block.chainid==31337,"Local Base fork only");
        require(ROUTER.code.length>0 && FACTORY.code.length>0 && poolAddress.code.length>0,"Missing protocol code");
        require(ISushiLocalSwapRouter(ROUTER).factory()==FACTORY && ISushiLocalSwapRouter(ROUTER).WETH9()==WETH,"Router binding mismatch");
        require(ISushiLocalFactory(FACTORY).getPool(USDC,intermediate,fee)==poolAddress,"Pool registration mismatch");
    }

    function swap(address tokenIn,address tokenOut,uint256 amountIn,uint256 minOut,address recipient)
        external nonReentrant returns(uint256 output)
    {
        require(recipient==msg.sender && amountIn>0 && amountIn<=uint256(type(int256).max) && minOut>0,"Invalid swap");
        require((tokenIn==USDC && tokenOut==intermediate)||(tokenIn==intermediate && tokenOut==USDC),"Unsupported pair");
        _verifyBindings();
        IERC20 input=IERC20(tokenIn); IERC20 out=IERC20(tokenOut);
        Balances memory before_=Balances(
            input.balanceOf(address(this)),input.balanceOf(msg.sender),
            out.balanceOf(address(this)),out.balanceOf(recipient)
        );
        require(before_.callerInput>=amountIn,"Insufficient caller balance");
        require(input.allowance(msg.sender,address(this))==amountIn,"Caller approval must be exact");
        require(input.allowance(address(this),ROUTER)==0,"Prior router allowance");
        input.safeTransferFrom(msg.sender,address(this),amountIn);
        require(input.balanceOf(address(this))==before_.adapterInput+amountIn &&
                input.balanceOf(msg.sender)==before_.callerInput-amountIn,"Input transfer mismatch");
        require(input.allowance(msg.sender,address(this))==0,"Caller allowance remains");
        input.safeApprove(ROUTER,amountIn);
        uint256 stated=ISushiLocalSwapRouter(ROUTER).exactInputSingle(
            ISushiLocalSwapRouter.Params(tokenIn,tokenOut,fee,recipient,block.timestamp,amountIn,minOut,0)
        );
        input.safeApprove(ROUTER,0);
        require(input.allowance(address(this),ROUTER)==0,"Router allowance remains");
        require(input.allowance(msg.sender,address(this))==0,"Caller allowance remains");
        require(input.balanceOf(address(this))==before_.adapterInput &&
                input.balanceOf(msg.sender)==before_.callerInput-amountIn,"Input not consumed exactly");
        require(out.balanceOf(address(this))==before_.adapterOutput,"Retained output changed");
        output=out.balanceOf(recipient)-before_.callerOutput;
        require(output==stated && output>=minOut,"Output mismatch");
    }
}

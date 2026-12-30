// SPDX-License-Identifier: MIT
pragma solidity 0.8.10;
import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/security/ReentrancyGuard.sol";

interface IBaseV3Router {
    struct Params {
        address tokenIn; address tokenOut; uint24 fee; address recipient;
        uint256 amountIn; uint256 amountOutMinimum; uint160 sqrtPriceLimitX96;
    }
    function exactInputSingle(Params calldata params) external payable returns(uint256);
}
interface IBaseAerodromeRouter {
    struct Route { address from; address to; bool stable; address factory; }
    function swapExactTokensForTokens(uint256 amountIn,uint256 amountOutMin,Route[] calldata routes,address to,uint256 deadline) external returns(uint256[] memory);
}
/// Local-fork adapter research only. Immutable public Base protocol addresses and pair.
/// No arbitrary recipient, path, token, router, approvals or raw calldata.
abstract contract LocalBaseAdapter is ReentrancyGuard {
    using SafeERC20 for IERC20;
    address internal constant USDC=0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913;
    address internal constant WETH=0x4200000000000000000000000000000000000006;
    address internal immutable router;
    constructor(address router_) {
        require(block.chainid==31337 && router_.code.length>0,"Local Base fork only");
        router=router_;
    }
    function swap(address tokenIn,address tokenOut,uint256 amountIn,uint256 minOut,address recipient) external nonReentrant returns(uint256 output) {
        require(recipient==msg.sender && amountIn>0 && minOut>0,"Invalid swap");
        require((tokenIn==USDC && tokenOut==WETH)||(tokenIn==WETH && tokenOut==USDC),"Unsupported pair");
        IERC20 input=IERC20(tokenIn); IERC20 out=IERC20(tokenOut);
        uint256 beforeInput=input.balanceOf(address(this));
        uint256 beforeOut=out.balanceOf(recipient);
        require(input.allowance(address(this),router)==0,"Prior router allowance");
        input.safeTransferFrom(msg.sender,address(this),amountIn);
        require(input.balanceOf(address(this))==beforeInput+amountIn,"Input transfer mismatch");
        input.safeApprove(router,amountIn);
        uint256 stated=_execute(tokenIn,tokenOut,amountIn,minOut,recipient);
        input.safeApprove(router,0);
        require(input.allowance(address(this),router)==0,"Router allowance remains");
        require(input.balanceOf(address(this))==beforeInput,"Input not consumed exactly");
        output=out.balanceOf(recipient)-beforeOut;
        require(output==stated && output>=minOut,"Output mismatch");
    }
    function _execute(address tokenIn,address tokenOut,uint256 amountIn,uint256 minOut,address recipient) internal virtual returns(uint256);
}
contract LocalBaseUniswapAdapter is LocalBaseAdapter {
    constructor() LocalBaseAdapter(0x2626664c2603336E57B271c5C0b26F421741e481) {}
    function _execute(address tokenIn,address tokenOut,uint256 amountIn,uint256 minOut,address recipient) internal override returns(uint256) {
        return IBaseV3Router(router).exactInputSingle(IBaseV3Router.Params(tokenIn,tokenOut,500,recipient,amountIn,minOut,0));
    }
}
contract LocalBaseAerodromeAdapter is LocalBaseAdapter {
    address private constant FACTORY=0x420DD381b31aEf6683db6B902084cB0FFECe40Da;
    constructor() LocalBaseAdapter(0xcF77a3Ba9A5CA399B7c97c74d54e5b1Beb874E43) {}
    function _execute(address tokenIn,address tokenOut,uint256 amountIn,uint256 minOut,address recipient) internal override returns(uint256) {
        IBaseAerodromeRouter.Route[] memory routes=new IBaseAerodromeRouter.Route[](1);
        routes[0]=IBaseAerodromeRouter.Route(tokenIn,tokenOut,false,FACTORY);
        uint256[] memory out=IBaseAerodromeRouter(router).swapExactTokensForTokens(amountIn,minOut,routes,recipient,block.timestamp);
        require(out.length==2 && out[0]==amountIn,"Unexpected route amounts");
        return out[1];
    }
}

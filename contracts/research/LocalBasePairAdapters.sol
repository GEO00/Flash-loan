// SPDX-License-Identifier: MIT
pragma solidity 0.8.10;

import "./LocalBaseAdapters.sol";
import "@openzeppelin/contracts/token/ERC20/extensions/IERC20Metadata.sol";

interface IBasePairV3Factory {
    function getPool(address tokenA,address tokenB,uint24 fee) external view returns(address);
}
interface IBasePairV3RouterState {
    function factory() external view returns(address);
}
interface IBasePairAeroFactory {
    function getPool(address tokenA,address tokenB,bool stable) external view returns(address);
    function isPool(address pool) external view returns(bool);
}
interface IBasePairAeroRouterState {
    function poolFor(address tokenA,address tokenB,bool stable,address factory_) external view returns(address);
}

/// @notice Local 31337 research only; not a production adapter or approved route.
/// @dev Exactly one immutable native-USDC/intermediate pair, setting, official
/// Base router and factory, and expected factory-registered pool address.
/// The factory and router ABI bindings below are fixed, not caller supplied.
/// No arbitrary path, target, recipient or transaction data.
abstract contract LocalBasePairAdapter is ReentrancyGuard {
    using SafeERC20 for IERC20;
    address public constant USDC=0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913;
    address public constant WETH=0x4200000000000000000000000000000000000006;
    address public constant CBBTC=0xcbB7C0000aB88B473b1f5aFd9ef808440eed33Bf;
    address public constant EURC=0x60a3E35Cc302bFA44Cb288Bc5a4F316Fdb1adb42;
    address public constant USDBC=0xd9aAEc86B65D86f6A7B5B1b0c42FFA531710b6CA;
    address private constant AAVE=0xA238Dd80C259a72e81d7e4664a9801593F98d1c5;
    address public immutable intermediate;
    address public immutable router;
    address public immutable factory;
    address public immutable poolAddress;

    constructor(address intermediate_,address router_,address factory_,address expectedPool_) {
        require(block.chainid==31337,"Local Base fork only");
        require(_allowed(intermediate_),"Unsupported intermediate");
        require(router_.code.length>0 && factory_.code.length>0 &&
            USDC.code.length>0 && intermediate_.code.length>0,"Missing Base contract");
        require(expectedPool_.code.length>0 && expectedPool_!=USDC && !_allowed(expectedPool_) &&
            expectedPool_!=AAVE && expectedPool_!=router_ && expectedPool_!=factory_,"Invalid expected pool");
        require(IERC20Metadata(USDC).decimals()==6 &&
            IERC20Metadata(intermediate_).decimals()==_decimals(intermediate_),"Token decimals mismatch");
        intermediate=intermediate_;
        router=router_;
        factory=factory_;
        poolAddress=expectedPool_;
    }
    function _allowed(address token) private pure returns(bool) {
        return token==WETH||token==CBBTC||token==EURC||token==USDBC;
    }
    function _decimals(address token) private pure returns(uint8) {
        if(token==WETH)return 18;
        if(token==CBBTC)return 8;
        return 6;
    }

    function swap(address tokenIn,address tokenOut,uint256 amountIn,uint256 minOut,address recipient)
        external nonReentrant returns(uint256 output)
    {
        require(block.chainid==31337,"Local Base fork only");
        require(recipient==msg.sender && amountIn>0 && minOut>0,"Invalid swap");
        require((tokenIn==USDC&&tokenOut==intermediate)||(tokenIn==intermediate&&tokenOut==USDC),
            "Unsupported pair");
        // Even on a disposable fork, never reuse an adapter if the selected
        // pool registration or router binding has changed since construction.
        _checkRegistration();
        IERC20 input=IERC20(tokenIn);
        IERC20 out=IERC20(tokenOut);
        uint256 adapterInputBefore=input.balanceOf(address(this));
        uint256 adapterOutputBefore=out.balanceOf(address(this));
        uint256 callerInputBefore=input.balanceOf(recipient);
        uint256 callerOutputBefore=out.balanceOf(recipient);
        require(callerInputBefore>=amountIn,"Insufficient caller input");
        require(input.allowance(address(this),router)==0 && out.allowance(address(this),router)==0,
            "Prior router allowance");

        input.safeTransferFrom(msg.sender,address(this),amountIn);
        require(input.balanceOf(address(this))==adapterInputBefore+amountIn &&
            input.balanceOf(recipient)==callerInputBefore-amountIn,"Input transfer mismatch");
        input.safeApprove(router,amountIn);
        require(input.allowance(address(this),router)==amountIn,"Router approval mismatch");
        uint256 stated=_execute(tokenIn,tokenOut,amountIn,minOut,recipient);
        input.safeApprove(router,0);
        require(input.allowance(address(this),router)==0 && out.allowance(address(this),router)==0,
            "Router allowance remains");
        require(input.balanceOf(address(this))==adapterInputBefore &&
            input.balanceOf(recipient)==callerInputBefore-amountIn,"Input not consumed exactly");
        require(out.balanceOf(address(this))==adapterOutputBefore,"Retained output changed");
        uint256 callerOutputAfter=out.balanceOf(recipient);
        require(callerOutputAfter>=callerOutputBefore,"Output mismatch");
        output=callerOutputAfter-callerOutputBefore;
        require(output==stated && output>=minOut,"Output mismatch");
    }
    function _checkRegistration() internal view virtual;
    function _execute(address tokenIn,address tokenOut,uint256 amountIn,uint256 minOut,address recipient)
        internal virtual returns(uint256);
}

contract LocalBasePairUniswapAdapter is LocalBasePairAdapter {
    address private constant ROUTER=0x2626664c2603336E57B271c5C0b26F421741e481;
    address private constant FACTORY=0x33128a8fC17869897dcE68Ed026d694621f6FDfD;
    uint24 public immutable feeTier;

    constructor(address intermediate_,uint24 feeTier_,address expectedPool_)
        LocalBasePairAdapter(intermediate_,ROUTER,FACTORY,expectedPool_)
    {
        require(feeTier_==100||feeTier_==500||feeTier_==3000||feeTier_==10000,"Unsupported fee tier");
        feeTier=feeTier_;
        _requireRegistered(intermediate_,feeTier_,expectedPool_);
    }

    // Official Uniswap V3 factory records both pair orders; SwapRouter02
    // inherits the immutable V3 factory getter and derives the pool from it.
    // https://github.com/Uniswap/v3-core/blob/main/contracts/UniswapV3Factory.sol
    // https://github.com/Uniswap/swap-router-contracts/blob/main/contracts/V3SwapRouter.sol
    function _requireRegistered(address intermediate_,uint24 fee_,address expectedPool_) private view {
        require(IBasePairV3RouterState(ROUTER).factory()==FACTORY,"Router factory mismatch");
        require(expectedPool_.code.length>0 &&
            IBasePairV3Factory(FACTORY).getPool(USDC,intermediate_,fee_)==expectedPool_ &&
            IBasePairV3Factory(FACTORY).getPool(intermediate_,USDC,fee_)==expectedPool_,
            "Pool registration mismatch");
    }
    function _checkRegistration() internal view override {
        _requireRegistered(intermediate,feeTier,poolAddress);
    }
    function _execute(address tokenIn,address tokenOut,uint256 amountIn,uint256 minOut,address recipient)
        internal override returns(uint256)
    {
        return IBaseV3Router(ROUTER).exactInputSingle(
            IBaseV3Router.Params(tokenIn,tokenOut,feeTier,recipient,amountIn,minOut,0));
    }
}

contract LocalBasePairAerodromeAdapter is LocalBasePairAdapter {
    address private constant ROUTER=0xcF77a3Ba9A5CA399B7c97c74d54e5b1Beb874E43;
    address private constant FACTORY=0x420DD381b31aEf6683db6B902084cB0FFECe40Da;
    bool public immutable stable;

    constructor(address intermediate_,bool stable_,address expectedPool_)
        LocalBasePairAdapter(intermediate_,ROUTER,FACTORY,expectedPool_)
    {
        stable=stable_;
        _requireRegistered(intermediate_,stable_,expectedPool_);
    }

    // The official classic router's poolFor reflects the exact execution
    // destination, including factory registry approval and stability setting.
    // https://github.com/aerodrome-finance/contracts/blob/main/contracts/factories/PoolFactory.sol
    // https://github.com/aerodrome-finance/contracts/blob/main/contracts/Router.sol
    function _requireRegistered(address intermediate_,bool stable_,address expectedPool_) private view {
        require(expectedPool_.code.length>0 &&
            IBasePairAeroFactory(FACTORY).getPool(USDC,intermediate_,stable_)==expectedPool_ &&
            IBasePairAeroFactory(FACTORY).getPool(intermediate_,USDC,stable_)==expectedPool_ &&
            IBasePairAeroFactory(FACTORY).isPool(expectedPool_),"Pool registration mismatch");
        require(IBasePairAeroRouterState(ROUTER).poolFor(USDC,intermediate_,stable_,FACTORY)==expectedPool_ &&
            IBasePairAeroRouterState(ROUTER).poolFor(intermediate_,USDC,stable_,FACTORY)==expectedPool_,
            "Router pool mismatch");
    }
    function _checkRegistration() internal view override {
        _requireRegistered(intermediate,stable,poolAddress);
    }
    function _execute(address tokenIn,address tokenOut,uint256 amountIn,uint256 minOut,address recipient)
        internal override returns(uint256)
    {
        IBaseAerodromeRouter.Route[] memory routes=new IBaseAerodromeRouter.Route[](1);
        routes[0]=IBaseAerodromeRouter.Route(tokenIn,tokenOut,stable,FACTORY);
        uint256[] memory amounts=IBaseAerodromeRouter(ROUTER).swapExactTokensForTokens(
            amountIn,minOut,routes,recipient,block.timestamp);
        require(amounts.length==2 && amounts[0]==amountIn,"Unexpected route amounts");
        return amounts[1];
    }
}

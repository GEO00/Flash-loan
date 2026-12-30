// SPDX-License-Identifier: MIT
pragma solidity 0.8.10;
import "./LocalMocks.sol";
import "./LocalBaseAdapters.sol";

/// TEST FIXTURES ONLY. Runtime bytes are installed by tests at fixed addresses
/// on a fresh in-process, non-forked Hardhat 31337 chain. No protocol behavior,
/// exchange price, approval or external deployment is claimed by these mocks.
contract LocalPairFixtureToken is ResearchSettlementToken {
    uint8 private precision;
    constructor() ResearchSettlementToken("Synthetic token","FIXTURE") {}
    function setPrecision(uint8 value) external {precision=value;}
    function decimals() public view override returns(uint8){return precision;}
}
contract LocalPairFixturePool {}

contract LocalPairFixtureV3Factory {
    mapping(address=>mapping(address=>mapping(uint24=>address))) public getPool;
    function setPair(address a,address b,uint24 fee,address pool) external {
        getPool[a][b][fee]=pool;getPool[b][a][fee]=pool;
    }
    function setOneDirection(address a,address b,uint24 fee,address pool) external {
        getPool[a][b][fee]=pool;
    }
}
contract LocalPairFixtureAeroFactory {
    mapping(address=>mapping(address=>mapping(bool=>address))) public getPool;
    mapping(address=>bool) public isPool;
    function setPair(address a,address b,bool stable,address pool) external {
        getPool[a][b][stable]=pool;getPool[b][a][stable]=pool;isPool[pool]=true;
    }
    function setIsPool(address pool,bool registered) external {isPool[pool]=registered;}
}

contract LocalPairFixtureV3Router is IBaseV3Router {
    using SafeERC20 for IERC20;
    address public factory;
    address private tokenA;
    address private tokenB;
    uint24 private fee;
    uint256 private outAmount;
    uint8 private fault;
    function setFactory(address value) external {factory=value;}
    function configure(address a,address b,uint24 fee_,uint256 out_,uint8 fault_) external {
        tokenA=a;tokenB=b;fee=fee_;outAmount=out_;fault=fault_;
    }
    function exactInputSingle(Params calldata p) external payable override returns(uint256) {
        require((p.tokenIn==tokenA&&p.tokenOut==tokenB)||(p.tokenIn==tokenB&&p.tokenOut==tokenA),
            "Fixture pair mismatch");
        require(p.fee==fee && p.sqrtPriceLimitX96==0,"Fixture fee mismatch");
        require(outAmount>=p.amountOutMinimum,"Fixture slippage");
        IERC20(p.tokenIn).safeTransferFrom(msg.sender,address(this),fault==1?p.amountIn-1:p.amountIn);
        IERC20(p.tokenOut).safeTransfer(p.recipient,outAmount);
        return fault==2?outAmount+1:outAmount;
    }
}

contract LocalPairFixtureAeroRouter is IBaseAerodromeRouter {
    using SafeERC20 for IERC20;
    address private tokenA;
    address private tokenB;
    bool private stability;
    address private factory;
    address private pool;
    uint256 private outAmount;
    uint8 private fault;
    function configure(address a,address b,bool stable_,address factory_,address pool_,uint256 out_,uint8 fault_) external {
        tokenA=a;tokenB=b;stability=stable_;factory=factory_;pool=pool_;outAmount=out_;fault=fault_;
    }
    function poolFor(address a,address b,bool stable_,address factory_) external view returns(address) {
        if(!((a==tokenA&&b==tokenB)||(a==tokenB&&b==tokenA))||stable_!=stability||factory_!=factory)
            return address(0);
        return pool;
    }
    function swapExactTokensForTokens(uint256 amountIn,uint256 minOut,Route[] calldata routes,address to,uint256 deadline)
        external override returns(uint256[] memory amounts)
    {
        require(routes.length==1 && deadline==block.timestamp,"Fixture route mismatch");
        Route calldata r=routes[0];
        require(((r.from==tokenA&&r.to==tokenB)||(r.from==tokenB&&r.to==tokenA))&&
            r.stable==stability&&r.factory==factory,"Fixture route mismatch");
        require(outAmount>=minOut,"Fixture slippage");
        IERC20(r.from).safeTransferFrom(msg.sender,address(this),amountIn);
        IERC20(r.to).safeTransfer(to,outAmount);
        if(fault==1){amounts=new uint256[](1);amounts[0]=amountIn;return amounts;}
        amounts=new uint256[](2);amounts[0]=fault==2?amountIn-1:amountIn;amounts[1]=outAmount;
    }
}

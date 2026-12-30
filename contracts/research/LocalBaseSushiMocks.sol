// SPDX-License-Identifier: MIT
pragma solidity 0.8.10;
import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "./LocalBaseSushiAdapter.sol";

/// Synthetic test fixture. A registry mapping and router mock deliberately
/// installed at fixed research addresses on an empty Hardhat chain using
/// hardhat_setCode. No live protocol behavior is asserted.
contract ResearchSushiFactory {
    mapping(bytes32=>address) private pools;
    function key(address a,address b,uint24 fee_) private pure returns(bytes32) {
        return a<b?keccak256(abi.encode(a,b,fee_)):keccak256(abi.encode(b,a,fee_));
    }
    function setPool(address a,address b,uint24 fee_,address pool_) external {
        pools[key(a,b,fee_)]=pool_;
    }
    function getPool(address a,address b,uint24 fee_) external view returns(address) {
        return pools[key(a,b,fee_)];
    }
}
contract ResearchSushiPool {
    function mockMarker() external pure returns(bool) {return true;}
}
contract ResearchSushiRouter is ISushiLocalSwapRouter {
    using SafeERC20 for IERC20;
    address public override factory;
    address public override WETH9;
    uint8 public fault;
    uint24 public expectedFee;
    function configure(address factory_,address weth_,uint24 expectedFee_) external {
        factory=factory_; WETH9=weth_; expectedFee=expectedFee_;
    }
    // 1: partial input; 2: lie about output amount; 3: send output to
    // adapter instead of caller; 4: unrelated retained output donation.
    function setFault(uint8 value) external {fault=value;}
    function exactInputSingle(Params calldata p) external payable override returns(uint256) {
        require(p.deadline==block.timestamp,"Fixture deadline");
        require(p.sqrtPriceLimitX96==0 && p.fee==expectedFee,"Fixture fee/limit");
        require(ISushiLocalFactory(factory).getPool(p.tokenIn,p.tokenOut,p.fee)!=address(0),"Fixture pool");
        require(p.amountIn>=p.amountOutMinimum,"Fixture slippage");
        IERC20(p.tokenIn).safeTransferFrom(msg.sender,address(this),fault==1?p.amountIn-1:p.amountIn);
        IERC20(p.tokenOut).safeTransfer(fault==3?msg.sender:p.recipient,p.amountIn);
        if(fault==4)IERC20(p.tokenOut).safeTransfer(msg.sender,1);
        return fault==2?p.amountIn+1:p.amountIn;
    }
}

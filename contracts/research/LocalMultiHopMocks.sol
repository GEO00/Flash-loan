// SPDX-License-Identifier: MIT
pragma solidity 0.8.10;
import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "./LocalMultiHopArbitrage.sol";

interface IMultiHopCallback {
    function executeOperation(address,uint256,uint256,address,bytes calldata) external returns(bool);
}

/// Synthetic empty-chain marker. It does not implement an AMM or assert actual liquidity.
contract ResearchMultiHopPoolMarker {
    function fixtureOnly() external pure returns(bool){return true;}
}

contract ResearchMultiHopAdapter is IMultiHopFixedAdapter {
    using SafeERC20 for IERC20;
    address private immutable fixed0;
    address private immutable fixed1;
    address private immutable fixedPool;
    uint256 public numerator;
    uint256 public denominator;
    uint8 public fault;
    address public unrelatedToken;
    bool public changedBinding;
    constructor(address a,address b,address marker,uint256 n,uint256 d) {
        require(block.chainid==31337 && a!=b && marker.code.length>0 && d>0,"Local fixtures only");
        (fixed0,fixed1)=a<b?(a,b):(b,a);
        fixedPool=marker; numerator=n; denominator=d;
    }
    function token0() external view override returns(address){return fixed0;}
    function token1() external view override returns(address){return fixed1;}
    function poolAddress() external view override returns(address){return changedBinding?address(0):fixedPool;}
    function setRate(uint256 n,uint256 d) external {require(d>0,"Rate"); numerator=n; denominator=d;}
    function setFault(uint8 f,address unrelated) external {fault=f; unrelatedToken=unrelated;}
    function setChangedBinding(bool value) external {changedBinding=value;}
    // Fault 1: partial input. 2: lie about returned amount. 3: underpay.
    // 4: deposit unrelated third route asset. 5: mutate reported binding.
    function swap(address tokenIn,address tokenOut,uint256 amount,uint256 minOut,address recipient)
        external override returns(uint256 output)
    {
        require(recipient==msg.sender &&
          ((tokenIn==fixed0 && tokenOut==fixed1)||(tokenIn==fixed1 && tokenOut==fixed0)),"Fixture pair");
        output=amount*numerator/denominator;
        require(output>=minOut,"Fixture slippage");
        IERC20(tokenIn).safeTransferFrom(msg.sender,address(this),fault==1?amount-1:amount);
        IERC20(tokenOut).safeTransfer(recipient,fault==3?output-1:output);
        if(fault==4)IERC20(unrelatedToken).safeTransfer(recipient,1);
        if(fault==5)changedBinding=true;
        return fault==2?output+1:output;
    }
}

contract ResearchMultiHopLender is ISimpleLoanPool {
    using SafeERC20 for IERC20;
    uint256 public feeBps=50;
    uint8 public fault;
    constructor(){require(block.chainid==31337,"Local fixtures only");}
    function setFee(uint256 bps) external {feeBps=bps;}
    function setFault(uint8 value) external {fault=value;}
    // Fault 1: changed calldata. 2: wrong initiator. 3: wrong asset.
    // 4: wrong amount. 5: partial loan. 6: no callback.
    // 7: duplicate callback. 8: skip repayment.
    function flashLoanSimple(address receiver,address token,uint256 amount,bytes calldata params,uint16)
        external override
    {
        uint256 beforeBalance=IERC20(token).balanceOf(address(this));
        uint256 premium=amount*feeBps/10000;
        IERC20(token).safeTransfer(receiver,fault==5?amount-1:amount);
        if(fault==6)return;
        bytes memory sent=params;
        if(fault==1)sent=abi.encodePacked(params,hex"01");
        require(IMultiHopCallback(receiver).executeOperation(
            fault==3?address(0):token,fault==4?amount+1:amount,premium,
            fault==2?address(0):msg.sender,sent),"Fixture callback failed");
        if(fault==7)require(IMultiHopCallback(receiver).executeOperation(token,amount,premium,msg.sender,params),"Fixture repeated callback");
        if(fault==8)return;
        IERC20(token).safeTransferFrom(receiver,address(this),amount+premium);
        require(IERC20(token).balanceOf(address(this))==beforeBalance+premium,"Fixture lender not repaid");
    }
}

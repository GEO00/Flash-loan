// SPDX-License-Identifier: MIT
pragma solidity 0.8.10;
import "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";

interface IReceiver {
    function executeOperation(address,uint256,uint256,address,bytes calldata) external returns(bool);
}
contract ResearchToken is ERC20 {
    constructor(string memory name_,string memory symbol_) ERC20(name_,symbol_) {}
    function mint(address to,uint256 amount) external { _mint(to,amount); }
}
contract ResearchPool {
    using SafeERC20 for IERC20;
    uint256 public feeBps=50;
    bool public skipRepayment;
    bool public repeatCallback;
    function setFee(uint256 bps) external {feeBps=bps;}
    function setSkipRepayment(bool val) external {skipRepayment=val;}
    function setRepeatCallback(bool val) external {repeatCallback=val;}
    function flashLoanSimple(address receiver,address token,uint256 amount,bytes calldata params,uint16) external {
        uint256 beforeBalance=IERC20(token).balanceOf(address(this));
        uint256 fee=amount*feeBps/10000;
        IERC20(token).safeTransfer(receiver,amount);
        require(IReceiver(receiver).executeOperation(token,amount,fee,msg.sender,params),"Callback failed");
        if(repeatCallback)require(IReceiver(receiver).executeOperation(token,amount,fee,msg.sender,params),"Repeated callback failed");
        if(skipRepayment)return;
        IERC20(token).safeTransferFrom(receiver,address(this),amount+fee);
        require(IERC20(token).balanceOf(address(this))==beforeBalance+fee,"Lender not repaid");
    }
}
contract ResearchAdapter {
    using SafeERC20 for IERC20;
    uint256 public numerator;
    uint256 public denominator;
    bool public lie;
    constructor(uint256 n,uint256 d){numerator=n;denominator=d;}
    function setRate(uint256 n,uint256 d) external {numerator=n;denominator=d;}
    function setLie(bool value) external {lie=value;}
    function swap(address tokenIn,address tokenOut,uint256 amount,uint256 floor,address recipient) external returns(uint256 out) {
        out=amount*numerator/denominator;
        require(out>=floor,"Slippage");
        IERC20(tokenIn).safeTransferFrom(msg.sender,address(this),amount);
        IERC20(tokenOut).safeTransfer(recipient,out);
        if(lie)return out+1;
    }
}

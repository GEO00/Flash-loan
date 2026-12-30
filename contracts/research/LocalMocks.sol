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

// Local adversarial test token: opt-in behavior scoped to a selected owner,
// spender or payout recipient. Defaults to unchanged ERC20 behavior.
contract ResearchSettlementToken is ResearchToken {
    address private payoutSender;
    address private payoutRecipient;
    uint8 private payoutFault; // 1 underpay, 2 additionally debit retained balance
    address private stickyOwner;
    address private stickySpender;
    constructor(string memory name_,string memory symbol_) ResearchToken(name_,symbol_) {}
    function setPayoutFault(address sender,address recipient,uint8 fault) external {
        require(fault<=2,"Unknown test fault");
        payoutSender=sender;payoutRecipient=recipient;payoutFault=fault;
    }
    function setStickyApproval(address owner,address spender) external {
        stickyOwner=owner;stickySpender=spender;
    }
    function approve(address spender,uint256 amount) public override returns(bool) {
        if(msg.sender==stickyOwner && spender==stickySpender && amount==0)return true;
        return super.approve(spender,amount);
    }
    function _spendAllowance(address owner,address spender,uint256 amount) internal override {
        if(owner==stickyOwner && spender==stickySpender){
            require(allowance(owner,spender)>=amount,"Test allowance insufficient");
            return;
        }
        super._spendAllowance(owner,spender,amount);
    }
    function _transfer(address from,address to,uint256 amount) internal override {
        if(from==payoutSender && to==payoutRecipient && payoutFault!=0){
            if(payoutFault==1)super._transfer(from,to,amount-1);
            else super._transfer(from,to,amount);
            _burn(from,1);
        }else super._transfer(from,to,amount);
    }
}

// ABI-compatible local fake router used only to exercise the fixed adapter
// with an adversarial token on an empty, non-forked Hardhat chain.
contract ResearchV3Router {
    using SafeERC20 for IERC20;
    struct Params {
        address tokenIn; address tokenOut; uint24 fee; address recipient;
        uint256 amountIn; uint256 amountOutMinimum; uint160 sqrtPriceLimitX96;
    }
    function exactInputSingle(Params calldata p) external payable returns(uint256) {
        require(p.amountIn>=p.amountOutMinimum,"Test slippage");
        IERC20(p.tokenIn).safeTransferFrom(msg.sender,address(this),p.amountIn);
        IERC20(p.tokenOut).safeTransfer(p.recipient,p.amountIn);
        return p.amountIn;
    }
}

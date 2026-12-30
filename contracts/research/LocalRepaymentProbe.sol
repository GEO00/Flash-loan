// SPDX-License-Identifier: MIT
pragma solidity 0.8.10;
import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/security/ReentrancyGuard.sol";
import "./LocalFlashArbitrage.sol";

/// @notice Local Base fork probe for the real lender callback and repayment.
/// @dev No trades in the callback, no debt, no profits asserted.
contract LocalRepaymentProbe is Ownable, ReentrancyGuard {
    using SafeERC20 for IERC20;
    IERC20 public constant USDC=IERC20(0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913);
    ISimpleLoanPool public constant POOL=ISimpleLoanPool(0xA238Dd80C259a72e81d7e4664a9801593F98d1c5);
    uint256 private principal;
    uint256 private expectedPremium;
    bool private waiting;
    bool private settled;
    event RepaymentObserved(uint256 amount,uint256 premium);
    constructor(){require(block.chainid==31337 && address(POOL).code.length>0,"Local Base fork only");}
    function run(uint256 amount,uint256 premium) external onlyOwner nonReentrant {
        require(!waiting && amount>0 && premium<=amount,"Invalid probe");
        require(USDC.balanceOf(address(this))==0 && USDC.allowance(address(this),address(POOL))==0,"Probe must begin empty");
        USDC.safeTransferFrom(msg.sender,address(this),premium);
        require(USDC.balanceOf(address(this))==premium,"Fee funding mismatch");
        principal=amount;expectedPremium=premium;waiting=true;settled=false;
        POOL.flashLoanSimple(address(this),address(USDC),amount,bytes(""),0);
        require(!waiting && settled && USDC.balanceOf(address(this))==0 && USDC.allowance(address(this),address(POOL))==0,"Repayment not observed");
        principal=0;expectedPremium=0;settled=false;
        emit RepaymentObserved(amount,premium);
    }
    function executeOperation(address asset,uint256 amount,uint256 premium,address initiator,bytes calldata params) external returns(bool){
        require(msg.sender==address(POOL)&&initiator==address(this)&&waiting&&!settled,"Untrusted callback");
        require(asset==address(USDC)&&amount==principal&&premium==expectedPremium&&params.length==0,"Unexpected terms");
        require(USDC.balanceOf(address(this))==amount+premium,"Loan not received");
        waiting=false;settled=true;
        USDC.safeApprove(address(POOL),amount+premium);
        return true;
    }
}

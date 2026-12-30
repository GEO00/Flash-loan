// SPDX-License-Identifier: MIT
pragma solidity 0.8.10;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/security/Pausable.sol";
import "@openzeppelin/contracts/security/ReentrancyGuard.sol";

// Aave V3-style simple atomic loan boundary; local mocks only in this checkpoint.
interface ISimpleLoanPool {
    function flashLoanSimple(address receiverAddress,address asset,uint256 amount,bytes calldata params,uint16 referralCode) external;
}
interface IExactInputAdapter {
    function swap(address tokenIn,address tokenOut,uint256 amountIn,uint256 minOut,address recipient) external returns (uint256);
}

/// @notice Local-chain-only execution experiment. Not a mainnet or testnet deployment artifact.
/// @dev Fixed two-asset, two-adapter round trip. No arbitrary call target or calldata.
contract LocalFlashArbitrage is Ownable, Pausable, ReentrancyGuard {
    using SafeERC20 for IERC20;
    ISimpleLoanPool public immutable pool;
    IERC20 public immutable asset;
    IERC20 public immutable intermediate;
    IExactInputAdapter public immutable adapterA;
    IExactInputAdapter public immutable adapterB;
    struct Request {
        uint256 amount;
        uint256 minIntermediate;
        uint256 minReturn;
        uint256 maxPremium;
        uint256 minProfit;
        uint256 deadline;
        bool reverse;
    }
    uint8 private stage; // 0 idle, 1 awaiting callback, 2 in callback, 3 awaiting repayment
    bytes32 private activeRequest;
    uint256 private startAsset;
    uint256 private startIntermediate;
    uint256 private expectedAfterRepayment;
    uint256 private actualPremium;
    event Settled(address indexed owner,uint256 principal,uint256 premium,uint256 profit,bool reverse);

    constructor(address pool_,address asset_,address intermediate_,address a_,address b_) {
        require(block.chainid==31337,"Local chain only");
        require(pool_.code.length>0 && asset_.code.length>0 && intermediate_.code.length>0 && a_.code.length>0 && b_.code.length>0,"Missing contract");
        require(asset_!=intermediate_ && a_!=b_,"Distinct assets and adapters required");
        pool=ISimpleLoanPool(pool_); asset=IERC20(asset_); intermediate=IERC20(intermediate_);
        adapterA=IExactInputAdapter(a_); adapterB=IExactInputAdapter(b_);
    }
    function pause() external onlyOwner { _pause(); }
    function unpause() external onlyOwner { _unpause(); }
    function recover(IERC20 token,address recipient) external onlyOwner nonReentrant whenPaused {
        require(stage==0 && recipient!=address(0),"Unavailable");
        token.safeTransfer(recipient,token.balanceOf(address(this)));
    }

    function execute(Request calldata r) external onlyOwner whenNotPaused nonReentrant returns (uint256 profit) {
        require(stage==0 && r.amount>0 && r.minIntermediate>0 && r.minReturn>0 && r.minProfit>0,"Invalid request");
        require(block.timestamp<=r.deadline && r.deadline<=block.timestamp+300,"Invalid deadline");
        require(r.minReturn>=r.amount+r.minProfit,"Return floor too low");
        startAsset=asset.balanceOf(address(this));
        startIntermediate=intermediate.balanceOf(address(this));
        bytes memory payload=abi.encode(r);
        activeRequest=keccak256(payload); stage=1;
        pool.flashLoanSimple(address(this),address(asset),r.amount,payload,0);
        require(stage==3,"Missing callback");
        require(asset.balanceOf(address(this))==expectedAfterRepayment,"Repayment balance mismatch");
        require(asset.allowance(address(this),address(pool))==0,"Repayment allowance remains");
        require(intermediate.balanceOf(address(this))==startIntermediate,"Residual intermediate balance");
        profit=expectedAfterRepayment-startAsset;
        require(profit>=r.minProfit,"Profit below floor");
        uint256 premium=actualPremium;
        // A successful token call is not evidence of an exact payout. Check
        // both the owner's received amount and retained executor balances
        // before reporting settlement or returning to the idle stage.
        uint256 ownerBefore=asset.balanceOf(msg.sender);
        asset.safeTransfer(msg.sender,profit);
        require(asset.balanceOf(msg.sender)==ownerBefore+profit &&
                asset.balanceOf(address(this))==startAsset &&
                intermediate.balanceOf(address(this))==startIntermediate,"Profit payout mismatch");
        stage=0;activeRequest=bytes32(0);startAsset=0;startIntermediate=0;expectedAfterRepayment=0;actualPremium=0;
        emit Settled(msg.sender,r.amount,premium,profit,r.reverse);
    }

    function executeOperation(address borrowed,uint256 amount,uint256 premium,address initiator,bytes calldata params) external returns (bool) {
        require(msg.sender==address(pool) && initiator==address(this) && stage==1,"Untrusted callback");
        require(keccak256(params)==activeRequest && borrowed==address(asset),"Callback mismatch");
        Request memory r=abi.decode(params,(Request));
        require(amount==r.amount && premium<=r.maxPremium && block.timestamp<=r.deadline && !paused(),"Terms changed");
        require(asset.balanceOf(address(this))==startAsset+amount && intermediate.balanceOf(address(this))==startIntermediate,"Borrowed balance mismatch");
        stage=2;
        IExactInputAdapter first=r.reverse?adapterB:adapterA;
        IExactInputAdapter second=r.reverse?adapterA:adapterB;
        uint256 middle=_swap(first,asset,intermediate,amount,r.minIntermediate);
        uint256 output=_swap(second,intermediate,asset,middle,r.minReturn);
        uint256 due=amount+premium;
        require(output>=due+r.minProfit,"Insufficient net token profit");
        require(asset.balanceOf(address(this))==startAsset+output,"Round-trip balance mismatch");
        expectedAfterRepayment=startAsset+output-due;actualPremium=premium;
        require(asset.allowance(address(this),address(pool))==0,"Prior loan approval");
        asset.safeApprove(address(pool),due);
        stage=3;
        return true;
    }
    function _swap(IExactInputAdapter adapter,IERC20 tokenIn,IERC20 tokenOut,uint256 amount,uint256 floor) private returns (uint256 output) {
        uint256 inBefore=tokenIn.balanceOf(address(this)); uint256 outBefore=tokenOut.balanceOf(address(this));
        require(tokenIn.allowance(address(this),address(adapter))==0,"Prior swap approval");
        tokenIn.safeApprove(address(adapter),amount);
        uint256 stated=adapter.swap(address(tokenIn),address(tokenOut),amount,floor,address(this));
        tokenIn.safeApprove(address(adapter),0);
        require(tokenIn.allowance(address(this),address(adapter))==0,"Swap allowance remains");
        require(tokenIn.balanceOf(address(this))==inBefore-amount,"Input mismatch");
        output=tokenOut.balanceOf(address(this))-outBefore;
        require(output>=floor && output==stated,"Output mismatch");
    }
}

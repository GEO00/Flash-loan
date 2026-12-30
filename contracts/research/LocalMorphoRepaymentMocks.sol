// SPDX-License-Identifier: MIT
pragma solidity 0.8.10;
import "./LocalMorphoRepaymentProbe.sol";

/// @notice Synthetic non-fork fixtures only. Implements the documented Morpho
/// flash-loan entry point/callback signatures and simple transfer sequence,
/// NOT Morpho market accounting, audit, liquidity or live execution.
contract LocalMorphoForeignCallbackFixture {
    function relay(address borrower,uint256 amount,bytes calldata data) external {
        IMorphoProbeCallback(borrower).onMorphoFlashLoan(amount,data);
    }
}
contract LocalMorphoLenderFixture is IMorphoProbeLender {
    using SafeERC20 for IERC20;
    enum Fault {
        None,
        MissingCallback,
        WrongCallbackAmount,
        WrongCallbackData,
        ForeignCallback,
        RepeatCallback,
        ReplayPrevious,
        ShortLoan,
        ExtraLoan,
        SkipRepayment,
        PartialRepayment,
        ExtraFee,
        ReenterRun
    }
    Fault public fault;
    address public foreignCaller;
    bytes public lastPayload;
    function setFault(Fault value) external {fault=value;}
    function setForeignCaller(address value) external {foreignCaller=value;}
    function invokeCallback(address borrower,uint256 amount,bytes calldata data) external {
        IMorphoProbeCallback(borrower).onMorphoFlashLoan(amount,data);
    }
    function runProbe(address borrower,uint256 amount) external {LocalMorphoRepaymentProbe(borrower).run(amount);}
    function flashLoan(address token,uint256 assets,bytes calldata data) external override {
        require(assets>0,"Fixture zero assets");
        IERC20 asset=IERC20(token);
        uint256 delivered=fault==Fault.ShortLoan?assets-1:fault==Fault.ExtraLoan?assets+1:assets;
        asset.safeTransfer(msg.sender,delivered);
        if(fault==Fault.ReenterRun)LocalMorphoRepaymentProbe(msg.sender).run(assets);
        if(fault==Fault.MissingCallback)return;

        if(fault==Fault.ForeignCallback)
            LocalMorphoForeignCallbackFixture(foreignCaller).relay(msg.sender,assets,data);
        else if(fault==Fault.WrongCallbackAmount)
            IMorphoProbeCallback(msg.sender).onMorphoFlashLoan(assets+1,data);
        else if(fault==Fault.WrongCallbackData)
            IMorphoProbeCallback(msg.sender).onMorphoFlashLoan(assets,abi.encode(bytes32(0)));
        else if(fault==Fault.ReplayPrevious)
            IMorphoProbeCallback(msg.sender).onMorphoFlashLoan(assets,lastPayload);
        else
            IMorphoProbeCallback(msg.sender).onMorphoFlashLoan(assets,data);
        if(fault==Fault.RepeatCallback)
            IMorphoProbeCallback(msg.sender).onMorphoFlashLoan(assets,data);
        if(fault==Fault.SkipRepayment)return;
        uint256 repayment=fault==Fault.PartialRepayment?assets-1:fault==Fault.ExtraFee?assets+1:assets;
        asset.safeTransferFrom(msg.sender,address(this),repayment);
        lastPayload=data;
    }
}

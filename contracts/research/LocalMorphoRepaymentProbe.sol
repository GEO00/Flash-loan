// SPDX-License-Identifier: MIT
pragma solidity 0.8.10;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/extensions/IERC20Metadata.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/security/ReentrancyGuard.sol";

interface IMorphoProbeLender {
    function flashLoan(address token,uint256 assets,bytes calldata data) external;
}
interface IMorphoProbeCallback {
    function onMorphoFlashLoan(uint256 assets,bytes calldata data) external;
}

/// @notice Local 31337-only, zero-fee Morpho repayment research. No swaps.
/// @dev Fixed official Base addresses only. The trusted invoking harness must
/// independently verify actual fork block, source and runtime hashes. Merely
/// capturing deployment-time code hashes does NOT establish contract identity,
/// proxy implementation identity, a security audit, or borrowable liquidity.
/// Official interface/source: https://docs.morpho.org/developers/contracts/blue/#flashloan
/// https://github.com/morpho-org/morpho-blue/blob/main/src/Morpho.sol
contract LocalMorphoRepaymentProbe is Ownable, ReentrancyGuard, IMorphoProbeCallback {
    using SafeERC20 for IERC20;

    address public constant MORPHO=0xBBBBBbbBBb9cC5e90e3b3Af64bdAF62C37EEFFCb;
    address public constant USDC=0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913;
    uint256 public constant MAX_PRINCIPAL=100_000 * 1e6;
    bytes32 public immutable lenderCodeHash;
    bytes32 public immutable assetCodeHash;

    // 0 idle, 1 awaiting the single authenticated callback,
    // 2 callback active, 3 exact lender repayment pending.
    uint8 private stage;
    uint256 public nonce;
    uint256 private principal;
    uint256 private retainedProbe;
    uint256 private retainedLender;
    bytes32 private activeRequest;

    event RepaymentObserved(uint256 amount,uint256 fee,uint256 requestNonce,bytes32 requestHash);

    constructor() {
        require(block.chainid==31337,"Local chain only");
        require(MORPHO.code.length>0 && USDC.code.length>0,"Missing Base contract");
        require(IERC20Metadata(USDC).decimals()==6,"Asset precision mismatch");
        lenderCodeHash=MORPHO.codehash;
        assetCodeHash=USDC.codehash;
    }

    function _checkBoundary() private view {
        require(block.chainid==31337,"Local chain only");
        require(MORPHO.code.length>0 && USDC.code.length>0 &&
            MORPHO.codehash==lenderCodeHash && USDC.codehash==assetCodeHash,"Runtime code changed");
        require(IERC20Metadata(USDC).decimals()==6,"Asset precision mismatch");
    }

    /// No owner fee funding, arbitrary target, caller-provided payload, or
    /// withdrawal. Successful runs prove a no-op principal repayment only.
    function run(uint256 amount) external onlyOwner nonReentrant {
        _checkBoundary();
        require(stage==0 && amount>0 && amount<=MAX_PRINCIPAL,"Invalid probe");
        IERC20 asset=IERC20(USDC);
        require(asset.allowance(address(this),MORPHO)==0,"Prior lender allowance");
        retainedProbe=asset.balanceOf(address(this));
        retainedLender=asset.balanceOf(MORPHO);
        uint256 ownerBefore=asset.balanceOf(msg.sender);
        require(retainedLender>=amount,"Insufficient lender balance");

        // Nonce is unique across successfully settled requests. A reverted
        // transaction necessarily rolls it (and all probe state) back.
        uint256 requestNonce=++nonce;
        bytes memory data=abi.encode(address(this),USDC,amount,requestNonce);
        bytes32 requestHash=keccak256(data);
        principal=amount;
        activeRequest=requestHash;
        stage=1;

        IMorphoProbeLender(MORPHO).flashLoan(USDC,amount,data);

        require(stage==3,"Missing callback");
        _checkBoundary();
        // A fee (there is no premium in the documented Morpho ABI), short
        // repayment, duplicate charge or unconsumed approval invalidates
        // the entire transaction. Never silently clear a leftover allowance
        // to make failed exact repayment look settled.
        require(asset.balanceOf(address(this))==retainedProbe &&
            asset.balanceOf(MORPHO)==retainedLender &&
            asset.balanceOf(msg.sender)==ownerBefore,"Exact repayment balance mismatch");
        require(asset.allowance(address(this),MORPHO)==0,"Repayment allowance remains");

        principal=0;retainedProbe=0;retainedLender=0;activeRequest=bytes32(0);stage=0;
        emit RepaymentObserved(amount,0,requestNonce,requestHash);
    }

    // Morpho directly calls the borrowing contract. Its callback exposes
    // amount and data, but no initiator, token or premium parameter. The
    // fixed lender, bound request payload, active state and both exact
    // balance deltas therefore guard the callback; run's reentrancy guard
    // intentionally permits this one authenticated nested callback.
    function onMorphoFlashLoan(uint256 assets,bytes calldata data) external override {
        require(msg.sender==MORPHO && stage==1,"Untrusted callback");
        _checkBoundary();
        require(assets==principal && data.length==128 && keccak256(data)==activeRequest,"Unexpected loan terms");
        stage=2;
        IERC20 asset=IERC20(USDC);
        require(asset.balanceOf(address(this))==retainedProbe+assets &&
            asset.balanceOf(MORPHO)==retainedLender-assets,"Borrowed balance mismatch");
        require(asset.allowance(address(this),MORPHO)==0,"Prior lender allowance");
        asset.safeApprove(MORPHO,assets);
        require(asset.allowance(address(this),MORPHO)==assets,"Repayment approval mismatch");
        stage=3;
    }
}

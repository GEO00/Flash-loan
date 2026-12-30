// SPDX-License-Identifier: MIT
pragma solidity 0.8.10;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/security/Pausable.sol";
import "@openzeppelin/contracts/security/ReentrancyGuard.sol";
import "./LocalFlashArbitrage.sol";

interface IMultiHopFixedAdapter is IExactInputAdapter {
    function token0() external view returns(address);
    function token1() external view returns(address);
    function poolAddress() external view returns(address);
}

/// @notice Exact three-leg, fixed-registry settlement research on local chain 31337 only.
/// @dev Registry declarations are operator-reviewed at construction, not certified
///      by this contract. Synthetic fixtures only; no actual cross-intermediate
///      adapter is supported or claimed. No arbitrary runtime target or calldata.
contract LocalMultiHopArbitrage is Ownable, Pausable, ReentrancyGuard {
    using SafeERC20 for IERC20;
    address public constant USDC=0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913;
    address public constant WETH=0x4200000000000000000000000000000000000006;
    address public constant CBBTC=0xcbB7C0000aB88B473b1f5aFd9ef808440eed33Bf;
    address public constant EURC=0x60a3E35Cc302bFA44Cb288Bc5a4F316Fdb1adb42;
    address public constant USDBC=0xd9aAEc86B65D86f6A7B5B1b0c42FFA531710b6CA;
    uint256 public constant MAX_REGISTRY=16;
    uint256 public constant MAX_PRINCIPAL=100_000 * 1e6;
    ISimpleLoanPool public immutable lender;
    bytes32 private immutable lenderCodeHash;

    struct RegistryEntry {
        address adapter;
        address poolAddress;
        address token0;
        address token1;
    }
    struct StoredEntry {
        RegistryEntry declaration;
        bytes32 adapterCodeHash;
        bytes32 poolCodeHash;
    }
    // Written only in the constructor. No registry setter/extension/removal.
    StoredEntry[] private registry;
    struct Request {
        uint256 amount;
        address intermediateA;
        address intermediateB;
        uint8[3] adapterIndices;
        uint256[3] minOut;
        uint256 maxPremium;
        uint256 minProfit;
        uint256 deadline;
    }

    uint8 private stage; // 0 idle,1 callback pending,2 active,3 repayment pending
    bytes32 private activeRequest;
    address private activeA;
    address private activeB;
    uint256 private startUSDC;
    uint256 private startA;
    uint256 private startB;
    uint256 private expectedAfterRepayment;
    uint256 private actualPremium;
    // Non-route allowlisted tokens that already exist are also preserved.
    uint256[4] private unrelatedBalances;
    uint8 private unrelatedMask;

    event Settled(address indexed owner,bytes32 indexed requestHash,uint256 principal,uint256 premium,uint256 profit);

    constructor(address lender_, RegistryEntry[] memory entries) {
        require(block.chainid==31337,"Local chain only");
        require(lender_.code.length>0 && USDC.code.length>0 && !_allowedAsset(lender_),"Missing lender or asset");
        require(entries.length>=3 && entries.length<=MAX_REGISTRY,"Registry size");
        lender=ISimpleLoanPool(lender_);
        lenderCodeHash=lender_.codehash;
        for(uint256 i;i<entries.length;i++){
            RegistryEntry memory e=entries[i];
            require(_allowedAsset(e.token0) && _allowedAsset(e.token1) && e.token0<e.token1,"Registry pair invalid");
            require(e.token0.code.length>0 && e.token1.code.length>0,"Registry token missing");
            require(e.adapter.code.length>0 && e.poolAddress.code.length>0 &&
                    e.adapter!=e.poolAddress && e.adapter!=lender_ && e.poolAddress!=lender_ &&
                    !_allowedAsset(e.adapter) && !_allowedAsset(e.poolAddress),"Registry target invalid");
            for(uint256 j;j<i;j++){
                require(e.adapter!=entries[j].adapter && e.poolAddress!=entries[j].poolAddress &&
                    e.adapter!=entries[j].poolAddress && e.poolAddress!=entries[j].adapter,"Duplicate registry target");
            }
            registry.push(StoredEntry(e,e.adapter.codehash,e.poolAddress.codehash));
            _checkedEntry(i,e.token0,e.token1);
        }
    }

    function registryLength() external view returns(uint256){return registry.length;}
    function registryEntry(uint256 index) external view returns(RegistryEntry memory){return registry[index].declaration;}

    function _allowedIntermediate(address a) private pure returns(bool){
        return a==WETH || a==CBBTC || a==EURC || a==USDBC;
    }
    function _allowedAsset(address a) private pure returns(bool){return a==USDC || _allowedIntermediate(a);}
    function _checkedEntry(uint256 index,address tokenIn,address tokenOut) private view returns(address adapter){
        require(index<registry.length,"Unknown registry index");
        StoredEntry storage record=registry[index];
        RegistryEntry storage e=record.declaration;
        require((e.token0==tokenIn && e.token1==tokenOut)||(e.token1==tokenIn && e.token0==tokenOut),"Registry pair mismatch");
        require(e.adapter.code.length>0 && e.poolAddress.code.length>0 &&
                e.adapter.codehash==record.adapterCodeHash && e.poolAddress.codehash==record.poolCodeHash,"Registry code changed");
        IMultiHopFixedAdapter fixedAdapter=IMultiHopFixedAdapter(e.adapter);
        require(fixedAdapter.token0()==e.token0 && fixedAdapter.token1()==e.token1 &&
                fixedAdapter.poolAddress()==e.poolAddress,"Registry binding changed");
        return e.adapter;
    }
    function _validateRequest(Request calldata r) private view {
        require(stage==0 && r.amount>0 && r.amount<=MAX_PRINCIPAL &&
                r.minOut[0]>0 && r.minOut[1]>0 && r.minOut[2]>0 && r.minProfit>0,"Invalid request");
        require(_allowedIntermediate(r.intermediateA) && _allowedIntermediate(r.intermediateB) &&
                r.intermediateA!=r.intermediateB,"Distinct allowlisted intermediates required");
        require(r.intermediateA.code.length>0 && r.intermediateB.code.length>0,"Intermediate missing");
        require(block.timestamp<=r.deadline && r.deadline<=block.timestamp+300,"Invalid deadline");
        require(r.minOut[2]>=r.amount+r.maxPremium+r.minProfit,"Return floor too low");
        require(r.adapterIndices[0]!=r.adapterIndices[1] && r.adapterIndices[0]!=r.adapterIndices[2] &&
                r.adapterIndices[1]!=r.adapterIndices[2],"Distinct registry indices required");
        _checkedEntry(r.adapterIndices[0],USDC,r.intermediateA);
        _checkedEntry(r.adapterIndices[1],r.intermediateA,r.intermediateB);
        _checkedEntry(r.adapterIndices[2],r.intermediateB,USDC);
    }
    function _fixedIntermediates() private pure returns(address[4] memory) {
        return [WETH,CBBTC,EURC,USDBC];
    }
    function _snapshotUnrelated() private {
        address[4] memory tokens=_fixedIntermediates();
        unrelatedMask=0;
        for(uint8 i;i<4;i++){
            if(tokens[i]!=activeA && tokens[i]!=activeB && tokens[i].code.length>0){
                unrelatedMask|=uint8(1)<<i;
                unrelatedBalances[i]=IERC20(tokens[i]).balanceOf(address(this));
            }
        }
    }
    function _expectBalances(uint256 deltaUSDC,uint256 deltaA,uint256 deltaB,string memory reason) private view {
        require(IERC20(USDC).balanceOf(address(this))==startUSDC+deltaUSDC &&
                IERC20(activeA).balanceOf(address(this))==startA+deltaA &&
                IERC20(activeB).balanceOf(address(this))==startB+deltaB,reason);
        address[4] memory tokens=_fixedIntermediates();
        for(uint8 i;i<4;i++){
            if((unrelatedMask & (uint8(1)<<i))!=0)
                require(tokens[i].code.length>0 && IERC20(tokens[i]).balanceOf(address(this))==unrelatedBalances[i],"Unrelated asset balance changed");
        }
    }
    function _requireLocalLender() private view {
        require(block.chainid==31337,"Local chain only");
        require(address(lender).code.length>0 && address(lender).codehash==lenderCodeHash,"Lender code changed");
    }
    function pause() external onlyOwner { require(stage==0,"Busy"); _pause(); }
    function unpause() external onlyOwner { require(stage==0,"Busy"); _unpause(); }

    /// Recovery is distinct from execution, owner-only, paused, only fixed assets.
    function recover(address token) external onlyOwner nonReentrant whenPaused {
        require(block.chainid==31337 && stage==0 && _allowedAsset(token) && token.code.length>0,"Unavailable");
        IERC20 asset=IERC20(token);
        uint256 held=asset.balanceOf(address(this));
        uint256 prior=asset.balanceOf(msg.sender);
        if(held>0){
            asset.safeTransfer(msg.sender,held);
            require(asset.balanceOf(address(this))==0 && asset.balanceOf(msg.sender)==prior+held,"Recovery mismatch");
        }
    }

    function execute(Request calldata r) external onlyOwner whenNotPaused nonReentrant returns(uint256 profit) {
        _requireLocalLender();
        _validateRequest(r);
        activeA=r.intermediateA; activeB=r.intermediateB;
        IERC20 loanAsset=IERC20(USDC);
        require(loanAsset.allowance(address(this),address(lender))==0,"Prior lender allowance");
        startUSDC=loanAsset.balanceOf(address(this));
        startA=IERC20(activeA).balanceOf(address(this));
        startB=IERC20(activeB).balanceOf(address(this));
        _snapshotUnrelated();
        bytes memory payload=abi.encode(r);
        bytes32 requestHash=keccak256(payload);
        activeRequest=requestHash; stage=1;
        lender.flashLoanSimple(address(this),USDC,r.amount,payload,0);

        _requireLocalLender();
        require(stage==3,"Missing callback");
        require(loanAsset.balanceOf(address(this))==expectedAfterRepayment,"Repayment balance mismatch");
        require(loanAsset.allowance(address(this),address(lender))==0,"Repayment allowance remains");
        profit=expectedAfterRepayment-startUSDC;
        require(profit>=r.minProfit,"Profit below floor");
        _expectBalances(profit,0,0,"Residual intermediate or repayment mismatch");
        uint256 premium=actualPremium;
        uint256 beforeOwner=loanAsset.balanceOf(msg.sender);
        loanAsset.safeTransfer(msg.sender,profit);
        require(loanAsset.balanceOf(msg.sender)==beforeOwner+profit,"Profit payout mismatch");
        _expectBalances(0,0,0,"Profit payout mismatch");
        stage=0; activeRequest=bytes32(0); activeA=address(0); activeB=address(0);
        startUSDC=0; startA=0; startB=0; expectedAfterRepayment=0; actualPremium=0;
        unrelatedMask=0; delete unrelatedBalances;
        emit Settled(msg.sender,requestHash,r.amount,premium,profit);
    }

    function executeOperation(address borrowed,uint256 amount,uint256 premium,address initiator,bytes calldata params) external returns(bool){
        _requireLocalLender();
        require(msg.sender==address(lender) && initiator==address(this) && stage==1,"Untrusted callback");
        require(keccak256(params)==activeRequest && borrowed==USDC,"Callback mismatch");
        Request memory r=abi.decode(params,(Request));
        require(amount==r.amount && premium<=r.maxPremium && block.timestamp<=r.deadline &&
                activeA==r.intermediateA && activeB==r.intermediateB && !paused(),"Terms changed");
        _expectBalances(amount,0,0,"Borrowed balance mismatch");
        stage=2;
        uint256 first=_swap(r.adapterIndices[0],USDC,activeA,amount,r.minOut[0]);
        _expectBalances(0,first,0,"First leg balance mismatch");
        uint256 second=_swap(r.adapterIndices[1],activeA,activeB,first,r.minOut[1]);
        _expectBalances(0,0,second,"Second leg balance mismatch");
        uint256 returned=_swap(r.adapterIndices[2],activeB,USDC,second,r.minOut[2]);
        _expectBalances(returned,0,0,"Third leg balance mismatch");
        uint256 due=amount+premium;
        require(returned>=due+r.minProfit,"Insufficient net token profit");
        expectedAfterRepayment=startUSDC+returned-due; actualPremium=premium;
        IERC20 loanAsset=IERC20(USDC);
        require(loanAsset.allowance(address(this),address(lender))==0,"Prior lender allowance");
        loanAsset.safeApprove(address(lender),due);
        require(loanAsset.allowance(address(this),address(lender))==due,"Lender approval mismatch");
        stage=3;
        return true;
    }

    function _swap(uint8 index,address tokenIn,address tokenOut,uint256 amount,uint256 floor) private returns(uint256 output){
        address adapter=_checkedEntry(index,tokenIn,tokenOut);
        IERC20 input=IERC20(tokenIn); IERC20 out=IERC20(tokenOut);
        uint256 beforeInput=input.balanceOf(address(this)); uint256 beforeOut=out.balanceOf(address(this));
        require(beforeInput>=amount && input.allowance(address(this),adapter)==0,"Prior swap allowance or funds");
        input.safeApprove(adapter,amount);
        require(input.allowance(address(this),adapter)==amount,"Swap approval mismatch");
        uint256 stated=IExactInputAdapter(adapter).swap(tokenIn,tokenOut,amount,floor,address(this));
        input.safeApprove(adapter,0);
        require(input.allowance(address(this),adapter)==0,"Swap allowance remains");
        require(input.balanceOf(address(this))==beforeInput-amount,"Input mismatch");
        output=out.balanceOf(address(this))-beforeOut;
        require(output>=floor && output==stated,"Output mismatch");
        require(_checkedEntry(index,tokenIn,tokenOut)==adapter,"Registry target changed");
    }
}

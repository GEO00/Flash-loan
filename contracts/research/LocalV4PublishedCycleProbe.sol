// SPDX-License-Identifier: MIT
pragma solidity >=0.8.10 <0.9.0;

// Local historical research only. ABI from pinned Uniswap V4 Manager source.
// The caller MUST independently verify the fork anchor and all runtime code.
// No live-chain deployment or route admission, no arbitrary targets or calldata.
interface IV4CycleToken {
    function decimals() external view returns (uint8);
    function balanceOf(address) external view returns (uint256);
    function allowance(address,address) external view returns (uint256);
    function approve(address,uint256) external returns (bool);
    function transfer(address,uint256) external returns (bool);
    function transferFrom(address,address,uint256) external returns (bool);
}
interface IV4CycleManager {
    struct PoolKey {address currency0; address currency1; uint24 fee; int24 tickSpacing; address hooks;}
    struct SwapParams {bool zeroForOne; int256 amountSpecified; uint160 sqrtPriceLimitX96;}
    function unlock(bytes calldata) external returns (bytes memory);
    function swap(PoolKey calldata,SwapParams calldata,bytes calldata) external returns (int256);
    function take(address currency,address to,uint256 amount) external;
    function sync(address currency) external;
    function settle() external payable returns (uint256 paid);
}
interface IV4CycleMorpho {function flashLoan(address token,uint256 assets,bytes calldata data) external;}

contract LocalV4PublishedCycleProbe {
    address public constant MANAGER=0x498581fF718922c3f8e6A244956aF099B2652b2b;
    address public constant USDC=0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913;
    address public constant USDT=0xfde4C96c8593536E31F229EA8f37b2ADa2699bb2;
    address public constant MORPHO=0xBBBBBbbBBb9cC5e90e3b3Af64bdAF62C37EEFFCb;
    bytes32 public constant MANAGER_HASH=0x83b2af6e9f3158defc2811cbcb0db71ecf8b2ba2abea39c39e370ac5c6f43eb6;
    bytes32 public constant MORPHO_HASH=0xaa76348c0b91e5dfcece228ef6847b0c5081656d2def05c5617bcab659f0b819;
    uint256 public constant MAX_PRINCIPAL=1000000;
    uint256 private constant MAX_ETH=1 ether;
    uint256 private constant MAX_USDT=1000000000;
    uint256 private constant MAX_USDC=1000000000;
    uint160 private constant MIN_LIMIT=4295128740;
    uint160 private constant MAX_LIMIT=1461446703485210103287273052203988822378723970341;
    address public immutable owner;
    bytes32 public immutable usdcCodeHash;
    bytes32 public immutable usdtCodeHash;
    // 0 idle, 1 awaiting loan, 2 awaiting unlock callback, 3 unlock done,
    // 4 loan repayment pending. All state rolls back on mismatch.
    uint8 private stage;
    uint8 private mode;
    uint256 public nonce;
    uint256 private principal;
    uint256 private startingUsdc;
    uint256 private startingLender;
    uint256 private ethIntermediate;
    uint256 private usdtIntermediate;
    uint256 private returnedUsdc;
    bytes32 private requestHash;

    event CycleObserved(uint256 principal,uint256 ethIntermediate,uint256 usdtIntermediate,uint256 returnedUsdc,int256 grossDelta,uint8 mode);
    error Boundary();
    error InvalidRequest();
    error UntrustedCallback();
    error FullConsumptionMismatch(uint8 leg,uint256 expected,int128 actualInput,int128 actualOutput);
    error IntermediateCap(uint8 leg,uint256 output);
    error SettlementMismatch();
    error InsufficientRepayment(uint256 requested,uint256 returned);

    constructor() {
        if(block.chainid!=31337||MANAGER.codehash!=MANAGER_HASH||USDC.code.length==0||USDT.code.length==0) revert Boundary();
        owner=msg.sender; usdcCodeHash=USDC.codehash; usdtCodeHash=USDT.codehash;
        _boundary();
    }
    function _boundary() private view {
        if(block.chainid!=31337||MANAGER.codehash!=MANAGER_HASH||USDC.codehash!=usdcCodeHash||USDT.codehash!=usdtCodeHash||
            IV4CycleToken(USDC).decimals()!=6||IV4CycleToken(USDT).decimals()!=6) revert Boundary();
    }
    function _start(uint256 amount,uint8 selectedMode) private returns(bytes memory data) {
        _boundary();
        if(msg.sender!=owner||stage!=0||amount==0||amount>MAX_PRINCIPAL) revert InvalidRequest();
        principal=amount; mode=selectedMode; startingUsdc=IV4CycleToken(USDC).balanceOf(address(this));
        ethIntermediate=0;usdtIntermediate=0;returnedUsdc=0;
        data=abi.encode(address(this),amount,selectedMode,++nonce);
        requestHash=keccak256(data);
    }
    function _finish() private {
        emit CycleObserved(principal,ethIntermediate,usdtIntermediate,returnedUsdc,int256(returnedUsdc)-int256(principal),mode);
        stage=0;mode=0;principal=0;startingUsdc=0;startingLender=0;requestHash=bytes32(0);
    }

    /// Real local Morpho callback. No external prefunding or negative
    /// result subsidy. Retained test-contract balance must not be consumed.
    function run(uint256 amount) external {
        bytes memory data=_start(amount,1);
        if(MORPHO.codehash!=MORPHO_HASH) revert Boundary();
        IV4CycleToken asset=IV4CycleToken(USDC);
        startingLender=asset.balanceOf(MORPHO);
        uint256 ownerBefore=asset.balanceOf(owner);
        if(startingLender<amount||asset.allowance(address(this),MORPHO)!=0) revert InvalidRequest();
        stage=1;
        IV4CycleMorpho(MORPHO).flashLoan(USDC,amount,data);
        if(stage!=4||asset.balanceOf(MORPHO)!=startingLender||asset.balanceOf(owner)!=ownerBefore||
            asset.allowance(address(this),MORPHO)!=0||asset.balanceOf(address(this))!=startingUsdc+returnedUsdc-amount) revert SettlementMismatch();
        _boundary();_finish();
    }

    /// Optional direct-settlement control using ONLY owner-funded local test
    /// USDC. Does not claim borrowing or repayment from Morpho.
    function runDirect(uint256 amount) external {
        bytes memory data=_start(amount,2);
        IV4CycleToken asset=IV4CycleToken(USDC);
        uint256 ownerBefore=asset.balanceOf(owner);
        if(!asset.transferFrom(owner,address(this),amount)||asset.balanceOf(address(this))!=startingUsdc+amount||
            asset.balanceOf(owner)+amount!=ownerBefore) revert SettlementMismatch();
        _runManager(data);
        if(!asset.transfer(owner,returnedUsdc)||asset.balanceOf(address(this))!=startingUsdc||
            asset.balanceOf(owner)!=ownerBefore-amount+returnedUsdc) revert SettlementMismatch();
        _boundary();_finish();
    }
    function onMorphoFlashLoan(uint256 assets,bytes calldata data) external {
        if(msg.sender!=MORPHO||stage!=1||mode!=1||assets!=principal||data.length!=128||keccak256(data)!=requestHash) revert UntrustedCallback();
        _boundary();
        IV4CycleToken asset=IV4CycleToken(USDC);
        if(MORPHO.codehash!=MORPHO_HASH||asset.balanceOf(address(this))!=startingUsdc+assets||
            asset.balanceOf(MORPHO)!=startingLender-assets) revert SettlementMismatch();
        _runManager(data);
        if(returnedUsdc<principal) revert InsufficientRepayment(principal,returnedUsdc);
        if(asset.balanceOf(address(this))!=startingUsdc+returnedUsdc||asset.allowance(address(this),MORPHO)!=0||
            !asset.approve(MORPHO,assets)||asset.allowance(address(this),MORPHO)!=assets) revert SettlementMismatch();
        stage=4;
    }
    function _runManager(bytes memory data) private {
        IV4CycleToken asset=IV4CycleToken(USDC);IV4CycleToken tether=IV4CycleToken(USDT);
        uint256 managerBefore=asset.balanceOf(MANAGER);
        uint256 managerUsdt=tether.balanceOf(MANAGER);
        uint256 managerEth=MANAGER.balance;
        uint256 selfUsdt=tether.balanceOf(address(this));uint256 selfEth=address(this).balance;
        stage=2;
        bytes memory result=IV4CycleManager(MANAGER).unlock(data);
        if(stage!=3||keccak256(result)!=keccak256(abi.encode(ethIntermediate,usdtIntermediate,returnedUsdc))||
            asset.balanceOf(address(this))!=startingUsdc+returnedUsdc||
            asset.balanceOf(MANAGER)+returnedUsdc!=managerBefore+principal||
            managerUsdt!=tether.balanceOf(MANAGER)||managerEth!=MANAGER.balance||
            selfUsdt!=tether.balanceOf(address(this))||selfEth!=address(this).balance) revert SettlementMismatch();
    }

    function unlockCallback(bytes calldata data) external returns(bytes memory) {
        if(msg.sender!=MANAGER||stage!=2||data.length!=128||keccak256(data)!=requestHash) revert UntrustedCallback();
        _boundary();stage=3;
        // Alternative hookless ETH/USDC key; historical hooked key is never called.
        ethIntermediate=_swap(0,IV4CycleManager.PoolKey(address(0),USDC,500,10,address(0)),false,principal,MAX_ETH);
        usdtIntermediate=_swap(1,IV4CycleManager.PoolKey(address(0),USDT,200,4,address(0)),true,ethIntermediate,MAX_USDT);
        returnedUsdc=_swap(2,IV4CycleManager.PoolKey(USDC,USDT,20,1,address(0)),false,usdtIntermediate,MAX_USDC);
        // Exact consumption above makes intermediate ETH and USDT deltas
        // cancel; Manager.unlock also enforces zero nonzero-delta count.
        // Only USDC net delta physically settles. No native ETH is sent.
        IV4CycleManager poolManager=IV4CycleManager(MANAGER);
        if(returnedUsdc>principal)poolManager.take(USDC,address(this),returnedUsdc-principal);
        else if(returnedUsdc<principal){
            uint256 deficit=principal-returnedUsdc;
            poolManager.sync(USDC);
            if(!IV4CycleToken(USDC).transfer(MANAGER,deficit)||poolManager.settle()!=deficit) revert SettlementMismatch();
        }
        return abi.encode(ethIntermediate,usdtIntermediate,returnedUsdc);
    }
    function _swap(uint8 leg,IV4CycleManager.PoolKey memory key,bool zeroForOne,uint256 amount,uint256 cap) private returns(uint256) {
        int256 delta=IV4CycleManager(MANAGER).swap(key,IV4CycleManager.SwapParams(zeroForOne,-int256(amount),zeroForOne?MIN_LIMIT:MAX_LIMIT),"");
        int128 amount0=int128(delta>>128);int128 amount1=int128(delta);
        int128 input=zeroForOne?amount0:amount1;int128 output=zeroForOne?amount1:amount0;
        if(int256(input)!=-int256(amount)||output<=0) revert FullConsumptionMismatch(leg,amount,input,output);
        uint256 result=uint256(int256(output));if(result>cap) revert IntermediateCap(leg,result);
        return result;
    }
}

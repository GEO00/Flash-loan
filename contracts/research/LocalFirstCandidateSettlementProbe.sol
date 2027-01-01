// SPDX-License-Identifier: MIT
pragma solidity >=0.8.10 <0.9.0;

// Disposable local research only, never production. ABI references:
// first historical identity/source review (V3 pool and V4 manager) and
// first hooked nominal endpoint archive. No arbitrary targets or calldata.
// Runner must independently check the source header, AXIS implementation
// slot, token behavior/dependencies, exact generated owner and node isolation.
interface IFirstCandidateToken {
    function balanceOf(address who) external view returns (uint256);
    function allowance(address owner, address spender) external view returns (uint256);
    function decimals() external view returns (uint8);
    function transfer(address to, uint256 amount) external returns (bool);
}
interface IFirstCandidateV3 {
    function swap(address recipient, bool zeroForOne, int256 amountSpecified, uint160 sqrtPriceLimitX96, bytes calldata data) external returns (int256 amount0, int256 amount1);
    function token0() external view returns (address);
    function token1() external view returns (address);
    function factory() external view returns (address);
    function fee() external view returns (uint24);
    function tickSpacing() external view returns (int24);
    function liquidity() external view returns (uint128);
    function slot0() external view returns (uint160,int24,uint16,uint16,uint16,uint8,bool);
}
interface IFirstCandidateManager {
    struct PoolKey { address currency0; address currency1; uint24 fee; int24 tickSpacing; address hooks; }
    struct SwapParams { bool zeroForOne; int256 amountSpecified; uint160 sqrtPriceLimitX96; }
    function unlock(bytes calldata data) external returns (bytes memory);
    function swap(PoolKey calldata key, SwapParams calldata params, bytes calldata hookData) external returns (int256);
    function sync(address currency) external;
    function settle() external payable returns (uint256 paid);
    function take(address currency,address to,uint256 amount) external;
}

contract LocalFirstCandidateSettlementProbe {
    address public constant AXIS=address(bytes20(hex"5be75e3b0aff5d1a042a5363ae36acb1d6d755ea"));
    address public constant USDC=address(bytes20(hex"833589fcd6edb6e08f4c7c32d4f71b54bda02913"));
    address public constant V3=address(bytes20(hex"e1bfc5ada1125718b53b2affc638ba9981f6070f"));
    address public constant FACTORY=address(bytes20(hex"33128a8fc17869897dce68ed026d694621f6fdfd"));
    address public constant MANAGER=address(bytes20(hex"498581ff718922c3f8e6a244956af099b2652b2b"));
    address public constant HOOK=address(bytes20(hex"b0b24b89db0dafbe43c5b40226b63a179f592880"));
    address public constant AXIS_IMPLEMENTATION=address(bytes20(hex"24eb5084f83bea9f0eda8d53130bad9b62e08788"));
    bytes32 public constant V3_HASH=0x1cca04cba79a15974632e839f11acd3d91cd46c0ff6d17d00fb25040a5dcf655;
    bytes32 public constant FACTORY_HASH=0x95707a4ac71f20181a63ef7d180e3c625be5d20fc8f6f980befa966bad568132;
    bytes32 public constant MANAGER_HASH=0x83b2af6e9f3158defc2811cbcb0db71ecf8b2ba2abea39c39e370ac5c6f43eb6;
    bytes32 public constant HOOK_HASH=0xdb992c225ee2523445c10a64cf01daa3bd6800d97abd94752be7ab2328aff659;
    bytes32 public constant AXIS_HASH=0x864cc9ad53b338b82da1f7cab85ab0b3d5c8861acb422b6fec63cf36234f36a6;
    bytes32 public constant AXIS_IMPLEMENTATION_HASH=0xae2941a6879841d988097e625f1e7787e5b1229f0af214928cf307470d12a19d;
    bytes32 public constant USDC_HASH=0xa6705a10bb756b5dea144591118be77d7af0c3eee3bf2dfe2583dcb0364fefab;
    uint256 public constant PARENT_BLOCK=77428675;
    bytes32 public constant PARENT_HASH=0x35b7981f2252d859831bcd44b0f58a16e8720250467d1b1d4a280bd7df93e980;
    uint256 public constant PARENT_TIME=1798676110;
    bytes32 public constant V4_POOL_ID=0xc19d91d99afc0332e5013a569c9721cd9ecb51a14c851f7a189a140950a627fa;
    uint256 public constant INPUT_USDC=1499117;
    uint256 private constant MAX_AXIS=40000000000000000000;
    uint256 private constant MAX_USDC=3000000;
    // Source TickMath limits (one unit within each protocol boundary).
    uint160 private constant MAX_LIMIT=1461446703485210103287273052203988822378723970341;
    uint160 private constant MIN_LIMIT=4295128740;
    address public immutable owner;
    uint256 public nonce;
    uint8 private stage; // 0 idle, 1 expected V3 callback, 2 expected manager callback, 3 manager callback executing, 4 V3 paid.
    bytes32 private requestHash;
    uint256 private intermediateAxis;
    uint256 private returnedUsdc;

    struct Balance { uint256 axis; uint256 usdc; uint256 nativeAmount; }
    event SettlementObserved(uint256 inputUsdc,uint256 intermediateAxis,uint256 returnedUsdc,uint256 residualUsdc);
    error Boundary();
    error InvalidRequest();
    error UntrustedCallback();
    error SettlementMismatch();
    error FullConsumptionMismatch();
    error InsufficientRepayment();

    constructor() {
        owner=msg.sender;
        _boundary(PARENT_BLOCK+1);
        _initialV3State();
    }
    function _key() private pure returns(IFirstCandidateManager.PoolKey memory) {
        return IFirstCandidateManager.PoolKey(AXIS,USDC,100,1,HOOK);
    }
    // Exact reviewed hook getters, frozen selectors from the actual identity
    // journal: manager, pool start time, enabled, started and key hash.
    function _hookWord(bytes memory data) private view returns(bytes32 value) {
        (bool success,bytes memory result)=HOOK.staticcall(data);
        if(!success||result.length!=32) revert Boundary();
        value=abi.decode(result,(bytes32));
    }
    function _boundary(uint256 expectedBlock) private view {
        if(block.chainid!=31337||block.number!=expectedBlock||blockhash(PARENT_BLOCK)!=PARENT_HASH||
            block.timestamp<PARENT_TIME||block.timestamp>PARENT_TIME+2||
            V3.codehash!=V3_HASH||FACTORY.codehash!=FACTORY_HASH||MANAGER.codehash!=MANAGER_HASH||HOOK.codehash!=HOOK_HASH||
            AXIS.codehash!=AXIS_HASH||AXIS_IMPLEMENTATION.codehash!=AXIS_IMPLEMENTATION_HASH||USDC.codehash!=USDC_HASH) revert Boundary();
        IFirstCandidateV3 p=IFirstCandidateV3(V3);
        if(p.token0()!=AXIS||p.token1()!=USDC||p.factory()!=FACTORY||p.fee()!=500||p.tickSpacing()!=10||
            IFirstCandidateToken(AXIS).decimals()!=18||IFirstCandidateToken(USDC).decimals()!=6||
            keccak256(abi.encode(_key()))!=V4_POOL_ID) revert Boundary();
        if(_hookWord(abi.encodeWithSelector(bytes4(0xdc4c90d3)))!=bytes32(uint256(uint160(MANAGER)))||
            _hookWord(abi.encodeWithSelector(bytes4(0x8a451723),V4_POOL_ID))!=bytes32(uint256(1792580400))||
            _hookWord(abi.encodeWithSelector(bytes4(0x64a361c0),V4_POOL_ID))!=bytes32(uint256(1))||
            _hookWord(abi.encodeWithSelector(bytes4(0xd79af5b4),V4_POOL_ID))!=bytes32(uint256(1))||
            _hookWord(abi.encodeWithSelector(bytes4(0xb126d1d0),_key()))!=V4_POOL_ID) revert Boundary();
    }
    function _initialV3State() private view {
        (uint160 price,int24 tick,uint16 index,uint16 cardinality,uint16 next,uint8 feeProtocol,bool unlocked)=IFirstCandidateV3(V3).slot0();
        if(price!=21826880832565971565395||tick!=-302110||index!=246||cardinality!=334||next!=334||feeProtocol!=68||!unlocked||
            IFirstCandidateV3(V3).liquidity()!=3247963796927878) revert Boundary();
    }
    function _balance(address account) private view returns(Balance memory) {
        return Balance(IFirstCandidateToken(AXIS).balanceOf(account),IFirstCandidateToken(USDC).balanceOf(account),account.balance);
    }
    function _same(Balance memory a,Balance memory b) private pure returns(bool) {
        return a.axis==b.axis&&a.usdc==b.usdc&&a.nativeAmount==b.nativeAmount;
    }
    function _noAllowances() private view {
        if(IFirstCandidateToken(AXIS).allowance(address(this),V3)!=0||IFirstCandidateToken(AXIS).allowance(address(this),MANAGER)!=0||
           IFirstCandidateToken(USDC).allowance(address(this),V3)!=0||IFirstCandidateToken(USDC).allowance(address(this),MANAGER)!=0) revert SettlementMismatch();
    }
    function run() external {
        if(msg.sender!=owner||nonce!=0||stage!=0) revert InvalidRequest();
        _boundary(PARENT_BLOCK+2);_initialV3State();_noAllowances();
        Balance memory selfBefore=_balance(address(this));
        if(selfBefore.axis!=0||selfBefore.usdc!=0||selfBefore.nativeAmount!=0) revert InvalidRequest();
        Balance memory v3Before=_balance(V3);
        Balance memory managerBefore=_balance(MANAGER);
        Balance memory hookBefore=_balance(HOOK);
        Balance memory ownerBefore=_balance(owner);
        nonce=1;
        bytes memory data=abi.encode(address(this),owner,nonce,INPUT_USDC);
        requestHash=keccak256(data);stage=1;
        (int256 amount0,int256 amount1)=IFirstCandidateV3(V3).swap(address(this),false,int256(INPUT_USDC),MAX_LIMIT,data);
        if(stage!=4||amount0!=-int256(intermediateAxis)||amount1!=int256(INPUT_USDC)) revert FullConsumptionMismatch();
        _checkFinal(v3Before,managerBefore,hookBefore,ownerBefore);
        _boundary(PARENT_BLOCK+2);_noAllowances();
        emit SettlementObserved(INPUT_USDC,intermediateAxis,returnedUsdc,returnedUsdc-INPUT_USDC);
        stage=0;requestHash=bytes32(0);
    }
    function _checkFinal(Balance memory v3Before,Balance memory managerBefore,Balance memory hookBefore,Balance memory ownerBefore) private view {
        Balance memory self=_balance(address(this));
        Balance memory p=_balance(V3);
        Balance memory m=_balance(MANAGER);
        Balance memory o=_balance(owner);
        if(self.axis!=0||self.usdc!=returnedUsdc-INPUT_USDC||self.nativeAmount!=0||
           p.axis+intermediateAxis!=v3Before.axis||p.usdc!=v3Before.usdc+INPUT_USDC||p.nativeAmount!=v3Before.nativeAmount||
           m.axis!=managerBefore.axis+intermediateAxis||m.usdc+returnedUsdc!=managerBefore.usdc||m.nativeAmount!=managerBefore.nativeAmount||
           !_same(_balance(HOOK),hookBefore)||o.axis!=ownerBefore.axis||o.usdc!=ownerBefore.usdc) revert SettlementMismatch();
    }
    function uniswapV3SwapCallback(int256 amount0Delta,int256 amount1Delta,bytes calldata data) external {
        if(msg.sender!=V3||stage!=1||data.length!=128||keccak256(data)!=requestHash) revert UntrustedCallback();
        _boundary(PARENT_BLOCK+2);
        if(amount0Delta>=0||amount0Delta < -int256(MAX_AXIS)||amount1Delta!=int256(INPUT_USDC)) revert FullConsumptionMismatch();
        intermediateAxis=uint256(-amount0Delta);
        if(IFirstCandidateToken(AXIS).balanceOf(address(this))!=intermediateAxis||
            IFirstCandidateToken(USDC).balanceOf(address(this))!=0) revert SettlementMismatch();
        stage=2;
        bytes memory result=IFirstCandidateManager(MANAGER).unlock(data);
        // The pinned PoolManager unlock requires the global outstanding
        // currency delta count to be zero before it returns. No bypass.
        if(stage!=3||keccak256(result)!=keccak256(abi.encode(intermediateAxis,returnedUsdc))||
            IFirstCandidateToken(AXIS).balanceOf(address(this))!=0||
            IFirstCandidateToken(USDC).balanceOf(address(this))!=returnedUsdc) revert SettlementMismatch();
        if(returnedUsdc<INPUT_USDC) revert InsufficientRepayment();
        stage=4;
        if(!IFirstCandidateToken(USDC).transfer(V3,INPUT_USDC)||
            IFirstCandidateToken(USDC).balanceOf(address(this))!=returnedUsdc-INPUT_USDC) revert SettlementMismatch();
    }
    function unlockCallback(bytes calldata data) external returns(bytes memory) {
        if(msg.sender!=MANAGER||stage!=2||data.length!=128||keccak256(data)!=requestHash) revert UntrustedCallback();
        _boundary(PARENT_BLOCK+2);stage=3;
        IFirstCandidateManager manager=IFirstCandidateManager(MANAGER);
        int256 delta=manager.swap(_key(),IFirstCandidateManager.SwapParams(true,-int256(intermediateAxis),MIN_LIMIT),"");
        int128 amount0=int128(delta>>128);int128 amount1=int128(delta);
        if(int256(amount0)!=-int256(intermediateAxis)||amount1<=0||uint256(int256(amount1))>MAX_USDC) revert FullConsumptionMismatch();
        returnedUsdc=uint256(int256(amount1));
        manager.sync(AXIS);
        if(!IFirstCandidateToken(AXIS).transfer(MANAGER,intermediateAxis)||manager.settle()!=intermediateAxis||
            IFirstCandidateToken(AXIS).balanceOf(address(this))!=0) revert SettlementMismatch();
        manager.take(USDC,address(this),returnedUsdc);
        if(IFirstCandidateToken(USDC).balanceOf(address(this))!=returnedUsdc) revert SettlementMismatch();
        return abi.encode(intermediateAxis,returnedUsdc);
    }
}

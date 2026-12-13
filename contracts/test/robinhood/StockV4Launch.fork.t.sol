// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Test} from "forge-std/Test.sol";
import {GotonStockV4Factory} from "../../src/chains/robinhood/GotonStockV4Factory.sol";
import {GotonV4Hook} from "../../src/core/GotonV4Hook.sol";
import {GotonFeeSplitterDeployer} from "../../src/core/GotonFeeSplitter.sol";
import {GotonV4Router} from "../../src/core/GotonV4Router.sol";
import {LaunchpadToken} from "../../src/core/LaunchpadToken.sol";
import {VestingVault} from "../../src/core/VestingVault.sol";
import {PoolKey} from "../../src/interfaces/IUniswapV4.sol";
import {IPoolManagerV4} from "../../src/interfaces/external/IUniswapV4Core.sol";

interface IERC20Full {
    function balanceOf(address) external view returns (uint256);
    function approve(address, uint256) external returns (bool);
    function transfer(address, uint256) external returns (bool);
    function transferFrom(address, address, uint256) external returns (bool);
}

/// @dev A quote that keeps 1% of every transfer, to prove the factory refuses it.
contract FeeOnTransferToken {
    mapping(address => uint256) public balanceOf;
    mapping(address => mapping(address => uint256)) public allowance;

    function mint(address to, uint256 amount) external {
        balanceOf[to] += amount;
    }

    function approve(address spender, uint256 amount) external returns (bool) {
        allowance[msg.sender][spender] = amount;
        return true;
    }

    function transfer(address to, uint256 amount) external returns (bool) {
        return _move(msg.sender, to, amount);
    }

    function transferFrom(address from, address to, uint256 amount) external returns (bool) {
        allowance[from][msg.sender] -= amount;
        return _move(from, to, amount);
    }

    function _move(address from, address to, uint256 amount) private returns (bool) {
        balanceOf[from] -= amount;
        balanceOf[to] += amount - amount / 100;
        return true;
    }
}

/**
 * Fork tests of ADR 003 launches priced in the real NVDA Robinhood Stock Token, against Robinhood
 * Chain mainnet's Uniswap v4 PoolManager. Trades go through GotonV4Router (ERC-20 transferFrom).
 * Run with: ROBINHOOD_RPC_URL=https://rpc.mainnet.chain.robinhood.com \
 *   forge test --match-path test/robinhood/StockV4Launch.fork.t.sol
 */
contract StockV4LaunchForkTest is Test {
    IPoolManagerV4 constant PM = IPoolManagerV4(0x8366a39CC670B4001A1121B8F6A443A643e40951);
    /// @dev Robinhood NVDA Stock Token (beacon proxy, 18 decimals), from Robinhood's asset list.
    address constant NVDA = 0xd0601CE157Db5bdC3162BbaC2a2C8aF5320D9EEC;
    address constant HOOK_ADDRESS = 0xC0fFEE00000000000000000000000000000020cc;
    address constant DEAD = 0x000000000000000000000000000000000000dEaD;

    // Opening ~$2,480 and graduation ~$45,079 FDV with NVDA at ~$180 (ADR 003: the Arc profile in USD).
    int24 constant NVDA_INITIAL_TICK = 181_000;
    int24 constant NVDA_BOND_TICK = 152_000;
    uint256 constant NVDA_MIN_PREBUY = 0.025 ether; // ~$4.50

    GotonStockV4Factory factory;
    GotonV4Hook hook;
    GotonV4Router router;
    VestingVault vestingVault;
    address payable treasury = payable(makeAddr("treasury"));
    address creator = makeAddr("creator");
    address trader = makeAddr("trader");

    function setUp() public {
        string memory rpc = vm.envOr("ROBINHOOD_RPC_URL", string(""));
        if (bytes(rpc).length == 0) {
            vm.skip(true);
            return;
        }
        vm.createSelectFork(rpc);

        deployCodeTo("GotonV4Hook.sol:GotonV4Hook", abi.encode(PM, address(this)), HOOK_ADDRESS);
        hook = GotonV4Hook(HOOK_ADDRESS);
        vestingVault = new VestingVault(address(this));
        factory = new GotonStockV4Factory(PM, hook, new GotonFeeSplitterDeployer(), treasury, vestingVault, 0.01 ether);
        vestingVault.setLauncher(address(factory), true);
        hook.setFactory(address(factory));
        factory.setQuote(NVDA, true, NVDA_INITIAL_TICK, NVDA_BOND_TICK, NVDA_MIN_PREBUY);
        router = new GotonV4Router(PM, address(0), 1);

        deal(NVDA, creator, 100 ether);
        deal(NVDA, trader, 100 ether);
        vm.deal(creator, 1 ether);
    }

    function _meta() internal pure returns (GotonStockV4Factory.TokenMetadata memory) {
        return GotonStockV4Factory.TokenMetadata("Green Chip", "CHIP", "ipfs://logo", "priced in NVDA", "", "", "");
    }

    function _tax() internal pure returns (GotonStockV4Factory.TaxConfig memory) {
        return GotonStockV4Factory.TaxConfig(100, 100, 8_000, 1_000, 0, 1_000);
    }

    function _launch(uint256 prebuy) internal returns (address token, bytes32 poolId) {
        vm.startPrank(creator);
        IERC20Full(NVDA).approve(address(factory), prebuy);
        (token, poolId) = factory.launchToken(NVDA, _meta(), _tax(), prebuy, 0);
        vm.stopPrank();
    }

    function _swap(address who, address token, bool buy, uint256 amountIn) internal returns (uint256 out) {
        PoolKey memory key = factory.poolKeyOf(token);
        bool nvdaIs0 = key.currency0 == NVDA;
        address currencyIn = buy ? NVDA : token;
        vm.startPrank(who);
        IERC20Full(currencyIn).approve(address(router), amountIn);
        out = router.swapExactIn(key, buy == nvdaIs0, amountIn, 0, who, block.timestamp);
        vm.stopPrank();
    }

    function test_LaunchPricedInNvdaLocksSupplyAndPrebuys() public {
        uint256 nvdaBefore = IERC20Full(NVDA).balanceOf(creator);
        (address token, bytes32 poolId) = _launch(0.1 ether);

        assertEq(IERC20Full(NVDA).balanceOf(creator), nvdaBefore - 0.1 ether, "prebuy pulled");
        uint256 creatorTokens = IERC20Full(token).balanceOf(creator);
        assertGt(creatorTokens, 0, "creator got tokens");
        assertLe(creatorTokens, LaunchpadToken(token).totalSupply() * 500 / 10_000, "dev buy cap");
        assertEq(IERC20Full(token).balanceOf(address(factory)), 0, "factory keeps no tokens");
        assertEq(IERC20Full(NVDA).balanceOf(address(factory)), 0, "factory keeps no NVDA");

        (,, address quote, bytes32 storedId,, , int24 tick) = factory.launches(token);
        assertEq(quote, NVDA);
        assertEq(storedId, poolId);
        assertEq(tick, NVDA_INITIAL_TICK);
    }

    function test_TradersBuyAndSellInNvdaAndTaxGoesToSplitter() public {
        (address token, bytes32 poolId) = _launch(0.1 ether);
        hook.flushTaxes(poolId);
        (address creator_, address splitter,,,,,) = factory.launches(token);
        assertEq(creator_, creator);

        vm.roll(block.number + 5); // past the anti-snipe window
        vm.warp(block.timestamp + 120);
        uint256 got = _swap(trader, token, true, 1 ether);
        assertGt(got, 0, "bought");
        uint256 nvdaBack = _swap(trader, token, false, got / 2);
        assertGt(nvdaBack, 0, "sold");

        uint256 before = IERC20Full(NVDA).balanceOf(splitter);
        hook.flushTaxes(poolId);
        assertGt(IERC20Full(NVDA).balanceOf(splitter), before, "tax paid in NVDA");
    }

    function test_CollectFeesKeepsWorkingAfterQuoteRetune() public {
        (address token,) = _launch(0.1 ether);
        vm.roll(block.number + 5);
        vm.warp(block.timestamp + 120);
        _swap(trader, token, true, 2 ether);

        // Retuning the asset must not move the range collectFees reads for live launches.
        factory.setQuote(NVDA, true, NVDA_INITIAL_TICK + 2_000, NVDA_BOND_TICK + 2_000, NVDA_MIN_PREBUY);
        (uint256 quoteFees,) = factory.collectFees(token);
        assertGt(quoteFees, 0, "LP fees collected in NVDA");
    }

    /// @dev Same profile as Arc's test_GraduatesInPlaceAroundFortyFiveThousandFdv, in NVDA (~$180).
    function test_GraduatesInPlaceAtTheBondTick() public {
        (address token, bytes32 poolId) = _launch(0.1 ether);
        vm.roll(block.number + 5);
        vm.warp(block.timestamp + 120);
        _swap(trader, token, true, 28 ether); // ~$5,000
        assertTrue(hook.bonded(poolId), "below bond tick");
        _swap(trader, token, true, 28 ether);
        assertFalse(hook.bonded(poolId), "crossed bond tick");
        // Trading continues in the same pool after graduation.
        assertGt(_swap(trader, token, false, IERC20Full(token).balanceOf(trader) / 10), 0);
    }

    function test_IssuerPauseStopsTradingWithoutLosingAnything() public {
        (address token,) = _launch(0.1 ether);
        vm.roll(block.number + 5);
        vm.warp(block.timestamp + 120);

        // Stand-in for the issuer pausing the Stock Token: every NVDA transfer reverts.
        vm.mockCallRevert(NVDA, abi.encodeWithSelector(IERC20Full.transferFrom.selector), "IsPaused");
        PoolKey memory key = factory.poolKeyOf(token);
        vm.startPrank(trader);
        IERC20Full(NVDA).approve(address(router), 1 ether);
        vm.expectRevert();
        router.swapExactIn(key, key.currency0 == NVDA, 1 ether, 0, trader, block.timestamp);
        vm.stopPrank();

        vm.clearMockedCalls();
        assertGt(_swap(trader, token, true, 1 ether), 0, "trading resumes after unpause");
    }

    function test_RejectsDisabledUnknownAndUnderpaidLaunches() public {
        vm.startPrank(creator);
        IERC20Full(NVDA).approve(address(factory), 1 ether);

        vm.expectRevert(GotonStockV4Factory.QuoteNotEnabled.selector);
        factory.launchToken(makeAddr("notAStock"), _meta(), _tax(), 0.1 ether, 0);

        vm.expectRevert(GotonStockV4Factory.InvalidPrebuy.selector);
        factory.launchToken(NVDA, _meta(), _tax(), NVDA_MIN_PREBUY - 1, 0);

        vm.expectRevert(GotonStockV4Factory.InvalidFee.selector);
        factory.launchToken{value: 1}(NVDA, _meta(), _tax(), 0.1 ether, 0);
        vm.stopPrank();

        factory.setQuote(NVDA, false, 0, 0, 0);
        vm.prank(creator);
        vm.expectRevert(GotonStockV4Factory.QuoteNotEnabled.selector);
        factory.launchToken(NVDA, _meta(), _tax(), 0.1 ether, 0);
    }

    function test_RejectsFeeOnTransferQuote() public {
        FeeOnTransferToken fot = new FeeOnTransferToken();
        factory.setQuote(address(fot), true, NVDA_INITIAL_TICK, NVDA_BOND_TICK, 1);
        fot.mint(creator, 10 ether);
        vm.startPrank(creator);
        fot.approve(address(factory), 1 ether);
        vm.expectRevert(GotonStockV4Factory.QuoteFeeOnTransfer.selector);
        factory.launchToken(address(fot), _meta(), _tax(), 1 ether, 0);
        vm.stopPrank();
    }

    function test_LaunchFeeIsPaidInEth() public {
        factory.setLaunchFee(0.0005 ether);
        vm.startPrank(creator);
        IERC20Full(NVDA).approve(address(factory), 0.1 ether);
        factory.launchToken{value: 0.0005 ether}(NVDA, _meta(), _tax(), 0.1 ether, 0);
        vm.stopPrank();
        assertEq(treasury.balance, 0.0005 ether);
    }

    function test_OnlyOwnerManagesQuotes() public {
        vm.prank(creator);
        vm.expectRevert(GotonStockV4Factory.Unauthorized.selector);
        factory.setQuote(NVDA, true, NVDA_INITIAL_TICK, NVDA_BOND_TICK, 1);

        vm.expectRevert(GotonStockV4Factory.InvalidParams.selector);
        factory.setQuote(NVDA, true, NVDA_BOND_TICK, NVDA_INITIAL_TICK, 1); // bond above opening
        assertEq(factory.getQuoteCount(), 1);
    }
}

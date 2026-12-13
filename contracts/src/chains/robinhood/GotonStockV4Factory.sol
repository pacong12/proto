// SPDX-License-Identifier: BUSL-1.1
pragma solidity ^0.8.24;

import {LaunchpadToken} from "../../core/LaunchpadToken.sol";
import {EmergencyPause} from "../../core/EmergencyPause.sol";
import {ILaunchpadToken} from "../../interfaces/ILaunchpadToken.sol";
import {IVestingVault} from "../../interfaces/IVestingVault.sol";
import {PoolKey, PoolIdLibrary} from "../../interfaces/IUniswapV4.sol";
import {
    IPoolManagerV4,
    IUnlockCallback,
    ModifyLiquidityParams,
    SwapParams
} from "../../interfaces/external/IUniswapV4Core.sol";
import {TickMath} from "../../libraries/v4/TickMath.sol";
import {V4Lib} from "../../libraries/v4/V4Lib.sol";
import {GotonFeeSplitter, GotonFeeSplitterDeployer} from "../../core/GotonFeeSplitter.sol";
import {GotonV4Hook} from "../../core/GotonV4Hook.sol";

interface IERC20Stock {
    function balanceOf(address account) external view returns (uint256);
    function transfer(address to, uint256 amount) external returns (bool);
    function transferFrom(address from, address to, uint256 amount) external returns (bool);
}

/**
 * @title GotonStockV4Factory
 * @notice In-pool Uniswap v4 launches on Robinhood Chain priced in a Robinhood Stock Token (NVDA,
 *         TSLA, ...) instead of ETH. ADR 003. The launch itself is GotonInPoolV4Factory's (the Arc
 *         model): 100% of supply as single-sided liquidity locked in a token/STOCK pool, an atomic
 *         creator prebuy, and GotonV4Hook charging the fixed tax in the Stock Token.
 *
 * Differences from GotonInPoolV4Factory, which this contract does not change:
 *   - Several quote assets, each approved by the owner (the Safe) with its own ticks and minimum
 *     prebuy, as Pons V2 does with one factory and one hook. `setQuote` can disable an asset for
 *     new launches at once; its live pools keep trading.
 *   - The prebuy is an ERC-20 amount pulled with transferFrom (approve first); msg.value pays only
 *     the ETH launch fee. The amount received is checked, so a fee-on-transfer quote cannot launch.
 *   - Each launch stores its own opening tick, so a later `setQuote` never moves the range that
 *     `collectFees` reads (GotonInPoolV4Factory reads the current initialTick there).
 *
 * Stock Tokens are upgradeable, pausable and blocklisting contracts controlled by their issuer
 * (ADR 003, Risks). goton cannot stop the issuer from pausing transfers or acting on the v4
 * PoolManager; liquidity here is locked against goton and the creator, not against the issuer.
 */
contract GotonStockV4Factory is IUnlockCallback, EmergencyPause {
    using PoolIdLibrary for PoolKey;

    struct TokenMetadata {
        string name;
        string symbol;
        string logo;
        string description;
        string twitter;
        string telegram;
        string website;
    }

    /// @notice Fixed-forever tax: buy/sell bps plus how the post-protocol remainder is split.
    struct TaxConfig {
        uint16 buyTaxBps;
        uint16 sellTaxBps;
        uint16 holdersBps;
        uint16 burnBps;
        uint16 creatorBps;
        uint16 liquidityBps;
    }

    /// @notice Launch parameters of one approved quote asset, in that asset's units.
    struct QuoteConfig {
        bool enabled;
        int24 initialTick;
        int24 bondTick;
        uint256 minPrebuy;
    }

    struct Launch {
        address creator;
        address splitter;
        address quote;
        bytes32 poolId;
        uint64 createdAt;
        bool quoteIsCurrency0;
        int24 initialTick;
    }

    uint256 private constant BPS = 10_000;
    address private constant DEAD = 0x000000000000000000000000000000000000dEaD;

    uint24 public constant POOL_FEE = 10_000;
    int24 public constant TICK_SPACING = 200;
    int24 public constant FULL_RANGE_TICK = 887_200;
    uint16 public constant MAX_TAX_BPS = 1_000;
    uint16 public constant MAX_PROTOCOL_FEE_BPS = 3_000;
    uint16 public constant MAX_DEV_BUY_BPS = 1_000;

    IPoolManagerV4 public immutable poolManager;
    GotonV4Hook public immutable hook;
    GotonFeeSplitterDeployer public immutable splitterDeployer;
    IVestingVault public immutable vestingVault;
    /// @notice Hard cap on the owner-set launch fee, in ETH wei.
    uint256 public immutable maxLaunchFee;

    mapping(address => QuoteConfig) public quotes;
    address[] public quoteList;

    uint16 public maxDevBuyBps = 500;
    uint16 public protocolFeeBps = 3_000;
    uint256 public launchFee;

    address payable public protocolFeeRecipient;
    address public buybackVault;
    address public liquidityVault;
    address public owner;
    address public pendingOwner;

    bool private _locked;
    uint256 private _nonce;

    mapping(address => Launch) public launches;
    address[] public allLaunches;

    enum Action {
        Launch,
        CollectFees
    }

    event TokenLaunchedV4(
        address indexed token,
        bytes32 indexed poolId,
        address indexed creator,
        address splitter,
        address quote,
        string name,
        string symbol,
        uint256 prebuy,
        uint256 creatorTokens
    );
    event LpFeesCollected(address indexed token, uint256 quoteFees, uint256 tokenFeesBurned);
    event QuoteSet(address indexed quote, bool enabled, int24 initialTick, int24 bondTick, uint256 minPrebuy);
    event LaunchParamsUpdated(uint16 maxDevBuyBps, uint16 protocolFeeBps);
    event LaunchFeeUpdated(uint256 oldFee, uint256 newFee);
    event RecipientsUpdated(address protocolFeeRecipient, address buybackVault, address liquidityVault);
    event OwnershipTransferProposed(address indexed proposed);
    event OwnershipTransferred(address indexed previousOwner, address indexed newOwner);

    error InvalidFee();
    error InvalidPrebuy();
    error InvalidTax();
    error InvalidParams();
    error QuoteNotEnabled();
    error QuoteFeeOnTransfer();
    error DevBuyTooLarge();
    error Slippage();
    error UnknownToken();
    error TransferFailed();
    error ZeroAddress();
    error Unauthorized();
    error NoPendingOwner();
    error Reentrancy();

    modifier onlyOwner() {
        if (msg.sender != owner) revert Unauthorized();
        _;
    }

    modifier nonReentrant() {
        if (_locked) revert Reentrancy();
        _locked = true;
        _;
        _locked = false;
    }

    constructor(
        IPoolManagerV4 _poolManager,
        GotonV4Hook _hook,
        GotonFeeSplitterDeployer _splitterDeployer,
        address payable _feeRecipient,
        IVestingVault _vestingVault,
        uint256 _maxLaunchFee
    ) {
        if (
            address(_poolManager) == address(0) || address(_hook) == address(0)
                || address(_splitterDeployer) == address(0) || _feeRecipient == address(0)
                || address(_vestingVault) == address(0)
        ) revert ZeroAddress();
        poolManager = _poolManager;
        hook = _hook;
        splitterDeployer = _splitterDeployer;
        vestingVault = _vestingVault;
        maxLaunchFee = _maxLaunchFee;
        protocolFeeRecipient = _feeRecipient;
        buybackVault = _feeRecipient;
        liquidityVault = _feeRecipient;
        owner = msg.sender;
    }

    // ---------------------------------------------------------------------------
    // Launch
    // ---------------------------------------------------------------------------

    /**
     * @notice Launch a token directly into its token/`quote` Uniswap v4 pool.
     * @dev msg.value must equal launchFee (ETH). `prebuy` of `quote` is pulled from the caller, who
     *      must have approved this factory for it.
     * @param minTokensOut Slippage floor for the creator prebuy.
     */
    function launchToken(
        address quote,
        TokenMetadata calldata meta,
        TaxConfig calldata tax,
        uint256 prebuy,
        uint256 minTokensOut
    ) external payable nonReentrant whenNotPaused returns (address tokenAddress, bytes32 poolId) {
        (tokenAddress, poolId,) = _launch(quote, meta, tax, prebuy, minTokensOut, msg.sender);
    }

    /// @notice launchToken that locks the creator's prebuy in `vestingVault` (see GotonInPoolV4Factory).
    // slither-disable-next-line unused-return (the schedule id is not needed)
    function launchTokenWithVesting(
        address quote,
        TokenMetadata calldata meta,
        TaxConfig calldata tax,
        uint256 prebuy,
        uint256 minTokensOut,
        uint64 vestingCliff,
        uint64 vestingDuration
    ) external payable nonReentrant whenNotPaused returns (address tokenAddress, bytes32 poolId) {
        uint256 creatorTokens;
        (tokenAddress, poolId, creatorTokens) =
            _launch(quote, meta, tax, prebuy, minTokensOut, address(vestingVault));
        vestingVault.createSchedule(tokenAddress, msg.sender, creatorTokens, vestingCliff, vestingDuration);
    }

    // slither-disable-next-line unused-return,reentrancy-no-eth (the quote is an approved Stock Token; state is written before the external pool calls that depend on it)
    function _launch(
        address quote,
        TokenMetadata calldata meta,
        TaxConfig calldata tax,
        uint256 prebuy,
        uint256 minTokensOut,
        address tokenRecipient
    ) private returns (address tokenAddress, bytes32 poolId, uint256 creatorTokens) {
        QuoteConfig memory q = quotes[quote];
        if (!q.enabled) revert QuoteNotEnabled();
        if (msg.value != launchFee) revert InvalidFee();
        if (prebuy < q.minPrebuy) revert InvalidPrebuy();
        _validateTax(tax);

        // Pull the prebuy first and check what arrived: a fee-on-transfer quote cannot settle a v4 swap.
        uint256 before = IERC20Stock(quote).balanceOf(address(this));
        if (!IERC20Stock(quote).transferFrom(msg.sender, address(this), prebuy)) revert TransferFailed();
        // slither-disable-next-line reentrancy-balance (the delta is the point: nonReentrant blocks re-entry, and any extra inflow fails the equality)
        if (IERC20Stock(quote).balanceOf(address(this)) - before != prebuy) revert QuoteFeeOnTransfer();

        LaunchpadToken token = new LaunchpadToken{salt: _tokenSalt(msg.sender, _nonce++)}();
        tokenAddress = address(token);
        // liquidityPool is intentionally never set: taxes live in the hook (see GotonInPoolV4Factory).
        token.initialize(
            meta.name,
            meta.symbol,
            meta.logo,
            meta.description,
            ILaunchpadToken.Socials({
                twitter: meta.twitter, telegram: meta.telegram, discord: "", website: meta.website, farcaster: ""
            }),
            msg.sender,
            quote,
            address(this)
        );

        GotonFeeSplitter splitter = GotonFeeSplitter(
            payable(splitterDeployer.deploy(
                    GotonFeeSplitter.Config({
                        token: tokenAddress,
                        quoteAsset: quote,
                        hook: address(hook),
                        factory: address(this),
                        poolManager: address(poolManager),
                        excluded: address(0),
                        treasury: protocolFeeRecipient,
                        buybackVault: buybackVault,
                        liquidityVault: liquidityVault,
                        creator: msg.sender
                    }),
                    GotonFeeSplitter.Split({
                        protocolBps: protocolFeeBps,
                        holdersBps: tax.holdersBps,
                        burnBps: tax.burnBps,
                        creatorBps: tax.creatorBps,
                        liquidityBps: tax.liquidityBps
                    })
                ))
        );
        token.setRewardTracker(address(splitter));

        bool quoteIsCurrency0 = quote < tokenAddress;
        PoolKey memory key = _poolKey(tokenAddress, quote, quoteIsCurrency0);
        poolId = key.toId();

        launches[tokenAddress] = Launch({
            creator: msg.sender,
            splitter: address(splitter),
            quote: quote,
            poolId: poolId,
            createdAt: uint64(block.timestamp),
            quoteIsCurrency0: quoteIsCurrency0,
            initialTick: q.initialTick
        });
        allLaunches.push(tokenAddress);

        hook.registerPool(
            key,
            GotonV4Hook.PoolRegistration({
                token: tokenAddress,
                splitter: address(splitter),
                buyTaxBps: tax.buyTaxBps,
                sellTaxBps: tax.sellTaxBps,
                bondTick: quoteIsCurrency0 ? q.bondTick : -q.bondTick,
                bonded: true,
                antiSnipe: true
            })
        );

        (int24 tickLower, int24 tickUpper) = _range(quoteIsCurrency0, q.initialTick);
        poolManager.initialize(key, TickMath.getSqrtPriceAtTick(quoteIsCurrency0 ? tickUpper : tickLower));

        if (launchFee > 0) {
            (bool feeOk,) = protocolFeeRecipient.call{value: launchFee}("");
            if (!feeOk) revert TransferFailed();
        }

        creatorTokens = abi.decode(
            poolManager.unlock(
                abi.encode(Action.Launch, abi.encode(key, quoteIsCurrency0, q.initialTick, prebuy, tokenRecipient))
            ),
            (uint256)
        );
        if (creatorTokens < minTokensOut) revert Slippage();
        if (creatorTokens > (token.totalSupply() * maxDevBuyBps) / BPS) revert DevBuyTooLarge();

        uint256 dust = token.balanceOf(address(this));
        // slither-disable-next-line reentrancy-balance (burning our own token dust; nothing reads the balance afterwards)
        if (dust > 0 && !token.transfer(DEAD, dust)) revert TransferFailed();

        emit TokenLaunchedV4(
            tokenAddress, poolId, msg.sender, address(splitter), quote, meta.name, meta.symbol, prebuy, creatorTokens
        );
    }

    /**
     * @notice Collects the locked position's LP fees: the quote side goes to the token's splitter,
     *         token-side fees are burned. Callable by anyone.
     */
    function collectFees(address token) external nonReentrant returns (uint256 quoteFees, uint256 tokenFees) {
        Launch memory l = launches[token];
        if (l.splitter == address(0)) revert UnknownToken();
        (quoteFees, tokenFees) = abi.decode(
            poolManager.unlock(
                abi.encode(
                    Action.CollectFees,
                    abi.encode(
                        _poolKey(token, l.quote, l.quoteIsCurrency0),
                        l.quoteIsCurrency0,
                        l.initialTick,
                        l.quote,
                        l.splitter
                    )
                )
            ),
            (uint256, uint256)
        );
        if (quoteFees > 0) GotonFeeSplitter(payable(l.splitter)).distributeFees(quoteFees);
        emit LpFeesCollected(token, quoteFees, tokenFees);
    }

    function unlockCallback(bytes calldata data) external returns (bytes memory) {
        if (msg.sender != address(poolManager)) revert Unauthorized();
        (Action action, bytes memory payload) = abi.decode(data, (Action, bytes));
        if (action == Action.Launch) return _launchCallback(payload);
        return _collectCallback(payload);
    }

    // slither-disable-next-line unused-return (unused tuple fields)
    function _launchCallback(bytes memory payload) private returns (bytes memory) {
        (PoolKey memory key, bool quoteIsCurrency0, int24 initialTick, uint256 prebuy, address recipient) =
            abi.decode(payload, (PoolKey, bool, int24, uint256, address));
        address token = quoteIsCurrency0 ? key.currency1 : key.currency0;
        address quote = quoteIsCurrency0 ? key.currency0 : key.currency1;
        (int24 tickLower, int24 tickUpper) = _range(quoteIsCurrency0, initialTick);

        uint160 sqrtLower = TickMath.getSqrtPriceAtTick(tickLower);
        uint160 sqrtUpper = TickMath.getSqrtPriceAtTick(tickUpper);
        uint256 supply = LaunchpadToken(token).totalSupply();
        uint128 liquidity = quoteIsCurrency0
            ? V4Lib.liquidityForAmount1(sqrtLower, sqrtUpper, supply)
            : V4Lib.liquidityForAmount0(sqrtLower, sqrtUpper, supply);

        (int256 callerDelta,) = poolManager.modifyLiquidity(
            key,
            ModifyLiquidityParams({
                tickLower: tickLower, tickUpper: tickUpper, liquidityDelta: int256(uint256(liquidity)), salt: bytes32(0)
            }),
            ""
        );
        _settle(token, V4Lib.abs(quoteIsCurrency0 ? V4Lib.amount1(callerDelta) : V4Lib.amount0(callerDelta)));

        // Pay the prebuy (already held here), then swap it, hook tax included, for the creator's tokens.
        _settle(quote, prebuy);
        int256 swapDelta = poolManager.swap(
            key,
            SwapParams({
                zeroForOne: quoteIsCurrency0,
                amountSpecified: -int256(prebuy),
                sqrtPriceLimitX96: quoteIsCurrency0 ? TickMath.MIN_SQRT_PRICE + 1 : TickMath.MAX_SQRT_PRICE - 1
            }),
            ""
        );
        uint256 tokensOut = V4Lib.abs(quoteIsCurrency0 ? V4Lib.amount1(swapDelta) : V4Lib.amount0(swapDelta));
        poolManager.take(token, recipient, tokensOut);
        return abi.encode(tokensOut);
    }

    // slither-disable-next-line unused-return (unused tuple fields)
    function _collectCallback(bytes memory payload) private returns (bytes memory) {
        (PoolKey memory key, bool quoteIsCurrency0, int24 initialTick, address quote, address splitter) =
            abi.decode(payload, (PoolKey, bool, int24, address, address));
        (int24 tickLower, int24 tickUpper) = _range(quoteIsCurrency0, initialTick);
        (int256 callerDelta,) = poolManager.modifyLiquidity(
            key,
            ModifyLiquidityParams({tickLower: tickLower, tickUpper: tickUpper, liquidityDelta: 0, salt: bytes32(0)}),
            ""
        );
        uint256 fees0 = uint256(int256(V4Lib.amount0(callerDelta)));
        uint256 fees1 = uint256(int256(V4Lib.amount1(callerDelta)));
        (uint256 quoteFees, uint256 tokenFees) = quoteIsCurrency0 ? (fees0, fees1) : (fees1, fees0);
        if (quoteFees > 0) poolManager.take(quote, splitter, quoteFees);
        if (tokenFees > 0) poolManager.take(quoteIsCurrency0 ? key.currency1 : key.currency0, DEAD, tokenFees);
        return abi.encode(quoteFees, tokenFees);
    }

    /// @dev Pays `amount` of an ERC-20 to the PoolManager (sync, transfer, settle).
    // slither-disable-next-line unused-return (unused tuple fields)
    function _settle(address currency, uint256 amount) private {
        if (amount == 0) return;
        poolManager.sync(currency);
        if (!IERC20Stock(currency).transfer(address(poolManager), amount)) revert TransferFailed();
        poolManager.settle();
    }

    // ---------------------------------------------------------------------------
    // Views & helpers
    // ---------------------------------------------------------------------------

    function getLaunchCount() external view returns (uint256) {
        return allLaunches.length;
    }

    function getQuoteCount() external view returns (uint256) {
        return quoteList.length;
    }

    function predictTokenAddress(address creator, uint256 nonce) external view returns (address) {
        bytes32 hash = keccak256(
            abi.encodePacked(
                bytes1(0xff), address(this), _tokenSalt(creator, nonce), keccak256(type(LaunchpadToken).creationCode)
            )
        );
        return address(uint160(uint256(hash)));
    }

    function nextNonce() external view returns (uint256) {
        return _nonce;
    }

    function poolKeyOf(address token) external view returns (PoolKey memory) {
        Launch memory l = launches[token];
        if (l.splitter == address(0)) revert UnknownToken();
        return _poolKey(token, l.quote, l.quoteIsCurrency0);
    }

    function _poolKey(address token, address quote, bool quoteIsCurrency0) private view returns (PoolKey memory) {
        return PoolKey({
            currency0: quoteIsCurrency0 ? quote : token,
            currency1: quoteIsCurrency0 ? token : quote,
            fee: POOL_FEE,
            tickSpacing: TICK_SPACING,
            hooks: address(hook)
        });
    }

    /// @dev Range holding only the token at the opening price, mirrored when the token is currency0.
    function _range(bool quoteIsCurrency0, int24 initialTick) private pure returns (int24 tickLower, int24 tickUpper) {
        return quoteIsCurrency0 ? (-FULL_RANGE_TICK, initialTick) : (-initialTick, FULL_RANGE_TICK);
    }

    function _tokenSalt(address creator, uint256 nonce) private pure returns (bytes32) {
        return keccak256(abi.encode(creator, nonce));
    }

    function _validateTax(TaxConfig calldata tax) private pure {
        if (tax.buyTaxBps > MAX_TAX_BPS || tax.sellTaxBps > MAX_TAX_BPS) revert InvalidTax();
        if (tax.buyTaxBps == 0 && tax.sellTaxBps == 0) revert InvalidTax();
        if (uint256(tax.holdersBps) + tax.burnBps + tax.creatorBps + tax.liquidityBps != BPS) revert InvalidTax();
    }

    function _checkTicks(int24 _initialTick, int24 _bondTick) private pure {
        if (
            _initialTick <= 0 || _initialTick % TICK_SPACING != 0 || _initialTick >= FULL_RANGE_TICK
                || _bondTick >= _initialTick
        ) revert InvalidParams();
    }

    // ---------------------------------------------------------------------------
    // Admin
    // ---------------------------------------------------------------------------

    function _pauseOwner() internal view override returns (address) {
        return owner;
    }

    /**
     * @notice Approves, retunes or disables a quote asset for new launches. Live pools are unaffected:
     *         each launch keeps the ticks it opened with. Addresses come from Robinhood's canonical
     *         Stock Token list (ADR 003); never a user-supplied asset.
     */
    function setQuote(address quote, bool enabled, int24 initialTick, int24 bondTick, uint256 minPrebuy)
        external
        onlyOwner
    {
        if (quote == address(0)) revert ZeroAddress();
        if (enabled) {
            _checkTicks(initialTick, bondTick);
            if (minPrebuy == 0) revert InvalidParams();
        }
        QuoteConfig storage q = quotes[quote];
        if (q.initialTick == 0 && enabled) quoteList.push(quote);
        q.enabled = enabled;
        if (enabled) {
            q.initialTick = initialTick;
            q.bondTick = bondTick;
            q.minPrebuy = minPrebuy;
        }
        emit QuoteSet(quote, enabled, q.initialTick, q.bondTick, q.minPrebuy);
    }

    function setLaunchParams(uint16 _maxDevBuyBps, uint16 _protocolFeeBps) external onlyOwner {
        if (_maxDevBuyBps > MAX_DEV_BUY_BPS || _protocolFeeBps > MAX_PROTOCOL_FEE_BPS) revert InvalidParams();
        maxDevBuyBps = _maxDevBuyBps;
        protocolFeeBps = _protocolFeeBps;
        emit LaunchParamsUpdated(_maxDevBuyBps, _protocolFeeBps);
    }

    function setLaunchFee(uint256 newFee) external onlyOwner {
        if (newFee > maxLaunchFee) revert InvalidFee();
        emit LaunchFeeUpdated(launchFee, newFee);
        launchFee = newFee;
    }

    function setRecipients(address payable _protocolFeeRecipient, address _buybackVault, address _liquidityVault)
        external
        onlyOwner
    {
        if (_protocolFeeRecipient == address(0) || _buybackVault == address(0) || _liquidityVault == address(0)) {
            revert ZeroAddress();
        }
        protocolFeeRecipient = _protocolFeeRecipient;
        buybackVault = _buybackVault;
        liquidityVault = _liquidityVault;
        emit RecipientsUpdated(_protocolFeeRecipient, _buybackVault, _liquidityVault);
    }

    function transferOwnership(address newOwner) external onlyOwner {
        if (newOwner == address(0)) revert ZeroAddress();
        pendingOwner = newOwner;
        emit OwnershipTransferProposed(newOwner);
    }

    function acceptOwnership() external {
        if (msg.sender != pendingOwner) revert NoPendingOwner();
        emit OwnershipTransferred(owner, msg.sender);
        owner = msg.sender;
        pendingOwner = address(0);
    }
}

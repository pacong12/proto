import type { TokenRepositoryPort } from '../../core/ports/token.repository.port';
import { SqliteDatabase } from '../../core/sqlite/sqlite-database';
import { SqliteOrderStore } from '../../modules/limit-orders';
import { SqliteReferralStore } from '../../modules/referrals';
import { SqliteAlertStore } from '../../modules/alerts';
import { SqliteCommunityStore } from '../../modules/community';
import { SqlitePushStore } from '../../modules/push';
import { SqliteSocialStore } from '../../modules/social';
import { SqliteTokenStore } from '../../modules/tokens';
import { SqliteTradeStore } from '../../modules/trades';
import { SqliteTelegramTrackStore } from '../../modules/telegram';
import { SqliteLeaderboardStore } from '../../modules/leaderboard';

/**
 * The API's SQLite storage: one connection, one store per aggregate. Consumers that need one
 * aggregate should depend on its own port.
 */
export class SqliteTokenRepository implements TokenRepositoryPort {
  private readonly database: SqliteDatabase;
  private readonly tokens: SqliteTokenStore;
  private readonly trades: SqliteTradeStore;
  private readonly social: SqliteSocialStore;
  private readonly orders: SqliteOrderStore;
  private readonly referrals: SqliteReferralStore;
  private readonly alerts: SqliteAlertStore;
  private readonly push: SqlitePushStore;
  /** The community space's store, shared with the community service (same connection). */
  readonly community: SqliteCommunityStore;
  /** Groups tracking goton tokens with the Telegram bot (same connection). */
  readonly telegramTracks: SqliteTelegramTrackStore;
  /** Leaderboard queries (same connection). */
  readonly leaderboard: SqliteLeaderboardStore;

  constructor(dbPath?: string) {
    this.database = new SqliteDatabase(dbPath);
    this.tokens = new SqliteTokenStore(this.database);
    this.trades = new SqliteTradeStore(this.database, this.tokens);
    this.social = new SqliteSocialStore(this.database);
    this.orders = new SqliteOrderStore(this.database);
    this.referrals = new SqliteReferralStore(this.database);
    this.alerts = new SqliteAlertStore(this.database);
    this.push = new SqlitePushStore(this.database);
    this.community = new SqliteCommunityStore(this.database);
    this.telegramTracks = new SqliteTelegramTrackStore(this.database);
    this.leaderboard = new SqliteLeaderboardStore(this.database);
  }

  backup: SqliteDatabase['backup'] = (...args) => this.database.backup(...args);
  close: SqliteDatabase['close'] = () => this.database.close();

  save: SqliteTokenStore['save'] = (...args) => this.tokens.save(...args);
  findByAddress: SqliteTokenStore['findByAddress'] = (...args) =>
    this.tokens.findByAddress(...args);
  findAll: SqliteTokenStore['findAll'] = (...args) => this.tokens.findAll(...args);
  saveMarketData: SqliteTokenStore['saveMarketData'] = (...args) =>
    this.tokens.saveMarketData(...args);
  findStaleMarketData: SqliteTokenStore['findStaleMarketData'] = (...args) =>
    this.tokens.findStaleMarketData(...args);
  getMarketData: SqliteTokenStore['getMarketData'] = (...args) =>
    this.tokens.getMarketData(...args);
  saveBalances: SqliteTokenStore['saveBalances'] = (...args) => this.tokens.saveBalances(...args);
  markHoldersIndexed: SqliteTokenStore['markHoldersIndexed'] = (...args) =>
    this.tokens.markHoldersIndexed(...args);
  getHolderIndexedTokens: SqliteTokenStore['getHolderIndexedTokens'] = (...args) =>
    this.tokens.getHolderIndexedTokens(...args);
  findByPoolAddress: SqliteTokenStore['findByPoolAddress'] = (...args) =>
    this.tokens.findByPoolAddress(...args);
  getLastIndexedBlock: SqliteTokenStore['getLastIndexedBlock'] = (...args) =>
    this.tokens.getLastIndexedBlock(...args);
  setLastIndexedBlock: SqliteTokenStore['setLastIndexedBlock'] = (...args) =>
    this.tokens.setLastIndexedBlock(...args);
  getTokenSentiment: SqliteTokenStore['getTokenSentiment'] = (...args) =>
    this.tokens.getTokenSentiment(...args);
  voteTokenSentiment: SqliteTokenStore['voteTokenSentiment'] = (...args) =>
    this.tokens.voteTokenSentiment(...args);
  recordBuybackBurn: SqliteTokenStore['recordBuybackBurn'] = (...args) =>
    this.tokens.recordBuybackBurn(...args);
  getBuybackTotals: SqliteTokenStore['getBuybackTotals'] = (...args) =>
    this.tokens.getBuybackTotals(...args);
  getBuybackStats: SqliteTokenStore['getBuybackStats'] = (...args) =>
    this.tokens.getBuybackStats(...args);

  getTradeFlow: SqliteTradeStore['getTradeFlow'] = (...args) => this.trades.getTradeFlow(...args);
  saveTrade: SqliteTradeStore['saveTrade'] = (...args) => this.trades.saveTrade(...args);
  getTrades: SqliteTradeStore['getTrades'] = (...args) => this.trades.getTrades(...args);
  getPriceAnchor: SqliteTradeStore['getPriceAnchor'] = (...args) =>
    this.trades.getPriceAnchor(...args);
  getCandlesticks: SqliteTradeStore['getCandlesticks'] = (...args) =>
    this.trades.getCandlesticks(...args);
  getHolders: SqliteTradeStore['getHolders'] = (...args) => this.trades.getHolders(...args);
  getRecentTrades: SqliteTradeStore['getRecentTrades'] = (...args) =>
    this.trades.getRecentTrades(...args);
  getTradesByTrader: SqliteTradeStore['getTradesByTrader'] = (...args) =>
    this.trades.getTradesByTrader(...args);
  getTraderTokens: SqliteTradeStore['getTraderTokens'] = (...args) =>
    this.trades.getTraderTokens(...args);
  getTradesInBlockRange: SqliteTradeStore['getTradesInBlockRange'] = (...args) =>
    this.trades.getTradesInBlockRange(...args);
  getTradesSince: SqliteTradeStore['getTradesSince'] = (...args) =>
    this.trades.getTradesSince(...args);
  findTradeByHash: SqliteTradeStore['findTradeByHash'] = (...args) =>
    this.trades.findTradeByHash(...args);
  getUserPositions: SqliteTradeStore['getUserPositions'] = (...args) =>
    this.trades.getUserPositions(...args);
  getVolumeByToken: SqliteTradeStore['getVolumeByToken'] = (...args) =>
    this.trades.getVolumeByToken(...args);

  getProfile: SqliteSocialStore['getProfile'] = (...args) => this.social.getProfile(...args);
  saveProfile: SqliteSocialStore['saveProfile'] = (...args) => this.social.saveProfile(...args);
  findAddressByIdentity: SqliteSocialStore['findAddressByIdentity'] = (...args) =>
    this.social.findAddressByIdentity(...args);
  getHandle: SqliteSocialStore['getHandle'] = (...args) => this.social.getHandle(...args);
  findAddressByHandle: SqliteSocialStore['findAddressByHandle'] = (...args) =>
    this.social.findAddressByHandle(...args);
  setHandle: SqliteSocialStore['setHandle'] = (...args) => this.social.setHandle(...args);
  getHandles: SqliteSocialStore['getHandles'] = (...args) => this.social.getHandles(...args);
  findHandleHolder: SqliteSocialStore['findHandleHolder'] = (...args) =>
    this.social.findHandleHolder(...args);
  saveComment: SqliteSocialStore['saveComment'] = (...args) => this.social.saveComment(...args);
  getComments: SqliteSocialStore['getComments'] = (...args) => this.social.getComments(...args);
  getFeedCallouts: SqliteSocialStore['getFeedCallouts'] = (...args) =>
    this.social.getFeedCallouts(...args);
  incrementCommentViews: SqliteSocialStore['incrementCommentViews'] = (...args) =>
    this.social.incrementCommentViews(...args);
  getCalloutThread: SqliteSocialStore['getCalloutThread'] = (...args) =>
    this.social.getCalloutThread(...args);
  toggleCommentRepost: SqliteSocialStore['toggleCommentRepost'] = (...args) =>
    this.social.toggleCommentRepost(...args);
  toggleFollow: SqliteSocialStore['toggleFollow'] = (...args) => this.social.toggleFollow(...args);
  getFollowStats: SqliteSocialStore['getFollowStats'] = (...args) =>
    this.social.getFollowStats(...args);
  listFollows: SqliteSocialStore['listFollows'] = (...args) => this.social.listFollows(...args);
  toggleCommentLike: SqliteSocialStore['toggleCommentLike'] = (...args) =>
    this.social.toggleCommentLike(...args);
  deleteUserData: SqliteSocialStore['deleteUserData'] = (...args) =>
    this.social.deleteUserData(...args);

  saveLimitOrder: SqliteOrderStore['saveLimitOrder'] = (...args) =>
    this.orders.saveLimitOrder(...args);
  adoptLimitOrders: SqliteOrderStore['adoptLimitOrders'] = (...args) =>
    this.orders.adoptLimitOrders(...args);
  updateLimitOrder: SqliteOrderStore['updateLimitOrder'] = (...args) =>
    this.orders.updateLimitOrder(...args);
  getLimitOrder: SqliteOrderStore['getLimitOrder'] = (...args) =>
    this.orders.getLimitOrder(...args);
  listLimitOrders: SqliteOrderStore['listLimitOrders'] = (...args) =>
    this.orders.listLimitOrders(...args);

  recordReferral: SqliteReferralStore['recordReferral'] = (...args) =>
    this.referrals.recordReferral(...args);
  getReferrerOf: SqliteReferralStore['getReferrerOf'] = (...args) =>
    this.referrals.getReferrerOf(...args);
  getReferralStats: SqliteReferralStore['getReferralStats'] = (...args) =>
    this.referrals.getReferralStats(...args);
  getAllReferees: SqliteReferralStore['getAllReferees'] = (...args) =>
    this.referrals.getAllReferees(...args);
  getReferralRewardTrades: SqliteReferralStore['getReferralRewardTrades'] = (...args) =>
    this.referrals.getReferralRewardTrades(...args);
  listReferrers: SqliteReferralStore['listReferrers'] = (...args) =>
    this.referrals.listReferrers(...args);
  getReferralRaceRows: SqliteReferralStore['getReferralRaceRows'] = (...args) =>
    this.referrals.getReferralRaceRows(...args);
  savePriceAlert: SqliteAlertStore['savePriceAlert'] = (...args) =>
    this.alerts.savePriceAlert(...args);
  listPriceAlerts: SqliteAlertStore['listPriceAlerts'] = (...args) =>
    this.alerts.listPriceAlerts(...args);
  getPriceAlert: SqliteAlertStore['getPriceAlert'] = (...args) =>
    this.alerts.getPriceAlert(...args);
  deletePriceAlert: SqliteAlertStore['deletePriceAlert'] = (...args) =>
    this.alerts.deletePriceAlert(...args);
  markAlertTriggered: SqliteAlertStore['markAlertTriggered'] = (...args) =>
    this.alerts.markAlertTriggered(...args);
  savePushSubscription: SqlitePushStore['savePushSubscription'] = (...args) =>
    this.push.savePushSubscription(...args);
  listPushSubscriptionsByWallet: SqlitePushStore['listPushSubscriptionsByWallet'] = (...args) =>
    this.push.listPushSubscriptionsByWallet(...args);
  deletePushSubscription: SqlitePushStore['deletePushSubscription'] = (...args) =>
    this.push.deletePushSubscription(...args);
}

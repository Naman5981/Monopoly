/**
 * game/engine/strategies/aiAuctionDecisions.js
 * Dynamic, risk-taking AI bidding strategy for public auctions.
 * Supports per-match randomized bot archetypes, 3-tier jump bidding,
 * bluff price-pushing, win-condition all-ins, Team Mode ally protection,
 * and variable snap/normal/snipe reaction timing.
 */

import { gameState, matchSettings } from '../../state.js';
import {
  checkNearMonopolyGroup,
  countCompletedColorGroups,
  checkLineMonopoly,
  calculatePlayerNetWorth,
  isTeammate
} from '../../rules.js';

export const AUCTION_ARCHETYPES = Object.freeze({
  shark: Object.freeze({
    id: 'shark',
    riskBias: 1.15,
    valuationJitter: 0.14,
    bluffChance: 0.22,
    jumpBidChance: 0.42,
    minReserve: 200000,
    maxBluffsPerAuction: 2
  }),
  bluffer: Object.freeze({
    id: 'bluffer',
    riskBias: 1.08,
    valuationJitter: 0.20,
    bluffChance: 0.38,
    jumpBidChance: 0.48,
    minReserve: 220000,
    maxBluffsPerAuction: 2
  }),
  high_roller: Object.freeze({
    id: 'high_roller',
    riskBias: 1.12,
    valuationJitter: 0.16,
    bluffChance: 0.20,
    jumpBidChance: 0.50,
    minReserve: 250000,
    maxBluffsPerAuction: 1
  }),
  calculated: Object.freeze({
    id: 'calculated',
    riskBias: 0.98,
    valuationJitter: 0.10,
    bluffChance: 0.12,
    jumpBidChance: 0.20,
    minReserve: 300000,
    maxBluffsPerAuction: 1
  })
});

const ARCHETYPE_IDS = Object.freeze(Object.keys(AUCTION_ARCHETYPES));

/** Clears cached per-match randomized bot auction profiles. */
export function resetAuctionAIMemory() {
  gameState.botAuctionProfiles = {};
}

/**
 * Returns the randomized-per-match archetype profile for a bot.
 * Cached in gameState.botAuctionProfiles[botIdx] so personality stays consistent during a match.
 */
export function getBotAuctionProfile(bot, botIdx, rng = Math.random) {
  if (bot?.auctionArchetype && AUCTION_ARCHETYPES[bot.auctionArchetype]) {
    return AUCTION_ARCHETYPES[bot.auctionArchetype];
  }
  if (!gameState.botAuctionProfiles) {
    gameState.botAuctionProfiles = {};
  }
  const existingId = gameState.botAuctionProfiles[botIdx];
  if (existingId && AUCTION_ARCHETYPES[existingId]) {
    return AUCTION_ARCHETYPES[existingId];
  }
  const pickedId = ARCHETYPE_IDS[Math.floor(rng() * ARCHETYPE_IDS.length)] || 'calculated';
  gameState.botAuctionProfiles[botIdx] = pickedId;
  return AUCTION_ARCHETYPES[pickedId];
}

function isOpponentWinningWithTile(opponentIdx, tile, setsToWin, lineEnabled) {
  const oppSet = checkNearMonopolyGroup(opponentIdx, tile.group);
  const oppCompletes = oppSet.missingTile?.id === tile.id;
  const oppWinsBySets = oppCompletes && countCompletedColorGroups(opponentIdx) + 1 >= setsToWin;
  const oppWinsByLine = lineEnabled && checkLineMonopoly(opponentIdx, tile.id) > 0;
  return { oppCompletes, oppWins: oppWinsBySets || oppWinsByLine };
}

function computeTrailingRatio(botIdx) {
  const players = gameState.players || [];
  const botWorth = calculatePlayerNetWorth(botIdx);
  let maxOtherWorth = 0;
  for (let i = 0; i < players.length; i++) {
    const p = players[i];
    if (!p || p.bankrupt || i === botIdx || isTeammate(botIdx, i)) continue;
    const worth = calculatePlayerNetWorth(i);
    if (worth > maxOtherWorth) maxOtherWorth = worth;
  }
  if (maxOtherWorth <= 0) return 0;
  return Math.max(0, Math.min(1, (maxOtherWorth - botWorth) / maxOtherWorth));
}

/**
 * Computes strategic context flags for a bot evaluating the current auction tile.
 */
export function analyzeAuctionContext(bot, botIdx, auction) {
  const tile = auction.tile;
  const ownSet = checkNearMonopolyGroup(botIdx, tile.group);
  const completesSet = ownSet.missingTile?.id === tile.id;
  const setsToWin = matchSettings.monopolySetsToWin || (matchSettings.teamMode ? 4 : 3);
  const lineEnabled = matchSettings.lineMonopolyEnabled !== false;
  const winsBySets = completesSet && countCompletedColorGroups(botIdx) + 1 >= setsToWin;
  const winsByLine = lineEnabled && checkLineMonopoly(botIdx, tile.id) > 0;

  let blocksSet = false;
  let opponentWins = false;
  for (let idx = 0; idx < (gameState.players || []).length; idx++) {
    const opp = gameState.players[idx];
    if (!opp || opp.bankrupt || idx === botIdx || idx === auction.sellerIdx || isTeammate(botIdx, idx)) continue;
    const threat = isOpponentWinningWithTile(idx, tile, setsToWin, lineEnabled);
    if (threat.oppCompletes) blocksSet = true;
    if (threat.oppWins) opponentWins = true;
  }

  const isTeammateLeading = Boolean(
    auction.hasBids && auction.highBidderIdx !== null && isTeammate(botIdx, auction.highBidderIdx)
  );
  const festivalBoost = Boolean(gameState.properties?.[tile.id]?.festivalBoost);
  const isAllIn = winsBySets || winsByLine || opponentWins;
  const strategic = isAllIn || completesSet || blocksSet;
  const trailingRatio = computeTrailingRatio(botIdx);

  return {
    ownSet,
    completesSet,
    blocksSet,
    winsBySets,
    winsByLine,
    opponentWins,
    isAllIn,
    strategic,
    isTeammateLeading,
    festivalBoost,
    trailingRatio,
    isResort: tile.type === 'resort'
  };
}

function calculateBaseMultiple(context) {
  if (context.isAllIn) return 2.6;
  if (context.completesSet) return 1.85;
  if (context.blocksSet) return 1.58;
  if (context.ownSet.ownedCount > 0) return 1.35;
  if (context.isResort) return 1.25;
  return 1.0;
}

function calculateValuation(bot, tile, context, profile, rng) {
  const basePrice = tile.price || 120000;
  const baseMultiple = calculateBaseMultiple(context);
  const liquidityBonus = Math.min(0.40, Math.max(0, bot.cash - 1000000) / 4500000);
  const festivalBonus = context.festivalBoost ? 0.40 : 0;
  const catchUpBonus = context.trailingRatio >= 0.25 ? Math.min(0.25, context.trailingRatio * 0.35) : 0;
  const turnPressure = Math.min(0.18, Math.max(0, (gameState.turnNumber || 0) - 8) * 0.01);

  const jitter = (rng() * 2 - 1) * profile.valuationJitter;
  const stubbornOverpay = context.strategic && rng() < (profile.id === 'shark' ? 0.22 : 0.12) ? 0.18 : 0;

  const multiplier = Math.max(
    0.75,
    baseMultiple * profile.riskBias + liquidityBonus + festivalBonus + catchUpBonus + turnPressure + jitter + stubbornOverpay
  );
  return Math.round(basePrice * multiplier);
}

function calculateReserve(context, profile) {
  if (context.isAllIn) return 0;
  if (context.completesSet) return Math.min(75000, profile.minReserve);
  if (context.blocksSet) return Math.min(125000, profile.minReserve);
  return profile.minReserve;
}

function shouldBluffRaise(bot, auction, context, profile, botIdx, rng) {
  if (context.isTeammateLeading || context.isAllIn) return false;
  const bluffCount = auction.botBluffCounts?.[botIdx] || 0;
  if (bluffCount >= profile.maxBluffsPerAuction) return false;

  const basePrice = auction.tile.price || 120000;
  const safeFloor = bot.cash - profile.minReserve - 150000;
  const nextMinBid = auction.currentBid + auction.increments[0];
  if (nextMinBid > safeFloor || nextMinBid > Math.round(basePrice * 1.25)) return false;

  const pressureBoost = context.blocksSet ? 0.15 : (!auction.hasBids ? 0.10 : 0);
  return rng() < (profile.bluffChance + pressureBoost);
}

/**
 * Picks one of the 3 bid increment options (small, medium, or aggressive jump)
 * within the bot's affordable ceiling.
 */
export function chooseAuctionBidAmount(currentBid, increments, ceiling, context, profile, rng = Math.random) {
  const opt0 = currentBid + increments[0];
  const opt1 = currentBid + increments[1];
  const opt2 = currentBid + increments[2];
  if (opt0 > ceiling) return null;

  const canMid = opt1 <= ceiling;
  const canJump = opt2 <= ceiling;
  const roll = rng();

  if (canJump) {
    const jumpThreshold = context.isAllIn ? 0.55 : (context.strategic ? profile.jumpBidChance : profile.jumpBidChance * 0.45);
    if (roll < jumpThreshold) return opt2;
  }
  if (canMid) {
    const midThreshold = context.strategic ? 0.72 : (profile.jumpBidChance + 0.18);
    if (roll < midThreshold) return opt1;
  }
  return opt0;
}

/**
 * Evaluates whether an AI bot should bid and returns the chosen bid amount (or null to pass).
 * @param {Object} bot
 * @param {number} botIdx
 * @param {Function} [rng=Math.random]
 * @returns {number|null}
 */
export function evaluateBotAuctionBid(bot, botIdx, rng = Math.random) {
  const auction = gameState.auction;
  if (!auction?.active || !auction.tile || !bot || bot.bankrupt) return null;
  if (botIdx === auction.sellerIdx || botIdx === auction.highBidderIdx) return null;
  if (auction.passedPlayerIndices?.has(botIdx)) return null;

  const context = analyzeAuctionContext(bot, botIdx, auction);
  if (context.isTeammateLeading) return null;

  const profile = getBotAuctionProfile(bot, botIdx, rng);
  const valuation = calculateValuation(bot, auction.tile, context, profile, rng);
  const reserve = calculateReserve(context, profile);
  const maxBid = Math.min(valuation, bot.cash - reserve);

  let bid = chooseAuctionBidAmount(auction.currentBid, auction.increments, maxBid, context, profile, rng);
  if (bid !== null) return bid;

  if (shouldBluffRaise(bot, auction, context, profile, botIdx, rng)) {
    const bluffCeiling = Math.min(
      Math.round((auction.tile.price || 120000) * 1.25),
      bot.cash - profile.minReserve
    );
    const bluffBid = chooseAuctionBidAmount(auction.currentBid, auction.increments, bluffCeiling, context, profile, rng);
    if (bluffBid !== null) {
      if (!auction.botBluffCounts) auction.botBluffCounts = {};
      auction.botBluffCounts[botIdx] = (auction.botBluffCounts[botIdx] || 0) + 1;
      auction.pendingBotBidTag = 'bluff';
      return bluffBid;
    }
  }

  return null;
}

/**
 * Returns reaction delay in ms: snap-bid for urgent wars, normal pace, or delayed snipe.
 * Always capped safely below the 5.0s auction countdown timer.
 */
export function getBotAuctionDelayMs(bot, botIdx, auction, rng = Math.random) {
  const context = auction?.tile ? analyzeAuctionContext(bot, botIdx, auction) : { isAllIn: false, strategic: false };
  const isWealthy = (bot?.cash || 0) >= 2500000;
  const roll = rng();

  if (context.isAllIn || (context.strategic && roll < 0.45)) {
    return Math.round(260 + rng() * 200);
  }
  if ((auction?.secondsLeft || 5) > 3.5 && isWealthy && roll > 0.82) {
    return Math.round(1800 + rng() * 1300);
  }
  return isWealthy
    ? Math.round(350 + rng() * 480)
    : Math.round(480 + rng() * 580);
}

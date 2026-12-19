/**
 * game/matchStats.js
 * Lightweight per-match stat tracker powering Victory Modal "Awards & Roasts".
 */

import { gameState } from './state.js';
import { fmtMoney } from './utils.js';

function ensureStatsBucket(playerIdx) {
  if (!gameState.matchStats) gameState.matchStats = {};
  if (!gameState.matchStats[playerIdx]) {
    gameState.matchStats[playerIdx] = {
      buyouts: 0,
      rentPaid: 0,
      highestAuctionWin: 0,
      auctionBluffs: 0
    };
  }
  return gameState.matchStats[playerIdx];
}

export function resetMatchStats() {
  gameState.matchStats = {};
}

export function recordMatchStat(playerIdx, key, amount = 1) {
  if (playerIdx === null || playerIdx === undefined || playerIdx < 0) return;
  const val = Number(amount) || 0;
  if (val <= 0) return;
  const bucket = ensureStatsBucket(playerIdx);
  if (key === 'highestAuctionWin') {
    if (val > bucket.highestAuctionWin) bucket.highestAuctionWin = val;
    return;
  }
  if (key in bucket) {
    bucket[key] += val;
  }
}

function findTopPlayer(players, scoreFn) {
  let bestIdx = -1;
  let bestScore = 0;
  players.forEach((p, idx) => {
    if (!p) return;
    const score = scoreFn(gameState.matchStats?.[idx] || {}, idx);
    if (score > bestScore) {
      bestScore = score;
      bestIdx = idx;
    }
  });
  return { idx: bestIdx, score: bestScore };
}

/**
 * Computes the 3 post-match award badges:
 * Biggest Shark (most buyouts), Auction Menace (highest bid win / bluffs), Rent Victim (most rent paid).
 * @returns {Array<{ id: string, icon: string, title: string, playerName: string, detail: string, colorHex: string, tone: string }>}
 */
export function buildMatchAwards() {
  const players = gameState.players || [];
  if (players.length === 0) return [];
  const awards = [];

  const shark = findTopPlayer(players, s => s.buyouts || 0);
  if (shark.idx >= 0) {
    const p = players[shark.idx];
    awards.push({
      id: 'shark',
      icon: '🦈',
      title: 'Biggest Shark',
      playerName: p.name,
      detail: `${shark.score} hostile buyout${shark.score === 1 ? '' : 's'}`,
      colorHex: p.colorHex || '#f43f5e',
      tone: 'rose'
    });
  }

  const menace = findTopPlayer(players, s => (s.highestAuctionWin || 0) + (s.auctionBluffs || 0) * 50000);
  if (menace.idx >= 0) {
    const p = players[menace.idx];
    const st = gameState.matchStats?.[menace.idx] || {};
    const parts = [];
    if (st.highestAuctionWin > 0) parts.push(`${fmtMoney(st.highestAuctionWin)} top win`);
    if (st.auctionBluffs > 0) parts.push(`${st.auctionBluffs} bluff${st.auctionBluffs === 1 ? '' : 's'}`);
    awards.push({
      id: 'menace',
      icon: '🔨',
      title: 'Auction Menace',
      playerName: p.name,
      detail: parts.join(' • ') || 'Auction terror',
      colorHex: p.colorHex || '#f59e0b',
      tone: 'amber'
    });
  }

  const victim = findTopPlayer(players, s => s.rentPaid || 0);
  if (victim.idx >= 0) {
    const p = players[victim.idx];
    awards.push({
      id: 'victim',
      icon: '💸',
      title: 'Rent Victim',
      playerName: p.name,
      detail: `${fmtMoney(victim.score)} paid in rent`,
      colorHex: p.colorHex || '#38bdf8',
      tone: 'sky'
    });
  }

  return awards;
}

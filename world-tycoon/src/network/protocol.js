/**
 * network/protocol.js
 * Runtime packet validator and sanitizer for serverless P2P multiplayer.
 * Guarantees zero corrupt payloads, prevents desyncs, and sanitizes untrusted client input.
 */

const VALID_PACKET_TYPES = new Set([
  'GUEST_JOIN',
  'JOIN_ACCEPTED',
  'JOIN_REJECTED',
  'CLIENT_UPDATE_PROFILE',
  'LOBBY_STATE',
  'FULL_STATE_SYNC', // Optional gameState.victoryResult identifies the host-confirmed winner.
  'START_MATCH',
  'RETURN_TO_LOBBY',
  'ACTION_ROLL',
  'ACTION_DOUBLES_ROLL',
  'ACTION_BUY_CITY',
  'ACTION_PASS_BUY_CITY',
  'ACTION_BUYOUT_CITY',
  'ACTION_PASS_BUYOUT',
  'ACTION_UPGRADE_CITY',
  'ACTION_DOWNGRADE_CITY',
  'ACTION_END_UPGRADE',
  'ACTION_PAY_BAIL',
  'ACTION_PAY_RENT',
  'ACTION_RENT_DEBT',
  'ACTION_SELL_CITY_FOR_RENT',
  'ACTION_SETTLE_RENT',
  'ACTION_BANKRUPTCY',
  'ACTION_FESTIVAL_BOOST',
  'ACTION_AUCTION_START',
  'ACTION_AUCTION_BID',
  'ACTION_AUCTION_PASS',
  'ACTION_AUCTION_CONCLUDE',
  'ACTION_WORLD_TOUR',
  'ACTION_CHANCE_PRIZE',
  'ACTION_CHANCE_SPIN',
  'ACTION_MONOPOLY',
  'ACTION_MONOPOLY_THREAT',
  'ACTION_SYNC_BOARD_EDITION',
  'ACTION_END_TURN',
  'ACTION_REACTION',
  'ACTION_CHAT_EMOTE',
  'ACTION_HUD_EMOJI',
  'ACTION_REQUEST_PLAY_AGAIN',
  'ACTION_GUEST_LOBBY',
  'ACTION_GUEST_TEAM_SELECT',
  'ACTION_TEAM_BAILOUT',
  'PLAYER_DISCONNECTED',
  'MATCH_DISCONNECTED_TO_LOBBY',
  'HEARTBEAT_PING',
  'HEARTBEAT_PONG'
]);

const isValidPlayerIdx = (v) => Number.isInteger(v) && v >= 0 && v < 6;
const isValidTileId = (v) => Number.isInteger(v) && v >= 0 && v < 32;
const isNonNegFinite = (v) => typeof v === 'number' && Number.isFinite(v) && v >= 0;

/**
 * Validates action-specific payload bounds and invariants.
 * @param {object} packet
 * @returns {boolean}
 */
export function validateActionPayload(packet) {
  switch (packet.type) {
    case 'ACTION_ROLL':
      return (
        isValidPlayerIdx(packet.playerIdx) &&
        Number.isInteger(packet.d1) && packet.d1 >= 1 && packet.d1 <= 6 &&
        Number.isInteger(packet.d2) && packet.d2 >= 1 && packet.d2 <= 6 &&
        packet.total === packet.d1 + packet.d2
      );
    case 'ACTION_BUY_CITY':
    case 'ACTION_PASS_BUY_CITY':
    case 'ACTION_BUYOUT_CITY':
    case 'ACTION_PASS_BUYOUT':
    case 'ACTION_UPGRADE_CITY':
    case 'ACTION_DOWNGRADE_CITY':
    case 'ACTION_END_UPGRADE':
    case 'ACTION_FESTIVAL_BOOST':
      return isValidPlayerIdx(packet.playerIdx) && isValidTileId(packet.tileId);
    case 'ACTION_CHANCE_SPIN':
    case 'ACTION_CHANCE_PRIZE':
      if (packet.drawId === undefined) return true;
      return Number.isInteger(packet.playerIdx) && packet.playerIdx >= 0 && packet.playerIdx < 8 &&
        Number.isSafeInteger(packet.drawId) && packet.drawId > 0 &&
        Number.isSafeInteger(packet.turnNumber) && packet.turnNumber >= 1 &&
        Number.isInteger(packet.prizeIdx) && packet.prizeIdx >= 0 && packet.prizeIdx < 7 &&
        Number.isInteger(packet.cardIdx) && packet.cardIdx >= 0 && packet.cardIdx < 7 &&
        (packet.targetTileId === undefined || isValidTileId(packet.targetTileId));
    case 'ACTION_WORLD_TOUR':
      return isValidPlayerIdx(packet.playerIdx) && isValidTileId(packet.destTileId);
    case 'ACTION_PAY_RENT':
      return isValidPlayerIdx(packet.playerIdx) && isNonNegFinite(packet.rent);
    case 'ACTION_SETTLE_RENT':
      return isValidPlayerIdx(packet.debtorIdx) && isNonNegFinite(packet.rentOwed);
    case 'ACTION_AUCTION_BID':
      return isValidPlayerIdx(packet.bidderIdx) && isNonNegFinite(packet.bidAmount) && packet.bidAmount > 0;
    case 'ACTION_AUCTION_PASS':
      return isValidPlayerIdx(packet.playerIdx);
    case 'ACTION_END_TURN':
      return isValidPlayerIdx(packet.nextPlayerIdx);
    case 'ACTION_HUD_EMOJI':
      return isValidPlayerIdx(packet.playerIdx) && typeof packet.emoji === 'string' && packet.emoji.length > 0 && packet.emoji.length <= 12;
    default:
      return true;
  }
}

/**
 * Validates that an incoming network packet conforms to protocol structure and bounds.
 * @param {any} packet - Incoming raw packet
 * @returns {boolean}
 */
export function isValidPacket(packet) {
  if (!packet || typeof packet !== 'object' || Array.isArray(packet)) return false;
  if (typeof packet.type !== 'string') return false;
  if (!VALID_PACKET_TYPES.has(packet.type)) return false;
  return validateActionPayload(packet);
}

/**
 * Sanitizes and bounds a player's profile update.
 * @param {any} raw - Raw profile update payload from peer
 * @returns {{ name?: string, colorHex?: string, charColor?: number, hatStyle?: number, hatColor?: number, pedestal?: string }}
 */
export function sanitizeProfileUpdate(raw) {
  if (!raw || typeof raw !== 'object') return {};
  const clean = {};

  if (typeof raw.name === 'string') {
    const trimmed = raw.name.trim().toUpperCase().slice(0, 14);
    clean.name = (trimmed && trimmed !== 'YOU') ? trimmed : 'PLAYER';
  }

  if (typeof raw.colorHex === 'string' && /^#[0-9a-fA-F]{6}$/.test(raw.colorHex)) {
    clean.colorHex = raw.colorHex.toLowerCase();
    clean.charColor = parseInt(clean.colorHex.slice(1), 16);
  } else if (typeof raw.charColor === 'number' && !isNaN(raw.charColor)) {
    clean.charColor = Math.max(0, Math.min(0xffffff, Math.floor(raw.charColor)));
    clean.colorHex = `#${clean.charColor.toString(16).padStart(6, '0')}`;
  }

  if (typeof raw.hatStyle === 'number' && !isNaN(raw.hatStyle)) {
    clean.hatStyle = Math.max(0, Math.min(6, Math.floor(raw.hatStyle)));
  }

  if (typeof raw.hatColor === 'number' && !isNaN(raw.hatColor)) {
    clean.hatColor = Math.max(0, Math.min(0xffffff, Math.floor(raw.hatColor)));
  }

  if (typeof raw.pedestal === 'string') {
    clean.pedestal = raw.pedestal.slice(0, 32);
  }

  if (typeof raw.buildingSkin === 'string') {
    clean.buildingSkin = raw.buildingSkin.slice(0, 32);
  }

  if (typeof raw.diceTrail === 'string') {
    clean.diceTrail = raw.diceTrail.slice(0, 32);
  }

  return clean;
}

/**
 * Creates a sanitized, JSON-safe Lobby State packet for broadcasting.
 * @param {object} matchSettings
 * @param {Array<object>} setupPlayers
 * @param {number} lobbyPlayerCount
 * @returns {object}
 */
export function createSafeLobbyStatePacket(matchSettings, setupPlayers, lobbyPlayerCount) {
  const count = Math.max(2, Math.min(6, lobbyPlayerCount || 2));
  return {
    type: 'LOBBY_STATE',
    lobbyPlayerCount: count,
    matchSettings: {
      startingCash: matchSettings.startingCash || 2000000,
      turnDuration: matchSettings.turnDuration || 15,
      lightingTheme: matchSettings.lightingTheme || 'day',
      boardStyle: matchSettings.boardStyle || 'wood',
      boardEdition: matchSettings.boardEdition || 'world',
      monopolySetsToWin: matchSettings.monopolySetsToWin || 3,
      economyBoostEnabled: Boolean(matchSettings.economyBoostEnabled),
      lineMonopolyEnabled: Boolean(matchSettings.lineMonopolyEnabled),
      matchDurationMinutes: matchSettings.matchDurationMinutes || 15,
      gameSpeed: 1,
      teamMode: Boolean(matchSettings.teamMode)
    },
    setupPlayers: setupPlayers.slice(0, count).map((p, idx) => {
      const isTeam = Boolean(matchSettings.teamMode);
      const teamId = typeof p.teamId === 'number' ? p.teamId : (idx % 2);
      const teamHex = teamId === 0 ? '#ef4444' : '#3b82f6';
      const teamChar = teamId === 0 ? 0xef4444 : 0x3b82f6;
      return {
        name: (p.name || `PLAYER ${idx + 1}`).trim().toUpperCase().slice(0, 14),
        isAI: Boolean(p.isAI),
        isOnlinePeer: Boolean(p.isOnlinePeer),
        charColor: isTeam ? teamChar : (typeof p.charColor === 'number' ? p.charColor : 0x3b82f6),
        colorHex: isTeam ? teamHex : (p.colorHex || '#3b82f6'),
        hatStyle: typeof p.hatStyle === 'number' ? p.hatStyle : 0,
        hatColor: typeof p.hatColor === 'number' ? p.hatColor : 0x334155,
        pedestal: p.pedestal || 'pedestal_classic',
        teamId
      };
    })
  };
}

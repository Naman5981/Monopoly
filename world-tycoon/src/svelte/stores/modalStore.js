/**
 * svelte/stores/modalStore.js
 * Central reactive modal store for World Tycoon.
 * Bridges modal logic to declarative Svelte 5 modal components.
 */

import { writable } from 'svelte/store';

const initialModalState = {
  buyout: {
    visible: false,
    tile: null,
    buyoutCost: 0,
    buyoutCostFormatted: '$0',
    basePriceFormatted: '$0',
    housesCostFormatted: '$0',
    sellerName: '',
    buyerBalanceFormatted: '$0',
    canAfford: false,
    secondsLeft: 12
  },
  inspector: {
    visible: false,
    tile: null,
    ownerName: 'Unowned',
    level: 0,
    mortgaged: false,
    festivalBoost: false,
    upgradeCost: 0,
    isOwner: false,
    canUpgrade: false,
    isPinned: false,
    anchorPos: null
  },
  chanceWheel: {
    visible: false,
    isSpinning: false,
    isSpectator: false,
    isAI: false,
    cardText: '',
    cardAction: '',
    cardIcon: '🎲',
    resultVisible: false,
    resultTitle: 'CHANCE CARD',
    resultDesc: ''
  },
  editName: {
    visible: false,
    currentName: '',
    playerIdx: 0
  },
  festivalBoost: {
    visible: false,
    noPropertiesVisible: false,
    potAmountFormatted: '$0',
    ownedProperties: [],
    selectedPropId: null
  },
  buyCity: {
    visible: false,
    tile: null,
    cityName: 'ISTANBUL',
    countryName: 'GLOBAL METROPOLIS',
    colorHex: '#0284c7',
    priceFormatted: '$600K',
    rentFormatted: '$90K',
    buyerName: 'Player 1',
    buyerBadge: 'ACTIVE TURN',
    buyerColor: '#3b82f6',
    balancePreview: '',
    canAfford: true,
    setProgress: null
  },
  upgradeCity: {
    visible: false,
    tile: null,
    cityName: 'TOKYO',
    countryName: 'YOUR ESTATE',
    isAlly: false,
    ownerName: '',
    levelLabel: 'Level 1',
    colorHex: '#10b981',
    currentRentFormatted: '$180K',
    upgradeCostFormatted: '$200K',
    balanceFormatted: 'Balance: $1.2M',
    noticeText: '',
    canUpgrade: true,
    showUpgradeTwo: false,
    canUpgradeTwo: false,
    costOneFormatted: '$160K',
    costTwoFormatted: '$320K',
    tiers: []
  },
  sellCities: {
    visible: false,
    creditorSubtitle: 'Insufficient cash to pay rent',
    rentDueFormatted: '$0',
    currentCashFormatted: '$0',
    deficitFormatted: '$0',
    ownedProperties: []
  },
  auction: {
    visible: false,
    cityName: 'TOKYO',
    baseValFormatted: 'Value: 500K',
    highBidFormatted: '150K',
    highBidder: 'Leading: YOU',
    activeBidder: 'YOU'
  },
  rules: {
    visible: false
  },
  victory: {
    visible: false,
    title: 'YOU WON!',
    subtitle: 'Supreme World Real Estate Tycoon',
    accoladeIcon: '👑',
    accoladeTitle: 'GLOBAL TYCOON SUPREMACY!',
    accoladeDesc: 'All rival tycoons bankrupted. You rule the entire global real estate empire!',
    finalCashFormatted: '$0',
    empireCitiesCount: 0,
    starsEarned: '+0 ⭐',
    totalBalanceStars: '500 ⭐',
    multiplayerStatus: '',
    rewardBreakdown: [],
    playAgainText: 'PLAY AGAIN',
    playAgainDisabled: false,
    playAgainHighlight: false,
    winnerColorHex: '#3b82f6',
    isTeamMode: false,
    winningTeamId: null,
    turnNumber: 1,
    historyChart: { empty: true, gridLines: [], series: [] }
  },
  resumeMatch: {
    visible: false,
    matchTimeFormatted: '00:00',
    currentPlayerName: 'Player',
    currentPlayerColor: '#10b981',
    isMultiplayer: false,
    isHost: false,
    roomCode: '',
    players: []
  },
  disconnectNotice: {
    visible: false,
    message: 'Player disconnected. Returning to lobby.'
  },
  confirmExitLobby: {
    visible: false,
    title: 'EXIT TO LOBBY?',
    description: 'End current game session and return to lobby? Unsaved progress will be lost.'
  },
  reconnectGrace: {
    visible: false,
    roomCode: 'ROOM',
    secondsRemaining: 30,
    statusDesc: 'Host refreshed or disconnected. Attempting to re-link to room...'
  },
  leaderboard: {
    visible: false,
    pinned: false,
    matchTimerText: '15m match',
    summaryText: '',
    standings: [],
    history: [],
    historyChart: { empty: true, gridLines: [], series: [] }
  },
  monopolyCelebration: {
    visible: false,
    winnerName: 'Player',
    groupName: 'ORANGE',
    groupColor: '#f97316',
    playerColor: '#ef4444',
    avatarInitial: 'P',
    avatarIcon: '🎩',
    deedCards: []
  },
  setup: {
    visible: false
  }
};

export const modalStore = writable(initialModalState);

let currentModalState = initialModalState;
modalStore.subscribe(val => { currentModalState = val; });

export function getModalState() {
  return currentModalState;
}

export function getModalSlice(modalKey) {
  return currentModalState?.[modalKey] || null;
}

/**
 * Returns true if any game modal, confirmation dialog, or action chip is actively open.
 * @returns {boolean}
 */
export function isAnyModalOpen(exceptKey) {
  if (!currentModalState) return false;
  for (const key of Object.keys(currentModalState)) {
    if (key === exceptKey) continue;
    const slice = currentModalState[key];
    if (!slice) continue;
    if (key === 'leaderboard' && slice.pinned) continue;
    if (slice.visible || slice.resultVisible || slice.noPropertiesVisible) {
      return true;
    }
  }
  return false;
}

export function toggleLeaderboardPin() {
  updateModalSlice('leaderboard', { pinned: !currentModalState?.leaderboard?.pinned });
}

export function canPassAuction(auction) {
  return Boolean(auction?.visible && !auction.isLeading && !auction.hasPassed);
}

if (typeof window !== 'undefined') {
  window.isAnyModalOpen = isAnyModalOpen;
}

/**
 * Updates a specific modal slice in modalStore.
 * @param {'buyout' | 'inspector' | 'chanceWheel' | 'festivalBoost' | 'buyCity' | 'upgradeCity' | 'sellCities' | 'auction' | 'portfolio' | 'rules' | 'victory' | 'wardrobe'} modalKey
 * @param {Record<string, any>} patch
 */
export function updateModalSlice(modalKey, patch) {
  modalStore.update(state => {
    const updatedSlice = { ...state[modalKey], ...patch };
    return {
      ...state,
      [modalKey]: updatedSlice
    };
  });
}

/**
 * Closes all modals in modalStore.
 */
export function closeAllModalsInStore() {
  modalStore.update(state => {
    const nextState = {
      buyout: { ...state.buyout, visible: false },
      inspector: { ...state.inspector, visible: false, isPinned: false, anchorPos: null },
      chanceWheel: { ...state.chanceWheel, visible: false, resultVisible: false },
      festivalBoost: { ...state.festivalBoost, visible: false, noPropertiesVisible: false, bannerVisible: false },
      buyCity: { ...state.buyCity, visible: false },
      upgradeCity: { ...state.upgradeCity, visible: false },
      sellCities: { ...state.sellCities, visible: false },
      auction: { ...state.auction, visible: false },
      rules: { ...state.rules, visible: false },
      victory: { ...state.victory, visible: false },
      resumeMatch: { ...state.resumeMatch, visible: false },
      disconnectNotice: { ...state.disconnectNotice, visible: false },
      confirmExitLobby: { ...state.confirmExitLobby, visible: false },
      reconnectGrace: { ...state.reconnectGrace, visible: false },
      leaderboard: state.leaderboard?.pinned ? state.leaderboard : { ...state.leaderboard, visible: false },
      monopolyCelebration: { ...state.monopolyCelebration, visible: false },
      setup: { ...state.setup, visible: false }
    };
    return nextState;
  });
}


export function openEditNameModal(initialName = '', playerIdx = 0) {
  updateModalSlice('editName', {
    visible: true,
    currentName: initialName || '',
    playerIdx
  });
}

export function closeEditNameModal() {
  updateModalSlice('editName', { visible: false });
}

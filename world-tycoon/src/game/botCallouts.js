/**
 * game/botCallouts.js
 * Dynamic Hinglish & English trash-talk callout generator for AI bots across all 32 tiles & editions.
 */

import { gameState, matchSettings } from './state.js';
import { PLAYER_THEMES } from './data.js';
import { fmtMoney } from './utils.js';
import { showBotCalloutBubble } from '../three/pawns/speech.js';

const SCENARIO_TEMPLATES = {
  buyout: [
    ({ city }) => `Bhai, keys de do—ab ${city} mera hai!`,
    ({ city }) => `2× buyout on ${city}? Bas chillar hai mere liye.`,
    ({ city }) => `Deal pakki! ${city} ab meri jaagir hai.`,
    ({ city }) => `Nice city, boss. Ab ${city} ka rent mujhe milega!`
  ],
  rent: [
    ({ city, amt }) => `${amt} rent nikalo bhai—${city} free nahi hai!`,
    ({ city }) => `Cash ya UPI? ${city} ka bill bharo!`,
    ({ amt }) => `Aaye ho toh ${amt} chukake jaana padega.`,
    ({ city }) => `Thanks for funding my ${city} empire!`
  ],
  festival: [
    ({ city }) => `${city} mein double rent mela chalu—sambhal ke!`,
    ({ city, isRaj }) => isRaj ? `Pushkar 2× on ${city}—entry mehngi padegi!` : `2× Festival on ${city}—aaj jackpot lagega!`,
    ({ city }) => `Swagat hai ${city} ke sabse mehenge mele mein!`
  ],
  jail: [
    ({ isRaj }) => isRaj ? `Thoda desert break le raha hoon, back in 2!` : `Just a quick beach break, back soon!`,
    () => `Jail mein hoon, par rent toh aata rahega!`,
    () => `Vakeel sahab aa rahe hain, chill karo.`
  ],
  auction: [
    ({ city, amt }) => `${city} chahiye toh ${amt} se zyada lagao!`,
    ({ city }) => `Poori raat bid kar sakta hoon ${city} pe!`,
    ({ city }) => `Sold! ${city} pe toh mera hi naam likha hai.`,
    ({ city, amt }) => `Risk toh lena padega—${amt} on ${city}!`,
    ({ city }) => `Bada jump! ${city} itne saste mein nahi jaayega.`,
    ({ city }) => `All in vibes for ${city}, boss!`
  ],
  buy: [
    ({ city }) => `${city} locked in! Ab yahan mera raaj chalega.`,
    ({ city }) => `Welcome to ${city}—abhi toh bas shuruat hai!`,
    ({ city }) => `Smart buy! ${city} se hi empire banega.`
  ]
};

/**
 * Picks a dynamic callout line for the given scenario, tile, and amount.
 * @param {'buyout'|'rent'|'festival'|'jail'|'auction'|'buy'} scenario
 * @param {object} [opts]
 * @returns {string|null}
 */
export function pickBotCallout(scenario, opts = {}) {
  const list = SCENARIO_TEMPLATES[scenario];
  if (!list || list.length === 0) return null;
  const city = opts.tile?.name || 'this city';
  const amt = typeof opts.amount === 'number' && opts.amount > 0 ? fmtMoney(opts.amount) : '';
  const isRaj = matchSettings?.boardEdition === 'rajasthan';
  const fn = list[Math.floor(Math.random() * list.length)];
  return fn({ city, amt, isRaj });
}

/**
 * Displays a dynamic trash-talk callout anchored above an AI bot's 3D pawn.
 * Safe in headless/test environments and respects human-only filtering (AI bots only).
 * @param {'buyout'|'rent'|'festival'|'jail'|'auction'|'buy'} scenario
 * @param {number} playerIdx
 * @param {{ tile?: object, amount?: number, duration?: number }} [opts]
 */
export function showBotCallout(scenario, playerIdx, opts = {}) {
  const player = gameState.players?.[playerIdx];
  if (!player || !player.isAI || player.bankrupt) return null;
  const text = pickBotCallout(scenario, opts);
  if (!text) return null;
  const colorHex = player.colorHex || PLAYER_THEMES[playerIdx]?.colorHex || '#f97316';
  showBotCalloutBubble(text, playerIdx, colorHex, opts.duration || 3500);
  return text;
}

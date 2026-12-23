// Mono PCM from Kenney's CC0 Casino Audio and Impact Sounds packs.
// https://kenney.nl/assets/casino-audio and https://kenney.nl/assets/impact-sounds
// Each entry gives the first frame and frame count, excluding the 20 ms gaps.
const sampleRate = 32000;
const clips = {
  dice: [0, 19974],
  pawnStep: [20614, 7419],
  pawnLand: [28673, 9582],
  build: [38895, 16387],
  pop: [55922, 19778],
  payRent: [76340, 22388],
  receiveRent: [99368, 12711],
  cash: [112719, 23705],
  gavel: [137064, 8774],
  auctionWon: [146478, 38171],
  uiTap: [185289, 5737],
  chanceReward: [191666, 18096]
};

const aliases = {
  diceShuffle: 'dice',
  diceBounce: 'uiTap',
  auctionBid: 'uiTap',
  auctionJump: 'uiTap',
  click: 'uiTap',
  wheelTick: 'uiTap',
  wheelLock: 'pop',
  jackpot: 'chanceReward'
};

let recording;
let loading;

async function decodeTabletop() {
  const response = await fetch(new URL('./tabletop.wav', import.meta.url));
  if (!response.ok) throw new Error(`Tabletop audio HTTP ${response.status}`);
  const decoder = new OfflineAudioContext(1, 1, sampleRate);
  recording = await decoder.decodeAudioData(await response.arrayBuffer());
}

export function preloadTabletop() {
  if (typeof OfflineAudioContext === 'undefined') return;
  loading ??= decodeTabletop().catch(() => {
    // Procedural effects remain available offline. Allow a retry on audio unlock.
    loading = undefined;
  });
  return loading;
}

export function playTabletop(ctx, { type, volume, output }) {
  const clip = clips[aliases[type] ?? type];
  if (!recording || !clip) return false;

  const source = ctx.createBufferSource();
  source.buffer = recording;
  const gain = ctx.createGain();
  gain.gain.value = volume;
  if (type === 'auctionBid') source.playbackRate.value = 0.8;
  if (type === 'auctionJump') source.playbackRate.value = 0.96;
  if (type === 'pawnStep' || type === 'diceBounce') {
    source.playbackRate.value = 0.92 + Math.random() * 0.16;
  }
  source.connect(gain);
  gain.connect(output);
  const [start, length] = clip;
  source.start(ctx.currentTime, start / sampleRate, length / sampleRate);
  return true;
}

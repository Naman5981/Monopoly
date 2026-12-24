// Sound recordings plus the original Kenney CC0 build cue.
// https://kenney.nl/assets/casino-audio and https://kenney.nl/assets/impact-sounds
// Each entry gives the first frame and frame count, excluding the 20 ms gaps.
const sampleRate = 32000;
const clips = {
  diceShuffle: [0, 14599],
  diceBounce: [15239, 1694],
  pawnStep: [17573, 3980],
  pawnLand: [22193, 5224],
  flight: [28057, 19308],
  cash: [48005, 15271],
  payRent: [63916, 19800],
  receiveRent: [84356, 21379],
  build: [106375, 16387],
  auctionBid: [123402, 3382],
  auctionJump: [127424, 4778],
  gavel: [132842, 7656],
  auctionWon: [141138, 19223],
  uiTap: [161001, 4054],
  pop: [165695, 13690],
  flinch: [180025, 8431],
  wheelTick: [189096, 1199],
  wheelLock: [190935, 8188],
  jackpot: [199763, 22382],
  jailRattle: [222785, 26598],
  monopolyThreat: [250023, 16682],
  economyBoost: [267345, 24450]
};

const aliases = {
  dice: 'diceShuffle',
  click: 'uiTap',
  chanceReward: 'jackpot'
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
  source.connect(gain);
  gain.connect(output);
  const [start, length] = clip;
  source.start(ctx.currentTime, start / sampleRate, length / sampleRate);
  return true;
}

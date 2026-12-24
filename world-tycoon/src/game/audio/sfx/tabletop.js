// Sound recordings plus the original Kenney CC0 build cue.
// https://kenney.nl/assets/casino-audio and https://kenney.nl/assets/impact-sounds
// Each entry gives the first frame and frame count, excluding the 20 ms gaps.
const sampleRate = 32000;
const clips = {
  diceShuffle: [0, 14599],
  diceBounce: [15239, 1694],
  pawnStep: [17573, 3980],
  pawnLand: [22193, 10246],
  flight: [33079, 19308],
  cash: [53027, 15271],
  payRent: [68938, 19800],
  receiveRent: [89378, 21379],
  build: [111397, 16387],
  auctionBid: [128424, 3382],
  auctionJump: [132446, 4778],
  gavel: [137864, 7656],
  auctionWon: [146160, 19223],
  uiTap: [166023, 4054],
  pop: [170717, 13690],
  flinch: [185047, 8431],
  wheelTick: [194118, 1199],
  wheelLock: [195957, 8188],
  jackpot: [204785, 22382],
  jailRattle: [227807, 26598],
  monopolyThreat: [255045, 16682],
  economyBoost: [272367, 24450],
  doubles: [297457, 23608],
  hop: [321705, 2908],
  monopoly: [325253, 32488]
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

/** Original Sound recordings mixed with the CC0 Kenney hits from tabletop.wav. */
const tracks = {
  gameStart: new URL('./Set-the-table.mp3', import.meta.url),
  matchVictory: new URL('./Winning-move.mp3', import.meta.url)
};
const recordings = new Map();
let bus;
let activeCue;

async function decode(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Match sound HTTP ${response.status}`);
  const decoder = new OfflineAudioContext(2, 1, 48000);
  return decoder.decodeAudioData(await response.arrayBuffer());
}

export function preloadMatchSounds() {
  if (typeof OfflineAudioContext === 'undefined') return;
  for (const [name, url] of Object.entries(tracks)) {
    if (!recordings.has(name)) {
      recordings.set(name, decode(url).catch(() => { recordings.delete(name); }));
    }
  }
}

export function resetMatchSounds() {
  activeCue = undefined;
  if (!bus) return;
  const previous = bus;
  previous.gain.setTargetAtTime(0, previous.context.currentTime, 0.009);
  setTimeout(() => previous.disconnect(), 90);
  bus = undefined;
}

export function effectsBus(ctx, output) {
  if (!bus) {
    bus = ctx.createGain();
    bus.connect(output);
  }
  return bus;
}

export function playMatchSound(ctx, type, output) {
  if (!Object.hasOwn(tracks, type)) {
    if (activeCue === 'gameStart' && type === 'diceShuffle') resetMatchSounds();
    return false;
  }
  resetMatchSounds();
  preloadMatchSounds();
  const recording = recordings.get(type);
  if (!recording) return true;
  const destination = effectsBus(ctx, output);
  const started = ctx.currentTime;
  activeCue = type;
  recording.then(buffer => {
    if (bus !== destination) return;
    const offset = ctx.currentTime - started;
    if (!buffer || offset >= buffer.duration) {
      activeCue = undefined;
      return;
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(destination);
    source.onended = () => {
      if (bus === destination) activeCue = undefined;
    };
    source.start(0, offset);
  });
  return true;
}

export function suppressEffect(type) {
  return activeCue === 'matchVictory' || (activeCue === 'gameStart' && type === 'click');
}

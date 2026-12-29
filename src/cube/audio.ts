const TURN_SOUND_URL = '/assets/aistudio/rubix_cube_trun_f9a3d581.m4a';
const AXIS_SOUND_URL = '/assets/aistudio/TURN_CUBE_EFX_4f94345f.m4a';

interface ClipCache {
  url: string;
  bytesPromise: Promise<ArrayBuffer | null> | null;
  buffer: AudioBuffer | null;
  decodePromise: Promise<AudioBuffer | null> | null;
  fallbackEl: HTMLAudioElement | null;
}

const turnClip: ClipCache = {
  url: TURN_SOUND_URL,
  bytesPromise: null,
  buffer: null,
  decodePromise: null,
  fallbackEl: null,
};

const axisClip: ClipCache = {
  url: AXIS_SOUND_URL,
  bytesPromise: null,
  buffer: null,
  decodePromise: null,
  fallbackEl: null,
};

let audioCtx: AudioContext | null = null;
let noiseBuffer: AudioBuffer | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const AC =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    audioCtx = new AC();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function fetchClipBytes(clip: ClipCache): Promise<ArrayBuffer | null> {
  if (typeof window === 'undefined' || typeof fetch === 'undefined') {
    return Promise.resolve(null);
  }
  if (!clip.bytesPromise) {
    clip.bytesPromise = fetch(clip.url)
      .then((res) => (res.ok ? res.arrayBuffer() : null))
      .catch(() => null);
  }
  return clip.bytesPromise;
}

function ensureClipDecoded(ctx: AudioContext, clip: ClipCache): Promise<AudioBuffer | null> {
  if (clip.buffer) return Promise.resolve(clip.buffer);
  if (!clip.decodePromise) {
    clip.decodePromise = fetchClipBytes(clip)
      .then(async (raw) => {
        if (!raw) return null;
        try {
          // Clone ArrayBuffer because decodeAudioData detaches the buffer it receives
          const decoded = await ctx.decodeAudioData(raw.slice(0));
          clip.buffer = decoded;
          return decoded;
        } catch {
          return null;
        }
      })
      .finally(() => {
        clip.decodePromise = null;
      });
  }
  return clip.decodePromise;
}

/** Prefetch & decode both face-turn and cube-axis sound clips on first gesture for zero latency. */
export function preloadTurnSound(): void {
  void fetchClipBytes(turnClip);
  void fetchClipBytes(axisClip);
  const ctx = getCtx();
  if (ctx) {
    void ensureClipDecoded(ctx, turnClip);
    void ensureClipDecoded(ctx, axisClip);
  }
}

// Start fetching both tiny audio clips immediately on module load
if (typeof window !== 'undefined') {
  void fetchClipBytes(turnClip);
  void fetchClipBytes(axisClip);
}

function getNoiseBuffer(ctx: AudioContext): AudioBuffer {
  if (noiseBuffer && noiseBuffer.sampleRate === ctx.sampleRate) {
    return noiseBuffer;
  }
  const length = Math.floor(ctx.sampleRate * 0.06);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    // Fast exponential decay shapes each sample burst into a dry ABS-plastic transient
    data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (length * 0.28));
  }
  noiseBuffer = buffer;
  return buffer;
}

function triggerPlasticClick(
  ctx: AudioContext,
  startTime: number,
  noiseFreq: number,
  noiseQ: number,
  noiseGain: number,
  bodyFreqStart: number,
  bodyFreqEnd: number,
  bodyGain: number,
  duration: number,
): void {
  // 1) Crisp filtered noise transient (actual ABS plastic contact snap)
  const noise = ctx.createBufferSource();
  noise.buffer = getNoiseBuffer(ctx);
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(noiseFreq, startTime);
  filter.Q.setValueAtTime(noiseQ, startTime);

  const nGain = ctx.createGain();
  nGain.gain.setValueAtTime(noiseGain, startTime);
  nGain.gain.exponentialRampToValueAtTime(0.0008, startTime + duration);

  noise.connect(filter);
  filter.connect(nGain);
  nGain.connect(ctx.destination);
  noise.start(startTime);
  noise.stop(startTime + duration + 0.008);

  // 2) Short high-pitched hollow plastic body ping (no low-end bass thud)
  const osc = ctx.createOscillator();
  const oGain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(bodyFreqStart, startTime);
  osc.frequency.exponentialRampToValueAtTime(bodyFreqEnd, startTime + duration * 0.85);

  oGain.gain.setValueAtTime(bodyGain, startTime);
  oGain.gain.exponentialRampToValueAtTime(0.0008, startTime + duration);

  osc.connect(oGain);
  oGain.connect(ctx.destination);
  osc.start(startTime);
  osc.stop(startTime + duration + 0.006);
}

export interface TurnSoundOptions {
  pitchBias?: number;
  volume?: number;
}

function playSynthTurnFallback(ctx: AudioContext, opts?: TurnSoundOptions): void {
  const now = ctx.currentTime;
  const jitter = (0.94 + Math.random() * 0.12) * (opts?.pitchBias ?? 1);
  const vol = opts?.volume ?? 1;
  triggerPlasticClick(ctx, now, 3400 * jitter, 2.4, 0.16 * vol, 1450 * jitter, 920 * jitter, 0.04 * vol, 0.018);
  triggerPlasticClick(
    ctx,
    now + 0.024,
    2250 * jitter,
    2.0,
    0.20 * vol,
    960 * jitter,
    540 * jitter,
    0.055 * vol,
    0.026,
  );
}

function playDecodedClip(
  ctx: AudioContext,
  buffer: AudioBuffer,
  maxPlaySec: number,
  baseGain: number,
  opts?: TurnSoundOptions,
): void {
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  // Subtle organic pitch variation + ergonomic weight nuance
  source.playbackRate.value = (0.97 + Math.random() * 0.06) * (opts?.pitchBias ?? 1);

  const gain = ctx.createGain();
  gain.gain.value = Math.min(1, Math.max(0.2, baseGain * (opts?.volume ?? 1)));

  source.connect(gain);
  gain.connect(ctx.destination);
  const playDuration = Math.min(buffer.duration, maxPlaySec);
  source.start(ctx.currentTime, 0, playDuration);
}

function playClip(
  clip: ClipCache,
  maxPlaySec: number,
  baseGain: number,
  opts?: TurnSoundOptions,
  synthFallbackOnFail = true,
): void {
  const ctx = getCtx();
  if (ctx) {
    if (clip.buffer) {
      playDecodedClip(ctx, clip.buffer, maxPlaySec, baseGain, opts);
      return;
    }
    void ensureClipDecoded(ctx, clip);
  }

  if (typeof Audio !== 'undefined') {
    try {
      if (!clip.fallbackEl) {
        clip.fallbackEl = new Audio(clip.url);
        clip.fallbackEl.preload = 'auto';
      }
      const el = clip.fallbackEl.cloneNode(true) as HTMLAudioElement;
      el.volume = Math.min(1, Math.max(0.2, baseGain * (opts?.volume ?? 1)));
      void el.play().catch(() => {
        if (ctx && synthFallbackOnFail) playSynthTurnFallback(ctx, opts);
      });
      return;
    } catch {
      // fall through
    }
  }

  if (ctx && synthFallbackOnFail) {
    playSynthTurnFallback(ctx, opts);
  }
}

/** Play the face/slice rotation sound (rubix_cube_trun_f9a3d581.m4a). */
export function playTurnSound(enabled: boolean, opts?: TurnSoundOptions): void {
  if (!enabled) return;
  playClip(turnClip, 0.28, 0.9, opts, true);
}

/** Play the whole-cube axis rotation sound (TURN_CUBE_EFX_4f94345f.m4a) when re-orienting the cube in 3D space. */
export function playCubeAxisSound(enabled: boolean, opts?: TurnSoundOptions): void {
  if (!enabled) return;
  playClip(axisClip, 0.55, 0.78, opts, false);
}

/** Tiny crisp magnetic detent notch tick while manually dragging a face across 90° lock points. */
export function playDetentTick(enabled: boolean): void {
  if (!enabled) return;
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  const jitter = 0.96 + Math.random() * 0.08;

  triggerPlasticClick(
    ctx,
    now,
    4300 * jitter,
    3.2,
    0.12,
    1950 * jitter,
    1380 * jitter,
    0.028,
    0.012,
  );
}

export function playCaptureSound(enabled: boolean): void {
  if (!enabled) return;
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime;

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(660, now);
  osc.frequency.exponentialRampToValueAtTime(990, now + 0.09);

  gain.gain.setValueAtTime(0.07, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.17);
}

export function playSolvedChord(enabled: boolean): void {
  if (!enabled) return;
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  const freqs = [523.25, 659.25, 783.99, 1046.5];

  freqs.forEach((freq, i) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    const t = now + i * 0.055;
    osc.frequency.setValueAtTime(freq, t);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(0.045, t + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.55);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.6);
  });
}

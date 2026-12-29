const TURN_SOUND_URL = '/assets/aistudio/rubix_cube_trun_f9a3d581.m4a';

let audioCtx: AudioContext | null = null;
let noiseBuffer: AudioBuffer | null = null;
let turnSoundBytesPromise: Promise<ArrayBuffer | null> | null = null;
let turnSoundBuffer: AudioBuffer | null = null;
let turnSoundDecodePromise: Promise<AudioBuffer | null> | null = null;
let fallbackAudioEl: HTMLAudioElement | null = null;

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

function fetchTurnSoundBytes(): Promise<ArrayBuffer | null> {
  if (typeof window === 'undefined' || typeof fetch === 'undefined') {
    return Promise.resolve(null);
  }
  if (!turnSoundBytesPromise) {
    turnSoundBytesPromise = fetch(TURN_SOUND_URL)
      .then((res) => (res.ok ? res.arrayBuffer() : null))
      .catch(() => null);
  }
  return turnSoundBytesPromise;
}

function ensureTurnSoundDecoded(ctx: AudioContext): Promise<AudioBuffer | null> {
  if (turnSoundBuffer) return Promise.resolve(turnSoundBuffer);
  if (!turnSoundDecodePromise) {
    turnSoundDecodePromise = fetchTurnSoundBytes()
      .then(async (raw) => {
        if (!raw) return null;
        try {
          // Clone ArrayBuffer because decodeAudioData detaches the buffer it receives
          const decoded = await ctx.decodeAudioData(raw.slice(0));
          turnSoundBuffer = decoded;
          return decoded;
        } catch {
          return null;
        }
      })
      .finally(() => {
        turnSoundDecodePromise = null;
      });
  }
  return turnSoundDecodePromise;
}

/** Prefetch & decode the recorded cube-turn sound on first gesture so turns have zero latency. */
export function preloadTurnSound(): void {
  void fetchTurnSoundBytes();
  const ctx = getCtx();
  if (ctx) {
    void ensureTurnSoundDecoded(ctx);
  }
}

// Start fetching the small 11 KB sound clip immediately on module load
if (typeof window !== 'undefined') {
  void fetchTurnSoundBytes();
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

function playSynthTurnFallback(ctx: AudioContext): void {
  const now = ctx.currentTime;
  const jitter = 0.94 + Math.random() * 0.12;
  triggerPlasticClick(ctx, now, 3400 * jitter, 2.4, 0.16, 1450 * jitter, 920 * jitter, 0.04, 0.018);
  triggerPlasticClick(
    ctx,
    now + 0.024,
    2250 * jitter,
    2.0,
    0.20,
    960 * jitter,
    540 * jitter,
    0.055,
    0.026,
  );
}

function playDecodedBuffer(ctx: AudioContext, buffer: AudioBuffer): void {
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  // Subtle organic pitch variation so consecutive solves sound natural
  source.playbackRate.value = 0.97 + Math.random() * 0.06;

  const gain = ctx.createGain();
  gain.gain.value = 0.9;

  source.connect(gain);
  gain.connect(ctx.destination);
  // Active cube turn transient runs ~0.21s; play up to 0.28s cleanly without overlapping tails
  const playDuration = Math.min(buffer.duration, 0.28);
  source.start(ctx.currentTime, 0, playDuration);
}

/** Play the recorded physical Rubik's cube turn clip (zero-latency Web Audio buffer + clean fallback). */
export function playTurnSound(enabled: boolean): void {
  if (!enabled) return;
  const ctx = getCtx();
  if (ctx) {
    if (turnSoundBuffer) {
      playDecodedBuffer(ctx, turnSoundBuffer);
      return;
    }
    // Kick off decode for immediate next turn while playing via HTMLAudioElement on this first turn
    void ensureTurnSoundDecoded(ctx);
  }

  if (typeof Audio !== 'undefined') {
    try {
      if (!fallbackAudioEl) {
        fallbackAudioEl = new Audio(TURN_SOUND_URL);
        fallbackAudioEl.preload = 'auto';
      }
      const clip = fallbackAudioEl.cloneNode(true) as HTMLAudioElement;
      clip.volume = 0.9;
      void clip.play().catch(() => {
        if (ctx) playSynthTurnFallback(ctx);
      });
      return;
    } catch {
      // fall through to synthesized click if HTMLAudio fails
    }
  }

  if (ctx) {
    playSynthTurnFallback(ctx);
  }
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

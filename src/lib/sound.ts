import type { SoundEffectId } from '../../shared/types.js';

let audioCtx: AudioContext | null = null;
const unlockListeners = new Set<() => void>();

function notifyIfUnlocked() {
  if (audioCtx && audioCtx.state === 'running') {
    unlockListeners.forEach((fn) => fn());
  }
}

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (AudioCtx) audioCtx = new AudioCtx();
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx
      .resume()
      .then(() => notifyIfUnlocked())
      .catch(() => {});
  }
  return audioCtx;
}

export async function unlockAudio(): Promise<boolean> {
  // On iOS 17+ Safari, setting audioSession.type = 'playback' allows Web Audio
  // to play even when the iPhone physical silent/ring switch is on.
  try {
    const nav = navigator as unknown as { audioSession?: { type: string } };
    if (nav.audioSession && nav.audioSession.type !== 'playback') {
      nav.audioSession.type = 'playback';
    }
  } catch {}

  const ctx = getCtx();
  if (!ctx) return false;
  try {
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }
    // Silent 1-sample buffer unlock trick for Safari / iOS Safari
    const buf = ctx.createBuffer(1, 1, 22050);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.connect(ctx.destination);
    src.start(0);
    notifyIfUnlocked();
    return ctx.state === 'running';
  } catch {
    return false;
  }
}

export function isAudioUnlocked(): boolean {
  return Boolean(audioCtx && audioCtx.state === 'running');
}

export function onAudioUnlocked(cb: () => void): () => void {
  unlockListeners.add(cb);
  return () => unlockListeners.delete(cb);
}

// Automatically unlock AudioContext on the first user tap/click/keypress in any tab
// (iOS Safari requires click or touchend to reliably unlock Web Audio)
if (typeof window !== 'undefined') {
  const handleFirstGesture = () => {
    void unlockAudio().then((ok) => {
      if (ok) {
        window.removeEventListener('click', handleFirstGesture, true);
        window.removeEventListener('touchend', handleFirstGesture, true);
        window.removeEventListener('pointerdown', handleFirstGesture, true);
        window.removeEventListener('keydown', handleFirstGesture, true);
      }
    });
  };
  window.addEventListener('click', handleFirstGesture, true);
  window.addEventListener('touchend', handleFirstGesture, true);
  window.addEventListener('pointerdown', handleFirstGesture, true);
  window.addEventListener('keydown', handleFirstGesture, true);
}

function playTone(
  freq: number,
  duration: number,
  startOffset = 0,
  type: OscillatorType = 'triangle',
  gainVal = 0.14
) {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime + startOffset;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  gain.gain.setValueAtTime(gainVal, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration);
}

function playNoise(duration: number, startOffset = 0, gainVal = 0.08) {
  const ctx = getCtx();
  if (!ctx) return;
  const bufferSize = Math.floor(ctx.sampleRate * duration);
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 1200;
  const gain = ctx.createGain();
  const now = ctx.currentTime + startOffset;
  gain.gain.setValueAtTime(gainVal, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
  src.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  src.start(now);
}

export const tvSounds = {
  lockIn() {
    playTone(587.33, 0.12, 0, 'sine', 0.12);
    playTone(880, 0.16, 0.07, 'sine', 0.1);
  },
  allAnswersIn() {
    playTone(523.25, 0.14, 0, 'triangle', 0.16);
    playTone(659.25, 0.14, 0.1, 'triangle', 0.16);
    playTone(783.99, 0.16, 0.2, 'triangle', 0.16);
    playTone(1046.5, 0.38, 0.3, 'triangle', 0.18);
  },
  reveal() {
    playTone(440, 0.14, 0, 'triangle', 0.14);
    playTone(659.25, 0.25, 0.12, 'triangle', 0.16);
  },
  scoreboard() {
    playTone(392, 0.14, 0, 'triangle', 0.14);
    playTone(523.25, 0.14, 0.12, 'triangle', 0.14);
    playTone(659.25, 0.14, 0.24, 'triangle', 0.14);
    playTone(783.99, 0.35, 0.36, 'triangle', 0.16);
  },
  playEffect(id: SoundEffectId) {
    switch (id) {
      case 'drumroll':
        for (let i = 0; i < 14; i++) {
          playNoise(0.06, i * 0.08, 0.06 + i * 0.005);
          playTone(110 + (i % 2) * 18, 0.05, i * 0.08, 'triangle', 0.08);
        }
        break;
      case 'applause': {
        const ctx = getCtx();
        if (!ctx) break;
        const clapCount = 42;
        for (let i = 0; i < clapCount; i++) {
          const progress = i / clapCount;
          // Natural crowd swell then fade
          const env = progress < 0.2 ? progress / 0.2 : progress > 0.72 ? (1 - progress) / 0.28 : 1;
          const offset = progress * 1.9 + Math.random() * 0.09;
          const dur = 0.038 + Math.random() * 0.035;
          const bufLen = Math.floor(ctx.sampleRate * dur);
          const buf = ctx.createBuffer(1, bufLen, ctx.sampleRate);
          const ch = buf.getChannelData(0);
          for (let j = 0; j < bufLen; j++) {
            const decay = Math.pow(1 - j / bufLen, 2.2);
            ch[j] = (Math.random() * 2 - 1) * decay;
          }
          const src = ctx.createBufferSource();
          src.buffer = buf;
          const bp = ctx.createBiquadFilter();
          bp.type = 'bandpass';
          bp.frequency.value = 850 + Math.random() * 1550;
          bp.Q.value = 1.2 + Math.random() * 1.4;
          const gain = ctx.createGain();
          gain.gain.setValueAtTime(0.045 + env * 0.065, ctx.currentTime + offset);
          src.connect(bp);
          bp.connect(gain);
          gain.connect(ctx.destination);
          src.start(ctx.currentTime + offset);
        }
        break;
      }
      case 'buzzer':
        playTone(135, 0.45, 0, 'sawtooth', 0.16);
        playTone(128, 0.45, 0, 'square', 0.1);
        break;
      case 'airhorn':
        playTone(392, 0.18, 0, 'sawtooth', 0.16);
        playTone(392, 0.18, 0.22, 'sawtooth', 0.16);
        playTone(392, 0.45, 0.44, 'sawtooth', 0.18);
        break;
      case 'fanfare':
        playTone(523.25, 0.14, 0, 'triangle', 0.16);
        playTone(659.25, 0.14, 0.13, 'triangle', 0.16);
        playTone(783.99, 0.14, 0.26, 'triangle', 0.16);
        playTone(1046.5, 0.5, 0.4, 'triangle', 0.2);
        break;
      case 'confetti':
        playNoise(0.12, 0, 0.14);
        playTone(659.25, 0.12, 0.04, 'sine', 0.14);
        playTone(987.77, 0.22, 0.12, 'sine', 0.14);
        break;
    }
  },
};

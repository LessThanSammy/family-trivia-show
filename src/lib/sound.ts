// Lightweight Web Audio API sound effects for the TV Display (no external MP3s required)
let audioCtx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (AudioCtx) audioCtx = new AudioCtx();
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(freq: number, duration: number, startOffset = 0, type: OscillatorType = 'triangle', gainVal = 0.14) {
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
};

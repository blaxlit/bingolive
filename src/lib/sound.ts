let audioCtx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (Ctx) audioCtx = new Ctx();
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function tone(freq: number, duration: number, type: OscillatorType = 'sine', gainPeak = 0.08, delay = 0) {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

export function playTick(enabled: boolean, pitchOffset = 0) {
  if (!enabled) return;
  tone(520 + pitchOffset, 0.045, 'triangle', 0.05);
}

export function playReveal(enabled: boolean) {
  if (!enabled) return;
  tone(587.33, 0.14, 'sine', 0.1, 0);
  tone(880, 0.22, 'sine', 0.12, 0.07);
}

export function playTap(enabled: boolean, active: boolean) {
  if (!enabled) return;
  tone(active ? 660 : 420, 0.06, 'sine', 0.06);
}

export function playError(enabled: boolean) {
  if (!enabled) return;
  tone(220, 0.12, 'sawtooth', 0.05, 0);
  tone(185, 0.15, 'sawtooth', 0.05, 0.09);
}

export function playBingoFanfare(enabled: boolean) {
  if (!enabled) return;
  const notes = [523.25, 659.25, 783.99, 1046.5];
  notes.forEach((n, idx) => {
    tone(n, 0.28, 'triangle', 0.1, idx * 0.085);
  });
}

let ctx: AudioContext | null = null;
let engineOsc: OscillatorNode | null = null;
let engineGain: GainNode | null = null;
let muted = false;

try {
  muted = localStorage.getItem('geber_muted_v1') === '1';
} catch {
  muted = false;
}

function ensureCtx(): AudioContext | null {
  if (muted || typeof window === 'undefined') return null;
  const Ctor =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!ctx) {
    try {
      ctx = new Ctor();
    } catch {
      return null;
    }
  }
  if (ctx.state === 'suspended') {
    void ctx.resume().catch(() => {});
  }
  return ctx;
}

function tone(
  freq: number,
  dur: number,
  type: OscillatorType = 'square',
  vol = 0.06,
  endFreq?: number,
): void {
  const c = ensureCtx();
  if (!c) return;
  try {
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, c.currentTime);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(35, endFreq), c.currentTime + dur);
    }
    gain.gain.setValueAtTime(vol, c.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start();
    osc.stop(c.currentTime + dur);
  } catch {
    // Ignore
  }
}

export function isRaceMuted(): boolean {
  return muted;
}

export function toggleRaceMuted(): boolean {
  muted = !muted;
  try {
    localStorage.setItem('geber_muted_v1', muted ? '1' : '0');
  } catch {
    // Ignore
  }
  if (muted) stopEngineHum();
  return muted;
}

export function updateEngineHum(speed: number, nosTier: number): void {
  if (muted) {
    stopEngineHum();
    return;
  }
  const c = ensureCtx();
  if (!c) return;

  if (!engineOsc || !engineGain) {
    try {
      engineOsc = c.createOscillator();
      engineGain = c.createGain();
      engineOsc.type = 'sawtooth';
      engineGain.gain.value = 0.012;
      const filter = c.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 480;
      engineOsc.connect(filter);
      filter.connect(engineGain);
      engineGain.connect(c.destination);
      engineOsc.start();
    } catch {
      return;
    }
  }

  const ratio = Math.min(1.75, Math.abs(speed) / 420);
  const nosBoost = nosTier === 3 ? 95 : nosTier === 2 ? 65 : nosTier === 1 ? 38 : 0;
  const targetFreq = 66 + ratio * 145 + nosBoost;
  const targetGain = 0.01 + Math.min(0.026, ratio * 0.018 + (nosTier > 0 ? 0.008 : 0));
  engineOsc.frequency.setTargetAtTime(targetFreq, c.currentTime, 0.05);
  engineGain.gain.setTargetAtTime(targetGain, c.currentTime, 0.05);
}

export function stopEngineHum(): void {
  if (engineOsc) {
    try {
      engineOsc.stop();
      engineOsc.disconnect();
    } catch {
      // Ignore
    }
    engineOsc = null;
  }
  if (engineGain) {
    try {
      engineGain.disconnect();
    } catch {
      // Ignore
    }
    engineGain = null;
  }
}

export function playCountdownBeep(go: boolean): void {
  tone(go ? 880 : 440, go ? 0.28 : 0.14, 'square', 0.07, go ? 1046 : undefined);
}

export function playPickupItem(): void {
  tone(587, 0.08, 'triangle', 0.07);
  setTimeout(() => tone(880, 0.1, 'triangle', 0.07), 60);
}

export function playNitroWhoosh(): void {
  tone(180, 0.35, 'sawtooth', 0.09, 640);
  setTimeout(() => tone(360, 0.28, 'triangle', 0.06, 980), 40);
}

export function playGeberBrong(): void {
  tone(110, 0.16, 'sawtooth', 0.12, 290);
  setTimeout(() => tone(150, 0.2, 'sawtooth', 0.11, 72), 90);
  setTimeout(() => tone(240, 0.12, 'square', 0.07, 90), 170);
}

export function playMeleeSwing(isKick: boolean): void {
  tone(isKick ? 260 : 420, 0.09, 'triangle', 0.06, isKick ? 85 : 150);
}

export function playMeleeImpact(takedown: boolean): void {
  tone(takedown ? 95 : 140, takedown ? 0.28 : 0.12, 'sawtooth', takedown ? 0.14 : 0.09, 42);
  if (takedown) {
    setTimeout(() => tone(520, 0.12, 'square', 0.07, 190), 70);
    setTimeout(() => tone(880, 0.2, 'triangle', 0.06, 1320), 120);
  }
}

export function playRampJump(): void {
  tone(220, 0.2, 'triangle', 0.06, 560);
}

export function playHardLanding(): void {
  tone(90, 0.18, 'sawtooth', 0.1, 38);
}

export function playTrainHorn(): void {
  // Classic two-tone diesel horn of Kereta Batara Kresna Solo!
  tone(277, 0.45, 'sawtooth', 0.055, 272);
  tone(349, 0.45, 'sawtooth', 0.05, 344);
}

export function playOilSpin(): void {
  tone(780, 0.22, 'sawtooth', 0.06, 210);
}

export function playFinishFanfare(): void {
  const notes = [523.25, 659.25, 783.99, 1046.5];
  notes.forEach((n, i) => {
    setTimeout(() => tone(n, 0.18, 'square', 0.07), i * 110);
  });
}

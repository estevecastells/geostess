const MUTE_KEY = "geostess-sound-muted";

let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!audioCtx) {
    try {
      audioCtx = new Ctor();
    } catch {
      return null;
    }
  }
  if (audioCtx.state === "suspended") {
    void audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function isSoundMuted(): boolean {
  try {
    return localStorage.getItem(MUTE_KEY) === "1";
  } catch {
    return false;
  }
}

export function setSoundMuted(muted: boolean): void {
  try {
    localStorage.setItem(MUTE_KEY, muted ? "1" : "0");
  } catch {
    // Ignore storage failures
  }
}

function playTone(freq: number, startOffset: number, duration: number, type: OscillatorType, gainPeak: number) {
  const ctx = getAudioContext();
  if (!ctx || isSoundMuted()) return;
  try {
    const now = ctx.currentTime + startOffset;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  } catch {
    // Ignore Web Audio errors on restricted devices
  }
}

export function playCorrectSound() {
  playTone(587.33, 0, 0.14, "triangle", 0.14); // D5
  playTone(880.0, 0.08, 0.22, "triangle", 0.14); // A5
}

export function playGoodSound() {
  playTone(523.25, 0, 0.16, "sine", 0.11); // C5
}

export function playWrongSound() {
  playTone(220.0, 0, 0.14, "sine", 0.1); // A3
  playTone(174.61, 0.09, 0.18, "sine", 0.09); // F3
}

export function playVictorySound() {
  playTone(523.25, 0, 0.14, "triangle", 0.13); // C5
  playTone(659.25, 0.09, 0.14, "triangle", 0.13); // E5
  playTone(783.99, 0.18, 0.16, "triangle", 0.13); // G5
  playTone(1046.5, 0.27, 0.34, "triangle", 0.15); // C6
}

export function playTickSound() {
  playTone(920, 0, 0.04, "sine", 0.05);
}

/**
 * Warm, muffled lo-fi electric-piano / kalimba chimes synthesized with Web Audio API.
 * 100% offline, zero audio file overhead, gentle volume and soft attack (no clicks).
 */

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new AudioCtx();
  }
  if (sharedAudioCtx.state === 'suspended') {
    void sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

function playLofiNote(
  ctx: AudioContext,
  freq: number,
  startOffsetSec: number,
  durationSec: number,
  peakGain: number
): void {
  const now = ctx.currentTime + startOffsetSec;

  // Warm lo-fi low-pass filter to soften high harmonics
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(1350, now);
  filter.Q.setValueAtTime(0.7, now);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(peakGain, now + 0.018);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

  // Main sine body
  const oscMain = ctx.createOscillator();
  oscMain.type = 'sine';
  oscMain.frequency.setValueAtTime(freq, now);

  // Subtle warm triangle overtone with slight lo-fi detune (-5 cents)
  const oscWarm = ctx.createOscillator();
  oscWarm.type = 'triangle';
  oscWarm.frequency.setValueAtTime(freq * 1.0015, now);
  oscWarm.detune.setValueAtTime(-5, now);

  const warmGain = ctx.createGain();
  warmGain.gain.setValueAtTime(0.28, now);

  oscMain.connect(filter);
  oscWarm.connect(warmGain);
  warmGain.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);

  oscMain.start(now);
  oscWarm.start(now);
  oscMain.stop(now + durationSec + 0.04);
  oscWarm.stop(now + durationSec + 0.04);
}

// Cozy Fmaj7 pentatonic steps for consecutive taps (F5, A5, C6)
const TAP_NOTES = [698.46, 880.0, 1046.5];

/**
 * Plays a very soft single lo-fi chime note on logo tap.
 */
export function playLofiLogoChime(tapStep = 0): void {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const freq = TAP_NOTES[tapStep % TAP_NOTES.length];
    playLofiNote(ctx, freq, 0, 0.42, 0.085);
    // Subtle soft lower fifth resonance for warmth
    playLofiNote(ctx, freq * 0.5, 0.01, 0.46, 0.03);
  } catch {
    // Ignore audio errors cleanly if blocked by platform
  }
}

/**
 * Plays a cozy, dreamy lo-fi major-7th arpeggio chord when the 3-tap secret modal opens.
 */
export function playLofiSecretChord(): void {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    // Fmaj9 dreamy lo-fi arpeggio: F4 -> A4 -> C5 -> E5 -> G5
    const chord = [349.23, 440.0, 523.25, 659.25, 783.99];
    chord.forEach((freq, idx) => {
      playLofiNote(ctx, freq, idx * 0.055, 0.85, 0.055);
    });
  } catch {
    // Ignore audio errors cleanly
  }
}

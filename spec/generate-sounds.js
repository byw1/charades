/**
 * Synthesises the app's sound effects into assets/sounds as small WAV files.
 *
 * Generated rather than downloaded so every sound is ours, offline and free to
 * ship: a handful of tones, envelopes and a little noise. Run with
 * `node spec/generate-sounds.js` after changing anything here.
 */
const { Buffer } = require('buffer');
const fs = require('fs');
const path = require('path');

const RATE = 22050;
const OUT = path.join(__dirname, '..', 'assets', 'sounds');

/** A buffer of `seconds` of silence to mix into. */
const silence = (seconds) => new Float32Array(Math.round(seconds * RATE));

/** Adds a note: a few harmonics under an attack/decay envelope. */
function note(buf, { at = 0, freq, dur, gain = 0.5, attack = 0.005, harmonics = [1, 0.35, 0.12], slide = 0, shape = 'sine' }) {
  const start = Math.round(at * RATE);
  const length = Math.round(dur * RATE);
  for (let i = 0; i < length && start + i < buf.length; i++) {
    const t = i / RATE;
    const f = freq + slide * (t / dur);
    const env = Math.min(1, t / attack) * Math.exp((-4.5 * t) / dur);
    let v = 0;
    harmonics.forEach((h, k) => {
      const phase = 2 * Math.PI * f * (k + 1) * t;
      v += h * (shape === 'square' ? Math.sign(Math.sin(phase)) * 0.6 : Math.sin(phase));
    });
    buf[start + i] += v * env * gain;
  }
}

/** Filtered noise with a falling cutoff: a whoosh. */
function whoosh(buf, { at = 0, dur, gain = 0.5 }) {
  const start = Math.round(at * RATE);
  const length = Math.round(dur * RATE);
  let low = 0;
  let seed = 7;
  for (let i = 0; i < length && start + i < buf.length; i++) {
    const t = i / length;
    seed = (seed * 16807) % 2147483647;
    const noise = (seed / 2147483647) * 2 - 1;
    const cutoff = 0.35 * (1 - t) + 0.02;
    low += cutoff * (noise - low);
    const env = Math.sin(Math.PI * Math.min(1, t * 1.15)) ** 2;
    buf[start + i] += low * env * gain * 3;
  }
}

/** A tiny seeded random, so the generated files are the same every run. */
function rng(seed) {
  let state = seed;
  return () => {
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  };
}

/** Adds a tone whose pitch follows `freqAt(t)`, with a flat body and soft ends. */
function sweep(buf, { at = 0, dur, gain = 0.5, freqAt, harmonics = [1, 0.5, 0.3, 0.15], fade = 0.04 }) {
  const start = Math.round(at * RATE);
  const length = Math.round(dur * RATE);
  let phase = 0;
  for (let i = 0; i < length && start + i < buf.length; i++) {
    const t = i / RATE;
    phase += (2 * Math.PI * freqAt(t)) / RATE;
    const env = Math.min(1, t / fade, (dur - t) / fade);
    let v = 0;
    harmonics.forEach((h, k) => (v += h * Math.sin(phase * (k + 1))));
    buf[start + i] += v * env * gain;
  }
}

/**
 * A crowd cheering: a swell of band-limited noise for the roar, a dozen voices
 * whooping upward, and a scatter of claps.
 */
function crowd(buf, { dur, gain = 0.5, seed = 11 }) {
  const random = rng(seed);
  const length = Math.min(buf.length, Math.round(dur * RATE));
  const swell = (t) => Math.min(1, t / 0.18) * Math.min(1, Math.max(0, (dur - t) / (dur * 0.55)));

  // The roar: noise through a resonant band around the voice range.
  let low = 0;
  let band = 0;
  for (let i = 0; i < length; i++) {
    const noise = random() * 2 - 1;
    low += 0.28 * (noise - low);
    band += 0.06 * (low - band);
    buf[i] += (low - band) * swell(i / RATE) * gain * 2.2;
  }

  // The whoops: voices that rise and wobble, each starting a little apart.
  for (let v = 0; v < 12; v++) {
    const base = 230 + random() * 260;
    const rise = 1.25 + random() * 0.35;
    const wobble = 5 + random() * 3;
    const at = random() * 0.25;
    const len = dur * (0.55 + random() * 0.35);
    sweep(buf, {
      at,
      dur: len,
      gain: gain * 0.06,
      fade: 0.08,
      harmonics: [1, 0.6, 0.45, 0.3, 0.2],
      freqAt: (t) => base * (1 + (rise - 1) * Math.min(1, t / 0.35)) * (1 + 0.02 * Math.sin(2 * Math.PI * wobble * t)),
    });
  }

  // The claps: short bright bursts.
  for (let c = 0; c < 46; c++) {
    const at = Math.round((0.05 + random() * (dur - 0.3)) * RATE);
    const clapGain = gain * (0.25 + random() * 0.35) * swell(at / RATE);
    let prev = 0;
    for (let i = 0; i < 0.03 * RATE && at + i < buf.length; i++) {
      const noise = random() * 2 - 1;
      const bright = noise - prev;
      prev = noise;
      buf[at + i] += bright * Math.exp(-i / (0.006 * RATE)) * clapGain;
    }
  }
}

function writeWav(name, buf) {
  const peak = buf.reduce((m, v) => Math.max(m, Math.abs(v)), 0) || 1;
  const scale = 0.89 / peak;
  const data = Buffer.alloc(buf.length * 2);
  buf.forEach((v, i) => data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, v * scale)) * 32767), i * 2));

  const header = Buffer.alloc(44);
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + data.length, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20); // PCM
  header.writeUInt16LE(1, 22); // mono
  header.writeUInt32LE(RATE, 24);
  header.writeUInt32LE(RATE * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write('data', 36);
  header.writeUInt32LE(data.length, 40);

  fs.writeFileSync(path.join(OUT, `${name}.wav`), Buffer.concat([header, data]));
  console.log(`${name}.wav`.padEnd(14), `${((44 + data.length) / 1024).toFixed(1)} KB`);
}

fs.mkdirSync(OUT, { recursive: true });

// Got it: a bright two-note chime, up a fifth.
{
  const b = silence(0.45);
  note(b, { freq: 1046.5, dur: 0.18, gain: 0.5 });
  note(b, { at: 0.09, freq: 1568, dur: 0.34, gain: 0.55 });
  writeWav('correct', b);
}

// Pass: a soft whoosh with a low blip under it.
{
  const b = silence(0.4);
  whoosh(b, { dur: 0.38, gain: 0.7 });
  note(b, { at: 0.02, freq: 330, dur: 0.22, gain: 0.25, slide: -120 });
  writeWav('pass', b);
}

// Busted: a siren, two wails up and down, over a low honk.
{
  const b = silence(0.95);
  sweep(b, {
    dur: 0.92,
    gain: 0.4,
    harmonics: [1, 0.45, 0.3, 0.12],
    freqAt: (t) => 760 + 220 * Math.sin(2 * Math.PI * 2.2 * t - Math.PI / 2),
  });
  note(b, { freq: 140, dur: 0.3, gain: 0.35, shape: 'square', harmonics: [1, 0.5, 0.3] });
  writeWav('busted', b);
}

// Countdown tick, and the higher go.
{
  const b = silence(0.18);
  note(b, { freq: 880, dur: 0.16, gain: 0.45, harmonics: [1, 0.2] });
  writeWav('tick', b);
}
{
  const b = silence(0.4);
  note(b, { freq: 1318.5, dur: 0.38, gain: 0.5, harmonics: [1, 0.3, 0.1] });
  writeWav('go', b);
}

// Time's up: a game-show buzzer.
{
  const b = silence(0.8);
  note(b, { freq: 220, dur: 0.75, gain: 0.45, attack: 0.01, shape: 'square', harmonics: [1, 0.6, 0.4, 0.2] });
  note(b, { freq: 233, dur: 0.75, gain: 0.3, attack: 0.01, shape: 'square', harmonics: [1, 0.5] });
  writeWav('timeup', b);
}

// Win: a brass fanfare. Three quick calls, then up to a held major chord.
{
  const brass = [1, 0.8, 0.6, 0.45, 0.3, 0.2, 0.12];
  const b = silence(1.75);
  [0, 0.11, 0.22].forEach((at) => note(b, { at, freq: 392, dur: 0.12, gain: 0.75, attack: 0.012, harmonics: brass }));
  note(b, { at: 0.34, freq: 523.25, dur: 0.3, gain: 0.75, attack: 0.015, harmonics: brass });
  note(b, { at: 0.62, freq: 659.25, dur: 0.16, gain: 0.7, attack: 0.012, harmonics: brass });
  [523.25, 659.25, 783.99, 1046.5].forEach((f) =>
    sweep(b, {
      at: 0.78,
      dur: 0.95,
      gain: 0.16,
      fade: 0.25,
      harmonics: brass,
      freqAt: (t) => f * (1 + 0.004 * Math.sin(2 * Math.PI * 5.5 * t)),
    }),
  );
  writeWav('win', b);
}

// Cheer: the room going wild, for a buzzer beater or a five-in-a-row bonus.
{
  const b = silence(1.8);
  crowd(b, { dur: 1.8, gain: 0.5 });
  writeWav('cheer', b);
}

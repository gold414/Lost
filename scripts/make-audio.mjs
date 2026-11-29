/**
 * scripts/make-audio.mjs
 *
 * Generates original procedural WAV placeholders into public/audio/
 * using pure Node.js (zero external dependencies, zero remote assets).
 *
 * Run: node scripts/make-audio.mjs
 */

import fs from 'node:fs';
import path from 'node:path';

const OUT_DIR = path.resolve('public', 'audio');
const SAMPLE_RATE = 22050;

fs.mkdirSync(OUT_DIR, { recursive: true });

function writeWav(filename, samples, sampleRate = SAMPLE_RATE) {
  const numSamples = samples.length;
  const buffer = Buffer.alloc(44 + numSamples * 2);

  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(36 + numSamples * 2, 4);
  buffer.write('WAVE', 8);
  buffer.write('fmt ', 12);
  buffer.writeUInt32LE(16, 16); // PCM chunk size
  buffer.writeUInt16LE(1, 20);  // PCM format
  buffer.writeUInt16LE(1, 22);  // Mono
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(sampleRate * 2, 28);
  buffer.writeUInt16LE(2, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write('data', 36);
  buffer.writeUInt32LE(numSamples * 2, 40);

  for (let i = 0; i < numSamples; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    buffer.writeInt16LE(Math.round(clamped * 32767), 44 + i * 2);
  }

  const outPath = path.join(OUT_DIR, filename);
  fs.writeFileSync(outPath, buffer);
  console.log(`Generated ${outPath} (${(buffer.length / 1024).toFixed(1)} KB)`);
}

// Deterministic pseudo-random generator for clean reproducible audio
function makeRng(seed = 1337) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return (s / 0xffffffff) * 2 - 1;
  };
}

/** 1. wind.wav — Soft looping cold station wind (6s seamless loop). */
function generateWind() {
  const dur = 6;
  const len = SAMPLE_RATE * dur;
  const samples = new Float32Array(len);
  const rng = makeRng(101);

  // Simple low-pass filtered noise + airy resonant tone
  let lp1 = 0;
  let lp2 = 0;
  for (let i = 0; i < len; i++) {
    const t = i / SAMPLE_RATE;
    const white = rng();
    const swell = 0.55 + 0.45 * Math.sin((2 * Math.PI * t) / dur);
    const cutoff = 0.025 + 0.015 * swell;
    lp1 += cutoff * (white - lp1);
    lp2 += 0.04 * (lp1 - lp2);
    const gust = Math.sin(2 * Math.PI * 110 * t) * 0.025 * swell;
    samples[i] = lp2 * 0.55 + gust;
  }

  // Seamless loop crossfade over last 0.3s
  const fadeLen = Math.floor(SAMPLE_RATE * 0.3);
  for (let i = 0; i < fadeLen; i++) {
    const alpha = i / fadeLen;
    const endIdx = len - fadeLen + i;
    samples[i] = samples[i] * alpha + samples[endIdx] * (1 - alpha);
  }
  return samples.subarray(0, len - fadeLen);
}

/** 2. train.wav — Distant muffled train rumble & soft rail cadence (4s loop). */
function generateTrain() {
  const dur = 4;
  const len = SAMPLE_RATE * dur;
  const samples = new Float32Array(len);
  const rng = makeRng(202);

  let lp = 0;
  for (let i = 0; i < len; i++) {
    const t = i / SAMPLE_RATE;
    lp += 0.03 * (rng() - lp);
    // Gentle distant clack cadence (every 0.5s: da-dum ... da-dum)
    const beatPos = t % 0.5;
    const clack1 = Math.exp(-Math.pow((beatPos - 0.08) * 35, 2));
    const clack2 = Math.exp(-Math.pow((beatPos - 0.17) * 35, 2)) * 0.7;
    const lowHum = Math.sin(2 * Math.PI * 58 * t) * 0.08 + Math.sin(2 * Math.PI * 87 * t) * 0.04;
    const cadence = (clack1 + clack2) * 0.14 * lp * 3;
    samples[i] = lowHum + lp * 0.25 + cadence;
  }

  const fadeLen = Math.floor(SAMPLE_RATE * 0.2);
  for (let i = 0; i < fadeLen; i++) {
    const alpha = i / fadeLen;
    const endIdx = len - fadeLen + i;
    samples[i] = samples[i] * alpha + samples[endIdx] * (1 - alpha);
  }
  return samples.subarray(0, len - fadeLen);
}

/** 3. chime.wav — Warm glass/bell memory chime (1.1s). */
function generateChime() {
  const dur = 1.1;
  const len = Math.floor(SAMPLE_RATE * dur);
  const samples = new Float32Array(len);
  const freqs = [523.25, 659.25, 783.99]; // C5, E5, G5 soft bloom

  for (let i = 0; i < len; i++) {
    const t = i / SAMPLE_RATE;
    const env = Math.exp(-t * 3.8) * Math.min(1, t / 0.02);
    let val = 0;
    freqs.forEach((f, idx) => {
      const onset = Math.max(0, t - idx * 0.04);
      const localEnv = onset > 0 ? Math.exp(-onset * 3.5) * Math.min(1, onset / 0.015) : 0;
      val += Math.sin(2 * Math.PI * f * t) * (0.16 / (idx + 1)) * localEnv;
    });
    samples[i] = val * 0.9 + Math.sin(2 * Math.PI * 261.63 * t) * 0.06 * env;
  }
  return samples;
}

/** 4. footsteps.wav — Soft damp platform footstep (0.18s). */
function generateFootsteps() {
  const dur = 0.18;
  const len = Math.floor(SAMPLE_RATE * dur);
  const samples = new Float32Array(len);
  const rng = makeRng(404);

  let lp = 0;
  for (let i = 0; i < len; i++) {
    const t = i / SAMPLE_RATE;
    const env = Math.exp(-t * 28) * Math.min(1, t / 0.008);
    lp += 0.18 * (rng() - lp);
    const thud = Math.sin(2 * Math.PI * (120 - t * 280) * t) * 0.25;
    samples[i] = (lp * 0.5 + thud) * env;
  }
  return samples;
}

/** 5. whisper-breath.wav — Soft airy child-whisper-like breath shimmer (1.6s). */
function generateWhisperBreath() {
  const dur = 1.6;
  const len = Math.floor(SAMPLE_RATE * dur);
  const samples = new Float32Array(len);
  const rng = makeRng(505);

  let bp1 = 0;
  let bp2 = 0;
  for (let i = 0; i < len; i++) {
    const t = i / SAMPLE_RATE;
    // Two soft syllable-like breath envelopes
    const syl1 = Math.exp(-Math.pow((t - 0.35) / 0.22, 2));
    const syl2 = Math.exp(-Math.pow((t - 0.92) / 0.32, 2)) * 0.85;
    const env = syl1 + syl2;

    const noise = rng();
    bp1 += 0.16 * (noise - bp1);
    bp2 += 0.05 * (bp1 - bp2);
    const band = bp1 - bp2; // airy breath band

    const tone =
      Math.sin(2 * Math.PI * (620 + Math.sin(t * 5) * 18) * t) * 0.045 +
      Math.sin(2 * Math.PI * 930 * t) * 0.02;

    samples[i] = (band * 0.45 + tone) * env;
  }
  return samples;
}

/** 6. city.wav — Layered distant traffic hum & muffled crowd murmur (5s loop). */
function generateCity() {
  const dur = 5;
  const len = SAMPLE_RATE * dur;
  const samples = new Float32Array(len);
  const rng = makeRng(606);

  let lp1 = 0;
  let lp2 = 0;
  for (let i = 0; i < len; i++) {
    const t = i / SAMPLE_RATE;
    const n = rng();
    lp1 += 0.04 * (n - lp1);
    lp2 += 0.015 * (lp1 - lp2);
    const trafficHum = Math.sin(2 * Math.PI * 64 * t) * 0.09 + Math.sin(2 * Math.PI * 96 * t) * 0.04;
    const murmurSwell = 0.7 + 0.3 * Math.sin((2 * Math.PI * t) / dur);
    samples[i] = trafficHum + lp1 * 0.18 * murmurSwell + lp2 * 0.35;
  }

  const fadeLen = Math.floor(SAMPLE_RATE * 0.25);
  for (let i = 0; i < fadeLen; i++) {
    const alpha = i / fadeLen;
    const endIdx = len - fadeLen + i;
    samples[i] = samples[i] * alpha + samples[endIdx] * (1 - alpha);
  }
  return samples.subarray(0, len - fadeLen);
}

writeWav('wind.wav', generateWind());
writeWav('train.wav', generateTrain());
writeWav('chime.wav', generateChime());
writeWav('footsteps.wav', generateFootsteps());
writeWav('whisper-breath.wav', generateWhisperBreath());
writeWav('city.wav', generateCity());

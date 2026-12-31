// All sounds are made on the spot, no audio files.
let ac, out, noise, rustle, brook; let muted = false, vol = .8; const last = {};
export function startSound() {
  if (ac) { ac.resume(); return; }
  try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; }
  out = ac.createGain(); const comp = ac.createDynamicsCompressor(); out.connect(comp).connect(ac.destination); out.gain.value = muted ? 0 : vol;
  noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(); s.buffer = noise; s.loop = true; f.type = 'bandpass'; f.frequency.value = 1900; f.Q.value = .8; rustle = ac.createGain(); rustle.gain.value = 0; s.connect(f).connect(rustle).connect(out); s.start();
}
export const setVolume = v => { vol = v; setMuted(muted); };
export const setMuted = m => { muted = m; if (ac) out.gain.setTargetAtTime(m ? 0 : vol, ac.currentTime, .02); };
export const hush = () => { if (brook) brook.gain.setTargetAtTime(0, ac.currentTime, .1); if (rustle) rustle.gain.setTargetAtTime(0, ac.currentTime, .03); };
const ok = (k, gap) => { if (!ac || ac.state !== 'running') return false; if (ac.currentTime - (last[k] ?? -9) < gap) return false; last[k] = ac.currentTime; return true; };
function hiss(type, f0, f1, dur, vol, q = 1, delay = 0) {
  const t = ac.currentTime + delay, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; f.type = type; f.Q.value = q;
  f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0008, t + dur); s.connect(f).connect(g).connect(out); s.start(t, Math.random() * .8, dur + .02);
}
function tone(type, f0, f1, dur, vol, delay = 0) {
  const t = ac.currentTime + delay, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0008, t + dur); o.connect(g).connect(out); o.start(t); o.stop(t + dur + .02);
}
const r = (a, b) => a + Math.random() * (b - a);
export const stats = { knocks: 0 };
export const sfx = {
  // hollow cardboard knock; v 0..1 is how hard it hit, size makes it deeper
  card(v, size = 1, key = 'card', loud = 1) { stats.knocks++; if (!ok(key, loud < 1 ? .09 : .05)) return; v = Math.min(1, v); hiss('bandpass', r(700, 1050) / size, 380 / size, .05 + .05 * v, 1.1 * v * loud, 1.6); tone('triangle', r(170, 215) / size, 85 / size, .07 + .05 * v, .55 * v * loud); },
  rustle(v) { if (rustle) rustle.gain.setTargetAtTime(Math.min(.09, v) * .12, ac.currentTime, .025); },
  step() { if (ok('step', .1)) { tone('sine', r(230, 290), 110, .09, .13); hiss('lowpass', 900, 200, .06, .06); } },
  hurt(k) { if (ok('hurt', .2)) { tone('square', 300, 90, .16, .10 + .1 * k); tone('sine', 190, 55, .25, .35 + .25 * k); hiss('lowpass', 900, 120, .16, .3 + .4 * k); } },
  // blurlurlurlurl: a run of quick wobbling gulps that sinks and slows down, with bubbles in it
  faint() { if (!ok('faint', 1)) return; let t = .02; for (let i = 0; i < 17; i++) { const k = i / 16, f = 430 * .24 ** k, d = .052 + .05 * k; tone('sine', f * .72, f * 1.65, d, .42 - .16 * k, t); tone('sawtooth', f * .5, f * .34, d * .9, .07 - .03 * k, t); tone('sine', f * 1.6, f * .7, d * .7, .22 - .1 * k, t + d * .55); if (i % 2) hiss('bandpass', 700 - 420 * k, 260, .05, .22 - .1 * k, 5, t); t += d * 1.12; } tone('sine', 75, 260, .13, .34, t + .1); tone('sine', 90, 330, .09, .24, t + .27); },
  splat(v = 1) { if (ok('splat', .03)) { hiss('lowpass', r(900, 1400), 160, .13, .34 * v, 1.2); tone('sine', r(210, 280), 62, .12, .3 * v); hiss('bandpass', r(1500, 2300), 500, .06, .12 * v, 3, .02); } },
  jump() { if (ok('jump', .1)) tone('sine', 170, 430, .17, .28); },
  land(v) { if (ok('land', .1)) { tone('sine', 240, 80, .16, .3 * Math.min(1, v)); hiss('lowpass', 700, 150, .1, .25 * Math.min(1, v)); } },
  // air rushing past the blade: swells up, sweeps high, then fades. kind: 0-2 normal swings, 3 jump slash, -1 light swipe
  whoosh(kind = 0) { if (!ok('whoosh', .05)) return; const big = kind === 3, t = ac.currentTime, d = big ? .5 : kind < 0 ? .22 : .32, p = (big ? .62 : kind < 0 ? 1.25 : [1, 1.12, .88][kind]) * r(.95, 1.05), v = big ? .4 : kind < 0 ? .15 : .26;
    for (const [lo, hi, q, g0] of [[380, 1500, 1.1, 1], [1100, 3600, .8, .45]]) { const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; f.type = 'bandpass'; f.Q.value = q; f.frequency.setValueAtTime(lo * p, t); f.frequency.exponentialRampToValueAtTime(hi * p, t + d * .42); f.frequency.exponentialRampToValueAtTime(lo * .8 * p, t + d);
      g.gain.value = 0; g.gain.setValueCurveAtTime(Float32Array.from({ length: 48 }, (_, i) => v * g0 * Math.sin(Math.PI * (i / 47) ** .75) ** 1.4), t, d); s.connect(f).connect(g).connect(out); s.start(t, Math.random() * .4, d + .02); } },
  tape() { if (ok('tape', .1)) for (let i = 0; i < 9; i++) hiss('bandpass', r(1800, 3600), r(2500, 4500), .035, r(.15, .4), 2.5, i * .026); },
  crack() { if (ok('crack', .05)) { hiss('highpass', 3000, 5000, .08, .4); tone('sine', 1900, 1500, .2, .14); tone('sine', 2750, 2600, .15, .09); } },
  smash() { if (ok('smash', .05)) { hiss('highpass', 2200, 5500, .4, .6); hiss('lowpass', 900, 120, .2, .7); for (let i = 0; i < 9; i++) { const f = r(1800, 5200); tone('sine', f, f * .97, r(.12, .4), .08, r(0, .28)); } tone('sine', 420, 90, .3, .3, .04); } },
  thud(v) { if (ok('thud', .06)) { v = Math.min(1, v); tone('sine', 130, 40, .3, .8 * v); hiss('lowpass', 900, 120, .2, .6 * v); tone('sine', 1500, 1450, .18, .07 * v); } },
  // springy mushroom, and a hollow wooden knock (bigger crate, deeper knock)
  boing() { if (ok('boing', .1)) { tone('sine', 150, 520, .22, .34); tone('triangle', 240, 640, .16, .1, .03); hiss('lowpass', 700, 200, .08, .16); } },
  wood(s = 2) { if (ok('wood', .05)) { const k = Math.max(.55, 1.5 / Math.sqrt(s)); tone('triangle', 260 * k, 150 * k, .11, .42); tone('sine', 520 * k, 390 * k, .06, .2); hiss('bandpass', 1500 * k, 600 * k, .05, .5, 1.5); } },
  // planks snapping apart
  crunch(s = 2) { if (ok('crunch', .05)) { const k = Math.max(.6, 1.6 / Math.sqrt(s)); hiss('bandpass', 1300 * k, 380 * k, .16, .75, .9); tone('triangle', 210 * k, 70 * k, .18, .4); for (let i = 0; i < 6; i++) { const f = r(380, 900) * k; hiss('bandpass', f * 2.4, f, .035, r(.25, .5), 2, .02 + i * r(.018, .034)); tone('triangle', f, f * .6, .05, .12, .03 + i * .03); } } },
  splash(v = 1) { if (ok('splash', .07)) { hiss('bandpass', r(900, 1500), 420, .1 + .12 * v, .16 * v, .8); tone('sine', r(420, 620), 210, .07, .05 * v); } },
  // running water: one soft noise that gets louder as he comes closer
  water(v) { if (!ac || ac.state !== 'running') return; if (!brook) { const s = ac.createBufferSource(), f = ac.createBiquadFilter(), h = ac.createBiquadFilter(); brook = ac.createGain(); brook.gain.value = 0; s.buffer = noise; s.loop = true; s.playbackRate.value = .7; f.type = 'lowpass'; f.frequency.value = 950; h.type = 'highpass'; h.frequency.value = 180; s.connect(f).connect(h).connect(brook).connect(out); s.start(); } brook.gain.setTargetAtTime(v * v * .085, ac.currentTime, .25); },
  nope() { if (ok('nope', .25)) { tone('sine', 190, 130, .13, .12); } },
  charge() { if (ok('charge', .2)) { [392, 523, 659, 880].forEach((f, i) => tone('sine', f, f * 1.03, .2, .15, i * .06)); tone('sine', 160, 420, .3, .2); } },
  ready() { if (ok('ready', .3)) { tone('triangle', 660, 660, .1, .16); tone('triangle', 990, 985, .16, .16, .08); } },
  slam() { if (ok('slam', .1)) { tone('sine', 150, 38, .38, .95); hiss('lowpass', 1100, 110, .28, .8); hiss('bandpass', 900, 300, .1, .9, 1.4); } },
  // leaves brushing: soft noise whose loudness drifts up and down smoothly ("rustle rustle"), no sharp starts
  leaves(dry = false) { if (!ok('leaves', .12)) return; const t = ac.currentTime, d = r(.5, .62), n = 90;
    for (const [f0, q, v, wob] of dry ? [[3600, .6, .34, 4], [1500, .7, .16, 3]] : [[2500, .5, .36, 3], [950, .7, .24, 2]]) {
      const c = new Float32Array(n), a = r(0, 6), b = r(0, 6); for (let i = 0; i < n; i++) { const x = i / (n - 1), drift = .55 + .3 * Math.sin(x * Math.PI * 2 * wob + a) + .15 * Math.sin(x * Math.PI * 2 * wob * 1.7 + b); c[i] = v * Math.min(1, x / .12) * (1 - x) ** 1.4 * drift; }
      const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; f.type = 'bandpass'; f.Q.value = q; f.frequency.setValueAtTime(f0 * r(.9, 1.1), t); f.frequency.linearRampToValueAtTime(f0 * .7, t + d); g.gain.value = 0; g.gain.setValueCurveAtTime(c, t, d); s.connect(f).connect(g).connect(out); s.start(t, Math.random() * .35, d + .02); } },
  squeak() { if (ok('squeak', .06)) { const f = r(620, 900); tone('sine', f, f * 1.6, .1, .14); tone('sine', f * 1.5, f * 1.15, .1, .1, .09); } },
  win() { if (ok('win', 1)) [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone('triangle', f, f * .995, .28, .22, i * .13)); },
};

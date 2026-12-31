/* The music, written note by note, and the app's own train sounds. Writes 48 kHz stereo floats. */
import { execFileSync } from "node:child_process"; import { writeFileSync } from "node:fs";
import { CUTS, CLICKS, STOP, BRICK } from "./film.mjs";
const RATE = 48000, LEN = CUTS.over, N = LEN * RATE, dry = [new Float32Array(N), new Float32Array(N)], wet = new Float32Array(N), hz = m => 440 * 2 ** ((m - 69) / 12);
let seed = 7; const noise = () => (seed = seed * 16807 % 2147483647) / 1073741823.5 - 1;
function put(t, long, vol, pan, room, wave) { const a = Math.round(t * RATE), n = Math.round(long * RATE), l = Math.cos((pan + 1) * Math.PI / 4) * 1.4, r = Math.sin((pan + 1) * Math.PI / 4) * 1.4; for (let i = 0; i < n && a + i < N; i++) { if (a + i < 0) continue; const v = wave(i / RATE, i) * vol; dry[0][a + i] += v * l; dry[1][a + i] += v * r; wet[a + i] += v * room; } }
const S = Math.sin, TAU = 2 * Math.PI, E = Math.exp;
const pluck = (t, m, v, pan = 0) => { const f = hz(m); put(t, 1.2, v, pan, .35, x => (S(TAU * f * x) * E(-x * 6) + .35 * S(TAU * f * 3.93 * x) * E(-x * 22) + .12 * S(TAU * f * 2 * x) * E(-x * 9)) * Math.min(1, x * 400)); };
const keys = (t, ms, long, v) => ms.forEach((m, i) => { const f = hz(m); put(t + i * .008, long + .5, v, (i - 1.5) * .25, .4, x => { const e = Math.min(1, x * 90) * E(-x * 1.3) * (x > long ? E(-(x - long) * 12) : 1); return e * S(TAU * f * x + 1.1 * E(-x * 5) * S(TAU * f * 2 * x)); }); });
const bass = (t, m, long, v) => { const f = hz(m); put(t, long + .08, v, 0, .03, x => Math.min(1, x * 200) * E(-x * 2.2) * (x > long ? E(-(x - long) * 60) : 1) * (S(TAU * f * x) + .4 * S(TAU * 2 * f * x) * E(-x * 6) + .15 * S(TAU * 3 * f * x) * E(-x * 10))); };
const kick = (t, v) => put(t, .3, v, 0, .02, x => S(TAU * (48 * x + 7 * (1 - E(-x * 32)))) * E(-x * 13));
const soft = (t, v, pan, fall, bright) => { let low = 0; put(t, .25, v, pan, .15, x => { const n = noise(); low += (n - low) * bright; return (n - low) * E(-x * fall) * Math.min(1, x * 900); }); };
const clap = (t, v) => { for (const d of [0, .011, .024]) soft(t + d, v, .05, 24, .25); };

const BEAT = .5, ROOT = [43, 38, 40, 36], CH = [[59, 62, 67, 71], [57, 62, 66, 69], [59, 64, 67, 71], [60, 64, 67, 72]];  // G D Em C
const TUNE = [[79, 0, 74, 0, 76, 74, 0, 71], [74, 0, 0, 69, 71, 0, 74, 0], [76, 0, 79, 0, 78, 76, 0, 71], [72, 0, 74, 76, 0, 74, 72, 0]];
const still = t => t >= CUTS.station + STOP.arrive - .6 && t < CUTS.station + STOP.leave || t >= CUTS.brick + BRICK.held - .5 && t < CUTS.brick + BRICK.go;  // the band waits with the train
for (let bar = 0; bar < 15; bar++) for (let s = 0; s < 16; s++) {
  const t = bar * 2 + s * BEAT / 4 + (s % 2 ? .012 : 0), c = bar % 4, wait = still(t), full = bar >= 2;
  if (s % 2 === 0 && TUNE[c][s / 2] && !wait) pluck(t, TUNE[c][s / 2], bar < 2 ? .13 : .1, s % 4 ? .3 : -.3);
  if (s === 0 || s === 6 || s === 11 && !wait) keys(t, CH[c], s ? .3 : .6, wait ? .045 : .07);
  if (wait) continue;
  if (full && [0, 3, 6, 8, 11, 14].includes(s)) bass(t, ROOT[c] + (s === 6 || s === 14 ? 12 : s === 11 ? 7 : 0), .2, .3);
  if (full && (s === 0 || s === 8 || s === 10 && bar % 2)) kick(t, .5);
  if (full && (s === 4 || s === 12)) clap(t, .11);
  soft(t, (s % 4 === 0 ? .07 : s % 4 === 2 ? .05 : .025) * (full ? 1 : .8), .35, 55, .5);  // like a small steam engine
}
[[43, 0]].forEach(([m]) => { bass(30, m, 2.4, .3); kick(30, .45); }); keys(30, [59, 62, 67, 71, 74], 3.2, .08); [67, 71, 74, 79, 83].forEach((m, i) => pluck(30 + i * .125, m, .11, i * .2 - .4));

const wav = name => { const b = execFileSync("ffmpeg", ["-loglevel", "error", "-i", `${process.env.APP}/sounds/${name}.wav`, "-ac", "1", "-ar", RATE, "-f", "f32le", "-"], { maxBuffer: 1e9 }); return new Float32Array(b.buffer, b.byteOffset, b.length / 4); };
const play = (name, t, v, long = 9, room = .1) => { const w = wav(name); put(t, Math.min(long, w.length / RATE), v, 0, room, (x, i) => (w[i] ?? 0) * Math.min(1, (long - x) * 3)); };
play("whistle", .35, .22, 2.2, .2); play("bell", CUTS.station + STOP.arrive, 1.3, 3, .2); play("whistle", CUTS.end + 1.9, .16, 2, .2);
const rails = wav("running/rails 2"), quick = [[0, 0], [.3, 1], [3.8, 1], [4, 0], [12, .8], [CUTS.station + STOP.arrive - 1.2, .8], [CUTS.station + STOP.arrive, 0], [CUTS.station + STOP.leave, 0], [18, .8], [18.2, 0], [23, .6], [CUTS.brick + BRICK.held - 1.1, .6], [CUTS.brick + BRICK.held, 0], [CUTS.brick + BRICK.go, 0], [28.4, .6], [29.2, .4], [32, .3], [34, 0]];
put(0, LEN, .3, 0, .05, (x, i) => { const k = Math.max(0, quick.findLastIndex(q => q[0] <= x)), a = quick[k], b = quick[k + 1] ?? a, v = b === a ? a[1] : a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]); return rails[i % rails.length] * v; });
for (const t of CLICKS) { put(t, .03, .3, 0, .02, x => S(TAU * 2300 * x) * E(-x * 260)); put(t + .07, .03, .16, 0, .02, x => S(TAU * 1700 * x) * E(-x * 260)); }
put(CUTS.brick + BRICK.down, .3, .55, .2, .15, x => (S(TAU * 170 * x) + .5 * S(TAU * 410 * x)) * E(-x * 32)); for (const d of [.0, .12]) soft(CUTS.brick + BRICK.down + d, .25 - d, .2, 60, .4);

// a small room
const combs = [1557, 1617, 1491, 1422, 1277, 1356], out = [new Float32Array(N), new Float32Array(N)];
combs.forEach((len, c) => { const b = new Float32Array(len * 1.1 | 0); let p = 0, low = 0; for (let i = 0; i < N; i++) { const v = b[p]; low = v * .6 + low * .4; b[p] = wet[i] + low * .78; out[c % 2][i] += v * .16; p = (p + 1) % b.length; } });
let top = 0; const mixd = new Float32Array(N * 2);
for (let i = 0; i < N; i++) for (const c of [0, 1]) { const end = Math.min(1, (LEN - i / RATE) / 1.2), v = Math.tanh((dry[c][i] + out[c][i]) * 1.5) * end; mixd[i * 2 + c] = v; top = Math.max(top, Math.abs(v)); }
writeFileSync("music.f32", Buffer.from(mixd.buffer)); console.log("peak", top.toFixed(2));

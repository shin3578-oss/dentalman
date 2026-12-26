// コンピューター：配球・打者の判断・キャッチャーのおすすめ
import { cellTarget, ZONE } from './pitch.js';
import { swingResult, WINDOW } from './swing.js';

const STRIKE_W = [2, 1.4, 2, 1.4, 0.6, 1.4, 2, 1.4, 2];
const pickW = (items, w, rng) => { const s = w.reduce((a, b) => a + b, 0); let r = rng.next() * s; for (let i = 0; i < items.length; i++) { r -= w[i]; if (r <= 0) return items[i]; } return items[items.length - 1]; };

export function cpuPitchChoice({ balls, strikes, pitcher, last = [] }, rng) {
  const types = ['straight', ...pitcher.pitches.map(p => p.type)];
  const tw = types.map((t, i) => (i === 0 ? 0.5 : 0.5 / (types.length - 1) * (0.6 + 0.15 * (pitcher.pitches[i - 1].lv))) * (last[0] === t && last[1] === t ? 0.2 : last[0] === t ? 0.6 : 1));
  if (types.length === 1) tw[0] = 1;
  const type = pickW(types, tw, rng);
  let ballP = 0.28;
  if (balls >= 3 && strikes < 2) ballP = 0.05;
  else if (strikes === 2 && balls < 3) ballP = 0.45;
  else if (balls === 0 && strikes === 0) ballP = 0.22;
  let cell;
  if (rng.next() < ballP) cell = pickW([9, 10, 11, 12, 13, 14, 15, 16], type === 'straight' ? [1, 1.2, 1, 1, 1.2, 1.2, 1.2, 1] : [0.4, 0.3, 0.4, 1, 1.4, 1.8, 1.4, 1], rng);
  else cell = pickW([0, 1, 2, 3, 4, 5, 6, 7, 8], STRIKE_W, rng);
  const accuracy = Math.min(1, 0.55 + pitcher.control / 100 * 0.35 + rng.normal(0.08));
  return { type, cell, target: cellTarget(cell), accuracy };
}

// キャッチャーのおすすめ（同じ考え方を、乱数を使わずに）
export function recommend({ balls, strikes, pitcher, last = [] }) {
  const types = ['straight', ...pitcher.pitches.map(p => p.type)];
  let type = types[0];
  if (strikes === 2 && types.length > 1) type = pitcher.pitches.slice().sort((a, b) => b.lv - a.lv)[0].type;
  else if (last[0] === 'straight' && types.length > 1) type = types[1];
  let cell = 6;
  if (balls >= 3) cell = 7; else if (strikes === 2) cell = 14; else if (last.length % 2) cell = 2;
  return { type, cell };
}

const LV = { easy: { disc: 0.55, aim: 1.3, time: 1.25 }, normal: { disc: 0.72, aim: 1.0, time: 1.0 }, hard: { disc: 0.84, aim: 0.82, time: 0.85 } };
export function cpuBatterSwing({ pitch, batter, level = 'normal', balls, strikes }, rng) {
  const L = LV[level] || LV.normal;
  const cx = (ZONE.x0 + ZONE.x1) / 2, cz = (ZONE.z0 + ZONE.z1) / 2;
  const off = Math.max(Math.abs(pitch.at.x - cx) / 0.22, Math.abs(pitch.at.z - cz) / 0.275);   // 1 で ゾーンのふち
  let p;
  if (pitch.strike) p = 0.58 + (strikes === 2 ? 0.2 : 0) + (off < 0.5 ? 0.12 : 0) - (balls === 3 && strikes < 2 ? 0.0 : 0);
  else p = (1 - L.disc) * Math.max(0, 1.6 - off) * (strikes === 2 ? 1.4 : 0.9);
  if (balls === 3 && strikes === 0) p *= 0.5;
  if (rng.next() >= p) return { swing: false };
  const meet = batter.meet;
  const sd = (0.10 - meet / 100 * 0.05) * L.aim;
  const brkMag = Math.hypot(pitch.brk ? pitch.brk.x : 0, pitch.brk ? pitch.brk.z : 0);
  const cursor = { x: pitch.at.x + rng.normal(sd + brkMag * 0.12), z: pitch.at.z + rng.normal(sd + brkMag * 0.15) };
  const sdT = (0.068 - meet / 100 * 0.026) * L.time * (1 + Math.max(0, pitch.speed - 36) / 30);
  const dt = rng.normal(sdT);
  const mode = batter.power > 70 && strikes < 2 && rng.next() < 0.2 ? 'power' : 'normal';
  return { swing: true, cursor, dt, mode };
}
export { WINDOW };

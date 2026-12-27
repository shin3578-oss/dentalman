// 打撃の当たり方：丸い枠（cursor）と球の位置、タイミングのずれ（dt：＋は遅い）から打球を決める
import { BALL_R } from './pitch.js';
import { has } from './ratings.js';
export const WINDOW = 0.11;
export const EV_BASE = 35, EV_POW = 6;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function batterNow(batter, sit = {}) {
  let meet = batter.meet, power = batter.power;
  if (sit.risp && has(batter, 'clutch')) { meet += 8; power += 6; }
  if (sit.strikes >= 2 && has(batter, 'stubborn')) meet += 10;
  if (sit.firstPitch && has(batter, 'firstpitch')) { meet += 6; power += 4; }
  return { meet: clamp(meet, 1, 110), power: clamp(power, 1, 110) };
}
export function cursorRadius(meet, mode, inZone, mul = 1) {
  return (0.06 + meet / 100 * 0.07) * (mode === 'power' ? 0.72 : 1) * (inZone ? 1 : 0.75) * mul;
}

export function swingResult({ pitch, cursor, dt, mode = 'normal', batter, radiusMul = 1, sit = {} }, rng) {
  const { meet, power } = batterNow(batter, sit);
  const R = cursorRadius(meet, mode, pitch.strike, radiusMul);
  const dx = pitch.at.x - cursor.x, dz = pitch.at.z - cursor.z;
  const d = Math.hypot(dx, dz);
  if (Math.abs(dt) > WINDOW || d > R + BALL_R) return { contact: false, R, d };
  const q = clamp(1 - d / (R + BALL_R), 0, 1);
  const tq = 1 - (dt / WINDOW) ** 2;
  // かすっただけはファウル
  if (q < 0.12 || tq < 0.12) return { contact: true, foul: true, ev: 15, la: rng.next() < 0.5 ? 70 : -20, spray: (rng.next() < 0.5 ? -1 : 1) * 60, quality: q, R };
  const h = batter.bats === 'L' ? -1 : 1;
  const powMul = mode === 'power' ? 1.10 + (has(batter, 'slugger') ? 0.05 : 0) : 1;
  let ev = (EV_BASE + power / 100 * EV_POW) * powMul * (0.65 + 0.35 * q) * (0.72 + 0.28 * tq) + 0.2 * pitch.speed;
  if (!pitch.strike) ev *= 0.85;
  if (pitch.rising) ev *= 0.95;
  const la = 12 + (dz / R) * 30 + (dt / WINDOW) * 10 + rng.normal(4);
  const spray = (dt / WINDOW) * 38 * h + (dx / R) * 8 * h + rng.normal(6);
  const foul = Math.abs(spray) > 45 || la > 80 || la < -35;
  // 打球の伸び（パワーで決まる。上がった打球にだけ効く）
  const carry = 0.55 + power / 100 * 0.9 + (mode === 'power' ? 0.12 : 0);
  return { contact: true, foul, ev, la, spray, carry, quality: q * tq, R };
}

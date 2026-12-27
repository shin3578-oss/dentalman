// 投球：球種・球速・変化・ずれ。座標は本塁上の平面（x＝キャッチャーから見て右が＋、z＝高さ・m）
import { has } from './ratings.js';
export const ZONE = { x0: -0.22, x1: 0.22, z0: 0.50, z1: 1.05 };
export const BALL_R = 0.037;
export const RELEASE_DIST = 17.0;   // リリースから本塁まで（m）
// 球を放す場所（横 x：1るい側が＋、高さ z）。右投げの右手は3るい側（捕手から見て左）。上手・横手・下手で高さと横が変わる
const ARM_REL = { over: { x: 0.45, z: 1.75 }, side: { x: 0.75, z: 1.35 }, under: { x: 0.55, z: 0.75 } };
export function releasePoint(pitcher) {
  const r = ARM_REL[pitcher.armStyle] || ARM_REL.over, hand = pitcher.throws === 'L' ? 1 : -1;
  return { x: r.x * hand, z: r.z };
}

// 変化の向き（右投げ・変化量5のとき・m）。左投げは x が逆
export const PITCH_DEF = {
  straight: { dx: 0.00, dz: 0.04, spd: 1.00 },
  slider: { dx: 0.24, dz: -0.06, spd: 0.89 },
  curve: { dx: 0.16, dz: -0.36, spd: 0.79 },
  fork: { dx: 0.02, dz: -0.40, spd: 0.87 },
  sinker: { dx: -0.20, dz: -0.24, spd: 0.86 },
  shoot: { dx: -0.22, dz: -0.06, spd: 0.94 },
  change: { dx: -0.08, dz: -0.18, spd: 0.81 },
};

// 17マス：0〜8＝ストライク（左上から）、9〜16＝はずす（まわり）
export function cellTarget(cell) {
  const cx = [-0.15, 0, 0.15], cz = [0.97, 0.775, 0.58];
  if (cell < 9) return { x: cx[cell % 3], z: cz[Math.floor(cell / 3)] };
  const ring = [[-0.36, 1.2], [0, 1.25], [0.36, 1.2], [0.38, 0.775], [0.36, 0.36], [0, 0.32], [-0.36, 0.36], [-0.38, 0.775]];
  const [x, z] = ring[cell - 9]; return { x, z };
}
export const isStrikeAt = (p) => p.x >= ZONE.x0 - BALL_R && p.x <= ZONE.x1 + BALL_R && p.z >= ZONE.z0 - BALL_R && p.z <= ZONE.z1 + BALL_R;

// ease: { spd, brk }（子どもが打つときの「やさしい」など）
export function makePitch({ pitcher, type = 'straight', target, accuracy = 0.8, fatigue = 0, ease = { spd: 1, brk: 1 }, situation = {} }, rng) {
  const def = PITCH_DEF[type] || PITCH_DEF.straight;
  const lvEntry = type === 'straight' ? { lv: 5 } : (pitcher.pitches.find(p => p.type === type) || { lv: 3 });
  let lv = lvEntry.lv + (type !== 'straight' && has(pitcher, 'sharp') ? 1 : 0);
  let control = pitcher.control + (has(pitcher, 'precise') ? 8 : 0)
    + (situation.risp && has(pitcher, 'pinch') ? 10 : 0) + (situation.inning === 1 && has(pitcher, 'starter') ? 10 : 0)
    + (situation.balls >= 2 && has(pitcher, 'calm') ? 10 : 0);
  control = Math.min(100, control);
  const sd = 0.03 + (1 - control / 100) * 0.09 + (1 - accuracy) * 0.06 + fatigue * 0.05;
  const at = { x: target.x + rng.normal(sd), z: target.z + rng.normal(sd) };
  const hand = pitcher.throws === 'L' ? -1 : 1;
  const k = (lv / 5) * ease.brk;
  const brk = { x: def.dx * k * hand, z: def.dz * k };
  const velo = pitcher.velo + (situation.risp && has(pitcher, 'pinch') ? 2 : 0);
  const speed = velo / 3.6 * def.spd * ease.spd * (1 - fatigue * 0.06);
  const time = RELEASE_DIST / (speed * 0.92);
  const rel = releasePoint(pitcher);
  const pathAt = (u) => ({
    x: rel.x + (at.x - brk.x - rel.x) * u + brk.x * u * u,
    y: RELEASE_DIST * (1 - u),
    z: rel.z + (at.z - brk.z - rel.z) * u + brk.z * u * u,
  });
  return { type, speed, kmh: Math.round(velo * def.spd * ease.spd * (1 - fatigue * 0.06)), time, at, brk, pathAt, strike: isStrikeAt(at), rising: type === 'straight' && has(pitcher, 'rising') };
}

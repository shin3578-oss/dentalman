// ばねのバット（右打者）。押してから本塁の真上（θ=0）を通るまでの時間は固定。
import { BALL_R } from './physics.js';
import { stepPitch } from './pitch.js';

const D2R = Math.PI / 180;
export const BAT = {
  pivot: { x: -40, y: 4 }, len: 62, thick: 3,
  th0: 110 * D2R,       // 構え：キャッチャー側を向く
  th1: -80 * D2R,       // 振り切り：ピッチャー側
  T: 0.18,              // 押してから θ=0 まで（秒）
  hold: 0.15, back: 0.3,
};
const T_END = BAT.T * Math.sqrt(1 - BAT.th1 / BAT.th0);

// ox：打者の立つ位置の左右のずれ（バッターボックスの中で左右に動ける。＋がホームベース寄り）
export const BOX = { min: -12, max: 12, step: 4 };
export function makeBat(ox = 0) { return { state: 'ready', t: 0, theta: BAT.th0, omega: 0, swung: false, ox }; }
export function resetBat(bat) { Object.assign(bat, makeBat(bat.ox || 0)); }
export const pivotX = (bat) => BAT.pivot.x + (bat.ox || 0);

export function swing(bat) {
  if (bat.state !== 'ready' || bat.swung) return false;
  bat.state = 'swing'; bat.t = 0; bat.swung = true; return true;
}

export function stepBat(bat, dt) {
  if (bat.state === 'ready') return;
  bat.t += dt; const t = bat.t;
  if (bat.state === 'swing') {
    if (t < T_END) { const u = t / BAT.T; bat.theta = BAT.th0 * (1 - u * u); bat.omega = 2 * BAT.th0 * u / BAT.T; }
    else { bat.state = 'follow'; bat.t = 0; bat.theta = BAT.th1; bat.omega = 0; }
  } else if (bat.state === 'follow') {
    if (t > BAT.hold) { bat.state = 'back'; bat.t = 0; }
  } else if (bat.state === 'back') {
    const u = Math.min(1, t / BAT.back);
    bat.theta = BAT.th1 + (BAT.th0 - BAT.th1) * u; bat.omega = 0;
    if (u >= 1) { bat.state = 'ready'; bat.theta = BAT.th0; } // swung は次の球まで残す
  }
}

export function batTip(bat) {
  return { x: pivotX(bat) + Math.cos(bat.theta) * BAT.len, y: BAT.pivot.y + Math.sin(bat.theta) * BAT.len };
}

const quality = (f) => (f >= 0.6 && f <= 0.9 ? 'sweet' : (f >= 0.35 && f <= 0.97 ? 'ok' : 'tip'));
const E = { sweet: 1.05, ok: 0.5, tip: 0.18 };
// 先っぽ・根もとの当たりはバットがしなって力が逃げる（打球全体を弱める）
const LOSS = { sweet: 1, ok: 1, tip: 0.5 };
// 打球の強さの調整（Task5 の打率測定で決める）
export const HIT = {
  power: 0.5,      // 打球の速さに掛ける（2026-12-26 打率測定で決定・調整記録.md）
  angleFall: 0.9,  // バットの角度が本塁の真上（θ=0）から外れるほど弱くなる度合い（0＝弱くならない）
  angleRef: 55,    // この角度（度）で最大に弱まる
  refSpeed: 420,   // 打球の計算に使う球の速さ
  zoneY0: -26,     // バットが球をとらえられるのは、球が本塁の上（この範囲）にあるときだけ
  zoneY1: 34,
};

// 投球とバットを一緒に細かく進め、当たったら打球の速度を返す
export function stepPlay(bat, p, dt, opts = {}) {
  const n = Math.max(1, Math.ceil(dt * 960)), h = dt / n;
  for (let i = 0; i < n; i++) {
    stepBat(bat, h);
    stepPitch(p, h, opts);
    if (p.done) return { hit: null };
    if (bat.state !== 'swing' || p.ball.gone) continue;
    const hit = collide(bat, p);
    if (hit) { p.hitDone = true; p.done = true; return { hit }; }
  }
  return { hit: null };
}

function collide(bat, p) {
  const b = p.ball, c = Math.cos(bat.theta), s = Math.sin(bat.theta);
  if (b.y < HIT.zoneY0 || b.y > HIT.zoneY1) return null;
  const PX = pivotX(bat);
  const rx = b.x - PX, ry = b.y - BAT.pivot.y;
  const d = Math.max(0, Math.min(BAT.len, rx * c + ry * s));
  const px = PX + c * d, py = BAT.pivot.y + s * d;
  const dx = b.x - px, dy = b.y - py, dist = Math.hypot(dx, dy);
  if (dist > BALL_R + BAT.thick || dist < 1e-9) return null;
  const nx = dx / dist, ny = dy / dist;
  const vbx = bat.omega * d * s, vby = -bat.omega * d * c;   // バットのその点の速さ
  // 球の速さが違っても打球の強さが変わらないよう、標準の速さ（HIT.refSpeed）の球として跳ね返す
  const bs = Math.hypot(b.vx, b.vy) || 1, k = HIT.refSpeed / bs;
  const rvx = b.vx * k - vbx, rvy = b.vy * k - vby, rn = rvx * nx + rvy * ny;
  if (rn >= 0) return null;
  const q = quality(d / BAT.len), e = E[q];
  let vx = vbx + rvx - (1 + e) * rn * nx, vy = vby + rvy - (1 + e) * rn * ny;
  const ang = Math.min(1, Math.abs(bat.theta) / (HIT.angleRef * D2R));
  const f = HIT.power * (1 - HIT.angleFall * ang * ang) * LOSS[q];
  vx *= f; vy *= f;
  const sp = Math.hypot(vx, vy);
  let vz = 0;
  const row = p.rowF;
  if (row < -1.5) { vz = sp * 0.9; vx *= 0.45; vy *= 0.45; }          // 高すぎる球はポップフライ
  else if (q === 'sweet') vz = row < -0.5 ? sp * 0.42 : (row < 0.5 ? sp * 0.18 : 0);
  else if (q === 'ok') vz = row < -0.5 ? sp * 0.2 : 0;
  if (row > 1.5) { vz = 0; vx *= 0.6; vy *= 0.6; }                    // 低すぎる球はぼてぼて
  return { vx, vy, vz, quality: q, x: b.x, y: b.y };
}

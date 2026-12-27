// 投球。投手の位置から本塁へ転がす。本塁の手前の「磁石の帯」で横に曲がる。
import { makeBall } from './physics.js';
import { BOARD } from './board.js';

export const PITCHES = {
  straight: { name: 'ストレート', speed: 1.0, mag: 0 },
  curve: { name: 'カーブ', speed: 0.86, mag: 1 },     // 右打者の外（+x）へ
  shoot: { name: 'シュート', speed: 0.9, mag: -1 },   // 右打者の内（-x）へ
  slow: { name: 'スロー', speed: 0.62, mag: 0 },
};
export const COL_W = 11;          // コース1つぶんの横幅
export const ZONE_HALF = 17;      // ストライクゾーンの半幅（球の半径込み）
export const SWEET_X = 6;         // バットの芯が本塁上を通る横位置
const REL = BOARD.pitcherRelease, BAND = BOARD.magnet, FLOOR = BOARD.magicFloor;
const END_Y = 45;

// relX：投手の立つ位置の左右のずれ（プレートの上で左右に動ける）
export function makePitch({ type = 'straight', col = 0, row = 0, speedBase = 420, breakAccel = 900, aimSd = 0, rng, assist = false, relX = 0 }) {
  const def = PITCHES[type];
  const vy = speedBase * def.speed;
  const targetX = col * COL_W + (aimSd > 0 ? rng.normal(aimSd) : 0);
  const rowF = row + (aimSd > 0 ? rng.normal(aimSd / COL_W) : 0);
  const a = def.mag * breakAccel;
  // 磁石で曲がるぶんを見越して、狙った所に届く向きで投げる
  const T = -REL.y / vy;
  const t1 = (BAND.y0 - REL.y) / vy, tb = (BAND.y1 - BAND.y0) / vy;
  const shift = 0.5 * a * tb * tb + a * tb * (T - t1 - tb);
  const x0 = REL.x + relX;
  const vx = (targetX - shift - x0) / T;
  return {
    type, col, row, rowF, targetX, accel: a, assist, speedBase, relX,
    Tstraight: -REL.y / speedBase,   // 同じ投手のストレートなら本塁まで何秒か（緩急の目安）
    ball: makeBall(x0, REL.y, vx, vy),
    t: 0, T, crossed: false, plateX: null, done: false, hitDone: false, vanished: false,
  };
}

export function stepPitch(p, dt, opts = {}) {
  if (p.done) return;
  const n = Math.max(1, Math.ceil(dt * 960)), h = dt / n, b = p.ball;
  for (let i = 0; i < n && !p.done; i++) {
    p.t += h;
    if (b.y > BAND.y0 && b.y < BAND.y1) b.vx += p.accel * h;
    if (p.assist && b.y > -60 && b.y < 0) {
      const sx = p.sweetX ?? SWEET_X;
      b.x += (sx - b.x) * Math.min(1, 14 * h); b.vx = 0;
    }
    b.x += b.vx * h; b.y += b.vy * h;
    // 高めの球は本塁の手前で少し浮いてくる（見た目と打球の角度）
    const hop = Math.max(0, -p.rowF) * 5;
    b.z = (b.y > -80 && b.y < 10) ? hop * Math.sin(Math.PI * (b.y + 80) / 90) : 0;
    if (opts.magicActive && !p.crossed && !b.gone &&
        b.x > FLOOR.x && b.x < FLOOR.x + FLOOR.w && b.y > FLOOR.y && b.y < FLOOR.y + FLOOR.h) {
      b.gone = true; p.vanished = true;
    }
    if (b.y >= 0 && p.plateX === null) {
      p.plateX = b.x;
      if (!b.gone) p.crossed = true;
    }
    if (b.y >= END_Y || (b.gone && b.y >= 0)) p.done = true;
  }
}

// 見送ったときのストライク判定（魔球は見送ればボール）
export function isStrikeZone(p) {
  if (p.vanished || p.plateX === null) return false;
  return Math.abs(p.plateX) <= ZONE_HALF && Math.abs(p.rowF) <= 1.5;
}

// 投げる前に盤に出す「ボールの通り道」。狙いのずれは入れない（ねらった通りの道）
export function pitchPath({ type = 'straight', col = 0, row = 0, speedBase = 420, breakAccel = 900, relX = 0 }) {
  const p = makePitch({ type, col, row, speedBase, breakAccel, aimSd: 0, relX });
  const pts = [{ x: p.ball.x, y: p.ball.y }];
  const dt = 1 / 120;
  for (let i = 0; i < 600 && p.ball.y < 0; i++) {
    stepPitch(p, dt);
    pts.push({ x: p.ball.x, y: Math.min(0, p.ball.y) });
  }
  if (p.plateX !== null) pts[pts.length - 1] = { x: p.plateX, y: 0 };
  return pts;
}

// 盤のレイアウトと打球の結果判定。本塁 (0,0)、センター方向が -y。
import { stepBall } from './physics.js';

export const FENCE = { cx: 0, cy: -300, rx: 300, ry: 440, h: 14 };
export const BASES_DIST = 240;   // これより奥へフェアで進めば、そのあとライン外で止まってもヒット

const fenceY = (x) => FENCE.cy - FENCE.ry * Math.sqrt(Math.max(0, 1 - (x / FENCE.rx) ** 2));
function fencePoint(t) { // t: 0=レフト線の端 … 1=ライト線の端
  const a = Math.PI + t * Math.PI;
  return { x: FENCE.cx + FENCE.rx * Math.cos(a), y: FENCE.cy + FENCE.ry * Math.sin(a) };
}

// 外野手の穴：外野は下り坂で球が速いので、内野の穴より大きく・速い球でも落ちるようにする（2026-12-27 院長「後ろの守備の穴に全然入らない」）
const OUTFIELD = new Set(['LF', 'CF', 'RF']);
export const OF_HOLE = { holeR: 21, fall: 750, basin: 52, pull: 700 };
export const BUMPS = { bounceJitter: 0.22, rough: [150, 330], roughJitter: 0.14 };   // 不規則バウンドの強さ（ラジアン）と、向きが変わる芝の境目

function buildBoard() {
  const fielders = [
    { pos: 'P', x: 0, y: -160 },
    { pos: '1B', x: 140, y: -190 },
    { pos: '2B', x: 70, y: -300 },
    { pos: 'SS', x: -70, y: -300 },
    { pos: '3B', x: -140, y: -190 },
    { pos: 'LF', x: -175, y: -470 },
    { pos: 'CF', x: 0, y: -545 },
    { pos: 'RF', x: 175, y: -470 },
  ].map(f => ({ ...f, id: 'f_' + f.pos, holeR: 15, ...(OUTFIELD.has(f.pos) ? OF_HOLE : {}) }));
  // フェンスぞいのポケット（レフト線→ライト線）。すき間なく並ぶ。w は幅の比
  const pockets = [
    ['2B', 0.6], ['OUT', 1.4], ['1B', 0.7], ['OUT', 1.4], ['3B', 0.4], ['OUT', 1.4], ['HR', 0.3],
    ['OUT', 1.4], ['3B', 0.4], ['OUT', 1.4], ['1B', 0.7], ['OUT', 1.4], ['2B', 0.6],
  ];
  const tot = pockets.reduce((a, p) => a + p[1], 0);
  let acc = 0;
  const fencePockets = pockets.map(([kind, w], i) => {
    const t0 = acc / tot; acc += w; const t1 = acc / tot;
    return { id: 'p' + i, kind, t0, t1, mid: fencePoint((t0 + t1) / 2) };
  });
  return {
    width: 600, top: -800, bottom: 60,
    fielders, fencePockets,
    plate: { x: 0, y: 0, w: 30 },
    pitcherRelease: { x: 0, y: -195 },
    magicFloor: { x: -30, y: -48, w: 60, h: 22 },
    magnet: { y0: -80, y1: -25 },
  };
}
export const BOARD = buildBoard();

export function makeWorld(board) {
  const segs = [];
  const N = 28;
  let prev = fencePoint(0);
  for (let i = 1; i <= N; i++) {
    const p = fencePoint(i / N);
    segs.push({ a: prev, b: p, e: 0.45, id: 'fence', h: FENCE.h });
    prev = p;
  }
  const L = -board.width / 2, R = board.width / 2;
  const wall = (a, b, id) => segs.push({ a, b, e: 0.5, id });
  wall({ x: L, y: -300 }, { x: L, y: board.bottom }, 'wallL');
  wall({ x: R, y: -300 }, { x: R, y: board.bottom }, 'wallR');
  wall({ x: L, y: board.bottom }, { x: R, y: board.bottom }, 'wallB');
  wall({ x: L, y: board.top }, { x: R, y: board.top }, 'wallT');
  wall({ x: L, y: board.top }, { x: L, y: -300 }, 'standL');
  wall({ x: R, y: board.top }, { x: R, y: -300 }, 'standR');
  const holes = [], kindOf = {}, circles = [];
  for (const f of board.fielders) {
    holes.push({ x: f.x, y: f.y, r: f.holeR, id: f.id, basin: f.basin || 34, fall: f.fall, pull: f.pull });
    kindOf[f.id] = 'OUT';
    // 人形は本物の野球盤と同じく平らな絵なので、当たり判定は持たない
  }
  for (const p of board.fencePockets) kindOf[p.id] = p.kind;
  return { segs, circles, holes, kindOf, ...BUMPS, rollDecel: 300, gravity: 1800, accel: tiltAt, rollDecelAt: (x, y) => (Math.hypot(x, y) > TILT.d0 ? TILT.outfieldDecel : 300), pocketAt: (x, y) => pocketAt(board, x, y) };
}

// 楕円の中での深さ（0＝中心、1＝フェンス）と、レフト線→ライト線の位置 t
export function fenceCoord(x, y) {
  const u = (x - FENCE.cx) / FENCE.rx, v = (y - FENCE.cy) / FENCE.ry;
  return { q: Math.hypot(u, v), t: (Math.atan2(v, u) + Math.PI) / Math.PI, u, v };
}
export const TILT = { d0: 320, d1: 400, acc: 200, outfieldDecel: 110 };
// 外野（本塁から d0 より奥）はフェンスへ向かって下り坂
export function tiltAt(x, y) {
  const dh = Math.hypot(x, y);
  if (dh < TILT.d0) return null;
  const c = fenceCoord(x, y);
  if (y < FENCE.cy && c.q > 1.05) return null;
  const k = (0.65 + 0.35 * Math.min(1, (dh - TILT.d0) / (TILT.d1 - TILT.d0))) * TILT.acc;  // いつも転がり抵抗より強く
  let nx, ny;
  if (y < FENCE.cy) { nx = c.u / FENCE.rx; ny = c.v / FENCE.ry; } else { nx = x; ny = y; }
  const d = Math.hypot(nx, ny) || 1;
  return { x: nx / d * k, y: ny / d * k };
}
export function pocketAt(board, x, y) {
  if (y > FENCE.cy) return null;
  const c = fenceCoord(x, y);
  if (c.q < 0.955 || c.q > 1.02) return null;
  for (const p of board.fencePockets) if (c.t >= p.t0 && c.t < p.t1) return p.id;
  return null;
}

export const isFair = (x, y) => -y >= Math.abs(x) && y < 8;
export const beyondFence = (x, y) => y < FENCE.cy && y < fenceY(Math.max(-FENCE.rx, Math.min(FENCE.rx, x)));

// 打球を1コマずつ見て結果を決める。結果が出たら {result, how} を返す
export function makeJudge(world) {
  const st = { passed: false, time: 0, landed: false };
  return {
    st,
    update(ball, events, dt) {
      st.time += dt;
      const fair = isFair(ball.x, ball.y);
      const dist = Math.hypot(ball.x, ball.y);
      if (fair && dist > BASES_DIST) st.passed = true;
      if (beyondFence(ball.x, ball.y)) {
        return ball.bounced ? { result: '2B', how: 'bounce-over' } : { result: 'HR', how: 'over-fence' };
      }
      for (const e of events) {
        if (e.type === 'land' && !st.landed) {
          st.landed = true;
          if (!fair && !st.passed) return { result: 'FOUL', how: 'fly-foul' };
        }
      }
      // ベースより奥でライン際を抜け、ファウル側の外野の隅へ入った＝二塁打
      if (st.passed && !fair && dist > TILT.d0) return { result: '2B', how: 'corner' };
      if (ball.inHole) {
        const k = world.kindOf[ball.inHole];
        return { result: k, how: 'hole:' + ball.inHole };
      }
      if (ball.z === 0 && !st.passed && !fair && (dist < BASES_DIST || ball.y > 8)) {
        return { result: 'FOUL', how: 'roll-foul' };
      }
      if (ball.stopped) {
        if (fair || st.passed) return { result: '1B', how: 'stop-fair' };
        return { result: 'FOUL', how: 'stop-foul' };
      }
      if (st.time >= 12) return { result: (fair || st.passed) ? '1B' : 'FOUL', how: 'timeout' };
      return null;
    },
  };
}

export function resolveBattedBall(ball, world, opts = {}) {
  const dt = opts.dt || 1 / 120;
  const judge = makeJudge(world);
  for (;;) {
    const ev = stepBall(ball, world, dt);
    const r = judge.update(ball, ev, dt);
    if (r) return { ...r, time: judge.st.time, x: ball.x, y: ball.y };
  }
}

// 盤の物理。盤を真上から見た平面 (x,y) と高さ z。本塁 (0,0)、センター方向が -y。
export const BALL_R = 7;
const STOP_SPEED = 8;
export const PHYS = {
  holeFall: 260,   // これより遅いと穴に落ちる
  holePull: 200,   // 縁の近くで中心へ引く加速
  basinPull: 300,  // 穴のまわりのくぼみの引き
  pocketFall: 420, // フェンスぞいのポケットに落ちる速さ
};
const AIR_DRAG = 0.15;         // 空中の減速（1秒あたりの割合）
const MAX_SUB = 1 / 960;

// 位置で決まる -1〜1 の値（盤のでこぼこ。乱数ではないので同じ打球なら同じ結果）
export function bumpAngle(x, y) {
  const v = Math.sin(Math.floor(x / 9) * 12.9898 + Math.floor(y / 9) * 78.233) * 43758.5453;
  return (v - Math.floor(v)) * 2 - 1;
}
function turn(b, rad) {
  if (!rad) return;
  const c = Math.cos(rad), s = Math.sin(rad), vx = b.vx;
  b.vx = vx * c - b.vy * s; b.vy = vx * s + b.vy * c;
}

export function makeBall(x, y, vx, vy, z = 0, vz = 0) {
  return { x, y, z, vx, vy, vz, stopped: false, inHole: null, gone: false, bounced: false, t: 0 };
}

// 1コマ進める。速さに応じて細かく分け、壁を飛び越さない
export function stepBall(ball, world, dt) {
  const events = [];
  if (ball.stopped || ball.inHole || ball.gone) return events;
  const sp = Math.hypot(ball.vx, ball.vy, ball.vz);
  const n = Math.max(Math.ceil(dt / MAX_SUB), Math.ceil(sp * dt / (BALL_R * 0.5)));
  const h = dt / n;
  for (let i = 0; i < n; i++) {
    subStep(ball, world, h, events);
    if (ball.stopped || ball.inHole || ball.gone) break;
  }
  return events;
}

function subStep(b, w, h, events) {
  b.t += h;
  const air = b.z > 0 || b.vz > 0;
  if (air) {
    b.vz -= w.gravity * h;
    b.z += b.vz * h;
    const k = 1 - AIR_DRAG * h;
    b.vx *= k; b.vy *= k;
    if (b.z <= 0) {
      b.z = 0;
      const impact = -b.vz;
      if (impact > 60) {
        events.push({ type: 'land', id: null, speed: impact });
        b.bounced = true;
        b.vz = impact * 0.45;
        const f = 0.82; b.vx *= f; b.vy *= f;   // 着地で少し勢いを失う
        turn(b, bumpAngle(b.x, b.y) * (w.bounceJitter || 0));   // 盤のでこぼこで向きが少し変わる
        if (b.vz < 60) b.vz = 0;
      } else { b.vz = 0; if (impact > 0) b.bounced = true; }
    }
  } else {
    // 盤の傾き（外野はフェンスへ向かって下っている）
    let tilted = false;
    if (w.accel) {
      const a = w.accel(b.x, b.y);
      if (a) { b.vx += a.x * h; b.vy += a.y * h; tilted = a.x !== 0 || a.y !== 0; }
    }
    const s = Math.hypot(b.vx, b.vy);
    if (s < STOP_SPEED && !tilted) { b.vx = 0; b.vy = 0; b.stopped = true; events.push({ type: 'stop', id: null, speed: 0 }); return; }
    if (w.rough) {
      const r0 = Math.hypot(b.x, b.y), r1 = Math.hypot(b.x + b.vx * h, b.y + b.vy * h);
      for (const R of w.rough) if (r0 < R && r1 >= R) turn(b, bumpAngle(b.x + R, b.y) * w.roughJitter);
    }
    const rd = w.rollDecelAt ? w.rollDecelAt(b.x, b.y) : w.rollDecel;
    const ns = Math.max(0, s - rd * h);
    b.vx *= ns / s; b.vy *= ns / s;
    // 穴：縁の近くは中心へ引き、ゆっくりなら落ちる
    for (const o of w.holes) {
      const dx = o.x - b.x, dy = o.y - b.y, d = Math.hypot(dx, dy);
      if (d < o.r + BALL_R && d > 0.001) {
        const sp = Math.hypot(b.vx, b.vy);
        if (d < o.r - BALL_R * 0.3 && sp < (o.fall || PHYS.holeFall)) {
          b.inHole = o.id; b.x = o.x; b.y = o.y; b.vx = b.vy = 0;
          events.push({ type: 'hole', id: o.id, speed: sp });
          return;
        }
        b.vx += dx / d * PHYS.holePull * h; b.vy += dy / d * PHYS.holePull * h;
      }
      // 穴のまわりの浅いくぼみ：ゆっくりの球を穴へ寄せる
      if (o.basin && d < o.r + o.basin && d > 0.001) {
        const sp = Math.hypot(b.vx, b.vy);
        if (sp < (o.fall || PHYS.holeFall)) { const k = (o.pull || PHYS.basinPull) * h; b.vx += dx / d * k; b.vy += dy / d * k; }
      }
    }
    // フェンスぞいのポケット
    if (w.pocketAt) {
      const sp = Math.hypot(b.vx, b.vy);
      const id = sp < PHYS.pocketFall ? w.pocketAt(b.x, b.y) : null;
      if (id) { b.inHole = id; b.vx = b.vy = 0; events.push({ type: 'hole', id, speed: sp }); return; }
    }
  }
  b.x += b.vx * h; b.y += b.vy * h;
  // 線分（壁・フェンス）
  for (const s of w.segs) {
    if (s.h !== undefined && b.z > s.h) continue;
    const ax = s.b.x - s.a.x, ay = s.b.y - s.a.y, L2 = ax * ax + ay * ay;
    let t = ((b.x - s.a.x) * ax + (b.y - s.a.y) * ay) / L2;
    t = Math.max(0, Math.min(1, t));
    const px = s.a.x + ax * t, py = s.a.y + ay * t;
    const dx = b.x - px, dy = b.y - py, d = Math.hypot(dx, dy);
    if (d < BALL_R && d > 1e-9) {
      const nx = dx / d, ny = dy / d;
      b.x = px + nx * BALL_R; b.y = py + ny * BALL_R;
      const vn = b.vx * nx + b.vy * ny;
      if (vn < 0) {
        b.vx -= (1 + s.e) * vn * nx; b.vy -= (1 + s.e) * vn * ny;
        events.push({ type: 'wall', id: s.id, speed: -vn });
      }
    }
  }
  // 円（野手・柱）
  for (const c of w.circles) {
    if (c.h !== undefined && b.z > c.h) continue;
    const dx = b.x - c.x, dy = b.y - c.y, d = Math.hypot(dx, dy), R = c.r + BALL_R;
    if (d < R && d > 1e-9) {
      const nx = dx / d, ny = dy / d;
      b.x = c.x + nx * R; b.y = c.y + ny * R;
      const vn = b.vx * nx + b.vy * ny;
      if (vn < 0) {
        b.vx -= (1 + c.e) * vn * nx; b.vy -= (1 + c.e) * vn * ny;
        events.push({ type: 'fielder', id: c.id, speed: -vn });
      }
    }
  }
}

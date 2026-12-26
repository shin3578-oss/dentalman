// 打球の飛び方：重力・空気抵抗・跳ねる・転がる・フェンス。1/120 秒きざみで計算し、1/60 秒ごとの点を返す
import { fenceDist, FENCE_H, isFairAngle } from './field.js';
export const DRAG_K = 0.0036;
export const TUNE = { bounceH: 0.84, bounceV: 0.32, rollDec: 3.2, lift: 0.0020 };
const G = 9.8, DT = 1 / 120;

export function flyBall({ ev, la, spray, carry = 1 }) {
  const r = la * Math.PI / 180, s = spray * Math.PI / 180;
  let x = 0, y = 0.6, z = 0.9;
  let vx = Math.sin(s) * Math.cos(r) * ev, vy = Math.cos(s) * Math.cos(r) * ev, vz = Math.sin(r) * ev;
  const foul = !isFairAngle(spray);
  // 上がった打球は逆回転で浮く（ゴロ・低いライナーには付けない）
  const lift = la > 8 ? TUNE.lift * carry * Math.min(1, (la - 8) / 12) : 0;
  const pts = [{ t: 0, x, y, z }];
  let t = 0, land = null, hr = false, rolling = false, hitWall = false, step = 0, bounces = 0;
  while (t < 14) {
    t += DT; step++;
    if (!rolling) {
      const v = Math.hypot(vx, vy, vz);
      vx += -DRAG_K * v * vx * DT; vy += -DRAG_K * v * vy * DT; vz += (-G - DRAG_K * v * vz + (bounces ? 0 : lift * v * v)) * DT;
      x += vx * DT; y += vy * DT; z += vz * DT;
      if (z <= 0 && vz < 0) {
        z = 0; bounces++;
        if (!land) land = { t, x, y };
        if (Math.abs(vz) < 2.0) { rolling = true; vz = 0; }
        else { vz = -vz * TUNE.bounceV; vx *= TUNE.bounceH; vy *= TUNE.bounceH; }
      }
    } else {
      const v = Math.hypot(vx, vy);
      if (v < 0.3) { pts.push({ t, x, y, z: 0 }); break; }
      const nv = Math.max(0, v - TUNE.rollDec * DT); vx *= nv / v; vy *= nv / v;
      x += vx * DT; y += vy * DT;
    }
    // フェンス（フェアの打球だけ）
    if (!foul && y > 0) {
      const d = Math.hypot(x, y), fd = fenceDist(Math.atan2(x, y) * 180 / Math.PI);
      if (d >= fd) {
        if (!land && z > FENCE_H) { hr = true; pts.push({ t, x, y, z }); land = { t, x, y }; break; }
        if (!hitWall || d > fd + 0.2) {
          hitWall = true;
          const ux = x / d, uy = y / d, vr = vx * ux + vy * uy;
          if (vr > 0) { vx -= 1.4 * vr * ux; vy -= 1.4 * vr * uy; }
          x = ux * (fd - 0.3); y = uy * (fd - 0.3);
          if (!land) land = { t, x, y, wall: true };
        }
      }
    }
    if (foul && t > 3.5) break;
    if (step % 2 === 0) pts.push({ t, x, y, z });
  }
  if (!land) land = { t, x, y };
  return { pts, land, hr, foul, end: pts[pts.length - 1].t };
}

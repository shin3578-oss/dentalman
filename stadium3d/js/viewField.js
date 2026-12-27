// 球場の視点：打ったあと、本塁のうしろ斜め上から球場全体を見る。打球・野手・走者が動く
import { drawBannerFast } from './banner.js';
import { drawPlayer } from './chara.js';
import { fenceDist } from './field.js';

export function fieldProj(W, H) {
  const a = Math.min(H * 0.0128, W * 0.0062);
  const b = Math.min(a * 1.45, W * 0.0105);
  const cx = W / 2, baseY = H * 0.93;
  const pf = (y) => 1 / (1 + y / 150);
  const P = (x, y, z = 0) => { const p = pf(y); return { X: cx + x * b * p, Y: baseY - y * a * p - z * a * p * 0.95, k: a * p }; };
  return { P };
}
const hash = (i) => { const s = Math.sin(i * 91.7) * 43758.5453; return s - Math.floor(s); };

// 動きのキーから、時刻 t の位置を出す
export function sampleKeys(keys, t) {
  if (!keys.length) return null;
  if (t <= keys[0].t) return { ...keys[0], moving: false };
  for (let i = 1; i < keys.length; i++) {
    const a = keys[i - 1], b = keys[i];
    if (t <= b.t) { const u = (t - a.t) / Math.max(1e-6, b.t - a.t); return { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u, z: (a.z || 0) + ((b.z || 0) - (a.z || 0)) * u, moving: Math.hypot(b.x - a.x, b.y - a.y) > 0.1, dir: Math.sign(b.x - a.x) || 1, out: false }; }
  }
  const k = keys[keys.length - 1]; return { ...k, moving: false };
}

export function drawField(ctx, W, H, s) {
  const { P } = fieldProj(W, H);
  ctx.fillStyle = '#378a44'; ctx.fillRect(0, 0, W, H);
  // 客席（フェンスのうしろ）
  const fence = []; for (let i = 0; i <= 60; i++) { const ang = -45 + i * 1.5; const r = fenceDist(ang); const rad = ang * Math.PI / 180; fence.push([Math.sin(rad) * r, Math.cos(rad) * r]); }
  ctx.fillStyle = '#3a4560'; ctx.beginPath();
  fence.forEach((p, i) => { const q = P(p[0] * 1.25, p[1] * 1.25, 0); i ? ctx.lineTo(q.X, q.Y) : ctx.moveTo(q.X, q.Y); });
  for (let i = fence.length - 1; i >= 0; i--) { const q = P(fence[i][0], fence[i][1], 3); ctx.lineTo(q.X, q.Y); }
  ctx.closePath(); ctx.fill();
  // 客席より上は空
  ctx.fillStyle = s.night ? '#132447' : '#8fd0f7'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(W, 0);
  { const e = P(fence[fence.length - 1][0] * 1.25, fence[fence.length - 1][1] * 1.25); ctx.lineTo(W, e.Y); }
  for (let i = fence.length - 1; i >= 0; i--) { const q = P(fence[i][0] * 1.25, fence[i][1] * 1.25); ctx.lineTo(q.X, q.Y); }
  { const e = P(fence[0][0] * 1.25, fence[0][1] * 1.25); ctx.lineTo(0, e.Y); }
  ctx.closePath(); ctx.fill();
  for (let i = 0; i < 300; i++) { const k = Math.floor(hash(i) * fence.length); const f = 1.02 + hash(i + 7) * 0.2; const q = P(fence[k][0] * f, fence[k][1] * f, 3 + hash(i + 3) * 4); ctx.fillStyle = ['#e9e3d6', '#f2b36b', '#9fc3ef', '#e98b8b'][i % 4]; ctx.fillRect(q.X, q.Y, 2, 2); }
  // 芝
  ctx.fillStyle = '#3f9a4b'; ctx.beginPath(); { const o = P(0, 0); ctx.moveTo(o.X, o.Y); } fence.forEach(p => { const q = P(p[0], p[1]); ctx.lineTo(q.X, q.Y); }); ctx.closePath(); ctx.fill();
  // フェンスの うしろに 両チームの旗印
  if (s.flagTeams) [-38, -19, 0, 19, 38].forEach((ang, i) => {
    const rad = ang * Math.PI / 180, rr0 = fenceDist(ang) + 4, x = Math.sin(rad) * rr0, y = Math.cos(rad) * rr0;
    const lo = P(x, y, 3), hi = P(x, y, 10), h = lo.Y - hi.Y;
    if (h > 3) drawBannerFast(ctx, lo.X, hi.Y, h * 0.56, h, s.flagTeams[i % 2], (s.time || 0) * 2.2 + i);
  });
  // 外野のフェンス（高さ3m）
  ctx.fillStyle = '#1f6b46'; ctx.beginPath(); fence.forEach((p, i) => { const q = P(p[0], p[1], 3); i ? ctx.lineTo(q.X, q.Y) : ctx.moveTo(q.X, q.Y); }); for (let i = fence.length - 1; i >= 0; i--) { const q = P(fence[i][0], fence[i][1], 0); ctx.lineTo(q.X, q.Y); } ctx.closePath(); ctx.fill();
  // 内野
  ctx.save(); ctx.beginPath(); { const o = P(0, 0), r1 = P(80, 80), l1 = P(-80, 80); ctx.moveTo(o.X, o.Y); ctx.lineTo(r1.X, r1.Y); ctx.lineTo(l1.X, l1.Y); } ctx.closePath(); ctx.clip();
  fillPoly(ctx, P, '#c9935c', arc(0, 18.4, 29, 0, 360, 48)); ctx.restore();
  fillPoly(ctx, P, '#c9935c', arc(0, -0.3, 4.5, 0, 360, 24));
  fillPoly(ctx, P, '#47a352', [[0, 1.5], [17.4, 19.4], [0, 37.2], [-17.4, 19.4]]);
  fillPoly(ctx, P, '#c9935c', arc(0, 18.44, 2.8, 0, 360, 20));
  // ファウルライン
  const L1 = P(67.2, 67.2), L2 = P(-67.2, 67.2), O = P(0, 0);
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(L1.X, L1.Y); ctx.lineTo(O.X, O.Y); ctx.lineTo(L2.X, L2.Y); ctx.stroke();
  for (const [x, y] of [[19.4, 19.4], [0, 38.8], [-19.4, 19.4], [0, 0]]) fillPoly(ctx, P, '#fff', [[x - 0.6, y], [x, y + 0.6], [x + 0.6, y], [x, y - 0.6]]);

  // 動くもの（奥から順に描く）
  const t = s.t || 0;
  const items = [];
  for (const a of (s.timeline ? s.timeline.actors : [])) {
    if (a.kind === 'ball') continue;
    const p = sampleKeys(a.keys, t); if (!p) continue;
    if (a.kind === 'runner' && a.keys[a.keys.length - 1].out && t >= a.keys[a.keys.length - 1].t + 0.8) continue;
    items.push({ a, p });
  }
  const ball = currentBall(s.timeline, t);
  items.sort((u, v) => v.p.y - u.p.y);
  for (const { a, p } of items) {
    const q = P(p.x, p.y); const h = Math.max(H * 0.045, Math.min(H * 0.13, 2.4 * q.k * (s.big || 2.6)));
    const pl = s.players ? s.players(a.id) : null;
    const fld = a.kind === 'fielder';
    drawPlayer(ctx, q.X, q.Y, h, { uni: fld ? s.fldColor : s.batColor, look: pl ? pl.look : undefined, trim: fld ? s.fldTrim : s.batTrim, pose: p.moving ? 'run' : (fld ? 'ready' : 'stand'), t: t * 2.2, face: p.dir || 1, front: true, glove: fld });
  }
  if (ball) {
    const g = P(ball.x, ball.y, 0), q = P(ball.x, ball.y, ball.z || 0);
    ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(g.X, g.Y, Math.max(2, 0.25 * g.k * 2), Math.max(1, 0.1 * g.k * 2), 0, 0, Math.PI * 2); ctx.fill();
    const r = Math.max(3, 0.22 * q.k * 2.2 * (1 + (ball.z || 0) / 40));
    ctx.fillStyle = '#fff'; ctx.strokeStyle = '#333'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(q.X, q.Y, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }
}
// 球は1本目の打球のあと、送球（次の ball 役）へ受けつぐ
export function currentBall(tl, t) {
  if (!tl) return null;
  const balls = tl.actors.filter(a => a.kind === 'ball' && a.keys.length);
  let cur = null;
  for (const b of balls) if (t >= b.keys[0].t - 1e-6) cur = b;
  if (!cur) cur = balls[0];
  return cur ? sampleKeys(cur.keys, t) : null;
}
function arc(cx, cy, r, a0, a1, n) { const p = []; for (let i = 0; i < n; i++) { const t = (a0 + (a1 - a0) * i / n) * Math.PI / 180; p.push([cx + Math.cos(t) * r, cy + Math.sin(t) * r]); } return p; }
function fillPoly(ctx, P, col, pts) { ctx.fillStyle = col; ctx.beginPath(); pts.forEach((p, i) => { const q = P(p[0], p[1]); i ? ctx.lineTo(q.X, q.Y) : ctx.moveTo(q.X, q.Y); }); ctx.closePath(); ctx.fill(); }

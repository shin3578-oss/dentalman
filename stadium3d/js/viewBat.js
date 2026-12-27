// 打席の視点：キャッチャーのうしろから投手を見る。投げる番もこの視点でコースを選ぶ
import { drawBannerFast } from './banner.js';
import { drawPlayer, rr } from './chara.js';
import { ZONE, cellTarget, BALL_R } from './pitch.js';

export const CAM = { back: 3.3, z: 1.25 };
// 画面と球場をつなぐ計算。x＝キャッチャーから見て右が＋、d＝本塁から投手へ（m）、z＝高さ
export function batProj(W, H) {
  const f = Math.min(H * 1.6, W * 0.9);
  const cx = W / 2, Y0 = H * 0.30;
  const P = (x, d, z) => { const k = f / Math.max(0.3, d + CAM.back); return { X: cx + x * k, Y: Y0 + (CAM.z - z) * k, k }; };
  // 画面の点 → 本塁の上の位置（d=0）
  const toPlate = (X, Y) => { const k = f / CAM.back; return { x: (X - cx) / k, z: CAM.z - (Y - Y0) / k }; };
  return { P, toPlate, f, cx, Y0 };
}

// 星や客席の粒は位置だけで決まる（乱数を使わない）
const hash = (i) => { const s = Math.sin(i * 127.1) * 43758.5453; return s - Math.floor(s); };

export function drawBat(ctx, W, H, s) {
  const { P, Y0 } = batProj(W, H);
  // 空と客席
  const sky = ctx.createLinearGradient(0, 0, 0, Y0);
  sky.addColorStop(0, s.night ? '#0d1b3a' : '#5fb2f0'); sky.addColorStop(1, s.night ? '#2a3f6e' : '#bfe3fb');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, Y0);
  const standTop = Y0 - H * 0.16;
  ctx.fillStyle = '#3a4560'; ctx.fillRect(0, standTop, W, Y0 - standTop);
  for (let i = 0; i < 260; i++) {
    const x = hash(i) * W, y = standTop + 4 + hash(i + 999) * (Y0 - standTop - 14);
    ctx.fillStyle = ['#e9e3d6', '#f2b36b', '#9fc3ef', '#e98b8b', '#f4e08a'][i % 5];
    ctx.fillRect(x, y, 3, 3);
  }
  // 外野のフェンス
  ctx.fillStyle = '#1f6b46'; ctx.fillRect(0, Y0 - H * 0.03, W, H * 0.03);
  ctx.fillStyle = '#f1d24a'; ctx.fillRect(0, Y0 - H * 0.031, W, 2);
  // フェンスの上に 両チームの旗印
  if (s.flagTeams) {
    const fh = H * 0.075, fw = fh * 0.56;
    for (let i = 0; i < 6; i++) drawBannerFast(ctx, W * (0.06 + i * 0.172), Y0 - H * 0.031 - fh * 1.02, fw, fh, s.flagTeams[i % 2], (s.time || 0) * 2.2 + i);
  }
  // 芝（奥ほど細い刈りあとのしま）
  ctx.fillStyle = '#3f9a4b'; ctx.fillRect(0, Y0, W, H - Y0);
  for (let d = 4; d < 130; d *= 1.32) {
    const a = P(0, d, 0).Y, b = P(0, d * 1.15, 0).Y;
    ctx.fillStyle = 'rgba(255,255,255,0.05)'; ctx.fillRect(0, b, W, a - b);
  }
  // 内野の土
  ctx.save(); ctx.beginPath(); { const o = P(0, 0, 0), r1 = P(90, 90, 0), l1 = P(-90, 90, 0); ctx.moveTo(o.X, o.Y); ctx.lineTo(r1.X, r1.Y); ctx.lineTo(l1.X, l1.Y); } ctx.closePath(); ctx.clip();
  poly(ctx, '#c9935c', circle(0, 18.4, 28.5, 48), P); ctx.restore();
  poly(ctx, '#47a352', [[0, 1.2], [17.6, 19.4], [0, 37.2], [-17.6, 19.4]], P);
  poly(ctx, '#c9935c', circle(0, 18.44, 2.8, 24), P, 0.25);
  poly(ctx, '#c9935c', circle(0, -0.5, 4.2, 24).filter(p => p[1] > -2.6), P);
  // ファウルライン
  line(ctx, P(0, 0, 0), P(90, 90, 0), '#fff', 2); line(ctx, P(0, 0, 0), P(-90, 90, 0), '#fff', 2);
  // 塁
  for (const [bx, bd] of [[19.4, 19.4], [0, 38.8], [-19.4, 19.4]]) poly(ctx, '#fff', [[bx - 0.3, bd - 0.3], [bx + 0.3, bd - 0.3], [bx + 0.3, bd + 0.3], [bx - 0.3, bd + 0.3]], P);
  // バッターボックスと本塁
  for (const sx of [-1, 1]) { const q = [[0.33 * sx, -0.9], [1.55 * sx, -0.9], [1.55 * sx, 0.9], [0.33 * sx, 0.9]]; ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 2; ctx.beginPath(); q.forEach((p, i) => { const r = P(p[0], p[1], 0); i ? ctx.lineTo(r.X, r.Y) : ctx.moveTo(r.X, r.Y); }); ctx.closePath(); ctx.stroke(); }
  poly(ctx, '#fff', [[-0.22, 0.2], [0.22, 0.2], [0.22, 0], [0, -0.22], [-0.22, 0]], P);

  // 投手（マウンドの上）
  const pit = s.pitcher || {};
  const mp = P(0.15 * (pit.throws === 'L' ? 1 : -1), 18.6, 0.25);
  const ph = 1.9 * mp.k;
  drawPlayer(ctx, mp.X, mp.Y, ph, { uni: s.fldColor, look: pit.look, trim: s.fldTrim, pose: 'pitch', t: s.windupT || 0, face: pit.throws === 'L' ? 1 : -1, front: true, glove: true });

  drawZoneCells(ctx, P, s);

  // 球（影つき）。u＝0〜1 で投手の手から本塁へ。1 をこえたらキャッチャーへ
  const drawBall = () => {
    if (!s.pitch || s.ballU == null) return;
    const u = s.ballU;
    let q = s.pitch.pathAt(Math.min(u, 1));
    if (u > 1) q = { x: q.x, y: -(u - 1) * 18, z: q.z };
    const p = P(q.x, q.y, q.z), g = P(q.x, q.y, 0);
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.ellipse(g.X, g.Y, Math.max(1.5, BALL_R * g.k), Math.max(0.8, BALL_R * g.k * 0.35), 0, 0, Math.PI * 2); ctx.fill();
    const r = Math.max(2, BALL_R * p.k);
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(p.X, p.Y, r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#d33'; ctx.lineWidth = Math.max(0.6, r * 0.15); ctx.beginPath(); ctx.arc(p.X - r * 0.5, p.Y, r * 0.7, -0.9, 0.9); ctx.stroke(); ctx.beginPath(); ctx.arc(p.X + r * 0.5, p.Y, r * 0.7, Math.PI - 0.9, Math.PI + 0.9); ctx.stroke();
  };

  // 打者（右打ちは三塁側＝画面の左）。キャッチャーより手前なので球より先に…ではなく、球は打者の前を通るので打者のあとに描く
  const bat = s.batter || {};
  const L = bat.bats === 'L';
  const bp = P(L ? 0.78 : -0.78, 0.1, 0);
  const bh = H * 0.6;
  drawPlayer(ctx, bp.X, Math.min(H * 0.99, bp.Y), bh, { uni: s.batColor, look: bat.look, trim: s.batTrim, pose: s.swingT != null ? 'swing' : 'bat', t: s.swingT || 0, face: L ? -1 : 1, back: false, alpha: 0.96 });
  drawBall();

  drawCursorMark(ctx, P, s);
}

// 3Dの上に重ねる2D：ゾーン・コースの的・丸い枠・結果の印（3Dのカメラは batProj と同じ見え方にしてある）
export function drawBatOverlay(ctx, W, H, s) {
  const { P } = batProj(W, H);
  drawZoneCells(ctx, P, s);
  drawCursorMark(ctx, P, s);
}

function drawZoneCells(ctx, P, s) {
  // ストライクゾーン
  const z0 = P(ZONE.x0, 0, ZONE.z1), z1 = P(ZONE.x1, 0, ZONE.z0);
  ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 2; ctx.strokeRect(z0.X, z0.Y, z1.X - z0.X, z1.Y - z0.Y);
  ctx.strokeStyle = 'rgba(255,255,255,0.18)'; ctx.lineWidth = 1;
  for (let i = 1; i < 3; i++) { const x = z0.X + (z1.X - z0.X) * i / 3, y = z0.Y + (z1.Y - z0.Y) * i / 3; line(ctx, { X: x, Y: z0.Y }, { X: x, Y: z1.Y }, null); line(ctx, { X: z0.X, Y: y }, { X: z1.X, Y: y }, null); }

  // 投げる番：コースの的（17か所）
  if (s.cells) {
    for (let c = 0; c < 17; c++) {
      const t = cellTarget(c), p = P(t.x, 0, t.z);
      const sel = s.cells.selected === c, rec = s.cells.rec === c;
      const r = Math.max(9, 0.06 * p.k);
      ctx.beginPath(); ctx.arc(p.X, p.Y, r, 0, Math.PI * 2);
      ctx.fillStyle = sel ? 'rgba(255,214,64,0.85)' : c < 9 ? 'rgba(255,255,255,0.22)' : 'rgba(120,180,255,0.22)';
      ctx.fill();
      ctx.lineWidth = rec ? 3 : 1.5; ctx.strokeStyle = rec ? '#7dff9a' : 'rgba(255,255,255,0.6)'; ctx.stroke();
    }
    if (s.cells.selected != null && s.cells.ring != null) {   // 縮む輪（正確さ）
      const t = cellTarget(s.cells.selected), p = P(t.x, 0, t.z);
      ctx.beginPath(); ctx.arc(p.X, p.Y, Math.max(10, 0.06 * p.k) * (1 + s.cells.ring * 2.2), 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.lineWidth = 3; ctx.stroke();
    }
  }
}

function drawCursorMark(ctx, P, s) {
  // 丸い枠（ミートの範囲）
  if (s.cursor) {
    const p = P(s.cursor.x, 0, s.cursor.z), r = s.cursor.r * p.k;
    const col = s.cursor.mode === 'power' ? '255,90,70' : '255,226,80';
    ctx.fillStyle = `rgba(${col},0.16)`; ctx.beginPath(); ctx.ellipse(p.X, p.Y, r * 1.25, r, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = `rgba(${col},0.95)`; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.fillStyle = `rgba(${col},0.9)`; ctx.beginPath(); ctx.arc(p.X, p.Y, Math.max(3, r * 0.16), 0, Math.PI * 2); ctx.fill();
  }
  // 結果の印（ボールが通った位置）
  if (s.mark) { const p = P(s.mark.x, 0, s.mark.z); ctx.strokeStyle = s.mark.strike ? '#ff6b6b' : '#7cc8ff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(p.X, p.Y, Math.max(6, BALL_R * p.k), 0, Math.PI * 2); ctx.stroke(); }
}

function circle(cx, cd, r, n) { const a = []; for (let i = 0; i < n; i++) { const t = i / n * Math.PI * 2; a.push([cx + Math.cos(t) * r, cd + Math.sin(t) * r]); } return a; }
function poly(ctx, col, pts, P, z = 0) { ctx.fillStyle = col; ctx.beginPath(); pts.forEach((p, i) => { const r = P(p[0], p[1], z); i ? ctx.lineTo(r.X, r.Y) : ctx.moveTo(r.X, r.Y); }); ctx.closePath(); ctx.fill(); }
function line(ctx, a, b, col, w = 1) { if (col) { ctx.strokeStyle = col; ctx.lineWidth = w; } ctx.beginPath(); ctx.moveTo(a.X, a.Y); ctx.lineTo(b.X, b.Y); ctx.stroke(); }

// ちびキャラの選手（オリジナル）。丸い頭と、体にふつうにつながった手足。ユニフォームの色で球団が分かる
// x, y＝足もと、h＝全体の高さ（px）。pose: stand | bat | swing | pitch | run | ready | catch
export const SKIN = ['#ffe0c2', '#f6c9a0', '#d9a273', '#9c6b45'];
export const HAIR = ['#2b2b2b', '#6b4423', '#c9a04b', '#d0603a', '#7a7a7a'];
const lerp = (a, b, u) => a + (b - a) * u;

export function drawPlayer(ctx, x, y, h, o = {}) {
  const uni = o.uni || '#2f6fdc', cap = o.cap || shade(uni, -0.25), skin = o.skin || SKIN[0], hair = o.hair || HAIR[0];
  const face = o.face || 1;          // 1＝右向き、-1＝左向き
  const back = !!o.back;             // 背中側から見る
  const t = o.t || 0, pose = o.pose || 'stand';
  const hr = h * 0.2;                // 頭の半径
  const hipY = y - h * 0.3, shY = y - h * 0.56, headY = y - h * 0.56 - hr * 0.95;
  const bodyW = h * 0.26;
  const lw = Math.max(2, h * 0.075); // 手足の太さ
  ctx.save();
  if (o.alpha != null) ctx.globalAlpha = o.alpha;
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  // 影
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath(); ctx.ellipse(x, y, h * 0.2, h * 0.05, 0, 0, Math.PI * 2); ctx.fill();

  // ポーズごとの手足の位置（体の中心からのずれ、h 単位）
  let L = { lf: [-0.07, 0], rf: [0.07, 0], lh: [-0.17, 0.36], rh: [0.17, 0.36], lean: 0, bat: null };
  if (pose === 'run') {
    const s = Math.sin(t * Math.PI * 2);
    L = { lf: [-0.04 + s * 0.12 * face, -Math.max(0, s) * 0.06], rf: [0.04 - s * 0.12 * face, -Math.max(0, -s) * 0.06], lh: [-0.12 - s * 0.1 * face, 0.42], rh: [0.12 + s * 0.1 * face, 0.42], lean: 0.08 * face };
  } else if (pose === 'ready' || pose === 'catch') {
    L = { lf: [-0.11, 0], rf: [0.11, 0], lh: [-0.2, pose === 'catch' ? 0.62 : 0.4], rh: [0.2, pose === 'catch' ? 0.62 : 0.4], lean: 0 };
  } else if (pose === 'bat' || pose === 'swing') {
    // 打つ構え：右打ちは画面の右（ホームベース側）を向く。バットは頭のうしろから前へ回る
    const u = pose === 'swing' ? Math.min(1, t) : 0;
    const a0 = -2.3, a1 = 0.9;            // バットの角度（ラジアン・face=1 のとき）
    const ang = lerp(a0, a1, easeOut(u));
    const hand = [lerp(-0.05, 0.12, u) * face, lerp(0.6, 0.45, u)];
    L = { lf: [-0.12 * face, 0], rf: [lerp(0.1, 0.16, u) * face, 0], lh: hand, rh: [hand[0] + 0.03 * face, hand[1] - 0.03], lean: lerp(-0.04, 0.06, u) * face,
      bat: { hx: hand[0], hy: hand[1], ang: face === 1 ? ang : Math.PI - ang } };
  } else if (pose === 'pitch') {
    // 投げる：t 0〜0.6 足を上げてふりかぶる、0.6〜1 で腕を前へ
    const up = Math.min(1, t / 0.6), fw = Math.max(0, (t - 0.6) / 0.4);
    L = { lf: [-0.07 - fw * 0.1, up * (1 - fw) * 0.22], rf: [0.07 + fw * 0.05, 0], lh: [-0.18 + fw * 0.1, 0.42 + up * 0.2 - fw * 0.2], rh: [lerp(0.14, -0.05, up) + fw * 0.3, 0.4 + up * 0.38 - fw * 0.3], lean: fw * 0.08 };
    if (face === -1) { for (const k of ['lf', 'rf', 'lh', 'rh']) L[k][0] = -L[k][0]; L.lean = -L.lean; }
  }
  const cx = x + L.lean * h;
  const P = (p) => [x + p[0] * h, y - p[1] * h];
  // 足（ズボンは白、くつ下は球団の色）
  const hipL = [cx - bodyW * 0.28, hipY], hipR = [cx + bodyW * 0.28, hipY];
  limb(ctx, hipL, P(L.lf), lw * 1.15, '#f2f2f2', uni);
  limb(ctx, hipR, P(L.rf), lw * 1.15, '#f2f2f2', uni);
  // 体（ユニフォーム）
  ctx.fillStyle = uni;
  rr(ctx, cx - bodyW / 2, shY - h * 0.02, bodyW, hipY - shY + h * 0.06, bodyW * 0.32); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  if (back && o.num != null) { ctx.font = `bold ${Math.round(h * 0.13)}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(o.num), cx, (shY + hipY) / 2 + h * 0.01); }
  else if (!back) { ctx.fillRect(cx - bodyW * 0.06, shY, bodyW * 0.12, hipY - shY); }
  // 腕（そでは球団の色、手は肌の色）。肩からつながる
  const shL = [cx - bodyW * 0.45, shY + h * 0.03], shR = [cx + bodyW * 0.45, shY + h * 0.03];
  const back1 = face === 1 ? 'lh' : 'rh';
  limb(ctx, face === 1 ? shL : shR, P(L[back1]), lw, uni, skin, true);
  // バット
  if (L.bat) {
    const [hx, hy] = P([L.bat.hx, L.bat.hy]); const len = h * 0.62;
    ctx.strokeStyle = '#c98b4a'; ctx.lineWidth = lw * 0.9;
    ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx + Math.cos(L.bat.ang) * len, hy + Math.sin(L.bat.ang) * len); ctx.stroke();
    ctx.strokeStyle = '#a86c33'; ctx.lineWidth = lw * 1.15;
    ctx.beginPath(); ctx.moveTo(hx + Math.cos(L.bat.ang) * len * 0.55, hy + Math.sin(L.bat.ang) * len * 0.55); ctx.lineTo(hx + Math.cos(L.bat.ang) * len, hy + Math.sin(L.bat.ang) * len); ctx.stroke();
  }
  const front1 = face === 1 ? 'rh' : 'lh';
  limb(ctx, face === 1 ? shR : shL, P(L[front1]), lw, uni, skin, true);
  if (o.glove) { const g = P(L[face === 1 ? 'lh' : 'rh']); ctx.fillStyle = '#8a5a2b'; ctx.beginPath(); ctx.arc(g[0], g[1], lw * 1.1, 0, Math.PI * 2); ctx.fill(); }
  // 頭
  const hx = cx + (back ? 0 : face * hr * 0.05);
  ctx.fillStyle = skin; ctx.beginPath(); ctx.arc(hx, headY, hr, 0, Math.PI * 2); ctx.fill();
  if (back) { ctx.fillStyle = hair; ctx.beginPath(); ctx.arc(hx, headY + hr * 0.1, hr * 0.92, 0, Math.PI); ctx.fill(); }
  else {
    // 髪（帽子の下からのぞく）・目・ほお
    ctx.fillStyle = hair; ctx.beginPath(); ctx.arc(hx - face * hr * 0.55, headY - hr * 0.05, hr * 0.42, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = skin; ctx.beginPath(); ctx.arc(hx + face * hr * 0.08, headY + hr * 0.08, hr * 0.82, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#222';
    const ex = hx + face * hr * 0.32;
    if (o.front) { dot(ctx, hx - hr * 0.32, headY + hr * 0.1, hr * 0.11); dot(ctx, hx + hr * 0.32, headY + hr * 0.1, hr * 0.11); }
    else dot(ctx, ex, headY + hr * 0.1, hr * 0.11);
    ctx.fillStyle = 'rgba(255,120,120,0.35)'; dot(ctx, ex - face * hr * 0.05, headY + hr * 0.42, hr * 0.14);
  }
  // 帽子（ヘルメット）
  ctx.fillStyle = cap;
  ctx.beginPath(); ctx.arc(hx, headY - hr * 0.08, hr * 1.02, Math.PI, 0); ctx.closePath(); ctx.fill();
  if (!back) { ctx.beginPath(); ctx.ellipse(hx + face * hr * (o.front ? 0 : 0.75), headY - hr * 0.1, hr * (o.front ? 0.9 : 0.6), hr * 0.18, 0, 0, Math.PI * 2); ctx.fill(); }
  ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.beginPath(); ctx.ellipse(hx - hr * 0.35, headY - hr * 0.6, hr * 0.28, hr * 0.14, -0.5, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}
function limb(ctx, a, b, w, col, endCol, hand) {
  ctx.strokeStyle = col; ctx.lineWidth = w;
  const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
  if (endCol) {
    ctx.strokeStyle = endCol; ctx.lineWidth = w * 1.05;
    ctx.beginPath(); ctx.moveTo(lerp(m[0], b[0], 0.45), lerp(m[1], b[1], 0.45)); ctx.lineTo(b[0], b[1]); ctx.stroke();
    if (hand) { ctx.fillStyle = endCol; ctx.beginPath(); ctx.arc(b[0], b[1], w * 0.62, 0, Math.PI * 2); ctx.fill(); }
  }
}
const dot = (ctx, x, y, r) => { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); };
const easeOut = (u) => 1 - Math.pow(1 - u, 2);
export function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
export function shade(hex, k) {
  const n = parseInt(hex.slice(1), 16); let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  const f = (c) => Math.round(k < 0 ? c * (1 + k) : c + (255 - c) * k);
  return '#' + [f(r), f(g), f(b)].map(c => c.toString(16).padStart(2, '0')).join('');
}

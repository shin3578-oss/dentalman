// 旗印（のぼり）。家紋をもとにした オリジナルの形（実際の家紋そのものは写さない）
// x, y＝左上、w, h＝のぼりの大きさ。team は TEAMS の1つ（color・sub・crest）
import { shade } from './chara.js';

export function drawBanner(ctx, x, y, w, h, team, wave = 0) {
  ctx.save();
  const bg = team.color, fg = team.sub;
  // さお
  ctx.fillStyle = '#6b4a2a'; ctx.fillRect(x - w * 0.06, y - h * 0.04, w * 0.06, h * 1.12);
  // 布（少し ゆれる）
  ctx.beginPath();
  ctx.moveTo(x, y);
  const k = Math.sin(wave) * w * 0.05;
  ctx.bezierCurveTo(x + w * 0.35, y + k, x + w * 0.65, y - k, x + w, y);
  ctx.lineTo(x + w + k * 0.6, y + h);
  ctx.bezierCurveTo(x + w * 0.65, y + h - k, x + w * 0.35, y + h + k, x, y + h);
  ctx.closePath();
  ctx.fillStyle = bg; ctx.fill();
  ctx.lineWidth = Math.max(1, w * 0.05); ctx.strokeStyle = fg; ctx.stroke();
  // 上の横木の ふち
  ctx.fillStyle = fg; ctx.fillRect(x, y, w, h * 0.06);
  drawCrestMark(ctx, team.crest, x + w / 2, y + h * 0.42, Math.min(w, h) * 0.36, fg, bg);
  ctx.restore();
}

// 旗印のしるし。cx, cy＝中心、r＝半径
export function drawCrestMark(ctx, kind, cx, cy, r, fg, bg) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = fg; ctx.strokeStyle = fg; ctx.lineWidth = Math.max(1, r * 0.12); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const dot = (x, y, rr) => { ctx.beginPath(); ctx.arc(x, y, rr, 0, Math.PI * 2); ctx.fill(); };
  switch (kind) {
    case 'mokko': // 4まいの花びら（木瓜をもとに）
      for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4; dot(Math.cos(a) * r * 0.42, Math.sin(a) * r * 0.42, r * 0.46); }
      ctx.fillStyle = bg; dot(0, 0, r * 0.3); ctx.fillStyle = fg; dot(0, 0, r * 0.14);
      for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; ctx.fillStyle = bg; dot(Math.cos(a) * r * 0.62, Math.sin(a) * r * 0.62, r * 0.08); }
      break;
    case 'kiri': // 3本の花ぶさと葉（桐をもとに）
      for (const [dx, n] of [[-0.5, 3], [0, 5], [0.5, 3]]) for (let i = 0; i < n; i++) dot(dx * r, -r * 0.95 + i * r * 0.16 + (n === 3 ? r * 0.16 : 0), r * 0.11);
      ctx.beginPath(); ctx.moveTo(0, r * 0.05); ctx.quadraticCurveTo(-r * 0.95, -r * 0.05, -r * 0.8, r * 0.75); ctx.quadraticCurveTo(-r * 0.3, r * 0.55, 0, r * 0.95); ctx.quadraticCurveTo(r * 0.3, r * 0.55, r * 0.8, r * 0.75); ctx.quadraticCurveTo(r * 0.95, -r * 0.05, 0, r * 0.05); ctx.fill();
      ctx.strokeStyle = bg; ctx.lineWidth = Math.max(1, r * 0.06); ctx.beginPath(); ctx.moveTo(0, r * 0.15); ctx.lineTo(0, r * 0.85); ctx.stroke();
      break;
    case 'aoi': // 3まいの丸い葉を わの中に
      ctx.beginPath(); ctx.arc(0, 0, r * 0.98, 0, Math.PI * 2); ctx.stroke();
      for (let i = 0; i < 3; i++) {
        const a = -Math.PI / 2 + i * Math.PI * 2 / 3;
        ctx.save(); ctx.rotate(a + Math.PI / 2);
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.bezierCurveTo(-r * 0.55, -r * 0.2, -r * 0.45, -r * 0.8, 0, -r * 0.72); ctx.bezierCurveTo(r * 0.45, -r * 0.8, r * 0.55, -r * 0.2, 0, 0); ctx.fill();
        ctx.strokeStyle = bg; ctx.lineWidth = Math.max(1, r * 0.05); ctx.beginPath(); ctx.moveTo(0, -r * 0.08); ctx.lineTo(0, -r * 0.6); ctx.stroke();
        ctx.restore();
      }
      break;
    case 'hishi': // ひし形4つ
      for (const [dx, dy] of [[0, -0.48], [-0.48, 0], [0.48, 0], [0, 0.48]]) { ctx.beginPath(); ctx.moveTo(dx * r, dy * r - r * 0.42); ctx.lineTo(dx * r + r * 0.42, dy * r); ctx.lineTo(dx * r, dy * r + r * 0.42); ctx.lineTo(dx * r - r * 0.42, dy * r); ctx.closePath(); ctx.fill(); }
      break;
    case 'take': // 竹と笹を わの中に
      ctx.beginPath(); ctx.arc(0, 0, r * 0.98, 0, Math.PI * 2); ctx.stroke();
      ctx.lineWidth = Math.max(1, r * 0.14);
      for (const k of [-1, 1]) { ctx.beginPath(); ctx.moveTo(k * r * 0.25, r * 0.85); ctx.quadraticCurveTo(k * r * 0.05, 0, k * r * 0.45, -r * 0.8); ctx.stroke(); }
      for (const [x0, y0, a] of [[-0.3, -0.2, -2.4], [0.32, -0.3, -0.7], [-0.2, 0.3, -2.8], [0.25, 0.25, -0.3], [0, -0.55, -1.6]]) {
        ctx.save(); ctx.translate(x0 * r, y0 * r); ctx.rotate(a);
        ctx.beginPath(); ctx.ellipse(r * 0.28, 0, r * 0.3, r * 0.09, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
      }
      break;
    case 'ichi': // 一と 三つの星
      ctx.fillRect(-r * 0.85, r * 0.05, r * 1.7, r * 0.3);
      for (const [dx, dy] of [[-0.5, -0.55], [0.5, -0.55], [0, -0.22]]) dot(dx * r, dy * r, r * 0.22);
      break;
    case 'moon': // 三日月
      ctx.beginPath(); ctx.arc(0, 0, r * 0.9, Math.PI * 0.55, Math.PI * 1.85); ctx.arc(r * 0.32, -r * 0.12, r * 0.72, Math.PI * 1.85, Math.PI * 0.55, true); ctx.closePath(); ctx.fill();
      dot(r * 0.55, r * 0.45, r * 0.1);
      break;
    case 'uroko': // 三つの三角（鱗をもとに）
      for (const [x0, y0] of [[0, -0.42], [-0.5, 0.42], [0.5, 0.42]]) { ctx.beginPath(); ctx.moveTo(x0 * r, (y0 - 0.42) * r); ctx.lineTo((x0 - 0.5) * r, (y0 + 0.42) * r); ctx.lineTo((x0 + 0.5) * r, (y0 + 0.42) * r); ctx.closePath(); ctx.fill(); }
      break;
    case 'katabami': // 三まいの ハートの葉（かたばみ をもとに）
      for (let i = 0; i < 3; i++) {
        ctx.save(); ctx.rotate(i * Math.PI * 2 / 3);
        ctx.beginPath(); ctx.moveTo(0, -r * 0.08);
        ctx.bezierCurveTo(-r * 0.75, -r * 0.45, -r * 0.45, -r * 1.05, 0, -r * 0.72);
        ctx.bezierCurveTo(r * 0.45, -r * 1.05, r * 0.75, -r * 0.45, 0, -r * 0.08); ctx.fill();
        ctx.restore();
      }
      ctx.fillStyle = bg; dot(0, 0, r * 0.1);
      break;
    case 'jumonji': // わと十字
      ctx.lineWidth = Math.max(1.5, r * 0.18);
      ctx.beginPath(); ctx.arc(0, 0, r * 0.85, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, -r * 0.85); ctx.lineTo(0, r * 0.85); ctx.moveTo(-r * 0.85, 0); ctx.lineTo(r * 0.85, 0); ctx.stroke();
      break;
    default: dot(0, 0, r * 0.6);
  }
  ctx.restore();
}
export { shade };

// 旗の絵を一度だけ作って取っておく（試合中は毎コマ描き直さず、これを貼る）
const SPRITES = new Map();
export function bannerSprite(team, w, h) {
  const W = Math.max(4, Math.round(w)), H = Math.max(6, Math.round(h)), key = team.id + ':' + W + 'x' + H;
  let c = SPRITES.get(key);
  if (!c) {
    if (typeof document === 'undefined') return null;
    c = document.createElement('canvas'); c.width = W * 2; c.height = H * 2;
    const g = c.getContext('2d'); g.scale(2, 2); drawBanner(g, 0, 0, W, H, team, 0.6);
    if (SPRITES.size > 200) SPRITES.clear();
    SPRITES.set(key, c);
  }
  return c;
}
// 取っておいた旗を、風で少しゆれるように貼る
export function drawBannerFast(ctx, x, y, w, h, team, wave) {
  const c = bannerSprite(team, w, h);
  if (!c) return;
  ctx.save(); ctx.translate(x, y); ctx.transform(1, Math.sin(wave) * 0.04, Math.sin(wave * 0.7) * 0.06, 1, 0, 0);
  ctx.drawImage(c, 0, 0, Math.round(w), Math.round(h)); ctx.restore();
}

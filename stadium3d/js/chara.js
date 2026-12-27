// ちびキャラの選手（オリジナル）。丸い頭と、体にふつうにつながった手足。ユニフォームの色で球団が分かる
// 戦国武将の見た目：体の形・まゆ・目（眼帯）・ひげ・髪型・はちまき・頭巾・かぶと風ヘルメット・かぶと飾り（o.look.parts）
// x, y＝足もと、h＝全体の高さ（px）。pose: stand | bat | swing | pitch | run | ready | catch
export const SKIN = ['#ffe0c2', '#f6c9a0', '#d9a273', '#9c6b45'];
export const HAIR = ['#2b2b2b', '#6b4423', '#c9a04b', '#d0603a', '#7a7a7a'];
const lerp = (a, b, u) => a + (b - a) * u;
const GOLD = '#f2c230', GOLD_D = '#a87a10';
const NO_PARTS = { body: 'normal', brow: 'normal', eye: 'normal', beard: 'none', hair: 'mage', hc: 'black', head: 'none', crest: 'none' };
const BODY = { normal: { w: 1, h: 1, lw: 1 }, big: { w: 1.32, h: 1.02, lw: 1.18 }, thin: { w: 0.8, h: 1.04, lw: 0.86 }, small: { w: 0.95, h: 0.88, lw: 0.95 } };

export function drawPlayer(ctx, x, y, h0, o = {}) {
  const look = o.look || {};
  const parts = { ...NO_PARTS, ...(look.parts || o.parts || {}) };
  const B = BODY[parts.body] || BODY.normal;
  const h = h0 * B.h;
  const uni = o.uni || '#2f6fdc', cap = o.cap || shade(uni, -0.25), trim = o.trim || shade(uni, 0.45);
  const skin = o.skin || look.skin || SKIN[0], hair = o.hair || look.hair || HAIR[0];
  const face = o.face || 1;          // 1＝右向き、-1＝左向き
  const back = !!o.back;             // 背中側から見る
  const t = o.t || 0, pose = o.pose || 'stand';
  const hr = h0 * 0.2;               // 頭の半径（体が小さくても頭は同じ＝ちびっこく見える）
  const hipY = y - h * 0.3, shY = y - h * 0.56, headY = y - h * 0.56 - hr * 0.95;
  const bodyW = h0 * 0.26 * B.w;
  const lw = Math.max(2, h0 * 0.075 * B.lw); // 手足の太さ
  ctx.save();
  if (o.alpha != null) ctx.globalAlpha = o.alpha;
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  // 影
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath(); ctx.ellipse(x, y, h0 * 0.2 * Math.max(1, B.w * 0.9), h0 * 0.05, 0, 0, Math.PI * 2); ctx.fill();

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
  const P = (p) => [x + p[0] * h * Math.max(1, B.w * 0.85), y - p[1] * h];
  const hx = cx + (back ? 0 : face * hr * 0.05);
  const view = back ? 'back' : o.front ? 'front' : 'side';
  // 長い髪は体のうしろに描く
  drawHairBack(ctx, hx, headY, hr, parts, hair, view, face, t);
  // 足（ズボンは白、くつ下は球団の色）
  const hipL = [cx - bodyW * 0.28, hipY], hipR = [cx + bodyW * 0.28, hipY];
  limb(ctx, hipL, P(L.lf), lw * 1.15, '#f2f2f2', uni);
  limb(ctx, hipR, P(L.rf), lw * 1.15, '#f2f2f2', uni);
  // 体（ユニフォーム）
  ctx.fillStyle = uni;
  rr(ctx, cx - bodyW / 2, shY - h * 0.02, bodyW, hipY - shY + h * 0.06, bodyW * 0.32); ctx.fill();
  // ユニフォームのふち（白や黒のチームでも形が分かるように）
  ctx.strokeStyle = trim; ctx.lineWidth = Math.max(1, h0 * 0.012); ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  if (back && o.num != null) { ctx.font = `bold ${Math.round(h0 * 0.13)}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = trim; ctx.fillText(String(o.num), cx, (shY + hipY) / 2 + h * 0.01); }
  else if (!back) { ctx.fillStyle = trim; ctx.fillRect(cx - bodyW * 0.06, shY, bodyW * 0.12, hipY - shY); }
  // 腕（そでは球団の色、手は肌の色）。肩からつながる
  const shL = [cx - bodyW * 0.45, shY + h * 0.03], shR = [cx + bodyW * 0.45, shY + h * 0.03];
  const back1 = face === 1 ? 'lh' : 'rh';
  limb(ctx, face === 1 ? shL : shR, P(L[back1]), lw, uni, skin, true);
  // バット
  if (L.bat) {
    const [bx, by] = P([L.bat.hx, L.bat.hy]); const len = h0 * 0.62;
    ctx.strokeStyle = '#c98b4a'; ctx.lineWidth = lw * 0.9;
    ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx + Math.cos(L.bat.ang) * len, by + Math.sin(L.bat.ang) * len); ctx.stroke();
    ctx.strokeStyle = '#a86c33'; ctx.lineWidth = lw * 1.15;
    ctx.beginPath(); ctx.moveTo(bx + Math.cos(L.bat.ang) * len * 0.55, by + Math.sin(L.bat.ang) * len * 0.55); ctx.lineTo(bx + Math.cos(L.bat.ang) * len, by + Math.sin(L.bat.ang) * len); ctx.stroke();
  }
  const front1 = face === 1 ? 'rh' : 'lh';
  limb(ctx, face === 1 ? shR : shL, P(L[front1]), lw, uni, skin, true);
  if (o.glove) { const g = P(L[face === 1 ? 'lh' : 'rh']); ctx.fillStyle = '#8a5a2b'; ctx.beginPath(); ctx.arc(g[0], g[1], lw * 1.1, 0, Math.PI * 2); ctx.fill(); }
  drawHead(ctx, hx, headY, hr, { parts, skin, hair, cap, uni, trim, view, face, t });
  ctx.restore();
}

// 頭（顔・髪・ひげ・はちまき・頭巾・ヘルメット・かぶと飾り）。紹介カードでも使う
export function drawHead(ctx, hx, headY, hr, q) {
  const { parts, skin, hair, cap, uni, view, face } = q;
  const beardC = parts.hc === 'white' ? '#e9e6df' : shade(hair, 0.05);
  const hood = parts.head === 'zukin' || parts.head === 'zukinW';
  const hoodC = parts.head === 'zukinW' ? '#f4f1ea' : '#5a2e2a';
  if (hood) {
    // 頭巾：頭と首を布でつつみ、顔だけ出す（布を先に描き、その上に顔）
    ctx.fillStyle = hoodC;
    ctx.beginPath(); ctx.arc(hx, headY - hr * 0.02, hr * 1.14, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(hx - hr * 1.05, headY + hr * 0.3); ctx.quadraticCurveTo(hx - hr * 1.2, headY + hr * 1.25, hx, headY + hr * 1.3); ctx.quadraticCurveTo(hx + hr * 1.2, headY + hr * 1.25, hx + hr * 1.05, headY + hr * 0.3); ctx.closePath(); ctx.fill();
    // てっぺんの ふくらみ（シルエットの目印）
    ctx.beginPath(); ctx.ellipse(hx - (view === 'side' ? face : 0) * hr * 0.2, headY - hr * 1.08, hr * 0.42, hr * 0.26, 0, 0, Math.PI * 2); ctx.fill();
    if (view === 'back') return;
    const fx = hx + (view === 'side' ? face * hr * 0.2 : 0);
    ctx.fillStyle = skin; ctx.beginPath(); ctx.ellipse(fx, headY + hr * 0.12, hr * (view === 'side' ? 0.66 : 0.78), hr * 0.74, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = shade(hoodC, -0.25); ctx.lineWidth = hr * 0.07; ctx.stroke();
    drawFace(ctx, fx - (view === 'side' ? face * hr * 0.12 : 0), headY, hr * 0.92, parts, hair, view === 'side', face, beardC);
    return;
  }
  // 顔
  ctx.fillStyle = skin; ctx.beginPath(); ctx.arc(hx, headY, hr, 0, Math.PI * 2); ctx.fill();
  if (view === 'back') {
    if (!hood) { ctx.fillStyle = parts.hair === 'bozu' ? shade(skin, -0.12) : hair; ctx.beginPath(); ctx.arc(hx, headY + hr * 0.1, hr * 0.92, 0, Math.PI); ctx.fill(); }
  } else {
    const side = view === 'side';
    // 横向きは、うしろ頭に髪（ぼうずは なし）
    if (side && !hood && parts.hair !== 'bozu') { ctx.fillStyle = hair; ctx.beginPath(); ctx.arc(hx - face * hr * 0.55, headY - hr * 0.05, hr * 0.44, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = skin; ctx.beginPath(); ctx.arc(hx + face * hr * 0.08, headY + hr * 0.08, hr * 0.82, 0, Math.PI * 2); ctx.fill(); }
    if (!side && !hood && parts.hair !== 'bozu') {
      // 正面：耳の上に もみあげ
      ctx.fillStyle = hair;
      for (const sx of [-1, 1]) { ctx.beginPath(); ctx.ellipse(hx + sx * hr * 0.86, headY - hr * 0.05, hr * 0.2, hr * 0.38, 0, 0, Math.PI * 2); ctx.fill(); }
    }
    if (parts.hair === 'fbang' && !hood) { ctx.fillStyle = hair; ctx.beginPath(); ctx.ellipse(hx + (side ? face * hr * 0.15 : 0), headY - hr * 0.32, hr * 0.85, hr * 0.32, 0, Math.PI, 0); ctx.fill(); }
    drawFace(ctx, hx, headY, hr, parts, hair, side, face, beardC);
    if (parts.head === 'hachi') {
      // はちまき：おでこに白い布、うしろに むすび目
      ctx.fillStyle = '#f7f7f2'; ctx.fillRect(hx - hr * 0.98, headY - hr * 0.5, hr * 1.96, hr * 0.22);
      ctx.fillStyle = '#d6302f'; ctx.beginPath(); ctx.arc(hx + (side ? face * hr * 0.55 : 0), headY - hr * 0.39, hr * 0.09, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#f7f7f2'; ctx.lineWidth = hr * 0.12;
      const kx = hx + (side ? -face : 1) * hr * 0.95;
      ctx.beginPath(); ctx.moveTo(kx, headY - hr * 0.4); ctx.lineTo(kx + (side ? -face : 1) * hr * 0.4, headY - hr * 0.1); ctx.moveTo(kx, headY - hr * 0.4); ctx.lineTo(kx + (side ? -face : 1) * hr * 0.45, headY - hr * 0.42); ctx.stroke();
    }
  }
  // まげ・茶筅・ぼさぼさ髪は ヘルメットの外に出る
  drawHairTop(ctx, hx, headY, hr, parts, hair, view, face);
  // かぶと風ヘルメット：はち（丸い部分）＋しころ（首を守るひさし）＋つば
  ctx.fillStyle = cap;
  ctx.beginPath(); ctx.arc(hx, headY - hr * 0.08, hr * 1.02, Math.PI, 0); ctx.closePath(); ctx.fill();
  ctx.fillStyle = shade(cap, -0.18);
  if (view === 'side') {
    ctx.beginPath(); ctx.moveTo(hx - face * hr * 0.2, headY - hr * 0.1); ctx.lineTo(hx - face * hr * 1.2, headY + hr * 0.12); ctx.lineTo(hx - face * hr * 1.05, headY + hr * 0.42); ctx.lineTo(hx - face * hr * 0.55, headY + hr * 0.2); ctx.closePath(); ctx.fill();
  } else {
    for (const sx of [-1, 1]) { ctx.beginPath(); ctx.moveTo(hx + sx * hr * 0.6, headY - hr * 0.12); ctx.lineTo(hx + sx * hr * 1.22, headY + hr * 0.1); ctx.lineTo(hx + sx * hr * 1.08, headY + hr * 0.38); ctx.lineTo(hx + sx * hr * 0.88, headY + hr * 0.12); ctx.closePath(); ctx.fill(); }
  }
  ctx.fillStyle = cap;
  if (view !== 'back') { ctx.beginPath(); ctx.ellipse(hx + face * hr * (view === 'front' ? 0 : 0.75), headY - hr * 0.1, hr * (view === 'front' ? 0.9 : 0.6), hr * 0.18, 0, 0, Math.PI * 2); ctx.fill(); }
  // はちの金の ふち
  ctx.strokeStyle = GOLD; ctx.lineWidth = Math.max(1, hr * 0.07);
  ctx.beginPath(); ctx.arc(hx, headY - hr * 0.08, hr * 1.0, Math.PI * 1.02, Math.PI * 1.98); ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.beginPath(); ctx.ellipse(hx - hr * 0.35, headY - hr * 0.6, hr * 0.28, hr * 0.14, -0.5, 0, Math.PI * 2); ctx.fill();
  if (parts.crest !== 'none') drawCrest(ctx, parts.crest, view === 'side' ? hx + face * hr * 0.45 : hx, headY - hr * 0.78, hr, view === 'side' ? face : 0, view);
}

export function drawFace(ctx, hx, headY, hr, parts, hair, side, face, beardC) {
  const eyes = side ? [[hx + face * hr * 0.32, face]] : [[hx - hr * 0.32, -1], [hx + hr * 0.32, 1]];
  const ey = headY + hr * 0.1;
  // ひげ（顔の下側。目より先に描く）
  ctx.fillStyle = beardC; ctx.strokeStyle = beardC;
  const mx = side ? hx + face * hr * 0.55 : hx, my = headY + hr * 0.48;
  if (parts.beard === 'full') {
    ctx.beginPath(); ctx.arc(hx + (side ? face * hr * 0.15 : 0), headY + hr * 0.2, hr * 0.88, Math.PI * 0.05, Math.PI * 0.95); ctx.quadraticCurveTo(hx, headY + hr * 1.45, hx + hr * 0.84, headY + hr * 0.3); ctx.fill();
    ctx.fillStyle = shade(beardC, -0.15); ctx.beginPath(); ctx.ellipse(mx, my - hr * 0.02, hr * 0.32, hr * 0.1, 0, 0, Math.PI * 2); ctx.fill();
  } else if (parts.beard === 'chin') {
    ctx.beginPath(); ctx.moveTo(mx - hr * 0.22, headY + hr * 0.7); ctx.lineTo(mx + hr * 0.22, headY + hr * 0.7); ctx.lineTo(mx + (side ? face * hr * 0.1 : 0), headY + hr * 1.32); ctx.closePath(); ctx.fill();
  }
  if (parts.beard === 'mustache' || parts.beard === 'dojo' || parts.beard === 'chin') {
    ctx.lineWidth = hr * (parts.beard === 'mustache' ? 0.14 : 0.09);
    const w = hr * (parts.beard === 'mustache' ? 0.36 : 0.3), droop = parts.beard === 'dojo' ? hr * 0.32 : hr * 0.08;
    for (const sx of side ? [face, -face * 0.5] : [-1, 1]) { ctx.beginPath(); ctx.moveTo(mx, my); ctx.quadraticCurveTo(mx + sx * w * 0.7, my - hr * 0.06, mx + sx * w, my + droop); ctx.stroke(); }
    if (parts.beard === 'dojo') { ctx.beginPath(); ctx.moveTo(mx, headY + hr * 0.78); ctx.lineTo(mx + (side ? face * hr * 0.05 : 0), headY + hr * 1.08); ctx.stroke(); }
  }
  // 目
  for (const [ex, sx] of eyes) {
    const patch = (parts.eye === 'patchR' && sx === 1) || (parts.eye === 'patchL' && sx === -1);
    if (patch) { ctx.fillStyle = '#151515'; ctx.beginPath(); ctx.ellipse(ex, ey, hr * 0.2, hr * 0.17, 0, 0, Math.PI * 2); ctx.fill(); continue; }
    ctx.fillStyle = '#222'; ctx.strokeStyle = '#222';
    if (parts.eye === 'narrow') { ctx.lineWidth = hr * 0.09; ctx.beginPath(); ctx.moveTo(ex - hr * 0.12, ey); ctx.lineTo(ex + hr * 0.12, ey); ctx.stroke(); }
    else if (parts.eye === 'big') { dot(ctx, ex, ey, hr * 0.15); ctx.fillStyle = '#fff'; dot(ctx, ex + hr * 0.05, ey - hr * 0.05, hr * 0.05); }
    else if (parts.eye === 'sharp') { dot(ctx, ex, ey + hr * 0.02, hr * 0.1); ctx.lineWidth = hr * 0.07; ctx.beginPath(); ctx.moveTo(ex - sx * hr * 0.14, ey - hr * 0.13); ctx.lineTo(ex + sx * hr * 0.16, ey - hr * 0.04); ctx.stroke(); }
    else dot(ctx, ex, ey, hr * 0.11);
  }
  // 眼帯のひも
  if (parts.eye === 'patchR' || parts.eye === 'patchL') {
    ctx.strokeStyle = '#151515'; ctx.lineWidth = hr * 0.06;
    ctx.beginPath(); ctx.moveTo(hx - hr * 0.96, headY - hr * 0.22); ctx.lineTo(hx + hr * 0.96, headY + hr * 0.02); ctx.stroke();
  }
  // まゆ
  const bw = parts.brow === 'thick' ? 0.13 : 0.07;
  ctx.strokeStyle = parts.hc === 'white' ? '#cfcac0' : hair; ctx.lineWidth = hr * bw;
  for (const [ex, sx] of eyes) {
    const by = ey - hr * 0.27;
    const tilt = parts.brow === 'sharp' ? hr * 0.1 : parts.brow === 'droop' ? -hr * 0.08 : 0; // 内側が下がる＝きりっとした顔
    const inner = side ? face : -sx;              // 鼻のほう
    ctx.beginPath(); ctx.moveTo(ex + inner * hr * 0.15, by + tilt); ctx.lineTo(ex - inner * hr * 0.15, by - tilt * 0.3); ctx.stroke();
  }
  // ほお
  ctx.fillStyle = 'rgba(255,120,120,0.3)';
  for (const [ex] of eyes) dot(ctx, ex - (side ? face * hr * 0.05 : 0), headY + hr * 0.42, hr * 0.13);
}

// 体のうしろに見える長い髪
function drawHairBack(ctx, hx, headY, hr, parts, hair, view, face, t) {
  if (parts.head === 'zukin' || parts.head === 'zukinW') return;
  ctx.fillStyle = hair;
  const bx = view === 'side' ? hx - face * hr * 0.55 : hx;
  if (parts.hair === 'long' || parts.hair === 'fhime') {
    const len = parts.hair === 'fhime' ? 2.3 : 1.7;
    ctx.beginPath(); ctx.moveTo(bx - hr * 0.8, headY); ctx.lineTo(bx - hr * 0.9, headY + hr * len); ctx.quadraticCurveTo(bx, headY + hr * (len + 0.25), bx + hr * 0.9, headY + hr * len); ctx.lineTo(bx + hr * 0.8, headY); ctx.closePath(); ctx.fill();
  } else if (parts.hair === 'sohatsu') {
    ctx.beginPath(); ctx.ellipse(bx - (view === 'side' ? face : 0) * hr * 0.4, headY + hr * 0.75, hr * 0.32, hr * 0.7, view === 'side' ? face * 0.4 : 0, 0, Math.PI * 2); ctx.fill();
  }
}
// ヘルメットの外に出る髪（まげ・茶筅・ぼさぼさ・ポニーテール）
function drawHairTop(ctx, hx, headY, hr, parts, hair, view, face) {
  ctx.fillStyle = hair; ctx.strokeStyle = hair;
  const back = view === 'side' ? -face : 0;
  if (parts.hair === 'mage') {
    // ちょんまげ：ヘルメットのうしろから小さく出る
    ctx.beginPath(); ctx.ellipse(hx + back * hr * 0.95, headY - hr * 0.72, hr * 0.32, hr * 0.13, back * 0.5, 0, Math.PI * 2); ctx.fill();
  } else if (parts.hair === 'chasen') {
    // 茶筅まげ：てっぺんから上に高く立つ
    ctx.lineWidth = hr * 0.18;
    for (const dx of [-0.12, 0, 0.12]) { ctx.beginPath(); ctx.moveTo(hx + back * hr * 0.5 + dx * hr, headY - hr * 0.95); ctx.quadraticCurveTo(hx + back * hr * 0.7 + dx * hr * 2, headY - hr * 1.5, hx + back * hr * 0.9 + dx * hr * 3, headY - hr * 1.75); ctx.stroke(); }
    ctx.fillStyle = '#d6302f'; ctx.fillRect(hx + back * hr * 0.5 - hr * 0.14, headY - hr * 1.05, hr * 0.28, hr * 0.14);
  } else if (parts.hair === 'wild') {
    // ぼさぼさ：ヘルメットのふちから はねる
    ctx.beginPath();
    for (let i = 0; i < 7; i++) {
      const a = Math.PI * (0.95 + i * 0.18) + (view === 'side' ? (face === 1 ? 0.25 : -0.25) : 0);
      const r1 = hr * 0.95, r2 = hr * 1.38;
      ctx.moveTo(hx + Math.cos(a - 0.12) * r1, headY + Math.sin(a - 0.12) * r1);
      ctx.lineTo(hx + Math.cos(a) * r2, headY + Math.sin(a) * r2);
      ctx.lineTo(hx + Math.cos(a + 0.12) * r1, headY + Math.sin(a + 0.12) * r1);
    }
    ctx.fill();
  } else if (parts.hair === 'fpony') {
    // ポニーテール：うしろ上で むすんで たれる
    const px = hx + (view === 'side' ? -face : 0.7) * hr * 0.95;
    ctx.beginPath(); ctx.moveTo(px, headY - hr * 0.7); ctx.quadraticCurveTo(px + (view === 'side' ? -face : 1) * hr * 0.9, headY - hr * 0.2, px + (view === 'side' ? -face : 1) * hr * 0.5, headY + hr * 0.9);
    ctx.quadraticCurveTo(px + (view === 'side' ? -face : 1) * hr * 0.25, headY - hr * 0.1, px, headY - hr * 0.4); ctx.fill();
    ctx.fillStyle = '#d6302f'; dot(ctx, px, headY - hr * 0.6, hr * 0.12);
  } else if (parts.hair === 'sohatsu' || parts.hair === 'long') {
    // 総髪・長髪：うしろで まとめた ふさ
    ctx.beginPath(); ctx.ellipse(hx + back * hr * 0.98, headY - hr * 0.45, hr * 0.26, hr * 0.2, 0, 0, Math.PI * 2); ctx.fill();
  }
}

// かぶと飾り（前立て）。cx, cy＝ヘルメットの前の上、dir＝横向きのとき 1/-1、正面は 0
export function drawCrest(ctx, kind, cx, cy, hr, dir = 0, view = 'front') {
  ctx.save();
  ctx.translate(cx, cy);
  if (dir) ctx.scale(0.75, 1); // 横向きは少し細く
  const g = (c = GOLD) => { ctx.fillStyle = c; ctx.strokeStyle = GOLD_D; ctx.lineWidth = Math.max(1, hr * 0.05); };
  const s = hr;
  const path = (f) => { ctx.beginPath(); f(); ctx.fill(); ctx.stroke(); };
  switch (kind) {
    case 'kuwagata': g(); for (const k of [-1, 1]) path(() => { ctx.moveTo(k * s * 0.12, 0); ctx.quadraticCurveTo(k * s * 0.95, -s * 0.3, k * s * 0.8, -s * 1.25); ctx.lineTo(k * s * 0.62, -s * 1.2); ctx.quadraticCurveTo(k * s * 0.62, -s * 0.45, k * s * 0.02, -s * 0.12); }); break;
    case 'horns': g(); for (const k of [-1, 1]) path(() => { ctx.moveTo(k * s * 0.18, 0); ctx.quadraticCurveTo(k * s * 0.6, -s * 0.15, k * s * 0.55, -s * 0.95); ctx.quadraticCurveTo(k * s * 0.38, -s * 0.35, k * s * 0.02, -s * 0.12); }); break;
    case 'blade': g(); path(() => { ctx.moveTo(-s * 0.12, 0); ctx.lineTo(0, -s * 1.35); ctx.lineTo(s * 0.12, 0); }); break;
    case 'wheel': g(); path(() => ctx.arc(0, -s * 0.22, s * 0.24, 0, Math.PI * 2)); ctx.strokeStyle = GOLD_D; for (let i = 0; i < 4; i++) { ctx.beginPath(); const a = i * Math.PI / 4; ctx.moveTo(Math.cos(a) * s * 0.22, -s * 0.22 + Math.sin(a) * s * 0.22); ctx.lineTo(-Math.cos(a) * s * 0.22, -s * 0.22 - Math.sin(a) * s * 0.22); ctx.stroke(); } break;
    case 'sun': g('#e8462f'); ctx.strokeStyle = GOLD; path(() => ctx.arc(0, -s * 0.32, s * 0.32, 0, Math.PI * 2)); break;
    case 'fan': g(); path(() => { ctx.moveTo(0, 0); ctx.arc(0, 0, s * 0.62, -Math.PI * 0.82, -Math.PI * 0.18); ctx.closePath(); }); ctx.fillStyle = '#e8462f'; ctx.beginPath(); ctx.arc(0, -s * 0.38, s * 0.1, 0, Math.PI * 2); ctx.fill(); break;
    case 'star': g(); path(() => { for (let i = 0; i < 10; i++) { const r = i % 2 ? s * 0.14 : s * 0.34, a = -Math.PI / 2 + i * Math.PI / 5; ctx.lineTo(Math.cos(a) * r, -s * 0.3 + Math.sin(a) * r); } ctx.closePath(); }); break;
    case 'gourd': g(); path(() => { ctx.arc(0, -s * 0.16, s * 0.2, 0, Math.PI * 2); }); path(() => { ctx.arc(0, -s * 0.5, s * 0.14, 0, Math.PI * 2); }); ctx.fillStyle = '#d6302f'; ctx.fillRect(-s * 0.1, -s * 0.36, s * 0.2, s * 0.06); break;
    case 'eboshi': ctx.fillStyle = '#1a1a1a'; ctx.strokeStyle = GOLD; ctx.lineWidth = Math.max(1, s * 0.05); path(() => { ctx.moveTo(-s * 0.55, s * 0.15); ctx.lineTo(dir ? -dir * s * 0.2 : 0, -s * 1.6); ctx.lineTo(s * 0.55, s * 0.15); ctx.closePath(); }); break;
    case 'rokumon': ctx.fillStyle = '#d6302f'; ctx.fillRect(-s * 0.5, -s * 0.5, s, s * 0.46); g(); for (let i = 0; i < 6; i++) path(() => ctx.arc(-s * 0.32 + (i % 3) * s * 0.32, -s * 0.38 + Math.floor(i / 3) * s * 0.22, s * 0.09, 0, Math.PI * 2)); break;
    case 'cross': g(); ctx.fillRect(-s * 0.06, -s * 0.7, s * 0.12, s * 0.7); ctx.fillRect(-s * 0.26, -s * 0.52, s * 0.52, s * 0.12); break;
    case 'fern': ctx.strokeStyle = GOLD; ctx.lineWidth = Math.max(1.5, s * 0.1); for (const k of [-1, 1]) { ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(k * s * 0.9, -s * 0.2, k * s * 0.95, -s * 0.95); ctx.stroke(); for (let i = 1; i < 5; i++) { const u = i / 5; const px = k * s * 0.9 * u, py = -s * 0.95 * u * u; ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + k * s * 0.18, py - s * 0.1); ctx.stroke(); } } break;
    case 'antler': ctx.strokeStyle = '#7a4a1e'; ctx.lineWidth = Math.max(1.5, s * 0.11); for (const k of [-1, 1]) { ctx.beginPath(); ctx.moveTo(k * s * 0.1, 0); ctx.lineTo(k * s * 0.6, -s * 0.7); ctx.lineTo(k * s * 0.55, -s * 1.35); ctx.moveTo(k * s * 0.6, -s * 0.7); ctx.lineTo(k * s * 1.05, -s * 0.95); ctx.moveTo(k * s * 0.35, -s * 0.38); ctx.lineTo(k * s * 0.18, -s * 0.85); ctx.moveTo(k * s * 0.58, -s * 1.05); ctx.lineTo(k * s * 0.9, -s * 1.4); ctx.stroke(); } break;
    case 'moon': g(); path(() => { ctx.arc(0, -s * 0.15, s * 1.15, Math.PI * 1.08, Math.PI * 1.92); ctx.arc(0, s * 0.18, s * 1.05, Math.PI * 1.9, Math.PI * 1.1, true); ctx.closePath(); }); break;
    case 'ai': ctx.fillStyle = '#1a1a1a'; ctx.strokeStyle = GOLD; ctx.lineWidth = Math.max(1, s * 0.06); path(() => { rr(ctx, -s * 0.36, -s * 0.88, s * 0.72, s * 0.82, s * 0.1); }); ctx.fillStyle = GOLD; ctx.font = `bold ${Math.round(s * 0.66)}px serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('愛', 0, -s * 0.46); break;
    case 'plume': ctx.fillStyle = '#e8462f'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.bezierCurveTo(-s * 0.9, -s * 0.5, -s * 0.2, -s * 1.5, s * 0.6, -s * 1.55); ctx.bezierCurveTo(s * 0.1, -s * 1.1, s * 0.4, -s * 0.4, 0, 0); ctx.fill(); ctx.fillStyle = '#ffd04d'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.bezierCurveTo(-s * 0.5, -s * 0.5, 0, -s * 1.1, s * 0.4, -s * 1.2); ctx.bezierCurveTo(s * 0.05, -s * 0.8, s * 0.2, -s * 0.3, 0, 0); ctx.fill(); break;
    case 'caterpillar': ctx.fillStyle = '#3a2a1a'; for (let i = 0; i < 5; i++) dot(ctx, -s * 0.4 + i * s * 0.2, -s * 0.35 - Math.sin(i / 4 * Math.PI) * s * 0.25, s * 0.17); ctx.strokeStyle = '#3a2a1a'; ctx.lineWidth = Math.max(1, s * 0.04); for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2; ctx.beginPath(); ctx.moveTo(0, -s * 0.45); ctx.lineTo(Math.cos(a) * s * 0.62, -s * 0.45 + Math.sin(a) * s * 0.4); ctx.stroke(); } break;
    default: break;
  }
  ctx.restore();
}

// 紹介カード・名簿用：胸から上の絵（正面）。x, y＝左上、size＝正方形の一辺
export function drawBust(ctx, x, y, size, player, team) {
  ctx.save();
  ctx.beginPath(); ctx.rect(x, y, size, size); ctx.clip();
  const g = ctx.createLinearGradient(x, y, x, y + size);
  g.addColorStop(0, shade(team.color === '#eeeeee' ? team.sub : team.color, 0.35)); g.addColorStop(1, shade(team.color === '#eeeeee' ? team.sub : team.color, -0.35));
  ctx.fillStyle = g; ctx.fillRect(x, y, size, size);
  // 頭が まん中より少し下に来るように（上に かぶと飾りの場所をあける）
  const h = size * 1.2;
  drawPlayer(ctx, x + size / 2, y + size * 1.46, h, { uni: team.color, trim: team.sub, cap: shade(team.color, -0.25), look: player.look, front: true, pose: 'stand' });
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

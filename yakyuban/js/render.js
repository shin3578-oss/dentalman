// 盤の描画。真上から見た盤の座標 (x,y,z) を、奥が細く見える透視で画面に写す。
// 動かない芝・土・線・ポケットは別のキャンバスに1回だけ描いておき、毎コマはそれを貼って、動くものだけ描く。
import { BOARD, FENCE, fenceCoord } from './board.js';
import { BAT } from './bat.js';
import { BALL_R } from './physics.js';

const NEAR = BOARD.bottom, D = BOARD.bottom - BOARD.top;
const K = 0.282;                       // 奥の端で横幅が 1/(1+K)=0.78 倍
export function wOf(y) { return 1 + K * (NEAR - y) / D; }
// 透視の写し方（直線は直線のまま写る）
export function proj(x, y, z = 0) { const w = wOf(y); return { X: x / w, Y: (y - z) / w, w }; }

export const BASES = [{ x: 0, y: 0 }, { x: 108, y: -108 }, { x: 0, y: -216 }, { x: -108, y: -108 }, { x: 0, y: 0 }];
export const TEAM_COLOR = { player: { body: '#2f6fdc', cap: '#1d4fa8', skin: '#ffd9b3' }, cpu: { body: '#e0463a', cap: '#a8281e', skin: '#d9e2ea' } };
const POCKET_STYLE = {
  HR: { fill: '#ffcf3a', text: 'HR', ink: '#7a4b00' },
  '3B': { fill: '#ff9b3d', text: '3', ink: '#fff' },
  '2B': { fill: '#4fb3ff', text: '2', ink: '#fff' },
  '1B': { fill: '#6fd36a', text: 'ヒット', ink: '#fff' },
  OUT: { fill: '#8c8c96', text: 'アウト', ink: '#fff' },
};
const FONT = '"Hiragino Maru Gothic ProN","BIZ UDPGothic","Meiryo",sans-serif';

// 盤全体の写した範囲
const EXT = (() => {
  const a = proj(-BOARD.width / 2, BOARD.top), b = proj(BOARD.width / 2, NEAR);
  return { x0: -BOARD.width / 2 - 20, x1: BOARD.width / 2 + 20, y0: a.Y - 30, y1: b.Y + 24 };
})();
// カメラの2つの構え：near＝投球を大きく、far＝盤全体
const VIEWS = {
  near: { x0: -150, x1: 150, y0: proj(0, -215).Y, y1: proj(0, 58).Y },
  far: { x0: EXT.x0, x1: EXT.x1, y0: EXT.y0, y1: EXT.y1 },
};

function ellipseOnGround(ctx, x, y, r) {
  const c = proj(x, y), a = proj(x, y - r), b = proj(x, y + r);
  ctx.ellipse(c.X, c.Y, r / c.w, Math.abs(b.Y - a.Y) / 2, 0, 0, Math.PI * 2);
}
function polyOnGround(ctx, pts) {
  pts.forEach((p, i) => { const q = proj(p.x, p.y); if (i) ctx.lineTo(q.X, q.Y); else ctx.moveTo(q.X, q.Y); });
  ctx.closePath();
}
function fencePt(t, q) { const a = Math.PI + t * Math.PI; return { x: FENCE.cx + FENCE.rx * q * Math.cos(a), y: FENCE.cy + FENCE.ry * q * Math.sin(a) }; }
// フェンスの楕円の下半分（本塁側）の点。y > cy では楕円をやめ、ファウル線ぞいに本塁へ
function fieldOutline(q = 1) {
  const pts = [];
  for (let i = 0; i <= 60; i++) pts.push(fencePt(i / 60, q));
  return pts;
}

// 一度だけ描く盤（座標は写したあと、scale 倍の解像度）
function buildStatic(scale) {
  const W = Math.ceil((EXT.x1 - EXT.x0) * scale), H = Math.ceil((EXT.y1 - EXT.y0) * scale);
  const cv = (typeof OffscreenCanvas !== 'undefined') ? new OffscreenCanvas(W, H) : Object.assign(document.createElement('canvas'), { width: W, height: H });
  const c = cv.getContext('2d');
  c.setTransform(scale, 0, 0, scale, -EXT.x0 * scale, -EXT.y0 * scale);

  // 盤のふち（木わく）と土台
  const L = -BOARD.width / 2, R = BOARD.width / 2;
  c.fillStyle = '#7a4a24'; c.beginPath(); polyOnGround(c, [{ x: L - 16, y: BOARD.top - 16 }, { x: R + 16, y: BOARD.top - 16 }, { x: R + 16, y: NEAR + 16 }, { x: L - 16, y: NEAR + 16 }]); c.fill();
  // スタンド（観客は決まった模様の点。ちらつかない）
  c.fillStyle = '#2b3a55'; c.beginPath(); polyOnGround(c, [{ x: L, y: BOARD.top }, { x: R, y: BOARD.top }, { x: R, y: NEAR }, { x: L, y: NEAR }]); c.fill();
  const crowd = ['#f6d365', '#fda085', '#a1c4fd', '#ffffff', '#ff8a8a', '#b8f2a1'];
  let h = 12345;
  for (let y = BOARD.top + 8; y < -120; y += 14) {
    for (let x = L + 8; x < R; x += 13) {
      h = (h * 1103515245 + 12345) & 0x7fffffff;
      const c0 = fenceCoord(x, y);
      if (y < FENCE.cy ? c0.q < 1.08 : Math.abs(x) < FENCE.rx * 1.05) continue;
      const p = proj(x + (h % 5) - 2, y);
      c.fillStyle = crowd[h % crowd.length];
      c.beginPath(); c.arc(p.X, p.Y, 3.2 / p.w, 0, Math.PI * 2); c.fill();
    }
  }
  // 芝（しま模様）
  c.save();
  c.beginPath(); polyOnGround(c, [...fieldOutline(1.0), { x: FENCE.rx, y: 40 }, { x: -FENCE.rx, y: 40 }]); c.clip();
  c.fillStyle = '#3fa34d'; c.fillRect(EXT.x0, EXT.y0, EXT.x1 - EXT.x0, EXT.y1 - EXT.y0);
  c.fillStyle = '#48b257';
  for (let k = 0; k < 16; k += 2) {
    c.beginPath();
    const r0 = 60 + k * 45, r1 = r0 + 45, pts = [];
    for (let i = 0; i <= 24; i++) { const a = -Math.PI * 0.75 - Math.PI * 0.5 * (i / 24) + Math.PI; pts.push({ x: Math.cos(a + Math.PI) * r0, y: Math.sin(a + Math.PI) * r0 }); }
    for (let i = 24; i >= 0; i--) { const a = -Math.PI * 0.75 - Math.PI * 0.5 * (i / 24) + Math.PI; pts.push({ x: Math.cos(a + Math.PI) * r1, y: Math.sin(a + Math.PI) * r1 }); }
    polyOnGround(c, pts); c.fill();
  }
  c.restore();
  // 外野の下り坂（本塁から遠いほど暗く＝物理の坂と同じ場所）
  c.save(); c.beginPath(); polyOnGround(c, [...fieldOutline(1.0), { x: FENCE.rx, y: 40 }, { x: -FENCE.rx, y: 40 }]); c.clip();
  { const o = proj(0, 0), gr = c.createRadialGradient(o.X, o.Y, 280, o.X, o.Y, 640);
    gr.addColorStop(0, 'rgba(15,55,25,0)'); gr.addColorStop(1, 'rgba(15,55,25,0.30)');
    c.fillStyle = gr; c.fillRect(EXT.x0, EXT.y0, EXT.x1 - EXT.x0, EXT.y1 - EXT.y0); }
  c.restore();
  // 内野の土
  c.fillStyle = '#d8a46a';
  c.beginPath(); polyOnGround(c, [{ x: 0, y: 36 }, { x: 150, y: -110 }, { x: 0, y: -262 }, { x: -150, y: -110 }]); c.fill();
  c.fillStyle = '#48b257';
  c.beginPath(); polyOnGround(c, [{ x: 0, y: -40 }, { x: 74, y: -108 }, { x: 0, y: -176 }, { x: -74, y: -108 }]); c.fill();
  // マウンド
  c.fillStyle = '#d8a46a'; c.beginPath(); ellipseOnGround(c, 0, -172, 26); c.fill();
  c.fillStyle = '#fff'; c.beginPath(); polyOnGround(c, [{ x: -8, y: -176 }, { x: 8, y: -176 }, { x: 8, y: -173 }, { x: -8, y: -173 }]); c.fill();
  // ファウル線
  c.strokeStyle = '#fff'; c.lineWidth = 2.4; c.lineCap = 'round';
  for (const s of [-1, 1]) {
    const end = { x: s * FENCE.rx * Math.SQRT1_2 * 1.0, y: 0 };
    // ファウル線と楕円の交点を探す
    let lo = 0, hi = 600;
    for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; const c0 = fenceCoord(s * m, -m); if ((-m < FENCE.cy ? c0.q : 0) < 1 && Math.abs(s * m) < FENCE.rx) lo = m; else hi = m; }
    end.x = s * lo; end.y = -lo;
    const a = proj(0, 0), b = proj(end.x, end.y);
    c.beginPath(); c.moveTo(a.X, a.Y); c.lineTo(b.X, b.Y); c.stroke();
  }
  // ベース
  c.fillStyle = '#fff';
  for (const b of BASES.slice(1, 4)) { c.beginPath(); polyOnGround(c, [{ x: b.x, y: b.y + 7 }, { x: b.x + 7, y: b.y }, { x: b.x, y: b.y - 7 }, { x: b.x - 7, y: b.y }]); c.fill(); }
  // バッターボックスと本塁
  c.strokeStyle = 'rgba(255,255,255,0.85)'; c.lineWidth = 1.6;
  for (const s of [-1, 1]) { c.beginPath(); polyOnGround(c, [{ x: s * 22, y: -24 }, { x: s * 58, y: -24 }, { x: s * 58, y: 30 }, { x: s * 22, y: 30 }]); c.stroke(); }
  c.fillStyle = '#fff';
  c.beginPath(); polyOnGround(c, [{ x: -15, y: -6 }, { x: 15, y: -6 }, { x: 15, y: 4 }, { x: 0, y: 14 }, { x: -15, y: 4 }]); c.fill();
  // まきゅうの床のふち
  const F = BOARD.magicFloor;
  c.strokeStyle = 'rgba(80,40,10,0.18)'; c.lineWidth = 1;
  c.beginPath(); polyOnGround(c, [{ x: F.x, y: F.y }, { x: F.x + F.w, y: F.y }, { x: F.x + F.w, y: F.y + F.h }, { x: F.x, y: F.y + F.h }]); c.stroke();

  // フェンスぞいのポケット
  for (const p of BOARD.fencePockets) {
    const st = POCKET_STYLE[p.kind];
    const pts = [];
    for (let i = 0; i <= 8; i++) pts.push(fencePt(p.t0 + (p.t1 - p.t0) * i / 8, 1.0));
    for (let i = 8; i >= 0; i--) pts.push(fencePt(p.t0 + (p.t1 - p.t0) * i / 8, 0.935));
    c.fillStyle = st.fill; c.beginPath(); polyOnGround(c, pts); c.fill();
    c.strokeStyle = 'rgba(0,0,0,0.25)'; c.lineWidth = 1; c.stroke();
  }
  // フェンス（前の面）
  const outer = fieldOutline(1.0), top = outer.map(p => { const q = proj(p.x, p.y, FENCE.h * 1.4); return q; });
  c.fillStyle = '#1f5a34';
  c.beginPath();
  outer.forEach((p, i) => { const q = proj(p.x, p.y); if (i) c.lineTo(q.X, q.Y); else c.moveTo(q.X, q.Y); });
  for (let i = top.length - 1; i >= 0; i--) c.lineTo(top[i].X, top[i].Y);
  c.closePath(); c.fill();
  c.strokeStyle = '#ffe066'; c.lineWidth = 2;
  c.beginPath(); top.forEach((q, i) => (i ? c.lineTo(q.X, q.Y) : c.moveTo(q.X, q.Y))); c.stroke();
  // ポケットの文字（フェンスの面にかくれないよう後で描く）
  for (const p of BOARD.fencePockets) {
    const st = POCKET_STYLE[p.kind];
    const m = fencePt((p.t0 + p.t1) / 2, 0.962), q = proj(m.x, m.y);
    const size = (st.text.length > 2 ? 12 : 17) / q.w;
    c.fillStyle = st.ink; c.font = `bold ${size}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(st.text, q.X, q.Y);
  }
  // 野手の穴
  for (const f of BOARD.fielders) {
    c.fillStyle = 'rgba(0,0,0,0.12)'; c.beginPath(); ellipseOnGround(c, f.x, f.y, 34); c.fill();
    c.fillStyle = '#3b2a1c'; c.beginPath(); ellipseOnGround(c, f.x, f.y, f.holeR); c.fill();
    c.fillStyle = '#120b06'; c.beginPath(); ellipseOnGround(c, f.x, f.y + 3, f.holeR - 4); c.fill();
  }
  return { cv, scale };
}

// 人形（平たい紙の人形。足もとが (x,y)）
function drawDoll(ctx, x, y, s, col, opt = {}) {
  const p = proj(x, y), k = s / p.w;
  const lift = opt.lift || 0, lean = opt.lean || 0;
  ctx.save();
  ctx.translate(p.X, p.Y);
  ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.beginPath(); ctx.ellipse(0, 0, 9 * k, 3.5 * k, 0, 0, Math.PI * 2); ctx.fill();
  ctx.translate(lean * k, -lift * k);
  ctx.fillStyle = '#333'; ctx.fillRect(-5 * k, -8 * k, 3.5 * k, 8 * k); ctx.fillRect(1.5 * k, -8 * k, 3.5 * k, 8 * k);
  ctx.fillStyle = col.body; roundRect(ctx, -7 * k, -24 * k, 14 * k, 17 * k, 4 * k); ctx.fill();
  ctx.fillStyle = col.skin; ctx.beginPath(); ctx.arc(0, -30 * k, 7 * k, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = col.cap; ctx.beginPath(); ctx.arc(0, -32 * k, 7.2 * k, Math.PI, 0); ctx.fill();
  ctx.fillRect(-2 * k, -33 * k, 11 * k, 2.6 * k);
  if (opt.arm !== undefined) {   // 投手の腕
    ctx.strokeStyle = col.skin; ctx.lineWidth = 3 * k; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(5 * k, -20 * k); ctx.lineTo((5 + 9 * Math.cos(opt.arm)) * k, (-20 - 9 * Math.sin(opt.arm)) * k); ctx.stroke();
  }
  ctx.restore();
}
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let W = 0, H = 0, dpr = 1, stat = null;
  const cam = { x: 0, y: 0, z: 1, init: false };

  function fit(view) {
    const pad = 8;
    let v = view;
    // 横長の画面では、投球の構えでも内野まで見せる
    if (view === VIEWS.near && W > H * 0.9) v = { ...view, y0: proj(0, -330).Y };
    let z = Math.min((W - pad * 2) / (v.x1 - v.x0), (H - pad * 2) / (v.y1 - v.y0));
    if (view !== VIEWS.far) z = Math.min(z, 1.65 * fitZ(VIEWS.far));
    return clampCam({ x: (v.x0 + v.x1) / 2, y: (v.y0 + v.y1) / 2, z });
  }
  function fitZ(v) { return Math.min((W - 16) / (v.x1 - v.x0), (H - 16) / (v.y1 - v.y0)); }
  // 盤の外（木の台）が大きく見えないよう、見える範囲を盤の中に収める
  function clampCam(c) {
    const hw = W / 2 / c.z, hh = H / 2 / c.z;
    if (hw * 2 < EXT.x1 - EXT.x0) c.x = Math.max(EXT.x0 + hw, Math.min(EXT.x1 - hw, c.x)); else c.x = (EXT.x0 + EXT.x1) / 2;
    if (hh * 2 < EXT.y1 - EXT.y0) c.y = Math.max(EXT.y0 + hh, Math.min(EXT.y1 - hh, c.y)); else c.y = (EXT.y0 + EXT.y1) / 2;
    return c;
  }
  function resize() {
    const r = canvas.getBoundingClientRect();
    dpr = Math.min(2, window.devicePixelRatio || 1);
    W = Math.max(1, r.width); H = Math.max(1, r.height);
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    const zMax = Math.max(fit(VIEWS.near).z, fit(VIEWS.far).z);
    stat = buildStatic(Math.min(3, zMax * dpr * 1.05));
    cam.init = false;
  }

  function draw(g, fx = {}, dt = 1 / 60) {
    if (!stat) resize();
    const far = ['batted', 'call'].includes(g.phase) && g.ball;
    const tgt = fit(far ? VIEWS.far : VIEWS.near);
    if (fx.zoom) { tgt.z *= fx.zoom.z; tgt.x = tgt.x * 0.3 + fx.zoom.x * 0.7; tgt.y = tgt.y * 0.3 + fx.zoom.y * 0.7; clampCam(tgt); }
    const k = cam.init ? 1 - Math.exp(-dt * (far ? 3.2 : 4.5)) : 1;
    cam.x += (tgt.x - cam.x) * k; cam.y += (tgt.y - cam.y) * k; cam.z += (tgt.z - cam.z) * k; cam.init = true;
    const shake = fx.shake || { x: 0, y: 0 };

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#5a3a1e'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    const z = cam.z * dpr;
    ctx.setTransform(z, 0, 0, z, (W / 2 - cam.x * cam.z + shake.x) * dpr, (H / 2 - cam.y * cam.z + shake.y) * dpr);
    ctx.drawImage(stat.cv, EXT.x0, EXT.y0, stat.cv.width / stat.scale, stat.cv.height / stat.scale);

    const fieldTeam = g.side() === 'player' ? 'cpu' : 'player';
    const batTeam = g.side();
    // まきゅうの床
    if (g.magicT !== null && g.pitch) {
      const u = Math.min(1, (g.pitch.t - g.magicT) / 0.06);
      const F = BOARD.magicFloor;
      ctx.fillStyle = `rgba(10,5,20,${0.85 * u})`;
      ctx.beginPath(); polyOnGround(ctx, [{ x: F.x, y: F.y }, { x: F.x + F.w, y: F.y }, { x: F.x + F.w, y: F.y + F.h }, { x: F.x, y: F.y + F.h }]); ctx.fill();
    }
    // 投げる前：ねらった通りのボールの道（点線と矢じり）
    const pv = g.previewPath ? g.previewPath() : null;
    if (pv && pv.length > 2) {
      const sp = pv.map(q => proj(q.x, q.y));
      ctx.save();
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 5.5; ctx.setLineDash([]);
      ctx.beginPath(); sp.forEach((q, i) => (i ? ctx.lineTo(q.X, q.Y + 1) : ctx.moveTo(q.X, q.Y + 1))); ctx.stroke();
      ctx.strokeStyle = '#ffe066'; ctx.lineWidth = 3.5; ctx.setLineDash([7, 6]);
      ctx.beginPath(); sp.forEach((q, i) => (i ? ctx.lineTo(q.X, q.Y) : ctx.moveTo(q.X, q.Y))); ctx.stroke();
      ctx.setLineDash([]);
      const e = sp[sp.length - 1], d = sp[Math.max(0, sp.length - 6)];
      const ang = Math.atan2(e.Y - d.Y, e.X - d.X);
      ctx.fillStyle = '#ffe066';
      ctx.beginPath(); ctx.moveTo(e.X + Math.cos(ang) * 9, e.Y + Math.sin(ang) * 9);
      ctx.lineTo(e.X + Math.cos(ang + 2.4) * 9, e.Y + Math.sin(ang + 2.4) * 9);
      ctx.lineTo(e.X + Math.cos(ang - 2.4) * 9, e.Y + Math.sin(ang - 2.4) * 9);
      ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    // 野手（投手以外）
    for (const f of BOARD.fielders) {
      if (f.pos === 'P') continue;
      drawDoll(ctx, f.x, f.y - f.holeR - 4, 1.0, TEAM_COLOR[fieldTeam]);
    }
    // 投手（ふりかぶりで足を上げる＝打つタイミングの手がかり）
    let lift = 0, arm = -Math.PI / 2, lean = 0;
    if (g.phase === 'windup') {
      const u = g.t / 0.9;
      lift = Math.sin(Math.min(1, u / 0.75) * Math.PI) * 7;
      arm = -Math.PI / 2 + Math.min(1, u / 0.75) * Math.PI * 1.3;
      lean = u > 0.75 ? (u - 0.75) * 20 : 0;
    } else if (g.phase === 'pitch' && g.pitch && g.pitch.t < 0.25) { arm = Math.PI * 0.1; lean = 5; }
    const px = g.curPitX || 0;   // 投手はプレートの上で左右に動ける
    drawDoll(ctx, px, -182, 1.05, TEAM_COLOR[fieldTeam], { lift, arm, lean: 0 });
    if (g.phase === 'windup' || g.phase === 'aim' || g.phase === 'intro') {
      const p = proj(px, -186, 26 + lift * 0.8);
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(p.X + 7, p.Y, 3.6 / p.w, 0, Math.PI * 2); ctx.fill();
    }
    // 捕手
    drawDoll(ctx, 0, 44, 0.95, TEAM_COLOR[fieldTeam]);
    // 走者
    const runnerPos = [];
    if (g.phase === 'call' && g.runners.length) {
      for (const r of g.runners) {
        const prog = Math.min(r.to, r.from + g.runT / 0.3);
        if (prog >= 4) continue;
        const i = Math.floor(prog), f = prog - i, a = BASES[i], b = BASES[Math.min(4, i + 1)];
        runnerPos.push({ x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, hop: Math.abs(Math.sin(g.runT * 18)) * 3 });
      }
    } else {
      g.rs.bases.forEach((on, i) => { if (on) runnerPos.push({ ...BASES[i + 1], hop: 0 }); });
    }
    for (const r of runnerPos) drawDoll(ctx, r.x, r.y + 6, 0.95, TEAM_COLOR[batTeam], { lift: r.hop });
    // 打者とバット
    const showBatter = !(g.phase === 'call' && g.runners.some(r => r.from === 0));
    if (showBatter) {
      const ox = g.bat.ox || 0;   // 打者はバッターボックスの中で左右に動ける
      drawDoll(ctx, -54 + ox, 16, 1.1, TEAM_COLOR[batTeam]);
      const th = g.bat.theta, pv = { x: BAT.pivot.x + ox, y: BAT.pivot.y };
      const a = proj(pv.x, pv.y, 9), b = proj(pv.x + Math.cos(th) * BAT.len, pv.y + Math.sin(th) * BAT.len, 9);
      const sa = proj(pv.x, pv.y), sb = proj(pv.x + Math.cos(th) * BAT.len, pv.y + Math.sin(th) * BAT.len);
      ctx.strokeStyle = 'rgba(0,0,0,0.22)'; ctx.lineCap = 'round'; ctx.lineWidth = 6 / a.w;
      ctx.beginPath(); ctx.moveTo(sa.X, sa.Y); ctx.lineTo(sb.X, sb.Y); ctx.stroke();
      const grad = ctx.createLinearGradient(a.X, a.Y, b.X, b.Y);
      grad.addColorStop(0, '#8a5a2b'); grad.addColorStop(0.55, '#e8b878'); grad.addColorStop(1, '#f3cf95');
      ctx.strokeStyle = grad; ctx.lineWidth = 7 / a.w;
      ctx.beginPath(); ctx.moveTo(a.X, a.Y); ctx.lineTo(b.X, b.Y); ctx.stroke();
      // 芯のしるし
      const m0 = 0.6, m1 = 0.9;
      const c0 = proj(pv.x + Math.cos(th) * BAT.len * m0, pv.y + Math.sin(th) * BAT.len * m0, 9);
      const c1 = proj(pv.x + Math.cos(th) * BAT.len * m1, pv.y + Math.sin(th) * BAT.len * m1, 9);
      ctx.strokeStyle = 'rgba(255,120,60,0.55)'; ctx.lineWidth = 3 / a.w;
      ctx.beginPath(); ctx.moveTo(c0.X, c0.Y); ctx.lineTo(c1.X, c1.Y); ctx.stroke();
    }
    // 球
    const ball = g.ball || (g.pitch && g.phase !== 'intro' ? g.pitch.ball : null);
    if (ball && !ball.gone) {
      const r = BALL_R * 1.15;
      if (ball.inHole) {
        const s = proj(ball.x, ball.y);
        ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.beginPath(); ctx.arc(s.X, s.Y + 2 / s.w, r * 0.55 / s.w, 0, Math.PI * 2); ctx.fill();
      } else {
        const s = proj(ball.x, ball.y), p = proj(ball.x, ball.y, ball.z);
        const grow = 1 + Math.min(0.8, ball.z / 120);
        ctx.fillStyle = `rgba(0,0,0,${Math.max(0.12, 0.3 - ball.z / 600)})`;
        ctx.beginPath(); ctx.ellipse(s.X, s.Y, r / s.w, r * 0.55 / s.w, 0, 0, Math.PI * 2); ctx.fill();
        const rr = r * grow / p.w;
        const gr = ctx.createRadialGradient(p.X - rr * 0.35, p.Y - rr * 0.35, rr * 0.1, p.X, p.Y, rr);
        gr.addColorStop(0, '#ffffff'); gr.addColorStop(1, '#d9dde6');
        ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(p.X, p.Y, rr, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#e0463a'; ctx.lineWidth = rr * 0.18;
        ctx.beginPath(); ctx.arc(p.X - rr * 0.9, p.Y, rr * 0.75, -0.6, 0.6); ctx.stroke();
        ctx.beginPath(); ctx.arc(p.X + rr * 0.9, p.Y, rr * 0.75, Math.PI - 0.6, Math.PI + 0.6); ctx.stroke();
      }
    }
    if (fx.drawWorld) fx.drawWorld(ctx, proj);
    // 白い光
    if (fx.flash > 0) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = `rgba(255,255,255,${fx.flash})`; ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
  }

  // 画面の点（CSS px）→ 盤の座標（地面）。テストとデバッグ用
  function toScreen(x, y, z = 0) {
    const p = proj(x, y, z);
    return { x: W / 2 + (p.X - cam.x) * cam.z, y: H / 2 + (p.Y - cam.y) * cam.z };
  }
  return { resize, draw, toScreen, cam };
}

// 3Dの選手に貼る絵（顔・かぶと飾り・足もとの影）。2Dの絵の部品（chara.js）をそのまま使う
import * as THREE from '../vendor/three.module.js';
import { drawFace, drawCrest } from '../chara.js';

const hasDOM = typeof document !== 'undefined';
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const tex = (c) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };

// 顔の絵の範囲：頭の中心から半径 FACE_SPAN×R の正方形（頭の前に貼る板の UV と合わせる）
export const FACE_SPAN = 1.1;

// 目・まゆ・ほお・眼帯・口。ひげは形で作るので、ここでは描かない
export function makeFaceTexture(look) {
  if (!hasDOM) return null;
  const N = 256, c = canvas(N, N), ctx = c.getContext('2d');
  const parts = { ...(look.parts || {}), beard: 'none' };
  const hr = N / (2 * FACE_SPAN);
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  drawFace(ctx, N / 2, N / 2, hr, parts, look.hair || '#2b2b2b', false, 1, '#000');
  // 口：小さな笑い口（ひげの濃い人は ひげで かくれる）
  const full = (look.parts || {}).beard === 'full';
  if (!full) {
    ctx.strokeStyle = '#7a3a2a'; ctx.lineWidth = hr * 0.06;
    ctx.beginPath(); ctx.arc(N / 2, N / 2 + hr * 0.44, hr * 0.13, Math.PI * 0.15, Math.PI * 0.85); ctx.stroke();
  }
  return tex(c);
}

// かぶと飾り：種類ごとに1枚を全員で使い回す
const crestCache = new Map();
export const CREST_PX = { size: 256, s: 70, ax: 128, ay: 220 }; // 板の大きさ・頭の大きさ（px）・付け根の位置
export function makeCrestTexture(kind) {
  if (!hasDOM) return null;
  if (crestCache.has(kind)) return crestCache.get(kind);
  const { size, s, ax, ay } = CREST_PX, c = canvas(size, size), ctx = c.getContext('2d');
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  drawCrest(ctx, kind, ax, ay, s, 0, 'front');
  const t = tex(c); crestCache.set(kind, t); return t;
}

// 足もとの丸い影（全員で1枚）
let shadowTex = null;
export function makeShadowTexture() {
  if (!hasDOM) return null;
  if (shadowTex) return shadowTex;
  const N = 64, c = canvas(N, N), ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(N / 2, N / 2, 0, N / 2, N / 2, N / 2);
  g.addColorStop(0, 'rgba(0,0,0,0.42)'); g.addColorStop(0.6, 'rgba(0,0,0,0.25)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, N, N);
  shadowTex = tex(c); return shadowTex;
}

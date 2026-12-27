// 投手の動き（右投げで書き、左投げは鏡写し）。root から見て +z＝本塁、+x＝投手の左（1るい側）
// 節目：構え→（振りかぶり）→足上げ→ため→踏み出し（腰が先に開く）→腕のしなり（ひじが前・手が遅れる）→リリース→余韻→守りの構え
// 区間の緩急：ため＝in（ゆっくり出る）・振り＝out（ゆっくり止まる）・足上げの頂点＝hold（一瞬止まる）
import { makeSolve, mirrorClip } from './util.js';

// ちびキャラの体で手が届く、球を放す手の位置（右投げ・root から見て）。試合の計算の releasePoint は本物の人の高さのまま
export const HAND_REL = { over: [-0.28, 1.17, 1.17], side: [-0.40, 0.95, 1.10], under: [-0.40, 0.50, 1.22] };

// 投げ方ごとの、踏み出しから先のちがい
const ARM = {
  over: {
    strike: { hdR: [-0.26, 1.10, 0.32], peR: [-0.70, 1.00, 0.45] },
    mer: { hdR: [-0.34, 1.18, 0.70], peR: [-0.55, 1.00, 1.10] }, merTrunk: { hips: [0.22, 0, 0], spine: [0.10, 0.0, 0], chest: [0.14, -0.10, 0] },
    relTrunk: { hips: [0.12, 0.25, 0], spine: [0.05, 0.05, 0], chest: [0.12, 0.25, 0] }, peRel: [-0.55, 1.05, 0.95],
    follow: { hdR: [0.26, 0.48, 1.02] }, drop: 0,
  },
  side: {
    strike: { hdR: [-0.36, 0.92, 0.30], peR: [-0.75, 0.90, 0.40] },
    mer: { hdR: [-0.40, 0.98, 0.62], peR: [-0.45, 0.90, 1.00] }, merTrunk: { hips: [0.18, 0.05, 0], spine: [0.06, 0, -0.20], chest: [0.06, -0.15, -0.20] },
    relTrunk: { hips: [0.26, 0.35, 0], spine: [0.08, 0.05, -0.25], chest: [0.16, 0.35, -0.22] }, peRel: [-0.75, 0.95, 0.85],
    follow: { hdR: [0.32, 0.70, 0.92] }, drop: 0.02,
  },
  under: {
    strike: { hdR: [-0.32, 0.75, 0.25], peR: [-0.70, 0.80, 0.30] },
    mer: { hdR: [-0.38, 0.62, 0.68], peR: [-0.50, 0.70, 1.00] }, merTrunk: { hips: [0.42, 0.05, 0], spine: [0.20, 0, -0.10], chest: [0.30, -0.10, -0.12] },
    relTrunk: { hips: [0.50, 0.30, 0], spine: [0.22, 0.05, -0.10], chest: [0.36, 0.25, -0.10] }, peRel: [-0.62, 0.62, 0.80],
    follow: { hdR: [0.10, 0.95, 1.05] }, drop: 0.10,
  },
};

const STAND_HEAD = (hipsY) => [0, -hipsY * 0.9, 0];   // 頭はいつも本塁を見る

function deliveryKeys(style, t0, speed) {
  // 足上げの頂点（t0）から先の節目。speed：set のときは少し速い
  const A = ARM[style], d = A.drop, s = speed;
  const t = (x) => t0 + x * s;
  return [
    { t: t(0.00), ease: 'hold', root: [0, -0.03, -0.04], pose: { hips: [0, -1.5, 0], spine: [-0.04, 0, 0], chest: [-0.04, -0.05, 0], head: STAND_HEAD(-1.55) },
      ik: { ftL: [-0.06, 0.56, 0.04], pkL: [-0.45, 0.78, 0.40], ftR: [-0.02, 0.06, 0.02], hdL: [-0.22, 1.06, 0.02], hdR: [-0.24, 1.04, -0.03], peL: [0.2, 0.9, -0.3], peR: [-0.3, 0.8, -0.4] } },
    { t: t(0.12), ease: 'in', pose: {} },
    // ため→踏み出し：体が本塁へ進み、手が割れる（グラブは本塁へ、投げる手は下からうしろへ）
    { t: t(0.34), ease: 'inout', root: [0, -0.08, 0.30], pose: { hips: [0, -1.38, 0.06], spine: [0, -0.05, 0], chest: [0, -0.05, 0], head: STAND_HEAD(-1.45) },
      ik: { ftL: [0.04, 0.26, 0.70], pkL: [-0.3, 0.5, 0.95], hdL: [0.12, 1.06, 0.52], peL: [0.55, 1.05, 0.30], hdR: [-0.22, 0.72, -0.22], peR: [-0.55, 1.0, -0.10] } },
    // 着地：腰が先に開き、肩はまだ閉じている（腰と肩のねじれ）
    { t: t(0.50), ease: 'in', root: [0, -0.16 - d, 0.62], pose: { hips: [0.10, -0.70, 0], spine: [0.05, -0.20, 0], chest: [0, -0.40, 0], head: STAND_HEAD(-1.30) },
      ik: { ftL: [0.10, 0.06, 1.20], ftR: [-0.06, 0.08, 0.10], hdL: [0.20, 1.00, 0.95], peL: [0.55, 1.05, 0.70], ...A.strike } },
    // 腕のしなり：ひじが前に出て、手はいちばん遅れる
    { t: t(0.60), ease: 'out', root: [0, -0.13 - d, 0.70], pose: { ...A.merTrunk, head: [0, 0.1, 0] },
      ik: { ...A.mer, hdL: [0.22, 0.88, 0.60], peL: [0.5, 0.8, 0.4], ftR: [-0.06, 0.12, 0.20] } },
    // リリース
    { t: t(0.65), ease: 'out', root: [0, -0.10 - d, 0.76], pose: { ...A.relTrunk, head: [0, -0.2, 0] },
      ik: { hdR: HAND_REL[style], peR: A.peRel, hdL: [0.20, 0.80, 0.50] } },
    // 余韻：腕は体の反対側へ振り抜け、うしろ足がはね上がる
    { t: t(0.92), ease: 'inout', root: [0, -0.20 - d, 0.86], pose: { hips: [0.32, 0.55, 0], spine: [0.10, 0.05, 0], chest: [0.24, 0.30, 0], head: [-0.15, -0.55, 0] },
      ik: { ...A.follow, peR: [-0.1, 0.9, 1.2], hdL: [0.25, 0.85, 0.35], ftR: [-0.05, 0.36, 0.55], pkR: [-0.3, 0.6, 1.2] } },
    // 守りの構え
    { t: t(1.40), ease: 'linear', root: [0, -0.12, 0.92], pose: { hips: [0.15, 0.10, 0], spine: [0.05, 0, 0], chest: [0.10, 0, 0], head: [-0.05, -0.1, 0] },
      ik: { ftR: [-0.25, 0.06, 1.0], ftL: [0.18, 0.06, 1.18], hdL: [0.18, 0.82, 1.28], hdR: [-0.12, 0.82, 1.22], peL: [0.6, 0.7, 0.9], peR: [-0.6, 0.7, 0.9] } },
  ];
}

function windupKeys() {
  return [
    { t: 0.00, ease: 'inout', root: [0, -0.05, 0], pose: { hips: [0, 0, 0], spine: [0, 0, 0], chest: [0.04, 0, 0], head: [0, 0, 0] },
      ik: { ftL: [0.12, 0.06, 0.02], ftR: [-0.12, 0.06, 0], hdL: [0.05, 0.96, 0.26], hdR: [-0.05, 0.96, 0.26], peL: [0.5, 0.8, -0.2], peR: [-0.5, 0.8, -0.2] } },
    // ふりかぶり：左足をうしろへ引き、両手を頭の上へ
    { t: 0.32, ease: 'inout', root: [0, -0.06, -0.06], pose: { hips: [0, -0.30, 0], chest: [-0.06, 0, 0], head: [0, 0.28, 0] },
      ik: { ftL: [0.15, 0.06, -0.22], hdL: [0.04, 1.42, 0.10], hdR: [-0.04, 1.42, 0.10], peL: [0.5, 1.3, 0.3], peR: [-0.5, 1.3, 0.3] } },
    // 軸足を板に沿わせて回る
    { t: 0.62, ease: 'in', root: [0, -0.05, 0], pose: { hips: [0, -1.20, 0], chest: [0, -0.1, 0], head: STAND_HEAD(-1.3) },
      ik: { ftR: [-0.04, 0.06, 0.05], ftL: [0.10, 0.10, -0.05], hdL: [-0.18, 1.12, 0.05], hdR: [-0.20, 1.10, -0.02], peL: [0.2, 1.0, -0.3], peR: [-0.3, 0.9, -0.4] } },
  ];
}

function setKeys() {
  // セット：横を向いて、手はベルトの高さで止まる
  return [
    { t: 0.00, ease: 'hold', root: [0, -0.06, 0], pose: { hips: [0, -1.45, 0], spine: [0, 0, 0], chest: [0.04, -0.05, 0], head: STAND_HEAD(-1.5) },
      ik: { ftL: [0.0, 0.06, 0.26], ftR: [-0.02, 0.06, 0.0], hdL: [-0.20, 0.90, 0.06], hdR: [-0.22, 0.88, 0.0], peL: [0.2, 0.8, -0.3], peR: [-0.3, 0.75, -0.4] } },
    { t: 0.20, ease: 'in', pose: {} },
  ];
}

const cache = new Map();
// style：'over'|'side'|'under'、mode：'windup'（走者なし・振りかぶる）|'set'（走者あり・小さく速い）、hand：'R'|'L'
export function pitchClip(style = 'over', mode = 'windup', hand = 'R') {
  const key = style + mode + hand;
  if (cache.has(key)) return cache.get(key);
  let keys, t0, sp;
  if (mode === 'set') { keys = setKeys(); t0 = 0.36; sp = 0.82; }
  else { keys = windupKeys(); t0 = 0.95; sp = 1; }
  // set は足上げを低く（クイック）
  const dk = deliveryKeys(style, t0, sp);
  if (mode === 'set') { dk[0].ik = { ...dk[0].ik, ftL: [-0.04, 0.26, 0.16], pkL: [-0.5, 0.45, 0.4] }; dk[1].t = t0 + 0.04; }
  keys = keys.concat(dk);
  const rel = dk[5].t;
  let clip = { name: `pitch-${style}-${mode}`, dur: dk[dk.length - 1].t, keys, marks: { release: rel, lift: t0 }, solve: makeSolve() };
  if (hand === 'L') clip = mirrorClip(clip, makeSolve());
  cache.set(key, clip);
  return clip;
}

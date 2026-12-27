// 捕手の動き。root から見て +z＝投手の方。グラブは左手（捕手は全員右投げとして描く）
// catch のときは rig.reach.L に球の来た場所を入れると、グラブがそこへ出る
import { makeSolve } from './util.js';

const CROUCH = {
  root: [0, -0.40, -0.02], pose: { hips: [0.30, 0, 0], spine: [0.12, 0, 0], chest: [0.10, 0, 0], head: [-0.25, 0, 0] },
  ik: { ftL: [0.26, 0.06, 0.02], ftR: [-0.26, 0.06, 0.0], pkL: [0.75, 0.45, 0.55], pkR: [-0.75, 0.45, 0.55], hdL: [0.10, 0.62, 0.48], peL: [0.6, 0.45, 0.1], hdR: [-0.22, 0.38, 0.12], peR: [-0.6, 0.5, -0.2] },
};

const cache = new Map();
// kind：'set'（構え・くり返し）|'catch'（印 catch）|'return'（立って投手へ返す・印 throw）
export function catcherClip(kind = 'set') {
  if (cache.has(kind)) return cache.get(kind);
  let keys, marks;
  if (kind === 'set') {
    keys = [{ t: 0, ease: 'inout', ...CROUCH }, { t: 0.8, ease: 'inout', ik: { hdL: [0.11, 0.64, 0.50] } }, { t: 1.6, ease: 'linear', ik: { hdL: [0.10, 0.62, 0.48] } }];
    marks = { loop: 0 };
  } else if (kind === 'catch') {
    // 球を待って一瞬で寄せ、捕ったら少し押し返して止める（キャッチャーの「止める」）
    keys = [
      { t: 0, ease: 'in', ...CROUCH },
      { t: 0.10, ease: 'out', ik: { hdL: [0.10, 0.62, 0.55] } },
      { t: 0.16, ease: 'hold', ik: { hdL: [0.10, 0.62, 0.50] }, pose: { chest: [0.06, 0, 0] } },
      { t: 0.50, ease: 'linear', pose: {} },
    ];
    marks = { catch: 0.10 };
  } else {
    keys = [
      { t: 0, ease: 'inout', ...CROUCH },
      { t: 0.32, ease: 'in', root: [0, -0.18, 0], pose: { hips: [0.10, -0.6, 0], spine: [0.04, 0, 0], chest: [0, -0.2, 0], head: [0, 0.7, 0] },
        ik: { ftL: [0.22, 0.06, 0.12], ftR: [-0.24, 0.06, -0.05], hdL: [0.15, 0.95, 0.35], hdR: [-0.30, 1.05, -0.12], peR: [-0.65, 1.0, -0.05] } },
      { t: 0.48, ease: 'out', root: [0, -0.12, 0.06], pose: { hips: [0.12, 0.2, 0], chest: [0.12, 0.25, 0], head: [0, -0.1, 0] },
        ik: { hdR: [-0.15, 1.00, 0.45], peR: [-0.5, 0.95, 0.3], hdL: [0.25, 0.85, 0.15] } },
      { t: 0.85, ease: 'linear', root: [0, -0.06, 0.06], pose: { hips: [0.05, 0, 0], chest: [0.05, 0, 0], head: [0, 0, 0] }, ik: { hdR: [-0.10, 0.80, 0.30], hdL: [0.15, 0.85, 0.25] } },
    ];
    marks = { throw: 0.48 };
  }
  const clip = { name: 'catcher-' + kind, dur: keys[keys.length - 1].t, keys, marks, solve: makeSolve() };
  cache.set(kind, clip);
  return clip;
}

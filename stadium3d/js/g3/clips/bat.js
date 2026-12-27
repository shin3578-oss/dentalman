// 打者の動き（右打ちで書き、左打ちは鏡写し）。root から見て +z＝本塁の上、+x＝打者の左（投手の方）
// 節目：構え→足上げ（ため：手がうしろへ下がる）→踏み込み（腰はまだ閉じる）→腰→肩→腕→振り切り（hold）
import { makeSolve, mirrorClip } from './util.js';

// 打者のタイプで構えを変える：power＝手が高くバットを立てる、meet＝手が低くバットを寝かせる、speed＝少し前かがみ
const TYPE = {
  power: { hand: [-0.17, 1.18, 0.10], bat: [-0.25, 0.85, -0.45], crouch: -0.06, wide: 0.32 },
  meet: { hand: [-0.16, 1.06, 0.14], bat: [-0.35, 0.70, -0.62], crouch: -0.10, wide: 0.30 },
  speed: { hand: [-0.15, 1.04, 0.16], bat: [-0.30, 0.75, -0.58], crouch: -0.13, wide: 0.27 },
};
const HEAD_ON_PITCHER = [0, 1.20, 0];   // 顔は投手へ（角度は胸からの相対）

function stancePose(T) {
  return {
    root: [0, T.crouch, 0], pose: { hips: [0.05, 0, 0], spine: [0.06, 0, 0], chest: [0.08, 0.05, 0], head: HEAD_ON_PITCHER },
    ik: { ftL: [T.wide, 0.06, 0.02], ftR: [-T.wide, 0.06, 0], hdR: T.hand, peR: [-0.6, 0.95, -0.15] }, dir: { bat: T.bat },
  };
}
const add = (a, b) => a.map((v, i) => v + b[i]);

function swingKeys(T, kind) {
  const S = stancePose(T), miss = kind === 'miss';
  return [
    { t: 0.00, ease: 'inout', ...S },
    // 足上げ＝ため：腰と肩を捕手の方へねじり、手をうしろへ引く
    { t: 0.12, ease: 'in', root: [-0.04, T.crouch + 0.02, 0], pose: { hips: [0.05, -0.25, 0], chest: [0.08, -0.12, 0], head: [0, 1.62, 0] },
      ik: { ftL: [T.wide - 0.08, 0.20, 0.03], pkL: [T.wide, 0.5, 0.5], hdR: add(T.hand, [-0.14, 0.0, -0.06]) }, dir: { bat: add(T.bat, [0.05, 0, -0.25]) } },
    // 踏み込み：前足が着く。腰は少し戻るが肩は閉じたまま（ねじれ）
    { t: 0.26, ease: 'in', root: [0.06, T.crouch - 0.04, 0], pose: { hips: [0.05, -0.12, 0], chest: [0.10, -0.24, 0], head: [0, 1.61, 0] },
      ik: { ftL: [T.wide + 0.16, 0.06, 0.05], hdR: add(T.hand, [-0.13, -0.04, -0.06]) }, dir: { bat: add(T.bat, [0, 0, -0.2]) } },
    // 腰が回る：バットはまだうしろに寝ている（遅れて出る）
    { t: 0.32, ease: 'out', root: [0.08, T.crouch - 0.06, 0], pose: { hips: [0.05, 0.70, 0], chest: [0.12, -0.60, 0], head: [0, 1.10, 0] },
      ik: { hdR: [-0.08, 0.98, 0.26], peR: [-0.35, 0.80, 0.10] }, dir: { bat: [-0.85, 0.35, -0.30] } },
    // 当たる：バットが本塁の上に出る（空振りはわずかに上を通る）
    { t: 0.37, ease: 'out', root: [0.09, T.crouch - 0.07, 0], pose: { hips: [0.05, 1.05, 0], chest: [0.12, -0.10, 0], head: [0, -0.65, 0] },
      ik: { hdR: [0.10, 0.92, 0.42], peR: [-0.20, 0.75, 0.40] }, dir: { bat: miss ? [0.12, 0.05, 0.99] : [0.15, -0.08, 0.98] } },
    // 振り切り：バットが前の肩の上を回ってうしろへ
    { t: 0.50, ease: 'hold', root: [0.10, T.crouch - 0.04, 0], pose: { hips: [0.05, 1.45, 0], chest: [0.08, 0.25, 0], head: [0, -1.0, 0] },
      ik: { hdR: [0.24, 1.18, 0.12], peR: [0.0, 0.95, 0.55], ftR: [-T.wide + 0.08, 0.10, 0.06] }, dir: { bat: miss ? [-0.30, 0.20, -0.93] : [-0.45, 0.55, -0.70] } },
    { t: miss ? 0.80 : 0.90, ease: 'linear', pose: {} },
  ];
}

function takeKeys(T) {
  const S = stancePose(T);
  return [
    { t: 0.00, ease: 'inout', ...S },
    { t: 0.12, ease: 'in', root: [-0.04, T.crouch + 0.02, 0], pose: { hips: [0.05, -0.25, 0], chest: [0.08, -0.12, 0], head: [0, 1.62, 0] },
      ik: { ftL: [T.wide - 0.08, 0.20, 0.03], pkL: [T.wide, 0.5, 0.5], hdR: add(T.hand, [-0.14, 0, -0.06]) }, dir: { bat: add(T.bat, [0.05, 0, -0.25]) } },
    // 見送り：踏み込むが、腰を回さずに止める
    { t: 0.28, ease: 'out', root: [0.04, T.crouch - 0.03, 0], pose: { hips: [0.05, -0.05, 0], chest: [0.08, -0.15, 0], head: [0, 1.45, 0] },
      ik: { ftL: [T.wide + 0.12, 0.06, 0.04], hdR: add(T.hand, [-0.08, -0.02, -0.04]) }, dir: { bat: add(T.bat, [0, 0, -0.15]) } },
    { t: 0.70, ease: 'inout', pose: { hips: [0.05, 0, 0], chest: [0.08, 0.05, 0], head: HEAD_ON_PITCHER }, ik: { hdR: T.hand }, dir: { bat: T.bat } },
    { t: 0.90, ease: 'linear', pose: {} },
  ];
}

function runOutKeys(T) {
  // 打ってから一塁へ：バットを放し、体を一塁の方（+x と +z の間）へ向けて走り出す
  return [
    { t: 0.00, ease: 'out', root: [0.10, T.crouch - 0.04, 0], pose: { hips: [0.05, 1.45, 0], chest: [0.08, 0.25, 0], head: [0, -1.0, 0] },
      ik: { ftL: [T.wide + 0.16, 0.06, 0.05], ftR: [-T.wide + 0.08, 0.10, 0.06], hdR: [0.24, 1.18, 0.12], hdL: [0.20, 1.10, 0.15] }, dir: { bat: [-0.45, 0.55, -0.70] } },
    { t: 0.18, ease: 'inout', root: [0.25, -0.10, 0.18], pose: { hips: [0.25, 0.80, 0], chest: [0.20, 0.0, 0], head: [-0.1, 0, 0] },
      ik: { ftR: [0.20, 0.30, 0.35], hdR: [-0.05, 0.85, 0.30], hdL: [0.30, 0.95, 0.05] }, dir: { bat: [-0.45, 0.55, -0.70] } },
    { t: 0.40, ease: 'linear', root: [0.50, -0.12, 0.48], pose: { hips: [0.30, 0.78, 0], chest: [0.30, 0.0, 0] },
      ik: { ftR: [0.62, 0.06, 0.62], ftL: [0.30, 0.30, 0.40], hdR: [0.30, 1.00, 0.55], hdL: [0.45, 0.80, 0.25] }, dir: { bat: [-0.45, 0.55, -0.70] } },
  ];
}

const cache = new Map();
// kind：'stance'|'load'|'swing'|'miss'|'take'|'runOut'、hand：打つ側 'R'|'L'、type：打者のタイプ
export function batClip(kind = 'swing', hand = 'R', type = 'meet') {
  const key = kind + hand + type;
  if (cache.has(key)) return cache.get(key);
  const T = TYPE[type] || TYPE.meet;
  let keys, marks = {}, name = `bat-${kind}-${type}`;
  if (kind === 'stance') {
    // 構えの間も止まらない：バットを小さく揺らす（くり返し再生用）
    const S = stancePose(T);
    keys = [{ t: 0, ease: 'inout', ...S }, { t: 0.6, ease: 'inout', dir: { bat: add(T.bat, [0.06, 0, 0.06]) }, ik: { hdR: add(T.hand, [0, 0.02, 0]) } }, { t: 1.2, ease: 'linear', dir: { bat: T.bat }, ik: { hdR: T.hand } }];
    marks = { loop: 0 };
  } else if (kind === 'load') { keys = swingKeys(T, 'swing').slice(0, 3); keys.push({ t: 0.40, ease: 'linear', pose: {} }); marks = { set: 0.26 }; }
  else if (kind === 'take') { keys = takeKeys(T); marks = { set: 0.28 }; }
  else if (kind === 'runOut') { keys = runOutKeys(T); marks = { go: 0.18 }; }
  else { keys = swingKeys(T, kind); marks = { contact: 0.37 }; }
  const dur = keys[keys.length - 1].t;
  const solveR = makeSolve({ bat: 'R' });
  let clip = { name, dur, keys, marks, solve: kind === 'runOut' ? makeSolve() : solveR };
  if (hand === 'L') clip = mirrorClip(clip, kind === 'runOut' ? makeSolve() : makeSolve({ bat: 'L' }));
  cache.set(key, clip);
  return clip;
}

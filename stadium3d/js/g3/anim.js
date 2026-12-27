// 動きの仕組み：節目の姿勢（キーポーズ）の間を、区間ごとの緩急でつなぐ。体は全身・上半身・下半身の3層で重ねられる
// クリップ：{ name, dur, keys:[{t, pose:{骨:[rx,ry,rz]}, root?:[x,y,z], ease}], marks:{名前:t} }
//   ease はそのキーから次のキーまでの区間の緩急：in＝ゆっくり出る（ため）、out＝ゆっくり止まる（振り）、inout、linear、hold＝動かない
import * as THREE from '../vendor/three.module.js';

const _e = new THREE.Euler();
export const eulerQ = (a) => new THREE.Quaternion().setFromEuler(_e.set(a[0] || 0, a[1] || 0, a[2] || 0, 'XYZ'));
const EASE = {
  linear: (u) => u, hold: () => 0,
  in: (u) => u * u, out: (u) => 1 - (1 - u) * (1 - u), inout: (u) => u * u * (3 - 2 * u),
};

// クリップを使いやすい形に直す（キーに無い骨は前のキーの値を引きつぐ）。1回だけ作って覚えておく
const prepared = new WeakMap();
function prep(clip) {
  let p = prepared.get(clip);
  if (p) return p;
  const joints = [...new Set(clip.keys.flatMap(k => Object.keys(k.pose || {})))];
  const last = {}, lastRoot = [0, 0, 0];
  for (const n of joints) last[n] = [0, 0, 0];
  let rootUsed = false;
  // ik＝手などを置きたい場所（体の足もとから見た位置）、dir＝バットなどの向き。どちらも前のキーを引きつぐ
  const ikN = [...new Set(clip.keys.flatMap(k => Object.keys(k.ik || {})))], dirN = [...new Set(clip.keys.flatMap(k => Object.keys(k.dir || {})))];
  const lastIk = {}, lastDir = {};
  const keys = clip.keys.map(k => {
    for (const n of joints) if (k.pose && k.pose[n]) last[n] = k.pose[n];
    if (k.root) { rootUsed = true; lastRoot.splice(0, 3, ...k.root); }
    for (const n of ikN) if (k.ik && k.ik[n]) lastIk[n] = k.ik[n];
    for (const n of dirN) if (k.dir && k.dir[n]) lastDir[n] = k.dir[n];
    const q = {}; for (const n of joints) q[n] = eulerQ(last[n]);
    const ik = {}; for (const n of ikN) ik[n] = new THREE.Vector3(...(lastIk[n] || [0, 1, 0]));
    const dir = {}; for (const n of dirN) dir[n] = new THREE.Vector3(...(lastDir[n] || [0, 1, 0])).normalize();
    return { t: k.t, ease: EASE[k.ease] || EASE.inout, q, root: new THREE.Vector3(...lastRoot), ik, dir };
  });
  p = { joints, keys, rootUsed, ikN, dirN };
  prepared.set(clip, p);
  return p;
}

// t 秒目の姿勢 → { q:{骨:Quaternion}, root:Vector3|null }
export function samplePose(clip, t, out) {
  const P = prep(clip), K = P.keys;
  const res = out || { q: {}, root: P.rootUsed ? new THREE.Vector3() : null };
  let i = 0;
  while (i < K.length - 1 && t >= K[i + 1].t) i++;
  const a = K[i], b = K[Math.min(i + 1, K.length - 1)];
  const u = b === a || b.t <= a.t ? 0 : a.ease(Math.min(1, Math.max(0, (t - a.t) / (b.t - a.t))));
  for (const n of P.joints) (res.q[n] || (res.q[n] = new THREE.Quaternion())).slerpQuaternions(a.q[n], b.q[n], u);
  if (P.rootUsed) (res.root || (res.root = new THREE.Vector3())).lerpVectors(a.root, b.root, u);
  if (P.ikN.length) { res.ik = res.ik || {}; for (const n of P.ikN) (res.ik[n] || (res.ik[n] = new THREE.Vector3())).lerpVectors(a.ik[n], b.ik[n], u); }
  if (P.dirN.length) { res.dir = res.dir || {}; for (const n of P.dirN) (res.dir[n] || (res.dir[n] = new THREE.Vector3())).lerpVectors(a.dir[n], b.dir[n], u).normalize(); }
  return res;
}

// 印（mark）が世界の時刻 targetT に来るように、クリップの進み方を決める。印の前は 0.6〜1.6倍に伸び縮み、印のあとは等速
// 時間が足りないときは 1.6倍で途中から始め、余るときは最初の姿勢で待ってから 0.6倍で進む
export const RATE_MIN = 0.6, RATE_MAX = 1.6;
export function fitTime(clip, mark, targetT, startT) {
  const m = clip.marks && clip.marks[mark] != null ? clip.marks[mark] : 0, dur = clip.dur;
  const D = targetT - startT;
  let s, c0, w0;
  if (D <= 0 || m / D > RATE_MAX) { s = RATE_MAX; c0 = Math.max(0, m - RATE_MAX * Math.max(0, D)); w0 = startT; }
  else if (m / D < RATE_MIN) { s = RATE_MIN; c0 = 0; w0 = targetT - m / RATE_MIN; }
  else { s = m / D; c0 = 0; w0 = startT; }
  if (D <= 0) { c0 = m; }
  return (w) => {
    let c;
    if (w >= targetT) c = m + (w - targetT);
    else if (w <= w0) c = c0;
    else c = c0 + (w - w0) * s;
    return Math.min(dur, Math.max(0, c));
  };
}

// 層：full＝全身、upper＝胸から上（腕・頭・道具）、lower＝腰と脚（背骨を含む）
const UPPER = new Set(['chest', 'neck', 'head', 'shL', 'elL', 'hdL', 'shR', 'elR', 'hdR', 'bat', 'glove']);
const LOWER = new Set(['hips', 'spine', 'hipL', 'knL', 'ftL', 'hipR', 'knR', 'ftR']);
const IDENT = new THREE.Quaternion();

export function createAnimator(rig) {
  const joints = Object.keys(rig.j);
  // 腰の基準は体の決まった寸法から取る（いまの位置から取ると、使い回したときにずれていく）
  const restHips = rig.rest ? new THREE.Vector3(rig.rest.off.hips.x, rig.rest.off.hips.y, rig.rest.off.hips.z) : rig.j.hips.position.clone();
  let now = 0;
  const mk = () => ({ clip: null, start: 0, fit: null, loop: false, speed: 1, from: null, fadeStart: 0, fade: 0, weight: 0, wFrom: 0, wTo: 0, out: { q: {}, root: null } });
  const layers = { full: mk(), upper: mk(), lower: mk() };
  const pose = { q: {}, root: new THREE.Vector3(), ik: {}, dir: {} };
  for (const n of joints) pose.q[n] = new THREE.Quaternion();
  // 切りかえの出発点＝いま見えている姿勢（IK で直したあとの角度）
  const cloneMap = (m) => { const o = {}; for (const k in m) o[k] = m[k].clone(); return o; };
  const snap = () => { const s = { q: {}, root: pose.root.clone(), ik: cloneMap(pose.ik), dir: cloneMap(pose.dir) }; for (const n of joints) s.q[n] = rig.j[n].quaternion.clone(); return s; };

  function clipTime(L) {
    if (L.fit) return L.fit(now);
    const t = (now - L.start) * L.speed;
    return L.loop ? t % L.clip.dur : Math.min(L.clip.dur, t);
  }
  function layerPose(L) {
    // その層の今の姿勢（クリップ）＋切りかえ中なら前の姿勢と混ぜる
    if (!L.clip) return null;
    const cur = samplePose(L.clip, clipTime(L), L.out);
    if (L.from && L.fade > 0 && now < L.fadeStart + L.fade) {
      const w = (now - L.fadeStart) / L.fade, mix = { q: {}, root: null, ik: {}, dir: {} };
      for (const n in cur.q) mix.q[n] = (L.from.q[n] || IDENT).clone().slerp(cur.q[n], w);
      if (cur.root) mix.root = (L.from.root || new THREE.Vector3()).clone().lerp(cur.root, w);
      for (const n in cur.ik || {}) mix.ik[n] = (L.from.ik[n] || cur.ik[n]).clone().lerp(cur.ik[n], w);
      for (const n in cur.dir || {}) mix.dir[n] = (L.from.dir[n] || cur.dir[n]).clone().lerp(cur.dir[n], w).normalize();
      return mix;
    }
    return cur;
  }
  function compute() {
    const F = layerPose(layers.full);
    for (const n of joints) pose.q[n].copy(F && F.q[n] ? F.q[n] : IDENT);
    pose.root.set(0, 0, 0); if (F && F.root) pose.root.copy(F.root);
    pose.ik = F && F.ik ? cloneMap(F.ik) : {}; pose.dir = F && F.dir ? cloneMap(F.dir) : {};
    for (const [name, set] of [['upper', UPPER], ['lower', LOWER]]) {
      const L = layers[name];
      let w = L.wTo;
      if (L.fade > 0 && now < L.fadeStart + L.fade) w = L.wFrom + (L.wTo - L.wFrom) * ((now - L.fadeStart) / L.fade);
      L.weight = w;
      if (w <= 0 || !L.clip) continue;
      const P = samplePose(L.clip, clipTime(L), L.out);
      for (const n of joints) if (set.has(n) && P.q[n]) pose.q[n].slerp(P.q[n], w);
      if (name === 'lower' && P.root) pose.root.lerp(P.root, w);
      if (name === 'upper') {
        for (const n in P.ik || {}) pose.ik[n] = pose.ik[n] ? pose.ik[n].clone().lerp(P.ik[n], w) : P.ik[n].clone();
        for (const n in P.dir || {}) pose.dir[n] = pose.dir[n] ? pose.dir[n].clone().lerp(P.dir[n], w).normalize() : P.dir[n].clone();
      }
    }
  }
  // 角度を骨に入れてから、手を持つクリップの solve（IK・バットの向き）で仕上げる
  function apply() {
    for (const n of joints) rig.j[n].quaternion.copy(pose.q[n]);
    rig.j.hips.position.copy(restHips).add(pose.root);
    const U = layers.upper, S = U.clip && U.weight > 0 && U.clip.solve ? U.clip.solve : layers.full.clip && layers.full.clip.solve;
    if (S) { rig.root.updateMatrixWorld(true); S(rig, pose); }
  }

  return {
    get time() { return now; },
    // opts: { fade=0.12, layer='full', fit:{mark, at}（印を世界の時刻 at に合わせる）, loop, speed }
    play(clip, opts = {}) {
      const layer = opts.layer || 'full', L = layers[layer], fade = opts.fade != null ? opts.fade : 0.12;
      if (layer === 'full') { L.from = L.clip ? snap() : null; }
      else { L.from = null; L.wFrom = L.clip ? L.weight : 0; L.wTo = 1; }
      L.clip = clip; L.start = now; L.loop = !!opts.loop; L.speed = opts.speed || 1;
      L.fit = opts.fit ? fitTime(clip, opts.fit.mark, opts.fit.at, now) : null;
      L.fadeStart = now; L.fade = fade;
      L.out = { q: {}, root: null };
      if (fade <= 0) { L.from = null; if (layer !== 'full') L.wFrom = 1; }
      compute(); apply();
    },
    stop(layer, fade = 0.12) {
      const L = layers[layer]; if (layer === 'full' || !L.clip) return;
      L.wFrom = L.weight; L.wTo = 0; L.fadeStart = now; L.fade = fade;
      if (fade <= 0) L.wFrom = 0;
      compute(); apply();
    },
    update(dt) { now += dt; compute(); apply(); },
    poseNow() { return snap(); },
    clipTime(layer = 'full') { const L = layers[layer]; return L.clip ? clipTime(L) : 0; },
    playing(layer = 'full') { return layers[layer].clip; },
  };
}

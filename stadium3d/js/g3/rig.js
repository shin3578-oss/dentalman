// 3Dのちびキャラ（2.5頭身・オリジナル）。骨組み＋部品を1つの形にまとめて骨で動かす（1人あたり描く回数は4〜5回）
// 向き：足もとが原点、前が +z、上が +y。左手は +x 側（前を向いた本人から見て左）
import * as THREE from '../vendor/three.module.js';
import { shade } from '../chara.js';
import { FACE_SPAN, CREST_PX, makeFaceTexture, makeCrestTexture, makeShadowTexture } from './faceTex.js';

export const JOINTS = ['hips', 'spine', 'chest', 'neck', 'head', 'shL', 'elL', 'hdL', 'shR', 'elR', 'hdR', 'hipL', 'knL', 'ftL', 'hipR', 'knR', 'ftR', 'bat', 'glove'];
const PARENT = { hips: null, spine: 'hips', chest: 'spine', neck: 'chest', head: 'neck', shL: 'chest', elL: 'shL', hdL: 'elL', shR: 'chest', elR: 'shR', hdR: 'elR', hipL: 'hips', knL: 'hipL', ftL: 'knL', hipR: 'hips', knR: 'hipR', ftR: 'knR', bat: 'hdR', glove: 'hdL' };
const BODY = { normal: { w: 1, h: 1, lw: 1 }, big: { w: 1.32, h: 1.02, lw: 1.18 }, thin: { w: 0.8, h: 1.04, lw: 0.86 }, small: { w: 0.95, h: 0.88, lw: 0.95 } };
export const HEAD_R = 0.36;           // 頭の半径（体の形に関係なく同じ＝ちびっこく見える）
const HEAD_C = 0.33;                  // 首の付け根から頭の中心まで
const OUTLINE_W = 0.016;              // ふちどりの太さ（m）
const GOLD = '#f2c230';

// 骨の長さ（親の骨からのずれ）と太さ。ゾーンの高さ（ひざ 0.5m〜胸 1.05m）に合う
export function restPose(body = 'normal') {
  const B = BODY[body] || BODY.normal, h = B.h, w = B.w;
  const off = {
    hips: { x: 0, y: 0.66 * h, z: 0 }, spine: { x: 0, y: 0.10 * h, z: 0 }, chest: { x: 0, y: 0.24 * h, z: 0 },
    neck: { x: 0, y: 0.12 * h, z: 0 }, head: { x: 0, y: 0.04, z: 0 },
    shL: { x: 0.19 * w, y: 0.02, z: 0 }, elL: { x: 0.025, y: -0.21 * h, z: 0 }, hdL: { x: 0, y: -0.19 * h, z: 0.01 },
    shR: { x: -0.19 * w, y: 0.02, z: 0 }, elR: { x: -0.025, y: -0.21 * h, z: 0 }, hdR: { x: 0, y: -0.19 * h, z: 0.01 },
    hipL: { x: 0.085 * w, y: -0.02, z: 0 }, knL: { x: 0, y: -0.29 * h, z: 0.005 }, ftL: { x: 0, y: -0.29 * h, z: -0.005 },
    hipR: { x: -0.085 * w, y: -0.02, z: 0 }, knR: { x: 0, y: -0.29 * h, z: 0.005 }, ftR: { x: 0, y: -0.29 * h, z: -0.005 },
    bat: { x: 0, y: -0.04, z: 0.01 }, glove: { x: 0, y: -0.06, z: 0.02 },
  };
  const neckTop = off.hips.y + off.spine.y + off.chest.y + off.neck.y + off.head.y;
  return { off, height: neckTop + HEAD_C + HEAD_R * 1.26, armR: 0.052 * B.lw, legR: 0.068 * B.lw, torsoR: 0.17 * w, w, h };
}

// ---- 形を1つにまとめる道具 ----
const _p = new THREE.Vector3(), _n = new THREE.Vector3(), _m = new THREE.Matrix4(), _nm = new THREE.Matrix3(), _c = new THREE.Color();
const SPHERE = new THREE.SphereGeometry(1, 20, 14);
const sphereM = (x, y, z, sx, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));
const UP = new THREE.Vector3(0, 1, 0);
// a→b を結ぶ形（y軸向きの形を a→b の向きに回して置く）
function along(a, b) {
  const d = new THREE.Vector3().subVectors(b, a), len = d.length();
  const q = new THREE.Quaternion().setFromUnitVectors(UP, d.clone().normalize());
  return { m: new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), q, new THREE.Vector3(1, 1, 1)), len };
}
const V = (x, y, z) => new THREE.Vector3(x, y, z);

function mergeParts(list, boneIdx, boneWorld) {
  let nv = 0, ni = 0;
  for (const q of list) { nv += q.geo.attributes.position.count; ni += q.geo.index ? q.geo.index.count : q.geo.attributes.position.count; }
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), col = new Float32Array(nv * 3);
  const si = new Uint16Array(nv * 4), sw = new Float32Array(nv * 4), idx = new Uint32Array(ni);
  let v0 = 0, i0 = 0;
  for (const q of list) {
    const P = q.geo.attributes.position, N = q.geo.attributes.normal;
    _m.multiplyMatrices(boneWorld[q.bone], q.m); _nm.getNormalMatrix(_m);
    _c.set(q.color);
    const b = boneIdx[q.bone];
    for (let i = 0; i < P.count; i++) {
      _p.fromBufferAttribute(P, i).applyMatrix4(_m); _n.fromBufferAttribute(N, i).applyMatrix3(_nm).normalize();
      const k = v0 + i;
      pos[k * 3] = _p.x; pos[k * 3 + 1] = _p.y; pos[k * 3 + 2] = _p.z;
      nor[k * 3] = _n.x; nor[k * 3 + 1] = _n.y; nor[k * 3 + 2] = _n.z;
      col[k * 3] = _c.r; col[k * 3 + 1] = _c.g; col[k * 3 + 2] = _c.b;
      si[k * 4] = b; sw[k * 4] = 1;
    }
    if (q.geo.index) { const I = q.geo.index; for (let i = 0; i < I.count; i++) idx[i0 + i] = I.getX(i) + v0; i0 += I.count; }
    else { for (let i = 0; i < P.count; i++) idx[i0 + i] = v0 + i; i0 += P.count; }
    v0 += P.count;
    if (q.own) q.geo.dispose();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  g.computeBoundingSphere(); g.computeBoundingBox();
  return g;
}

// トゥーン（3段の陰）
let gradient = null;
function toonGradient() {
  if (gradient) return gradient;
  gradient = new THREE.DataTexture(new Uint8Array([110, 190, 255]), 3, 1, THREE.RedFormat);
  gradient.minFilter = gradient.magFilter = THREE.NearestFilter; gradient.generateMipmaps = false; gradient.needsUpdate = true;
  return gradient;
}
function outlineMaterial() {
  const m = new THREE.MeshBasicMaterial({ color: 0x1b1712, side: THREE.BackSide });
  m.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n  transformed += normal * ${OUTLINE_W.toFixed(4)};`); };
  m.customProgramCacheKey = () => 'g3outline';
  return m;
}

// ---- 選手を作る ----
// opts: { glove, bat, outline=true, shadow=true }
export function buildChara(player, team, opts = {}) {
  const look = player.look || {}, L = { body: 'normal', brow: 'normal', eye: 'normal', beard: 'none', hair: 'mage', hc: 'black', head: 'none', crest: 'none', ...(look.parts || {}) };
  const R0 = restPose(L.body), O = R0.off;
  const uni = team.color || '#2f6fdc', trim = team.sub || shade(uni, 0.45), cap = shade(uni, -0.25);
  const skin = look.skin || '#ffe0c2', hair = look.hair || '#2b2b2b';
  const beardC = L.hc === 'white' ? '#e9e6df' : shade(hair, 0.05);
  const lefty = player.throws === 'L', batL = player.bats === 'L';
  const parts = new Set();

  // 骨
  const root = new THREE.Group(); root.name = 'chara';
  const j = {};
  for (const n of JOINTS) { const b = new THREE.Bone(); b.name = n; const o = O[n]; b.position.set(o.x, o.y, o.z); j[n] = b; }
  PARENT.bat = batL ? 'hdL' : 'hdR';
  PARENT.glove = lefty ? 'hdR' : 'hdL';
  for (const n of JOINTS) (PARENT[n] ? j[PARENT[n]] : root).add(j[n]);
  PARENT.bat = 'hdR'; PARENT.glove = 'hdL';
  root.updateMatrixWorld(true);
  const boneWorld = {}, boneIdx = {};
  JOINTS.forEach((n, i) => { boneWorld[n] = j[n].matrixWorld.clone(); boneIdx[n] = i; });

  const list = [];
  const add = (bone, geo, m, color, own = false) => list.push({ bone, geo, m, color, own });
  const ball = (bone, color, ...a) => add(bone, SPHERE, sphereM(...a), color);
  const capsule = (bone, a, b, r, color) => { const s = along(a, b); add(bone, new THREE.CapsuleGeometry(r, Math.max(0.001, s.len), 4, 12), s.m, color, true); };
  const ov = (n) => V(O[n].x, O[n].y, O[n].z);

  // 胴（ユニフォーム）：腰から胸へ。おなかは少し前に丸く
  const tr = R0.torsoR;
  capsule('spine', V(0, -0.06 * R0.h, 0.0), V(0, ov('chest').y + 0.02, 0), tr, uni);
  ball('spine', uni, 0, 0.05 * R0.h, 0.035, tr * 1.02, tr * 1.1, tr * 0.95);
  // ベルト・前の線・えり
  add('spine', new THREE.TorusGeometry(tr * 0.98, 0.022, 6, 20), sphereM(0, -0.05 * R0.h, 0.01, 1, 1, 0.92, Math.PI / 2), shade(uni, -0.45), true);
  add('spine', new THREE.BoxGeometry(0.035, ov('chest').y * 0.95, 0.02), sphereM(0, ov('chest').y * 0.45, tr * 1.0 + 0.02, 1), trim, true);
  add('chest', new THREE.TorusGeometry(0.085, 0.022, 6, 16), sphereM(0, 0.05, 0.0, 1, 1, 1, Math.PI / 2), trim, true);
  // 首
  capsule('neck', V(0, -0.04, 0), V(0, ov('head').y + 0.06, 0), 0.06, skin);
  // 腕：そで（球団の色）→ 前腕（肌）→ 手
  for (const s of ['L', 'R']) {
    const sh = 'sh' + s, el = 'el' + s, hd = 'hd' + s;
    ball(sh, uni, 0, 0, 0, R0.armR * 1.55);
    capsule(sh, V(0, 0, 0), ov(el), R0.armR * 1.15, uni);
    capsule(el, V(0, 0, 0), ov(hd).multiplyScalar(0.92), R0.armR, skin);
    ball(hd, skin, 0, -0.02, 0.005, R0.armR * 1.25, R0.armR * 1.35, R0.armR * 1.2);
  }
  // 足：ズボン（白）→ くつ下（球団の色）→ くつ
  for (const s of ['L', 'R']) {
    const hp = 'hip' + s, kn = 'kn' + s, ft = 'ft' + s;
    capsule(hp, V(0, 0.02, 0), ov(kn), R0.legR * 1.12, '#f2f2f2');
    capsule(kn, V(0, 0, 0), V(0, ov(ft).y * 0.45, 0), R0.legR * 0.98, '#f2f2f2');
    capsule(kn, V(0, ov(ft).y * 0.45, 0), ov(ft), R0.legR * 0.86, uni);
    ball(ft, '#222222', 0, -0.025, 0.045, 0.072 * R0.w ** 0.3, 0.05, 0.115);
  }
  // おしり
  ball('hips', '#f2f2f2', 0, -0.03, -0.02, tr * 0.95, tr * 0.6, tr * 0.8);

  // ---- 頭 ----
  const R = HEAD_R, C = HEAD_C;
  const hood = L.head === 'zukin' || L.head === 'zukinW', hoodC = L.head === 'zukinW' ? '#f4f1ea' : '#5a2e2a';
  ball('head', skin, 0, C, 0, R, R * 0.97, R * 0.98);
  for (const x of [-1, 1]) ball('head', skin, x * R * 0.96, C - R * 0.05, -R * 0.05, R * 0.17, R * 0.24, R * 0.12); // 耳
  if (hood) {
    parts.add('hood');
    ball('head', hoodC, 0, C + R * 0.04, -R * 0.3, R * 1.12, R * 1.1, R * 1.06);
    ball('head', hoodC, 0, C + R * 1.1, -R * 0.35, R * 0.42, R * 0.28, R * 0.42); // てっぺんの ふくらみ
    capsule('neck', V(0, -0.02, -0.02), V(0, 0.12, -0.04), 0.13, hoodC);            // 首を包む布
  } else {
    // 髪
    if (L.hair !== 'bozu') {
      parts.add('hair:' + L.hair);
      for (const x of [-1, 1]) ball('head', hair, x * R * 0.86, C - R * 0.02, -R * 0.12, R * 0.2, R * 0.38, R * 0.3); // もみあげ
      ball('head', hair, 0, C + R * 0.02, -R * 0.42, R * 0.86, R * 0.62, R * 0.62);                                  // うしろ頭
      if (L.hair === 'mage') add('head', new THREE.CapsuleGeometry(R * 0.11, R * 0.42, 4, 10), sphereM(0, C + R * 1.12, -R * 0.38, 1, 1, 1, Math.PI / 2 - 0.25), hair, true);
      else if (L.hair === 'chasen') {
        for (const dx of [-0.1, 0, 0.1]) capsule('head', V(dx * R, C + R * 1.0, -R * 0.55), V(dx * R * 2.6, C + R * 1.85, -R * 0.95), R * 0.085, hair);
        add('head', new THREE.CylinderGeometry(R * 0.15, R * 0.15, R * 0.13, 10), sphereM(0, C + R * 1.05, -R * 0.58, 1, 1, 1, -0.45), '#d6302f', true);
      } else if (L.hair === 'wild') {
        for (let i = 0; i < 9; i++) {
          const a = -Math.PI * 0.85 + i * (Math.PI * 1.7 / 8), x = Math.sin(a) * R * 1.0, z = -Math.cos(a) * R * 1.0;
          const tip = V(Math.sin(a) * R * 1.45, C + R * (0.25 + 0.15 * (i % 2)), -Math.cos(a) * R * 1.45);
          const s = along(V(x, C + R * 0.2, z), tip); add('head', new THREE.ConeGeometry(R * 0.16, s.len, 8), s.m, hair, true);
        }
      } else if (L.hair === 'fpony') {
        ball('head', hair, 0, C + R * 0.75, -R * 0.85, R * 0.22);
        capsule('head', V(0, C + R * 0.7, -R * 1.0), V(0, C - R * 1.05, -R * 1.15), R * 0.17, hair);
        ball('head', '#d6302f', 0, C + R * 0.78, -R * 1.02, R * 0.12);
      } else if (L.hair === 'sohatsu' || L.hair === 'long' || L.hair === 'fhime') {
        ball('head', hair, 0, C + R * 0.45, -R * 1.0, R * 0.28, R * 0.22, R * 0.22);
        if (L.hair !== 'sohatsu') {
          const len = L.hair === 'fhime' ? 2.4 : 1.8;
          ball('head', hair, 0, C - R * (len * 0.5 - 0.3), -R * 0.55, R * 0.92, R * len * 0.62, R * 0.45);
        } else capsule('head', V(0, C + R * 0.35, -R * 1.05), V(0, C - R * 0.6, -R * 1.1), R * 0.16, hair);
      } else if (L.hair === 'fbang') {
        ball('head', hair, 0, C + R * 0.3, R * 0.55, R * 0.85, R * 0.3, R * 0.42);
      }
    }
    // かぶと風ヘルメット：はち（丸）＋金のふち＋つば＋しころ（首を守るひさし）
    parts.add('helmet');
    const hy = C + R * 0.25;
    add('head', new THREE.SphereGeometry(R * 1.06, 22, 10, 0, Math.PI * 2, 0, Math.PI / 2), sphereM(0, hy, 0, 1), cap, true);
    add('head', new THREE.CircleGeometry(R * 1.06, 22), sphereM(0, hy, 0, 1, 1, 1, Math.PI / 2), shade(cap, -0.3), true);
    add('head', new THREE.TorusGeometry(R * 1.05, R * 0.06, 6, 28), sphereM(0, hy, 0, 1, 1, 1, Math.PI / 2), GOLD, true);
    ball('head', cap, 0, hy - R * 0.02, R * 0.88, R * 0.72, R * 0.07, R * 0.42);                          // つば
    add('head', new THREE.CylinderGeometry(R * 1.04, R * 1.32, R * 0.42, 20, 1, false, Math.PI * 0.45, Math.PI * 1.1), sphereM(0, hy - R * 0.2, 0, 1), shade(cap, -0.18), true); // しころ
    ball('head', '#ffffff', -R * 0.42, hy + R * 0.72, R * 0.42, R * 0.2, R * 0.1, R * 0.1, 0, 0, 0.5);    // つやの点
    if (L.crest === 'eboshi') {
      // 烏帽子：黒い背の高い帽子（立体）。金のふち
      const eg = new THREE.ConeGeometry(R * 0.62, R * 1.55, 16, 1, false); eg.scale(1, 1, 0.62);
      add('head', eg, sphereM(0, hy + R * 1.05, -R * 0.12, 1, 1, 1, -0.22), '#1c1c1c', true);
      add('head', new THREE.TorusGeometry(R * 0.6, R * 0.05, 6, 20), sphereM(0, hy + R * 0.32, -R * 0.04, 1, 1, 0.62, Math.PI / 2 - 0.22), GOLD, true);
    }
    if (L.head === 'hachi') {
      parts.add('hachi');
      add('head', new THREE.TorusGeometry(R * 1.03, R * 0.07, 6, 28), sphereM(0, hy - R * 0.06, 0, 1, 1, 1, Math.PI / 2), '#f7f7f2', true);
      ball('head', '#d6302f', 0, hy - R * 0.06, R * 1.08, R * 0.1);
      for (const x of [-1, 1]) capsule('head', V(0, hy - R * 0.06, -R * 1.05), V(x * R * 0.35, hy - R * 0.55, -R * 1.25), R * 0.06, '#f7f7f2');
    }
  }
  // ひげ（形で作る）
  if (L.beard !== 'none' && player.sex !== 'f') {
    parts.add('beard:' + L.beard);
    const mz = R * 0.93, my = C - R * 0.42;
    if (L.beard === 'full') {
      ball('head', beardC, 0, C - R * 0.62, R * 0.22, R * 0.82, R * 0.5, R * 0.72);
      ball('head', shade(beardC, -0.15), 0, my, mz * 0.97, R * 0.3, R * 0.1, R * 0.1);
    } else {
      const droop = L.beard === 'dojo' ? 0.32 : 0.1, th = L.beard === 'mustache' ? 0.075 : 0.05;
      for (const x of [-1, 1]) capsule('head', V(x * R * 0.04, my, mz), V(x * R * 0.36, my - R * droop, mz * 0.86), R * th, beardC);
      if (L.beard === 'chin') { const s = along(V(0, C - R * 0.78, R * 0.6), V(0, C - R * 1.18, R * 0.7)); add('head', new THREE.ConeGeometry(R * 0.2, s.len, 10), s.m, beardC, true); }
      if (L.beard === 'dojo') capsule('head', V(0, C - R * 0.8, R * 0.62), V(0, C - R * 1.02, R * 0.66), R * 0.05, beardC);
    }
  }
  if (L.eye === 'patchR' || L.eye === 'patchL') parts.add('patch');

  // まとめて1つの形に
  const geo = mergeParts(list, boneIdx, boneWorld);
  const skeleton = new THREE.Skeleton(JOINTS.map(n => j[n]));
  const mat = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonGradient() });
  const body = new THREE.SkinnedMesh(geo, mat); body.name = 'body';
  body.frustumCulled = false;
  root.add(body); body.bind(skeleton);
  const mats = [mat];
  let outline = null;
  if (opts.outline !== false) {
    outline = new THREE.SkinnedMesh(geo, outlineMaterial()); outline.name = 'outline'; outline.frustumCulled = false;
    root.add(outline); outline.bind(skeleton); mats.push(outline.material);
  }

  // 顔の絵：頭の前に、頭よりほんの少し大きい球の一部を貼る（UV は正面から見たまま）
  const own = [geo];
  const faceT = makeFaceTexture({ ...look, parts: L });
  const fg = new THREE.SphereGeometry(R * 1.006, 24, 18, Math.PI * 0.18, Math.PI * 0.64, Math.PI * 0.28, Math.PI * 0.5);
  { const P = fg.attributes.position, U = fg.attributes.uv, S = R * FACE_SPAN; for (let i = 0; i < P.count; i++) U.setXY(i, 0.5 + P.getX(i) / (2 * S), 0.5 + P.getY(i) / (2 * S)); }
  fg.scale(1, 0.97, 0.98); own.push(fg);
  const faceM = new THREE.MeshToonMaterial({ map: faceT, transparent: true, depthWrite: false, gradientMap: toonGradient(), polygonOffset: true, polygonOffsetFactor: -2 });
  if (!faceT) faceM.visible = false;
  const face = new THREE.Mesh(fg, faceM); face.name = 'face'; face.position.set(0, C, 0); face.renderOrder = 1;
  j.head.add(face); mats.push(faceM);
  if (hood) { // 頭巾の顔まわりの ふち
    const rim = new THREE.Mesh(new THREE.TorusGeometry(R * 0.78, R * 0.07, 6, 24), new THREE.MeshToonMaterial({ color: shade(hoodC, -0.25), gradientMap: toonGradient() }));
    rim.position.set(0, C, R * 0.62); j.head.add(rim); own.push(rim.geometry); mats.push(rim.material);
  }

  // かぶと飾り：絵を板に描いて、はちの前上に立てる
  let crest = null;
  if (!hood && L.crest === 'eboshi') parts.add('crest:eboshi');
  if (!hood && L.crest !== 'none' && L.crest !== 'eboshi') {
    parts.add('crest:' + L.crest);
    const { size, s, ax, ay } = CREST_PX, k = R / s, W = size * k;
    const cg = new THREE.PlaneGeometry(W, W); cg.translate((size / 2 - ax) * k, (ay - size / 2) * k, 0); own.push(cg);
    const cm = new THREE.MeshToonMaterial({ map: makeCrestTexture(L.crest), transparent: true, alphaTest: 0.35, side: THREE.DoubleSide, gradientMap: toonGradient() });
    if (!cm.map) cm.visible = false;
    crest = new THREE.Mesh(cg, cm); crest.name = 'crest';
    crest.position.set(0, C + R * 0.25 + R * 0.72, R * 0.7); crest.rotation.x = -0.28;
    j.head.add(crest); mats.push(cm);
  }

  // グラブ（投げる手の反対）とバット
  const gm = new THREE.MeshToonMaterial({ color: '#8a5a2b', gradientMap: toonGradient() });
  const gg = new THREE.SphereGeometry(0.1, 14, 10); gg.scale(1, 1.15, 0.55);
  const glove = new THREE.Mesh(gg, gm); glove.name = 'gloveMesh';
  const thumb = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 6), gm); thumb.position.set(lefty ? -0.08 : 0.08, 0.02, 0.02); glove.add(thumb);
  j.glove.add(glove); own.push(gg, thumb.geometry); mats.push(gm);
  const bm = new THREE.MeshToonMaterial({ color: '#c98b4a', gradientMap: toonGradient() });
  const bgeo = new THREE.CylinderGeometry(0.034, 0.015, 0.78, 12); bgeo.translate(0, 0.33, 0);
  const bat = new THREE.Mesh(bgeo, bm); bat.name = 'batMesh';
  j.bat.add(bat); own.push(bgeo); mats.push(bm);

  // 足もとの影
  let shadow = null;
  if (opts.shadow !== false) {
    const sg = new THREE.PlaneGeometry(0.7 * Math.max(1, R0.w * 0.9), 0.7); sg.rotateX(-Math.PI / 2);
    const sm = new THREE.MeshBasicMaterial({ map: makeShadowTexture(), transparent: true, depthWrite: false, color: makeShadowTexture() ? 0xffffff : 0x000000, opacity: makeShadowTexture() ? 1 : 0.3 });
    shadow = new THREE.Mesh(sg, sm); shadow.position.y = 0.012; shadow.renderOrder = -1; shadow.name = 'shadow';
    root.add(shadow); own.push(sg); mats.push(sm);
  }

  const c = {
    root, j, body, outline, face, crest, glove, bat, shadow, parts, skeleton, rest: R0,
    show({ bat: b, glove: g } = {}) { if (b != null) bat.visible = !!b; if (g != null) glove.visible = !!g; },
    setOpacity(a) {
      for (const m of mats) { if (m === (shadow && shadow.material)) continue; m.transparent = a < 1 || m === faceM || (crest && m === crest.material); m.opacity = a; m.depthWrite = a >= 1 && m !== faceM; m.needsUpdate = true; }
    },
    dispose() { for (const g of own) g.dispose(); for (const m of mats) m.dispose(); if (faceT) faceT.dispose(); root.removeFromParent(); },
  };
  c.show({ bat: !!opts.bat, glove: !!opts.glove });
  return c;
}

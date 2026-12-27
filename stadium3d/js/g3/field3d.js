// 3Dの球場：芝・内野の土・白線・塁・マウンド・バッターボックス・フェンス・客席・旗印。画像ファイルは使わず、形を計算で作る
import * as THREE from '../vendor/three.module.js';
import { BASE_POS, MOUND, FENCE_H, fenceDist } from '../field.js';
import { bannerSprite } from '../banner.js';
import { makeRng } from '../rng.js';
import { toThree } from './stage.js';

const hasDoc = typeof document !== 'undefined';
const D2R = Math.PI / 180;
// 地面に寝かせた平らな形（y＝高さ）
function flat(geo, color, y, name) {
  const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color }));
  m.rotation.x = -Math.PI / 2; m.position.y = y; if (name) m.name = name; return m;
}
// 球場の点（x, y）→ 地面に寝かせた形の中の点（rotation.x=-90° なので形の y が奥＝球場の y）
const shapeFrom = (pts) => { const s = new THREE.Shape(); pts.forEach((p, i) => i ? s.lineTo(p.x, p.y) : s.moveTo(p.x, p.y)); s.closePath(); return s; };

function stripeTexture() {
  if (!hasDoc) return null;
  const c = document.createElement('canvas'); c.width = 64; c.height = 512;
  const g = c.getContext('2d');
  for (let i = 0; i < 16; i++) { g.fillStyle = i % 2 ? '#4f9a3c' : '#5aa845'; g.fillRect(0, i * 32, 64, 32); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}

export function buildField(scene, { teams }) {
  const root = new THREE.Group(); root.name = 'field'; scene.add(root);
  // まわりの地面（ファウルゾーンの芝）
  root.add(flat(new THREE.CircleGeometry(260, 48), '#4a8f38', -0.02));
  // フェアゾーンの芝（フェンスまで）。縞は本塁からの距離で
  const fair = [{ x: 0, y: 0 }];
  for (let a = -45; a <= 45; a += 3) { const d = fenceDist(a); fair.push({ x: Math.sin(a * D2R) * d, y: Math.cos(a * D2R) * d }); }
  const fairGeo = new THREE.ShapeGeometry(shapeFrom(fair));
  const tex = stripeTexture();
  const grass = new THREE.Mesh(fairGeo, new THREE.MeshLambertMaterial(tex ? { map: tex } : { color: '#56a442' }));
  if (tex) { const uv = fairGeo.attributes.uv, pos = fairGeo.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, pos.getX(i) / 64, pos.getY(i) / 96); }
  grass.rotation.x = -Math.PI / 2; grass.name = 'grass'; root.add(grass);
  // 内野の土：マウンドを中心にした扇（半径29m）と、本塁まわり・塁まわりの丸
  const dirt = '#c8955c';
  // マウンドを中心にした半径29mの円のうち、ファウルラインの内側（円とラインの交わりは約72°）
  const R = 29, yc = MOUND.y, yi = (yc + Math.sqrt(yc * yc + 2 * (R * R - yc * yc))) / 2;
  const amax = Math.atan2(yi, yi - yc) / D2R;
  const arc = [{ x: 0, y: 0 }];
  for (let a = amax; a >= -amax - 1e-9; a -= amax / 24) arc.push({ x: Math.sin(a * D2R) * R, y: yc + Math.cos(a * D2R) * R });
  root.add(flat(new THREE.ShapeGeometry(shapeFrom(arc)), dirt, 0.005));
  // 内野の芝（塁と塁を結ぶ走路の内側。走路の土は幅約1.8m）
  const inner = [{ x: 0, y: 2.2 }, { x: 17.4, y: 19.4 }, { x: 0, y: 36.6 }, { x: -17.4, y: 19.4 }];
  root.add(flat(new THREE.ShapeGeometry(shapeFrom(inner)), '#5aa845', 0.01));
  const disc = (p, r, color, y) => { const m = flat(new THREE.CircleGeometry(r, 24), color, y); m.position.x = p.x; m.position.z = -p.y; root.add(m); return m; };
  disc(BASE_POS[0], 4.0, dirt, 0.012);
  // マウンド（少し盛り上がった丸）
  const mound = new THREE.Mesh(new THREE.CylinderGeometry(2.7, 2.9, 0.25, 24), new THREE.MeshLambertMaterial({ color: dirt }));
  mound.position.copy(toThree({ ...MOUND, z: 0.125 })); root.add(mound);
  const rubber = new THREE.Mesh(new THREE.BoxGeometry(0.61, 0.03, 0.15), new THREE.MeshLambertMaterial({ color: '#ffffff' }));
  rubber.position.copy(toThree({ ...MOUND, z: 0.26 })); root.add(rubber);
  // 塁（白い四角）と本塁（五角形）
  const white = new THREE.MeshLambertMaterial({ color: '#ffffff' });
  for (let i = 1; i <= 3; i++) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.08, 0.38), white); b.name = 'base';
    b.position.copy(toThree({ ...BASE_POS[i], z: 0.04 })); b.rotation.y = Math.PI / 4; root.add(b);
  }
  const plate = flat(new THREE.ShapeGeometry(shapeFrom([{ x: -0.216, y: 0.216 }, { x: 0.216, y: 0.216 }, { x: 0.216, y: 0 }, { x: 0, y: -0.216 }, { x: -0.216, y: 0 }])), '#ffffff', 0.02, 'base');
  root.add(plate);
  // 白線：ファウルライン・バッターボックス・捕手の場所
  const lineMat = new THREE.MeshBasicMaterial({ color: '#f4f4f0' });
  const line = (a, b, w = 0.08) => {
    const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, len), lineMat); m.rotation.x = -Math.PI / 2; m.rotation.z = -Math.atan2(dx, dy);
    m.position.set((a.x + b.x) / 2, 0.025, -(a.y + b.y) / 2); root.add(m);
  };
  for (const s of [-1, 1]) { const d = fenceDist(45); line({ x: 0, y: 0 }, { x: s * Math.sin(45 * D2R) * d, y: Math.cos(45 * D2R) * d }); }
  for (const s of [-1, 1]) {
    const x0 = s * 0.37, x1 = s * 1.59, y0 = -0.9, y1 = 0.9;
    line({ x: x0, y: y0 }, { x: x0, y: y1 }); line({ x: x1, y: y0 }, { x: x1, y: y1 });
    line({ x: x0, y: y1 }, { x: x1, y: y1 }); line({ x: x0, y: y0 }, { x: x1, y: y0 });
  }
  // 外野フェンス（濃い緑の壁・上に黄色い線）
  const wallPos = [], wallIdx = [];
  const steps = []; for (let a = -46; a <= 46; a += 2) steps.push(a);
  steps.forEach((a, i) => {
    const d = fenceDist(a), x = Math.sin(a * D2R) * d, y = Math.cos(a * D2R) * d;
    wallPos.push(x, 0, -y, x, FENCE_H, -y);
    if (i) { const k = i * 2; wallIdx.push(k - 2, k - 1, k, k - 1, k + 1, k); }
  });
  const wallGeo = new THREE.BufferGeometry(); wallGeo.setAttribute('position', new THREE.Float32BufferAttribute(wallPos, 3)); wallGeo.setIndex(wallIdx); wallGeo.computeVertexNormals();
  root.add(new THREE.Mesh(wallGeo, new THREE.MeshLambertMaterial({ color: '#1f5f3a', side: THREE.DoubleSide })));
  // 客席：フェンスのうしろの斜面（-60°〜60°）＋本塁のうしろ
  const stand = new THREE.Group(); root.add(stand);
  const standPos = [], standIdx = []; const sA = []; for (let a = -62; a <= 62; a += 2) sA.push(a);
  const back = 34, rise = 16;
  sA.forEach((a, i) => {
    const d = Math.abs(a) <= 46 ? fenceDist(Math.min(45, Math.abs(a))) + 2 : fenceDist(45) + 2;
    const sx = Math.sin(a * D2R), sy = Math.cos(a * D2R);
    standPos.push(sx * d, FENCE_H, -sy * d, sx * (d + back), FENCE_H + rise, -sy * (d + back));
    if (i) { const k = i * 2; standIdx.push(k - 2, k, k - 1, k - 1, k, k + 1); }
  });
  const standGeo = new THREE.BufferGeometry(); standGeo.setAttribute('position', new THREE.Float32BufferAttribute(standPos, 3)); standGeo.setIndex(standIdx); standGeo.computeVertexNormals();
  stand.add(new THREE.Mesh(standGeo, new THREE.MeshLambertMaterial({ color: '#3a4560', side: THREE.DoubleSide })));
  // 本塁うしろのネットと客席
  const backstop = new THREE.Mesh(new THREE.PlaneGeometry(40, 9), new THREE.MeshLambertMaterial({ color: '#2b3348' }));
  backstop.position.set(0, 4.5, 18); root.add(backstop);
  // 客席の人（板をまとめて1回で描く）
  const N = 3000, rng = makeRng(424242);
  const crowdGeo = new THREE.PlaneGeometry(0.55, 0.8);
  const crowd = new THREE.InstancedMesh(crowdGeo, new THREE.MeshBasicMaterial({ color: '#ffffff' }), N);
  crowd.name = 'crowd';
  const cols = ['#e9e3d6', '#f2b36b', '#9fc3ef', '#e98b8b', '#f4e08a', '#c7a2e8', '#ffffff'];
  const teamCols = teams.map(t => t.color);
  const base = [], mtx = new THREE.Matrix4(), col = new THREE.Color();
  for (let i = 0; i < N; i++) {
    const a = (rng.next() * 2 - 1) * 60, u = rng.next();
    const d = (Math.abs(a) <= 46 ? fenceDist(Math.min(45, Math.abs(a))) : fenceDist(45)) + 2 + u * back;
    const p = new THREE.Vector3(Math.sin(a * D2R) * d, FENCE_H + u * rise + 0.45, -Math.cos(a * D2R) * d);
    const yaw = Math.atan2(-p.x, -p.z);   // 本塁のほうを向く
    base.push({ p, yaw, ph: rng.next() * Math.PI * 2, a });
    mtx.makeRotationY(yaw); mtx.setPosition(p); crowd.setMatrixAt(i, mtx);
    // 左右で両軍の色が多め
    const side = a < 0 ? 0 : 1;
    col.set(rng.next() < 0.45 ? teamCols[side] : cols[Math.floor(rng.next() * cols.length)]); crowd.setColorAt(i, col);
  }
  root.add(crowd);
  // 旗印：センターのうしろ、左右に1本ずつ
  const flags = teams.map((team, k) => {
    const g = new THREE.Group(); g.name = 'flag';
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 14, 8), new THREE.MeshLambertMaterial({ color: '#d8d8d8' }));
    pole.position.y = 7; g.add(pole);
    const c = bannerSprite(team, 60, 90);
    const mat = c ? new THREE.MeshBasicMaterial({ map: Object.assign(new THREE.CanvasTexture(c), { colorSpace: THREE.SRGBColorSpace }), side: THREE.DoubleSide })
      : new THREE.MeshBasicMaterial({ color: team.color, side: THREE.DoubleSide });
    const cloth = new THREE.Mesh(new THREE.PlaneGeometry(4, 6, 8, 1), mat); cloth.position.set(2.1, 10.5, 0); g.add(cloth);
    const a = (k ? 1 : -1) * 18, d = fenceDist(18) + 10;
    g.position.set(Math.sin(a * D2R) * d, FENCE_H + 4, -Math.cos(a * D2R) * d);
    g.userData.cloth = cloth; g.userData.rest = cloth.geometry.attributes.position.array.slice();
    root.add(g); return g;
  });
  let wave = 0;
  return {
    root, flags, crowd,
    wave(strength = 1) { wave = Math.max(wave, strength); },
    update(t, dt = 0) {
      // 旗のゆれ（時間の sin。乱数は使わない）
      for (const f of flags) {
        const pos = f.userData.cloth.geometry.attributes.position, r = f.userData.rest;
        for (let i = 0; i < pos.count; i++) { const x = r[i * 3]; pos.setZ(i, Math.sin(t * 3 + x * 1.6) * 0.18 * (x + 2) / 4); }
        pos.needsUpdate = true;
      }
      // 客席の波（ホームラン・得点）。波がないときは動かさない＝軽い
      if (wave > 0.01) {
        for (let i = 0; i < N; i++) {
          const b = base[i]; const h = Math.max(0, Math.sin(t * 6 - b.a * 0.12 + b.ph * 0.2)) * 0.5 * wave;
          mtx.makeRotationY(b.yaw); mtx.setPosition(b.p.x, b.p.y + h, b.p.z); crowd.setMatrixAt(i, mtx);
        }
        crowd.instanceMatrix.needsUpdate = true;
        wave = Math.max(0, wave - dt * 0.35);
        if (wave <= 0.01) { for (let i = 0; i < N; i++) { const b = base[i]; mtx.makeRotationY(b.yaw); mtx.setPosition(b.p); crowd.setMatrixAt(i, mtx); } crowd.instanceMatrix.needsUpdate = true; }
      }
    },
  };
}

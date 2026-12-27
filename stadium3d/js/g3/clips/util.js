// クリップの共通の道具：左右の鏡写し、手足の IK とバットの向きの仕上げ
// クリップの ik は「体の足もと（root）から見た位置」。名前：hdL/hdR＝手、ftL/ftR＝足首、peL/peR＝ひじを向ける点、pkL/pkR＝ひざを向ける点
import * as THREE from '../../vendor/three.module.js';
import { twoBoneIK } from '../ik.js';

const SWAP = (n) => n.replace(/L$/, '§').replace(/R$/, 'L').replace(/§$/, 'R');
const mirA = (a) => [a[0], -(a[1] || 0), -(a[2] || 0)];
const mirV = (v) => [-v[0], v[1], v[2]];
const mapObj = (o, f) => { if (!o) return o; const r = {}; for (const k in o) r[SWAP(k)] = f(o[k]); return r; };

// 右投げ・右打ちで書いたクリップを、左投げ・左打ち用に鏡写しにする（体の左右＝x を反転）
export function mirrorClip(clip, solve) {
  return {
    ...clip, name: clip.name + '-L', solve: solve || clip.solve,
    keys: clip.keys.map(k => ({ ...k, pose: mapObj(k.pose, mirA), root: k.root && mirV(k.root), ik: mapObj(k.ik, mirV), dir: mapObj(k.dir, mirV) })),
  };
}

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3(), _q = new THREE.Quaternion(), _pq = new THREE.Quaternion();
const UP = new THREE.Vector3(0, 1, 0);
const toWorld = (rig, v, out) => rig.root.localToWorld(out.copy(v));
const posIn = (rig, bone, out) => rig.root.worldToLocal(bone.getWorldPosition(out));

// 片方の手足を IK で目標へ（目標と pole は root から見た位置）
function limb(rig, a, b, c, target, pole) {
  const T = toWorld(rig, target, new THREE.Vector3()), P = toWorld(rig, pole, new THREE.Vector3());
  return twoBoneIK(a, b, c, T, P);
}

// 骨 bone の +y を、root から見た向き dir へ向ける（バット）
export function aimBone(rig, bone, dir) {
  _d.copy(dir).transformDirection(rig.root.matrixWorld);
  _q.setFromUnitVectors(UP, _d);
  bone.parent.getWorldQuaternion(_pq);
  bone.quaternion.copy(_pq.invert().multiply(_q));
  bone.updateMatrixWorld(true);
}

// 仕上げ：opts.bat＝バットを上で持つ手（'R'＝右打ち）。rig.reach＝{L|R: 位置}（球の来た場所へグラブを出す・クリップより優先）
export function makeSolve(opts = {}) {
  const top = opts.bat || null, bot = top ? (top === 'R' ? 'L' : 'R') : null;
  return (rig, pose) => {
    const ik = pose.ik || {}, j = rig.j;
    // 球の来た場所が手の届く外なら、腰ごとその方へ寄る（最大25cm・足は地面に残す）
    if (rig.reach) for (const s of ['L', 'R']) {
      const T = rig.reach[s]; if (!T) continue;
      const sh = posIn(rig, j['sh' + s], new THREE.Vector3());
      const len = j['el' + s].position.length() + j['hd' + s].position.length();
      const over = sh.distanceTo(T) - len * 0.97;
      if (over > 0) {
        const mv = new THREE.Vector3().subVectors(T, sh).normalize().multiplyScalar(Math.min(0.25, over));
        j.hips.position.add(mv); rig.root.updateMatrixWorld(true);
      }
    }
    // 脚：ひざは腰の向いている前へ
    const fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(j.hips.quaternion);
    for (const s of ['L', 'R']) {
      const T = ik['ft' + s]; if (!T) continue;
      const hip = posIn(rig, j['hip' + s], new THREE.Vector3());
      const pole = ik['pk' + s] || hip.clone().add(T).multiplyScalar(0.5).addScaledVector(fwd, 0.6);
      limb(rig, j['hip' + s], j['kn' + s], j['ft' + s], T, pole);
    }
    // 腕：ひじは外の少し下うしろ（胸の向きで回す）
    const chestQ = j.chest.getWorldQuaternion(new THREE.Quaternion()).premultiply(rig.root.getWorldQuaternion(_q).invert());
    for (const s of ['L', 'R']) {
      if (s === top || s === bot) continue;
      const T = (rig.reach && rig.reach[s]) || ik['hd' + s]; if (!T) continue;
      const sh = posIn(rig, j['sh' + s], new THREE.Vector3());
      const pole = ik['pe' + s] || sh.clone().add(new THREE.Vector3(s === 'L' ? 0.6 : -0.6, -0.35, -0.35).applyQuaternion(chestQ));
      limb(rig, j['sh' + s], j['el' + s], j['hd' + s], T, pole);
    }
    // バット：上の手→バットの向き→下の手をにぎりへ
    if (top && ik['hd' + top] && pose.dir && pose.dir.bat) {
      const sgn = top === 'R' ? -1 : 1, D = pose.dir.bat;
      const sh = posIn(rig, j['sh' + top], new THREE.Vector3());
      limb(rig, j['sh' + top], j['el' + top], j['hd' + top], ik['hd' + top], ik['pe' + top] || sh.clone().add(new THREE.Vector3(sgn * 0.5, -0.3, -0.25)));
      aimBone(rig, j.bat, D);
      const grip = posIn(rig, j.bat, new THREE.Vector3()).addScaledVector(D, -0.085);
      const shb = posIn(rig, j['sh' + bot], new THREE.Vector3());
      limb(rig, j['sh' + bot], j['el' + bot], j['hd' + bot], grip, ik['pe' + bot] || shb.clone().add(new THREE.Vector3(-sgn * 0.1, -0.4, 0.4)));
    }
  };
}

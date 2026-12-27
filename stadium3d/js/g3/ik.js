// 2つの骨の IK（肩・ひじ・手）：手を目標の場所へ届かせる。ひじは pole（ひじを向けたい点）の側に曲げる
// 球を捕る手・バットを持つ手を、毎回その場所に合わせて出すために使う
import * as THREE from '../vendor/three.module.js';

const _s = new THREE.Vector3(), _e = new THREE.Vector3(), _h = new THREE.Vector3(), _d = new THREE.Vector3(), _p = new THREE.Vector3();
const _q = new THREE.Quaternion(), _pq = new THREE.Quaternion(), _wq = new THREE.Quaternion(), _a = new THREE.Vector3(), _b = new THREE.Vector3();

// 骨 bone の先にある点 from を、to の向きへ回す（世界の向きで回して、親から見た向きに直す）
function aim(bone, origin, from, to) {
  _a.subVectors(from, origin).normalize(); _b.subVectors(to, origin).normalize();
  if (_a.lengthSq() < 1e-12 || _b.lengthSq() < 1e-12) return;
  _q.setFromUnitVectors(_a, _b);
  bone.getWorldQuaternion(_wq);
  _wq.premultiply(_q);
  if (bone.parent) bone.parent.getWorldQuaternion(_pq); else _pq.identity();
  bone.quaternion.copy(_pq.invert().multiply(_wq));
  bone.updateMatrixWorld(true);
}

export function twoBoneIK(shoulder, elbow, hand, target, pole) {
  shoulder.updateWorldMatrix(true, true);
  shoulder.getWorldPosition(_s); elbow.getWorldPosition(_e); hand.getWorldPosition(_h);
  const a = _s.distanceTo(_e), b = _e.distanceTo(_h);
  _d.subVectors(target, _s);
  const dist = _d.length(), reach = dist <= a + b - 1e-4;
  const d = Math.min(a + b - 1e-4, Math.max(Math.abs(a - b) + 1e-4, dist));
  const dir = _d.clone().normalize();
  // ひじを出す向き：pole の向きから、肩→目標の成分を取り除いたもの
  _p.subVectors(pole, _s); _p.addScaledVector(dir, -_p.dot(dir));
  if (_p.lengthSq() < 1e-10) _p.set(0, -1, 0).addScaledVector(dir, -dir.y);
  _p.normalize();
  const cosA = Math.min(1, Math.max(-1, (a * a + d * d - b * b) / (2 * a * d)));
  const elbowGoal = _s.clone().addScaledVector(dir, a * cosA).addScaledVector(_p, a * Math.sqrt(1 - cosA * cosA));
  const handGoal = _s.clone().addScaledVector(dir, d);
  aim(shoulder, _s, _e, elbowGoal);
  elbow.getWorldPosition(_e); hand.getWorldPosition(_h);
  aim(elbow, _e, _h, handGoal);
  return { sh: shoulder.quaternion.clone(), el: elbow.quaternion.clone(), reach };
}

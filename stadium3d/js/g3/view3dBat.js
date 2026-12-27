// 打席の3D画面：キャッチャーのうしろから投手を見る。カメラは2Dの batProj と同じ形（同じ焦点・同じ地平線の高さ）にそろえ、
// 上に重ねる2Dの枠・コースの的・ゾーンが3Dの絵とぴったり合うようにする。カメラは1球の間動かさない（ゆれは画面のずらしで出す）
import * as THREE from '../vendor/three.module.js';
import { batProj, CAM } from '../viewBat.js';
import { BALL_R, RELEASE_DIST, releasePoint } from '../pitch.js';
import { T as GT } from '../game.js';
import { MOUND } from '../field.js';
import { buildField } from './field3d.js';
import { buildChara } from './rig.js';
import { createAnimator } from './anim.js';
import { pitchClip, HAND_REL } from './clips/pitch.js';
import { batClip } from './clips/bat.js';
import { catcherClip } from './clips/catcher.js';

const MOUND_TOP = 0.25;
const PITCHER_POS = new THREE.Vector3(0, MOUND_TOP, -MOUND.y);
const CATCHER_POS = new THREE.Vector3(0, 0, 0.62);    // 本塁のうしろ（3D の z は奥がマイナス）
const CATCHER_SCALE = 0.62;                           // カメラから2.5mと近いので小さくする（そのままだと頭で投手とゾーンが隠れる）
const BATTER_X = 0.85;                                // 本塁の中心から打者の足もとまで（右打ちは3るい側＝マイナス）
const CATCHER_ALPHA = 0.35;                           // 捕手はゾーンにかかるので半分すかす
const GLOVE_D = -0.55;                                // 見逃した球はここ（本塁のうしろ）でミットに止まる

// カメラを2Dの batProj と同じ見え方にする。画面の中心（地平線の高さ Y0）は画面のまん中ではないので、ずらした窓（setViewOffset）で合わせる
export function applyBatCam(camera, W, H, shake) {
  const { f, Y0 } = batProj(W, H);
  const fullH = 2 * Math.max(Y0, H - Y0), oy = fullH / 2 - Y0;
  camera.fov = 2 * Math.atan(fullH / 2 / f) * 180 / Math.PI;
  camera.aspect = W / fullH; camera.near = 0.1; camera.far = 600; camera.zoom = 1;
  camera.position.set(0, CAM.z, CAM.back); camera.rotation.set(0, 0, 0); camera.up.set(0, 1, 0);
  camera.setViewOffset(W, fullH, -((shake && shake.x) || 0), oy - ((shake && shake.y) || 0), W, H);
  camera.updateProjectionMatrix(); camera.updateMatrixWorld(true);
}

// 2D と同じ名前・形：P(x,d,z)→画面の点、toPlate(X,Y)→本塁の上の位置。camera はそれと重なる3Dのカメラ
export function batCam3d(W, H) {
  const camera = new THREE.PerspectiveCamera();
  applyBatCam(camera, W, H);
  const { P, toPlate } = batProj(W, H);
  return { camera, P, toPlate };
}

// 火花の粒の飛ぶ向きは番号だけで決める（乱数を使わない）
const hash = (i) => { const s = Math.sin(i * 91.7 + 3.1) * 43758.5453; return s - Math.floor(s); };
const N_SPARK = 28, N_TRAIL = 7;

export function createBatView3d(stage) {
  const scene = stage.scene;
  const root = new THREE.Group(); root.name = 'bat3d'; scene.add(root);
  let W = 1, H = 1, now = 0;
  let field = null, fieldKey = '';
  const cast = { pitcher: null, batter: null, catcher: null };

  // 球・影・残像・火花
  const ball = new THREE.Mesh(new THREE.SphereGeometry(BALL_R * 1.25, 14, 10), new THREE.MeshBasicMaterial({ color: '#ffffff' }));
  ball.visible = false; root.add(ball);
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(BALL_R * 1.4, 12), new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0.25, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2; shadow.visible = false; root.add(shadow);
  const trailPos = new Float32Array(N_TRAIL * 3);
  const trailGeo = new THREE.BufferGeometry(); trailGeo.setAttribute('position', new THREE.BufferAttribute(trailPos, 3));
  const trail = new THREE.Line(trailGeo, new THREE.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.45 }));
  trail.frustumCulled = false; trail.visible = false; root.add(trail);
  const hist = [];
  const sparkPos = new Float32Array(N_SPARK * 3), sparkVel = [];
  const sparkGeo = new THREE.BufferGeometry(); sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
  const sparkMat = new THREE.PointsMaterial({ color: '#ffe27a', size: 0.07, transparent: true, opacity: 1, depthWrite: false });
  const sparks = new THREE.Points(sparkGeo, sparkMat); sparks.frustumCulled = false; sparks.visible = false; root.add(sparks);
  let sparkT = -1;
  for (let i = 0; i < N_SPARK; i++) {
    const a = hash(i) * Math.PI * 2, up = hash(i + 50) * 0.9 + 0.1, sp = 2 + hash(i + 99) * 3.5;
    sparkVel.push(new THREE.Vector3(Math.cos(a) * sp * (1 - up * 0.5), up * sp, Math.sin(a) * sp * 0.6 - 1.5));
  }
  function fireSparks(at) {
    sparkT = 0; sparks.visible = true;
    for (let i = 0; i < N_SPARK; i++) sparkPos.set([at.x, at.y, at.z], i * 3);
    sparks.userData.at = at.clone();
  }
  function stepSparks(dt) {
    if (sparkT < 0) return;
    sparkT += dt;
    const L = 0.38;
    if (sparkT >= L) { sparkT = -1; sparks.visible = false; return; }
    const at = sparks.userData.at;
    for (let i = 0; i < N_SPARK; i++) {
      const v = sparkVel[i], t = sparkT;
      sparkPos[i * 3] = at.x + v.x * t; sparkPos[i * 3 + 1] = at.y + v.y * t - 4.9 * t * t; sparkPos[i * 3 + 2] = at.z + v.z * t;
    }
    sparkGeo.attributes.position.needsUpdate = true;
    sparkMat.opacity = 1 - sparkT / L;
  }

  // 役の選手を作る（人が変わったときだけ作り直す）
  function role(slot, player, team, opts, place) {
    const key = player ? `${player.id}|${team && team.id}|${player.throws}${player.bats}` : '';
    const c = cast[slot];
    if (c && c.key === key) return c;
    if (c) c.ch.dispose();
    if (!player) { cast[slot] = null; return null; }
    const ch = buildChara(player, team || {}, opts);
    place(ch.root, player); root.add(ch.root);
    return (cast[slot] = { key, ch, an: createAnimator(ch), player, mode: '' });
  }
  // 世界の時刻（このビューの時計）→ その選手の動きの時計
  const atFor = (c, t) => c.an.time + (t - now);
  // 印を遠い先に置く＝最初の姿勢のまま待つ
  const hold = (c, clip, fade = 0.2) => c.an.play(clip, { fade, fit: { mark: 'release', at: c.an.time + 1e5 } });
  const styleOf = (p) => (p.armStyle === 'side' || p.armStyle === 'under') ? p.armStyle : 'over';
  const typeOf = (b) => (b.type === 'power' || b.type === 'speed') ? b.type : 'meet';

  let pk = null;   // いまの1球：{ pitch, rel（リリースの時刻）, off（ちびの手と計算の道筋の差）, swung, took, caught, contact }

  function newPitch(s, pc) {
    const P = cast.pitcher, B = cast.batter, C = cast.catcher, pitch = s.pitch;
    const rel = now - pc;
    const p = s.pitcher || {}, style = styleOf(p), hand = p.throws === 'L' ? 'L' : 'R';
    const h = HAND_REL[style], hw = new THREE.Vector3(h[0] * (hand === 'L' ? -1 : 1), h[1], h[2]).add(PITCHER_POS);
    const rp = releasePoint(p), start = new THREE.Vector3(rp.x, rp.z, -RELEASE_DIST);
    const st = { pitch, rel, off: hw.sub(start), swung: false, took: false, caught: false, contact: false };
    if (P) { P.an.play(pitchClip(style, s.runnersOn ? 'set' : 'windup', hand), { fade: 0.1, fit: { mark: 'release', at: atFor(P, rel) } }); P.mode = 'pitch'; }
    if (C) { C.an.play(catcherClip('set'), { fade: 0.15, loop: true }); C.mode = 'set'; }
    hist.length = 0;
    return st;
  }

  function idle(s) {
    const P = cast.pitcher, B = cast.batter, C = cast.catcher;
    if (P) { const p = s.pitcher || {}, m = 'idle' + styleOf(p) + (s.runnersOn ? 'set' : 'windup'); if (P.mode !== m) { hold(P, pitchClip(styleOf(p), s.runnersOn ? 'set' : 'windup', p.throws === 'L' ? 'L' : 'R')); P.mode = m; } }
    if (B && B.mode !== 'stance') { B.an.play(batClip('stance', B.player.bats === 'L' ? 'L' : 'R', typeOf(B.player)), { fade: 0.25, loop: true }); B.mode = 'stance'; }
    if (C && C.mode !== 'set') { C.ch.reach = null; C.an.play(catcherClip('set'), { fade: 0.25, loop: true }); C.mode = 'set'; }
  }

  return {
    get root() { return root; },
    resize(w, h, dpr = 1) { W = w; H = h; stage.resize(w, h, dpr); applyBatCam(stage.camera, W, H); },
    update(s, dt = 0) {
      now += dt;
      root.visible = true;
      // 球場（旗印のチームが変わったときだけ作り直す）
      const ft = s.flagTeams || [];
      const fk = ft.map(t => t && t.id).join('|');
      if (fk !== fieldKey) {
        if (field) { field.root.removeFromParent(); field.root.traverse(o => { if (o.geometry) o.geometry.dispose(); }); }
        field = ft.length === 2 ? buildField(root, { teams: ft }) : null; fieldKey = fk;
      }
      if (field) field.update(s.time || 0, dt);

      // 選手
      role('pitcher', s.pitcher, s.fldTeam, { glove: true }, (r) => { r.position.copy(PITCHER_POS); r.rotation.y = 0; });
      role('batter', s.batter, s.batTeam, { bat: true }, (r, b) => { const L = b.bats === 'L'; r.position.set(L ? BATTER_X : -BATTER_X, 0, 0.05); r.rotation.y = L ? -Math.PI / 2 : Math.PI / 2; });
      const C = role('catcher', s.catcher, s.fldTeam, { glove: true }, (r) => { r.position.copy(CATCHER_POS); r.rotation.y = Math.PI; r.scale.setScalar(CATCHER_SCALE); });
      if (C) C.ch.setOpacity(CATCHER_ALPHA);
      for (const k in cast) if (cast[k]) cast[k].an.update(dt);

      // 1球の流れ。pc＝リリースからの時間（振りかぶりの間はマイナス）
      const pitch = s.pitch, ph = s.phase;
      const pc = pitch && ph === 'windup' ? s.clock - GT.windup : pitch && ph === 'pitching' ? s.clock : null;
      if (!pitch) { pk = null; idle(s); }
      else if (!pk || pk.pitch !== pitch) {
        if (pc != null) pk = newPitch(s, pc);
        else { pk = { pitch, rel: -1e9, off: new THREE.Vector3(), swung: true, took: true, caught: true, contact: !!(s.out && s.out.contact) }; }
      }
      if (pk && pitch) {
        const P = cast.pitcher, B = cast.batter;
        const bh = B && (B.player.bats === 'L' ? 'L' : 'R');
        // 振る：試合の振った時刻（当たる時刻＝リリースから swingAt 秒）に、動きの「当たる」をぴったり合わせる
        if (B && !pk.swung && s.swingAt != null) {
          pk.swung = true;
          B.an.play(batClip('swing', bh, typeOf(B.player)), { fade: 0.06, fit: { mark: 'contact', at: atFor(B, pk.rel + s.swingAt) } }); B.mode = 'swing';
        }
        // 見送る：振らないまま球が近づいたら
        if (B && !pk.swung && !pk.took && pc != null && pc >= pitch.time - 0.3) {
          pk.took = true;
          B.an.play(batClip('take', bh, typeOf(B.player)), { fade: 0.1, fit: { mark: 'set', at: atFor(B, pk.rel + pitch.time) } }); B.mode = 'take';
        }
        // 捕る：ミットを球の来る場所へ
        if (C && !pk.caught && pc != null && pc >= 0) {
          pk.caught = true;
          const at = pitch.at; C.ch.root.updateMatrixWorld(true);
          C.ch.reach = { L: C.ch.root.worldToLocal(new THREE.Vector3(at.x, at.z, -GLOVE_D)) };
          C.an.play(catcherClip('catch'), { fade: 0.08, fit: { mark: 'catch', at: atFor(C, pk.rel + pitch.time - GLOVE_D / Math.max(1, pitch.speed)) } }); C.mode = 'catch';
        }
        // 当たった：球を消し、ミットを戻し、芯なら火花
        if (!pk.contact && s.out && s.out.contact) {
          pk.contact = true;
          if (C) { C.ch.reach = null; C.an.play(catcherClip('set'), { fade: 0.2, loop: true }); C.mode = 'set'; }
          const q = s.out.c ? s.out.c.quality : 0;
          if (!s.out.foul && q > 0.55) fireSparks(new THREE.Vector3(pitch.at.x, pitch.at.z, 0));
        }
      }

      // 球の位置：計算の道筋に、ちびキャラの手の位置からのずれを (1-u) で寄せる
      let u = null;
      if (pk && pitch && !pk.contact) { if (s.ballU != null) u = s.ballU; else if (pc != null && pc >= 0) u = pc / pitch.time; }
      if (u != null) {
        const q = pitch.pathAt(Math.min(1, u));
        const d = u > 1 ? Math.max(GLOVE_D, -(u - 1) * 18) : q.y;
        ball.position.set(q.x, q.z, -d).addScaledVector(pk.off, Math.max(0, 1 - u));
        ball.visible = true;
        shadow.position.set(ball.position.x, 0.012, ball.position.z); shadow.visible = true;
        hist.unshift(ball.position.clone()); if (hist.length > N_TRAIL) hist.length = N_TRAIL;
        for (let i = 0; i < N_TRAIL; i++) { const v = hist[Math.min(i, hist.length - 1)]; trailPos.set([v.x, v.y, v.z], i * 3); }
        trailGeo.attributes.position.needsUpdate = true;
        trail.visible = u < 1 && hist.length > 1;
      } else { ball.visible = false; shadow.visible = false; trail.visible = false; hist.length = 0; }
      stepSparks(dt);

      applyBatCam(stage.camera, W, H, s.shake);
      stage.render();
    },
    hide() { root.visible = false; },
    dispose() {
      for (const k in cast) if (cast[k]) { cast[k].ch.dispose(); cast[k] = null; }
      if (field) field.root.traverse(o => { if (o.geometry) o.geometry.dispose(); });
      root.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
      root.removeFromParent();
    },
  };
}

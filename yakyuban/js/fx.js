// 手ざわりの演出：画面のゆれ・白い光・ホームランのスローと寄り・花火・打球の尾・穴に落ちた輪
// ちらつかせない：ゆれは時間の sin で決まり乱数を使わない。花火の粒は出した瞬間に種つき乱数で1回だけ決める。
import { makeRng } from './rng.js';
import { makeBall } from './physics.js';
import { resolveBattedBall } from './board.js';
import { proj } from './render.js';

export function createFx() {
  let shake = null, flash = 0, slow = null, zoom = null, hrPending = false;
  let parts = [], rings = [], trail = [], stars = [], spawnN = 0;
  const rng = makeRng(777);

  function reset() { shake = null; flash = 0; slow = null; zoom = null; hrPending = false; parts = []; rings = []; trail = []; stars = []; }

  function burst(X, Y, colors, n = 46) {
    const r = makeRng(1000 + (spawnN++));
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + r.next() * 0.2, sp = 70 + r.next() * 90;
      parts.push({ X, Y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 1.3 + r.next() * 0.5, age: 0, col: colors[i % colors.length] });
    }
  }

  function onEvent(g, ev) {
    switch (ev.type) {
      case 'hit': {
        const sweet = ev.quality === 'sweet';
        shake = { t: 0, amp: sweet ? 7 : 3, dur: sweet ? 0.35 : 0.2 };
        flash = sweet ? 0.55 : 0.18;
        if (sweet) stars.push({ x: g.hit.x, y: g.hit.y, age: 0 });
        // この打球がホームランになるかを先に計算しておく（スローを入れるため）
        const b = g.ball; const copy = makeBall(b.x, b.y, b.vx, b.vy, b.z, b.vz);
        hrPending = resolveBattedBall(copy, g.world).result === 'HR';
        trail = [];
        break;
      }
      case 'ball':
        if (ev.kind === 'hole' && g.ball) rings.push({ x: g.ball.x, y: g.ball.y, age: 0 });
        if (ev.kind === 'wall' && ev.id === 'fence') shake = { t: 0, amp: 3, dur: 0.18 };
        break;
      case 'call':
        if (ev.result === 'HR') {
          for (let k = 0; k < 4; k++) setTimeout(() => {
            const x = [-180, 160, -40, 90][k], p = proj(x, -700, 120 + k * 20);
            burst(p.X, p.Y, [['#ffe066', '#ff8a3d', '#fff'], ['#7ad7ff', '#fff', '#b18cff'], ['#ff6b8a', '#ffe066', '#fff'], ['#8affb0', '#fff', '#ffe066']][k]);
          }, k * 380);
        }
        if (['1B', '2B', '3B'].includes(ev.result) && ev.good) {
          const p = proj(0, -600, 80); burst(p.X, p.Y, ['#ffe066', '#fff'], 24);
        }
        break;
      case 'vanish':
        flash = 0.12;
        break;
      default: break;
    }
  }

  function update(dt, g) {
    if (shake) { shake.t += dt; if (shake.t > shake.dur) shake = null; }
    flash = Math.max(0, flash - dt * 5);
    // ホームラン：フェンスが近づいたらスロー＆寄り、戻りは 0.5 秒
    if (hrPending && g.phase === 'batted' && g.ball && Math.hypot(g.ball.x, g.ball.y) > 300 && !slow) slow = { t: 0, hold: 0.9, back: 0.5 };
    if (slow) {
      slow.t += dt;
      if (slow.t > slow.hold + slow.back) { slow = null; hrPending = false; }
    }
    if (slow && g.ball) {
      const p = proj(g.ball.x, g.ball.y, g.ball.z);
      zoom = { x: p.X, y: p.Y, z: 1.7 };
    } else zoom = null;
    if (g.phase === 'batted' && g.ball && !g.ball.inHole) {
      trail.push({ x: g.ball.x, y: g.ball.y, z: g.ball.z });
      if (trail.length > 14) trail.shift();
    } else if (g.phase !== 'call') trail = [];
    for (const p of parts) { p.age += dt; p.X += p.vx * dt; p.Y += p.vy * dt; p.vy += 60 * dt; p.vx *= 1 - dt * 1.2; p.vy *= 1 - dt * 1.2; }
    parts = parts.filter(p => p.age < p.life);
    for (const r of rings) r.age += dt;
    rings = rings.filter(r => r.age < 0.7);
    for (const s of stars) s.age += dt;
    stars = stars.filter(s => s.age < 0.35);
  }

  function timeScale() {
    if (!slow) return 1;
    if (slow.t < slow.hold) return 0.22;
    return 0.22 + 0.78 * Math.min(1, (slow.t - slow.hold) / slow.back);
  }

  function drawWorld(ctx) {
    // 打球の尾
    for (let i = 0; i < trail.length; i++) {
      const t = trail[i], p = proj(t.x, t.y, t.z);
      ctx.fillStyle = `rgba(255,255,255,${0.04 + 0.3 * i / trail.length})`;
      ctx.beginPath(); ctx.arc(p.X, p.Y, (2 + 4 * i / trail.length) / p.w, 0, Math.PI * 2); ctx.fill();
    }
    // 芯に当たった星
    for (const s of stars) {
      const p = proj(s.x, s.y, 9), u = s.age / 0.35;
      ctx.strokeStyle = `rgba(255,230,90,${1 - u})`; ctx.lineWidth = 3 / p.w; ctx.lineCap = 'round';
      for (let k = 0; k < 8; k++) {
        const a = k * Math.PI / 4, r0 = 8 + 20 * u, r1 = r0 + 10;
        ctx.beginPath(); ctx.moveTo(p.X + Math.cos(a) * r0 / p.w, p.Y + Math.sin(a) * r0 / p.w); ctx.lineTo(p.X + Math.cos(a) * r1 / p.w, p.Y + Math.sin(a) * r1 / p.w); ctx.stroke();
      }
    }
    // 穴に落ちた輪
    for (const r of rings) {
      const p = proj(r.x, r.y), u = r.age / 0.7;
      ctx.strokeStyle = `rgba(255,255,255,${0.9 * (1 - u)})`; ctx.lineWidth = 3 / p.w;
      ctx.beginPath(); ctx.ellipse(p.X, p.Y, (14 + 26 * u) / p.w, (8 + 15 * u) / p.w, 0, 0, Math.PI * 2); ctx.stroke();
    }
    // 花火
    for (const q of parts) {
      const a = Math.max(0, 1 - q.age / q.life);
      ctx.fillStyle = q.col; ctx.globalAlpha = a;
      ctx.beginPath(); ctx.arc(q.X, q.Y, 2.6, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function view() {
    let s = { x: 0, y: 0 };
    if (shake) {
      const k = shake.amp * Math.exp(-shake.t * 12);
      s = { x: Math.sin(shake.t * 70) * k, y: Math.cos(shake.t * 91) * k * 0.7 };
    }
    return { shake: s, flash, zoom, drawWorld };
  }

  return { reset, onEvent, update, timeScale, view, rng };
}

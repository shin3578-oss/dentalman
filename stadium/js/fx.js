// 手ざわりの演出：ヒットストップ（当たった瞬間に止める）・画面のゆれ・白い光・花火・大きな文字
// ちらつかせない：ゆれは時間の sin で決め、乱数は使わない。花火の粒は出した瞬間に種つき乱数で1回だけ決める
import { makeRng } from './rng.js';

export function createFx() {
  let stop = 0, shake = null, flash = 0, parts = [], spawnN = 0, banner = null, slow = 0;
  return {
    hitstop(sec) { stop = Math.max(stop, sec); },
    shake(amp, dur) { shake = { t: 0, amp, dur }; },
    flash(a) { flash = Math.max(flash, a); },
    slow(sec) { slow = Math.max(slow, sec); },
    burst(X, Y, colors, n = 40) {
      const r = makeRng(5000 + (spawnN++));
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + r.next() * 0.2, sp = 80 + r.next() * 110;
        parts.push({ X, Y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 1.2 + r.next() * 0.6, age: 0, col: colors[i % colors.length] });
      }
    },
    // 大きな文字（kind: hit | out | hr | info）
    banner(text, kind = 'info', dur = 1.4, sub = '') { banner = { text, kind, dur, age: 0, sub }; },
    clearBanner() { banner = null; },
    // 返り値＝ゲームを進める速さ（0＝止める）
    update(dt) {
      if (shake) { shake.t += dt; if (shake.t >= shake.dur) shake = null; }
      flash = Math.max(0, flash - dt * 2.2);
      for (const p of parts) { p.age += dt; p.X += p.vx * dt; p.Y += p.vy * dt; p.vy += 120 * dt; p.vx *= 0.985; }
      parts = parts.filter(p => p.age < p.life);
      if (banner) { banner.age += dt; if (banner.age > banner.dur) banner = null; }
      if (stop > 0) { stop -= dt; return 0; }
      if (slow > 0) { slow -= dt; return 0.35; }
      return 1;
    },
    offset() { if (!shake) return { x: 0, y: 0 }; const k = 1 - shake.t / shake.dur; return { x: Math.sin(shake.t * 60) * shake.amp * k, y: Math.cos(shake.t * 47) * shake.amp * k * 0.6 }; },
    draw(ctx, W, H) {
      for (const p of parts) { ctx.globalAlpha = Math.max(0, 1 - p.age / p.life); ctx.fillStyle = p.col; ctx.fillRect(p.X - 2, p.Y - 2, 4, 4); }
      ctx.globalAlpha = 1;
      if (flash > 0) { ctx.fillStyle = `rgba(255,255,255,${Math.min(0.6, flash)})`; ctx.fillRect(0, 0, W, H); }
      if (banner) {
        const u = banner.age, pop = u < 0.18 ? 0.6 + u / 0.18 * 0.5 : u < 0.3 ? 1.1 - (u - 0.18) / 0.12 * 0.1 : 1;
        const fade = Math.min(1, (banner.dur - u) / 0.25);
        const col = { hit: '#ffd23f', out: '#9fd3ff', hr: '#ff7a3d', info: '#ffffff', run: '#ff5d73' }[banner.kind] || '#fff';
        ctx.save(); ctx.globalAlpha = Math.max(0, fade); ctx.translate(W / 2, H * 0.42); ctx.scale(pop, pop);
        const fs = Math.round(Math.min(W * 0.09, H * 0.2) * (banner.kind === 'hr' ? 1.25 : 1));
        ctx.font = `900 ${fs}px "Hiragino Maru Gothic ProN","Rounded Mplus 1c","Yu Gothic",sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.lineWidth = fs * 0.16; ctx.strokeStyle = 'rgba(20,30,60,0.85)'; ctx.lineJoin = 'round'; ctx.strokeText(banner.text, 0, 0);
        ctx.fillStyle = col; ctx.fillText(banner.text, 0, 0);
        if (banner.sub) { const f2 = Math.round(fs * 0.4); ctx.font = `800 ${f2}px sans-serif`; ctx.lineWidth = f2 * 0.2; ctx.strokeText(banner.sub, 0, fs * 0.75); ctx.fillStyle = '#fff'; ctx.fillText(banner.sub, 0, fs * 0.75); }
        ctx.restore();
      }
    },
    get busy() { return !!banner; },
    reset() { stop = 0; shake = null; flash = 0; parts = []; banner = null; slow = 0; },
  };
}

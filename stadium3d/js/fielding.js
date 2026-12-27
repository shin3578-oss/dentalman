// 守備と走塁の自動計算：打球に野手が向かい、捕る・投げる・走者が進む。結果（ルール用の play）と、絵のための動き（timeline）を返す
import { BASE_POS, POS, POS_ORDER } from './field.js';
import { has } from './ratings.js';

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export const FT = { base: 5.0, spd: 2.2, fld: 0.6, react: 0.45 };
export const fielderSpeed = (p) => FT.base + p.speed / 100 * FT.spd + p.field / 100 * FT.fld;
export const reactTime = (p) => FT.react - p.field / 100 * 0.12;
export const throwSpeed = (p) => 24 + p.arm / 100 * 14 + (has(p, 'laser') ? 3 : 0);
export const firstTime = (r) => 4.65 - r.speed / 100 * 0.85;   // 本塁から一塁まで（走り出しこみ）
const CATCH_Z = 2.7, TRANSFER = 0.45;
// 遠い送球は山なりになって遅い（40m をこえた分）
export const throwTime = (d, p) => d / throwSpeed(p) + Math.max(0, d - 40) * 0.025;

// defense: { P: player, C: player, ... }  runners: [ {id, speed, skills}|null x3 ]  batter: {id, speed, skills}
export function resolvePlay({ fly, outs, runners, batter, defense, rng }) {
  if (fly.foul) return { play: null, kind: 'foul', desc: 'ファウル', timeline: { actors: [ballActor(fly.pts, fly.end)], end: Math.min(fly.end, 2.5) } };
  const F = POS_ORDER.map(pos => ({ pos, p: defense[pos], at: POS[pos] }));
  const segT = (r) => firstTime(r) - 0.55;
  const tl = { actors: [], end: 0 };

  // ── ホームラン ──
  if (fly.hr) {
    const moves = [];
    const runs = [];
    runners.forEach((r, i) => { if (r) { moves.push({ runner: r.id, to: 4 }); runs.push(runnerKeys(r, i, 4, 0.3, segT(r) * 1.4)); } });
    moves.push({ runner: 'B', to: 4 }); runs.push(runnerKeys(batter, 0, 4, 0.8, segT(batter) * 1.5, 'B'));
    tl.actors.push(ballActor(fly.pts, fly.end), ...fieldersIdle(F), ...runs);
    tl.end = Math.max(...runs.map(a => a.keys[a.keys.length - 1].t)) + 0.5;
    return { play: { outs: [], moves, kind: 'hr' }, kind: 'hr', desc: 'ホームラン', timeline: tl };
  }

  // ── 空中で捕れるか ──
  let catchInfo = null;
  for (const pt of fly.pts) {
    if (pt.t > fly.land.t) break;
    if (pt.t < 0.3 || pt.z > CATCH_Z) continue;
    let best = null;
    for (const f of F) {
      const need = reactTime(f.p) + dist(f.at, pt) / fielderSpeed(f.p);
      if (need <= pt.t && (!best || pt.t - need > best.margin)) best = { f, margin: pt.t - need };
    }
    if (best) { catchInfo = { ...best, pt }; break; }
  }
  let dropped = null;
  if (catchInfo) {
    const f = catchInfo.f.p;
    const miss = catchInfo.margin >= 0.25 ? 0.015 * (1 - f.field / 100) * (has(f, 'wall') ? 0.5 : 1) : 1 - (0.55 + 0.35 * f.field / 100);
    if (rng.next() >= miss) return airOut(catchInfo);
    dropped = catchInfo;
  }

  function airOut({ f, pt }) {
    const outsAfter = outs + 1;
    const out = ['B'], moves = [];
    const actors = [ballActor(fly.pts, pt.t), fielderTo(f, pt, pt.t), ...fieldersIdle(F.filter(x => x !== f))];
    let t3 = pt.t, kind = fly.land && pt.z < 1.5 && fly.pts[Math.min(fly.pts.length - 1, 12)].z < 4 ? 'lineout' : 'flyout';
    if (outsAfter < 3) {
      // タッチアップ：三塁走者→本塁、二塁走者→三塁（先の塁が空いていれば）
      for (const bi of [2, 1]) {
        const r = runners[bi]; if (!r) continue;
        const toBase = bi + 2; // 塁番号（4＝本塁）
        if (toBase === 3 && runners[2] && !moves.find(m => m.runner === runners[2].id)) continue;
        const target = BASE_POS[toBase % 4];
        const throwArr = pt.t + TRANSFER + 0.25 + throwTime(dist(pt, target), f.p);
        const runArr = pt.t + 0.25 + segT(r) * (has(r, 'dash') ? 0.95 : 1);
        const est = throwArr - runArr + rng.normal(0.3);
        if (est >= 0.5 || (toBase === 4 && est >= 0.25)) {
          if (throwArr < runArr && out.length + outs < 3) {
            out.push(r.id); actors.push(runnerKeys(r, bi + 1, toBase, pt.t + 0.25, segT(r), null, throwArr));
            actors.push(throwActor(pt, target, pt.t + TRANSFER, throwArr)); t3 = throwArr;
          } else {
            moves.push({ runner: r.id, to: toBase }); actors.push(runnerKeys(r, bi + 1, toBase, pt.t + 0.25, segT(r)));
            if (toBase === 4) actors.push(throwActor(pt, target, pt.t + TRANSFER, throwArr));
          }
        }
      }
      if (moves.some(m => m.to === 4)) kind = 'sacfly';
    }
    runners.forEach((r, i) => { if (r && !moves.find(m => m.runner === r.id) && !out.includes(r.id)) actors.push(standing(r, i + 1)); });
    actors.push(runnerKeys(batter, 0, 1, 0.3, segT(batter), 'B', pt.t + 0.2));
    // 2アウトで3つ目が走者のアウトなら、そのアウトより後の得点は無効（守備側で外す）
    if (outs + out.length >= 3) { for (let i = moves.length - 1; i >= 0; i--) if (moves[i].to === 4) moves.splice(i, 1); }
    tl.actors = actors; tl.end = Math.max(t3, ...actors.flatMap(a => a.keys.map(k => k.t))) + 0.6;
    const desc = kind === 'sacfly' ? 'ぎせいフライ' : kind === 'lineout' ? 'ライナー' : 'フライ';
    return { play: { outs: out, moves, kind }, kind, desc, timeline: tl };
  }

  // ── 地面の打球（または落球）：一番早く届く野手が捕る ──
  let fieldInfo = null;
  if (dropped) fieldInfo = { f: dropped.f, pt: dropped.pt, tf: dropped.pt.t + 0.7 };
  else {
    for (const pt of fly.pts) {
      if (pt.t < fly.land.t || pt.z > CATCH_Z) continue;
      let best = null;
      for (const f of F) {
        if (f.pos === 'C' && pt.y > 6) continue;
        const need = reactTime(f.p) + dist(f.at, pt) / fielderSpeed(f.p);
        if (need <= pt.t && (!best || need < best.need)) best = { f, need };
      }
      if (best) { fieldInfo = { f: best.f, pt, tf: pt.t }; break; }
    }
    if (!fieldInfo) {
      const last = fly.pts[fly.pts.length - 1];
      let best = null;
      for (const f of F) { const need = reactTime(f.p) + dist(f.at, last) / fielderSpeed(f.p); if (!best || need < best.need) best = { f, need }; }
      fieldInfo = { f: best.f, pt: last, tf: Math.max(last.t, best.need) };
    }
    const fp = fieldInfo.f.p;
    if (rng.next() < 0.02 * (1 - fp.field / 100) * (has(fp, 'wall') ? 0.5 : 1)) fieldInfo.tf += 1.0; // ボールが手につかない
  }
  const { f, pt: P, tf } = fieldInfo;
  const infield = Math.hypot(P.x, P.y) < 42;
  const groundBall = fly.land.t < 1.2 && infield;

  // 走者（打者を含む）：from 塁、start 走り出す時刻、forced
  const R = [{ r: batter, id: 'B', from: 0, forced: true, start: 0.3 }];
  const occ = runners.map(Boolean);
  runners.forEach((r, i) => {
    if (!r) return;
    const forced = i === 0 || (i === 1 && occ[0]) || (i === 2 && occ[0] && occ[1]);
    let start;
    if (forced || outs === 2) start = 0.05;
    else if (groundBall) start = Infinity;
    else start = fly.land.t >= 1.2 ? Math.max(0.1, Math.min(fly.land.t, tf) - 0.4) : 0.15;
    R.push({ r, id: r.id, from: i + 1, forced, start });
  });
  const arrive = (x, n) => x.start + 0.55 * (x.from === 0 ? 1 : 0.6) + (n - x.from) * segT(x.r) * (has(x.r, 'dash') ? 0.97 : 1) + Math.max(0, n - x.from - 1) * 0.25;
  const throwArr = (n, from = P, t0 = tf) => {
    const b = BASE_POS[n % 4];
    const d = dist(from, b);
    return d < 3 ? t0 + d / fielderSpeed(f.p) : t0 + (infield ? TRANSFER : 0.8) + throwTime(d, f.p);
  };
  // 先の走者から行き先を決める（追い越さない）
  const lead = R.slice().sort((a, b) => b.from - a.from);
  let cap = 4;
  for (const x of lead) {
    let n = x.from;
    if (x.start === Infinity) { x.to = x.from; cap = x.from - 1; continue; }
    const minN = x.forced ? x.from + 1 : x.from;
    for (let k = x.from + 1; k <= cap; k++) {
      const margin = throwArr(k) - arrive(x, k) + rng.normal(0.25);
      if (k <= minN || margin >= 0.35) n = k; else break;
    }
    n = Math.max(minN, Math.min(n, cap));
    x.to = n; cap = n - 1;
  }
  // 守備：アウトにできる一番先の走者へ投げる
  const outsList = []; let t3 = Infinity, thirdForce = false;
  const cands = R.filter(x => x.to > x.from).sort((a, b) => b.to - a.to);
  let firstOut = null;
  for (const x of cands) {
    const force = x.forced && x.to === x.from + 1;
    const ta = throwArr(x.to);
    if (ta < arrive(x, x.to) - (force ? 0 : 0.1)) { firstOut = { x, t: ta, force }; break; }
  }
  const actors = [];
  const ballPts = fly.pts.filter(p => p.t <= tf);
  if (!ballPts.length || ballPts[ballPts.length - 1].t < tf) ballPts.push({ t: tf, x: P.x, y: P.y, z: 0.8 });
  actors.push(ballActor(ballPts, tf), fielderTo(f, P, tf));
  const covering = new Set([f.pos]);
  const coverBase = (n, t) => { const pos = n === 1 ? '1B' : n === 2 ? (P.x > 0 ? 'SS' : '2B') : n === 3 ? '3B' : 'C'; const c = F.find(z => z.pos === pos); if (c && !covering.has(pos)) { covering.add(pos); actors.push(fielderTo(c, BASE_POS[n % 4], Math.max(t - 0.1, reactTime(c.p) + dist(c.at, BASE_POS[n % 4]) / fielderSpeed(c.p)))); } };
  if (firstOut) {
    const { x, t, force } = firstOut;
    outsList.push(x.id); x.outAt = t;
    if (outs + 1 >= 3) { t3 = t; thirdForce = force || x.id === 'B'; }
    coverBase(x.to, t);
    actors.push(throwActor(P, BASE_POS[x.to % 4], tf + TRANSFER, t));
    // 併殺：フォースで1つ取り、一塁へ転送
    const bat = R[0];
    if (force && x.id !== 'B' && outs + 1 < 3 && bat.to === 1) {
      const pivot = F.find(z => z.pos === (x.to === 2 ? (P.x > 0 ? 'SS' : '2B') : x.to === 3 ? '3B' : 'C')) || f;
      const t2 = t + 0.3 + throwTime(dist(BASE_POS[x.to % 4], BASE_POS[1]), pivot.p);
      if (t2 < arrive(bat, 1)) {
        outsList.push('B'); bat.outAt = t2; coverBase(1, t2);
        actors.push(throwActor(BASE_POS[x.to % 4], BASE_POS[1], t + 0.3, t2));
        if (outs + 2 >= 3) { t3 = t2; thirdForce = true; }
      }
    }
  } else {
    const tgt = cands.length ? cands[0].to : 2;
    coverBase(tgt, throwArr(tgt));
    actors.push(throwActor(P, BASE_POS[tgt % 4], tf + TRANSFER, throwArr(tgt)));
  }
  actors.push(...fieldersIdle(F.filter(z => !covering.has(z.pos))));
  const moves = [];
  for (const x of R) {
    if (x.outAt != null) { actors.push(runnerKeys(x.r, x.from, x.to, x.start, segT(x.r), x.id === 'B' ? 'B' : null, x.outAt)); continue; }
    if (x.to === x.from) { actors.push(standing(x.r, x.from)); continue; }
    if (x.to === 4 && outs + outsList.length >= 3 && (thirdForce || arrive(x, 4) >= t3)) { actors.push(runnerKeys(x.r, x.from, 3, x.start, segT(x.r), x.id === 'B' ? 'B' : null)); continue; }
    moves.push({ runner: x.id, to: x.to });
    actors.push(runnerKeys(x.r, x.from, x.to, x.start, segT(x.r), x.id === 'B' ? 'B' : null));
  }
  const bat = R[0];
  let kind, desc;
  if (bat.outAt != null) { kind = outsList.length >= 2 ? 'dp' : 'groundout'; desc = outsList.length >= 2 ? 'ゲッツー' : (groundBall ? 'ゴロ' : 'アウト'); }
  else if (firstOut) { kind = 'fc'; desc = 'フィルダースチョイス'; }
  else { kind = ['single', 'single', 'double', 'triple', 'ihr'][bat.to]; desc = ['ヒット', 'ヒット', 'ツーベース', 'スリーベース', 'ランニングホームラン'][bat.to]; }
  if (kind === 'single' && dropped) desc = 'ヒット（おとした）';
  tl.actors = actors;
  tl.end = Math.max(...actors.flatMap(a => a.keys.map(k => k.t))) + 0.6;
  return { play: { outs: outsList, moves, kind }, kind, desc, timeline: tl };
}

// ── 絵のための動き ──
function ballActor(pts, until) { return { id: 'ball', kind: 'ball', keys: pts.filter(p => p.t <= until + 1e-9).map(p => ({ t: p.t, x: p.x, y: p.y, z: p.z })) }; }
function throwActor(a, b, t0, t1) {
  t0 = Math.min(t0, t1);
  const keys = []; const n = 8;
  for (let i = 0; i <= n; i++) { const u = i / n; keys.push({ t: t0 + (t1 - t0) * u, x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u, z: 1.6 + Math.sin(u * Math.PI) * Math.min(6, dist(a, b) * 0.06) }); }
  return { id: 'ball', kind: 'ball', keys };
}
function fielderTo(f, pt, t) { const r = reactTime(f.p); return { id: f.p.id, kind: 'fielder', pos: f.pos, keys: [{ t: 0, x: f.at.x, y: f.at.y }, { t: r, x: f.at.x, y: f.at.y }, { t: Math.max(t, r + 0.01), x: pt.x, y: pt.y }] }; }
function fieldersIdle(list) { return list.map(f => ({ id: f.p.id, kind: 'fielder', pos: f.pos, keys: [{ t: 0, x: f.at.x, y: f.at.y }] })); }
function standing(r, base) { const b = BASE_POS[base % 4]; return { id: r.id, kind: 'runner', keys: [{ t: 0, x: b.x, y: b.y }] }; }
// 走者の動き：from 塁から to 塁まで。outAt があればその時刻で止まる（アウト）
function runnerKeys(r, from, to, start, seg, id, outAt) {
  const keys = []; let t = Number.isFinite(start) ? start : 0;
  const b0 = BASE_POS[from % 4]; keys.push({ t: 0, x: b0.x, y: b0.y }); keys.push({ t, x: b0.x, y: b0.y });
  for (let n = from + 1; n <= to; n++) {
    t += seg + (n === from + 1 ? (from === 0 ? 0.55 : 0.33) : 0.25);
    const b = BASE_POS[n % 4];
    keys.push({ t, x: b.x, y: b.y });
    if (outAt != null && t >= outAt) { const k = keys[keys.length - 2]; const u = Math.max(0, Math.min(1, (outAt - k.t) / (t - k.t))); keys[keys.length - 1] = { t: outAt, x: k.x + (b.x - k.x) * u, y: k.y + (b.y - k.y) * u, out: true }; break; }
  }
  return { id: id || r.id, kind: 'runner', keys };
}

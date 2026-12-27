// 試合の進行役：1球ずつの流れ（えらぶ→ふりかぶる→投げる→打つ→守る→結果）を時間で進める。絵は持たない
import { newGame, battingSide, fieldingSide, runs, callPitch } from './rules.js';
import { makeRng } from './rng.js';
import { makePitch, cellTarget } from './pitch.js';
import { cpuPitchChoice, cpuBatterSwing, recommend } from './ai.js';
import { judge, simAtBat } from './autoplay.js';

export const SWING_DELAY = 0.12;   // ボタンを押してからバットが球に届くまで（全員同じ）
export const T = { windup: 0.95, cpuThink: 0.7, call: 0.75, result: 1.5, change: 1.8, after: 0.35 };
export const LEVEL = {
  easy: { ease: { spd: 0.86, brk: 0.55 }, radius: 1.5, assist: 0.55, acc: 1.0 },
  normal: { ease: { spd: 0.95, brk: 0.85 }, radius: 1.18, assist: 0.2, acc: 0.86 },
  hard: { ease: { spd: 1, brk: 1 }, radius: 1.0, assist: 0, acc: 0.72 },
};
const POS9 = ['C', '1B', '2B', '3B', 'SS', 'LF', 'CF', 'RF'];

// 打順と守備位置（DH なし：投手が9番）
export function buildLineup(team, starterIdx = 0) {
  const used = new Set(); const defense = {};
  for (const pos of POS9) {
    // 同じ位置が本職の人の中から、いちばん力のある人（看板選手が控えに回らないように）
    const val = (b) => b.meet + b.power + b.speed * 0.5 + b.field * 0.8;
    const best = (list) => list.reduce((m, b) => (!m || val(b) > val(m) ? b : m), null);
    const free = team.batters.filter(b => !used.has(b.id));
    const p = best(free.filter(b => b.pos[0] === pos)) || best(free.filter(b => b.pos.includes(pos))) || free[0];
    used.add(p.id); defense[pos] = p;
  }
  const sps = team.pitchers.filter(p => p.role === 'SP');
  const sp = sps[starterIdx % sps.length];
  defense.P = sp;
  const f = POS9.map(pos => defense[pos]);
  const score = (b, w) => b.meet * w[0] + b.power * w[1] + b.speed * w[2];
  const pick = (w) => { const best = f.filter(b => !order.includes(b)).sort((a, c) => score(c, w) - score(a, w))[0]; order.push(best); return best; };
  const order = [];
  const slot = {};
  slot[3] = pick([0.4, 1, 0]); slot[2] = pick([1, 0.6, 0.2]); slot[4] = pick([0.3, 1, 0]); slot[0] = pick([0.6, 0, 1]); slot[1] = pick([1, 0, 0.5]);
  slot[5] = pick([0.6, 0.8, 0]); slot[6] = pick([1, 0.3, 0.2]); slot[7] = pick([1, 1, 1]);
  const lineup = [0, 1, 2, 3, 4, 5, 6, 7].map(i => slot[i].id).concat(sp.id);
  return { lineup, defense: Object.fromEntries(Object.entries(defense).map(([k, v]) => [k, v.id])), pitcher: sp.id, used: [sp.id] };
}

// 途中保存の形を確かめる（古い版・壊れた保存・知らない選手は使わない）
export function validSnap(snap, teams) {
  try {
    const S = snap && snap.S; if (!S || typeof S !== 'object') return false;
    const ids = new Set(); for (const t of [teams.away, teams.home]) for (const p of [...t.batters, ...t.pitchers]) ids.add(p.id);
    const obj = (o) => o && typeof o === 'object' && !Array.isArray(o);
    if (!['away', 'home'].includes(S.userSide) || !LEVEL[S.level] || ![3, 6, 9].includes(S.innings)) return false;
    if (!obj(S.count) || !obj(S.stats) || !obj(S.side) || !obj(S.G)) return false;
    const G = S.G;
    if (!Number.isInteger(G.inning) || typeof G.top !== 'boolean' || !Array.isArray(G.bases) || G.bases.length !== 3 || !obj(G.score) || !Array.isArray(G.score.away) || !Array.isArray(G.score.home) || !obj(G.order)) return false;
    for (const k of ['outs', 'balls', 'strikes', 'paCount']) if (!Number.isInteger(G[k]) || G[k] < 0) return false;
    for (const side of ['away', 'home']) {
      const s = S.side[side]; if (!obj(s) || !Array.isArray(s.lineup) || s.lineup.length !== 9 || !obj(s.defense) || !Array.isArray(s.used)) return false;
      if (![...s.lineup, s.pitcher, ...Object.values(s.defense)].every(id => ids.has(id))) return false;
      if (!Number.isInteger(G.order[side]) || G.order[side] < 0 || G.order[side] > 8) return false;
    }
    return true;
  } catch { return false; }
}

export function createGame({ teams, userSide = 'home', innings = 3, level = 'normal', seed = 1, snap = null, starters = { away: 0, home: 0 } }) {
  const all = new Map();
  for (const t of [teams.away, teams.home]) for (const p of [...t.batters, ...t.pitchers]) all.set(p.id, p);
  const P = (id) => all.get(id);
  let S;   // 保存できる状態（JSONにできるものだけ）
  if (snap) S = JSON.parse(JSON.stringify(snap.S));
  else S = { seed, innings, level, userSide, G: newGame({ innings }), side: { away: buildLineup(teams.away, starters.away), home: buildLineup(teams.home, starters.home) }, count: {}, autoDefense: false, stats: {} };
  const L = LEVEL[S.level] || LEVEL.normal;   // 強さは保存の中身から（再開しても変わらない）
  const listeners = {};
  const emit = (ev, d) => (listeners[ev] || []).forEach(f => f(d));
  let rng, phase, clock = 0, cur = null, lastTypes = [];

  const G = () => S.G;
  const batSide = () => battingSide(S.G), fldSide = () => fieldingSide(S.G);
  const batter = () => P(S.side[batSide()].lineup[S.G.order[batSide()]]);
  const pitcher = () => P(S.side[fldSide()].pitcher);
  const defenseOf = (side) => Object.fromEntries(Object.entries(S.side[side].defense).map(([k, id]) => [k, P(id)]));
  const fatigue = (p) => { const c = S.count[p.id] || 0; const lim = p.stamina * 1.05; return Math.max(0, Math.min(1, (c - lim) / 45)); };
  const userBats = () => S.userSide && batSide() === S.userSide;
  const userFields = () => S.userSide && fldSide() === S.userSide && !S.autoDefense;
  const st = (id) => (S.stats[id] = S.stats[id] || { pa: 0, ab: 0, h: 0, hr: 0, rbi: 0, bb: 0, k: 0, ip3: 0, er: 0, so: 0 });

  // 打席の始め：乱数をこの打席の種で作り直す（途中から再開しても同じ打席になる）
  function startPA() {
    rng = makeRng((S.seed * 1000003 + S.G.paCount * 7919 + 17) >>> 0);
    lastTypes = [];
    maybeRelief();
    emit('pa', { batter: batter(), pitcher: pitcher(), G: S.G });
    nextPitch();
  }
  function maybeRelief() {
    const side = fldSide(); const s = S.side[side]; const p = P(s.pitcher);
    if (side === S.userSide && !S.autoDefense) return;   // 人の投手は人が代える
    if (fatigue(p) < 0.35) return;
    const team = side === 'away' ? teams.away : teams.home;
    const next = team.pitchers.find(x => x.role === 'RP' && !s.used.includes(x.id));
    if (!next) return;
    s.used.push(next.id); s.pitcher = next.id; s.defense.P = next.id;
    const i = s.lineup.indexOf(p.id); if (i >= 0) s.lineup[i] = next.id;
    emit('relief', { side, out: p, in: next });
  }
  function nextPitch() {
    if (S.G.over) { phase = 'over'; emit('over', { G: S.G }); return; }
    cur = { swing: null };
    if (S.userSide && fldSide() === S.userSide && S.autoDefense) return runAutoHalf();
    if (userFields()) { phase = 'pitchSelect'; clock = 0; cur.rec = recommend({ balls: S.G.balls, strikes: S.G.strikes, pitcher: pitcher(), last: lastTypes }); emit('select', cur.rec); }
    else { phase = 'cpuThink'; clock = 0; }
  }
  function throwPitch(choice, accuracy) {
    const p = pitcher(); const G = S.G;
    S.count[p.id] = (S.count[p.id] || 0) + 1;
    lastTypes.unshift(choice.type); lastTypes.length = Math.min(lastTypes.length, 3);
    const sit = { balls: G.balls, strikes: G.strikes, risp: !!(G.bases[1] || G.bases[2]), inning: G.inning, firstPitch: G.balls + G.strikes === 0 };
    cur.sit = sit;
    cur.pitch = makePitch({ pitcher: p, type: choice.type, target: choice.target || cellTarget(choice.cell), accuracy, fatigue: fatigue(p), ease: userBats() ? L.ease : { spd: 1, brk: 1 }, situation: sit }, rng);
    cur.choice = choice;
    phase = 'windup'; clock = 0;
    emit('windup', { pitch: cur.pitch });
  }
  // 人：投げる球を決める（type, cell 0〜16）
  // timing＝縮む輪を押した正確さ（0〜1、1がぴったり。やさしいは使わない）
  function userPitch({ type, cell, timing = 1 }) {
    if (phase !== 'pitchSelect') return false;
    const p = pitcher();
    if (type !== 'straight' && !p.pitches.some(x => x.type === type)) return false;
    if (!(cell >= 0 && cell < 17)) return false;
    const acc = S.level === 'easy' ? L.acc : L.acc * (0.55 + 0.45 * Math.max(0, Math.min(1, timing)));
    throwPitch({ type, cell, target: cellTarget(cell) }, acc);
    return true;
  }
  // 人の投手交代：ベンチの中継ぎ（まだ出ていない投手）から選ぶ
  function bullpen() {
    const side = S.userSide; if (!side) return [];
    const team = side === 'away' ? teams.away : teams.home; const s = S.side[side];
    return team.pitchers.filter(x => !s.used.includes(x.id));
  }
  function changePitcher(id) {
    if (phase !== 'pitchSelect') return false;
    const side = S.userSide; const s = S.side[side];
    const next = bullpen().find(x => x.id === id); if (!next) return false;
    const old = P(s.pitcher);
    s.used.push(next.id); s.pitcher = next.id; s.defense.P = next.id;
    const i = s.lineup.indexOf(old.id); if (i >= 0) s.lineup[i] = next.id;
    lastTypes = [];
    cur.rec = recommend({ balls: S.G.balls, strikes: S.G.strikes, pitcher: next, last: [] });
    emit('relief', { side, out: old, in: next }); emit('select', cur.rec);
    return true;
  }
  // 人：スイング（cursor はホームベース上の位置、mode は normal|power）。押した瞬間に呼ぶ
  function userSwing({ cursor, mode = 'normal' } = {}) {
    if (!userBats() || cur.swing || (phase !== 'pitching' && phase !== 'windup')) return false;
    const contactT = (phase === 'windup' ? clock - T.windup : clock) + SWING_DELAY;
    let c = cursor || { x: 0, z: 0.78 };
    if (L.assist && cur.pitch) {   // 枠が球に少し寄る
      const a = cur.pitch.at; c = { x: c.x + (a.x - c.x) * L.assist, z: c.z + (a.z - c.z) * L.assist };
    }
    cur.swing = { swing: true, cursor: c, mode, dt: contactT - cur.pitch.time, radiusMul: L.radius, at: contactT };
    emit('swing', cur.swing);
    return true;
  }
  function resolvePitch() {
    const G0 = { outs: S.G.outs, bases: S.G.bases.slice(), score: runs(S.G, batSide()) };
    const b = batter(), side = batSide();
    let sw = cur.swing;
    if (!userBats()) sw = cur.cpuSw || cpuBatterSwing({ pitch: cur.pitch, batter: b, level: S.userSide ? S.level : 'normal', balls: S.G.balls, strikes: S.G.strikes }, rng);
    else if (!sw || Math.abs(sw.dt) > 0.45) sw = sw && Math.abs(sw.dt) <= 0.45 ? sw : (sw ? { ...sw, dt: Math.sign(sw.dt) * 0.45 } : { swing: false });
    const ctx = { G: S.G, pitcher: pitcher(), batter: b, defense: defenseOf(fldSide()), runnerOf: P };
    const out = judge(ctx, cur.pitch, sw, rng, cur.sit);
    out.scored = runs(S.G, side) - G0.score; out.before = G0; out.batter = b; out.side = side;
    record(out, b, ctx.pitcher);
    cur.out = out;
    emit('call', out);
    if (out.res && out.res.play) { phase = 'play'; clock = 0; emit('play', out); }
    else { phase = out.result ? 'result' : 'call'; clock = 0; if (out.result) emit('result', out); }
  }
  function record(out, b, p) {
    if (!out.result) return;
    const s = st(b.id), q = st(p.id);
    s.pa++; s.rbi += out.scored || 0; q.er += out.scored || 0;
    if (out.result === 'walk') { s.bb++; return; }
    if (out.result !== 'sacfly') s.ab++;
    if (out.result === 'strikeout') { s.k++; q.so++; }
    if (['single', 'double', 'triple', 'hr', 'ihr'].includes(out.result)) s.h++;
    if (out.result === 'hr' || out.result === 'ihr') s.hr++;
  }
  // まもり おまかせ：守る番の残りを計算で進める（1打席ずつ、結果を知らせる）
  function runAutoHalf() {
    const side = fldSide(); const inning = S.G.inning;
    const lines = [];
    while (!S.G.over && fldSide() === side && S.G.inning === inning) {
      rng = makeRng((S.seed * 1000003 + S.G.paCount * 7919 + 17) >>> 0);
      maybeRelief();
      const b = batter(), p = pitcher(), bs = batSide(); const before = runs(S.G, bs);
      const ctx = { G: S.G, pitcher: p, batter: b, defense: defenseOf(side), runnerOf: P, level: S.level, fatigue: fatigue(p), last: [] };
      const r = simAtBat(ctx, rng);
      S.count[p.id] = (S.count[p.id] || 0) + r.pitches;
      const out = { result: r.result, scored: runs(S.G, bs) - before, res: r.res };
      record(out, b, p);
      lines.push({ batter: b, result: r.result, desc: r.res ? r.res.desc : null, scored: out.scored });
    }
    emit('autoHalf', { lines, G: S.G });
    lastHalf = S.G.inning + (S.G.top ? 't' : 'b');   // チェンジはここで済んだ
    phase = S.G.over ? 'over' : 'change'; clock = 0;
    if (S.G.over) emit('over', { G: S.G }); else emit('save', snapshot());
  }

  function update(dt) {
    if (phase === 'over') return;
    clock += dt;
    switch (phase) {
      case 'cpuThink': if (clock >= T.cpuThink) { const ch = cpuPitchChoice({ balls: S.G.balls, strikes: S.G.strikes, pitcher: pitcher(), last: lastTypes }, rng); throwPitch(ch, ch.accuracy); } break;
      case 'windup': if (clock >= T.windup) {
        phase = 'pitching'; clock -= T.windup;
        // CPUの打者は放した瞬間に振るかを決める（3Dで振り始めを球に合わせるため。判定まで乱数を使う所はないので結果は同じ）
        if (!userBats()) cur.cpuSw = cpuBatterSwing({ pitch: cur.pitch, batter: batter(), level: S.userSide ? S.level : 'normal', balls: S.G.balls, strikes: S.G.strikes }, rng);
        emit('release', { pitch: cur.pitch });
      } break;
      case 'pitching': if (clock >= cur.pitch.time + 0.18 || (cur.swing && clock >= Math.max(cur.swing.at, cur.pitch.time) + 0.02)) resolvePitch(); break;
      case 'call': if (clock >= T.call) afterPitch(); break;
      case 'play': if (clock >= cur.out.res.timeline.end) { phase = 'result'; clock = 0; emit('result', cur.out); } break;
      case 'result': if (clock >= T.result) afterPitch(); break;
      case 'change': if (clock >= T.change) startPA(); break;
    }
  }
  let lastHalf = null;
  function afterPitch() {
    if (S.G.over) { phase = 'over'; emit('over', { G: S.G }); return; }
    const half = S.G.inning + (S.G.top ? 't' : 'b');
    if (cur.out && cur.out.result) {
      if (half !== lastHalf) { lastHalf = half; phase = 'change'; clock = 0; emit('half', { G: S.G }); emit('save', snapshot()); return; }
      emit('save', snapshot());
      startPA();
    } else nextPitch();
  }
  // 途中保存：打席の始めの状態だけを保存する
  function snapshot() { return { v: 1, S: JSON.parse(JSON.stringify(S)) }; }
  function setAutoDefense(on) { S.autoDefense = !!on; if (on && phase === 'pitchSelect') runAutoHalf(); }

  lastHalf = S.G.inning + (S.G.top ? 't' : 'b');
  return {
    get lv() { return L; }, get phase() { return phase; }, get clock() { return clock; }, get cur() { return cur; }, get G() { return S.G; }, get S() { return S; },
    // 当たる時刻（リリースからの秒）。振らない・まだ決まっていないときは null
    get swingAt() { const w = cur && (cur.swing || cur.cpuSw); return w && w.swing && cur.pitch ? (w.at != null ? w.at : cur.pitch.time + w.dt) : null; },
    batter, pitcher, defenseOf, player: P, fatigue: () => fatigue(pitcher()), userBats, userFields,
    start() { if (S.G.over) { phase = 'over'; return; } startPA(); },
    update, userPitch, userSwing, setAutoDefense, snapshot, bullpen, changePitcher, stats: (id) => st(id),
    on(ev, f) { (listeners[ev] = listeners[ev] || []).push(f); },
  };
}

// 試合の進行役。画面（DOM・Canvas）とは切り離し、node でも動く。
// 1球の流れ：intro（だれの番か）→ aim（こちらが投げる番なら的を選ぶ）→ windup（投手のふりかぶり）
//            → pitch（球が来る・バット）→ hitstop → batted（打球が転がる）→ call（判定の大きな文字・走者が走る）
//            → change（攻守交代）→ … → gameover
import { makeRng } from './rng.js';
import { makeBall, stepBall } from './physics.js';
import { BOARD, makeWorld, makeJudge } from './board.js';
import { pitchPath, makePitch, stepPitch, isStrikeZone, SWEET_X } from './pitch.js';
import { makeBat, resetBat, swing, stepPlay, stepBat, BAT, BOX } from './bat.js';
import { newGame, applyPitchResult, battingSide } from './rules.js';
import { CPU_PITCH, PLAYER_PITCH, cpuChoosePitch, cpuBatDecide } from './ai.js';

// 投手がプレートの上で動ける左右の幅
export const MOUND = { min: -36, max: 36, step: 12 };
const CPU_PIT_X = { easy: [0], normal: [-24, -12, 0, 0, 12, 24], hard: [-36, -24, -12, 0, 12, 24, 36] };
const CPU_BAT_X = [-8, -4, 0, 0, 4, 8];
export const MAGIC_WINDOW = 0.35;      // まきゅうで床が下がっている時間（秒）
export const TIMES = {
  intro: 1.3, windup: 0.9, callShort: 0.9, callHit: 1.7, callHR: 2.6, change: 1.9, runPerBase: 0.3,
  hitstopSweet: 0.09, hitstopOther: 0.04,
};
const STEP = 1 / 240;
export const CPU_TEAM = 'ロボッツ';
export const PLAYER_TEAM = 'みんな';

// 投球がバットの芯の高さ（本塁の少し手前）に来る時刻から、押すべき時刻を逆算する
export function idealPress(p0) {
  const p = { ...p0, ball: { ...p0.ball } };
  let t = 0;
  while (p.ball.y < -6 && !p.done && t < 3) { stepPitch(p, 1 / 960, {}); t += 1 / 960; }
  return t - BAT.T;
}

const CALL_TEXT = {
  BALL: 'ボール', STRIKE_LOOK: 'ストライク！', STRIKE_SWING: 'からぶり！', FOUL: 'ファウル',
  OUT: 'アウト！', '1B': 'ヒット！', '2B': 'ツーベース！', '3B': 'スリーベース！', HR: 'ホームラン！',
};

export function createGame({ seed = 1, innings = 3, playerTop = true, players = [{ name: 'パパ', level: 'normal' }] } = {}) {
  const world = makeWorld(BOARD);
  const listeners = [];
  const g = {
    players, world,
    rs: newGame({ innings, playerTop, nPlayers: players.length }),
    rng: makeRng(seed),
    phase: 'intro', t: 0,
    pitch: null, bat: makeBat(), ball: null, judge: null, hit: null,
    choice: { col: 0, row: 0, type: 'straight' },
    magicLeft: players.map(p => PLAYER_PITCH[p.level].magic),   // こちらの投げる人ごと
    cpuMagicUsed: players.map(() => 0),                          // こちらの打つ人ごと
    magicT: null, cpuSwingAt: null, cpuMagicAt: null,
    call: null, runners: [], runT: 0, result: null,
    batX: 0, pitX: 0,            // こちらの打者・投手の立つ位置（打者ごと・投手ごとではなく、みんなで共通。試合のあいだ残る）
    cpuBatX: 0, curPitX: 0,      // コンピューターの打者の位置／いま投げている投手の位置（絵に使う）
    posRng: makeRng(seed * 31 + 7),   // 立つ位置だけの乱数（試合の乱数の並びを変えないため別にする）
    auto: false, demo: false, demoCued: false, timeScale: 1, acc: 0,
    on(fn) { listeners.push(fn); },
  };
  const emit = (type, data = {}) => { for (const fn of listeners) fn({ ...data, type }); };
  const side = () => battingSide(g.rs);
  g.side = side;
  g.batterPerson = () => players[g.rs.batterIdx];
  g.pitcherPerson = () => players[g.rs.pitcherIdx];
  g.person = () => (side() === 'player' ? g.batterPerson() : g.pitcherPerson());
  g.cpuBatterName = () => `ロボ${g.rs.cpuBatter + 1}ごう`;
  g.magicActive = () => g.magicT !== null && g.pitch && g.pitch.t < g.magicT + MAGIC_WINDOW;

  function setPhase(p) { g.phase = p; g.t = 0; emit('phase', { phase: p }); }

  // 打者・投手の立つ位置を、いまの攻守に合わせる
  function syncStance() {
    if (side() === 'player') { g.bat.ox = g.batX; }
    else { g.bat.ox = g.cpuBatX; g.curPitX = g.pitX; }
  }
  function startIntro() {
    if (side() === 'cpu') g.cpuBatX = g.posRng.pick(CPU_BAT_X);
    resetBat(g.bat); syncStance(); g.pitch = null; g.ball = null; g.hit = null; g.magicT = null;
    setPhase('intro');
    const p = g.person();
    const text = side() === 'player' ? `${p.name} の ばん！` : `${p.name} が なげるよ！`;
    const sub = side() === 'player' ? 'ボールが きたら おしてね' : `あいては ${g.cpuBatterName()}`;
    emit('batter', { side: side(), name: p.name, text, sub });
  }

  function nextPitch() {
    resetBat(g.bat); syncStance(); g.pitch = null; g.ball = null; g.hit = null; g.magicT = null;
    if (side() === 'player') startWindup();
    else setPhase('aim');
  }

  function startWindup() {
    g.cpuSwingAt = null; g.cpuMagicAt = null;
    setPhase('windup');
    emit('windup', { side: side() });
  }

  function release() {
    const rng = g.rng;
    if (side() === 'player') {
      const lv = g.batterPerson().level, cfg = CPU_PITCH[lv];
      const left = cfg.magic - g.cpuMagicUsed[g.rs.batterIdx];
      const ch = g.demo ? { type: 'straight', col: 0, row: 0, magic: false } : cpuChoosePitch(g.rs, lv, rng, left);
      g.curPitX = g.demo ? 0 : g.posRng.pick(CPU_PIT_X[lv]);
      g.pitch = makePitch({ type: ch.type, col: ch.col, row: ch.row, speedBase: cfg.speedBase, breakAccel: cfg.breakAccel, aimSd: cfg.aimSd, rng, assist: cfg.assist, relX: g.curPitX });
      g.pitch.sweetX = SWEET_X + g.batX;   // やさしい：球をバットの芯へ寄せる（打者が動けば寄せる先も動く）
      if (ch.magic) {
        // 床の上を通らない球（コースの外れ・大きな曲がり）では使わない：写しで先に転がして確かめる
        const at = (BOARD.magicFloor.y - 40 - BOARD.pitcherRelease.y) / g.pitch.ball.vy;
        const sim = JSON.parse(JSON.stringify(g.pitch));
        let tt = 0;
        while (!sim.done && tt < 3) { stepPitch(sim, STEP, { magicActive: sim.t >= at && sim.t < at + MAGIC_WINDOW }); tt += STEP; }
        if (sim.vanished) { g.cpuMagicUsed[g.rs.batterIdx]++; g.cpuMagicAt = at; }
      }
      g.autoSwingAt = g.demo ? idealPress(g.pitch) : idealPress(g.pitch) + rng.normal(0.035);
      g.demoCued = false;
    } else {
      const lv = g.pitcherPerson().level, pc = PLAYER_PITCH[lv];
      const c = g.choice;
      g.curPitX = g.pitX;
      g.pitch = makePitch({ type: c.type, col: c.col, row: c.row, speedBase: pc.speedBase, breakAccel: pc.breakAccel, aimSd: pc.aimSd, rng, relX: g.pitX });
      const d = cpuBatDecide(g.rs, g.pitch, lv, rng);
      g.cpuSwingAt = d.swing ? idealPress(g.pitch) + d.timingErr : null;
    }
    setPhase('pitch');
    emit('release', { pitchType: g.pitch.type, side: side() });
  }

  function finishPitch(result) {
    g.demo = false;
    g.result = result;
    const before = g.rs;
    const o = applyPitchResult(g.rs, result);
    g.rs = o.state;
    const ev = o.events;
    // 走者の動き（見せるだけ）
    const moves = [];
    if (ev.includes('walk')) {
      moves.push([0, 1]);
      const b = before.bases;
      if (b[0]) { moves.push([1, 2]); if (b[1]) { moves.push([2, 3]); if (b[2]) moves.push([3, 4]); } }
    } else if (['1B', '2B', '3B', 'HR'].includes(result)) {
      const n = { '1B': 1, '2B': 2, '3B': 3, HR: 4 }[result];
      for (let i = 3; i >= 1; i--) if (before.bases[i - 1]) moves.push([i, Math.min(4, i + n)]);
      moves.push([0, n]);
    }
    g.runners = moves.map(([from, to]) => ({ from, to }));
    g.runT = 0;
    const runDur = moves.reduce((m, [a, b]) => Math.max(m, (b - a) * TIMES.runPerBase), 0);
    const runs = ev.filter(e => e === 'run').length;
    let text = CALL_TEXT[result];
    if (ev.includes('strikeout')) text = 'さんしん！';
    if (ev.includes('walk')) text = 'フォアボール';
    let sub = runs > 0 ? `${runs}てん はいった！` : '';
    if (ev.includes('sayonara')) { text = 'サヨナラ！'; }
    const good = (battingSide(before) === 'player') === ['1B', '2B', '3B', 'HR', 'BALL'].includes(result) || (ev.includes('walk') && battingSide(before) === 'player');
    const big = ['1B', '2B', '3B', 'HR', 'OUT'].includes(result) || ev.includes('strikeout') || ev.includes('walk');
    const dur = result === 'HR' ? TIMES.callHR : big ? TIMES.callHit : TIMES.callShort;
    g.call = { text, sub, result, good, big, events: ev, dur: Math.max(dur, runDur + 0.4), before };
    setPhase('call');
    emit('call', g.call);
    for (const e of ev) if (e !== 'gameover') emit(e, { before, after: g.rs });
  }

  function afterCall() {
    const ev = g.call.events;
    g.runners = [];
    if (g.rs.over) { setPhase('gameover'); emit('gameover', { winner: g.rs.winner, rs: g.rs }); return; }
    if (ev.includes('change')) {
      setPhase('change');
      const half = g.rs.half === 'top' ? 'おもて' : 'うら';
      emit('changeBanner', { text: 'チェンジ！', sub: `${g.rs.inning}かい ${half}${ev.includes('extra') ? '（えんちょう）' : ''}` });
      return;
    }
    const paOver = g.rs.balls === 0 && g.rs.strikes === 0;   // 打者が替わると0-0に戻る
    if (paOver) startIntro(); else nextPitch();
  }

  function stepFixed(h) {
    g.t += h;
    switch (g.phase) {
      case 'intro':
        stepBat(g.bat, h);
        if (g.t >= TIMES.intro) nextPitch();
        break;
      case 'aim':
        if (g.auto && g.t > 0.3) {
          g.choice = { col: g.rng.int(5) - 2, row: g.rng.int(5) - 2, type: g.rng.pick(['straight', 'curve', 'shoot', 'slow']) };
          if (Math.abs(g.choice.col) < 2 && g.rng.next() < 0.5) g.choice.row = g.rng.int(3) - 1;
          g.throwPitch();
        }
        break;
      case 'windup':
        if (g.t >= TIMES.windup) release();
        break;
      case 'pitch': {
        const p = g.pitch;
        if (side() === 'player' && g.demo && !g.demoCued && p.t >= g.autoSwingAt - 0.15) { g.demoCued = true; emit('cue', {}); }
        if (side() === 'player' && (g.auto || g.demo) && p.t >= g.autoSwingAt && swing(g.bat)) emit('swing', { side: 'player' });
        if (side() === 'cpu' && g.cpuSwingAt !== null && p.t >= g.cpuSwingAt && swing(g.bat)) emit('swing', { side: 'cpu' });
        let magicActive = g.magicActive();
        if (side() === 'player' && g.cpuMagicAt !== null && p.t >= g.cpuMagicAt) {
          if (g.magicT === null) { g.magicT = p.t; emit('magic', { side: 'cpu' }); }
          magicActive = g.magicActive();
        }
        const wasGone = p.ball.gone;
        const r = stepPlay(g.bat, p, h, { magicActive });
        if (!wasGone && p.ball.gone) emit('vanish', {});
        if (r.hit) {
          g.hit = r.hit;
          g.ball = makeBall(r.hit.x, r.hit.y, r.hit.vx, r.hit.vy, 0.01, r.hit.vz);
          g.judge = makeJudge(world);
          setPhase('hitstop');
          emit('hit', { quality: r.hit.quality, speed: Math.hypot(r.hit.vx, r.hit.vy, r.hit.vz), side: side() });
        } else if (p.done || g.t > 6) {
          const res = g.bat.swung ? 'STRIKE_SWING' : (isStrikeZone(p) ? 'STRIKE_LOOK' : 'BALL');
          emit('result', { result: res });
          finishPitch(res);
        }
        break;
      }
      case 'hitstop':
        if (g.t >= (g.hit.quality === 'sweet' ? TIMES.hitstopSweet : TIMES.hitstopOther)) setPhase('batted');
        break;
      case 'batted': {
        stepBat(g.bat, h);
        const ev = stepBall(g.ball, world, h);
        for (const e of ev) emit('ball', { kind: e.type, id: e.id, speed: e.speed });
        const r = g.judge.update(g.ball, ev, h);
        if (r) { emit('result', { result: r.result, how: r.how }); finishPitch(r.result); }
        break;
      }
      case 'call':
        stepBat(g.bat, h);
        g.runT += h;
        if (g.t >= g.call.dur) afterCall();
        break;
      case 'change':
        if (g.t >= TIMES.change) startIntro();
        break;
      default: break;
    }
  }

  g.update = (dt) => {
    if (!g.started) { g.started = true; startIntro(); }
    if (g.phase === 'gameover') return;
    g.acc += Math.min(dt, 0.1) * g.timeScale;   // 裏から戻った直後の大きな dt は切る
    while (g.acc >= STEP) { g.acc -= STEP; stepFixed(STEP); if (g.phase === 'gameover') break; }
  };

  // ── 操作 ──
  g.pressSwing = () => {
    if (g.phase !== 'pitch' || side() !== 'player') return false;
    const ok = swing(g.bat);
    if (ok) emit('swing', { side: 'player' });
    return ok;
  };
  g.setCourse = (col, row) => { g.choice.col = col; g.choice.row = row; };
  g.setType = (type) => { g.choice.type = type; };
  // こちらが投げる番の「どこに なげる？」の間だけ、ねらった通りの道を返す（盤に点線で出す）
  g.previewPath = () => {
    if (g.phase !== 'aim' || side() !== 'cpu') return null;
    const pc = PLAYER_PITCH[g.pitcherPerson().level], c = g.choice;
    const key = `${c.type}|${c.col}|${c.row}|${pc.speedBase}|${pc.breakAccel}|${g.pitX}`;
    if (g._pv && g._pv.key === key) return g._pv.pts;
    g._pv = { key, pts: pitchPath({ type: c.type, col: c.col, row: c.row, speedBase: pc.speedBase, breakAccel: pc.breakAccel, relX: g.pitX }) };
    return g._pv.pts;
  };
  // 打者を左右に動かす（dir -1＝左・+1＝右）。ふる前ならいつでも
  g.canMoveBatter = () => side() === 'player' && ['intro', 'windup', 'pitch'].includes(g.phase) && !g.bat.swung && !g.auto && !g.demo;
  g.moveBatter = (dir) => {
    if (!g.canMoveBatter()) return false;
    const x = Math.max(BOX.min, Math.min(BOX.max, g.batX + dir * BOX.step));
    if (x === g.batX) return false;
    g.batX = x; g.bat.ox = x;
    if (g.pitch) g.pitch.sweetX = SWEET_X + x;
    return true;
  };
  // 投手を左右に動かす。「どこに なげる？」の間だけ
  g.canMovePitcher = () => side() === 'cpu' && g.phase === 'aim';
  g.movePitcher = (dir) => {
    if (!g.canMovePitcher()) return false;
    const x = Math.max(MOUND.min, Math.min(MOUND.max, g.pitX + dir * MOUND.step));
    if (x === g.pitX) return false;
    g.pitX = x; g.curPitX = x;
    return true;
  };
  g.throwPitch = () => {
    if (g.phase !== 'aim') return false;
    startWindup(); return true;
  };
  g.canMagic = () => g.phase === 'pitch' && side() === 'cpu' && g.magicT === null &&
    g.magicLeft[g.rs.pitcherIdx] > 0 && !g.pitch.crossed && g.pitch.ball.y < BOARD.magicFloor.y + BOARD.magicFloor.h;
  g.pressMagic = () => {
    if (!g.canMagic()) return false;
    g.magicT = g.pitch.t; g.magicLeft[g.rs.pitcherIdx]--;
    emit('magic', { side: 'player' });
    return true;
  };

  // 最初の打者の合図は、聞き手が付いたあとの最初の update で出す
  g.phase = 'intro';
  return g;
}

// 試合のルール（カウント・走者・回・勝ち負け）。描画とは無関係の純粋な処理
export function newGame({ innings = 3, playerTop = true, nPlayers = 1 } = {}) {
  return {
    innings, inning: 1, half: 'top', playerTop, nPlayers,
    balls: 0, strikes: 0, outs: 0, bases: [false, false, false],
    score: { player: 0, cpu: 0 }, lineScore: { player: [], cpu: [] },
    over: false, winner: null, batterIdx: 0, pitcherIdx: 0, cpuBatter: 0,
  };
}

export const battingSide = (s) => ((s.half === 'top') === s.playerTop ? 'player' : 'cpu');
const homeSide = (s) => (s.playerTop ? 'cpu' : 'player');
const clone = (s) => ({ ...s, bases: [...s.bases], score: { ...s.score },
  lineScore: { player: [...s.lineScore.player], cpu: [...s.lineScore.cpu] } });

function addRuns(s, n, events) {
  if (n <= 0) return;
  const side = battingSide(s);
  s.score[side] += n;
  const i = s.inning - 1;
  s.lineScore[side][i] = (s.lineScore[side][i] || 0) + n;
  for (let k = 0; k < n; k++) events.push('run');
  // サヨナラ
  if (s.half === 'bottom' && s.inning >= s.innings && s.score[homeSide(s)] > s.score[side === 'player' ? 'cpu' : 'player']) {
    s.over = true; s.winner = homeSide(s);
    events.push('sayonara', 'gameover');
  }
}

function nextBatter(s) {
  s.balls = 0; s.strikes = 0;
  if (battingSide(s) === 'player') s.batterIdx = (s.batterIdx + 1) % s.nPlayers;
  else { s.pitcherIdx = (s.pitcherIdx + 1) % s.nPlayers; s.cpuBatter = (s.cpuBatter + 1) % 9; }
}

function endHalf(s, events) {
  const side = battingSide(s);
  const i = s.inning - 1;
  if (s.lineScore[side][i] === undefined) s.lineScore[side][i] = 0;
  s.outs = 0; s.balls = 0; s.strikes = 0; s.bases = [false, false, false];
  const home = homeSide(s), away = home === 'player' ? 'cpu' : 'player';
  if (s.half === 'top') {
    if (s.inning >= s.innings && s.score[home] > s.score[away]) {
      s.over = true; s.winner = home; events.push('gameover'); return;
    }
    s.half = 'bottom'; events.push('change'); return;
  }
  if (s.inning >= s.innings) {
    if (s.score[home] !== s.score[away]) {
      s.over = true; s.winner = s.score[home] > s.score[away] ? home : away; events.push('gameover'); return;
    }
    if (s.inning >= s.innings + 1) { s.over = true; s.winner = 'draw'; events.push('gameover'); return; }
    s.inning += 1; s.half = 'top'; events.push('extra', 'change'); return;
  }
  s.inning += 1; s.half = 'top'; events.push('change');
}

function recordOut(s, events) {
  s.outs += 1; events.push('out');
  if (s.outs >= 3) { nextBatter(s); endHalf(s, events); }
  else nextBatter(s);
}

export function applyPitchResult(state, r) {
  const s = clone(state); const events = [];
  if (s.over) return { state: s, events };
  switch (r) {
    case 'BALL':
      s.balls += 1;
      if (s.balls >= 4) {
        events.push('walk');
        const b = s.bases; let runs = 0;
        if (b[0]) { if (b[1]) { if (b[2]) runs = 1; b[2] = true; } b[1] = true; }
        b[0] = true;
        nextBatter(s);
        addRuns(s, runs, events);
      }
      break;
    case 'STRIKE_LOOK': case 'STRIKE_SWING':
      s.strikes += 1;
      if (s.strikes >= 3) { events.push('strikeout'); recordOut(s, events); }
      break;
    case 'FOUL':
      if (s.strikes < 2) s.strikes += 1;
      events.push('foul');
      break;
    case 'OUT':
      recordOut(s, events);
      break;
    case '1B': case '2B': case '3B': case 'HR': {
      const n = { '1B': 1, '2B': 2, '3B': 3, HR: 4 }[r];
      events.push('hit');
      let runs = 0; const nb = [false, false, false];
      for (let i = 2; i >= 0; i--) if (s.bases[i]) { const to = i + n; if (to >= 3) runs++; else nb[to] = true; }
      if (n >= 4) runs++; else nb[n - 1] = true;
      s.bases = nb;
      nextBatter(s);
      addRuns(s, runs, events);
      break;
    }
    default: throw new Error('unknown result ' + r);
  }
  return { state: s, events };
}

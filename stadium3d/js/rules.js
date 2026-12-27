// 野球のルール：カウント・アウト・走者・得点・イニング・試合の終わり（画面と分けて node でテストする）
export function newGame({ innings = 3 } = {}) {
  return { innings, inning: 1, top: true, outs: 0, balls: 0, strikes: 0, bases: [null, null, null],
    score: { away: [0], home: [] }, order: { away: 0, home: 0 }, over: false, winner: null, log: [], paCount: 0 };
}
export const battingSide = (G) => (G.top ? 'away' : 'home');
export const fieldingSide = (G) => (G.top ? 'home' : 'away');
export const runs = (G, side) => G.score[side].reduce((a, b) => a + b, 0);

function addRun(G) {
  const s = battingSide(G); const i = G.inning - 1;
  while (G.score[s].length <= i) G.score[s].push(0);
  G.score[s][i]++;
}
const walkoffNow = (G) => !G.top && G.inning >= G.innings && runs(G, 'home') > runs(G, 'away');

function endPA(G) {
  G.balls = 0; G.strikes = 0; G.paCount++;
  const s = battingSide(G); G.order[s] = (G.order[s] + 1) % 9;
}

function endHalf(G) {
  G.outs = 0; G.balls = 0; G.strikes = 0; G.bases = [null, null, null];
  const a = runs(G, 'away'), h = runs(G, 'home');
  if (G.top) {
    if (G.inning >= G.innings && h > a) return finish(G, 'home');
    G.top = false;
    while (G.score.home.length < G.inning) G.score.home.push(0);
  } else {
    if (G.inning >= G.innings) {
      if (a !== h) return finish(G, a > h ? 'away' : 'home');
      if (G.inning >= G.innings + 1) return finish(G, 'draw');
    }
    G.inning++; G.top = true; G.score.away.push(0);
  }
}
function finish(G, w) { G.over = true; G.winner = w; }

function addOut(G) { G.outs++; if (G.outs >= 3) { endHalf(G); return true; } return false; }

// 1球の判定。kind: 'ball'|'strike'|'foul'
export function callPitch(G, kind, batterId) {
  if (G.over) return { event: null };
  if (kind === 'ball') {
    G.balls++;
    if (G.balls >= 4) {
      // 押し出し：詰まっているところだけ進む
      const b = G.bases;
      if (b[0]) { if (b[1]) { if (b[2]) { addRun(G); } b[2] = b[1]; } b[1] = b[0]; }
      b[0] = batterId;
      endPA(G);
      if (walkoffNow(G)) finish(G, 'home');
      return { event: 'walk' };
    }
  } else if (kind === 'strike') {
    G.strikes++;
    if (G.strikes >= 3) { endPA(G); addOut(G); return { event: 'strikeout' }; }
  } else if (kind === 'foul') {
    if (G.strikes < 2) G.strikes++;
  }
  return { event: null };
}

// 打った球の結果をあてはめる。play = { outs:[runnerId|'B'], moves:[{runner, to}], kind }（to: 1〜3 塁、4＝生還）
// 守備の計算（fielding.js）が、3アウト目より後の得点などルール上入らないものは moves から外して渡す
export function applyPlay(G, play, batterId) {
  if (G.over) return;
  const startBases = G.bases.slice();
  const nb = [null, null, null];
  const out = new Set(play.outs);
  const moved = new Set(play.moves.map(m => m.runner));
  // 動かない走者はそのまま
  startBases.forEach((r, i) => { if (r && !out.has(r) && !moved.has(r)) nb[i] = r; });
  endPA(G);
  // 先の走者から順に（サヨナラの判定のため）
  const order = play.moves.slice().sort((x, y) => base(startBases, y.runner) - base(startBases, x.runner));
  let outsNow = G.outs + play.outs.length;
  if (outsNow >= 3) { G.outs = 2; addOut(G); return; }
  for (const m of order) {
    if (m.to >= 4) {
      addRun(G);
      if (walkoffNow(G) && play.kind !== 'hr') { finish(G, 'home'); return; }
    } else {
      nb[m.to - 1] = m.runner === 'B' ? batterId : m.runner;
    }
  }
  G.bases = nb; G.outs = outsNow;
  if (walkoffNow(G)) finish(G, 'home');
}
function base(bases, r) { if (r === 'B') return 0; const i = bases.indexOf(r); return i + 1; }

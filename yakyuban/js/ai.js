// コンピューターの頭脳と、強さごとの数値（強さ＝'easy'|'normal'|'hard'）
import { battingSide } from './rules.js';

// コンピューターが投げるとき（強さ＝打つ人の強さ）
export const CPU_PITCH = {
  easy: { speedBase: 300, breakAccel: 0, types: ['straight'], edge: 0, ballRate: 0.0, aimSd: 0, magic: 0, assist: true },
  normal: { speedBase: 420, breakAccel: 900, types: ['straight', 'curve', 'shoot', 'slow'], edge: 0.5, ballRate: 0.2, aimSd: 3, magic: 2, assist: false },
  hard: { speedBase: 560, breakAccel: 2000, types: ['straight', 'curve', 'shoot', 'slow', 'slow'], edge: 0.85, ballRate: 0.3, aimSd: 4, magic: 3, assist: false },
};
// こちらが投げるとき（強さ＝投げる人の強さ）
export const PLAYER_PITCH = {
  easy: { speedBase: 420, breakAccel: 900, aimSd: 0, magic: 3 },
  normal: { speedBase: 420, breakAccel: 900, aimSd: 6, magic: 2 },
  hard: { speedBase: 420, breakAccel: 900, aimSd: 11, magic: 1 },
};
// コンピューターが打つとき（強さ＝投げる人の強さ）。やさしい人が投げると、よく空振りする
export const CPU_BAT = {
  easy: { timingSd: 0.110, chase: 0.45, takeStrike: 0.3, fooled: 0.5 },
  normal: { timingSd: 0.058, chase: 0.3, takeStrike: 0.22, fooled: 0.35 },
  hard: { timingSd: 0.036, chase: 0.2, takeStrike: 0.15, fooled: 0.25 },
};

export function rubber(state) {
  const me = battingSide(state), opp = me === 'player' ? 'cpu' : 'player';
  const diff = state.score[me] - state.score[opp];
  if (diff <= -4) return 0.85;   // 大差で負けている側は少し上手に
  if (diff >= 4) return 1.15;
  return 1;
}

export function cpuChoosePitch(state, level, rng, magicLeft) {
  const cfg = CPU_PITCH[level];
  const type = rng.pick(cfg.types);
  let ballRate = cfg.ballRate;
  if (state.strikes === 2 && state.balls < 3) ballRate *= 1.8;    // 追いこんだら外して振らせる
  if (state.balls === 3) ballRate *= 0.3;
  const ball = rng.next() < ballRate;
  let col, row;
  if (ball) {
    if (rng.next() < 0.5) { col = rng.next() < 0.5 ? -2 : 2; row = rng.int(3) - 1; }
    else { row = rng.next() < 0.5 ? -2 : 2; col = rng.int(3) - 1; }
  } else {
    // 上手な投手ほど、内角・外角のすみを突く（edge＝すみを選ぶ割合）
    col = rng.next() < cfg.edge ? (rng.next() < 0.5 ? -1 : 1) : rng.int(3) - 1;
    row = rng.int(3) - 1;
  }
  const magic = magicLeft > 0 && state.strikes === 2 && rng.next() < 0.5;
  return { type, col, row, magic };
}

// 打つかどうかと、タイミングのずれ（秒）。pitch は makePitch の戻り値（狙いの位置を見て判断）
export function cpuBatDecide(state, pitch, level, rng) {
  const cfg = CPU_BAT[level];
  const strike = Math.abs(pitch.targetX) <= 17 && Math.abs(pitch.rowF) <= 1.5;
  let swing;
  if (strike) swing = rng.next() > (state.strikes === 2 ? cfg.takeStrike * 0.3 : cfg.takeStrike);
  else swing = rng.next() < (state.strikes === 2 ? cfg.chase * 1.3 : cfg.chase);
  // ストレートを待っているので、遅い球には早く振ってしまう（fooled＝だまされる度合い）
  const fool = -cfg.fooled * (pitch.T - pitch.Tstraight);
  return { swing, timingErr: rng.normal(cfg.timingSd * rubber(state)) + fool };
}

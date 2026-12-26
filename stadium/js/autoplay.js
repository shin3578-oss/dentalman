// 自動で打席を進める（CPU どうし・まもり おまかせ・統計のテスト）
import { makePitch } from './pitch.js';
import { swingResult } from './swing.js';
import { flyBall } from './batted.js';
import { resolvePlay } from './fielding.js';
import { callPitch, applyPlay } from './rules.js';
import { cpuPitchChoice, cpuBatterSwing } from './ai.js';

// ctx: { G, pitcher, batter, defense, runnerOf(id)->player, level, fatigue, last:[] }
export function simAtBat(ctx, rng) {
  const { G } = ctx; const last = ctx.last || [];
  const pa = G.paCount; let pitches = 0;
  while (!G.over && G.paCount === pa) {
    const out = simPitch(ctx, rng, last); pitches++;
    if (out.result) return { ...out, pitches };
    if (pitches > 40) break;
  }
  return { result: 'other', pitches };
}

// 1球だけ進める。返り値 { pitch, swing, contact, fly, res, result? }
export function simPitch(ctx, rng, last = []) {
  const { G, pitcher, batter, defense } = ctx;
  const sit = { balls: G.balls, strikes: G.strikes, risp: !!(G.bases[1] || G.bases[2]), inning: G.inning, firstPitch: G.balls + G.strikes === 0 };
  const ch = cpuPitchChoice({ balls: G.balls, strikes: G.strikes, pitcher, last }, rng);
  last.unshift(ch.type); last.length = Math.min(last.length, 3);
  const pitch = makePitch({ pitcher, type: ch.type, target: ch.target, accuracy: ch.accuracy, fatigue: ctx.fatigue || 0, situation: sit }, rng);
  const sw = cpuBatterSwing({ pitch, batter, level: ctx.level, balls: G.balls, strikes: G.strikes }, rng);
  return judge(ctx, pitch, sw, rng, sit);
}

// 投げた球と打者の動きから判定まで（人が打つ・人が投げるときも使う）
export function judge(ctx, pitch, sw, rng, sit) {
  const { G, batter, defense } = ctx;
  if (!sw.swing) { const e = callPitch(G, pitch.strike ? 'strike' : 'ball', batter.id).event; return { pitch, swing: false, call: pitch.strike ? 'strike' : 'ball', result: e }; }
  const c = swingResult({ pitch, cursor: sw.cursor, dt: sw.dt, mode: sw.mode, batter, radiusMul: sw.radiusMul || 1, sit }, rng);
  if (!c.contact) { const e = callPitch(G, 'strike', batter.id).event; return { pitch, swing: true, contact: false, call: 'swinging', result: e, c }; }
  if (c.foul) { callPitch(G, 'foul', batter.id); return { pitch, swing: true, contact: true, foul: true, call: 'foul', c }; }
  const fly = flyBall(c);
  if (fly.foul) { callPitch(G, 'foul', batter.id); return { pitch, swing: true, contact: true, foul: true, call: 'foul', c, fly }; }
  const runners = G.bases.map(id => (id ? ctx.runnerOf(id) : null));
  const res = resolvePlay({ fly, outs: G.outs, runners, batter, defense, rng });
  if (!res.play) { callPitch(G, 'foul', batter.id); return { pitch, swing: true, contact: true, foul: true, call: 'foul', c, fly, res }; }
  const before = { outs: G.outs, bases: G.bases.slice() };
  applyPlay(G, res.play, batter.id);
  return { pitch, swing: true, contact: true, c, fly, res, before, result: res.kind };
}

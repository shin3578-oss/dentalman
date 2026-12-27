// 画面のつなぎ役：タイトル → だれがあそぶ → じゃんけん → 試合 → 結果
import { createGame, CPU_TEAM, PLAYER_TEAM, MOUND } from './game.js';
import { BOX } from './bat.js';
import { createRenderer } from './render.js';
import { createFx } from './fx.js';
import { createAudio } from './audio.js';
import { makeRng } from './rng.js';

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const LEVELS = [['easy', 'やさしい'], ['normal', 'ふつう'], ['hard', 'つよい']];

// ── 保存（設定と通算成績） ──
// 保存できない端末（Cookieをすべてブロック等）でも、開いている間は覚えておく控えを持つ
const memo = {};
const store = {
  get(k, d) { if (k in memo) return memo[k]; try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set(k, v) { memo[k] = v; try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* 保存できなくても遊べる */ } },
};
const settings = store.get('yb_settings', { n: 2, innings: 3, players: [{ name: 'パパ', level: 'normal' }, { name: 'こども', level: 'easy' }] });

// ── 状態 ──
const T = { perf: { upd: 0, draw: 0, n: 0 }, screen: 'title', game: null, seed: null, speed: 1, paused: false, errors: [], autoSwing: false };
window.addEventListener('error', (e) => T.errors.push(String(e.message)));
window.addEventListener('unhandledrejection', (e) => T.errors.push(String(e.reason)));

const canvas = $('#board');
const renderer = createRenderer(canvas);
const audio = createAudio();
const fx = createFx();

function show(name) {
  T.screen = name;
  $$('.screen').forEach(s => s.classList.toggle('on', s.id === 's-' + name));
}

// ── タイトル ──
function showTitle() {
  const r = store.get('yb_record', { win: 0, lose: 0, draw: 0, hr: 0 });
  $('#record').textContent = (r.win + r.lose + r.draw) ? `これまで：${r.win}かち ${r.lose}まけ ${r.draw}ひきわけ ／ ホームラン ${r.hr}ぽん` : '';
  show('title'); audio.music('opening');   // オープニングの曲（iPhoneは最初にさわった時から鳴る）
}
$('#btn-howto').addEventListener('click', () => {
  audio.unlock(); audio.sfx('tap');
  for (const k of Object.keys(seenTips)) delete seenTips[k];
  store.set('yb_tips', seenTips); store.set('yb_howto', false);
  $('#btn-howto').textContent = 'つぎの しあいで おてほんを だすよ';
});
$('#btn-start').addEventListener('click', () => { audio.unlock(); audio.sfx('tap'); showSetup(); });

// ── だれがあそぶ？ ──
function showSetup() {
  renderSetup(); show('setup'); audio.music('opening');
}
function renderSetup() {
  $$('#seg-n button').forEach(b => b.classList.toggle('sel', +b.dataset.n === settings.n));
  $$('#seg-inn button').forEach(b => b.classList.toggle('sel', +b.dataset.i === settings.innings));
  const box = $('#players'); box.innerHTML = '';
  for (let i = 0; i < settings.n; i++) {
    const p = settings.players[i];
    const card = document.createElement('div'); card.className = 'pcard';
    const inp = document.createElement('input'); inp.value = p.name; inp.maxLength = 6; inp.setAttribute('aria-label', `${i + 1}ばんめの なまえ`);
    inp.addEventListener('input', () => { p.name = inp.value.trim() || (i ? 'こども' : 'パパ'); });
    const seg = document.createElement('div'); seg.className = 'seg';
    for (const [lv, label] of LEVELS) {
      const b = document.createElement('button'); b.textContent = label; b.classList.toggle('sel', p.level === lv);
      b.addEventListener('click', () => { p.level = lv; audio.sfx('tap'); renderSetup(); });
      seg.appendChild(b);
    }
    card.append(inp, seg); box.appendChild(card);
  }
}
$$('#seg-n button').forEach(b => b.addEventListener('click', () => { settings.n = +b.dataset.n; audio.sfx('tap'); renderSetup(); }));
$$('#seg-inn button').forEach(b => b.addEventListener('click', () => { settings.innings = +b.dataset.i; audio.sfx('tap'); renderSetup(); }));
$('#btn-play').addEventListener('click', () => {
  audio.unlock(); audio.sfx('tap');
  store.set('yb_settings', settings);
  showJanken();
});

// ── じゃんけん ──
const HANDS = ['✊', '✌️', '✋'];
let jkRng = makeRng(Date.now() % 100000);
function showJanken() {
  $('#jk-cpu-hand').textContent = '？'; $('#jk-msg').textContent = 'どれを だす？';
  $$('.jk-hands button').forEach(b => { b.disabled = false; });
  show('janken'); audio.music('opening');
}
$$('.jk-hands button').forEach(b => b.addEventListener('click', () => {
  audio.unlock();
  const me = +b.dataset.h, cpu = jkRng.int(3);
  $$('.jk-hands button').forEach(x => { x.disabled = true; });
  $('#jk-cpu-hand').textContent = HANDS[cpu];
  audio.sfx('pon');
  const r = (me - cpu + 3) % 3;   // 0 あいこ、2 かち、1 まけ
  if (r === 0) {
    $('#jk-msg').textContent = 'あいこ！ もういちど';
    setTimeout(showJanken, 1100);
    return;
  }
  const win = r === 2;
  $('#jk-msg').textContent = win ? 'かち！ さきに うつよ！' : 'まけ… あとで うつよ';
  setTimeout(() => startGame(win), 1500);
}));

// ── 試合 ──
function buildAim() {
  const box = $('#aim'); box.innerHTML = '';
  for (let row = -2; row <= 2; row++) for (let col = -2; col <= 2; col++) {
    const b = document.createElement('button');
    b.dataset.col = col; b.dataset.row = row;
    const zone = Math.abs(col) <= 1 && Math.abs(row) <= 1;
    if (zone) b.classList.add('zone');
    b.setAttribute('aria-label', zone ? 'ストライク' : 'ボール');
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); if (!T.game) return; T.game.setCourse(col, row); audio.sfx('tap'); syncAim(); });
    box.appendChild(b);
  }
}
function syncAim() {
  const c = T.game.choice;
  $$('#aim button').forEach(b => {
    const sel = +b.dataset.col === c.col && +b.dataset.row === c.row;
    b.classList.toggle('sel', sel);
    b.classList.toggle('ballsel', sel && !b.classList.contains('zone'));
  });
  $$('#types button').forEach(b => b.classList.toggle('sel', b.dataset.type === c.type));
}
$$('#types button').forEach(b => b.addEventListener('pointerdown', (e) => { e.preventDefault(); if (!T.game) return; T.game.setType(b.dataset.type); audio.sfx('tap'); syncAim(); }));
$('#btn-throw').addEventListener('pointerdown', (e) => { e.preventDefault(); audio.unlock(); T.game && T.game.throwPitch(); });
$('#btn-magic').addEventListener('pointerdown', (e) => { e.preventDefault(); T.game && T.game.pressMagic(); });

function trySwing(e) {
  if (e) e.preventDefault();
  audio.unlock();
  const g = T.game; if (!g || T.paused) return;
  g.pressSwing();
}
$('#stage').addEventListener('pointerdown', trySwing);
$('#p-bat').addEventListener('pointerdown', trySwing);   // 「どこを おしても うてるよ」：ボタンの外の空いた所も
// 打者・投手の立つ位置を左右に動かす（◀ ▶）。押してもバットはふらない
for (const [id, fn] of [['#mv-bat', 'moveBatter'], ['#mv-pit', 'movePitcher']]) {
  $(id).addEventListener('pointerdown', (e) => {
    e.preventDefault(); e.stopPropagation();
    const b = e.target.closest('button.mv'); const g = T.game;
    if (!b || !g || T.paused) return;
    if (g[fn](+b.dataset.d)) { audio.sfx('tap'); syncMove(g); }
  });
}
// 位置の目もり（●が今の位置）とボタンの押せる・押せない
function syncMove(g) {
  const dots = (x, min, max, step) => { let s = ''; for (let v = min; v <= max; v += step) s += v === x ? '●' : '・'; return s; };
  $('#mv-bat .mvpos').textContent = dots(g.batX, BOX.min, BOX.max, BOX.step);
  $('#mv-pit .mvpos').textContent = dots(g.pitX, MOUND.min, MOUND.max, MOUND.step);
  const cb = g.canMoveBatter(), cp = g.canMovePitcher();
  $('#mv-bat [data-d="-1"]').disabled = !cb || g.batX <= BOX.min; $('#mv-bat [data-d="1"]').disabled = !cb || g.batX >= BOX.max;
  $('#mv-pit [data-d="-1"]').disabled = !cp || g.pitX <= MOUND.min; $('#mv-pit [data-d="1"]').disabled = !cp || g.pitX >= MOUND.max;
}

// ── お手本とルールの一言（はじめて起きたときだけ） ──
const TIPS = {
  howto: 'ボールが きたら <b>どこでも タッチ</b>！ まずは おてほんを みてね',
  howto2: 'こんどは じぶんで うってみよう！',
  pitch: 'マスを えらんで <b>「なげる」</b>！ そとがわの マスは ボールに なるよ',
  walk: 'ボールが <b>4つ</b>で フォアボール。いちるいへ すすめるよ',
  strikeout: 'ストライクが <b>3つ</b>で さんしん。アウトに なるよ',
  foul: 'せんの そとは <b>ファウル</b>。ストライクが ふえるけど 3つめには ならないよ',
  outhole: 'にんぎょうの <b>あな</b>に はいると アウト！',
  moveBat: '<b>◀ ▶</b> で たつ ばしょを かえられるよ。とおい ボールは ちかよって うとう！',
  movePit: '<b>◀ ▶</b> で ピッチャーの ばしょを かえられるよ。ななめから なげて みよう！',
  hr: 'さくを こえたら <b>ホームラン</b>！',
  magic: '<b>きえる まきゅう</b>！ ふらずに みおくれば ボールに なるよ',
  magicUse: 'ボールが きたら <b>「まきゅう」</b>を おすと、ボールが きえるよ',
};
const seenTips = store.get('yb_tips', {});
let tipTimer = null, tipQueue = [];
function tip(key, force) {
  if (!force && seenTips[key]) return;
  seenTips[key] = true; store.set('yb_tips', seenTips);
  tipQueue.push(TIPS[key]);
  if (!tipTimer) nextTip();
}
function nextTip() {
  const el = $('#tip');
  const html = tipQueue.shift();
  if (!html) { el.classList.remove('show'); tipTimer = null; return; }
  el.innerHTML = html; el.classList.add('show');
  tipTimer = setTimeout(() => { el.classList.remove('show'); tipTimer = setTimeout(nextTip, 300); }, 3800);
}
function clearTips() { clearTimeout(tipTimer); tipTimer = null; tipQueue = []; $('#tip').classList.remove('show'); }

let callTimer = null;
function showCall(text, sub, cls, ms) {
  const el = $('#call');
  el.className = cls || '';
  el.querySelector('.text').textContent = text;
  el.querySelector('.sub').textContent = sub || '';
  void el.offsetWidth; el.classList.add('show');
  clearTimeout(callTimer);
  callTimer = setTimeout(() => el.classList.remove('show'), ms);
}

function startGame(playerTop) {
  const seed = T.seed ?? (Date.now() % 1000000);
  T.seed = null;
  const players = settings.players.slice(0, settings.n).map(p => ({ ...p }));
  const g = createGame({ seed, innings: settings.innings, playerTop, players });
  g.auto = T.autoSwing;
  T.game = g; T.paused = false;
  buildAim(); syncAim();
  g.on((ev) => onGameEvent(g, ev));
  fx.reset(); clearTips(); audio.music(g.side() === 'player' ? 'attack' : 'defense');
  show('game');
  requestAnimationFrame(() => { renderer.resize(); });
  lastKey = '';
}

function onGameEvent(g, ev) {
  fx.onEvent(g, ev); audio.onEvent(g, ev);
  switch (ev.type) {
    case 'batter':
      showCall(ev.text, ev.sub, 'banner', 1200);
      if (ev.side === 'player' && !store.get('yb_howto', false) && !g.auto) { g.demo = true; T.demoShown = true; tip('howto', true); }
      if (ev.side === 'cpu' && !g.auto) { tip('pitch'); tip('movePit'); }
      if (ev.side === 'player' && !g.auto && !g.demo && store.get('yb_howto', false)) tip('moveBat');
      break;
    case 'cue':
      showCall('いまだ！', '', 'good', 600);
      break;
    case 'result':
      if (ev.result === 'OUT') tip('outhole');
      if (ev.result === 'HR') tip('hr');
      if (ev.result === 'FOUL') tip('foul');
      break;
    case 'walk': tip('walk'); break;
    case 'strikeout': tip('strikeout'); break;
    case 'magic': tip(ev.side === 'cpu' ? 'magic' : 'magicUse'); break;
    case 'phase':
      if (ev.phase === 'pitch' && g.side() === 'cpu' && g.canMagic() && !g.auto) tip('magicUse');
      break;
    case 'call': {
      if (T.demoShown) { T.demoShown = false; store.set('yb_howto', true); setTimeout(() => tip('howto2', true), Math.max(700, ev.dur * 1000)); }
      const cls = (ev.result === 'HR' ? 'hr ' : '') + (ev.good ? 'good' : 'bad');
      showCall(ev.text, ev.sub, cls, Math.max(700, ev.dur * 1000 - 150));
      if (ev.result === 'HR' && ev.before && ev.before.half && ((ev.before.half === 'top') === ev.before.playerTop)) T.hrPlayer = (T.hrPlayer || 0) + 1;
      break;
    }
    case 'changeBanner':
      showCall(ev.text, ev.sub, 'banner', 1700);
      break;
    case 'run':
      popRuns();
      break;
    case 'gameover':
      setTimeout(() => showOver(g), 900);
      break;
    default: break;
  }
}
function popRuns() {
  for (const id of ['#r-player', '#r-cpu']) { const el = $(id); el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); setTimeout(() => el.classList.remove('pop'), 260); }
}

// 得点板と操作パネルを、変わったときだけ描き直す
let lastKey = '';
function syncUI(g) {
  const rs = g.rs, side = g.side();
  const thrown = ['windup', 'pitch', 'hitstop', 'batted', 'call'].includes(g.phase);
  const key = [rs.score.player, rs.score.cpu, rs.inning, rs.half, rs.balls, rs.strikes, rs.outs, rs.bases.join(), side, g.phase,
    g.magicLeft.join(), g.canMagic(), rs.batterIdx, rs.pitcherIdx, rs.cpuBatter, g.bat.swung, g.auto].join('|');
  if (key === lastKey) return;
  lastKey = key;
  $('#r-player').textContent = rs.score.player; $('#r-cpu').textContent = rs.score.cpu;
  $('#inning').innerHTML = `${rs.inning}かい<br>${rs.half === 'top' ? 'おもて' : 'うら'}`;
  $('#t-player').classList.toggle('bat', side === 'player'); $('#t-cpu').classList.toggle('bat', side === 'cpu');
  const lights = (sel, n) => $$(sel).forEach((el, i) => el.classList.toggle('on', i < n));
  lights('.bso:nth-child(1) i', rs.balls); lights('.bso:nth-child(2) i', rs.strikes); lights('.bso:nth-child(3) i', rs.outs);
  $('#minibases .b1').classList.toggle('on', rs.bases[0]); $('#minibases .b2').classList.toggle('on', rs.bases[1]); $('#minibases .b3').classList.toggle('on', rs.bases[2]);
  $('#who').textContent = side === 'player' ? `うつ：${g.batterPerson().name}` : `なげる：${g.pitcherPerson().name}`;
  // 操作パネル
  const panel = side === 'player' ? 'p-bat' : (['aim', 'windup', 'pitch'].includes(g.phase) ? 'p-pitch' : 'p-wait');
  const panelFinal = (side === 'player' && ['change', 'gameover'].includes(g.phase)) ? 'p-wait' : panel;
  $$('.panel').forEach(p => p.classList.toggle('on', p.id === panelFinal));
  $('#p-pitch').classList.toggle('thrown', thrown);
  $('#btn-throw').disabled = g.phase !== 'aim';
  const left = g.magicLeft[rs.pitcherIdx];
  $('#magic-left').textContent = `のこり ${left}かい`;
  $('#btn-magic').disabled = !g.canMagic();
  $('#btn-swing').disabled = !(g.phase === 'windup' || g.phase === 'pitch' || g.phase === 'intro');
  syncMove(g);
  $('#wait-text').textContent = g.phase === 'change' ? 'チェンジ！' : (side === 'cpu' ? 'ボールの ゆくえを みてね' : '');
}

// ── 結果 ──
function showOver(g) {
  const rs = g.rs, w = rs.winner;
  $('#over-title').textContent = w === 'player' ? '🎉 かち！ やったね！' : w === 'cpu' ? 'まけ… つぎは かとう！' : 'ひきわけ！';
  const n = Math.max(rs.innings, rs.lineScore.player.length, rs.lineScore.cpu.length);
  const first = rs.playerTop ? 'player' : 'cpu', second = first === 'player' ? 'cpu' : 'player';
  const name = { player: PLAYER_TEAM, cpu: CPU_TEAM };
  let html = '<tr><th></th>' + Array.from({ length: n }, (_, i) => `<th>${i + 1}</th>`).join('') + '<th>けい</th></tr>';
  for (const s of [first, second]) {
    html += `<tr><th>${name[s]}</th>` + Array.from({ length: n }, (_, i) => `<td>${rs.lineScore[s][i] ?? (rs.over && i >= rs.lineScore[s].length ? 'x' : '')}</td>`).join('') + `<td class="tot">${rs.score[s]}</td></tr>`;
  }
  $('#linescore').innerHTML = html;
  const rec = store.get('yb_record', { win: 0, lose: 0, draw: 0, hr: 0 });
  if (w === 'player') rec.win++; else if (w === 'cpu') rec.lose++; else rec.draw++;
  rec.hr += T.hrPlayer || 0; T.hrPlayer = 0;
  store.set('yb_record', rec);
  $('#over-sub').textContent = `これまで：${rec.win}かち ${rec.lose}まけ ${rec.draw}ひきわけ`;
  T.paused = false;   clearTips(); audio.music(null); audio.sfx(w === 'player' ? 'fanfare' : 'end');
  show('over');
}
$('#btn-again').addEventListener('click', () => { audio.sfx('tap'); showJanken(); });
$('#btn-title').addEventListener('click', () => { audio.sfx('tap'); T.game = null; showTitle(); });

// ── 一時停止（アプリを裏に回したとき） ──
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { if (T.game && T.screen === 'game') { T.paused = true; show('pause'); } audio.suspend(); }
});
$('#btn-resume').addEventListener('click', () => { audio.unlock(); audio.resume(); T.paused = false; show('game'); last = performance.now(); });

// ── 回転・大きさの変化 ──
let resizePending = false;
function onResize() { if (resizePending) return; resizePending = true; requestAnimationFrame(() => { resizePending = false; renderer.resize(); }); }
window.addEventListener('resize', onResize);
window.addEventListener('orientationchange', () => setTimeout(onResize, 120));
document.addEventListener('gesturestart', (e) => e.preventDefault());

// ── 毎コマ ──
let last = performance.now();
function frame(now) {
  let dt = Math.min(0.05, (now - last) / 1000); last = now;
  const g = T.game;
  if (g && T.screen === 'game' && !T.paused) {
    const sdt = dt * T.speed;
    g.timeScale = fx.timeScale();
    const t0 = performance.now();
    fx.update(sdt, g);
    g.update(sdt);
    syncUI(g);
    T.perf.upd += performance.now() - t0;
  }
  if (g && (T.screen === 'game' || T.screen === 'pause' || T.screen === 'over')) { const t1 = performance.now(); renderer.draw(g, fx.view(), dt); T.perf.draw += performance.now() - t1; T.perf.n++; }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// ── テスト用の口 ──
window.__yb = {
  seed(n) { T.seed = n; },
  state() { const g = T.game; return { screen: T.screen, phase: g && g.phase, rs: g && g.rs, errors: T.errors, side: g && g.side() }; },
  autoSwing(on) { T.autoSwing = !!on; if (T.game) T.game.auto = !!on; },
  fast(n) { T.speed = n; },
  skipTo(name, opt = {}) {
    if (name === 'setup') showSetup();
    else if (name === 'game') { if (opt.n) settings.n = opt.n; if (opt.innings) settings.innings = opt.innings; startGame(opt.playerTop !== false); }
    else if (name === 'title') showTitle();
  },
  game: () => T.game,
  perf() { const p = T.perf, r = { upd: p.upd / Math.max(1, p.n), draw: p.draw / Math.max(1, p.n), n: p.n }; T.perf = { upd: 0, draw: 0, n: 0 }; return r; },
  cam: () => renderer.cam,
};

showTitle();

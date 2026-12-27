// 画面と操作のまとめ役：タイトル → メニュー → しあいの準備 → しあい → 結果。せってい・ひきつぎも
import { createAudio } from './audio.js';
import { createFx } from './fx.js';
import { createStore, encodeTransfer, decodeTransfer } from './save.js';
import { qrMatrix } from './qr.js';
import { TEAMS, teamById } from './teams.js';
import { createGame, validSnap, LEVEL, SWING_DELAY, T as GT } from './game.js';
import { drawBat, drawBatOverlay, batProj, CAM } from './viewBat.js';
import { createStage } from './g3/stage.js';
import { createBatView3d } from './g3/view3dBat.js';
import { drawField } from './viewField.js';
import { cursorRadius } from './swing.js';
import { cellTarget } from './pitch.js';
import { PITCH_NAMES, stars, starColor, TYPE_JP } from './ratings.js';
import { runs } from './rules.js';
import { rr, drawBust } from './chara.js';
import { drawBanner } from './banner.js';

const $ = (id) => document.getElementById(id);
const cv = $('cv'), ctx = cv.getContext('2d');
const store = createStore(typeof localStorage !== 'undefined' ? localStorage : null);
let sv = store.load();
const audio = createAudio();
const fx = createFx();
const sfx = (n, o) => { if (sv.settings.sound) audio.sfx(n, o); };
const music = (n) => audio.music(sv.settings.sound ? n : null);

let W = 0, H = 0, dpr = 1;
function resize() { dpr = Math.min(2, window.devicePixelRatio || 1); W = window.innerWidth; H = window.innerHeight; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); if (view3d) view3d.resize(W, H, dpr); }
// 3D：下の canvas（#cv3）に打席を3Dで描き、上の #cv（透明）に枠・的・ゾーン・文字を描く。3Dが作れない・失われたら2Dのまま。?2d で2Dに固定
const cv3 = $('cv3');
const want3d = !!cv3 && !/[?&]2d\b/.test(location.search);
let stage3 = null, view3d = null;
function ensure3d() {
  if (view3d || !want3d || stage3) return view3d;
  stage3 = createStage(cv3);
  if (!stage3.ok) { console.warn('3Dが使えないので2Dで描きます'); return null; }
  view3d = createBatView3d(stage3); view3d.resize(W, H, dpr);
  stage3.onLost = () => { console.warn('3Dが失われたので2Dに切りかえます'); view3d = null; cv3.style.display = 'none'; };
  return view3d;
}
const show3d = (on) => { if (cv3 && cv3.style.display !== (on ? 'block' : 'none')) cv3.style.display = on ? 'block' : 'none'; };
window.addEventListener('resize', resize); resize();

// ── 画面の切りかえ ──
let screen = 'title';
function show(id) {
  screen = id;
  document.querySelectorAll('.screen').forEach(s => s.classList.toggle('show', s.id === id));
  $('hud').classList.toggle('hidden', id !== 'game');
  if (id === 'title') $('btnResume').classList.toggle('hidden', !sv.snap);
  if (id === 'menu') { const r = sv.record; $('recordLine').textContent = `これまで：${r.win}しょう ${r.lose}はい ${r.draw}わけ　ホームラン ${r.hr}本`; }
  if (id !== 'game') music(null);
}
document.querySelectorAll('.back').forEach(b => b.addEventListener('click', () => { sfx('tap'); show(b.closest('#export,#import') ? 'settings' : 'menu'); }));
document.addEventListener('pointerdown', () => audio.unlock(), { capture: true });

$('btnStart').onclick = () => { sfx('pon'); show('menu'); };
$('btnResume').onclick = () => { sfx('pon'); resumeGame(); };
$('mGame').onclick = () => { sfx('tap'); buildSetup(); show('setup'); };
$('mSet').onclick = () => { sfx('tap'); syncSettings(); show('settings'); };
$('mZukan').onclick = () => { sfx('tap'); openRoster(sv.settings.myTeam, 'menu'); };
$('btnSeeMy').onclick = () => { sfx('tap'); openRoster(sv.settings.myTeam, 'setup'); };
$('btnSeeFoe').onclick = () => { sfx('tap'); openRoster(sv.settings.foe, 'setup'); };

// 小さな旗のキャンバス（ボタン用）
function flagCanvas(t, w = 22, h = 32) {
  const c = document.createElement('canvas'); c.width = w * 2; c.height = h * 2;
  const g = c.getContext('2d'); g.scale(2, 2); drawBanner(g, w * 0.12, h * 0.06, w * 0.82, h * 0.82, t, 0.6);
  return c;
}
// ── せんしゅ名簿 ──
let rosterBack = 'menu';
function openRoster(teamId, back) {
  rosterBack = back; const tabs = $('rosterTabs'); tabs.innerHTML = '';
  for (const t of TEAMS) {
    const b = document.createElement('button'); b.appendChild(flagCanvas(t)); b.append(t.short);
    b.style.color = t.text; b.classList.toggle('sel', t.id === teamId);
    b.onclick = () => { sfx('tap'); openRoster(t.id, rosterBack); };
    tabs.appendChild(b);
  }
  const t = teamById(teamId);
  $('rosterHead').innerHTML = `<span style="color:${t.text}">${t.name}（${t.yomi}）</span>　とくちょう：${t.styleName}`;
  const list = $('rosterList'); list.innerHTML = ''; list.scrollTop = 0;
  const posJP = { C: 'キャッチャー', '1B': 'ファースト', '2B': 'セカンド', '3B': 'サード', SS: 'ショート', LF: 'レフト', CF: 'センター', RF: 'ライト' };
  for (const p of [...t.batters, ...t.pitchers]) {
    const card = document.createElement('div'); card.className = 'card' + (p.star === 2 ? ' ace' : '');
    const c = document.createElement('canvas'); c.width = 128; c.height = 128;
    const g = c.getContext('2d'); g.scale(2, 2); drawBust(g, 0, 0, 64, p, t);
    const isP = p.velo != null;
    const role = isP ? (p.role === 'SP' ? 'せんぱつ' : 'リリーフ') : p.pos.map(x => posJP[x] || x).join('・');
    const real = p.real ? `<div class="rl">ほんとうの名前：${p.real}</div>` : '';
    card.appendChild(c);
    const ci = document.createElement('div'); ci.className = 'ci';
    ci.innerHTML = `<div class="nm">${p.star === 2 ? '★' : ''}${p.name}</div><div class="ym">${p.yomi}</div>${real}<div class="tp">${TYPE_JP[p.type] || ''}・${role}</div><div class="sr">「${p.serif}」</div>`;
    card.appendChild(ci); list.appendChild(card);
  }
  show('roster');
}
$('btnRosterBack').onclick = () => { sfx('tap'); if (rosterBack === 'setup') buildSetup(); show(rosterBack); };

// ── 選択ボタン（seg） ──
function seg(id, get, set) {
  const el = $(id);
  const paint = () => el.querySelectorAll('button').forEach(b => b.classList.toggle('sel', b.dataset.v === String(get())));
  el.querySelectorAll('button').forEach(b => { if (b.dataset.v != null) b.onclick = () => { sfx('tap'); set(b.dataset.v); store.save(sv); syncSettings(); }; });
  paint(); return paint;
}
const paints = [
  seg('segInn', () => sv.settings.innings, v => { sv.settings.innings = +v; }),
  seg('segLv2', () => sv.settings.level, v => { sv.settings.level = v; }),
  seg('segLv', () => sv.settings.level, v => { sv.settings.level = v; }),
  seg('segSwing', () => sv.settings.swing, v => { sv.settings.swing = v; }),
  seg('segSound', () => (sv.settings.sound ? 'on' : 'off'), v => { sv.settings.sound = v === 'on'; if (!sv.settings.sound) audio.music(null); }),
];
function syncSettings() { paints.forEach(p => p()); }

function buildSetup() {
  if (sv.settings.myTeam === sv.settings.foe) sv.settings.foe = TEAMS.find(t => t.id !== sv.settings.myTeam).id;
  const mk = (boxId, key, otherKey) => {
    const box = $(boxId); box.innerHTML = '';
    for (const t of TEAMS) {
      const b = document.createElement('button');
      b.appendChild(flagCanvas(t)); b.append(t.short);
      b.classList.toggle('sel', sv.settings[key] === t.id);
      b.disabled = sv.settings[otherKey] === t.id;
      b.onclick = () => { sfx('tap'); sv.settings[key] = t.id; store.save(sv); buildSetup(); };
      box.appendChild(b);
    }
  };
  mk('myTeams', 'myTeam', 'foe'); mk('foeTeams', 'foe', 'myTeam'); syncSettings();
}
$('btnPlay').onclick = () => { sfx('pon'); startGame(); };

// ── 一言の説明・確認 ──
let modalOpen = false;
function modal(html, buttons) {
  modalOpen = true;
  $('mBody').innerHTML = html; const box = $('mBtns'); box.innerHTML = '';
  for (const [label, fn, cls] of buttons) {
    const b = document.createElement('button'); b.textContent = label; if (cls) b.className = cls;
    b.onclick = () => { sfx('tap'); closeModal(); if (fn) fn(); };
    box.appendChild(b);
  }
  $('modal').classList.remove('hidden');
}
function closeModal() { modalOpen = false; $('modal').classList.add('hidden'); }
// 初めての場面だけ出す。出したら true
function tip(key, html, after) {
  if (sv.seen[key]) { if (after) after(); return false; }
  sv.seen[key] = 1; store.save(sv); modal(html, [['わかった', after]]); return true;
}

// ── しあい ──
let game = null, meta = null, view = 'bat';
let cursor = { x: 0, z: 0.78 }, power = false, drag = null;
let swingT = null, mark = null, ballAfter = 0;
let sel = { type: null, cell: null }, ring = null, demo = false;
let resultShown = false;

function seedNow() { return ((Date.now() % 2147483647) ^ (sv.record.win * 7919 + sv.record.lose * 104729)) >>> 0 || 1; }
function startGame() {
  const seed = seedNow();
  const my = teamById(sv.settings.myTeam), foe = teamById(sv.settings.foe);
  const userSide = seed & 1 ? 'home' : 'away';
  meta = { away: userSide === 'away' ? my.id : foe.id, home: userSide === 'home' ? my.id : foe.id };
  game = createGame({ teams: { away: teamById(meta.away), home: teamById(meta.home) }, userSide, innings: sv.settings.innings, level: sv.settings.level, seed });
  beginGame(true);
}
// 使えない途中保存は消してタイトルへ
function dropSnap() { game = null; sv.snap = null; store.save(sv); show('title'); }
function resumeGame() {
  const s = sv.snap;
  const teams = s && s.meta ? { away: teamById(s.meta.away), home: teamById(s.meta.home) } : null;
  if (!teams || !teams.away || !teams.home || !validSnap(s.game, teams)) { dropSnap(); return; }
  meta = s.meta;
  try { game = createGame({ teams, snap: s.game }); }
  catch { dropSnap(); return; }
  beginGame(false);
}
function beginGame(fresh) {
  fx.reset(); lastChance = false; view = 'bat'; swingT = null; mark = null; sel = { type: null, cell: null }; ring = null; demo = false; resultShown = false;
  cursor = { x: 0, z: 0.78 }; power = false; $('btnPower').textContent = 'ふつう'; $('btnPower').classList.remove('power');
  const g = game;
  wire(g);
  show('game');
  const go = () => { if (game === g && screen === 'game') g.start(); updateButtons(); };
  if (fresh) {
    const us = g.S.userSide === 'away';
    fx.banner('プレイボール！', 'info', 1.6, us ? 'あなたは せんこう（さきに うつ）' : 'あなたは こうこう（さきに まもる）');
    sfx('fanfare');
    setTimeout(go, 1500);
  } else { fx.banner('つづきから', 'info', 1.2); setTimeout(go, 900); }
  updateButtons();
}
const colorOf = (side) => teamById(meta[side]).color;
const trimOf = (side) => teamById(meta[side]).sub;

const RESULT_JP = {
  single: ['ヒット！', 'hit'], double: ['ツーベース！', 'hit'], triple: ['スリーベース！', 'hit'], hr: ['ホームラン！！', 'hr'], ihr: ['ランニングホームラン！', 'hr'],
  walk: ['フォアボール', 'info'], strikeout: ['さんしん', 'out'], groundout: ['アウト', 'out'], flyout: ['アウト', 'out'], lineout: ['アウト', 'out'],
  dp: ['ゲッツー', 'out'], sacfly: ['ぎせいフライ', 'info'], fc: ['フィルダースチョイス', 'info'],
};

let lastChance = false;
function wire(g) {
  const live = () => game === g;
  g.on('pa', () => {
    if (!live()) return;
    swingT = null; mark = null; view = 'bat'; ring = null;
    // 攻めているチームの曲。自分のチームのチャンス（2るいか3るいにランナー）になったら、次の小節からサビへ
    music(meta[g.G.top ? 'away' : 'home']);
    const chanceNow = g.userBats() && !!(g.G.bases[1] || g.G.bases[2]);
    if (chanceNow && !lastChance && sv.settings.sound) audio.chance();
    lastChance = chanceNow;
    if (g.userBats()) {
      if (!sv.seen.demo) { demo = true; sv.seen.demo = 1; store.save(sv); fx.banner('おてほん', 'info', 1.6, 'まるい わくが ボールに あわせて うごくよ'); }
      else tip('bat', sv.settings.swing === 'release'
        ? 'ゆびで がめんを なぞると <b>まるい わく</b>が うごくよ。<br>ボールが わくに はいる ときに <b>ゆびを はなす</b>と バットを ふる！'
        : 'ゆびで がめんを なぞると <b>まるい わく</b>が うごくよ。<br>ボールが わくに はいる ときに <b>「うつ」</b>を おそう！<br>しかくい ストライクゾーンの そとの ボールは みのがそう。');
    }
    updateButtons();
  });
  g.on('select', (rec) => {
    if (!live()) return;
    sel = { type: rec.type, cell: rec.cell }; ring = null; mark = null; swingT = null; view = 'bat';
    tip('pitch', sv.settings.level === 'easy'
      ? '1. なげる <b>たま</b>を えらぶ<br>2. がめんの まるを おして <b>コース</b>を えらぶ<br>3.「なげる」！<br><span style="color:#1a8f4a">みどりの わく</span>は キャッチャーの おすすめ'
      : '1. なげる <b>たま</b>を えらぶ<br>2. がめんの まるを おして <b>コース</b>を えらぶ<br>3.「なげる」→ しろい わが <b>いちばん ちいさい とき</b>に「いま！」<br><span style="color:#1a8f4a">みどりの わく</span>は キャッチャーの おすすめ');
    updateButtons();
  });
  g.on('windup', () => { if (live()) updateButtons(); });
  g.on('release', () => { if (live()) sfx('release'); });
  g.on('swing', () => { if (!live()) return; swingT = 0; sfx('swing'); });
  g.on('call', (o) => {
    if (!live()) return;
    mark = { x: o.pitch.at.x, z: o.pitch.at.z, strike: o.pitch.strike };
    ballAfter = 0;
    if (o.swing && !g.userBats()) swingT = 0;
    if (o.contact) {
      const q = o.c ? o.c.quality : 0;
      const sweet = !o.foul && q > 0.55;
      sfx(sweet ? 'hitSweet' : q > 0.25 ? 'hitOk' : 'hitTip');
      fx.hitstop(sweet ? 0.09 : 0.045); fx.shake(sweet ? 7 : 3, sweet ? 0.32 : 0.18); if (sweet) fx.flash(0.5);
      if (o.foul) { fx.banner('ファウル', 'info', 0.8); tip('foul', '<b>ファウル</b>は ストライクに なるよ。<br>でも 2つまで。ファウルで さんしんには ならない'); }
    } else if (o.call === 'swinging') { fx.banner('からぶり', 'out', 0.8); sfx('strike'); }
    else if (o.call === 'strike') { fx.banner('ストライク', 'out', 0.8); sfx('strike'); }
    else if (o.call === 'ball') { fx.banner('ボール', 'info', 0.8); sfx('ball'); }
  });
  g.on('play', (o) => {
    if (!live()) return;
    view = 'field';
    if (o.res.kind === 'hr') { fx.slow(1.1); sfx('cheer', { dur: 2.4, vol: 0.4 }); }
  });
  g.on('result', (o) => { if (live()) onResult(o); });
  g.on('half', () => { if (!live()) return; fx.banner('チェンジ', 'info', 1.5); sfx('change'); view = 'bat'; updateButtons(); });
  g.on('relief', (d) => { if (!live()) return; if (d.side !== g.S.userSide || g.S.autoDefense) fx.banner('ピッチャー こうたい', 'info', 1.4, d.in.name); updateButtons(); });
  g.on('autoHalf', (d) => {
    if (!live()) return;
    const L = d.lines.map(l => `${l.batter.name}：${RESULT_JP[l.result] ? RESULT_JP[l.result][0] : 'アウト'}${l.scored ? `（${l.scored}てん）` : ''}`);
    modal(`<b>まもり おまかせ</b><br><div style="font-size:.85em;line-height:1.45">${L.join('<br>')}</div>`, [['つぎへ', null]]);
  });
  g.on('save', (s) => { if (!live()) return; sv.snap = { meta, game: s }; store.save(sv); });
  g.on('over', () => { if (!live()) return; sv.snap = null; store.save(sv); setTimeout(() => { if (live()) showResult(); }, 1800); });
}

function onResult(o) {
  const [txt, kind] = RESULT_JP[o.result] || ['アウト', 'out'];
  const mine = o.side === game.S.userSide;
  fx.banner(txt, kind, 1.45, o.scored ? `${o.scored}てん はいった！` : '');
  if (kind === 'hr') {
    sfx('hr');
    const cols = [['#ffe066', '#ff8a3d', '#fff'], ['#7ad7ff', '#fff', '#b18cff'], ['#ff6b8a', '#ffe066', '#fff'], ['#8affb0', '#fff', '#ffe066']];
    for (let k = 0; k < 4; k++) setTimeout(() => fx.burst(W * [0.25, 0.7, 0.45, 0.6][k], H * [0.3, 0.25, 0.2, 0.35][k], cols[k]), k * 300);
    if (mine) { sv.record.hr++; store.save(sv); }
  } else if (kind === 'hit') { sfx(mine ? 'cheer' : 'groan', { dur: 1.2 }); if (mine) fx.burst(W / 2, H * 0.4, ['#ffe066', '#fff'], 24); }
  else if (kind === 'out') sfx('out');
  else sfx('pon');
  if (o.scored && mine && kind !== 'hr') sfx('cheer', { dur: 1.4 });
  if (o.result === 'walk') tip('walk', 'ボールが 4つで <b>フォアボール</b>。<br>うたなくても 1るいへ すすめるよ');
  if (o.result === 'strikeout' && mine) tip('k', 'ストライクが 3つで <b>さんしん</b>。<br>きわどい ボールは うっていこう');
  if (o.result === 'dp') tip('dp', '<b>ゲッツー</b>：1かいの プレーで アウトが 2つ');
  if (o.result === 'sacfly') tip('sac', '<b>ぎせいフライ</b>：フライで アウトに なったけど、<br>3るいの ランナーが ホームに かえって 1てん');
}

function showResult() {
  if (!game || game.phase !== 'over' || resultShown) return;
  resultShown = true;
  const G = game.G, us = game.S.userSide, w = G.winner;
  const mineWin = w === us, draw = w === 'draw';
  if (draw) sv.record.draw++; else if (mineWin) sv.record.win++; else sv.record.lose++;
  sv.snap = null; store.save(sv);
  $('resTitle').textContent = draw ? 'ひきわけ' : mineWin ? 'かち！ おめでとう！' : 'まけ… つぎは かとう！';
  sfx(mineWin ? 'fanfare' : 'end');
  const n = Math.max(G.score.away.length, G.score.home.length, G.innings);
  const cell = (side, i) => { const v = G.score[side][i]; if (v != null) return v; return side === 'home' && i === n - 1 && !G.top ? '' : (side === 'home' && i >= G.score.home.length && w === 'home' ? 'x' : ''); };
  const row = (side) => `<tr><th style="color:${colorOf(side)}">${side === us ? '★' : ''}${teamById(meta[side]).short}</th>${Array.from({ length: n }, (_, i) => `<td>${cell(side, i)}</td>`).join('')}<th>${runs(G, side)}</th></tr>`;
  $('resBoard').innerHTML = `<table><tr><th></th>${Array.from({ length: n }, (_, i) => `<th>${i + 1}</th>`).join('')}<th>けい</th></tr>${row('away')}${row('home')}</table>`;
  const lineup = game.S.side[us].lineup.map(id => game.player(id));
  const best = lineup.map(p => ({ p, s: game.stats(p.id) })).sort((a, b) => (b.s.h * 2 + b.s.hr * 3 + b.s.rbi) - (a.s.h * 2 + a.s.hr * 3 + a.s.rbi))[0];
  $('resStars').innerHTML = best && best.s.h ? `きょうの ヒーロー：<b>${best.p.name}</b>（${best.s.ab}だすう ${best.s.h}ヒット${best.s.hr ? ` ${best.s.hr}ホームラン` : ''}${best.s.rbi ? ` ${best.s.rbi}だてん` : ''}）` : '';
  music(null);
  show('result');
}
$('btnAgain').onclick = () => { sfx('pon'); startGame(); };
$('btnToMenu').onclick = () => { sfx('tap'); game = null; show('menu'); };

// ── ボタン ──
function updateButtons() {
  if (!game) return;
  const ph = game.phase, ub = game.userBats(), uf = game.userFields();
  $('batUI').classList.toggle('hidden', !(ub && ['cpuThink', 'windup', 'pitching', 'call'].includes(ph)));
  $('btnSwing').classList.toggle('hidden', sv.settings.swing === 'release');
  const pitchOn = !!uf && ph === 'pitchSelect';
  $('pitchUI').classList.toggle('hidden', !pitchOn);
  $('sideUI').classList.toggle('hidden', !pitchOn);
  $('autoUI').classList.toggle('hidden', !(game.S.autoDefense && ub));
  if (pitchOn) {
    const p = game.pitcher(), box = $('pitchTypes'); box.innerHTML = '';
    const rec = game.cur.rec || {};
    for (const t of ['straight', ...p.pitches.map(x => x.type)]) {
      const b = document.createElement('button');
      const lv = t === 'straight' ? null : p.pitches.find(x => x.type === t).lv;
      b.innerHTML = `${PITCH_NAMES[t]}${lv ? `<small>へんか ${lv}</small>` : `<small>${Math.round(p.velo)}km</small>`}`;
      b.dataset.type = t;
      b.classList.toggle('sel', sel.type === t);
      b.classList.toggle('rec', rec.type === t && game.S.level !== 'hard');
      b.onclick = () => { if (ring) return; sfx('tap'); sel.type = t; updateButtons(); };
      box.appendChild(b);
    }
    const th = $('btnThrow');
    th.disabled = sel.type == null || sel.cell == null;
    th.textContent = ring ? 'いま！' : 'なげる';
    th.classList.toggle('now', !!ring);
    $('btnRelief').classList.toggle('hidden', game.bullpen().length === 0);
  }
}
$('btnSwing').addEventListener('pointerdown', (e) => {
  e.preventDefault(); doSwing();
  $('btnSwing').classList.add('on'); setTimeout(() => $('btnSwing').classList.remove('on'), 150);
});
$('btnPower').onclick = () => {
  power = !power; sfx('tap');
  $('btnPower').textContent = power ? 'つよく' : 'ふつう'; $('btnPower').classList.toggle('power', power);
  if (power) tip('power', '<b>つよく</b>：わくは ちいさく なるけど、<br>あたると とおくへ とぶ！');
};
function doSwing() {
  if (!game || !game.userBats() || demo || modalOpen) return false;
  return game.userSwing({ cursor: { ...cursor }, mode: power ? 'power' : 'normal' });
}
const ringSize = () => (ring ? Math.abs(Math.cos(ring.t * Math.PI * 0.9)) : null);
$('btnThrow').onclick = () => {
  if (!game || game.phase !== 'pitchSelect' || sel.type == null || sel.cell == null) return;
  if (game.S.level === 'easy') { sfx('tap'); game.userPitch({ type: sel.type, cell: sel.cell }); updateButtons(); return; }
  if (!ring) { ring = { t: 0 }; sfx('tap'); updateButtons(); return; }
  const r = ringSize();
  game.userPitch({ type: sel.type, cell: sel.cell, timing: 1 - r });
  fx.banner(r < 0.15 ? 'ナイス！' : r < 0.4 ? 'いいね' : 'あれれ', r < 0.15 ? 'hit' : 'info', 0.6);
  ring = null; updateButtons();
};
$('btnAuto').onclick = () => {
  sfx('tap');
  const on = () => { game.setAutoDefense(true); updateButtons(); };
  if (!tip('auto', '<b>まもり おまかせ</b>：まもる ばんを コンピューターが すぐに すすめるよ。<br>うつ ばんに「まもりも じぶんで」で もどせる', on)) { /* 説明は前に見た */ }
};
$('btnAutoOff').onclick = () => { sfx('tap'); game.setAutoDefense(false); fx.banner('まもりも じぶんで', 'info', 1); updateButtons(); };
$('btnRelief').onclick = () => {
  sfx('tap');
  const list = game.bullpen(), cur = game.pitcher();
  const body = `<b>ピッチャー こうたい</b>（いま：${cur.name}　つかれ ${Math.round(game.fatigue() * 100)}%）<div class="bp">${list.map(p => `<button data-id="${p.id}">${p.name}　きゅうそく ${Math.round(p.velo)}km　コントロール ${Math.round(p.control)}　スタミナ ${Math.round(p.stamina)}</button>`).join('')}</div>`;
  modal(body, [['やめる', null, 'sub']]);
  $('mBody').querySelectorAll('.bp button').forEach(b => { b.onclick = () => { sfx('pon'); closeModal(); game.changePitcher(b.dataset.id); updateButtons(); }; });
};
$('btnPause').onclick = () => {
  sfx('tap');
  modal('<b>ひとやすみ</b><br>メニューに もどっても、つぎの だせきから つづけられるよ', [['つづける', null], ['メニューへ', () => { game = null; show('menu'); }, 'sub']]);
};

// ── 指の操作（打つ：なぞって枠を動かす／投げる：コースを押す） ──
cv.addEventListener('pointerdown', (e) => {
  if (screen !== 'game' || !game || modalOpen) return;
  if (game.userFields() && game.phase === 'pitchSelect') {
    if (ring) return;
    const { P } = batProj(W, H);
    let best = null, bd = 1e9;
    for (let c = 0; c < 17; c++) { const t = cellTarget(c), p = P(t.x, 0, t.z); const d = Math.hypot(p.X - e.clientX, p.Y - e.clientY); if (d < bd) { bd = d; best = c; } }
    if (bd < Math.max(36, H * 0.09)) { sel.cell = best; sfx('tap'); updateButtons(); }
    return;
  }
  if (game.userBats()) { drag = { id: e.pointerId, x: e.clientX, y: e.clientY }; try { cv.setPointerCapture(e.pointerId); } catch { /* なくてもよい */ } }
});
cv.addEventListener('pointermove', (e) => {
  if (!drag || drag.id !== e.pointerId) return;
  const k = Math.min(H * 1.6, W * 0.9) / CAM.back;
  cursor.x = Math.max(-0.5, Math.min(0.5, cursor.x + (e.clientX - drag.x) / k * 1.1));
  cursor.z = Math.max(0.2, Math.min(1.4, cursor.z - (e.clientY - drag.y) / k * 1.1));
  drag.x = e.clientX; drag.y = e.clientY;
});
const endDrag = (e) => { if (!drag || drag.id !== e.pointerId) return; drag = null; if (sv.settings.swing === 'release') doSwing(); };
cv.addEventListener('pointerup', endDrag);
cv.addEventListener('pointercancel', (e) => { if (drag && drag.id === e.pointerId) drag = null; });
window.addEventListener('keydown', (e) => {
  if (!game || screen !== 'game') return;
  const d = 0.04;
  if (e.key === 'ArrowLeft') cursor.x = Math.max(-0.5, cursor.x - d);
  if (e.key === 'ArrowRight') cursor.x = Math.min(0.5, cursor.x + d);
  if (e.key === 'ArrowUp') cursor.z = Math.min(1.4, cursor.z + d);
  if (e.key === 'ArrowDown') cursor.z = Math.max(0.2, cursor.z - d);
  if (e.key === ' ') { e.preventDefault(); doSwing(); }
});

// ── ひきつぎ ──
$('btnExport').onclick = () => {
  sfx('tap');
  $('exCode').value = encodeTransfer(sv);
  const url = location.origin + location.pathname + '#hk=' + encodeTransfer({ ...sv, snap: null });
  const qc = $('qr').getContext('2d'); qc.fillStyle = '#fff'; qc.fillRect(0, 0, 220, 220);
  let note = sv.snap ? 'とちゅうの しあいは「もじ」の コードだけで ひきつげるよ（QRコードには はいらない）。' : '';
  try {
    const M = qrMatrix(url); const n = M.length, q = 4, s = 220 / (n + q * 2);
    qc.fillStyle = '#000';
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (M[y][x]) qc.fillRect(Math.floor((x + q) * s), Math.floor((y + q) * s), Math.ceil(s), Math.ceil(s));
  } catch { note = 'QRコードに はいりきらないので、もじの コードを つかってね。'; }
  $('exNote').textContent = note;
  show('export');
};
$('btnCopy').onclick = async () => {
  sfx('tap');
  try { await navigator.clipboard.writeText($('exCode').value); }
  catch { $('exCode').select(); try { document.execCommand('copy'); } catch { /* 手で選んでコピー */ } }
  $('exNote').textContent = 'コピーしたよ';
};
$('btnImport').onclick = () => { sfx('tap'); $('imCode').value = ''; $('imMsg').textContent = ''; show('import'); };
$('btnDoImport').onclick = () => { sfx('tap'); tryImport($('imCode').value, () => show('menu')); };
// 壊れたコードでは今のデータを消さない。取りこむ前に必ず確かめる
function tryImport(raw, done) {
  let text = String(raw || '').trim();
  const i = text.indexOf('#hk='); if (i >= 0) text = text.slice(i + 4);
  const obj = decodeTransfer(text);
  if (!obj) {
    const m = 'コードが こわれているみたい。いまの データは そのままだよ。';
    if (screen === 'import') $('imMsg').textContent = m; else modal(m, [['とじる', null]]);
    return false;
  }
  modal('この 端末の データを、ひきついだ データに おきかえる？<br><span style="font-size:.85em">（いまの データは きえるよ）</span>', [
    ['おきかえる', () => {
      store.save(obj); sv = store.load(); syncSettings();
      // 前のチームのコードだったときは、ここでお知らせする（起動まで待たない）
      if ((sv.notice || []).includes('oldTeams')) {
        sv.notice = sv.notice.filter(n => n !== 'oldTeams'); sv.seen.oldTeams = 1; store.save(sv);
        modal('ひきついだよ！<br>チームが あたらしく なったので <b>しあいは はじめから</b> だよ。<br>かった かず・ホームランの かずは のこっているよ', [['OK', done]]);
      } else modal('ひきついだよ！', [['OK', done]]);
    }],
    ['やめる', null, 'sub'],
  ]);
  return true;
}
if (location.hash.startsWith('#hk=')) {
  const h = location.hash; history.replaceState(null, '', location.pathname + location.search);
  setTimeout(() => tryImport(h, () => show('title')), 300);
}

// ── アプリを裏に回したら止める ──
document.addEventListener('visibilitychange', () => { if (document.hidden) audio.suspend(); else if (sv.settings.sound) audio.resume(); });

// 切り欠き（ノッチ）・ホームバーをよける幅（CSS の env() を変数で受け取る）
let safeCache = null, safeAt = -1;
function safe() {
  if (safeCache && safeAt === W * 10000 + H) return safeCache;
  const cs = getComputedStyle(document.documentElement);
  const n = (k) => Math.max(0, parseFloat(cs.getPropertyValue(k)) || 0);
  safeCache = { l: n('--sal'), r: n('--sar') }; safeAt = W * 10000 + H; return safeCache;
}
window.addEventListener('resize', () => { safeCache = null; });

// 長い名前は字を小さくして枠に収める
function fitText(str, x, y, maxW, font) {
  let px = font.px;
  ctx.font = `${font.w} ${Math.round(px)}px ${FONT}`;
  while (px > 7 && ctx.measureText(str).width > maxW) { px *= 0.92; ctx.font = `${font.w} ${Math.round(px)}px ${FONT}`; }
  ctx.fillText(str, x, y);
}
const FONT = '"Hiragino Maru Gothic ProN","Rounded Mplus 1c",sans-serif';
// 打席の紹介カード（打者が代わるたびに 約1.8秒）
let intro = { id: null, t0: 0 };
function drawIntro(x, y, s) {
  const b = game.batter(); const now = performance.now() / 1000;
  if (b.id !== intro.id || modalOpen) intro = { id: b.id, t0: now };   // 説明の窓が開いている間は 時間を止める
  const age = now - intro.t0, LIFE = 1.8;
  if (age > LIFE) return;
  const slide = Math.min(1, age / 0.22), fade = age > LIFE - 0.3 ? (LIFE - age) / 0.3 : 1;
  const team = teamById(meta[game.G.top ? 'away' : 'home']);
  const w = 214 * s, h = 74 * s, xx = x - (1 - slide) * (w + 20);
  ctx.save(); ctx.globalAlpha = fade;
  ctx.fillStyle = 'rgba(10,20,50,0.86)'; rr(ctx, xx, y, w, h, 10 * s); ctx.fill();
  ctx.fillStyle = team.color === '#eeeeee' ? team.sub : team.color; ctx.fillRect(xx, y + 8 * s, 5 * s, h - 16 * s);
  drawBust(ctx, xx + 10 * s, y + 6 * s, 62 * s, b, team);
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillStyle = b.star === 2 ? '#ffd84a' : '#fff';
  fitText(b.name, xx + 80 * s, y + 17 * s, 126 * s, { px: 17 * s, w: 900 });
  ctx.fillStyle = 'rgba(255,255,255,0.8)'; fitText(b.yomi, xx + 80 * s, y + 33 * s, 126 * s, { px: 10 * s, w: 700 });
  ctx.fillStyle = team.text; fitText(TYPE_JP[b.type] || '', xx + 80 * s, y + 46 * s, 126 * s, { px: 11 * s, w: 800 });
  ctx.fillStyle = '#fff'; fitText(`「${b.serif}」`, xx + 80 * s, y + 61 * s, 126 * s, { px: 12 * s, w: 800 });
  ctx.restore();
}

// ── 試合の上の表示（得点板・カウント・塁・打者と投手） ──
function drawHud() {
  const G = game.G, s = Math.min(H / 390, W / 844);
  const f = (px, w = 800) => `${w} ${Math.round(px * s)}px "Hiragino Maru Gothic ProN","Rounded Mplus 1c",sans-serif`;
  const sa = safe();
  const x0 = Math.max(10, 10 * s) + sa.l, y0 = 8 * s;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(10,20,50,0.78)'; rr(ctx, x0, y0, 178 * s, 62 * s, 10 * s); ctx.fill();
  ['away', 'home'].forEach((side, i) => {
    const y = y0 + (18 + i * 26) * s;
    ctx.fillStyle = colorOf(side); ctx.fillRect(x0 + 8 * s, y - 9 * s, 8 * s, 18 * s);
    ctx.fillStyle = '#fff'; ctx.font = f(15); ctx.textAlign = 'left';
    ctx.fillText((side === game.S.userSide ? '★' : '') + teamById(meta[side]).short, x0 + 22 * s, y);
    ctx.textAlign = 'right'; ctx.font = f(20, 900); ctx.fillText(String(runs(G, side)), x0 + 132 * s, y);
  });
  ctx.textAlign = 'center'; ctx.font = f(14); ctx.fillStyle = '#ffd84a';
  ctx.fillText(`${G.inning}${G.top ? '▲' : '▼'}`, x0 + 158 * s, y0 + 31 * s);
  // カウントと塁（右上・とめるボタンの左）
  const cx = W - 150 * s - sa.r, cy = y0;
  ctx.fillStyle = 'rgba(10,20,50,0.78)'; rr(ctx, cx - 88 * s, cy, 140 * s, 62 * s, 10 * s); ctx.fill();
  const dots = (lab, n, max, col, row) => {
    const y = cy + (13 + row * 18) * s;
    ctx.fillStyle = '#fff'; ctx.font = f(12); ctx.textAlign = 'left'; ctx.fillText(lab, cx - 80 * s, y);
    for (let i = 0; i < max; i++) { ctx.beginPath(); ctx.arc(cx - 58 * s + i * 15 * s, y, 5.5 * s, 0, Math.PI * 2); ctx.fillStyle = i < n ? col : 'rgba(255,255,255,0.2)'; ctx.fill(); }
  };
  dots('B', G.balls, 3, '#4cd964', 0); dots('S', G.strikes, 2, '#ffcc00', 1); dots('O', G.outs, 2, '#ff3b30', 2);
  const bx = cx + 22 * s, by = cy + 33 * s, d = 11 * s;
  [[bx + d, by], [bx, by - d], [bx - d, by]].forEach(([x, y], i) => { ctx.save(); ctx.translate(x, y); ctx.rotate(Math.PI / 4); ctx.fillStyle = G.bases[i] ? '#ffd84a' : 'rgba(255,255,255,0.25)'; ctx.fillRect(-6 * s, -6 * s, 12 * s, 12 * s); ctx.restore(); });
  if (view !== 'bat') return;
  // 打者
  const b = game.batter(), p = game.pitcher(), st = game.stats(b.id);
  const bxL = x0, byL = y0 + 70 * s;
  ctx.fillStyle = 'rgba(10,20,50,0.6)'; rr(ctx, bxL, byL, 214 * s, 40 * s, 8 * s); ctx.fill();
  ctx.textAlign = 'left'; ctx.fillStyle = '#fff'; ctx.font = f(13);
  fitText(`${b.name}（${st.ab}だすう ${st.h}ヒット）`, bxL + 8 * s, byL + 12 * s, 198 * s, { px: 13 * s, w: 800 });
  const starTxt = (v) => '★'.repeat(stars(v));
  ctx.font = f(11);
  ctx.fillText(`ミート${Math.round(b.meet)}`, bxL + 8 * s, byL + 29 * s); ctx.fillStyle = starColor(b.meet); ctx.fillText(starTxt(b.meet), bxL + 58 * s, byL + 29 * s);
  ctx.fillStyle = '#fff'; ctx.fillText(`パワー${Math.round(b.power)}`, bxL + 112 * s, byL + 29 * s); ctx.fillStyle = starColor(b.power); ctx.fillText(starTxt(b.power), bxL + 162 * s, byL + 29 * s);
  // 投手：名前・つかれ
  const pyL = byL + 46 * s;
  ctx.fillStyle = 'rgba(10,20,50,0.6)'; rr(ctx, bxL, pyL, 214 * s, 26 * s, 8 * s); ctx.fill();
  ctx.fillStyle = '#fff'; fitText(`とうしゅ ${p.name}`, bxL + 8 * s, pyL + 13 * s, 106 * s, { px: 12 * s, w: 800 });
  const fat = game.fatigue();
  ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.fillRect(bxL + 120 * s, pyL + 9 * s, 84 * s, 8 * s);
  ctx.fillStyle = fat > 0.5 ? '#ff5a46' : fat > 0.15 ? '#ffcc00' : '#4cd964'; ctx.fillRect(bxL + 120 * s, pyL + 9 * s, 84 * s * (1 - fat), 8 * s);
  drawIntro(bxL, pyL + 32 * s, s);
  // 球速と球種
  if (game.cur && game.cur.pitch && ['pitching', 'call', 'result'].includes(game.phase)) {
    ctx.font = f(18, 900); ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth = 4 * s;
    const t = `${game.cur.pitch.kmh}km/h ${PITCH_NAMES[game.cur.pitch.type]}`;
    ctx.strokeText(t, W / 2, H * 0.08); ctx.fillText(t, W / 2, H * 0.08);
  }
}

// おてほん：枠を球へ動かし、ちょうどよい時にふる
function demoStep() {
  const ph = game.phase, cur = game.cur || {};
  if (!game.userBats()) { demo = false; return; }
  if (ph === 'pitching' && cur.pitch) {
    const a = cur.pitch.at; cursor.x += (a.x - cursor.x) * 0.2; cursor.z += (a.z - cursor.z) * 0.2;
    if (!cur.swing && cur.pitch.strike && game.clock >= cur.pitch.time - SWING_DELAY) {
      game.userSwing({ cursor: { ...cursor }, mode: 'normal' }); fx.banner('いまだ！', 'hit', 0.6);
    }
  }
  if (ph === 'result' || ph === 'change' || ph === 'over') {
    demo = false;
    tip('bat', 'こんどは じぶんで やってみよう！<br>ゆびで なぞって <b>まるい わく</b>を うごかし、ボールが くる ときに <b>「うつ」</b>！');
  }
}

let last = 0, speed = 1; const frameMs = [];
function frame(ts) {
  const t0 = performance.now();
  const dt = Math.min(0.05, last ? (ts - last) / 1000 : 0) * speed; last = ts;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const portrait = H > W;
  let dt3 = 0;
  if (screen === 'game' && game) try {
    const running = !modalOpen && !portrait && !document.hidden;
    if (running) {
      const sc = fx.update(dt);
      dt3 = dt * sc;
      if (ring) ring.t += dt;
      if (demo) demoStep();
      const before = game.phase;
      game.update(dt * sc);
      if (game && game.phase !== before) updateButtons();
      if (swingT != null) swingT += dt * sc * 3.2;
      if (game && game.phase === 'call') ballAfter += dt * sc;
    }
    if (game) {
      const o = fx.offset(); ctx.save(); ctx.translate(o.x, o.y);
      const cur = game.cur || {};
      if (view === 'field' && cur.out && cur.out.res && cur.out.res.timeline) {
        show3d(false);
        const tl = cur.out.res.timeline;
        const t = game.phase === 'play' ? game.clock : tl.end;
        drawField(ctx, W, H, { timeline: tl, t, batColor: colorOf(cur.out.side), fldColor: colorOf(cur.out.side === 'away' ? 'home' : 'away'), batTrim: trimOf(cur.out.side), fldTrim: trimOf(cur.out.side === 'away' ? 'home' : 'away'), players: game.player, flagTeams: [teamById(meta.away), teamById(meta.home)], time: performance.now() / 1000 });
      } else {
        const ph = game.phase;
        let ballU = null, windupT = 0;
        if (ph === 'windup') windupT = game.clock / GT.windup;
        if (ph === 'pitching' && cur.pitch) { windupT = 1; ballU = game.clock / cur.pitch.time; }
        if ((ph === 'call' || ph === 'result') && cur.out && !cur.out.contact) { windupT = 1; ballU = Math.min(1.25, 1 + ballAfter / 0.5); }
        const lv = LEVEL[game.S.level] || LEVEL.normal;
        const showCur = game.userBats() && ['cpuThink', 'windup', 'pitching'].includes(ph);
        const bs = {
          pitcher: game.pitcher(), batter: game.batter(), batColor: colorOf(game.G.top ? 'away' : 'home'), fldColor: colorOf(game.G.top ? 'home' : 'away'), batTrim: trimOf(game.G.top ? 'away' : 'home'), fldTrim: trimOf(game.G.top ? 'home' : 'away'),
          pitch: cur.pitch, ballU, windupT, swingT: swingT != null ? Math.min(1, swingT) : null,
          cursor: showCur ? { ...cursor, r: cursorRadius(game.batter().meet, power ? 'power' : 'normal', true, lv.radius), mode: power ? 'power' : 'normal' } : null,
          cells: game.userFields() && ph === 'pitchSelect' ? { selected: sel.cell, rec: game.S.level === 'hard' ? null : (cur.rec || {}).cell, ring: ringSize() } : null,
          mark: ph === 'call' || ph === 'result' ? mark : null,
          flagTeams: [teamById(meta.away), teamById(meta.home)], time: performance.now() / 1000,
        };
        const v3 = ensure3d();
        if (v3) {
          const fs = game.G.top ? 'home' : 'away', bsd = game.G.top ? 'away' : 'home';
          Object.assign(bs, { phase: ph, clock: game.clock, swingAt: game.swingAt, out: cur.out, shake: o, runnersOn: game.G.bases.some(Boolean),
            catcher: game.defenseOf(fs).C, fldTeam: teamById(meta[fs]), batTeam: teamById(meta[bsd]) });
          ctx.save(); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H); ctx.restore();
          show3d(true); v3.update(bs, dt3);
          drawBatOverlay(ctx, W, H, bs);
        } else { show3d(false); drawBat(ctx, W, H, bs); }
      }
      ctx.restore();
      drawHud();
      fx.draw(ctx, W, H);
    }
  } catch (e) {
    // 描けない場面になったら止まらずにタイトルへ（そのときの途中保存は使わない）
    console.warn('試合を続けられませんでした', e); dropSnap();
  } else {
    show3d(false);
    ctx.clearRect(0, 0, W, H);
    fx.update(dt);
  }
  frameMs.push(performance.now() - t0); if (frameMs.length > 240) frameMs.shift();
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
show('title');
if ((sv.notice || []).includes('oldTeams')) {
  modal('チームが あたらしく なったので<br><b>しあいは はじめから</b> だよ。<br>かった かず・ホームランの かずは のこっているよ', [['わかった', () => {
    sv.notice = sv.notice.filter(n => n !== 'oldTeams'); sv.seen.oldTeams = 1; store.save(sv);
  }]]);
}
// テスト用の入口
window.__ds = {
  get game() { return game; }, get sv() { return sv; }, store, show, get screen() { return screen; }, fx,
  setCursor(c) { cursor = { ...c }; }, safe: () => { safeCache = null; return safe(); }, get cursor() { return cursor; }, swing: doSwing, get modalOpen() { return modalOpen; }, closeModal, tryImport, startGame,
  get sel() { return sel; }, setSel(s) { sel = { ...sel, ...s }; updateButtons(); },
  set speed(v) { speed = v; }, get frameMs() { return frameMs.slice(); },
  get is3d() { return !!view3d && cv3.style.display === 'block'; }, get calls3d() { return stage3 && stage3.renderer ? stage3.renderer.info.render.calls : 0; },
};

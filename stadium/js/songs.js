// チームごとのロックの曲（すべてオリジナル）。音は出さず「楽譜」だけを作る（音を鳴らすのは rock.js）。
// どの曲も イントロ4小節 → Aメロ16 → Bメロ8 → Cメロ8 → サビ16 → Aメロへもどって回る。1小節＝16歩（16分音符）。
// サビの頭の2小節（決めのメロディー）はチームごとに手で書き、ほかのメロディーは決まり（強い拍はコードの音・
// 同じ形のくり返し・節の終わりは落ち着く音）に沿って、チームごとの種から組み立てる。同じ種からはいつも同じ曲になる。
import { makeRng } from './rng.js';

export const SECTION_BARS = { I: 4, A: 16, B: 8, C: 8, S: 16 };
export const ORDER = ['A', 'B', 'C', 'S'];
const KIND = { I: 'i', A: 'a', B: 'b', C: 'c', S: 's' };

const SCALES = {
  major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10], dorian: [0, 2, 3, 5, 7, 9, 10],
  mixolydian: [0, 2, 4, 5, 7, 9, 10], minorPenta: [0, 3, 5, 7, 10],
};
// ローマ数字のコード（大文字＝長三和音・小文字＝短三和音・b は半音下）
const ROMAN = { i: 0, ii: 2, iii: 4, iv: 5, v: 7, vi: 9, vii: 11 };
export function parseChord(tok) {
  const m = /^(b?)([ivIV]+)$/.exec(tok);
  if (!m) throw new Error('コードの書き方がおかしい: ' + tok);
  const deg = ROMAN[m[2].toLowerCase()];
  if (deg == null) throw new Error('コードの書き方がおかしい: ' + tok);
  return { semi: (deg - (m[1] ? 1 : 0) + 12) % 12, minor: m[2] === m[2].toLowerCase() };
}

// 10チームの曲の設計図。hook＝サビの頭2小節「音の段 長さ」の並び（段は音階の何番目か。0＝主音、7＝1オクターブ上）
export const SONG_DEFS = [
  { id: 'oda', title: '天下布武ロック', bpm: 176, tonic: 4, scale: 'minor', feel: 'straight', lead: 'saw', busy: 'mid',
    chords: { I: 'i i bVI bVII', A: 'i i bVI bVII i i bIII bVII i i bVI bVII iv iv V V', B: 'bVI bVII i i bVI bVII V V',
      C: 'iv iv bVI bVI bIII bIII bVII bVII', S: 'i bVI bIII bVII i bVI bVII bVII i bVI bIII bVII iv bVI V i' },
    hook: '7 4 7 2 9 2 10 4 9 4  7 2 6 2 4 4 6 8' },
  { id: 'toyotomi', title: 'ひょうたん出世ばやし', bpm: 160, tonic: 2, scale: 'major', feel: 'swing', lead: 'square', busy: 'mid',
    chords: { I: 'I IV V V', A: 'I I IV V I I ii V I I IV V vi IV V I', B: 'IV V iii vi IV V V V',
      C: 'vi vi IV IV ii ii V V', S: 'I V vi IV I V IV V I V vi IV ii V V I' },
    hook: '4 2 4 2 5 4 7 4 5 4  4 2 6 2 7 4 4 8' },
  { id: 'tokugawa', title: '葵のいしずえ', bpm: 126, tonic: 9, scale: 'mixolydian', feel: 'heavy', lead: 'saw', busy: 'calm',
    chords: { I: 'I bVII IV IV', A: 'I I bVII bVII IV IV I I I I bVII bVII IV IV V V', B: 'IV IV I I IV IV V V',
      C: 'vi vi IV IV ii ii V V', S: 'I bVII IV I I bVII IV V I bVII IV I IV V I I' },
    hook: '7 6 9 2 7 8  6 4 4 4 5 4 3 4' },
  { id: 'takeda', title: '風林火山ギャロップ', bpm: 168, tonic: 7, scale: 'minor', feel: 'gallop', lead: 'saw', busy: 'gallop',
    chords: { I: 'i i bVI V', A: 'i i bVII bVII bVI bVI V V i i bVII bVII bVI bVII i i', B: 'iv iv i i bVI bVII V V',
      C: 'bVI bVI bIII bIII iv iv V V', S: 'i bVII bVI V i bVII bVI V i bVII bVI bVII iv V i i' },
    hook: '7 3 7 1 8 2 9 2 7 3 6 1 4 4  9 3 9 1 10 2 11 2 9 4 7 4' },
  { id: 'uesugi', title: '越後の龍', bpm: 150, tonic: 11, scale: 'minor', feel: 'straight', lead: 'saw', busy: 'mid',
    chords: { I: 'i bVI bVII i', A: 'i i iv iv bVI bVI bVII bVII i i iv iv bVI bVII V V', B: 'bVI bVII i i bVI bVII bIII V',
      C: 'iv iv i i bVI bVI V V', S: 'i bVII bVI bVII i bVII bVI V i bVII bVI bVII bVI bVII i i' },
    hook: '4 6 3 2 4 4 7 4  6 4 5 4 4 8' },
  { id: 'mori', title: '三本の矢', bpm: 156, tonic: 0, scale: 'major', feel: 'straight', lead: 'square', busy: 'mid', arrows: true,
    chords: { I: 'I V vi IV', A: 'I I V V vi vi IV IV I I V V IV IV V V', B: 'vi vi IV IV I I V V',
      C: 'IV IV V V iii iii IV V', S: 'I V vi IV I V IV V I V vi IV IV V I I' },
    hook: '7 4 6 2 7 2 9 4 7 4  8 4 6 4 4 8' },
  { id: 'date', title: '独眼竜スパーク', bpm: 184, tonic: 5, scale: 'major', feel: 'straight', lead: 'saw', busy: 'high',
    chords: { I: 'I bVII IV V', A: 'I I bVII IV I I bVII V vi vi IV V I I IV V', B: 'IV V vi vi IV V bVII V',
      C: 'ii ii V V iii iii vi V', S: 'I V bVII IV I V IV V I V bVII IV ii V I I' },
    hook: '7 2 9 2 11 2 9 2 7 4 11 4  10 2 9 2 8 4 11 8' },
  { id: 'shimazu', title: '薩摩の太鼓', bpm: 144, tonic: 6, scale: 'minorPenta', feel: 'taiko', lead: 'saw', busy: 'mid',
    chords: { I: 'i i bVII i', A: 'i i bVII bVII i i iv iv i i bVII bVII bVI bVI bVII bVII', B: 'iv iv i i bVI bVI bVII bVII',
      C: 'bVI bVI bVII bVII iv iv bVII bVII', S: 'i bVII bVI bVII i bVII iv bVII i bVII bVI bVII iv bVII i i' },
    hook: '5 4 5 2 6 2 7 4 6 4  4 4 3 4 2 4 4 4' },
  { id: 'hojo', title: '小田原ねばり節', bpm: 140, tonic: 3, scale: 'dorian', feel: 'chug', lead: 'saw', busy: 'mid',
    chords: { I: 'i IV i IV', A: 'i i IV IV i i bVII bVII i i IV IV bIII bVII i i', B: 'bIII bIII bVII bVII IV IV V V',
      C: 'bVII bVII IV IV bIII bIII V V', S: 'i IV bVII i i IV bVII V i IV bVII bIII IV bVII i i' },
    hook: '4 4 5 4 7 6 5 2  5 6 3 2 5 8' },
  { id: 'chosokabe', title: '一領具足パンク', bpm: 170, tonic: 10, scale: 'major', feel: 'punk', lead: 'square', busy: 'high',
    chords: { I: 'I bVII IV I', A: 'I I bVII IV I I IV V I I bVII IV IV V I I', B: 'IV IV I I bVII bVII V V',
      C: 'vi vi IV IV ii ii V V', S: 'I IV I V I IV V V vi IV I V IV V I I' },
    hook: '4 2 4 2 7 4 4 2 5 2 4 4  5 4 3 4 2 4 3 4' },
];

// 伴奏の型（1小節16字）。ギター O＝のばす m＝ミュートの刻み s＝短く切る／ドラム x＝打つ o＝開いたハイハット
const FEELS = {
  straight: {
    gtr: { i: 'O.......O...s.s.', a: 'm.m.m.m.m.m.m.m.', b: 'O.....s.O.....s.', c: 'O...............', s: 'O.s.O.s.O.s.O.s.' },
    kick: { i: 'x.......x...x.x.', a: 'x.......x.x.....', b: 'x.....x.x.x.....', c: 'x...............', s: 'x.x...x.x.x...x.' },
    snare: { i: '............x.x.', a: '....x.......x...', b: '....x.......x...', c: '........x.......', s: '....x.......x...' },
    hat: { i: '................', a: 'x.x.x.x.x.x.x.x.', b: 'x.x.x.x.x.x.x.o.', c: 'o.......o.......', s: 'o.x.o.x.o.x.o.x.' } },
  swing: {
    gtr: { i: 'O.......O...s.s.', a: 's...s.s.s...s.s.', b: 'O.....s.O...s...', c: 'O.......O.......', s: 'O.s.O.s.O.s.O.s.' },
    kick: { i: 'x.......x...x.x.', a: 'x.....x.x.......', b: 'x.....x.x.....x.', c: 'x.......x.......', s: 'x...x...x...x...' },
    snare: { i: '............x.x.', a: '....x.......x...', b: '....x.......x...', c: '........x.......', s: '....x.......x...' },
    hat: { i: '................', a: 'x.x.x.x.x.x.x.x.', b: 'x.x.x.x.x.x.x.o.', c: 'o...o...o...o...', s: 'o.x.o.x.o.x.o.x.' } },
  heavy: {
    gtr: { i: 'O.......O.......', a: 'm.m.m...m.m.m...', b: 'O.......O...m.m.', c: 'O...............', s: 'O.......O.m.m.m.' },
    kick: { i: 'x.......x.......', a: 'x.....x...x.....', b: 'x.....x.x.x.....', c: 'x...............', s: 'x.x...x...x.x...' },
    snare: { i: '........x.......', a: '........x.......', b: '........x.......', c: '........x.......', s: '....x.......x...' },
    hat: { i: '................', a: 'x...x...x...x...', b: 'x.x.x.x.x.x.x.x.', c: 'o...............', s: 'o.x.o.x.o.x.o.x.' } },
  gallop: {
    gtr: { i: 'O.......O.mmm.mm', a: 'm.mmm.mmm.mmm.mm', b: 'O.mmm.mmm.mmm.mm', c: 'O.......O.......', s: 'O.mmm.mmO.mmm.mm' },
    kick: { i: 'x.......x.xxx.xx', a: 'x.xxx.xxx.xxx.xx', b: 'x.xxx.xxx.xxx.xx', c: 'x.......x.......', s: 'x.xxx.xxx.xxx.xx' },
    snare: { i: '............x...', a: '....x.......x...', b: '....x.......x...', c: '........x.......', s: '....x.......x...' },
    hat: { i: '................', a: 'x...x...x...x...', b: 'x.x.x.x.x.x.x.x.', c: 'o...o...o...o...', s: 'o...o...o...o...' } },
  taiko: {
    gtr: { i: 'O...............', a: 'O.......O...s...', b: 'O.....s.O.....s.', c: 'O...............', s: 'O.s.O.s.O.s.O.s.' },
    kick: { i: 'x...............', a: 'x.......x.......', b: 'x.....x.x.......', c: 'x...............', s: 'x...x...x...x...' },
    snare: { i: '................', a: '....x.......x...', b: '....x.......x...', c: '................', s: '....x.......x...' },
    hat: { i: '................', a: 'x...x...x...x...', b: 'x.x.x.x.x.x.x.x.', c: '................', s: 'x.x.x.x.x.x.x.x.' },
    taiko: { i: 'x..x..x.x.x.xxxx', a: 'x..x..x.x.x.x...', b: 'x.x.x..xx.x.x..x', c: 'x.......x.......', s: 'x..x..x.x..x..x.' } },
  chug: {
    gtr: { i: 'O...mmmmO...mmmm', a: 'mmmmmmmmmmmmmmmm', b: 'O...mmmmO...mmmm', c: 'O...............', s: 'O.mmO.mmO.mmO.mm' },
    kick: { i: 'x...xxxxx...xxxx', a: 'x..x..x.x..x..x.', b: 'x.x...x.x.x...x.', c: 'x...............', s: 'x.xx.xx.x.xx.xx.' },
    snare: { i: '................', a: '....x.......x...', b: '....x.......x...', c: '........x.......', s: '....x.......x...' },
    hat: { i: '................', a: 'x.x.x.x.x.x.x.x.', b: 'x.x.x.x.x.x.x.o.', c: 'o.......o.......', s: 'o.x.o.x.o.x.o.x.' } },
  punk: {
    gtr: { i: 'O.......s.s.s.s.', a: 's.s.s.s.s.s.s.s.', b: 'O.s.O.s.O.s.O.s.', c: 'O.......O.......', s: 's.s.s.s.s.s.s.s.' },
    kick: { i: 'x.......x.x.x.x.', a: 'x.....x.x.....x.', b: 'x.x.x.x.x.x.x.x.', c: 'x.......x.......', s: 'x.x.x.x.x.x.x.x.' },
    snare: { i: '........x.x.x.x.', a: '....x.......x...', b: '....x.......x...', c: '........x.......', s: '..x...x...x...x.' },
    hat: { i: '................', a: 'o.o.o.o.o.o.o.o.', b: 'o.o.o.o.o.o.o.o.', c: 'o.......o.......', s: 'o.o.o.o.o.o.o.o.' } },
};

// メロディーのリズムの部品（1小節＝16。負の数は休み）
const CELLS = {
  calm: [[8, 8], [4, 4, 8], [6, 2, 8], [12, 4], [4, 4, 4, 4], [-4, 4, 8], [8, 4, 4]],
  mid: [[4, 2, 2, 4, 4], [2, 2, 4, 4, 4], [4, 4, 2, 2, 4], [6, 2, 4, 4], [4, 4, 4, 2, 2], [3, 3, 2, 4, 4], [-2, 2, 4, 4, 4], [4, 2, 2, 8], [2, 2, 2, 2, 8]],
  high: [[2, 2, 2, 2, 4, 4], [4, 2, 2, 2, 2, 4], [2, 2, 4, 2, 2, 4], [3, 3, 2, 2, 2, 4], [2, 2, 2, 2, 2, 2, 4], [-2, 2, 2, 2, 4, 4]],
  gallop: [[3, 1, 4, 3, 1, 4], [3, 1, 2, 2, 4, 4], [4, 3, 1, 4, 4], [3, 1, 4, 4, 4]],
  end: [[4, 4, 8], [8, 8], [2, 2, 4, 8], [4, 12], [16], [6, 2, 8]],
};
const SECTION_CELLS = { // 節ごとに使うリズムの部品（チームの busy で選ぶ）
  calm: { A: 'calm', B: 'mid', C: 'calm', S: 'mid' }, mid: { A: 'mid', B: 'high', C: 'calm', S: 'high' },
  high: { A: 'high', B: 'high', C: 'mid', S: 'high' }, gallop: { A: 'gallop', B: 'gallop', C: 'calm', S: 'gallop' },
};
// 節ごとの音の高さの範囲（7音の音階での段。5音の音階では 5/7 にちぢめる）
const RANGE = { I: [0, 9], A: [0, 9], B: [2, 11], C: [1, 9], S: [3, 12] };

function hashId(s) { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; return h; }

function makeTheory(def) {
  const scale = SCALES[def.scale], L = scale.length;
  const base = def.tonic <= 6 ? 60 + def.tonic : 48 + def.tonic;   // メロディーの主音（だいたい G3〜F#4）
  const midiOf = (d) => { const o = Math.floor(d / L); return base + 12 * o + scale[d - o * L]; };
  const degOf = (m) => {   // いちばん近い音階の段
    let best = 0, bd = 99;
    for (let d = -L; d <= 3 * L; d++) { const x = Math.abs(midiOf(d) - m); if (x < bd) { bd = x; best = d; } }
    return best;
  };
  const range = (sec) => RANGE[sec].map(v => Math.round(v * L / 7));
  return { scale, L, base, midiOf, degOf, range };
}

function chordInfo(def, tok) {
  const c = parseChord(tok), rootPc = (def.tonic + c.semi) % 12;
  const pcs = [rootPc, (rootPc + (c.minor ? 3 : 4)) % 12, (rootPc + 7) % 12];
  const gtr = rootPc < 4 ? 48 + rootPc : 36 + rootPc;   // パワーコードの根音（E2〜D#3）
  return { tok, rootPc, pcs, gtr };
}

// 1つの音を、その小節のコードに合わせる（強い拍・長い音・コードの音と半音でぶつかる音）
function fitNote(th, m, pos, len, chord) {
  const pc = ((m % 12) + 12) % 12;
  const strong = pos % 8 === 0, clash = chord.pcs.some(c => { const x = (pc - c + 12) % 12; return x === 1 || x === 11; });
  if (!(strong || len >= 6 || (clash && len >= 3))) return m;
  if (chord.pcs.includes(pc)) return m;
  let best = m, bd = 99;
  for (let k = -5; k <= 5; k++) {
    const x = m + k, xp = ((x % 12) + 12) % 12;
    if (chord.pcs.includes(xp) && Math.abs(k) < bd) { bd = Math.abs(k); best = x; }
  }
  return best;
}

// 2小節ぶんのメロディーを作る。shape（前に作ったもの）があれば、同じリズムと上がり下がりで作り直す（くり返し）
function phrase(rng, th, chords2, cells, opt) {
  const [lo, hi] = opt.range;
  let rhythm, steps;
  if (opt.shape) { rhythm = opt.shape.rhythm; steps = opt.shape.steps; }
  else {
    rhythm = [...rng.pick(CELLS[cells]), ...rng.pick(CELLS[opt.end ? 'end' : cells])];
    steps = rhythm.map(() => { const r = rng.next(); return r < 0.08 ? -2 : r < 0.36 ? -1 : r < 0.46 ? 0 : r < 0.76 ? 1 : r < 0.86 ? 2 : r < 0.93 ? 3 : -3; });
  }
  const notes = [];
  let pos = 0, d = opt.start;
  rhythm.forEach((len, k) => {
    const L = Math.abs(len);
    if (len > 0) {
      if (notes.length) d += steps[k];
      if (d > hi) d -= 2 + (d - hi); if (d < lo) d += 2 + (lo - d);
      let m = th.midiOf(d);
      const chord = chords2[Math.min(1, Math.floor(pos / 16))];
      m = fitNote(th, m, pos, L, chord);
      // 同じ高さが3つ続かないようにする（となりの音へ動かしてから、もう一度コードに合わせる）
      const n1 = notes[notes.length - 1], n2 = notes[notes.length - 2];
      if (n1 && n2 && n1.m === m && n2.m === m) {
        const dir = d >= hi - 1 ? -1 : d <= lo + 1 ? 1 : (rng.next() < 0.5 ? -1 : 1);
        for (const k of [dir, 2 * dir, -dir, -2 * dir]) { const x = fitNote(th, th.midiOf(th.degOf(m) + k), pos, L, chord); if (x !== m) { m = x; break; } }
      }
      notes.push({ pos, len: L, m });
      d = th.degOf(m);
    }
    pos += L;
  });
  // 終わりの音：主音（0）か5度（L*4/7）にそろえて落ち着かせる
  if (opt.endDeg != null && notes.length) {
    const last = notes[notes.length - 1], want = opt.endDeg;
    const L7 = th.L, target = [want - L7, want, want + L7, want + 2 * L7].map(th.midiOf);
    last.m = target.reduce((a, b) => Math.abs(b - last.m) < Math.abs(a - last.m) ? b : a);
  }
  return { notes, shape: { rhythm, steps }, lastDeg: notes.length ? th.degOf(notes[notes.length - 1].m) : opt.start };
}

function parseHook(th, s) {
  const t = s.trim().split(/\s+/), notes = [];
  let pos = 0;
  for (let k = 0; k < t.length; k += 2) {
    const d = +t[k], len = +t[k + 1];
    if (!(len > 0) || Number.isNaN(d)) throw new Error('決めのメロディーの書き方がおかしい: ' + s);
    notes.push({ pos, len, m: th.midiOf(d) });
    pos += len;
  }
  if (pos !== 32) throw new Error(`決めのメロディーは2小節（32歩）にする: ${pos}歩`);
  return notes;
}

function composeSection(def, th, rng, key, chords, hookNotes) {
  const bars = chords.length, cells = SECTION_CELLS[def.busy][key] || 'mid', range = th.range(key);
  const five = Math.round(4 * th.L / 7), mid = Math.round((range[0] + range[1]) / 2);
  const lead = [];
  const add = (notes, bar0) => notes.forEach(n => lead.push({ pos: bar0 * 16 + n.pos, len: n.len, m: n.m }));
  const c2 = (b) => [chords[b], chords[Math.min(bars - 1, b + 1)]];
  if (key === 'I') {   // イントロ：決めのメロディーを低く鳴らし、主音をのばす
    const down = Math.min(...hookNotes.map(n => n.m)) - 12 >= 52 ? 12 : 0;
    add(hookNotes.map(n => ({ ...n, m: n.m - down })), 0);
    add([{ pos: 0, len: 16, m: th.midiOf(0) }], 3);
    return lead;
  }
  if (key === 'S') {   // サビ：決め → くり返し → 新しい形 → 落ち着き、を2回
    const hk = { notes: hookNotes };   // 決めのメロディーは手で書いたとおりに鳴らす
    add(hk.notes, 0);
    const shape = { rhythm: hookNotes.map(n => n.len), steps: hookNotes.map((n, i) => i ? th.degOf(n.m) - th.degOf(hookNotes[i - 1].m) : 0) };
    const v1 = phrase(rng, th, c2(2), cells, { range, start: th.degOf(hookNotes[0].m) - 1, shape });
    add(v1.notes, 2);
    const n1 = phrase(rng, th, c2(4), cells, { range, start: v1.lastDeg + 1 });
    add(n1.notes, 4);
    const n2 = phrase(rng, th, c2(6), cells, { range, start: n1.lastDeg, shape: n1.shape, endDeg: five });
    add(n2.notes, 6);
    add(hk.notes, 8);
    const v2 = phrase(rng, th, c2(10), cells, { range, start: th.degOf(hookNotes[0].m) - 1, shape });
    add(v2.notes, 10);
    const n3 = phrase(rng, th, c2(12), cells, { range, start: v2.lastDeg + 2 });
    add(n3.notes, 12);
    const end = phrase(rng, th, c2(14), cells, { range, start: n3.lastDeg, end: true, endDeg: th.L });
    add(end.notes, 14);
    return lead;
  }
  // A・B・C：a a' b a''（半分の終わり） … 最後は落ち着く音で終える
  const groups = bars / 8;
  let start = key === 'A' ? Math.max(range[0], mid - 2) : mid;
  for (let g = 0; g < groups; g++) {
    const b0 = g * 8, last = g === groups - 1;
    const a = phrase(rng, th, c2(b0), cells, { range, start });
    add(a.notes, b0);
    const a2 = phrase(rng, th, c2(b0 + 2), cells, { range, start: a.lastDeg + (rng.next() < 0.5 ? 1 : -1), shape: a.shape });
    add(a2.notes, b0 + 2);
    const b = phrase(rng, th, c2(b0 + 4), cells, { range, start: a2.lastDeg + 2 });
    add(b.notes, b0 + 4);
    const endDeg = last ? (key === 'A' ? 0 : five) : five;
    const c = phrase(rng, th, c2(b0 + 6), cells, { range, start: start, shape: a.shape, end: !a.shape, endDeg });
    add(c.notes, b0 + 6);
    start = c.lastDeg;
  }
  return lead;
}

const CACHE = new Map();
export function getSong(id) {
  if (CACHE.has(id)) return CACHE.get(id);
  const def = SONG_DEFS.find(d => d.id === id);
  if (!def) return null;
  const th = makeTheory(def), rng = makeRng(hashId(def.id));
  let hookNotes = parseHook(th, def.hook);
  // サビの決めが低すぎるときは1オクターブ上げる（長さで重みをつけた平均で見る）
  const avg = hookNotes.reduce((a, n) => a + n.m * n.len, 0) / 32;
  if (avg < th.base + 9) hookNotes = hookNotes.map(n => ({ ...n, m: n.m + 12 }));
  const sec = {};
  for (const key of ['I', 'A', 'B', 'C', 'S']) {
    const toks = def.chords[key].trim().split(/\s+/);
    if (toks.length !== SECTION_BARS[key]) throw new Error(`${def.id} ${key} のコードは ${SECTION_BARS[key]}小節にする（${toks.length}）`);
    const chords = toks.map(t => chordInfo(def, t));
    const lead = composeSection(def, th, rng, key, chords, hookNotes).sort((a, b) => a.pos - b.pos);
    // 重なりを切り、節からはみ出す音を短くする
    const total = SECTION_BARS[key] * 16;
    for (let k = 0; k < lead.length; k++) {
      const nx = k + 1 < lead.length ? lead[k + 1].pos : total;
      lead[k].len = Math.max(1, Math.min(lead[k].len, nx - lead[k].pos));
    }
    sec[key] = { kind: KIND[key], bars: SECTION_BARS[key], chords, lead, byPos: new Map(lead.map(n => [n.pos, n])) };
  }
  const song = { id: def.id, title: def.title, bpm: def.bpm, tonic: def.tonic, scale: def.scale, feel: def.feel, leadType: def.lead,
    arrows: !!def.arrows, swing: def.feel === 'swing' ? 0.16 : 0, sec, theory: th };
  CACHE.set(id, song);
  return song;
}

export const stepSeconds = (song) => 60 / song.bpm / 4;
export function lapSteps() { return ORDER.reduce((s, k) => s + SECTION_BARS[k] * 16, 0); }
export function lapSeconds(song) { return lapSteps() * stepSeconds(song); }

// ギターの「のばす」長さ：次の音か小節の終わりまで
function holdLen(pat, b) { let n = 1; while (b + n < 16 && pat[b + n] === '.') n++; return n; }

// ある歩で鳴らす音の一覧（音は出さない）。rock.js がこれを鳴らし、テストがこれを数える。
// opt.fillOut：この小節の後半をつなぎのおかず（スネア連打）にする（曲の切りかえ・サビへ飛ぶ前）
export function stepEvents(song, key, step, lap, opt = {}) {
  const sec = song.sec[key], kind = sec.kind, F = FEELS[song.feel], b = step % 16, bar = Math.floor(step / 16);
  const chord = sec.chords[bar], ev = [];
  const lastBar = bar === sec.bars - 1, second = lap >= 1 && key !== 'I';
  const roll = key === 'C' && lastBar;                       // Cメロの終わりは1小節まるごと連打でサビへ
  const fill = opt.fillOut ? b >= 12 : (lastBar && b >= 8 && kind !== 'i' && !roll);
  // ギター
  const gp = F.gtr[kind], g = roll ? (b % 2 === 0 ? 's' : '.') : gp[b];
  if (g === 'O') ev.push({ i: 'gtr', m: chord.gtr, len: holdLen(gp, b), v: 0.3 });
  else if (g === 'm') ev.push({ i: 'gtr', m: chord.gtr, len: 1, v: 0.17, mute: true });
  else if (g === 's') ev.push({ i: 'gtr', m: chord.gtr, len: 1.5, v: roll ? 0.12 + b * 0.012 : 0.22 });
  // ベース：ギターの型にそってのばす／刻む。Cメロは長く
  if (kind === 'c' && !roll) { if (b % 8 === 0) ev.push({ i: 'bass', m: chord.gtr - 12, len: 7.6 }); }
  else if (g === 'O') ev.push({ i: 'bass', m: chord.gtr - 12, len: Math.min(holdLen(gp, b), 4) * 0.95 });
  else if (g === 'm' || g === 's') ev.push({ i: 'bass', m: chord.gtr - 12 + (song.feel === 'swing' && b % 8 === 4 ? 12 : 0), len: 1.7 });
  // ドラム
  const crash = (step === 0 && kind !== 'c') || (kind === 's' && b === 0 && bar % 4 === 0) || (kind === 'i' && b === 0 && bar === 0);
  if (crash) ev.push({ i: 'crash', v: step === 0 ? 0.55 : 0.4 });
  if (F.kick[kind][b] === 'x' || (roll && b % 4 === 0) || (second && kind === 'a' && b === 14)) ev.push({ i: 'kick' });
  if (roll) ev.push({ i: 'snare', v: 0.35 + b * 0.04 });
  else if (fill) ev.push({ i: (song.feel === 'taiko' || song.feel === 'heavy') && b % 2 ? 'tom' : 'snare', v: 0.55 + (b - 8) * 0.05, m: 50 - b });
  else if (F.snare[kind][b] === 'x') ev.push({ i: 'snare', v: 1 });
  const h = F.hat[kind][b];
  if (h !== '.' && !crash && !roll) {
    if (second && kind === 'a') ev.push({ i: 'ride' });                       // 2周目のAメロはライドシンバル
    else ev.push({ i: h === 'o' ? 'ohat' : 'hat' });
  }
  if (second && kind === 'b' && h === '.' && b % 2 === 1 && !roll) ev.push({ i: 'hat', v: 0.5 });   // 2周目のBメロは16分の刻み
  if (F.taiko && F.taiko[kind][b] === 'x') ev.push({ i: 'taiko', v: kind === 's' ? 1 : 0.85 });
  // メロディー
  const n = sec.byPos.get(step);
  if (n) {
    const lv = kind === 'a' ? 0.28 : kind === 'c' ? 0.3 : 0.35;
    ev.push({ i: 'lead', m: n.m, len: n.len, v: lv });
    const th = song.theory, d = th.degOf(n.m), down = th.L === 5 ? 1 : 2;
    // 2周目は3度下の副メロディー。三本の矢（毛利）はサビで3本重ねる
    if ((second && (kind === 'a' || kind === 's' || kind === 'b')) || (song.arrows && kind === 's')) ev.push({ i: 'harm', m: th.midiOf(d - down), len: n.len, v: 0.2 });
    if (song.arrows && kind === 's') ev.push({ i: 'harm', m: n.m - 12, len: n.len, v: 0.17, delay: 2 });
  }
  return ev;
}

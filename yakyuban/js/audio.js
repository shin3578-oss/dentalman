// 音：すべて Web Audio でその場で合成（音声ファイルなし）。曲はオリジナルのロック調（歪んだギター2本・ベース・ドラム・リード）で、
// オープニング・攻め・守りの3曲とも Aメロ→Bメロ→Cメロ→サビ の構成。
// iPhone の落とし穴の対策：さわるたびに unlock（AudioContext を作る／resume）、無音の <audio> を回してマナーモードでも鳴らす、
// audioSession を playback にする。
const SILENT_WAV = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=';
const MUSIC_VOL = 0.1;   // 曲全体の音量（効果音とのつり合い）
const N = (m) => 440 * Math.pow(2, (m - 69) / 12);   // MIDI 番号 → 周波数

// オリジナルの曲（ロック調）。どの曲も「（イントロ）→ Aメロ → Bメロ → Cメロ → サビ」で、サビのあとは Aメロへ戻って回る。
// 1歩＝8分音符、1小節＝8歩。chords: 1小節ごとのパワーコードの根音（"F/G" は半小節ずつ）。
// mel: リードギターの旋律「音名 長さ（歩）」の並び（r は休み）。各節の長さの合計は 小節数×8 歩（test/audio.test.mjs で確かめる）。
// 節の種類 kind が伴奏の形を決める：intro（決めの一撃）／a（刻み・控えめ）／b（盛り上げ）／c（ゆったり半分の速さ）／s（全開・旋律を2本重ね）
export const SONGS = {
  opening: { bpm: 168, intro: 'I', order: ['A', 'B', 'C', 'S'], sec: {
    I: { kind: 'intro', chords: 'D C G A', mel: 'A5 3 A5 1 A5 2 D6 2  C6 4 A5 4  B5 3 B5 1 B5 2 D6 2  E6 8' },
    A: { kind: 'a', chords: 'D A B G D A G A', mel:
      'F#5 2 E5 1 D5 1 A4 2 D5 2  E5 2 F#5 1 E5 1 C#5 4  D5 2 C#5 1 B4 1 F#5 2 B4 2  D5 2 E5 2 B4 4 ' +
      'F#5 2 E5 1 D5 1 A4 2 D5 2  E5 2 F#5 1 A5 1 A5 4  B5 2 A5 1 G5 1 F#5 2 E5 2  E5 6 r 2' },
    B: { kind: 'b', chords: 'G A B B G A E A', mel:
      'G5 2 F#5 1 G5 1 B5 2 G5 2  A5 2 G5 1 A5 1 C#6 2 A5 2  B5 3 A5 1 F#5 2 D5 2  F#5 6 r 2 ' +
      'G5 2 F#5 1 G5 1 B5 2 D6 2  C#6 2 B5 1 A5 1 E6 2 C#6 2  B5 4 G#5 2 E5 2  A5 4 r 2 A5 1 C#6 1' },
    C: { kind: 'c', chords: 'B B G G D D A A', mel:
      'D6 4 C#6 2 B5 2  F#5 6 r 2  G5 4 A5 2 B5 2  D6 6 r 2  A5 4 F#5 2 D5 2  E5 4 F#5 2 A5 2  C#6 4 B5 2 A5 2  A5 2 B5 2 C#6 2 E6 2' },
    S: { kind: 's', chords: 'D C G D B G A A', mel:
      'F#5 2 A5 2 D6 3 C#6 1  C6 2 B5 2 G5 4  B5 2 A5 1 G5 1 D6 2 B5 2  A5 6 r 2 ' +
      'F#5 2 B5 2 D6 3 C#6 1  B5 2 A5 2 G5 2 B5 2  A5 2 B5 2 C#6 2 E6 2  D6 8' },
  } },
  attack: { bpm: 152, order: ['A', 'B', 'C', 'S'], sec: {
    A: { kind: 'a', chords: 'A A F G A A F E', mel:
      'A4 2 C5 1 D5 1 E5 2 D5 1 C5 1  D5 2 C5 1 A4 1 r 4  A4 2 C5 1 D5 1 F5 2 E5 1 D5 1  E5 3 D5 1 B4 4 ' +
      'A4 2 C5 1 D5 1 E5 2 G5 1 E5 1  A5 2 G5 1 E5 1 D5 2 C5 2  C5 2 D5 2 F5 2 E5 1 D5 1  E5 4 G#4 2 B4 2' },
    B: { kind: 'b', chords: 'F G A A F G E E', mel:
      'F5 2 E5 1 F5 1 A5 2 F5 2  G5 2 F5 1 G5 1 B5 2 G5 2  A5 3 G5 1 E5 2 C5 2  D5 2 E5 2 r 4 ' +
      'F5 2 E5 1 F5 1 A5 2 C6 2  B5 2 A5 1 G5 1 D6 2 B5 2  B5 4 G#5 2 E5 2  B5 4 r 2 E5 1 G#5 1' },
    C: { kind: 'c', chords: 'D D F F A A G E', mel:
      'F5 4 E5 2 D5 2  A5 6 r 2  C6 4 A5 2 G5 2  F5 6 r 2  E5 4 A5 2 C6 2  B5 4 A5 2 G5 2  G5 4 D6 4  B5 2 C6 2 D6 2 E6 2' },
    S: { kind: 's', chords: 'A F C G A F G E', mel:
      'E6 2 D6 1 C6 1 A5 2 C6 2  D6 2 C6 1 A5 1 C6 4  G5 2 C6 2 E6 2 D6 1 C6 1  D6 4 B5 2 G5 2 ' +
      'E6 2 D6 1 C6 1 A5 2 C6 2  D6 2 C6 1 A5 1 F6 4  E6 2 D6 2 B5 2 G5 2  B5 2 D6 2 E6 4' },
  } },
  defense: { bpm: 116, order: ['A', 'B', 'C', 'S'], sec: {
    A: { kind: 'a', chords: 'E E C D E E C B', mel:
      'E4 3 G4 1 r 2 E4 1 G4 1  A4 2 G4 2 E4 4  E4 3 G4 1 r 2 A4 1 B4 1  C5 2 B4 2 A4 4 ' +
      'E4 3 G4 1 r 2 E4 1 G4 1  B4 2 A4 2 G4 2 E4 2  G4 2 A4 2 C5 2 D5 2  B4 6 r 2' },
    B: { kind: 'b', chords: 'C D E E C D B B', mel:
      'C5 2 B4 1 C5 1 E5 4  D5 2 C5 1 D5 1 F#5 4  G5 3 F#5 1 E5 2 B4 2  E5 6 r 2 ' +
      'C5 2 B4 1 C5 1 E5 2 G5 2  F#5 2 E5 1 D5 1 A5 4  F#5 4 D#5 2 B4 2  F#5 4 r 2 B4 1 D#5 1' },
    C: { kind: 'c', chords: 'A A C C G G D B', mel:
      'C5 4 B4 2 A4 2  E5 6 r 2  G5 4 E5 2 D5 2  C5 6 r 2  B4 4 D5 2 G5 2  F#5 4 E5 2 D5 2  D5 4 A5 4  F#5 2 G5 2 A5 2 B5 2' },
    S: { kind: 's', chords: 'E C G D E C D B', mel:
      'G5 4 B5 4  A5 2 G5 2 E5 4  D5 2 G5 2 B5 3 A5 1  A5 8 ' +
      'G5 4 B5 4  C6 2 B5 2 A5 2 G5 2  F#5 2 G5 2 A5 2 D6 2  B5 8' },
  } },
};

// 節の種類ごとの伴奏（1小節8歩）。gtr 1=強く鳴らす（次の音まで伸ばす） 2=短く刻む 3=ミュートの刻み 0=休み／hat 2=開いたハイハット
const KINDS = {
  intro: { gtr: [1, 0, 0, 0, 0, 0, 1, 2], kick: [1, 0, 0, 0, 0, 0, 1, 0], snare: [0, 0, 0, 0, 0, 0, 1, 1], hat: [0, 0, 1, 0, 0, 0, 0, 0], crash: 'bar', lead: 1, fill: true },
  a:     { gtr: [3, 3, 3, 3, 3, 3, 3, 3], kick: [1, 0, 0, 0, 1, 0, 0, 0], snare: [0, 0, 1, 0, 0, 0, 1, 0], hat: [1, 1, 1, 1, 1, 1, 1, 1], crash: 'start', lead: 0.75, fill: false },
  b:     { gtr: [1, 0, 2, 2, 1, 0, 2, 2], kick: [1, 0, 0, 1, 1, 0, 0, 0], snare: [0, 0, 1, 0, 0, 0, 1, 0], hat: [1, 1, 1, 1, 1, 1, 1, 2], crash: 'start', lead: 0.9, fill: true },
  c:     { gtr: [1, 0, 0, 0, 0, 0, 0, 0], kick: [1, 0, 0, 0, 0, 0, 0, 0], snare: [0, 0, 0, 0, 1, 0, 0, 0], hat: [2, 0, 2, 0, 2, 0, 2, 0], crash: 'half', lead: 0.9, fill: true },
  s:     { gtr: [1, 2, 1, 2, 1, 2, 1, 2], kick: [1, 0, 1, 1, 1, 0, 1, 0], snare: [0, 0, 1, 0, 0, 0, 1, 0], hat: [2, 1, 2, 1, 2, 1, 2, 1], crash: 'bar', lead: 1, fill: true, double: true },
};

const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
export function noteNum(name) {   // "C#5" → MIDI 番号
  const m = /^([A-G])(#?)(\d)$/.exec(name);
  if (!m) throw new Error('音名がおかしい: ' + name);
  return 12 * (+m[3] + 1) + PC[m[1]] + (m[2] ? 1 : 0);
}
function chordRoot(name) {   // パワーコードの根音（E2〜D#3 の範囲）
  const pc = PC[name[0]] + (name[1] === '#' ? 1 : 0);
  return pc < 4 ? 48 + pc : 36 + pc;
}
// 節を1歩ずつの表にする：roots[歩]＝根音、notes[歩]＝{m, len}（旋律の始まる歩だけ）
export function buildSection(sec) {
  const bars = sec.chords.trim().split(/\s+/);
  const roots = [];
  for (const b of bars) {
    const [x, y] = b.split('/');
    for (let k = 0; k < 8; k++) roots.push(chordRoot(y && k >= 4 ? y : x));
  }
  const tok = sec.mel.trim().split(/\s+/), notes = [];
  let pos = 0;
  for (let k = 0; k < tok.length; k += 2) {
    const len = +tok[k + 1];
    if (!(len > 0)) throw new Error('長さがおかしい: ' + tok.slice(k, k + 2).join(' '));
    if (tok[k] !== 'r') notes[pos] = { m: noteNum(tok[k]), len };
    pos += len;
  }
  return { bars: bars.length, steps: bars.length * 8, roots, notes, melSteps: pos };
}

export function createAudio() {
  let ac = null, master = null, musicGain = null, noiseBuf = null, silentEl = null;
  let song = null, songStep = 0, nextT = 0, timer = null;
  const band = {};

  function ensure() {
    if (ac) return true;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ac = new AC();
    const comp = ac.createDynamicsCompressor();
    comp.threshold.value = -16; comp.knee.value = 8; comp.ratio.value = 4; comp.attack.value = 0.003; comp.release.value = 0.2;
    master = ac.createGain(); master.gain.value = 0.95;
    master.connect(comp); comp.connect(ac.destination);
    musicGain = ac.createGain(); musicGain.gain.value = MUSIC_VOL; musicGain.connect(master);
    noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const d = noiseBuf.getChannelData(0);
    let x = 12345;   // 決まった並びのノイズ
    for (let i = 0; i < d.length; i++) { x = (x * 1103515245 + 12345) & 0x7fffffff; d[i] = x / 0x3fffffff - 1; }
    buildBand();
    return true;
  }

  // バンドの音の通り道：ギター左右2本（歪み→キャビネットの音色）・リード（歪み＋やまびこ）・ベース・ドラム
  function distCurve(k) {
    const c = new Float32Array(1024);
    for (let i = 0; i < c.length; i++) { const x = i / 511.5 - 1; c[i] = ((1 + k) * x) / (1 + k * Math.abs(x)); }
    return c;
  }
  function makeAmp(drive, pan, vol, cut) {
    const input = ac.createGain(), sh = ac.createWaveShaper(), hp = ac.createBiquadFilter(), lp = ac.createBiquadFilter(),
      mid = ac.createBiquadFilter(), out = ac.createGain();
    sh.curve = distCurve(drive); sh.oversample = '4x';
    hp.type = 'highpass'; hp.frequency.value = 80;
    lp.type = 'lowpass'; lp.frequency.value = cut; lp.Q.value = 0.9;
    mid.type = 'peaking'; mid.frequency.value = 1400; mid.gain.value = 3; mid.Q.value = 0.8;
    out.gain.value = vol;
    input.connect(sh); sh.connect(hp); hp.connect(lp); lp.connect(mid); mid.connect(out);
    if (ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = pan; out.connect(p); p.connect(musicGain); }
    else out.connect(musicGain);
    return { input, out };
  }
  function buildBand() {
    band.gL = makeAmp(60, -0.7, 0.32, 4200);
    band.gR = makeAmp(60, 0.7, 0.32, 3900);
    band.lead = makeAmp(30, 0, 0.26, 3600);
    const dl = ac.createDelay(1), fb = ac.createGain(), wet = ac.createGain();
    dl.delayTime.value = 0.3; fb.gain.value = 0.28; wet.gain.value = 0.3;
    band.lead.out.connect(dl); dl.connect(fb); fb.connect(dl); dl.connect(wet); wet.connect(musicGain);
    band.bass = ac.createBiquadFilter(); band.bass.type = 'lowpass'; band.bass.frequency.value = 700; band.bass.Q.value = 1.2;
    const bg = ac.createGain(); bg.gain.value = 0.55; band.bass.connect(bg); bg.connect(musicGain);
    band.drums = ac.createGain(); band.drums.gain.value = 0.9; band.drums.connect(musicGain);
  }

  function unlock() {
    try {
      if (navigator.audioSession) navigator.audioSession.type = 'playback';
      if (!silentEl) { silentEl = new Audio(SILENT_WAV); silentEl.loop = true; silentEl.setAttribute('playsinline', ''); }
      silentEl.play().catch(() => {});
      if (!ensure()) return;
      if (ac.state !== 'running') ac.resume();
      const b = ac.createBufferSource(); b.buffer = ac.createBuffer(1, 1, 22050); b.connect(ac.destination); b.start(0);
      if (song && !timer) { nextT = ac.currentTime + 0.1; timer = setInterval(schedule, 90); }
    } catch { /* 音が出なくても遊べる */ }
  }
  // iPhone はさわるたびに起こし直す
  for (const ev of ['touchend', 'click', 'pointerup']) document.addEventListener(ev, unlock, { passive: true });

  const now = () => ac.currentTime;
  function env(g, t, a, peak, dec) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + dec); }
  function tone(freq, t, dur, type = 'sine', vol = 0.3, to = null, out = master) {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
    env(g, t, 0.005, vol, dur); o.connect(g); g.connect(out); o.start(t); o.stop(t + dur + 0.05);
  }
  function noise(t, dur, f, q, vol, type = 'bandpass', fTo = null) {
    const s = ac.createBufferSource(), fl = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = noiseBuf; fl.type = type; fl.frequency.setValueAtTime(f, t); fl.Q.value = q;
    if (fTo) fl.frequency.exponentialRampToValueAtTime(fTo, t + dur);
    env(g, t, Math.min(0.02, dur / 4), vol, dur); s.connect(fl); fl.connect(g); g.connect(master);
    s.start(t, (t * 7.3) % 0.5); s.stop(t + dur + 0.05);
  }
  function cheer(t, dur, vol) {
    const s = ac.createBufferSource(), fl = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = noiseBuf; s.loop = true; fl.type = 'bandpass'; fl.frequency.value = 1500; fl.Q.value = 0.6;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.25); g.gain.setValueAtTime(vol, t + dur * 0.5);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(fl); fl.connect(g); g.connect(master); s.start(t); s.stop(t + dur + 0.1);
  }

  // 打った音・歓声のときは曲を少し下げて効果音を目立たせる
  function duck(t, dur) {
    const g = musicGain.gain;
    g.cancelScheduledValues(t); g.setValueAtTime(g.value, t);
    g.linearRampToValueAtTime(MUSIC_VOL * 0.45, t + 0.03); g.setValueAtTime(MUSIC_VOL * 0.45, t + dur);
    g.linearRampToValueAtTime(MUSIC_VOL, t + dur + 0.6);
  }
  function sfx(name, opt = {}) {
    if (!ac || ac.state !== 'running') return;
    const t = now();
    if (name === 'hitSweet' || name === 'hitOk' || name === 'hr' || name === 'fanfare') duck(t, 0.5);
    if (name === 'cheer') duck(t, (opt.dur || 1.6) * 0.6);
    switch (name) {
      case 'tap': tone(880, t, 0.06, 'triangle', 0.15); break;
      case 'pon': tone(660, t, 0.12, 'square', 0.12); tone(990, t + 0.08, 0.15, 'square', 0.1); break;
      case 'release': noise(t, 0.05, 2500, 1, 0.25); tone(300, t, 0.06, 'triangle', 0.15, 180); break;
      case 'swing': noise(t, 0.18, 600, 1.2, 0.35, 'bandpass', 2600); break;
      case 'hitSweet':   // 高く乾いた「カキーン」
        noise(t, 0.03, 4000, 0.7, 0.9, 'highpass');
        tone(1850, t, 0.45, 'sine', 0.35); tone(2770, t, 0.3, 'sine', 0.18); tone(1240, t, 0.25, 'triangle', 0.2);
        break;
      case 'hitOk': noise(t, 0.04, 2200, 0.8, 0.7); tone(900, t, 0.16, 'triangle', 0.25); break;
      case 'hitTip': noise(t, 0.06, 500, 0.8, 0.7, 'lowpass'); tone(210, t, 0.12, 'sine', 0.35); break;
      case 'wall': noise(t, 0.08, 300, 1, 0.5, 'lowpass'); tone(140, t, 0.1, 'sine', 0.3); break;
      case 'hole': tone(620, t, 0.09, 'triangle', 0.3); tone(410, t + 0.08, 0.12, 'triangle', 0.3); tone(250, t + 0.18, 0.2, 'sine', 0.3); break;
      case 'pocket': tone(523, t, 0.1, 'square', 0.15); tone(784, t + 0.08, 0.18, 'square', 0.15); break;
      case 'magic': tone(1400, t, 0.35, 'sine', 0.25, 300); noise(t, 0.25, 3000, 2, 0.2, 'bandpass', 500); break;
      case 'strike': tone(520, t, 0.12, 'square', 0.12); break;
      case 'ball': tone(392, t, 0.1, 'triangle', 0.15); break;
      case 'out': tone(330, t, 0.16, 'square', 0.12); tone(262, t + 0.14, 0.22, 'square', 0.12); break;
      case 'groan': noise(t, 0.9, 400, 0.8, 0.25, 'bandpass', 250); break;
      case 'cheer': cheer(t, opt.dur || 1.6, opt.vol || 0.35); break;
      case 'change': [72, 76, 79].forEach((m, i) => tone(N(m), t + i * 0.1, 0.25, 'triangle', 0.18)); break;
      case 'fanfare': [60, 64, 67, 72, 67, 72, 76].forEach((m, i) => tone(N(m), t + i * 0.13, i === 6 ? 0.7 : 0.16, 'square', 0.13)); break;
      case 'hr': [67, 72, 76, 79, 84].forEach((m, i) => tone(N(m), t + 0.2 + i * 0.11, i === 4 ? 0.8 : 0.15, 'square', 0.14)); break;
      case 'end': [67, 64, 60].forEach((m, i) => tone(N(m), t + i * 0.2, 0.35, 'triangle', 0.18)); break;
      default: break;
    }
  }

  // ギターのパワーコード（根音・5度・オクターブ）。左右で少しずらして2本重ねる
  function gtrNote(root, t, dur, vol, detune) {
    for (const [amp, dt] of [[band.gL, -detune], [band.gR, detune]]) {
      for (const iv of [0, 7, 12]) {
        const o = ac.createOscillator(), g = ac.createGain();
        o.type = 'sawtooth'; o.frequency.setValueAtTime(N(root + iv), t); o.detune.value = dt + (iv === 12 ? 4 : 0);
        g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.004);
        g.gain.exponentialRampToValueAtTime(vol * 0.5, t + dur); g.gain.linearRampToValueAtTime(0.0001, t + dur + 0.04);
        o.connect(g); g.connect(amp.input); o.start(t); o.stop(t + dur + 0.06);
      }
    }
  }
  function leadNote(m, t, dur, vol = 0.35) {
    for (const [type, dt] of [['sawtooth', -7], ['square', 7]]) {
      const o = ac.createOscillator(), g = ac.createGain(), lfo = ac.createOscillator(), lg = ac.createGain();
      o.type = type; o.frequency.setValueAtTime(N(m), t); o.detune.value = dt;
      lfo.frequency.value = 5.5; lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(18, t + dur);   // のばすほど揺れる
      lfo.connect(lg); lg.connect(o.detune);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.01);
      g.gain.setValueAtTime(vol * 0.86, t + dur * 0.9); g.gain.linearRampToValueAtTime(0.0001, t + dur + 0.05);
      o.connect(g); g.connect(band.lead.input); o.start(t); lfo.start(t); o.stop(t + dur + 0.08); lfo.stop(t + dur + 0.08);
    }
  }
  function bassNote(m, t, dur) {
    for (const [type, v] of [['sawtooth', 0.5], ['square', 0.3]]) {
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = type; o.frequency.setValueAtTime(N(m), t);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.006);
      g.gain.exponentialRampToValueAtTime(v * 0.6, t + dur); g.gain.linearRampToValueAtTime(0.0001, t + dur + 0.03);
      o.connect(g); g.connect(band.bass); o.start(t); o.stop(t + dur + 0.05);
    }
  }
  function drumNoise(t, dur, type, f, vol, q = 0.7) {
    const s = ac.createBufferSource(), fl = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = noiseBuf; fl.type = type; fl.frequency.value = f; fl.Q.value = q;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(fl); fl.connect(g); g.connect(band.drums); s.start(t, (t * 7.3) % 0.5); s.stop(t + dur + 0.02);
  }
  function kick(t) {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(170, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.13);
    g.gain.setValueAtTime(1.1, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.38);
    o.connect(g); g.connect(band.drums); o.start(t); o.stop(t + 0.4);
    drumNoise(t, 0.015, 'highpass', 3000, 0.35);
  }
  function snare(t, vol = 1) {
    drumNoise(t, 0.2, 'highpass', 1400, 0.7 * vol);
    drumNoise(t, 0.08, 'bandpass', 3500, 0.4 * vol, 1);
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = 'triangle'; o.frequency.setValueAtTime(220, t); o.frequency.exponentialRampToValueAtTime(160, t + 0.08);
    g.gain.setValueAtTime(0.55 * vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
    o.connect(g); g.connect(band.drums); o.start(t); o.stop(t + 0.14);
  }
  let built = null, secList = [], secIdx = 0, secStep = 0;
  function prepare(name) {
    const sg = SONGS[name];
    built = {};
    for (const k of Object.keys(sg.sec)) built[k] = buildSection(sg.sec[k]);
    secList = sg.intro ? [sg.intro] : [];
    secIdx = 0; secStep = 0;
  }
  function curSec() {
    const sg = SONGS[song];
    if (secIdx < secList.length) return secList[secIdx];
    return sg.order[(secIdx - secList.length) % sg.order.length];
  }
  function schedule() {
    if (!song || !ac) return;
    const sg = SONGS[song], step = 60 / sg.bpm / 2;
    while (nextT < ac.currentTime + 0.25) {
      const key = curSec(), sec = built[key], kd = KINDS[sg.sec[key].kind], t = nextT;
      const i = secStep, b = i % 8, bar = Math.floor(i / 8), root = sec.roots[i];
      const lastBar = bar === sec.bars - 1;
      const fill = kd.fill && lastBar && b >= 4;              // 節の終わりはスネアのおかずで次へつなぐ
      const roll = kd.fill && lastBar && sg.sec[key].kind === 'c';   // Cメロの終わりは1小節まるごと連打で盛り上げてサビへ
      // ギター
      const gv = roll ? 2 : kd.gtr[b];
      if (gv === 1) {
        let len = 1; while (b + len < 8 && kd.gtr[b + len] === 0 && sec.roots[i + len] === root) len++;
        gtrNote(root, t, step * len * 0.95, 0.3, 9);
      } else if (gv === 2) gtrNote(root, t, step * 0.4, roll ? 0.14 + b * 0.02 : 0.22, 9);
      else if (gv === 3) gtrNote(root, t, step * 0.28, 0.17, 6);
      // ベース（8分で根音を刻む。Cメロは長く）
      if (sg.sec[key].kind === 'c' && !roll) { if (b % 4 === 0) bassNote(root - 12, t, step * 3.8); }
      else bassNote(root - 12, t, step * 0.85);
      // ドラム
      const crash = (i === 0) || (b === 0 && (kd.crash === 'bar' || (kd.crash === 'half' && bar % 2 === 0)));
      if (crash) drumNoise(t, 1.5, 'highpass', 4500, i === 0 ? 0.55 : 0.4);
      if (kd.kick[b] || (roll && b % 2 === 0)) kick(t);
      if (roll) snare(t, 0.45 + b * 0.08);
      else if (fill) snare(t, 0.6 + (b - 4) * 0.13);
      else if (kd.snare[b]) snare(t);
      if (kd.hat[b] && !crash && !roll) drumNoise(t, kd.hat[b] === 2 ? 0.16 : 0.04, 'highpass', 7500, 0.22);
      // リード（旋律）。サビは1オクターブ下を重ねて厚く
      const n = sec.notes[i];
      if (n) {
        const dur = step * n.len * 0.92;
        leadNote(n.m, t, dur, 0.35 * kd.lead);
        if (kd.double) leadNote(n.m - 12, t, dur, 0.2);
      }
      nextT += step;
      if (++secStep >= sec.steps) { secStep = 0; secIdx++; }
    }
  }
  function music(name) {
    if (name === song) return;
    song = name; songStep = 0;
    if (name) prepare(name);
    if (timer) { clearInterval(timer); timer = null; }
    if (!name || !ac) return;
    nextT = ac.currentTime + 0.1;
    timer = setInterval(schedule, 90);
  }

  function onEvent(g, ev) {
    if (!ac) return;
    switch (ev.type) {
      case 'release': sfx('release'); break;
      case 'swing': sfx('swing'); break;
      case 'hit': sfx(ev.quality === 'sweet' ? 'hitSweet' : ev.quality === 'ok' ? 'hitOk' : 'hitTip'); break;
      case 'ball':
        if (ev.kind === 'wall') sfx('wall');
        if (ev.kind === 'hole') sfx(ev.id && ev.id.startsWith('p') ? 'pocket' : 'hole');
        break;
      case 'magic': sfx('magic'); break;
      case 'call': {
        const r = ev.result;
        if (r === 'HR') { sfx('cheer', { dur: 3, vol: 0.45 }); sfx('hr'); }
        else if (['1B', '2B', '3B'].includes(r)) sfx('cheer', { dur: 1.6, vol: ev.good ? 0.38 : 0.2 });
        else if (r === 'OUT' || ev.events.includes('strikeout')) { sfx('out'); if (ev.good) sfx('cheer', { dur: 1, vol: 0.2 }); else sfx('groan'); }
        else if (r === 'BALL') sfx('ball');
        else sfx('strike');
        break;
      }
      case 'changeBanner': sfx('change'); break;
      case 'batter': music(ev.side === 'player' ? 'attack' : 'defense'); break;
      default: break;
    }
  }

  return {
    unlock, sfx, music, onEvent,
    suspend() { if (ac) ac.suspend(); if (silentEl) silentEl.pause(); },
    resume() { if (ac) { ac.resume(); } if (silentEl) silentEl.play().catch(() => {}); },
    get state() { return ac ? ac.state : 'none'; },
  };
}

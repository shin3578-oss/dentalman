// 音：すべて Web Audio でその場で合成（音声ファイルなし）。曲はオリジナルのロック調（歪んだギター2本・ベース・ドラム・リード）。
// iPhone の落とし穴の対策：さわるたびに unlock（AudioContext を作る／resume）、無音の <audio> を回してマナーモードでも鳴らす、
// audioSession を playback にする。
const SILENT_WAV = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=';
const MUSIC_VOL = 0.1;   // 曲全体の音量（効果音とのつり合い）
const N = (m) => 440 * Math.pow(2, (m - 69) / 12);   // MIDI 番号 → 周波数

// オリジナルの曲（ロック調）。1拍を2つに割った8分音符で、32歩＝4小節で1周。
// chords: 4歩ごとのパワーコードの根音（MIDI）／gtr: 1小節8歩のギターの刻み（1=強く鳴らす 2=短く刻む 0=休み）
// kick/snare/hat: 1小節8歩のドラム（hat 2=開いたハイハット）／lead: 32歩のリードギター（0は休み・2周目ごとに入る）
const SONGS = {
  attack: { bpm: 152,
    chords: [45, 45, 41, 43, 45, 45, 48, 50],
    gtr:   [1, 2, 2, 1, 2, 2, 1, 2],
    kick:  [1, 0, 0, 1, 1, 0, 0, 0],
    snare: [0, 0, 1, 0, 0, 0, 1, 0],
    hat:   [1, 1, 1, 1, 1, 1, 1, 2],
    lead: [69, 0, 72, 74, 76, 0, 74, 72, 74, 0, 72, 69, 67, 0, 69, 0, 69, 0, 72, 74, 76, 79, 81, 0, 79, 76, 74, 76, 81, 0, 0, 0] },
  defense: { bpm: 116,
    chords: [40, 40, 43, 45, 40, 40, 38, 43],
    gtr:   [1, 0, 0, 2, 2, 0, 1, 0],
    kick:  [1, 0, 0, 1, 0, 1, 0, 0],
    snare: [0, 0, 0, 0, 1, 0, 0, 0],
    hat:   [1, 0, 1, 0, 1, 0, 2, 0],
    lead: [64, 0, 0, 67, 69, 0, 67, 0, 71, 0, 0, 0, 69, 67, 64, 0, 64, 0, 0, 67, 69, 0, 72, 71, 69, 0, 67, 0, 64, 0, 0, 0] },
};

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
  function leadNote(m, t, dur) {
    for (const [type, dt] of [['sawtooth', -7], ['square', 7]]) {
      const o = ac.createOscillator(), g = ac.createGain(), lfo = ac.createOscillator(), lg = ac.createGain();
      o.type = type; o.frequency.setValueAtTime(N(m), t); o.detune.value = dt;
      lfo.frequency.value = 5.5; lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(18, t + dur);   // のばすほど揺れる
      lfo.connect(lg); lg.connect(o.detune);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.35, t + 0.01);
      g.gain.setValueAtTime(0.3, t + dur * 0.9); g.gain.linearRampToValueAtTime(0.0001, t + dur + 0.05);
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
  function schedule() {
    if (!song || !ac) return;
    const s = SONGS[song], step = 60 / s.bpm / 2;
    while (nextT < ac.currentTime + 0.25) {
      const i = songStep % 32, pass = Math.floor(songStep / 32), b = i % 8, t = nextT;
      const root = s.chords[Math.floor(i / 4)];
      const fill = pass % 2 === 0 && i >= 28;            // 4小節目の終わりはスネアのおかず
      // ギター
      const gv = s.gtr[b];
      if (gv === 1) { let len = 1; while (len < 4 && b + len < 8 && s.gtr[b + len] === 0 && (i + len) % 4 !== 0) len++; gtrNote(root, t, step * len * 0.95, 0.3, 9); }
      else if (gv === 2) gtrNote(root, t, step * 0.4, 0.22, 9);
      // ベース（8分で根音を刻む）
      bassNote(root - 12, t, step * 0.85);
      // ドラム
      if (i === 0) drumNoise(t, 1.5, 'highpass', 4500, 0.5);            // シンバル
      if (s.kick[b]) kick(t);
      if (fill) snare(t, 0.6 + (i - 28) * 0.13);
      else if (s.snare[b]) snare(t);
      if (s.hat[b] && i !== 0) drumNoise(t, s.hat[b] === 2 ? 0.16 : 0.04, 'highpass', 7500, 0.22);
      // リード（2周目ごと）
      if (pass % 2 === 1 && s.lead[i]) {
        let len = 1; while (i + len < 32 && s.lead[i + len] === 0 && len < 4) len++;
        leadNote(s.lead[i], t, step * len * 0.92);
      }
      nextT += step; songStep++;
    }
  }
  function music(name) {
    if (name === song) return;
    song = name; songStep = 0;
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

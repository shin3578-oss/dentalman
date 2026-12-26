// 音：すべて Web Audio でその場で合成（音声ファイルなし）。曲はオリジナルの球場オルガン風。
// iPhone の落とし穴の対策：さわるたびに unlock（AudioContext を作る／resume）、無音の <audio> を回してマナーモードでも鳴らす、
// audioSession を playback にする。
const SILENT_WAV = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=';
const N = (m) => 440 * Math.pow(2, (m - 69) / 12);   // MIDI 番号 → 周波数

// オリジナルの曲（MIDI 番号の列。0 は休み）。1拍を2つに割った8分音符の並び
const SONGS = {
  attack: { bpm: 132, lead: [72, 0, 76, 79, 81, 79, 76, 0, 74, 0, 77, 81, 84, 81, 77, 0, 76, 79, 84, 79, 76, 72, 74, 76, 77, 76, 74, 71, 72, 0, 0, 0],
    bass: [48, 55, 48, 55, 50, 57, 50, 57, 52, 59, 52, 59, 43, 50, 43, 50] },
  defense: { bpm: 104, lead: [67, 0, 72, 0, 71, 69, 67, 0, 65, 0, 69, 0, 67, 65, 64, 0, 64, 67, 72, 76, 74, 72, 71, 69, 67, 0, 71, 0, 72, 0, 0, 0],
    bass: [48, 52, 55, 52, 45, 48, 52, 48, 41, 45, 48, 45, 43, 47, 50, 47] },
};

export function createAudio() {
  let ac = null, master = null, musicGain = null, noiseBuf = null, silentEl = null;
  let song = null, songStep = 0, nextT = 0, timer = null;

  function ensure() {
    if (ac) return true;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ac = new AC();
    const comp = ac.createDynamicsCompressor();
    comp.threshold.value = -16; comp.knee.value = 8; comp.ratio.value = 4; comp.attack.value = 0.003; comp.release.value = 0.2;
    master = ac.createGain(); master.gain.value = 0.95;
    master.connect(comp); comp.connect(ac.destination);
    musicGain = ac.createGain(); musicGain.gain.value = 0.16; musicGain.connect(master);
    noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const d = noiseBuf.getChannelData(0);
    let x = 12345;   // 決まった並びのノイズ
    for (let i = 0; i < d.length; i++) { x = (x * 1103515245 + 12345) & 0x7fffffff; d[i] = x / 0x3fffffff - 1; }
    return true;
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

  function sfx(name, opt = {}) {
    if (!ac || ac.state !== 'running') return;
    const t = now();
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

  // オルガンの音色（倍音を足す）
  function organ(m, t, dur, vol) {
    for (const [mul, v] of [[1, 1], [2, 0.5], [3, 0.3], [4, 0.18]]) tone(N(m) * mul, t, dur, 'sine', vol * v, null, musicGain);
  }
  function schedule() {
    if (!song || !ac) return;
    const s = SONGS[song], step = 60 / s.bpm / 2;
    while (nextT < ac.currentTime + 0.25) {
      const i = songStep % s.lead.length;
      if (s.lead[i]) organ(s.lead[i], nextT, step * 0.95, 0.22);
      if (i % 2 === 0) { const b = s.bass[(i / 2) % s.bass.length]; organ(b, nextT, step * 1.8, 0.2); }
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

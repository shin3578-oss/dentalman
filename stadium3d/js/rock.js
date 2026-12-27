// ロックバンドの音（Web Audio でその場で合成）。songs.js の楽譜を、先読みしながら鳴らす。
// ctx を受け取るので、本物の音（AudioContext）でも、書き出し（OfflineAudioContext・テスト用）でも同じように動く。
// ・先読み：25ms ごとに、0.1秒先までの音を予約する
// ・曲の切りかえ／サビへ飛ぶ：小節の頭で切りかえ、その前の小節の後半はつなぎのおかず（スネア）にする
import { getSong, stepEvents, stepSeconds, ORDER } from './songs.js';

const N = (m) => 440 * Math.pow(2, (m - 69) / 12);

export function createRock(ac, dest, opt = {}) {
  const VOL = opt.volume ?? 1;
  const bus = ac.createGain(); bus.gain.value = VOL; bus.connect(dest);
  // 決まった並びのノイズ（ドラム用）
  const noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
  { const d = noiseBuf.getChannelData(0); let x = 24680; for (let i = 0; i < d.length; i++) { x = (x * 1103515245 + 12345) & 0x7fffffff; d[i] = x / 0x3fffffff - 1; } }

  function distCurve(k) {
    const c = new Float32Array(1024);
    for (let i = 0; i < c.length; i++) { const x = i / 511.5 - 1; c[i] = ((1 + k) * x) / (1 + k * Math.abs(x)); }
    return c;
  }
  function pan(node, p) {
    if (ac.createStereoPanner) { const s = ac.createStereoPanner(); s.pan.value = p; node.connect(s); s.connect(bus); }
    else node.connect(bus);
  }
  // ひずんだギターの通り道：ハイパス → ひずみ（2倍で細かく計算） → キャビネットの音色（ローパス・中域の山）
  function makeAmp(drive, p, vol, cut, over = '2x') {
    const input = ac.createGain(), hp = ac.createBiquadFilter(), sh = ac.createWaveShaper(), lp = ac.createBiquadFilter(),
      mid = ac.createBiquadFilter(), out = ac.createGain();
    hp.type = 'highpass'; hp.frequency.value = 90;
    sh.curve = distCurve(drive); sh.oversample = over;
    lp.type = 'lowpass'; lp.frequency.value = cut; lp.Q.value = 0.8;
    mid.type = 'peaking'; mid.frequency.value = 1500; mid.gain.value = 3; mid.Q.value = 0.8;
    out.gain.value = vol;
    input.connect(hp); hp.connect(sh); sh.connect(lp); lp.connect(mid); mid.connect(out); pan(out, p);
    return { input, out };
  }
  const gL = makeAmp(55, -0.65, 0.3, 4300), gR = makeAmp(55, 0.65, 0.3, 4000);
  const leadAmp = makeAmp(28, 0, 0.27, 3700, 'none'), harmAmp = makeAmp(22, 0.3, 0.22, 3200, 'none');
  // メロディーの揺れ（ビブラート）は1本を全員で使う（音ごとに作ると iPhone で重い）
  const vib = ac.createOscillator(), vibG = ac.createGain(); vib.frequency.value = 5.6; vibG.gain.value = 9; vib.connect(vibG); vib.start();
  { // リードにやまびこ
    const dl = ac.createDelay(1), fb = ac.createGain(), wet = ac.createGain();
    dl.delayTime.value = 0.32; fb.gain.value = 0.26; wet.gain.value = 0.28;
    leadAmp.out.connect(dl); dl.connect(fb); fb.connect(dl); dl.connect(wet); pan(wet, -0.2);
  }
  const bassF = ac.createBiquadFilter(); bassF.type = 'lowpass'; bassF.frequency.value = 760; bassF.Q.value = 1.1;
  const bassG = ac.createGain(); bassG.gain.value = 0.55; bassF.connect(bassG); bassG.connect(bus);
  const drums = ac.createGain(); drums.gain.value = 0.85; drums.connect(bus);

  // ── 楽器 ──
  let live = [];   // 予約した音（止めるときに切る）
  const track = (n, end) => { live.push([n, end]); };
  function gtr(root, t, dur, vol, mute) {
    const ivs = mute ? [0] : [0, 7, 12];   // 刻みは根音だけ（ひずみで十分太い）
    for (const [amp, dt] of [[gL, -8], [gR, 8]]) for (const iv of ivs) {
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = 'sawtooth'; o.frequency.setValueAtTime(N(root + iv), t); o.detune.value = dt + (iv === 12 ? 4 : 0);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.004);
      g.gain.exponentialRampToValueAtTime(vol * (mute ? 0.15 : 0.5), t + dur); g.gain.linearRampToValueAtTime(0.0001, t + dur + 0.03);
      o.connect(g); g.connect(amp.input); o.start(t); o.stop(t + dur + 0.05); track(o, t + dur + 0.05);
    }
  }
  function lead(m, t, dur, vol, type, out) {
    const types = type === 'square' ? [['square', -6], ['square', 6]] : [['sawtooth', -7], ['square', 7]];
    for (const [ty, dt] of types) {
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = ty; o.frequency.setValueAtTime(N(m), t); o.detune.value = dt;
      if (dur > 0.25) vibG.connect(o.detune);   // のばす音だけ揺らす
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.01);
      g.gain.setValueAtTime(vol * 0.85, t + dur * 0.9); g.gain.linearRampToValueAtTime(0.0001, t + dur + 0.05);
      o.connect(g); g.connect(out.input); o.start(t); o.stop(t + dur + 0.08); track(o, t + dur + 0.08);
    }
  }
  function bass(m, t, dur) {
    for (const [ty, v] of [['sawtooth', 0.5], ['square', 0.28]]) {
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = ty; o.frequency.setValueAtTime(N(m), t);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.006);
      g.gain.exponentialRampToValueAtTime(v * 0.55, t + dur); g.gain.linearRampToValueAtTime(0.0001, t + dur + 0.03);
      o.connect(g); g.connect(bassF); o.start(t); o.stop(t + dur + 0.05); track(o, t + dur + 0.05);
    }
  }
  function nz(t, dur, type, f, vol, q = 0.7) {
    const s = ac.createBufferSource(), fl = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = noiseBuf; fl.type = type; fl.frequency.value = f; fl.Q.value = q;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(fl); fl.connect(g); g.connect(drums); s.start(t, (t * 7.3) % 0.5); s.stop(t + dur + 0.02); track(s, t + dur + 0.02);
  }
  function thump(t, f0, f1, dropT, vol, dur, type = 'sine') {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dropT);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(drums); o.start(t); o.stop(t + dur + 0.02); track(o, t + dur + 0.02);
  }
  const kick = (t) => { thump(t, 170, 45, 0.12, 1.05, 0.36); nz(t, 0.015, 'highpass', 3000, 0.3); };
  const snare = (t, v = 1) => { nz(t, 0.2, 'highpass', 1400, 0.65 * v); nz(t, 0.08, 'bandpass', 3500, 0.38 * v, 1); thump(t, 220, 160, 0.08, 0.5 * v, 0.12, 'triangle'); };
  const tom = (t, m, v = 0.8) => thump(t, N(m) * 1.6, N(m), 0.18, 0.9 * v, 0.3);
  const taiko = (t, v = 1) => { thump(t, 120, 58, 0.22, 1.1 * v, 0.6); nz(t, 0.05, 'lowpass', 700, 0.5 * v); };
  const hat = (t, v = 1) => nz(t, 0.04, 'highpass', 7500, 0.2 * v);
  const ohat = (t) => nz(t, 0.17, 'highpass', 7200, 0.2);
  const ride = (t) => { nz(t, 0.35, 'bandpass', 5200, 0.16, 1.5); thump(t, 3150, 3100, 0.3, 0.025, 0.35); };
  const crash = (t, v) => nz(t, 1.5, 'highpass', 4500, v);

  function play(e, t, sd, song) {
    switch (e.i) {
      case 'gtr': gtr(e.m, t, sd * e.len * 0.95, e.v, e.mute); break;
      case 'bass': bass(e.m, t, sd * e.len); break;
      case 'lead': lead(e.m, t, sd * e.len * 0.92, e.v, song.leadType, leadAmp); break;
      case 'harm': lead(e.m, t + (e.delay || 0) * sd, sd * e.len * 0.9, e.v, song.leadType, harmAmp); break;
      case 'kick': kick(t); break;
      case 'snare': snare(t, e.v ?? 1); break;
      case 'tom': tom(t, e.m, e.v ?? 0.8); break;
      case 'taiko': taiko(t, e.v ?? 1); break;
      case 'hat': hat(t, e.v ?? 1); break;
      case 'ohat': ohat(t); break;
      case 'ride': ride(t); break;
      case 'crash': crash(t, e.v ?? 0.45); break;
      default: break;
    }
  }

  // ── 先読みのしくみ ──
  let song = null, key = 'I', step = 0, lap = 0, nextT = 0, pendSong = null, pendJump = false, fillBar = false, timer = null;
  const where = () => song ? { id: song.id, key, step, lap, bar: Math.floor(step / 16) } : null;

  function advance() {
    step++;
    if (step >= song.sec[key].bars * 16) {
      step = 0;
      if (key === 'I') key = 'A';
      else if (key === 'S') { key = 'A'; lap++; }
      else key = ORDER[ORDER.indexOf(key) + 1];
    }
  }
  function scheduleUntil(tEnd) {
    while (song && nextT < tEnd) {
      if (step % 16 === 0) {   // 小節の頭：たまっている切りかえをここで行う
        if (pendSong) { song = getSong(pendSong); key = 'A'; step = 0; lap = 0; pendSong = null; pendJump = false; }
        else if (pendJump) { if (key !== 'S') { key = 'S'; step = 0; } pendJump = false; }
        fillBar = false;
      }
      const sd = stepSeconds(song), b = step % 16;
      const swingOff = song.swing && b % 4 === 2 ? song.swing * 4 * sd : 0;
      // 処理が止まって先読みが遅れたときは、過ぎた時刻の音を鳴らさずに進める（まとめて鳴らさない）
      if (nextT >= ac.currentTime - 0.03) {
        const evs = stepEvents(song, key, step, lap, { fillOut: fillBar && b >= 12 });
        for (const e of evs) play(e, nextT + swingOff, sd, song);
      }
      nextT += sd;
      advance();
    }
  }
  function tick() {
    if (!song) return;
    scheduleUntil(ac.currentTime + 0.1);
    if (live.length > 400) { const t = ac.currentTime; live = live.filter(([, e]) => e > t); }
  }

  return {
    // 曲を流す。すでに流れているときは、次の小節の頭で切りかえる（同じ曲なら何もしない＝打者が代わってもやり直さない）
    play(id) {
      if (!id) return this.stop();
      if (song && song.id === id) { pendSong = null; fillBar = false; return; }   // 切りかえ待ちの取り消し
      if (song && pendSong === id) return;
      if (!song) {
        song = getSong(id); if (!song) return;
        key = opt.skipIntro ? 'A' : 'I'; step = 0; lap = 0; pendSong = null; pendJump = false;
        nextT = Math.max(nextT, ac.currentTime + 0.06);
      } else { pendSong = id; fillBar = step % 16 <= 12; }
      if (opt.realtime && !timer) timer = setInterval(tick, 25);
    },
    stop() {
      song = null; pendSong = null; pendJump = false; if (timer) { clearInterval(timer); timer = null; }
      // もう予約してある音も止める（結果画面に残さない）。ぷつっと鳴らないよう、ほんの少し音量を下げてから
      const t = ac.currentTime, g = bus.gain;
      g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(0, t + 0.04); g.setValueAtTime(VOL, t + 0.08);
      for (const [n, e] of live) if (e > t) { try { n.stop(t + 0.05); } catch { /* もう止まっている */ } }
      live = [];
    },
    // チャンス：次の小節からサビへ（もうサビ・イントロのときは何もしない）
    chance() { if (song && key !== 'S' && key !== 'I' && !pendSong) { pendJump = true; fillBar = step % 16 <= 12; } },
    // 効果音のときに曲を少し下げる
    duck(t, dur, to = 0.45) {
      const g = bus.gain; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t);
      g.linearRampToValueAtTime(VOL * to, t + 0.03); g.setValueAtTime(VOL * to, t + dur); g.linearRampToValueAtTime(VOL, t + dur + 0.6);
    },
    resync() { if (song) nextT = ac.currentTime + 0.06; },   // 画面が裏から戻ったとき、たまった音を一度に鳴らさない
    scheduleUntil, where, bus,
  };
}

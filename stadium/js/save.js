import { TEAMS } from './teams.js';
// 保存（版番号つき）と、ひきつぎコード。保存できない端末でも開いている間はメモリで覚える
export const SAVE_KEY = 'ds_save';
export const DEFAULT_SAVE = Object.freeze({
  v: 2,
  settings: { level: 'normal', swing: 'button', sound: true, innings: 3, myTeam: 'oda', foe: 'toyotomi', name: '' },
  record: { win: 0, lose: 0, draw: 0, hr: 0 },
  seen: {},
  snap: null,
  notice: [],
});
const clone = (o) => JSON.parse(JSON.stringify(o));

const TEAM_IDS = TEAMS.map(t => t.id);
// 許す値の一覧。外れた値は初期値にもどす（ひきつぎコードに変な値が入っていても試合が止まらないように）
const ALLOW = {
  level: (v) => ['easy', 'normal', 'hard'].includes(v),
  swing: (v) => ['button', 'release'].includes(v),
  sound: (v) => typeof v === 'boolean',
  innings: (v) => [3, 6, 9].includes(v),
  myTeam: (v) => TEAM_IDS.includes(v),
  foe: (v) => TEAM_IDS.includes(v),
  name: (v) => typeof v === 'string' && v.length <= 12,
};
const isObj = (o) => o && typeof o === 'object' && !Array.isArray(o);
const count = (v) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.min(Math.floor(v), 999999) : 0);

export function migrate(obj) {
  const d = clone(DEFAULT_SAVE);
  if (!isObj(obj)) return d;
  // v0（版なし）も v1 も、知っている項目だけ、許す値だけ取り込む
  const st = isObj(obj.settings) ? obj.settings : {}, rc = isObj(obj.record) ? obj.record : {};
  const settings = {}; for (const k of Object.keys(d.settings)) settings[k] = ALLOW[k](st[k]) ? st[k] : d.settings[k];
  const record = {}; for (const k of Object.keys(d.record)) record[k] = count(rc[k]);
  const seen = {}; if (isObj(obj.seen)) for (const [k, v] of Object.entries(obj.seen)) if (v) seen[k] = 1;
  // v2（戦国の家）より前のチームを使った保存は、チームと途中保存だけ はじめから。お知らせを1回出す
  const snapOk = snapTeamsKnown(obj.snap);
  const oldTeams = (st.myTeam != null && !TEAM_IDS.includes(st.myTeam)) || (st.foe != null && !TEAM_IDS.includes(st.foe)) || (isObj(obj.snap) && !snapOk);
  let notice = obj.v === 2 && Array.isArray(obj.notice) ? obj.notice.filter(n => NOTICES.includes(n)) : [];
  if (obj.v !== 2 && oldTeams && !seen.oldTeams) notice = ['oldTeams'];
  return { v: 2, settings, record, seen, snap: snapOk ? obj.snap : null, notice };
}
const NOTICES = ['oldTeams'];
// 途中保存が いまのチームだけを使っているか
export function snapTeamsKnown(snap) {
  return isObj(snap) && isObj(snap.meta) && TEAM_IDS.includes(snap.meta.away) && TEAM_IDS.includes(snap.meta.home);
}

export function createStore(storage) {
  const memo = {};
  const raw = (k) => { if (k in memo) return memo[k]; try { return storage ? storage.getItem(k) : null; } catch { return null; } };
  const put = (k, v) => { memo[k] = v; try { storage && storage.setItem(k, v); } catch { /* 保存できなくても遊べる */ } };
  return {
    get(k, d) { const v = raw(k); if (v == null) return d; try { return JSON.parse(v); } catch { return d; } },
    set(k, v) { put(k, JSON.stringify(v)); },
    load() {
      const v = raw(SAVE_KEY);
      if (v == null) return migrate(null);
      let o;
      try { o = JSON.parse(v); } catch { put('ds_broken', v); return migrate(null); }   // コピーは1つの名前に（起動のたびに増やさない）
      // 前のチームの途中保存は消さずに別の名前で残し、新しい形で書きもどす（次に開いたとき二重に残さない）
      if (isObj(o) && isObj(o.snap) && !snapTeamsKnown(o.snap)) {
        put('ds_old_snap_' + Date.now(), JSON.stringify(o.snap));
        const sv = migrate(o); put(SAVE_KEY, JSON.stringify(sv)); return sv;
      }
      return migrate(o);
    },
    save(sv) { put(SAVE_KEY, JSON.stringify(migrate(sv))); },
  };
}

// UTF-8 ⇔ base64url（ブラウザと node の両方で動く）
function toB64url(str) {
  const bytes = new TextEncoder().encode(str);
  let bin = ''; for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function fromB64url(s) {
  if (!/^[A-Za-z0-9_-]+$/.test(s)) throw new Error('bad');
  const b64 = s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4);
  const bin = atob(b64);
  return new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(bin, c => c.charCodeAt(0)));
}
export function encodeTransfer(sv) { return 'DS2.' + toB64url(JSON.stringify({ app: 'ds', ...migrate(sv) })); }
export function decodeTransfer(str) {
  if (typeof str !== 'string') return null;
  const s = str.trim();
  if (!(s.startsWith('DS1.') || s.startsWith('DS2.')) || s.length < 6) return null;
  try {
    const o = JSON.parse(fromB64url(s.slice(4)));
    if (!o || typeof o !== 'object' || Array.isArray(o) || o.app !== 'ds') return null;
    delete o.app;
    return migrate(o);
  } catch { return null; }
}

// 戦国の10家のチーム。選手は js/roster.js の武将（実在の人物）。能力は 型・看板度・チームの持ち味・かたより から決め、
// 少しのゆらぎを種つき乱数で足す（毎回同じになる）
import { makeRng } from './rng.js';
import { ROSTER, LOOKS } from './roster.js';

// color＝ユニフォーム、sub＝ふち、text＝暗い背景で読める文字色、crest＝旗印の種類（オリジナルの形・js/banner.js）
export const TEAM_DEFS = [
  { id: 'oda', name: '織田軍', yomi: 'おだぐん', short: '織田', color: '#2a2a2e', sub: '#d6302f', text: '#ff6b5e', crest: 'mokko', bias: 2, style: { power: 5 }, styleName: 'パワー' },
  { id: 'toyotomi', name: '豊臣軍', yomi: 'とよとみぐん', short: '豊臣', color: '#e0a91b', sub: '#7a4a00', text: '#ffd04d', crest: 'kiri', bias: 2, style: { speed: 4, meet: 2 }, styleName: 'はやさと バランス' },
  { id: 'tokugawa', name: '徳川軍', yomi: 'とくがわぐん', short: '徳川', color: '#1f5fbf', sub: '#0b2450', text: '#7fb4ff', crest: 'aoi', bias: 1, style: { field: 5, control: 4, meet: 3 }, styleName: 'しゅびと ピッチャー' },
  { id: 'takeda', name: '武田軍', yomi: 'たけだぐん', short: '武田', color: '#c8231d', sub: '#4a0b08', text: '#ff5a4f', crest: 'hishi', bias: 1, style: { speed: 6 }, styleName: 'きどうりょく' },
  { id: 'uesugi', name: '上杉軍', yomi: 'うえすぎぐん', short: '上杉', color: '#eeeeee', sub: '#5b3a9a', text: '#c9b3ff', crest: 'take', bias: 0, style: { velo: 2, meet: 2 }, styleName: 'エース' },
  { id: 'mori', name: '毛利軍', yomi: 'もうりぐん', short: '毛利', color: '#2e8b46', sub: '#0f3a1c', text: '#62d985', crest: 'ichi', bias: -1, style: { control: 6, field: 2, meet: 3 }, styleName: 'コントロール' },
  { id: 'date', name: '伊達軍', yomi: 'だてぐん', short: '伊達', color: '#1b2a55', sub: '#d4a62a', text: '#f0c84a', crest: 'moon', bias: 0, style: { power: 4, speed: 2 }, styleName: 'はでな 長打' },
  { id: 'shimazu', name: '島津軍', yomi: 'しまづぐん', short: '島津', color: '#7a4a2a', sub: '#f2efe6', text: '#e8b088', crest: 'jumonji', bias: 1, style: { meet: 2, power: 2, field: 1 }, styleName: 'しょうぶづよさ' },
  { id: 'hojo', name: '北条軍', yomi: 'ほうじょうぐん', short: '北条', color: '#ef7d1f', sub: '#3a2008', text: '#ffad5c', crest: 'uroko', bias: 0, style: { field: 3, meet: 5, control: 2 }, styleName: 'まもりと ねばり' },
  { id: 'chosokabe', name: '長宗我部軍', yomi: 'ちょうそかべぐん', short: '長宗我部', color: '#158f8a', sub: '#ffe9a8', text: '#5fe0d8', crest: 'katabami', bias: 0, style: { speed: 3, power: 3 }, styleName: 'いちりょう ぐそく' },
];

const HAIRC = { black: '#1d1712', brown: '#5a3a22', white: '#d9d6cf' };
const SKINC = ['#f6d3b3', '#efc4a0', '#e2ad84', '#c98f64'];
const clamp = (v, a, b) => Math.max(a, Math.min(b, Math.round(v)));
const BREAKING = ['slider', 'curve', 'fork', 'sinker', 'shoot', 'change'];

// 野手の型ごとの土台（ミート・パワー・はやさ・肩・守備）
const BAT_BASE = {
  power: { meet: 46, power: 66, speed: 40, arm: 54, field: 44 },
  meet: { meet: 68, power: 40, speed: 54, arm: 46, field: 52 },
  speed: { meet: 54, power: 34, speed: 72, arm: 48, field: 54 },
  field: { meet: 46, power: 38, speed: 54, arm: 62, field: 70 },
  balance: { meet: 55, power: 50, speed: 50, arm: 52, field: 53 },
};
const MAIN = { power: 'power', meet: 'meet', speed: 'speed', field: 'field', balance: null };
// 投手の型ごとの土台
const PIT_BASE = {
  fast: { velo: 148, control: 44, stamina: 0, nPitch: 2, lv: 3 },
  tech: { velo: 138, control: 64, stamina: 0, nPitch: 3, lv: 3.6 },
  stamina: { velo: 142, control: 52, stamina: 14, nPitch: 2, lv: 3 },
};
const STAR_ADD = [-6, 4, 12];
const BAT_STAR = [-8, 1, 7];   // 野手は先発に看板選手が集まるので、上げ幅を小さく
const POWER_SHIFT = -7;          // ホームランが 30打席に1本前後になるように

// 投げ方 armStyle（上手・横手・下手。arm は肩の強さなので別の名前）：シンカーかシュートを持つ投手から、名前で決まる順に15人を横手、そのうち3人を下手にする
// 乱数を使わない（使うとほかの選手の能力が変わるため）
const nameHash = (s) => { let x = 2166136261; for (const c of s) { x ^= c.codePointAt(0); x = Math.imul(x, 16777619) >>> 0; } return x; };
export const ARM_SIDE = 15, ARM_UNDER = 3;
function assignArms(teams) {
  const all = teams.flatMap(t => t.pitchers);
  for (const p of all) p.armStyle = 'over';
  const cand = all.filter(p => p.pitches.some(q => q.type === 'sinker' || q.type === 'shoot')).sort((a, b) => nameHash(a.name) - nameHash(b.name)).slice(0, ARM_SIDE);
  for (const p of cand) p.armStyle = 'side';
  for (const p of cand.sort((a, b) => nameHash(a.name + 'u') - nameHash(b.name + 'u')).slice(0, ARM_UNDER)) p.armStyle = 'under';
  return teams;
}

export function makeTeams(seed = 2026) {
  const rng = makeRng(seed);
  return assignArms(TEAM_DEFS.map((d, ti) => {
    const st = d.style, b = d.bias;
    const nums = new Set();
    const num = () => { let n; do { n = 1 + rng.int(66); } while (nums.has(n)); nums.add(n); return n; };
    const common = (r, i, kind) => {
      const L = LOOKS.get(r.name);
      return {
        id: `${d.id}-${kind}${i}`, name: r.name, yomi: r.yomi, short: r.short, real: r.real, serif: r.serif,
        type: r.type, star: r.star, sex: r.sex, num: num(), skills: r.skills.slice(),
        look: { skin: SKINC[Number(L.skin)] || SKINC[0], hair: HAIRC[L.hc] || HAIRC.black, face: 0, parts: L },
      };
    };
    const fielders = ROSTER[d.id].filter(r => !r.role);
    const batters = fielders.map((r, i) => {
      const base = BAT_BASE[r.type], add = BAT_STAR[r.star], t = r.tilt, p = r.pos[0];
      const stat = (k, sd, posAdj = 0) => {
        const main = (MAIN[r.type] === k ? r.star * 4 : 0) + (k === 'power' ? POWER_SHIFT : k === 'meet' ? 3 : 0);
        return clamp(base[k] + add + main + b + (st[k] || 0) + (t[k] || 0) + posAdj + rng.normal(sd), 10, 99);
      };
      const o = {
        ...common(r, i, 'b'),
        bats: t.bats || (rng.next() < 0.3 ? 'L' : 'R'), pos: r.pos.slice(),
        meet: stat('meet', 4), power: stat('power', 4),
        speed: stat('speed', 4, p === 'C' ? -10 : p === 'CF' || p === 'SS' ? 4 : 0),
        arm: stat('arm', 4, p === 'RF' || p === 'C' || p === 'SS' || p === '3B' ? 4 : 0),
        field: stat('field', 4, p === 'SS' || p === '2B' || p === 'CF' || p === 'C' ? 4 : p === '1B' ? -4 : 0),
      };
      return o;
    });
    const pit = ROSTER[d.id].filter(r => r.role);
    const pitchers = pit.map((r, i) => {
      const base = PIT_BASE[r.type], t = r.tilt, sp = r.role === 'SP';
      const nPitch = clamp(base.nPitch + (r.star >= 1 ? 1 : 0) + (rng.next() < 0.35 ? 1 : 0) - (sp ? 0 : 1), 1, 4);
      const types = []; while (types.length < nPitch) { const ty = rng.pick(BREAKING); if (!types.includes(ty)) types.push(ty); }
      return {
        ...common(r, i, 'p'),
        throws: t.throws || (rng.next() < 0.28 ? 'L' : 'R'), bats: 'R', role: r.role, pos: ['P'],
        velo: clamp(base.velo + (r.star - 0.6) * 3 + b * 0.6 + (st.velo || 0) + (sp ? 0 : 2) + (t.velo || 0) + rng.normal(2.5), 122, 158),
        control: clamp(base.control + STAR_ADD[r.star] + b + (st.control || 0) + (t.control || 0) + rng.normal(4), 15, 95),
        stamina: clamp((sp ? 68 : 38) + base.stamina + r.star * 3 + (t.stamina || 0) + rng.normal(5), 15, 95),
        pitches: types.map(ty => ({ type: ty, lv: clamp(base.lv + r.star * 0.8 + b * 0.15 + rng.next() * 1.5, 1, 7) })),
        meet: clamp(18 + rng.normal(6), 5, 45), power: clamp(15 + rng.normal(6), 5, 45), speed: clamp(35 + rng.normal(8), 10, 70),
        arm: 60, field: clamp(45 + rng.normal(8), 15, 80),
      };
    });
    return { id: d.id, name: d.name, yomi: d.yomi, short: d.short, color: d.color, sub: d.sub, text: d.text, crest: d.crest, styleName: d.styleName, batters, pitchers, idx: ti };
  }));
}
export const TEAMS = makeTeams(2026);
export const teamById = (id) => TEAMS.find(t => t.id === id);

// オリジナルの6球団。選手は種つき乱数で毎回同じように作る（実在の球団・選手は使わない）
import { makeRng } from './rng.js';
import { SKILLS } from './ratings.js';

const TEAM_DEFS = [
  { id: 'sun', name: 'ひまわりサンダース', short: 'ひまわり', color: '#f2a516', sub: '#7a3e00', bias: 3 },
  { id: 'sea', name: 'うみかぜドルフィンズ', short: 'うみかぜ', color: '#1e88d6', sub: '#0b2f5a', bias: 1 },
  { id: 'forest', name: 'もりのベアーズ', short: 'もりの', color: '#2e9e4f', sub: '#123d1f', bias: 0 },
  { id: 'star', name: 'ほしぞらコメッツ', short: 'ほしぞら', color: '#6b4fd0', sub: '#241650', bias: -1 },
  { id: 'snow', name: 'ゆきやまペンギンズ', short: 'ゆきやま', color: '#4fb8c9', sub: '#13434b', bias: -2 },
  { id: 'fire', name: 'かざんフェニックス', short: 'かざん', color: '#e0443c', sub: '#5a0f0b', bias: 2 },
];

const SURNAMES = ('佐藤 鈴木 高橋 田中 伊藤 渡辺 山本 中村 加藤 吉田 山田 佐々木 山口 松本 井上 木村 林 斎藤 清水 山崎 森 池田 橋本 阿部 石川 ' +
  '山下 中島 石井 小川 前田 岡田 長谷川 藤田 後藤 近藤 村上 遠藤 青木 坂本 福田 太田 西村 藤井 金子 岡本 藤原 中野 三浦 原田 中川 ' +
  '松田 竹内 小野 田村 中山 和田 石田 森田 上田 原 柴田 酒井 工藤 横山 宮崎 宮本 内田 高木 安藤 島田 谷口 大野 高田 丸山 今井 河野 ' +
  '藤本 村田 武田 上野 杉山 増田 小山 大塚 平野 菅原 久保 千葉 岩崎 桜井 木下 野口 松尾 野村 新井 渡部 吉川 山内 西田 小島 荒木 ' +
  '堀 関 浅野 大西 川口 本田 北村 川村 松下 沢田 土屋 永井 望月 野田 片山 関口 服部 樋口 川崎 飯田 辻 早川 堀内 大橋 岩田 水野 ' +
  '小松 細川 浜田 菅野 宮田 矢野 南 東 八木 星').split(' ');

const HAIR = ['#2b1d14', '#3b2a1a', '#1a1a1a', '#5a3a22', '#6b4a2a'];
const SKIN = ['#f6d3b3', '#efc4a0', '#e2ad84', '#c98f64'];
const clamp = (v, a, b) => Math.max(a, Math.min(b, Math.round(v)));
const BREAKING = ['slider', 'curve', 'fork', 'sinker', 'shoot', 'change'];

export function makeTeams(seed = 2026) {
  const rng = makeRng(seed);
  const pool = SURNAMES.slice();
  for (let i = pool.length - 1; i > 0; i--) { const j = rng.int(i + 1); [pool[i], pool[j]] = [pool[j], pool[i]]; }
  let ni = 0;
  const batSkills = SKILLS.filter(s => s.kind === 'bat').map(s => s.id);
  const pitSkills = SKILLS.filter(s => s.kind === 'pit').map(s => s.id);
  const look = () => ({ hair: rng.pick(HAIR), skin: rng.pick(SKIN), face: rng.int(4) });
  const pickSkills = (list) => { const n = rng.next() < 0.45 ? 0 : rng.next() < 0.7 ? 1 : 2; const out = []; while (out.length < n) { const s = rng.pick(list); if (!out.includes(s)) out.push(s); } return out; };

  return TEAM_DEFS.map((d, ti) => {
    const b = d.bias;
    const nums = new Set();
    const num = () => { let n; do { n = 1 + rng.int(66); } while (nums.has(n)); nums.add(n); return n; };
    // 先発8か所＋控え（捕・内・外・内外）＋もう1人の先発（打撃の人・守備は一塁か外野）
    const posPlan = [['C'], ['1B'], ['2B', 'SS'], ['3B', '1B'], ['SS', '2B'], ['LF', 'RF'], ['CF', 'LF'], ['RF', 'LF'], ['1B', 'LF'],
      ['C', '1B'], ['2B', '3B', 'SS'], ['CF', 'RF', 'LF'], ['3B', '1B', 'LF']];
    const batters = posPlan.map((pos, i) => {
      const starter = i < 9;
      const lift = starter ? 4 : -4;
      const p = pos[0];
      const def = (p === 'SS' || p === '2B' || p === 'CF' || p === 'C') ? 8 : (p === '1B' ? -6 : 0);
      const pw = (p === '1B' || p === '3B' || p === 'LF' || p === 'RF') ? 7 : (p === 'SS' || p === '2B' ? -6 : 0);
      return {
        id: `${d.id}-b${i}`, name: pool[ni++], num: num(), bats: rng.next() < 0.3 ? 'L' : 'R', pos,
        meet: clamp(50 + lift + b + rng.normal(12), 15, 92), power: clamp(48 + lift + b + pw + rng.normal(14), 12, 95),
        speed: clamp(50 + rng.normal(14) + (p === 'CF' || p === 'SS' ? 8 : 0) - (p === 'C' ? 10 : 0), 10, 95),
        arm: clamp(50 + rng.normal(13) + (p === 'RF' || p === 'C' || p === 'SS' || p === '3B' ? 8 : 0), 10, 95),
        field: clamp(50 + lift + def + rng.normal(12), 10, 95), skills: pickSkills(batSkills), look: look(),
      };
    });
    const pitchers = Array.from({ length: 7 }, (_, i) => {
      const sp = i < 3;
      const nPitch = 1 + rng.int(sp ? 4 : 3);
      const types = []; while (types.length < nPitch) { const t = rng.pick(BREAKING); if (!types.includes(t)) types.push(t); }
      return {
        id: `${d.id}-p${i}`, name: pool[ni++], num: num(), throws: rng.next() < 0.28 ? 'L' : 'R', bats: 'R', role: sp ? 'SP' : 'RP',
        velo: clamp(140 + b * 0.6 + (sp ? 0 : 2) + rng.normal(6), 122, 158), control: clamp(50 + b + rng.normal(13), 15, 92),
        stamina: clamp(sp ? 70 + rng.normal(10) : 38 + rng.normal(9), 15, 95),
        pitches: types.map(t => ({ type: t, lv: clamp(2 + rng.next() * 3.4 + b * 0.15, 1, 7) })),
        meet: clamp(18 + rng.normal(8), 5, 45), power: clamp(15 + rng.normal(8), 5, 45), speed: clamp(35 + rng.normal(10), 10, 70),
        arm: 60, field: clamp(45 + rng.normal(10), 15, 80), pos: ['P'], skills: pickSkills(pitSkills), look: look(),
      };
    });
    return { id: d.id, name: d.name, short: d.short, color: d.color, sub: d.sub, batters, pitchers, idx: ti };
  });
}
export const TEAMS = makeTeams(2026);
export const teamById = (id) => TEAMS.find(t => t.id === id);

// 能力の見せ方（★1〜5と色）と、とくいわざ（名前も中身もオリジナル）
export function stars(v) { return v <= 20 ? 1 : v <= 40 ? 2 : v <= 60 ? 3 : v <= 80 ? 4 : 5; }
const COLORS = ['#4a90d9', '#3cb371', '#e8c33a', '#f08a24', '#e0443c'];
export function starColor(v) { return COLORS[stars(v) - 1]; }

export const SKILLS = [
  { id: 'clutch', kind: 'bat', name: 'ここいちばん', desc: 'チャンス（2るい・3るいにランナー）で ミートとパワーが すこし上がる' },
  { id: 'stubborn', kind: 'bat', name: 'しぶとい', desc: '2ストライクから ミートが上がる' },
  { id: 'firstpitch', kind: 'bat', name: 'はつだま', desc: '1きゅうめを うつと つよい' },
  { id: 'slugger', kind: 'bat', name: 'いっぱつや', desc: '「つよく」で ふると もっと とぶ' },
  { id: 'dash', kind: 'bat', name: 'かけあし', desc: 'つぎの るいを ねらうのが うまい' },
  { id: 'wall', kind: 'bat', name: 'てっぺき', desc: 'ボールを とりそこなわない' },
  { id: 'laser', kind: 'bat', name: 'レーザー', desc: 'なげる ボールが はやい' },
  { id: 'guts', kind: 'bat', name: 'ど根性', desc: 'ケガを しにくい' },
  { id: 'iron', kind: 'pit', name: 'ねばりの腕', desc: 'つかれにくい' },
  { id: 'pinch', kind: 'pit', name: 'ピンチにつよい', desc: 'チャンスを むかえても コントロールと きゅうそくが 上がる' },
  { id: 'sharp', kind: 'pit', name: 'きれあじ', desc: 'へんかきゅうが よく まがる' },
  { id: 'rising', kind: 'pit', name: 'ぐんぐん', desc: 'ストレートが うちにくい' },
  { id: 'precise', kind: 'pit', name: 'せいみつ', desc: 'コントロールが よい' },
  { id: 'starter', kind: 'pit', name: 'たちあがり', desc: '1かいめは とくに いい ボールが なげられる' },
  { id: 'calm', kind: 'pit', name: 'おちつき', desc: 'ボールが つづいても あわてない' },
  { id: 'tough', kind: 'pit', name: 'タフ', desc: 'ケガを しにくい' },
];
export const skill = (id) => SKILLS.find(s => s.id === id);
export const has = (p, id) => !!(p && p.skills && p.skills.includes(id));

export const PITCH_NAMES = { straight: 'ストレート', slider: 'スライダー', curve: 'カーブ', fork: 'フォーク', sinker: 'シンカー', shoot: 'シュート', change: 'チェンジアップ' };
export const POS_NAMES = { C: 'キャッチャー', '1B': 'ファースト', '2B': 'セカンド', '3B': 'サード', SS: 'ショート', LF: 'レフト', CF: 'センター', RF: 'ライト', P: 'ピッチャー' };
export const POS_SHORT = { C: '捕', '1B': '一', '2B': '二', '3B': '三', SS: '遊', LF: '左', CF: '中', RF: '右', P: '投' };

// 選手の型の よびかた（名簿・紹介カード）
export const TYPE_JP = {
  power: 'ちから じまん', meet: 'あてる めいじん', speed: 'しゅんそく', field: 'まもりの めいじん', balance: 'バランス',
  fast: 'そっきゅう', tech: 'わざし', stamina: 'スタミナ',
};

// 球場の形（上から見た平面・m）：本塁 (0,0)、+y がセンター、+x が一塁側
export const BASE_POS = [{ x: 0, y: 0 }, { x: 19.4, y: 19.4 }, { x: 0, y: 38.8 }, { x: -19.4, y: 19.4 }];
export const BASE_DIST = 27.43;
export const MOUND = { x: 0, y: 18.44 };
export const FENCE_H = 3.0;
export function fenceDist(sprayDeg) { const a = Math.min(45, Math.abs(sprayDeg)) * Math.PI / 180; return 95 + 23 * Math.cos(2 * a); }
export const sprayOf = (x, y) => Math.atan2(x, y) * 180 / Math.PI;
export const isFairAngle = (sprayDeg) => Math.abs(sprayDeg) <= 45;
export const isFair = (x, y) => y >= 0 && Math.abs(x) <= y + 1e-9;
// 守備位置（ふつうの守り）
export const POS = {
  P: { x: 0, y: 18.4 }, C: { x: 0, y: -1.3 }, '1B': { x: 17.0, y: 25.5 }, '2B': { x: 9.0, y: 37.5 }, SS: { x: -9.5, y: 37.0 },
  '3B': { x: -17.0, y: 25.0 }, LF: { x: -29, y: 74 }, CF: { x: 0, y: 86 }, RF: { x: 29, y: 74 },
};
export const POS_ORDER = ['P', 'C', '1B', '2B', '3B', 'SS', 'LF', 'CF', 'RF'];

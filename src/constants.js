// 展廳與中庭的尺寸（公尺）。x：左負右正；z：入口 ZF 往深處 ZB 遞減；y：高度。
// 方位：左牆（-X）朝南，所以 +Z 是東、-Z 是西。太陽從左邊（南方）照進展廳。

// 主廳：寬 W、牆高 H、拱頂高 RISE、入口牆 ZF、拱門牆 ZB、視線高度 EYE
export const W = 8, H = 6.4, RISE = 2.3, ZF = 20, ZB = -22, EYE = 1.65;
// 拱門半寬 AR、拱腳高 ASP；後殿寬 AW、深 AD、高 AH
export const AR = 1.9, ASP = 3.7, AW = 6.2, AD = 8.5, AH = 7.4;
// 左牆（向陽面）上通往中庭的拱形開口與兩扇落地窗；WALL_T 是左牆厚度
export const DOORZ = -12, DOORHW = 1.2, DOORSP = 2.7, WINZ = [8, -4], WALL_T = 0.85;
// 落地窗：底部高度、高度、半寬
export const WIN_Y0 = 1.25, WIN_H = 4.5, WIN_HW = 1.15;

// 碰撞半徑
export const R_PLAYER = 0.45;

// 中庭（迴廊環繞的雕塑庭院），貼著左牆外側展開：深 COURT_D（往 -X）、長 COURT_L（沿 z，以 DOORZ 為中心）
export const COURT_D = 14, COURT_L = 14;
export const COURT = (() => {
  const xMax = -W / 2 - WALL_T, xMin = xMax - COURT_D, zMin = DOORZ - COURT_L / 2, zMax = DOORZ + COURT_L / 2;
  const walk = 2.6; // 迴廊寬度
  return {
    xMin, xMax, zMin, zMax, walk,
    // 中央露天庭院（迴廊內緣，柱子立在這條線上）
    aXMin: xMin + walk, aXMax: xMax - walk, aZMin: zMin + walk, aZMax: zMax - walk,
    cx: (xMin + xMax) / 2, cz: DOORZ
  };
})();
export const PEDESTAL_TOP = 1.2;   // 台座頂面高度
export const PEDESTAL_R = 0.6;     // 台座碰撞半徑

// 作品位置。順序就是資料庫的 slot 編號（0 起算）。
// painting：L 左牆、R 右牆、E 後殿端牆；sculpture：中庭台座（x, z），front 是作品正面朝向。
const P = (wall, z) => Object.freeze({ type: 'painting', wall, z });
const S = (x, z, fx, fz) => Object.freeze({ type: 'sculpture', x, z, front: Object.freeze([fx, fz]) });
const C = COURT;
export const SLOTS = Object.freeze([
  P('L', 16), P('L', 12), P('R', 12), P('R', 8), P('L', 4), P('L', 0),
  P('R', 0), P('R', -4), P('L', -8), P('R', -12), P('R', -16), P('E', ZB - AD),
  // 12：主雕塑，正對拱門，從展廳裡就看得到
  S(C.aXMax - 1.6, DOORZ, 1, 0),
  // 13–16：中庭四個象限，面向從拱門延伸出來的步道（兩兩隔著步道相望）
  S(C.cx + 2.6, DOORZ + 2.6, 0, -1), S(C.cx - 2.6, DOORZ + 2.6, 0, -1),
  S(C.cx - 2.6, DOORZ - 2.6, 0, 1), S(C.cx + 2.6, DOORZ - 2.6, 0, 1)
]);
export const N = SLOTS.length;
export const isSculpture = i => SLOTS[i] && SLOTS[i].type === 'sculpture';

// 導覽順序：先看拱門前的畫，走出拱門逛中庭，回到展廳看完剩下的畫與後殿
export const TOUR = Object.freeze([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 'out', 12, 13, 14, 15, 16, 'in', 10, 11]);

// 中庭裡的障礙物：中央水池（AABB）、迴廊柱（AABB）、台座（圓形）
export const COLUMNS = (() => {
  const out = [], xs = [C.aXMin, C.aXMax], zs = [C.aZMin, C.aZMax], n = 3; // 每邊 3 個開間，中間那格正對拱門
  for (let k = 0; k <= n; k++) {
    const t = k / n, x = C.aXMin + (C.aXMax - C.aXMin) * t, z = C.aZMin + (C.aZMax - C.aZMin) * t;
    zs.forEach(zz => out.push([x, zz]));
    if (k > 0 && k < n) xs.forEach(xx => out.push([xx, z]));
  }
  return Object.freeze(out);
})();
export const BASIN = Object.freeze({ cx: C.cx, cz: DOORZ, half: 1.35 });
export const OBSTACLES = Object.freeze([
  { type: 'aabb', minX: BASIN.cx - BASIN.half, maxX: BASIN.cx + BASIN.half, minZ: BASIN.cz - BASIN.half, maxZ: BASIN.cz + BASIN.half },
  ...COLUMNS.map(([x, z]) => ({ type: 'aabb', minX: x - 0.3, maxX: x + 0.3, minZ: z - 0.3, maxZ: z + 0.3 })),
  ...SLOTS.filter(s => s.type === 'sculpture').map(s => ({ type: 'circle', cx: s.x, cz: s.z, radius: PEDESTAL_R }))
].map(Object.freeze));

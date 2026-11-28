// 展廳尺寸與畫框位置（公尺）。x：左負右正；z：入口 ZF 往深處 ZB 遞減。
// 主廳：寬 W、牆高 H、拱頂高 RISE、入口牆 ZF、拱門牆 ZB、視線高度 EYE
export const W = 8, H = 6.4, RISE = 2.3, ZF = 20, ZB = -22, EYE = 1.65;
// 拱門半寬 AR、拱腳高 ASP；後殿寬 AW、深 AD、高 AH
export const AR = 1.9, ASP = 3.7, AW = 6.2, AD = 8.5, AH = 7.4;
// 左牆（向陽面）上通往戶外的拱形開口與兩扇落地窗
export const DOORZ = -12, DOORHW = 1.2, DOORSP = 2.7, WINZ = [8, -4];

// 畫框：L 左牆、R 右牆、E 後殿端牆。順序就是導覽順序，也是資料庫的 slot 編號（0 起算）。
export const SLOTS = Object.freeze([
  { wall: 'L', z: 16 }, { wall: 'L', z: 12 }, { wall: 'R', z: 12 }, { wall: 'R', z: 8 },
  { wall: 'L', z: 4 },  { wall: 'L', z: 0 },  { wall: 'R', z: 0 },  { wall: 'R', z: -4 },
  { wall: 'L', z: -8 }, { wall: 'R', z: -12 }, { wall: 'R', z: -16 }, { wall: 'E', z: ZB - AD }
].map(Object.freeze));
export const N = SLOTS.length;

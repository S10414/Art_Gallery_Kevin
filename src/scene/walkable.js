// 自由走動時可以站的位置：主廳、走進左牆開口的門檻、拱門、後殿。純函式，不依賴場景狀態。
import { W, ZF, ZB, AR, AW, AD, DOORZ, DOORHW } from '../constants.js';

export function walkable(x, z) {
  const ax = Math.abs(x);
  if (z >= ZB + 0.8) {
    if (Math.abs(z - DOORZ) <= DOORHW - 0.45) return x >= -W / 2 - 0.25 && x <= W / 2 - 0.75; // 可以走進門洞
    return ax <= W / 2 - 0.75 && z <= ZF - 0.8;
  }
  if (z >= ZB - 0.8) return ax <= AR - 0.6;       // 拱門
  return ax <= AW / 2 - 0.75 && z >= ZB - AD + 0.9; // 後殿
}

// 可行走範圍 = 室內（主廳＋拱門＋後殿）∪ 左牆門洞 ∪ 中庭，減掉障礙物。
// 移動時先試 X 軸、再試 Z 軸（撞牆時沿牆滑動），最後把人從圓形台座沿徑向推開（繞著台座滑過去）。
import { W, ZF, ZB, AR, AW, AD, DOORZ, DOORHW, WALL_T, R_PLAYER, COURT, OBSTACLES } from '../constants.js';

const r = R_PLAYER;

function inIndoor(x, z) {
  const ax = Math.abs(x);
  if (z >= ZB + 0.8) return ax <= W / 2 - 0.75 && z <= ZF - 0.8;   // 主廳
  if (z >= ZB - 0.8) return ax <= AR - 0.6;                          // 往後殿的拱門
  return ax <= AW / 2 - 0.75 && z >= ZB - AD + 0.9;                  // 後殿
}
// 門洞：穿過牆厚，兩端各多伸一點，和室內、中庭的範圍接起來
function inDoorway(x, z) {
  return x >= -W / 2 - WALL_T - r - 0.05 && x <= -W / 2 + 0.8 && Math.abs(z - DOORZ) <= DOORHW - r;
}
function inCourtyard(x, z) {
  return x >= COURT.xMin + r && x <= COURT.xMax - r && z >= COURT.zMin + r && z <= COURT.zMax - r;
}
function hitsObstacle(x, z, ignoreCircles) {
  for (const o of OBSTACLES) {
    if (o.type === 'aabb') {
      if (x > o.minX - r && x < o.maxX + r && z > o.minZ - r && z < o.maxZ + r) return true;
    } else if (!ignoreCircles) {
      const dx = x - o.cx, dz = z - o.cz;
      if (dx * dx + dz * dz < (o.radius + r) ** 2) return true;
    }
  }
  return false;
}

export function walkable(x, z, { ignoreCircles = false } = {}) {
  if (!(inIndoor(x, z) || inDoorway(x, z) || inCourtyard(x, z))) return false;
  return !hitsObstacle(x, z, ignoreCircles);
}
export const isOutdoor = x => x < -W / 2 - WALL_T * 0.5;

// 從 (x, z) 想移動到 (nx, nz)，回傳實際能到的位置
export function resolveMove(x, z, nx, nz) {
  const ok = (a, b) => walkable(a, b, { ignoreCircles: true });
  let rx = ok(nx, z) ? nx : x;
  let rz = ok(rx, nz) ? nz : z;
  for (const o of OBSTACLES) {
    if (o.type !== 'circle') continue;
    const dx = rx - o.cx, dz = rz - o.cz, d = Math.hypot(dx, dz), R = o.radius + r + 1e-4;
    if (d < R && d > 1e-5) { rx = o.cx + dx / d * R; rz = o.cz + dz / d * R; }
  }
  return walkable(rx, rz) ? [rx, rz] : [x, z];
}

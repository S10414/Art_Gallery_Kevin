// CourtyardBuilder：左牆外側的古典迴廊中庭，全部用程式產生的幾何與 Canvas 貼圖，不載入外部模型。
//   - 展廳外立面（拱門與窗的開口穿過整個牆厚）、筒形屋頂、後殿外殼
//   - 四面有頂的迴廊：柱列、額枋、屋頂板，外圍是圍牆（擋住空白的地平線，也自然圈住可走範圍）
//   - 地面分區：迴廊鋪米色洞石板，中央庭院鋪碎石、十字步道與四塊草地
//   - 中央水池、五座雕塑台座（主雕塑正對拱門，從展廳裡就看得到）
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { W, H, RISE, ZF, ZB, AW, AD, AH, DOORZ, DOORHW, DOORSP, WINZ, WALL_T, WIN_Y0, WIN_H, WIN_HW,
  COURT, COLUMNS, BASIN, SLOTS, PEDESTAL_TOP } from '../constants.js';
import { tex, lin, mulberry } from './textures.js';

const C = COURT, FX = -W / 2 - WALL_T; // 外立面所在的 x

function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function repeatTex(c, ru, rv) { const t = tex(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(ru, rv); return t; }

/* ---------- 程式貼圖 ---------- */
// 洞石板：每片色調略有不同、細小的孔洞與紋理、淺色灰縫。一張貼圖代表 2.4 m × 2.4 m（4 × 2 片）
function travertineCanvas(joints = true) {
  const c = canvas(512, 512), g = c.getContext('2d'), r = mulberry(31);
  g.fillStyle = joints ? '#b9ad95' : '#d6cab2'; g.fillRect(0, 0, 512, 512);
  if (joints) for (let row = 0; row < 2; row++) for (let col = 0; col < 4; col++) {
    const off = row % 2 ? 64 : 0, x = col * 128 + off, y = row * 256;
    for (const dx of [0, -512]) {
      const l = 80 + r() * 6;
      g.fillStyle = 'hsl(' + (38 + r() * 6) + ',' + (24 + r() * 8) + '%,' + l + '%)';
      g.fillRect(x + dx + 2, y + 2, 124, 252);
    }
  }
  for (let k = 0; k < 2600; k++) { // 洞石的水平紋理
    g.fillStyle = 'rgba(' + (r() > 0.5 ? '255,250,238' : '120,100,70') + ',' + (0.04 + r() * 0.06) + ')';
    g.fillRect(r() * 512, r() * 512, 6 + r() * 40, 1 + (r() > 0.85 ? 1 : 0));
  }
  for (let k = 0; k < 320; k++) { // 孔洞
    g.fillStyle = 'rgba(110,92,64,' + (0.18 + r() * 0.25) + ')';
    g.beginPath(); g.ellipse(r() * 512, r() * 512, 1 + r() * 4, 0.6 + r() * 1.2, 0, 0, 7); g.fill();
  }
  return c;
}
// 碎石：密集的小石子。一張貼圖代表 1.5 m × 1.5 m
function gravelCanvas() {
  const c = canvas(512, 512), g = c.getContext('2d'), r = mulberry(47);
  g.fillStyle = '#b8ab92'; g.fillRect(0, 0, 512, 512);
  for (let k = 0; k < 9000; k++) {
    const l = 55 + r() * 35;
    g.fillStyle = 'hsl(' + (30 + r() * 20) + ',' + (8 + r() * 14) + '%,' + l + '%)';
    g.beginPath(); g.ellipse(r() * 512, r() * 512, 1.5 + r() * 3.2, 1.2 + r() * 2.4, r() * 3, 0, 7); g.fill();
  }
  for (let k = 0; k < 2500; k++) { g.fillStyle = 'rgba(40,30,20,' + r() * 0.25 + ')'; g.fillRect(r() * 512, r() * 512, 1.5, 1.5); }
  return c;
}
// 草地：一張貼圖代表 2 m × 2 m
function lawnCanvas() {
  const c = canvas(256, 256), g = c.getContext('2d'), r = mulberry(53);
  g.fillStyle = '#5f7f3a'; g.fillRect(0, 0, 256, 256);
  for (let k = 0; k < 6000; k++) {
    g.strokeStyle = 'hsl(' + (78 + r() * 24) + ',' + (30 + r() * 25) + '%,' + (22 + r() * 22) + '%)';
    g.lineWidth = 1; const x = r() * 256, y = r() * 256;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 3, y - 3 - r() * 5); g.stroke();
  }
  return c;
}
// 灰泥牆面：帶一點斑駁的暖白色。一張貼圖代表 3 m × 3 m
function plasterCanvas() {
  const c = canvas(256, 256), g = c.getContext('2d'), r = mulberry(61);
  g.fillStyle = '#efe8dc'; g.fillRect(0, 0, 256, 256);
  for (let k = 0; k < 70; k++) {
    const x = r() * 256, y = r() * 256, rad = 20 + r() * 60, gr = g.createRadialGradient(x, y, 0, x, y, rad);
    gr.addColorStop(0, r() > 0.5 ? 'rgba(255,252,244,.22)' : 'rgba(214,202,182,.07)'); gr.addColorStop(1, 'rgba(239,232,220,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  }
  return c;
}
// 鉛灰色屋頂，直立接縫
function roofCanvas() {
  const c = canvas(256, 256), g = c.getContext('2d'), r = mulberry(67);
  g.fillStyle = '#8c9195'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 8; i++) { g.fillStyle = 'rgba(255,255,255,' + (0.03 + r() * 0.05) + ')'; g.fillRect(i * 32 + 2, 0, 28, 256); g.fillStyle = 'rgba(40,44,48,.55)'; g.fillRect(i * 32, 0, 2, 256); }
  return c;
}

export function buildCourtyard(scene, { windowMaterial } = {}) {
  const root = new THREE.Group(); root.name = 'courtyard';
  const r = mulberry(71);

  const plaster = new THREE.MeshLambertMaterial({ map: repeatTex(plasterCanvas(), 1, 1) });
  const stone = new THREE.MeshLambertMaterial({ map: repeatTex(travertineCanvas(), 1, 1) });
  const trimStone = new THREE.MeshLambertMaterial({ color: lin(0xeee6d6) });
  const shadeStone = new THREE.MeshLambertMaterial({ color: lin(0xd2c7b2) });
  const roofM = new THREE.MeshLambertMaterial({ map: repeatTex(roofCanvas(), 1, 1), side: THREE.DoubleSide });

  // 同材質的靜態零件合併成一個 mesh，減少 draw call
  const parts = new Map();
  function add(material, geo, x, y, z, ry = 0, { cast = true, receive = true } = {}) {
    const m = new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z);
    geo.applyMatrix4(m);
    const key = material.uuid + (cast ? 'c' : '') + (receive ? 'r' : '');
    if (!parts.has(key)) parts.set(key, { material, cast, receive, geos: [] });
    parts.get(key).geos.push(geo);
  }
  // 依世界座標貼 UV，讓地面、牆面的貼圖比例一致（每 size 公尺重複一次）
  function worldUV(geo, size, axes) {
    const pos = geo.attributes.position, uv = new Float32Array(pos.count * 2);
    for (let i = 0; i < pos.count; i++) { uv[i * 2] = pos.getComponent(i, axes[0]) / size; uv[i * 2 + 1] = pos.getComponent(i, axes[1]) / size; }
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return geo;
  }
  function boxW(material, w, h, d, x, y, z, opts) { add(material, new THREE.BoxGeometry(w, h, d), x, y, z, 0, opts); }
  function ground(material, size, x0, x1, z0, z1, y) {
    const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0); g.rotateX(-Math.PI / 2); g.translate((x0 + x1) / 2, y, (z0 + z1) / 2);
    add(material, worldUV(g, size, [0, 2]), 0, 0, 0, 0, { cast: false });
  }

  /* ---------- 展廳外立面：拱門開口穿過整個牆厚，窗戶在外側也看得到 ---------- */
  const fs = new THREE.Shape();
  fs.moveTo(ZB, 0); fs.lineTo(ZF, 0); fs.lineTo(ZF, H); fs.lineTo(ZB, H); fs.lineTo(ZB, 0);
  const hole = new THREE.Path();
  hole.moveTo(DOORZ - DOORHW, 0); hole.lineTo(DOORZ - DOORHW, DOORSP); hole.absarc(DOORZ, DOORSP, DOORHW, Math.PI, 0, true); hole.lineTo(DOORZ + DOORHW, 0); hole.lineTo(DOORZ - DOORHW, 0);
  fs.holes.push(hole);
  const facade = worldUV(new THREE.ShapeGeometry(fs, 32), 3, [0, 1]); // UV：u = z、v = y
  facade.rotateY(-Math.PI / 2); // 面朝 -X（朝南）
  add(plaster, facade, FX, 0, 0);
  // 拱門外框、勒腳、簷口
  const ring = new THREE.Shape(), rg = 0.32;
  ring.moveTo(DOORZ - DOORHW - rg, 0); ring.lineTo(DOORZ - DOORHW - rg, DOORSP); ring.absarc(DOORZ, DOORSP, DOORHW + rg, Math.PI, 0, true); ring.lineTo(DOORZ + DOORHW + rg, 0);
  ring.lineTo(DOORZ + DOORHW, 0); ring.lineTo(DOORZ + DOORHW, DOORSP); ring.absarc(DOORZ, DOORSP, DOORHW, 0, Math.PI, false); ring.lineTo(DOORZ - DOORHW, 0); ring.lineTo(DOORZ - DOORHW - rg, 0);
  const ringG = new THREE.ExtrudeGeometry(ring, { depth: 0.12, bevelEnabled: false, curveSegments: 28 }); ringG.rotateY(-Math.PI / 2);
  add(trimStone, ringG, FX, 0, 0);
  boxW(shadeStone, 0.08, 0.55, DOORZ - DOORHW - rg - ZB, FX - 0.04, 0.275, (ZB + DOORZ - DOORHW - rg) / 2);
  boxW(shadeStone, 0.08, 0.55, ZF - (DOORZ + DOORHW + rg), FX - 0.04, 0.275, (ZF + DOORZ + DOORHW + rg) / 2);
  boxW(trimStone, 0.3, 0.22, ZF - ZB + 0.6, FX - 0.15, H - 0.11, (ZF + ZB) / 2);
  boxW(trimStone, 0.42, 0.16, ZF - ZB + 0.8, FX - 0.21, H + 0.08, (ZF + ZB) / 2);
  // 窗戶外側：同樣的窗格玻璃
  if (windowMaterial) WINZ.forEach(wz => {
    const g = new THREE.PlaneGeometry(WIN_HW * 2, WIN_H); g.rotateY(-Math.PI / 2); g.translate(FX - 0.015, WIN_Y0 + WIN_H / 2, wz);
    const m = new THREE.Mesh(g, windowMaterial); root.add(m);
    boxW(trimStone, 0.16, 0.12, WIN_HW * 2 + 0.3, FX - 0.08, WIN_Y0 - 0.06, wz);
  });

  /* ---------- 展廳屋頂、山牆與後殿外殼（從中庭越過圍牆看得到） ---------- */
  const RX = W / 2 + WALL_T + 0.05, RR = RISE + 0.55;
  const roofG = new THREE.CylinderGeometry(1, 1, ZF - ZB + 0.6, 40, 1, true, -Math.PI / 2, Math.PI);
  roofG.rotateX(-Math.PI / 2); roofG.scale(RX, RR, 1);
  const ru = roofG.attributes.uv; for (let i = 0; i < ru.count; i++) ru.setXY(i, ru.getX(i) * 6, ru.getY(i) * 12);
  add(roofM, roofG, 0, H + 0.16, (ZF + ZB) / 2, 0, { cast: false });
  const glass = new THREE.MeshLambertMaterial({ color: lin(0xcfd8de), emissive: lin(0x30363a) });
  const sk = new THREE.CylinderGeometry(1, 1, ZF - ZB - 2, 12, 1, true, -0.55, 1.1); sk.rotateX(-Math.PI / 2); sk.scale(RX + 0.02, RR + 0.02, 1);
  add(glass, sk, 0, H + 0.16, (ZF + ZB) / 2, 0, { cast: false });
  // 山牆（屋頂兩端的半橢圓牆面），單面朝外：從室內與後殿裡看不到
  [[ZB - 0.3, 0], [ZF + 0.3, Math.PI]].forEach(([z, ry]) => {
    const gs = new THREE.Shape(); gs.moveTo(-RX, 0); gs.lineTo(RX, 0); gs.absellipse(0, 0, RX, RR, 0, Math.PI, false, 0); gs.lineTo(-RX, 0);
    const gg = worldUV(new THREE.ShapeGeometry(gs, 32), 3, [0, 1]); gg.rotateY(ry); gg.translate(0, H + 0.16, z); add(plaster, gg, 0, 0, 0, 0, { cast: false });
  });
  boxW(plaster, AW + 1, AH + 0.3, AD + 0.5, 0, (AH + 0.3) / 2, ZB - AD / 2 - 0.25, { cast: false }); // 後殿外殼
  boxW(roofM, AW + 1.3, 0.25, AD + 0.8, 0, AH + 0.42, ZB - AD / 2 - 0.25, { cast: false });

  /* ---------- 圍牆：南（-X）、西（-Z）、東（+Z） ---------- */
  const WALL_H = 5.4, wt = 0.5;
  const wallBox = (w, d, x, z) => { const g = new THREE.BoxGeometry(w, WALL_H, d); g.translate(x, WALL_H / 2, z); add(plaster, worldUV(g, 3, [Math.abs(w) > Math.abs(d) ? 0 : 2, 1]), 0, 0, 0); };
  wallBox(wt, C.zMax - C.zMin + wt * 2, C.xMin - wt / 2, (C.zMin + C.zMax) / 2);
  wallBox(C.xMax - C.xMin + wt, wt, (C.xMin - wt + C.xMax) / 2, C.zMin - wt / 2);
  wallBox(C.xMax - C.xMin + wt, wt, (C.xMin - wt + C.xMax) / 2, C.zMax + wt / 2);
  // 圍牆頂的壓頂石與內側勒腳
  boxW(trimStone, wt + 0.2, 0.18, C.zMax - C.zMin + wt * 2 + 0.2, C.xMin - wt / 2, WALL_H + 0.09, (C.zMin + C.zMax) / 2);
  [C.zMin - wt / 2, C.zMax + wt / 2].forEach(z => boxW(trimStone, C.xMax - C.xMin + wt + 0.2, 0.18, wt + 0.2, (C.xMin - wt + C.xMax) / 2, WALL_H + 0.09, z));
  boxW(shadeStone, 0.06, 0.5, C.zMax - C.zMin, C.xMin + 0.03, 0.25, (C.zMin + C.zMax) / 2);
  [C.zMin + 0.03, C.zMax - 0.03].forEach(z => boxW(shadeStone, C.xMax - C.xMin, 0.5, 0.06, (C.xMin + C.xMax) / 2, 0.25, z));
  // 圍牆內側的淺壁柱，每個開間一根，和迴廊柱對齊
  COLUMNS.forEach(([x, z]) => {
    if (z === C.aZMin) boxW(trimStone, 0.5, 4.3, 0.12, x, 2.15, C.zMin + 0.06);
    if (z === C.aZMax) boxW(trimStone, 0.5, 4.3, 0.12, x, 2.15, C.zMax - 0.06);
    if (x === C.aXMin) boxW(trimStone, 0.12, 4.3, 0.5, C.xMin + 0.06, 2.15, z);
  });

  /* ---------- 迴廊：柱子、額枋、屋頂板 ---------- */
  const COL_TOP = 3.8, ENT_H = 0.55, ROOF_Y = COL_TOP + ENT_H;
  COLUMNS.forEach(([x, z]) => {
    boxW(trimStone, 0.56, 0.24, 0.56, x, 0.12, z);
    const shaft = new THREE.CylinderGeometry(0.17, 0.2, COL_TOP - 0.24 - 0.32, 18); add(trimStone, shaft, x, 0.24 + (COL_TOP - 0.56) / 2, z);
    const ech = new THREE.CylinderGeometry(0.27, 0.18, 0.18, 18); add(trimStone, ech, x, COL_TOP - 0.23, z);
    boxW(trimStone, 0.6, 0.14, 0.6, x, COL_TOP - 0.07, z);
  });
  // 額枋（架在柱頭上的橫樑）＋ 簷口
  const ax0 = C.aXMin, ax1 = C.aXMax, az0 = C.aZMin, az1 = C.aZMax;
  [[ax0, (az0 + az1) / 2, 0.5, az1 - az0 + 0.5], [ax1, (az0 + az1) / 2, 0.5, az1 - az0 + 0.5], [(ax0 + ax1) / 2, az0, ax1 - ax0 + 0.5, 0.5], [(ax0 + ax1) / 2, az1, ax1 - ax0 + 0.5, 0.5]]
    .forEach(([x, z, w, d]) => { boxW(trimStone, w, ENT_H, d, x, COL_TOP + ENT_H / 2, z); boxW(trimStone, w + 0.2, 0.12, d + 0.2, x, ROOF_Y + 0.06, z); });
  // 屋頂板（迴廊頂），下方是淺色天花
  const slab = (x0, x1, z0, z1) => boxW(trimStone, x1 - x0, 0.22, z1 - z0, (x0 + x1) / 2, ROOF_Y + 0.11, (z0 + z1) / 2);
  slab(C.xMin, ax0 - 0.25, C.zMin, C.zMax);              // 南側
  slab(ax1 + 0.25, C.xMax, C.zMin, C.zMax);              // 靠展廳那側
  slab(ax0 - 0.25, ax1 + 0.25, C.zMin, az0 - 0.25);      // 西側
  slab(ax0 - 0.25, ax1 + 0.25, az1 + 0.25, C.zMax);      // 東側

  /* ---------- 地面 ---------- */
  const gravel = new THREE.MeshLambertMaterial({ map: repeatTex(gravelCanvas(), 1, 1) });
  const lawn = new THREE.MeshLambertMaterial({ map: repeatTex(lawnCanvas(), 1, 1) });
  ground(stone, 2.4, C.xMin, C.xMax, C.zMin, C.zMax, 0.002);                     // 迴廊洞石板
  ground(stone, 2.4, -W / 2 - WALL_T, -W / 2, DOORZ - DOORHW, DOORZ + DOORHW, 0.004); // 門洞
  ground(gravel, 1.5, ax0, ax1, az0, az1, 0.012);                                 // 中央碎石
  const PW = 0.8; // 十字步道半寬
  ground(stone, 2.4, ax0, ax1, DOORZ - PW, DOORZ + PW, 0.02);
  ground(stone, 2.4, C.cx - PW, C.cx + PW, az0, az1, 0.021);
  // 柱子所在的台基
  [[ax0, (az0 + az1) / 2, 0.7, az1 - az0 + 0.7], [ax1, (az0 + az1) / 2, 0.7, az1 - az0 + 0.7], [(ax0 + ax1) / 2, az0, ax1 - ax0 + 0.7, 0.7], [(ax0 + ax1) / 2, az1, ax1 - ax0 + 0.7, 0.7]]
    .forEach(([x, z, w, d]) => boxW(trimStone, w, 0.1, d, x, 0.05, z, { cast: false }));
  // 四塊草地，石砌邊框
  const m = 0.55;
  [[ax0 + m, C.cx - PW - 0.15, az0 + m, DOORZ - PW - 0.15], [C.cx + PW + 0.15, ax1 - m, az0 + m, DOORZ - PW - 0.15],
   [ax0 + m, C.cx - PW - 0.15, DOORZ + PW + 0.15, az1 - m], [C.cx + PW + 0.15, ax1 - m, DOORZ + PW + 0.15, az1 - m]].forEach(([x0, x1, z0, z1]) => {
    const g = new THREE.BoxGeometry(x1 - x0, 0.08, z1 - z0); g.translate((x0 + x1) / 2, 0.04, (z0 + z1) / 2);
    add(lawn, worldUV(g, 2, [0, 2]), 0, 0, 0, 0, { cast: false });
    boxW(trimStone, x1 - x0 + 0.16, 0.1, 0.08, (x0 + x1) / 2, 0.05, z0 - 0.04, { cast: false }); boxW(trimStone, x1 - x0 + 0.16, 0.1, 0.08, (x0 + x1) / 2, 0.05, z1 + 0.04, { cast: false });
    boxW(trimStone, 0.08, 0.1, z1 - z0, x0 - 0.04, 0.05, (z0 + z1) / 2, { cast: false }); boxW(trimStone, 0.08, 0.1, z1 - z0, x1 + 0.04, 0.05, (z0 + z1) / 2, { cast: false });
  });

  /* ---------- 中央水池 ---------- */
  const bh = BASIN.half, rimH = 0.5, rimW = 0.3;
  [[0, bh - rimW / 2, bh * 2, rimW], [0, -bh + rimW / 2, bh * 2, rimW], [bh - rimW / 2, 0, rimW, bh * 2 - rimW * 2], [-bh + rimW / 2, 0, rimW, bh * 2 - rimW * 2]]
    .forEach(([dx, dz, w, d]) => { boxW(trimStone, w, rimH, d, BASIN.cx + dx, rimH / 2, BASIN.cz + dz); boxW(trimStone, w + 0.08, 0.07, d + 0.08, BASIN.cx + dx, rimH + 0.035, BASIN.cz + dz); });
  const water = new THREE.Mesh(new THREE.PlaneGeometry(bh * 2 - rimW * 2, bh * 2 - rimW * 2),
    new THREE.MeshStandardMaterial({ color: lin(0x2f4f4c), roughness: 0.06, metalness: 0.2 }));
  water.rotation.x = -Math.PI / 2; water.position.set(BASIN.cx, rimH - 0.08, BASIN.cz); water.receiveShadow = true; root.add(water);
  const fountain = new THREE.LatheGeometry([[0, 0], [0.22, 0], [0.16, 0.12], [0.11, 0.7], [0.1, 0.9], [0.5, 1.02], [0.52, 1.1], [0.08, 1.14], [0.06, 1.35], [0.12, 1.42], [0, 1.48]].map(([a, b]) => new THREE.Vector2(a, b)), 24);
  add(trimStone, fountain, BASIN.cx, rimH - 0.1, BASIN.cz);

  /* ---------- 雕塑台座 ---------- */
  const pedestalM = new THREE.MeshStandardMaterial({ map: repeatTex(travertineCanvas(false), 0.6, 0.6), roughness: 0.85, metalness: 0 });
  const pedestals = [];
  SLOTS.forEach((s, i) => {
    if (s.type !== 'sculpture') return;
    const g = new THREE.Group(); g.position.set(s.x, 0, s.z); g.rotation.y = Math.atan2(s.front[0], s.front[1]);
    [[0.92, 0.15, 0.075], [0.7, 0.92, 0.15 + 0.46], [0.86, 0.13, PEDESTAL_TOP - 0.065]].forEach(([w, h, y]) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), pedestalM); mesh.position.y = y; mesh.castShadow = mesh.receiveShadow = true; g.add(mesh);
    });
    root.add(g); pedestals[i] = g;
  });

  /* ---------- 合併並加進場景 ---------- */
  for (const { material, cast, receive, geos } of parts.values()) {
    const geo = mergeGeometries(geos.map(g => g.index ? g.toNonIndexed() : g).map(g => { if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); return g; }));
    const mesh = new THREE.Mesh(geo, material); mesh.castShadow = cast; mesh.receiveShadow = receive; root.add(mesh);
  }
  scene.add(root);
  // shadowBounds：要投影即時陰影的範圍（給 LightingRig 把陰影相機鎖在中庭）
  return { root, pedestals, shadowBounds: new THREE.Box3(new THREE.Vector3(C.xMin - 0.6, 0, C.zMin - 0.6), new THREE.Vector3(C.xMax + 0.2, WALL_H + 0.3, C.zMax + 0.6)) };
}

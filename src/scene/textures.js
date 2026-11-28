import * as THREE from 'three';

let maxAniso = 1;
export function setMaxAnisotropy(v) { maxAniso = v; }

// 圖片與 canvas（畫作、說明牌、地板）一律是 sRGB 紋理；少了這行畫作會泛白。
export function tex(src) {
  const t = new THREE.Texture(src);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = maxAniso;
  t.needsUpdate = true;
  return t;
}

// r128 沒有色彩管理，十六進位的材質／燈光顏色被當成線性值使用，展廳的色調是照那樣調的。
// lin() 保留同樣的線性值，讓升級後的展廳看起來和原本一致。
export function lin(hex) { return new THREE.Color().setHex(hex, THREE.LinearSRGBColorSpace); }

// 可重現的亂數（同一個種子每次產生同樣的木紋與示範畫）
export function mulberry(a) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

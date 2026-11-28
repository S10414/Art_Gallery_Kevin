// SculptureLoader：中庭台座上的雕塑。
//   - 每個台座一個掛點（frames[i]），介面和畫框一致：center / n / w / h / grp / 說明牌 / 可點擊的 proxy
//   - 沒有上傳時放程式生成的預設雕塑（大理石與青銅的幾何造型）
//   - .glb 載入：GLTFLoader + DRACOLoader + MeshoptDecoder（第一次需要時才下載）
//   - 自動縮放、置中、落座：最長邊縮到目標尺寸（預設 1.4 m），底部貼齊台座頂面
import * as THREE from 'three';
import { SLOTS, PEDESTAL_TOP } from '../constants.js';
import { tex, mulberry } from './textures.js';
import { frames, works, pickables } from './frames.js';

export const DEFAULT_SIZE = 1.4;            // 預設展示尺寸（最長邊，公尺）
export const MAX_TRIANGLES = 150000;
export const MAX_BYTES = 15 * 1024 * 1024;
const DRACO_FALLBACK = 'https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/libs/draco/gltf/';

/* ---------- 材質 ---------- */
function marbleCanvas(seed) {
  const c = document.createElement('canvas'); c.width = c.height = 512;
  const g = c.getContext('2d'), r = mulberry(seed);
  g.fillStyle = '#e4dfd7'; g.fillRect(0, 0, 512, 512);
  if ('filter' in g) g.filter = 'blur(1.2px)';
  for (let k = 0; k < 10; k++) { // 大理石紋：柔和彎曲的灰色細紋
    g.strokeStyle = 'rgba(128,124,132,' + (0.05 + r() * 0.1) + ')'; g.lineWidth = 0.8 + r() * 2.4;
    let x = r() * 512, y = r() * 512; g.beginPath(); g.moveTo(x, y);
    for (let s = 0; s < 6; s++) { const cx = x + (r() - 0.2) * 90, cy = y + (r() - 0.5) * 50; x += 40 + r() * 70; y += (r() - 0.5) * 60; g.quadraticCurveTo(cx, cy, x, y); }
    g.stroke();
  }
  g.filter = 'none';
  return c;
}
const marble = seed => new THREE.MeshStandardMaterial({ map: tex(marbleCanvas(seed)), color: 0xece9e4, roughness: 0.38, metalness: 0 });
const bronze = () => new THREE.MeshStandardMaterial({ color: 0x8f6038, roughness: 0.34, metalness: 1 });

/* ---------- 程式生成的預設雕塑 ---------- */
function fallbackSculpture(i) {
  const g = new THREE.Group(), k = SLOTS.findIndex(s => s.type === 'sculpture');
  const n = i - k;
  if (n === 0) { // 主雕塑：青銅三葉結
    g.add(new THREE.Mesh(new THREE.TorusKnotGeometry(0.42, 0.13, 200, 24, 2, 3), bronze()));
  } else if (n === 1) { // 大理石：無盡之柱般疊起的菱形體
    for (let j = 0; j < 4; j++) {
      const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), marble(80 + j)); m.scale.set(1, 1.15, 1); m.position.y = j * 0.62; m.rotation.y = Math.PI / 4; g.add(m);
    }
  } else if (n === 2) { // 大理石卵形
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.4, 48, 32), marble(91)); m.scale.set(0.78, 1.18, 0.78); g.add(m);
  } else if (n === 3) { // 青銅環，中間一顆球
    g.add(new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.09, 24, 72), bronze()));
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.17, 32, 24), bronze()); g.add(b);
  } else { // 大理石雙耳甕
    const pts = [[0, 0], [0.2, 0], [0.22, 0.05], [0.16, 0.1], [0.3, 0.4], [0.33, 0.6], [0.26, 0.85], [0.13, 1.0], [0.12, 1.14], [0.2, 1.2], [0.19, 1.24], [0, 1.24]];
    g.add(new THREE.Mesh(new THREE.LatheGeometry(pts.map(([a, b]) => new THREE.Vector2(a, b)), 48), marble(97)));
    [-1, 1].forEach(sd => { const h = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.025, 12, 24, Math.PI * 1.2), marble(99)); h.position.set(sd * 0.26, 0.98, 0); h.rotation.z = sd > 0 ? -0.6 : Math.PI + 0.6; g.add(h); });
  }
  return g;
}

/* ---------- 掛點 ---------- */
function glowTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 4, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,214,160,0.9)'); gr.addColorStop(0.35, 'rgba(255,200,140,0.35)'); gr.addColorStop(1, 'rgba(255,190,130,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128); return tex(c);
}

// pedestals：courtyard 建好的台座 Group（以 slot 編號索引）。回傳夜間台座光暈的 mesh 清單。
export function initSculptures(scene, pedestals, { defaultDesc }) {
  const glowTex = glowTexture(), uplights = [];
  SLOTS.forEach((def, i) => {
    if (def.type !== 'sculpture') return;
    const ped = pedestals[i];
    const n = new THREE.Vector3(def.front[0], 0, def.front[1]).normalize();
    const holder = new THREE.Group(); holder.position.set(def.x, PEDESTAL_TOP, def.z); holder.rotation.y = Math.atan2(n.x, n.z); scene.add(holder);
    const grp = new THREE.Group(); grp.rotation.y = holder.rotation.y; scene.add(grp);
    const proxy = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ visible: false }));
    proxy.userData.slot = i; holder.add(proxy);
    const pc = document.createElement('canvas'); pc.width = 512; pc.height = 320;
    const plac = new THREE.Mesh(new THREE.PlaneGeometry(0.44, 0.275), new THREE.MeshBasicMaterial({ map: tex(pc) }));
    plac.position.set(0, 0.68, 0.352); plac.userData.slot = i; ped.add(plac);
    const up = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.6), new THREE.MeshBasicMaterial({ map: glowTex, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    up.rotation.x = -Math.PI / 2; up.position.set(def.x, 0.035, def.z); up.visible = false; scene.add(up); uplights.push(up);
    frames[i] = { type: 'sculpture', wall: 'S', x: def.x, z: def.z, n, holder, grp, proxy, pc, plac, model: null, source: null, center: new THREE.Vector3(), cy: 0, w: 1, h: 1 };
    pickables.push(proxy, plac);
    works[i] = { title: '示範雕塑 ' + (i + 1), artist: '尚未命名', year: '', medium: '程式生成雕塑', desc: defaultDesc, img: null, mediaType: 'glb', yaw: 0, size: null };
    showFallback(i);
  });
  return { uplights };
}

// 把模型放上台座。source 是未縮放的原始模型（之後改尺寸或角度時重新計算）
function place(i, source, { size = DEFAULT_SIZE, yaw = 0 } = {}) {
  const s = frames[i];
  if (s.model) { s.holder.remove(s.model); }
  const model = source.clone();
  model.rotation.y += THREE.MathUtils.degToRad(yaw || 0);
  model.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(model), dim = box.getSize(new THREE.Vector3());
  const scale = (size || DEFAULT_SIZE) / Math.max(dim.x, dim.y, dim.z, 1e-6);
  model.scale.multiplyScalar(scale); model.updateMatrixWorld(true);
  box.setFromObject(model);
  const c = box.getCenter(new THREE.Vector3());
  model.position.x -= c.x; model.position.z -= c.z; model.position.y -= box.min.y; // 置中、底部貼齊台座頂面
  model.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  s.holder.add(model); s.model = model; s.source = source;
  box.setFromObject(model); box.getSize(dim);
  s.w = Math.max(dim.x, dim.z); s.h = dim.y;
  s.proxy.scale.set(Math.max(dim.x, 0.3), Math.max(dim.y, 0.3), Math.max(dim.z, 0.3)); s.proxy.position.y = dim.y / 2;
  s.center.set(s.x, PEDESTAL_TOP + dim.y / 2, s.z); s.cy = s.center.y;
  s.grp.position.copy(s.center);
  return dim;
}
export function showFallback(i) { place(i, fallbackSculpture(i), { size: DEFAULT_SIZE * 0.95 }); }
export function placeModel(i, source, opts) { return place(i, source, opts); }
// 只改尺寸／角度時，用原本載入的模型重新擺放
export function refit(i, opts) { const s = frames[i]; if (s && s.source) place(i, s.source, opts); }

/* ---------- .glb ---------- */
let loaderPromise = null;
function getLoader() {
  if (!loaderPromise) loaderPromise = Promise.all([
    import('three/addons/loaders/GLTFLoader.js'), import('three/addons/loaders/DRACOLoader.js'), import('three/addons/libs/meshopt_decoder.module.js')
  ]).then(([{ GLTFLoader }, { DRACOLoader }, { MeshoptDecoder }]) => {
    let path = DRACO_FALLBACK;
    try { path = import.meta.resolve('three/addons/libs/draco/gltf/'); } catch { /* 舊瀏覽器沒有 import.meta.resolve */ }
    const draco = new DRACOLoader().setDecoderPath(path);
    const loader = new GLTFLoader(); loader.setDRACOLoader(draco); loader.setMeshoptDecoder(MeshoptDecoder);
    return loader;
  });
  loaderPromise.catch(() => { loaderPromise = null; });
  return loaderPromise;
}
export async function loadGlb(url) { const gltf = await (await getLoader()).loadAsync(url); return gltf.scene; }
export async function parseGlb(arrayBuffer) { const gltf = await (await getLoader()).parseAsync(arrayBuffer, ''); return gltf.scene; }

export function countTriangles(root) {
  let n = 0;
  root.traverse(o => {
    if (!o.isMesh || !o.geometry) return;
    const g = o.geometry, tris = (g.index ? g.index.count : g.attributes.position.count) / 3;
    n += tris * (o.isInstancedMesh ? o.count : 1);
  });
  return Math.round(n);
}
// 上傳前檢查：回傳 { ok, triangles, bytes, message }
export async function inspectGlb(file) {
  const bytes = file.size;
  if (bytes > MAX_BYTES) return { ok: false, bytes, message: '檔案 ' + (bytes / 1048576).toFixed(1) + ' MB，超過 15 MB 上限。請先在建模軟體減面或用 Draco 壓縮。' };
  const model = await parseGlb(await file.arrayBuffer());
  const triangles = countTriangles(model);
  if (triangles > MAX_TRIANGLES) return { ok: false, bytes, triangles, model, message: '模型有 ' + (triangles / 10000).toFixed(1) + ' 萬個三角面，超過 15 萬上限，手機會跑不動。請先減面再上傳。' };
  return { ok: true, bytes, triangles, model };
}

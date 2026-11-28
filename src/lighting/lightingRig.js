// LightingRig：依 SolarController 的狀態統籌所有燈光。效能原則（手機 60 FPS）：
//   - 室內沒有 shadow map：地上與右牆的光斑是把窗／拱門的開口沿光線投影出來的幾何，每分鐘（或拖時間滑桿時）才重算
//   - 只有一盞會投影的平行光（太陽／月亮），陰影相機鎖在中庭範圍；shadow map 只在太陽移動或換模型時重畫
//   - 夜間畫作的洗牆燈是加亮的貼片，不開 12 盞聚光燈
//   - 環境反射（PMREM）只在太陽角度變化超過 3° 時重新烘焙
import * as THREE from 'three';
import { W, H, DOORZ, AW, ZB, AD, WALL_T } from '../constants.js';
import { lin } from '../scene/textures.js';

// r155 起燈光是物理單位：沒有內建的 ×π，點光源依距離平方衰減。LEG 補回 ×π；PT/PDECAY 是對照 r128 截圖調的。
const LEG = Math.PI, PT = Math.PI * 0.55, PDECAY = 0;
const OUT_SUN = 0.8;          // 中庭直射陽光（舊版單位）
const IN_SUN = 0.42;          // 室內牆面受到的直射光，和升級前一致
const INDOOR_EXPOSURE = 1.0;  // 室內曝光：維持原本的展廳亮度
const smooth = (a, b, x) => { const t = Math.min(Math.max((x - a) / (b - a), 0), 1); return t * t * (3 - 2 * t); };

/* ---------- 室內材質：直射光打折 ----------
   陽光被牆擋住，只有從窗戶進來；但同一盞平行光也要照亮中庭。
   室內材質在 shader 裡把平行光乘上 uIndoorSun，中庭材質不受影響。 */
const indoorSun = { value: IN_SUN / OUT_SUN };
const CHUNK = THREE.ShaderChunk.lights_fragment_begin.replace(
  'getDirectionalLightInfo( directionalLight, directLight );',
  'getDirectionalLightInfo( directionalLight, directLight );\n\t\tdirectLight.color *= uIndoorSun;');
export function markIndoor(material) {
  if (!material || material.userData.indoor || !(material.isMeshLambertMaterial || material.isMeshPhongMaterial || material.isMeshStandardMaterial)) return;
  material.userData.indoor = true;
  material.onBeforeCompile = sh => {
    sh.uniforms.uIndoorSun = indoorSun;
    sh.fragmentShader = 'uniform float uIndoorSun;\n' + sh.fragmentShader.replace('#include <lights_fragment_begin>', CHUNK);
  };
  material.customProgramCacheKey = () => 'indoor-sun';
  material.needsUpdate = true;
}

/* ---------- 天空 ---------- */
function skyMaterial() {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { zenith: { value: new THREE.Color() }, horizon: { value: new THREE.Color() }, sunDir: { value: new THREE.Vector3(0, 1, 0) },
      sunColor: { value: new THREE.Color() }, sunVis: { value: 1 }, moonVis: { value: 0 }, moonDir: { value: new THREE.Vector3() } },
    vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position = p.xyww; }`,
    fragmentShader: `uniform vec3 zenith, horizon, sunColor, sunDir, moonDir; uniform float sunVis, moonVis; varying vec3 vDir;
      void main(){
        vec3 d = normalize(vDir);
        float h = clamp(d.y, 0.0, 1.0);
        vec3 col = mix(horizon, zenith, pow(h, 0.55));
        col = mix(col, horizon * 0.55, smoothstep(0.0, -0.2, d.y));
        float s = max(dot(d, normalize(sunDir)), 0.0);
        col += sunColor * (smoothstep(0.9993, 0.99965, s) * 6.0 + pow(s, 64.0) * 0.6 + pow(s, 8.0) * 0.12) * sunVis;
        float m = max(dot(d, normalize(moonDir)), 0.0);
        col += vec3(0.8, 0.85, 1.0) * smoothstep(0.99955, 0.9998, m) * 1.5 * moonVis;
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
}

/* ---------- 投影光斑 ----------
   開口的四個角沿光線 L 打到地板 y = 0；超過右牆的部分改打到右牆（低角度的清晨與黃昏會爬上右牆）。
   地板片用裁切平面切掉 x 超過右牆的部分；右牆片切掉 y < 0（那些光線其實先落在地上）。 */
function patchMesh(texture, planes) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(12), 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
  geo.setIndex([0, 1, 2, 0, 2, 3]);
  const mat = new THREE.MeshBasicMaterial({ map: texture, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false,
    side: THREE.DoubleSide, fog: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, clippingPlanes: planes });
  const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; m.visible = false; m.renderOrder = 2;
  return m;
}

function washTexture() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 512;
  const g = c.getContext('2d');
  g.save(); g.translate(128, 24); g.scale(1, 3.6);
  const gr = g.createRadialGradient(0, 0, 2, 0, 0, 124);
  gr.addColorStop(0, 'rgba(255,226,180,1)'); gr.addColorStop(0.45, 'rgba(255,214,160,.55)'); gr.addColorStop(1, 'rgba(255,205,150,0)');
  g.fillStyle = gr; g.fillRect(-128, -30, 256, 512); g.restore();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function createLightingRig({ scene, renderer, room, paintingFrames, uplights, shadowBounds }) {
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.localClippingEnabled = true;
  renderer.toneMapping = THREE.LinearToneMapping; // 曝光 1.0 時和沒有色調映射完全相同
  renderer.toneMappingExposure = INDOOR_EXPOSURE;

  // 室內材質（牆、地板、壁柱、畫框）改用打折後的直射光
  room.root.traverse(o => { if (o.isMesh) markIndoor(o.material); });
  paintingFrames.forEach(f => { if (f) [f.frame, f.lip].forEach(m => m && markIndoor(m.material)); });

  /* ---------- 燈 ---------- */
  const ambient = new THREE.AmbientLight(lin(0xffffff), 0.5 * LEG);
  const hemi = new THREE.HemisphereLight(lin(0xffffff), lin(0x8a7458), 0.26 * LEG);
  const sun = new THREE.DirectionalLight(lin(0xfff1dc), OUT_SUN * LEG);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.035;
  scene.add(ambient, hemi, sun, sun.target);
  const az = ZB - AD / 2;
  const points = [[0xfff3dd, 0.12, 30, 0, H + 1.2, 12], [0xfff3dd, 0.12, 30, 0, H + 1.2, -4], [0xfff0d6, 0.25, 9, -W / 2 + 1.2, 2.2, DOORZ], [0xffffff, 0.62, 16, -1, 4.6, az]]
    .map(([c, i, d, x, y, z]) => { const p = new THREE.PointLight(lin(c), i * PT, d, PDECAY); p.position.set(x, y, z); p.userData.base = i * PT; scene.add(p); return p; });

  /* ---------- 天空 ---------- */
  const sky = new THREE.Mesh(new THREE.SphereGeometry(90, 32, 16), skyMaterial());
  sky.renderOrder = -1; sky.frustumCulled = false; scene.add(sky);

  /* ---------- 室內光斑 ---------- */
  const patches = room.apertures.map(a => {
    const R = a.room, wallX = R.xMax - 0.06;
    const zr = [new THREE.Plane(new THREE.Vector3(0, 0, 1), -R.zMin), new THREE.Plane(new THREE.Vector3(0, 0, -1), R.zMax)];
    const floor = patchMesh(a.texture, [new THREE.Plane(new THREE.Vector3(-1, 0, 0), R.xMax), ...zr]);
    const wall = patchMesh(a.texture, [new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), new THREE.Plane(new THREE.Vector3(0, -1, 0), R.h), ...zr]);
    scene.add(floor, wall);
    return { a, floor, wall, wallX };
  });
  const P = new THREE.Vector3();
  function projectPatches(s) {
    const L = s.L, on = s.patch > 0.01 && L.y < -0.02 && L.x > 0.02;
    const c = new THREE.Color().setRGB(s.sunRGB[0], s.sunRGB[1], s.sunRGB[2], THREE.LinearSRGBColorSpace);
    for (const p of patches) {
      p.floor.visible = p.wall.visible = on;
      if (!on) continue;
      const { a } = p, corners = [[a.z + a.hw, a.y0], [a.z - a.hw, a.y0], [a.z - a.hw, a.y1], [a.z + a.hw, a.y1]];
      const fp = p.floor.geometry.attributes.position, wp = p.wall.geometry.attributes.position;
      corners.forEach(([z, y], k) => {
        P.set(a.wallX, y, z);
        const tf = -P.y / L.y;                       // 打到地板
        fp.setXYZ(k, P.x + L.x * tf, 0.008, P.z + L.z * tf);
        const tw = (p.wallX - P.x) / L.x;            // 打到右牆
        wp.setXYZ(k, p.wallX, P.y + L.y * tw, P.z + L.z * tw);
      });
      fp.needsUpdate = wp.needsUpdate = true;
      const op = 0.85 * s.patch;
      [p.floor, p.wall].forEach(m => { m.material.opacity = op; m.material.color.copy(c); });
    }
  }

  /* ---------- 夜間畫作洗牆燈 ---------- */
  const washTex = washTexture();
  const washes = paintingFrames.map(f => {
    if (!f) return null;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: washTex, color: lin(0xffd9a6), transparent: true, opacity: 0,
      blending: THREE.AdditiveBlending, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -2 }));
    m.position.z = 0.004; m.visible = false; f.grp.add(m); return m;
  });
  function updateWashes(s) {
    paintingFrames.forEach((f, i) => {
      if (!f) return;
      const m = washes[i], on = s.wash > 0.01;
      m.visible = on;
      if (on) { m.scale.set(f.w + 1.4, f.h + 2.4, 1); m.position.y = -0.2; m.material.opacity = 0.7 * s.wash; }
      // 房間暗下來而洗牆燈還沒亮時，畫面不要像自己在發光
      f.art.material.color.setScalar(0.84 + 0.16 * Math.max(1 - s.night, s.wash));
    });
  }

  /* ---------- 陰影相機鎖在中庭 ---------- */
  const center = shadowBounds.getCenter(new THREE.Vector3()), view = new THREE.Matrix4(), v = new THREE.Vector3();
  function fitShadow(dir) {
    sun.position.copy(center).addScaledVector(dir, 40); sun.target.position.copy(center); sun.target.updateMatrixWorld();
    view.lookAt(sun.position, center, new THREE.Vector3(0, 1, 0)).setPosition(sun.position).invert();
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (let k = 0; k < 8; k++) {
      v.set(k & 1 ? shadowBounds.max.x : shadowBounds.min.x, k & 2 ? shadowBounds.max.y : shadowBounds.min.y, k & 4 ? shadowBounds.max.z : shadowBounds.min.z).applyMatrix4(view);
      x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y); z0 = Math.min(z0, v.z); z1 = Math.max(z1, v.z);
    }
    const cam = sun.shadow.camera;
    Object.assign(cam, { left: x0 - 0.5, right: x1 + 0.5, bottom: y0 - 0.5, top: y1 + 0.5, near: Math.max(0.1, -z1 - 1), far: -z0 + 1 });
    cam.updateProjectionMatrix();
    renderer.shadowMap.needsUpdate = true;
  }

  /* ---------- 環境反射（給大理石、青銅雕塑） ---------- */
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene(), envSky = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), skyMaterial());
  const envGround = new THREE.Mesh(new THREE.CircleGeometry(9, 32), new THREE.MeshBasicMaterial({ color: lin(0xb8ab92) }));
  envGround.rotation.x = -Math.PI / 2; envGround.position.y = -1.2; envScene.add(envSky, envGround);
  let envRT = null, envDir = null, envNight = -1;
  function bakeEnvironment(s) {
    const d = s.light;
    if (envDir && envDir.angleTo(d) < THREE.MathUtils.degToRad(3) && Math.abs(envNight - s.night) < 0.1) return;
    Object.assign(envSky.material.uniforms, {});
    copySky(envSky.material, s);
    envGround.material.color.copy(lin(0xb8ab92)).multiplyScalar(0.25 + 0.75 * (1 - s.night));
    const rt = pmrem.fromScene(envScene, 0.02);
    if (envRT) envRT.dispose();
    envRT = rt; scene.environment = rt.texture; envDir = d.clone(); envNight = s.night;
  }
  function copySky(mat, s) {
    const u = mat.uniforms;
    u.zenith.value.copy(s.zenith); u.horizon.value.copy(s.horizon);
    u.sunDir.value.copy(s.toSun); u.sunColor.value.setRGB(s.sunRGB[0], s.sunRGB[1], s.sunRGB[2]);
    u.sunVis.value = s.elevation > -1 ? 1 : 0; u.moonVis.value = s.night; u.moonDir.value.copy(s.light);
  }

  /* ---------- 套用一個太陽狀態 ---------- */
  let state = null, exposure = INDOOR_EXPOSURE;
  function apply(s) {
    state = s;
    const day = 1 - s.night;
    const sunC = new THREE.Color().setRGB(...s.sunRGB, THREE.LinearSRGBColorSpace), moonC = new THREE.Color().setRGB(...s.moonRGB, THREE.LinearSRGBColorSpace);
    // 太陽越低：直射光略強、偏金黃；天光（陰影裡的光）越弱、越偏冷，清晨與黃昏才有明暗對比
    const lowSun = 1 - smooth(8, 40, s.elevation), skyLight = 0.45 + 0.55 * smooth(4, 40, s.elevation);
    sun.color.copy(moonC).lerp(sunC, day);
    sun.intensity = (OUT_SUN * (1 + 0.25 * lowSun) * s.sunStrength * day + 0.16 * s.night) * LEG;
    ambient.color.copy(lin(0xffffff)).lerp(s.zenith, 0.35 * lowSun * day).lerp(lin(0x8ea4d6), s.night);
    ambient.intensity = 0.5 * LEG * (day * skyLight + 0.32 * s.night);
    hemi.color.copy(lin(0xffffff)).lerp(s.zenith, 0.2 + 0.3 * lowSun);
    hemi.intensity = 0.26 * LEG * (day * skyLight + 0.4 * s.night);
    points.forEach(p => { p.intensity = p.userData.base * (1 - 0.65 * s.night); });
    // 窗玻璃與天窗：入夜後變成深藍
    room.glazing.forEach(m => m.color.copy(lin(0xffffff)).lerp(lin(0x26314d), s.night * 0.92));
    uplights.forEach(u => { u.visible = s.night > 0.02; u.material.opacity = 0.75 * s.night; });
    copySky(sky.material, s);
    scene.environmentIntensity = 0.25 + 0.55 * day;
    projectPatches(s);
    updateWashes(s);
    fitShadow(s.light);
    bakeEnvironment(s);
  }

  // 每一幀：天空跟著鏡頭、曝光依室內外慢慢調適（模擬瞳孔）
  function update(dt, camera) {
    sky.position.copy(camera.position);
    if (!state) return;
    const out = smooth(-W / 2 + 1.5, -W / 2 - 1.5, camera.position.x);
    const target = INDOOR_EXPOSURE + (state.outdoorExposure - INDOOR_EXPOSURE) * out;
    exposure += (target - exposure) * (1 - Math.exp(-dt * 2.2));
    renderer.toneMappingExposure = exposure;
  }

  return {
    apply, update,
    refreshFrames() { if (state) updateWashes(state); },
    requestShadowUpdate() { renderer.shadowMap.needsUpdate = true; }
  };
}

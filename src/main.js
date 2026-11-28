// 線上展間：應用程式入口。建立 renderer 與場景、載入作品、啟動主迴圈。
import * as THREE from 'three';
import { SUPABASE_CONFIG } from '../config.js';
import { EYE, N, isSculpture } from './constants.js';
import { setMaxAnisotropy, lin } from './scene/textures.js';
import { buildRoom } from './scene/buildRoom.js';
import { buildCourtyard } from './scene/courtyard.js';
import { frames, works, pickables, initFrames, applyImage, drawPlacard } from './scene/frames.js';
import { initSculptures, loadGlb, placeModel } from './scene/sculptures.js';
import { createSolarController } from './lighting/solar.js';
import { createLightingRig } from './lighting/lightingRig.js';
import { createNavigation } from './controls/navigation.js';
import { createRepository } from './storage/repository.js';
import { createPanels, loadImg } from './ui/panels.js';

const fade = document.getElementById('fade');
const canvas = document.getElementById('gl');

function start() {
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); }
  catch { fade.textContent = '這個瀏覽器無法啟用 WebGL'; return; }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  setMaxAnisotropy(renderer.capabilities.getMaxAnisotropy());

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xe9e4d8);
  scene.fog = new THREE.Fog(lin(0xf1eee8), 40, 110);
  const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 120);
  camera.position.set(0, EYE, 18.5);

  const repo = createRepository(SUPABASE_CONFIG);
  const defaultDesc = repo.isRemote
    ? '這個位置還在等一件作品，目前放的是示範作品。'
    : '這是預設的示範作品。點「更換作品」上傳你自己的檔案，並填上標題、作者與介紹，它就會出現在這個位置。';

  const room = buildRoom(scene);
  const court = buildCourtyard(scene, { windowMaterial: room.glazing[0] });
  initFrames(scene, { defaultDesc });
  const { uplights } = initSculptures(scene, court.pedestals, { defaultDesc });
  for (let i = 0; i < N; i++) drawPlacard(i);

  const solar = createSolarController();
  const rig = createLightingRig({ scene, renderer, room, paintingFrames: frames.map(f => f && f.type === 'painting' ? f : null), uplights, shadowBounds: court.shadowBounds });
  solar.subscribe(s => rig.apply(s));
  const onSceneChange = () => { rig.refreshFrames(); rig.requestShadowUpdate(); };

  let nav = null;
  const ui = createPanels({ repo, frames, camera, getNav: () => nav, solar, onSceneChange });
  nav = createNavigation({
    camera, canvas, frames, pickables,
    isBlocked: ui.isBlocked,
    onPick: slot => ui.openSheet(slot, false),
    onModeChange: ui.onModeChange
  });

  function resize() {
    const vw = window.innerWidth, vh = window.innerHeight;
    renderer.setSize(vw, vh, false);
    camera.aspect = vw / vh; camera.fov = camera.aspect < 0.9 ? 70 : 58; camera.updateProjectionMatrix();
    nav.resize(vw, vh);
    ui.resize(vw, vh);
  }

  // 載入已上傳的作品，換掉對應位置的示範作品
  async function loadArtworks() {
    try {
      const all = await repo.fetchAllArtworks();
      await Promise.all(Object.keys(all).map(async k => {
        const i = +k, v = all[k];
        if (!(i >= 0 && i < N) || !v) return;
        works[i] = { title: v.title || '', artist: v.artist || '', year: v.year || '', medium: v.medium || '', desc: v.desc || '',
          img: v.img || null, mediaType: v.mediaType, yaw: v.yaw || 0, size: v.size };
        drawPlacard(i);
        if (!v.img) return;
        try {
          if (isSculpture(i)) placeModel(i, await loadGlb(v.img), { size: v.size, yaw: v.yaw });
          else applyImage(i, await loadImg(v.img));
        } catch (e) { console.warn('作品載入失敗', i, e); works[i].img = null; }
      }));
    } catch (e) {
      if (repo.isRemote) ui.toast('共用儲存連線失敗，目前顯示示範作品');
      console.warn(e);
    }
    nav.rebuild(); // 作品尺寸可能變了，導覽停留點跟著重算
    ui.refreshCaption();
    onSceneChange();
  }

  const clock = new THREE.Clock();
  function frame() {
    requestAnimationFrame(frame);
    const dt = Math.min(clock.getDelta(), 0.05);
    ui.update(nav.update(dt));
    rig.update(dt, camera);
    renderer.render(scene, camera);
  }

  resize();
  window.addEventListener('resize', resize);
  window.addEventListener('orientationchange', () => setTimeout(resize, 200));
  nav.snapToTour();
  ui.renderCap(0);
  ui.updateAuthUI();
  repo.refreshAuth();
  loadArtworks();
  frame();
  fade.style.opacity = 0;
  window.__galleryReady = true;
  window.__gallery = { renderer, scene, camera, solar, nav, frames, works }; // 方便在主控台檢查
}

start();

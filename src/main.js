// 線上展間：應用程式入口。建立 renderer 與場景、載入作品、啟動主迴圈。
import * as THREE from 'three';
import { SUPABASE_CONFIG } from '../config.js';
import { EYE, N } from './constants.js';
import { setMaxAnisotropy, lin } from './scene/textures.js';
import { buildRoom } from './scene/buildRoom.js';
import { frames, works, pickables, initFrames, applyImage, drawPlacard } from './scene/frames.js';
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
    ? '這個畫框還在等一件作品，目前掛的是示範畫面。'
    : '這是預設的示範畫面。點「更換作品」上傳你自己的圖片，並填上標題、作者與介紹，它就會掛在這個畫框裡。';

  buildRoom(scene);
  initFrames(scene, { defaultDesc });

  let nav = null;
  const ui = createPanels({ repo, frames, camera, getNav: () => nav });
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

  // 載入已上傳的作品，換掉對應畫框裡的示範畫
  async function loadArtworks() {
    try {
      const all = await repo.fetchAllArtworks();
      await Promise.all(Object.keys(all).map(async k => {
        const i = +k, v = all[k];
        if (!(i >= 0 && i < N) || !v) return;
        works[i] = { title: v.title || '', artist: v.artist || '', year: v.year || '', medium: v.medium || '', desc: v.desc || '', img: v.img || null };
        drawPlacard(i);
        if (v.img) { try { applyImage(i, await loadImg(v.img)); } catch { works[i].img = null; } }
      }));
    } catch (e) {
      if (repo.isRemote) ui.toast('共用儲存連線失敗，目前顯示示範作品');
      console.warn(e);
    }
    nav.rebuild(); // 畫框尺寸可能變了，導覽停留點跟著重算
    ui.refreshCaption();
  }

  const clock = new THREE.Clock();
  function frame() {
    requestAnimationFrame(frame);
    const dt = Math.min(clock.getDelta(), 0.05);
    ui.update(nav.update(dt));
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
}

start();

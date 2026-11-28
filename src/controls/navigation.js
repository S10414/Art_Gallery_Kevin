// 鏡頭控制：滾動導覽（每件作品一個停留點，鏡頭在停留點之間補間）與自由走動
// （方向鍵／WASD、觸控板與滾輪、滑鼠拖曳轉頭、手機搖桿、點畫作）。
import * as THREE from 'three';
import { W, ZF, ZB, EYE, AD } from '../constants.js';
import { walkable } from '../scene/walkable.js';

export function createNavigation({ camera, canvas, frames, pickables, isBlocked = () => false, onPick = () => {}, onModeChange = () => {} }) {
  const html = document.documentElement;
  const track = document.getElementById('track');
  const reduceMotion = !!(window.matchMedia && matchMedia('(prefers-reduced-motion:reduce)').matches);

  let stops = [], trans = [], seg = 1, VW = 1, VH = 1;
  let mode = 'tour', yaw = 0, pitch = 0;
  const dummy = new THREE.PerspectiveCamera();
  const tPos = new THREE.Vector3(), tQ = new THREE.Quaternion();
  const eul = new THREE.Euler(0, 0, 0, 'YXZ'), fq = new THREE.Quaternion();

  /* ---------- 導覽路線 ---------- */
  function qLook(px, py, pz, tx, ty, tz) { dummy.position.set(px, py, pz); dummy.lookAt(tx, ty, tz); return dummy.quaternion.clone(); }
  function mkStop(px, py, pz, tx, ty, tz, slot) { return { pos: new THREE.Vector3(px, py, pz), q: qLook(px, py, pz, tx, ty, tz), slot }; }
  // slot：-1 入口、-2 結尾，其餘是畫框編號
  function buildStops() {
    const portrait = camera.aspect < 0.9, vt = Math.tan(camera.fov * Math.PI / 360), ht = vt * camera.aspect;
    stops = [mkStop(0, EYE, 18.6, 0, 2.5, 0, -1)];
    frames.forEach((s, i) => {
      const fw = s.w + 0.6, fh = s.h + 0.6;
      let d = Math.max(fh / (2 * vt), fw / (2 * ht)) * (portrait ? 1.2 : 1.3);
      d = Math.min(Math.max(d, 2.6), s.wall === 'E' ? AD + 7 : W - 2.2);
      const p = s.center.clone().addScaledVector(s.n, d);
      const ty = s.cy - (portrait ? d * 0.2 : 0);
      stops.push(mkStop(p.x, EYE, p.z, s.center.x, ty, s.center.z, i));
    });
    stops.push(mkStop(0, EYE, ZB - AD + 3.2, 0, 2.6, ZF, -2));
    // 兩個停留點之間經過的中繼點：走在走道中央、視線微微抬高看拱頂
    trans = [];
    for (let i = 0; i < stops.length - 1; i++) {
      const mz = (stops[i].pos.z + stops[i + 1].pos.z) / 2;
      if (i === stops.length - 2) trans.push({ pos: new THREE.Vector3(1.4, EYE, mz), q: qLook(1.4, EYE, mz, 8, EYE, mz) });
      else trans.push({ pos: new THREE.Vector3(0, EYE, mz), q: qLook(0, EYE, mz, 0, EYE + 0.9, mz - 6) });
    }
  }
  // p：0（入口）到 1（結尾）
  function tourPose(p) {
    const n = stops.length - 1, f = Math.min(Math.max(p, 0), 1) * n, i = Math.min(Math.floor(f), n - 1), u = f - i;
    const e = u * u * u * (u * (u * 6 - 15) + 10), A = stops[i], B = stops[i + 1], T = trans[i];
    const a = (1 - e) * (1 - e), b = 2 * (1 - e) * e, c = e * e;
    tPos.set(a * A.pos.x + b * T.pos.x + c * B.pos.x, EYE, a * A.pos.z + b * T.pos.z + c * B.pos.z);
    if (e < 0.5) tQ.copy(A.q).slerp(T.q, e * 2); else tQ.copy(T.q).slerp(B.q, (e - 0.5) * 2);
  }

  /* ---------- 捲動 ---------- */
  function progress() { const max = (stops.length - 1) * seg; return max > 0 ? Math.min(Math.max((window.pageYOffset || 0) / max, 0), 1) : 0; }
  function goStop(i, instant) {
    i = Math.min(Math.max(i, 0), stops.length - 1);
    try { window.scrollTo({ top: i * seg, behavior: instant ? 'auto' : 'smooth' }); } catch { window.scrollTo(0, i * seg); }
  }
  const curStop = () => Math.round(progress() * (stops.length - 1));
  const goToSlot = i => goStop(i + 1);

  function resize(vw, vh) {
    VW = vw; VH = vh;
    buildStops();
    seg = Math.round(VH * 0.9);
    track.style.height = ((stops.length - 1) * seg + VH) + 'px';
  }
  function snapToTour() { tourPose(progress()); camera.position.copy(tPos); camera.quaternion.copy(tQ); }

  /* ---------- 模式 ---------- */
  function setMode(m) {
    if (m === mode) return;
    mode = m;
    if (m === 'free') {
      eul.setFromQuaternion(camera.quaternion, 'YXZ'); yaw = eul.y; pitch = eul.x;
      html.classList.add('free');
      canvas.focus({ preventScroll: true });
    } else {
      html.classList.remove('free');
      let best = 0, bd = 1e9;
      stops.forEach((s, i) => { const d = s.pos.distanceToSquared(camera.position); if (d < bd) { bd = d; best = i; } });
      goStop(best, true);
    }
    onModeChange(m);
  }

  /* ---------- 輸入 ---------- */
  let keys = {};
  const joy = { x: 0, y: 0 }, wheel = { fwd: 0, turn: 0 };
  const clearInput = () => { keys = {}; };
  window.addEventListener('keydown', e => {
    if (isBlocked() || mode !== 'free') return;
    const t = e.target.tagName;
    if (t === 'INPUT' || t === 'TEXTAREA' || t === 'SELECT') return;
    keys[e.code] = true;
    if (/^Arrow|Space/.test(e.code)) e.preventDefault();
  });
  window.addEventListener('keyup', e => { keys[e.code] = false; });
  window.addEventListener('blur', clearInput);

  // 觸控板／滾輪：雙指上下滑＝前進後退，左右滑＝轉向；觸控板捏合也能前進後退
  canvas.addEventListener('wheel', e => {
    if (mode !== 'free') return;
    e.preventDefault();
    const u = e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? VH : 1, dx = e.deltaX * u, dy = e.deltaY * u;
    if (e.ctrlKey) { wheel.fwd = Math.max(-2.2, Math.min(2.2, wheel.fwd - dy * 0.05)); return; }
    if (Math.abs(dy) >= Math.abs(dx)) wheel.fwd = Math.max(-2.2, Math.min(2.2, wheel.fwd + dy * 0.012));
    else wheel.turn = Math.max(-3, Math.min(3, wheel.turn - dx * 0.02));
  }, { passive: false });

  // 拖曳轉頭；沒有拖動的點擊交給 pick()
  let ptr = null, lastMoved = 0;
  canvas.addEventListener('pointerdown', e => {
    ptr = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: 0 };
    if (mode === 'free') { try { canvas.setPointerCapture(e.pointerId); } catch { } canvas.classList.add('drag'); }
  });
  canvas.addEventListener('pointermove', e => {
    if (!ptr || e.pointerId !== ptr.id) return;
    const dx = e.clientX - ptr.x, dy = e.clientY - ptr.y;
    ptr.x = e.clientX; ptr.y = e.clientY; ptr.moved += Math.abs(dx) + Math.abs(dy);
    if (mode === 'free') { const k = 0.0042; yaw += dx * k; pitch = Math.min(Math.max(pitch + dy * k, -1.05), 1.05); }
  });
  function endPtr(e) {
    if (!ptr || e.pointerId !== ptr.id) return;
    const p = ptr; ptr = null; canvas.classList.remove('drag');
    lastMoved = e.type === 'pointerup' ? p.moved : 99;
  }
  canvas.addEventListener('pointerup', endPtr);
  canvas.addEventListener('pointercancel', endPtr);
  canvas.addEventListener('click', e => { if (lastMoved < 10) pick(e.clientX, e.clientY); lastMoved = 0; });

  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  function pick(x, y) {
    ndc.set(x / VW * 2 - 1, -(y / VH) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hit = ray.intersectObjects(pickables, false)[0];
    if (hit && hit.distance < 16) onPick(hit.object.userData.slot);
  }

  // 手機搖桿
  (function joystick() {
    const el = document.getElementById('joy'), knob = el.firstElementChild, R = 40;
    let id = null;
    function set(e) {
      const r = el.getBoundingClientRect();
      let dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
      const l = Math.hypot(dx, dy);
      if (l > R) { dx *= R / l; dy *= R / l; }
      joy.x = dx / R; joy.y = dy / R; knob.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
    }
    function end(e) { if (e.pointerId !== id) return; id = null; joy.x = joy.y = 0; knob.style.transform = ''; }
    el.addEventListener('pointerdown', e => { id = e.pointerId; try { el.setPointerCapture(id); } catch { } set(e); e.preventDefault(); });
    el.addEventListener('pointermove', e => { if (e.pointerId === id) set(e); });
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
  })();

  /* ---------- 每一幀 ---------- */
  // 回傳目前狀態，給介面更新說明卡與進度條用
  function update(dt) {
    if (mode === 'tour') {
      const p = progress();
      tourPose(p);
      const k = reduceMotion ? 1 : 1 - Math.exp(-dt * 5.5);
      camera.position.lerp(tPos, k); camera.quaternion.slerp(tQ, k);
      const f = p * (stops.length - 1), index = Math.round(f);
      return { mode, progress: p, index, near: Math.abs(f - index) < 0.27 };
    }
    if (!isBlocked()) {
      yaw += ((keys.KeyQ ? 1 : 0) - (keys.KeyE ? 1 : 0)) * 1.7 * dt + wheel.turn * dt;
      let fw = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0) - joy.y;
      let st = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0) + joy.x;
      const l = Math.hypot(fw, st); if (l > 1) { fw /= l; st /= l; }
      fw += wheel.fwd;
      const wd = Math.exp(-dt * 7); wheel.fwd *= wd; wheel.turn *= wd;
      const sp = 3.3 * dt, sy = Math.sin(yaw), cy = Math.cos(yaw);
      let ox = camera.position.x, oz = camera.position.z;
      const nx = ox + (-sy * fw + cy * st) * sp, nz = oz + (-cy * fw - sy * st) * sp;
      // 撞到牆時沿著牆滑動，而不是整個卡住
      if (walkable(nx, nz)) { ox = nx; oz = nz; } else if (walkable(nx, oz)) ox = nx; else if (walkable(ox, nz)) oz = nz;
      camera.position.set(ox, EYE, oz);
    }
    eul.set(pitch, yaw, 0, 'YXZ'); fq.setFromEuler(eul);
    camera.quaternion.slerp(fq, reduceMotion ? 1 : 1 - Math.exp(-dt * 18));
    return { mode };
  }

  return {
    update, resize, snapToTour, setMode, goStop, goToSlot, curStop, clearInput,
    rebuild: buildStops,
    stopAt: i => stops[i],
    get mode() { return mode; }
  };
}

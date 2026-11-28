// 上傳前的影像校正，只做三件事，不加濾鏡、不重新上色：
//   1. 拖曳四個角對齊畫作 → 裁掉牆面並把透視拉正
//   2. 點一下本來應該是白色或中性灰的地方 → 白平衡
//   3. 滑桿壓低過亮處（反光只能壓暗，無法真的移除）
// openCalibrator(image) 回傳 Promise<Blob | null>：瀏覽器支援時是 WebP，否則是 JPEG；按取消回傳 null。

const MAX_SIDE = 1600;  // 輸出長邊上限（px）
const WORK_SIDE = 2200; // 校正時使用的工作解析度
let active = null;

export const isCalibrating = () => !!active;
export function cancelCalibration() { if (active) active.cancel(); }

// 白平衡增益與壓低反光，直接改 RGBA 像素
function applyAdjustments(d, gain, highlight) {
  if (gain[0] === 1 && gain[1] === 1 && gain[2] === 1 && highlight === 0) return;
  const t = 158, k = highlight * 0.75;
  for (let i = 0; i < d.length; i += 4) {
    let r = d[i] * gain[0], g = d[i + 1] * gain[1], b = d[i + 2] * gain[2];
    if (k > 0) { const L = 0.299 * r + 0.587 * g + 0.114 * b; if (L > t) { const f = (t + (L - t) * (1 - k)) / L; r *= f; g *= f; b *= f; } }
    d[i] = r; d[i + 1] = g; d[i + 2] = b;
  }
}

// 把四邊形 P（左上、右上、右下、左下，原圖像素座標）拉成 ow × oh 的正面矩形
function warp(S, sw, sh, P, ow, oh) {
  const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = P;
  const dx1 = x1 - x2, dx2 = x3 - x2, sx = x0 - x1 + x2 - x3, dy1 = y1 - y2, dy2 = y3 - y2, sy = y0 - y1 + y2 - y3;
  const den = dx1 * dy2 - dx2 * dy1;
  if (Math.abs(den) < 1e-6) return null;
  let hg = 0, hh = 0;
  if (Math.abs(sx) > 1e-9 || Math.abs(sy) > 1e-9) { hg = (sx * dy2 - dx2 * sy) / den; hh = (dx1 * sy - sx * dy1) / den; }
  // 單位正方形 → 四邊形的投影轉換
  const a = x1 - x0 + hg * x1, b = x3 - x0 + hh * x3, c = x0, d = y1 - y0 + hg * y1, e = y3 - y0 + hh * y3, f = y0;
  const out = new ImageData(ow, oh), O = out.data;
  let i = 0;
  for (let y = 0; y < oh; y++) {
    const v = (y + 0.5) / oh;
    for (let x = 0; x < ow; x++, i += 4) {
      const u = (x + 0.5) / ow, w = hg * u + hh * v + 1;
      let fx = (a * u + b * v + c) / w, fy = (d * u + e * v + f) / w;
      if (fx < 0) fx = 0; else if (fx > sw - 1.001) fx = sw - 1.001;
      if (fy < 0) fy = 0; else if (fy > sh - 1.001) fy = sh - 1.001;
      const ix = fx | 0, iy = fy | 0, tx = fx - ix, ty = fy - iy, o = (iy * sw + ix) * 4, o2 = o + sw * 4;
      const w00 = (1 - tx) * (1 - ty), w10 = tx * (1 - ty), w01 = (1 - tx) * ty, w11 = tx * ty;
      O[i] = S[o] * w00 + S[o + 4] * w10 + S[o2] * w01 + S[o2 + 4] * w11;
      O[i + 1] = S[o + 1] * w00 + S[o + 5] * w10 + S[o2 + 1] * w01 + S[o2 + 5] * w11;
      O[i + 2] = S[o + 2] * w00 + S[o + 6] * w10 + S[o2 + 2] * w01 + S[o2 + 6] * w11;
      O[i + 3] = 255;
    }
  }
  return out;
}

// WebP 較小；Safari 不支援輸出 WebP 時會回傳 PNG，這時改存 JPEG
function encode(canvas) {
  return new Promise(resolve => canvas.toBlob(b => {
    if (b && b.type === 'image/webp') resolve(b);
    else canvas.toBlob(j => resolve(j), 'image/jpeg', 0.9);
  }, 'image/webp', 0.9));
}

export function openCalibrator(img) {
  return new Promise(resolve => {
    const k = Math.min(1, WORK_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
    const sw = Math.max(2, Math.round(img.naturalWidth * k)), sh = Math.max(2, Math.round(img.naturalHeight * k));
    const src = document.createElement('canvas'); src.width = sw; src.height = sh;
    const sg = src.getContext('2d');
    sg.fillStyle = '#fff'; sg.fillRect(0, 0, sw, sh); sg.drawImage(img, 0, 0, sw, sh);
    const S = sg.getImageData(0, 0, sw, sh).data;
    const st = { pts: [[0, 0], [1, 0], [1, 1], [0, 1]], gain: [1, 1, 1], hl: 0, pick: false };

    const el = document.getElementById('editor');
    el.innerHTML = '<div class="top"><b>校正圖片</b><p id="edMsg"></p></div>' +
      '<div class="stage"><canvas class="img"></canvas><canvas class="ov"></canvas></div>' +
      '<div class="ctl"><div class="r"><button class="eb" data-a="wb">白平衡：點選白色或灰色處</button><button class="eb" data-a="reset">全部還原</button></div>' +
      '<div class="r"><label>壓低反光<input type="range" id="edHl" min="0" max="100" value="0"></label></div>' +
      '<p class="tip">只做裁切拉正、白平衡和壓暗過亮處，不加濾鏡。反光沒辦法真的消掉，只能壓暗；拍的時候避開光源效果最好。</p>' +
      '<div class="r"><button class="eb go" data-a="ok">套用</button><button class="eb" data-a="cancel">取消</button></div></div>';
    el.classList.add('on');
    const MSG = '拖曳四個角，對齊畫作的四個角落；畫框外的牆面會被裁掉並拉正。';
    const msg = el.querySelector('#edMsg'); msg.textContent = MSG;
    const stage = el.querySelector('.stage'), cv = el.querySelector('.img'), ov = el.querySelector('.ov'), wbBtn = el.querySelector('[data-a=wb]');
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let dw = 1, dh = 1, ox = 0, oy = 0, base = null, SW = 1, SH = 1, drag = -1, busy = false;

    const X = p => ox + p[0] * dw, Y = p => oy + p[1] * dh;
    function paint() {
      if (!base) return;
      const out = new ImageData(new Uint8ClampedArray(base.data), dw, dh);
      applyAdjustments(out.data, st.gain, st.hl);
      cv.getContext('2d').putImageData(out, 0, 0);
    }
    function drawOverlay() {
      const g = ov.getContext('2d');
      g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, SW, SH);
      const quad = () => { g.moveTo(X(st.pts[0]), Y(st.pts[0])); for (let i = 1; i < 4; i++) g.lineTo(X(st.pts[i]), Y(st.pts[i])); g.closePath(); };
      g.beginPath(); g.rect(0, 0, SW, SH); quad(); g.fillStyle = 'rgba(10,8,6,.6)'; g.fill('evenodd');
      g.beginPath(); quad(); g.strokeStyle = '#c9a45c'; g.lineWidth = 2; g.stroke();
      if (!st.pick) st.pts.forEach(p => { g.beginPath(); g.arc(X(p), Y(p), 11, 0, 7); g.fillStyle = 'rgba(27,25,22,.55)'; g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 2.5; g.stroke(); });
    }
    function layout() {
      const r = stage.getBoundingClientRect(), pad = 26;
      SW = r.width; SH = r.height;
      const sc = Math.min((SW - pad * 2) / sw, (SH - pad * 2) / sh);
      dw = Math.max(2, Math.round(sw * sc)); dh = Math.max(2, Math.round(sh * sc));
      ox = Math.round((SW - dw) / 2); oy = Math.round((SH - dh) / 2);
      Object.assign(cv, { width: dw, height: dh });
      Object.assign(cv.style, { left: ox + 'px', top: oy + 'px', width: dw + 'px', height: dh + 'px' });
      ov.width = Math.round(SW * dpr); ov.height = Math.round(SH * dpr);
      const g = cv.getContext('2d'); g.drawImage(src, 0, 0, dw, dh); base = g.getImageData(0, 0, dw, dh);
      paint(); drawOverlay();
    }
    const pos = e => { const r = stage.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };

    ov.onpointerdown = e => {
      const q = pos(e), u = (q[0] - ox) / dw, v = (q[1] - oy) / dh;
      if (st.pick) { // 白平衡取樣：取點擊處周圍的平均色，讓它變成中性灰
        if (u < 0 || u > 1 || v < 0 || v > 1) return;
        const cx = Math.round(u * (sw - 1)), cy = Math.round(v * (sh - 1)), rad = Math.max(2, Math.round(sw / 250)), a = [0, 0, 0];
        let n = 0;
        for (let y = Math.max(0, cy - rad); y <= Math.min(sh - 1, cy + rad); y++)
          for (let x = Math.max(0, cx - rad); x <= Math.min(sw - 1, cx + rad); x++) { const o = (y * sw + x) * 4; a[0] += S[o]; a[1] += S[o + 1]; a[2] += S[o + 2]; n++; }
        const gr = (a[0] + a[1] + a[2]) / 3;
        if (gr / n < 24) { msg.textContent = '這裡太暗了，請改點比較亮的白色或灰色區域。'; return; }
        st.gain = a.map(c => Math.min(2, Math.max(0.5, gr / Math.max(c, 1))));
        st.pick = false; wbBtn.classList.remove('on'); wbBtn.textContent = '白平衡已校正，可再點一次重選'; msg.textContent = MSG;
        paint(); drawOverlay(); return;
      }
      let best = -1, bd = 34 * 34;
      st.pts.forEach((p, i) => { const d = (X(p) - q[0]) ** 2 + (Y(p) - q[1]) ** 2; if (d < bd) { bd = d; best = i; } });
      drag = best;
      if (drag >= 0) { try { ov.setPointerCapture(e.pointerId); } catch { } e.preventDefault(); }
    };
    ov.onpointermove = e => {
      if (drag < 0) return;
      const q = pos(e);
      st.pts[drag] = [Math.min(1, Math.max(0, (q[0] - ox) / dw)), Math.min(1, Math.max(0, (q[1] - oy) / dh))];
      drawOverlay();
    };
    ov.onpointerup = ov.onpointercancel = () => { drag = -1; };
    el.querySelector('#edHl').oninput = e => { st.hl = e.target.value / 100; paint(); };

    function close(v) {
      el.classList.remove('on'); el.innerHTML = '';
      window.removeEventListener('resize', layout);
      active = null; resolve(v);
    }
    async function finish() {
      const P = st.pts.map(p => [p[0] * (sw - 1), p[1] * (sh - 1)]);
      const D = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
      let ow = (D(P[0], P[1]) + D(P[3], P[2])) / 2, oh = (D(P[0], P[3]) + D(P[1], P[2])) / 2;
      if (ow < 16 || oh < 16) { msg.textContent = '框選的範圍太小了，請把四個角拉開一點。'; return; }
      const sc = Math.min(1, MAX_SIDE / Math.max(ow, oh));
      ow = Math.round(ow * sc); oh = Math.round(oh * sc);
      const out = warp(S, sw, sh, P, ow, oh);
      if (!out) { msg.textContent = '四個角的位置不太對，請重新拖曳。'; return; }
      applyAdjustments(out.data, st.gain, st.hl);
      const oc = document.createElement('canvas'); oc.width = ow; oc.height = oh;
      oc.getContext('2d').putImageData(out, 0, 0);
      busy = true; msg.textContent = '處理中…';
      const blob = await encode(oc);
      busy = false;
      if (!blob) { msg.textContent = '這張圖片無法輸出，請換一張再試。'; return; }
      close(blob);
    }
    el.onclick = ev => {
      const b = ev.target.closest('button'); if (!b || busy) return;
      const a = b.dataset.a;
      if (a === 'wb') { st.pick = !st.pick; wbBtn.classList.toggle('on', st.pick); msg.textContent = st.pick ? '點一下畫面中「本來應該是白色或中性灰」的地方，例如畫紙留白或白色畫框。' : MSG; drawOverlay(); }
      else if (a === 'reset') {
        Object.assign(st, { pts: [[0, 0], [1, 0], [1, 1], [0, 1]], gain: [1, 1, 1], hl: 0, pick: false });
        el.querySelector('#edHl').value = 0; wbBtn.classList.remove('on'); wbBtn.textContent = '白平衡：點選白色或灰色處'; msg.textContent = MSG;
        paint(); drawOverlay();
      }
      else if (a === 'ok') finish();
      else if (a === 'cancel') close(null);
    };
    active = { cancel: () => { if (!busy) close(null); } };
    window.addEventListener('resize', layout);
    layout();
  });
}

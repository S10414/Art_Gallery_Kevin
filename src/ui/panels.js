// 2D 介面：導覽說明卡、自由走動的提示與熱點、作品資訊／上傳表單／管理員登入的側邊面板、右上按鈕。
import * as THREE from 'three';
import { N } from '../constants.js';
import { works, defaultMeta, isDefaultDesc, genArt, applyImage, drawPlacard } from '../scene/frames.js';
import { openCalibrator, isCalibrating, cancelCalibration } from '../calibration/calibratorUI.js';

const $ = s => document.querySelector(s);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const two = n => ('0' + n).slice(-2);

export function loadImg(url) {
  return new Promise((resolve, reject) => {
    const im = new Image();
    if (!/^(data|blob):/.test(url)) im.crossOrigin = 'anonymous'; // Supabase 的公開圖片網址需要 CORS 才能當貼圖
    im.onload = () => resolve(im);
    im.onerror = () => reject(new Error('img'));
    im.src = url;
  });
}
function fileToImage(file) {
  const url = URL.createObjectURL(file);
  return loadImg(url).finally(() => URL.revokeObjectURL(url));
}

export function createPanels({ repo, frames, camera, getNav }) {
  const html = document.documentElement;
  const isTouch = (window.matchMedia && matchMedia('(pointer:coarse)').matches) || ('ontouchstart' in window);
  if (isTouch) html.classList.add('touch');
  const cap = $('#cap'), hint = $('#hint'), prog = $('#bar-prog'), sheet = $('#sheet'), veil = $('#veil');
  let capIdx = -9, hintT = null, sheetOpen = false, lastFocus = null, VW = 1, VH = 1;
  // 上傳表單中已校正、還沒存的圖片
  let pending = null; // { blob, url }
  const nav = () => getNav();
  const canEdit = () => repo.canEdit();

  /* ---------- 提示 ---------- */
  function toast(t) {
    hint.textContent = t;
    Object.assign(hint.style, { display: 'block', top: '62px', bottom: 'auto', opacity: 1 });
    clearTimeout(hintT);
    hintT = setTimeout(() => Object.assign(hint.style, { opacity: 0, display: '', top: '', bottom: '' }), 6000);
  }

  /* ---------- 導覽說明卡 ---------- */
  function renderCap(idx) {
    capIdx = idx;
    const st = nav().stopAt(idx);
    if (st.slot === -1) {
      cap.innerHTML = '<div class="no">ENTRANCE</div><h2>歡迎來到展間</h2><p>向下滑動，鏡頭會帶你沿著長廊走過 ' + N + ' 件作品，最後穿過拱門。也可以切到「自由走動」自己逛。</p><div class="row"><button class="btn gold" data-a="start">開始導覽 ↓</button></div>';
    } else if (st.slot === -2) {
      cap.innerHTML = '<div class="no">END</div><h2>導覽結束</h2><p>回頭看看整個展廳，或是自己走一圈、把作品換成你的。</p><div class="row"><button class="btn gold" data-a="free">自由走動</button><button class="btn" data-a="top">回到入口</button></div>';
    } else {
      const m = works[st.slot];
      cap.innerHTML = '<div class="no">' + two(st.slot + 1) + ' / ' + two(N) + '</div><h2>' + esc(m.title || '未命名') + '</h2><div class="by">' + esc([m.artist, m.year, m.medium].filter(Boolean).join(' · ')) + '</div><p>' + esc(m.desc) + '</p>' +
        '<div class="row"><button class="btn" data-a="info" data-i="' + st.slot + '">作品資訊</button>' + (canEdit() ? '<button class="btn" data-a="edit" data-i="' + st.slot + '">更換作品</button>' : '') + '</div>';
    }
  }
  cap.addEventListener('click', ev => {
    const b = ev.target.closest('button'); if (!b) return;
    const a = b.dataset.a;
    if (a === 'start') nav().goStop(1);
    else if (a === 'free') nav().setMode('free');
    else if (a === 'top') nav().goStop(0);
    else if (a === 'info') openSheet(+b.dataset.i, false);
    else if (a === 'edit') openSheet(+b.dataset.i, true);
  });
  $('#prev').onclick = () => nav().goStop(nav().curStop() - 1);
  $('#next').onclick = () => nav().goStop(nav().curStop() + 1);
  const refreshCaption = () => { capIdx = -9; };

  /* ---------- 模式切換 ---------- */
  $('#mTour').onclick = () => nav().setMode('tour');
  $('#mFree').onclick = () => nav().setMode('free');
  function onModeChange(m) {
    $('#mTour').setAttribute('aria-pressed', m === 'tour');
    $('#mFree').setAttribute('aria-pressed', m === 'free');
    if (m === 'free') {
      hint.textContent = isTouch ? '左下搖桿移動 · 拖曳畫面轉頭 · 點畫作看介紹' : '方向鍵／WASD 移動 · 觸控板雙指滑動前進與轉向 · 拖曳或 Q／E 轉頭 · 點畫作看介紹';
      hint.style.opacity = 1; clearTimeout(hintT); hintT = setTimeout(() => { hint.style.opacity = 0; }, 9000);
    } else hots.forEach(h => { h.style.display = 'none'; });
  }

  /* ---------- 自由走動時畫框右上角的編號圓點 ---------- */
  const hotBox = $('#hots'), hots = [], hv = new THREE.Vector3(), toCam = new THREE.Vector3();
  frames.forEach((s, i) => {
    const b = document.createElement('button');
    b.className = 'hot'; b.textContent = i + 1; b.setAttribute('aria-label', '作品 ' + (i + 1) + ' 資訊');
    b.onclick = () => openSheet(i, false);
    hotBox.appendChild(b); hots.push(b);
  });
  function updateHots() {
    for (let i = 0; i < N; i++) {
      const s = frames[i], b = hots[i];
      toCam.copy(camera.position).sub(s.center);
      if (sheetOpen || toCam.length() > 11 || toCam.dot(s.n) < 0.3) { b.style.display = 'none'; continue; }
      hv.set(s.w / 2 + 0.15, s.h / 2 + 0.15, 0.1); s.grp.localToWorld(hv); hv.project(camera);
      if (hv.z > 1 || Math.abs(hv.x) > 1.05 || Math.abs(hv.y) > 1.05) { b.style.display = 'none'; continue; }
      b.style.display = 'block';
      b.style.transform = 'translate(' + ((hv.x + 1) / 2 * VW).toFixed(1) + 'px,' + ((1 - hv.y) / 2 * VH).toFixed(1) + 'px)';
    }
  }

  // 每一幀由 main.js 呼叫，帶入 navigation.update() 的結果
  function update(state) {
    if (state.mode === 'tour') {
      prog.style.width = (state.progress * 100).toFixed(2) + '%';
      if (state.near && state.index !== capIdx) renderCap(state.index);
      cap.classList.toggle('on', state.near && !sheetOpen);
    } else updateHots();
  }
  function resize(vw, vh) { VW = vw; VH = vh; }

  /* ---------- 右上按鈕：訪客看到「登入」，管理員（或本機模式）看到「上傳作品」 ---------- */
  function updateAuthUI() {
    const b = $('#upTop');
    if (canEdit()) { b.innerHTML = '＋<span> 上傳作品</span>'; b.setAttribute('aria-label', '上傳作品'); }
    else { b.textContent = '登入'; b.setAttribute('aria-label', '管理員登入'); }
    refreshCaption();
  }
  repo.onAuthChange(updateAuthUI);
  $('#upTop').onclick = () => {
    if (!canEdit()) { openLogin(); return; }
    let i = 0;
    for (let k = 0; k < N; k++) if (!works[k].img) { i = k; break; }
    openSheet(i, true);
  };

  /* ---------- 側邊面板 ---------- */
  function setPending(p) { if (pending && pending.url) URL.revokeObjectURL(pending.url); pending = p; }
  function openSheet(i, edit) {
    if (edit && !canEdit()) { openLogin(); return; }
    if (!sheetOpen) lastFocus = document.activeElement;
    sheetOpen = true; setPending(null);
    sheet.classList.add('on'); veil.classList.add('on'); nav().clearInput();
    if (i === 'login') renderLogin(); else if (edit) renderEdit(i); else renderView(i);
    sheet.scrollTop = 0;
    const f = sheet.querySelector(i === 'login' ? '#lEmail' : edit ? '#fTitle' : '.x');
    if (f && !isTouch) f.focus();
  }
  function closeSheet() {
    sheetOpen = false; sheet.classList.remove('on'); veil.classList.remove('on');
    if (lastFocus && lastFocus.focus) try { lastFocus.focus({ preventScroll: true }); } catch { }
  }
  veil.onclick = closeSheet;
  const openLogin = () => openSheet('login', false);

  window.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    if (isCalibrating()) cancelCalibration(); else if (sheetOpen) closeSheet();
  });

  function renderLogin() {
    sheet.innerHTML = '<button class="x" aria-label="關閉">×</button><div class="no">管理員</div><h3>登入後上傳作品</h3>' +
      '<p class="desc" style="margin-bottom:6px">所有人都能參觀；只有展間的管理員可以更換作品。</p>' +
      '<form id="lf" novalidate><label for="lEmail">Email</label><input type="text" inputmode="email" autocomplete="username" id="lEmail" maxlength="120">' +
      '<label for="lPass">密碼</label><input type="password" autocomplete="current-password" id="lPass" maxlength="72">' +
      '<div class="err" id="lErr" role="alert"></div>' +
      '<div class="acts"><button class="b" type="submit">登入</button><button class="b o" type="button" data-a="signup">第一次使用：建立帳號</button></div></form>' +
      '<p class="note">第一個建立帳號並登入的人會成為這個展間唯一的管理員。建立帳號後會收到一封確認信，點信裡的連結再回來登入（連結開出來的頁面打不開是正常的）。</p>';
    const err = $('#lErr'), form = $('#lf');
    const show = (t, ok) => { err.style.color = ok ? '#3b6b3b' : ''; err.textContent = t; };
    function val() {
      const email = $('#lEmail').value.trim(), password = $('#lPass').value;
      if (!/^\S+@\S+\.\S+$/.test(email)) { show('請輸入 Email。'); return null; }
      if (password.length < 8) { show('密碼至少 8 個字元。'); return null; }
      return { email, password };
    }
    const busy = b => form.querySelectorAll('button').forEach(x => { x.disabled = b; });
    function after(ok) {
      if (ok) { closeSheet(); toast('已登入，可以上傳與更換作品'); }
      else { busy(false); show('這個帳號不是管理員，沒有上傳權限。'); }
    }
    function msg(e) {
      const c = e.code || '';
      return c === 'invalid_credentials' ? 'Email 或密碼不對。' : c === 'email_not_confirmed' ? '請先點確認信裡的連結，再回來登入。' :
        c === 'user_already_exists' ? '這個 Email 已經建立過帳號，請直接登入。' : /rate|429/i.test(c + e.message) ? '嘗試太多次，請稍後再試。' : '沒有成功：' + e.message;
    }
    form.onsubmit = ev => {
      ev.preventDefault(); show('');
      const v = val(); if (!v) return;
      busy(true);
      repo.signIn(v.email, v.password).then(after).catch(e => { busy(false); show(msg(e)); });
    };
    sheet.onclick = ev => {
      const b = ev.target.closest('button'); if (!b) return;
      if (b.classList.contains('x')) { closeSheet(); return; }
      if (b.dataset.a === 'signup') {
        show(''); const v = val(); if (!v) return;
        busy(true);
        repo.signUp(v.email, v.password)
          .then(r => { if (r.signedIn) return after(r.isAdmin); busy(false); show('確認信已寄出。點信裡的連結後，回來按「登入」。', true); })
          .catch(e => { busy(false); show(msg(e)); });
      }
    };
  }

  // 資訊面板的預覽圖：已上傳的用原圖，示範畫用 canvas
  function artURL(i) {
    if (works[i].img) return works[i].img;
    try { return frames[i].art.material.map.image.toDataURL('image/jpeg', 0.8); } catch { return ''; }
  }
  function renderView(i) {
    const m = works[i];
    sheet.innerHTML = '<button class="x" aria-label="關閉">×</button><img class="pv" alt="" src="' + artURL(i) + '">' +
      '<div class="no">作品 ' + two(i + 1) + '</div><h3>' + esc(m.title || '未命名') + '</h3>' +
      '<div class="by">' + esc([m.artist, m.year].filter(Boolean).join(' · ')) + '</div><div class="med">' + esc(m.medium) + '</div>' +
      '<p class="desc">' + esc(m.desc) + '</p><div class="acts">' + (canEdit() ? '<button class="b" data-a="edit">更換／編輯作品</button>' : '') + '<button class="b o" data-a="close">關閉</button></div>';
    sheet.onclick = ev => {
      const b = ev.target.closest('button'); if (!b) return;
      if (b.dataset.a === 'edit') openSheet(i, true); else closeSheet();
    };
  }

  function afterChange(i) { nav().rebuild(); refreshCaption(); if (nav().mode === 'tour') nav().goToSlot(i); }

  function renderEdit(i) {
    const m = works[i], isDef = !m.img && isDefaultDesc(m.desc);
    let opts = '';
    for (let k = 0; k < N; k++) opts += '<option value="' + k + '"' + (k === i ? ' selected' : '') + '>第 ' + (k + 1) + ' 號畫框' + (k === N - 1 ? '（端牆大幅）' : '') + (works[k].img ? ' · 已掛你的作品' : '') + '</option>';
    sheet.innerHTML = '<button class="x" aria-label="關閉">×</button><div class="no">上傳作品</div><h3>掛上你的作品</h3>' +
      '<form id="f" novalidate><label for="fSlot">畫框位置</label><select id="fSlot">' + opts + '</select>' +
      '<label>作品圖片</label><div class="drop' + (m.img ? ' has' : '') + '" id="drop" role="button" tabindex="0">' + (m.img ? '已有圖片，點這裡可更換' : '點這裡選擇圖片（JPG／PNG）') + '</div>' +
      '<input type="file" id="fFile" accept="image/*" hidden>' +
      '<label for="fTitle">標題</label><input type="text" id="fTitle" maxlength="60" value="' + esc(isDef ? '' : m.title) + '" placeholder="作品名稱">' +
      '<div class="two"><div><label for="fArtist">作者</label><input type="text" id="fArtist" maxlength="40" value="' + esc(isDef ? '' : m.artist) + '"></div>' +
      '<div><label for="fYear">年份</label><input type="text" id="fYear" maxlength="20" value="' + esc(m.year) + '"></div></div>' +
      '<label for="fMed">媒材／尺寸</label><input type="text" id="fMed" maxlength="60" value="' + esc(isDef ? '' : m.medium) + '" placeholder="例：壓克力、畫布，60 × 80 cm">' +
      '<label for="fDesc">作品介紹</label><textarea id="fDesc" maxlength="600" placeholder="這件作品想說什麼？">' + esc(isDef ? '' : m.desc) + '</textarea>' +
      '<div class="err" id="fErr" role="alert"></div>' +
      '<div class="acts"><button class="b" type="submit">儲存並掛上</button><button class="b o" type="button" data-a="close">取消</button>' +
      (isDef ? '' : '<button class="b t" type="button" data-a="reset">恢復示範作品</button>') + (repo.isRemote ? '<button class="b t" type="button" data-a="logout">登出</button>' : '') + '</div></form>' +
      '<p class="note">' + (repo.isRemote ? '作品會存到共用空間，所有打開這個網站的人都看得到。' : '作品只存在你這台裝置的瀏覽器裡，其他人打開這個頁面看不到，換裝置或清除瀏覽資料後也會消失。') + '</p>';
    const file = $('#fFile'), drop = $('#drop'), err = $('#fErr');
    const idleText = () => pending ? '已選擇圖片，點這裡可重選' : m.img ? '已有圖片，點這裡可更換' : '點這裡選擇圖片（JPG／PNG）';
    if (pending) { drop.classList.add('has'); drop.textContent = '已選擇圖片'; }
    drop.onclick = () => file.click();
    drop.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); file.click(); } };
    file.onchange = () => {
      const f = file.files && file.files[0]; if (!f) return;
      err.textContent = ''; drop.textContent = '處理中…';
      fileToImage(f).then(openCalibrator).then(blob => {
        file.value = '';
        if (!blob) { drop.textContent = idleText(); return; }
        setPending({ blob, url: URL.createObjectURL(blob) });
        drop.classList.add('has'); drop.textContent = '已校正：' + f.name;
      }).catch(() => { setPending(null); drop.textContent = '點這裡選擇圖片（JPG／PNG）'; err.textContent = '這個檔案讀不出來，請換一張 JPG 或 PNG。'; });
    };
    // 換畫框位置時保留已校正的圖片
    $('#fSlot').onchange = e => renderEdit(+e.target.value);
    sheet.onclick = ev => {
      const b = ev.target.closest('button'); if (!b) return;
      if (b.classList.contains('x') || b.dataset.a === 'close') closeSheet();
      else if (b.dataset.a === 'logout') { repo.signOut(); closeSheet(); toast('已登出'); }
      else if (b.dataset.a === 'reset') {
        b.disabled = true;
        repo.deleteArtwork(i).then(() => { works[i] = defaultMeta(i); applyImage(i, genArt(i)); drawPlacard(i); afterChange(i); closeSheet(); })
          .catch(() => { b.disabled = false; err.textContent = '移除失敗，請稍後再試。'; });
      }
    };
    $('#f').onsubmit = function (ev) {
      ev.preventDefault();
      const img = pending ? pending.url : m.img;
      if (!img) { err.textContent = '請先選一張作品圖片。'; return; }
      const meta = { title: $('#fTitle').value.trim() || '未命名', artist: $('#fArtist').value.trim(), year: $('#fYear').value.trim(), medium: $('#fMed').value.trim(), desc: $('#fDesc').value.trim(), img: m.img };
      const btn = this.querySelector('button[type=submit]');
      const fail = t => { btn.disabled = false; btn.textContent = '儲存並掛上'; err.textContent = t; };
      btn.disabled = true; btn.textContent = repo.isRemote ? '上傳中…' : '儲存中…'; err.textContent = '';
      const blob = pending ? pending.blob : null;
      function done(saved, im) { works[i] = saved; applyImage(i, im); drawPlacard(i); afterChange(i); closeSheet(); }
      loadImg(img).then(im => repo.saveArtwork(i, blob, meta).then(saved => done(saved, im), e => {
        if (repo.isRemote) { fail('上傳到共用空間失敗，請稍後再試。'); console.warn(e); }
        else { done({ ...meta, img }, im); pending = null; toast('這個瀏覽器無法儲存，重新整理後作品會消失'); }
      }), () => fail('圖片載入失敗，請再選一次。'));
    };
  }

  const isBlocked = () => sheetOpen || isCalibrating();
  return { update, resize, toast, onModeChange, updateAuthUI, refreshCaption, renderCap, isBlocked, openSheet };
}

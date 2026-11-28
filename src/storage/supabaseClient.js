// Supabase：管理員登入（Auth）、作品資料（REST）、作品圖片（Storage）。
// 只用 fetch 直接呼叫 REST API，不需要額外載入 supabase-js。

const SESSION_KEY = 'gallery-auth';

function apiError(message, code) {
  const e = new Error(message);
  e.code = code || '';
  return e;
}

export function createSupabaseClient({ supabaseUrl, supabaseKey, bucket }) {
  const SB = String(supabaseUrl).replace(/\/+$/, '');
  const KEY = String(supabaseKey);
  const BUCKET = bucket || 'artworks';
  const listeners = new Set();
  let isAdmin = false;
  let session = null;
  try { session = JSON.parse(localStorage.getItem(SESSION_KEY) || 'null'); } catch { session = null; }

  // 讀取帶公開金鑰；寫入另外帶管理員登入後的 token
  function headers(extra = {}, token = null) {
    const h = { apikey: KEY, ...extra };
    if (token) h.Authorization = 'Bearer ' + token;
    else if (!/^sb_/.test(KEY)) h.Authorization = 'Bearer ' + KEY; // 舊版 anon JWT 金鑰也要放在 Authorization
    return h;
  }
  async function ok(res) {
    if (!res.ok) throw apiError('HTTP ' + res.status + ' ' + (await res.text()).slice(0, 140), String(res.status));
    return res;
  }
  function saveSession() {
    try {
      if (session) localStorage.setItem(SESSION_KEY, JSON.stringify(session));
      else localStorage.removeItem(SESSION_KEY);
    } catch { /* 無痕模式等情況下存不了，登入狀態只維持到關閉分頁 */ }
  }
  function setSession(j) {
    session = { access_token: j.access_token, refresh_token: j.refresh_token, expires_at: Date.now() + (j.expires_in || 3600) * 1000 };
    saveSession();
  }
  function emit() { const s = getSession(); listeners.forEach(fn => fn(s)); }

  async function authPost(path, body) {
    const res = await fetch(SB + '/auth/v1/' + path, {
      method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json' }, body: JSON.stringify(body)
    });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) throw apiError(j.msg || j.error_description || j.message || ('HTTP ' + res.status), j.error_code || j.error || '');
    return j;
  }
  // 目前有效的 access token；快過期就自動換新，換不到就登出
  async function token() {
    if (!session) return null;
    if (Date.now() < session.expires_at - 60000) return session.access_token;
    try {
      setSession(await authPost('token?grant_type=refresh_token', { refresh_token: session.refresh_token }));
      return session.access_token;
    } catch {
      signOut();
      return null;
    }
  }
  async function needToken() {
    const t = await token();
    if (!t) throw apiError('not signed in', 'not_signed_in');
    return t;
  }

  // 第一個呼叫 claim_admin 的帳號會成為唯一的管理員；之後它只回報「你是不是那個帳號」
  async function refreshAdmin() {
    let v = false;
    try {
      const t = await token();
      if (t) {
        const res = await ok(await fetch(SB + '/rest/v1/rpc/claim_admin', { method: 'POST', headers: headers({ 'Content-Type': 'application/json' }, t), body: '{}' }));
        v = (await res.json()) === true;
      }
    } catch { v = false; }
    isAdmin = v;
    emit();
    return v;
  }

  async function signIn(email, password) {
    setSession(await authPost('token?grant_type=password', { email, password }));
    const admin = await refreshAdmin();
    if (!admin) signOut();
    return admin;
  }
  // 回傳 { signedIn, isAdmin }；需要先點確認信時 signedIn 為 false
  async function signUp(email, password) {
    const j = await authPost('signup', { email, password });
    if (!j.access_token) return { signedIn: false, isAdmin: false };
    setSession(j);
    const admin = await refreshAdmin();
    if (!admin) signOut();
    return { signedIn: true, isAdmin: admin };
  }
  function signOut() { session = null; isAdmin = false; saveSession(); emit(); }
  function getSession() { return { remote: true, signedIn: !!session, isAdmin }; }
  function onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); }

  async function fetchRows() {
    const res = await ok(await fetch(SB + '/rest/v1/works?select=*', { headers: headers() }));
    return res.json();
  }
  // 上傳檔案（圖片或 .glb）並回傳公開網址
  async function uploadAsset(slot, blob) {
    const glb = blob.type === 'model/gltf-binary';
    const ext = glb ? 'glb' : blob.type === 'image/webp' ? 'webp' : blob.type === 'image/png' ? 'png' : 'jpg';
    const path = 'slot-' + slot + '-' + Date.now() + '.' + ext;
    const t = await needToken();
    await ok(await fetch(SB + '/storage/v1/object/' + BUCKET + '/' + path, { method: 'POST', headers: headers({ 'Content-Type': blob.type || 'image/jpeg' }, t), body: blob }));
    return SB + '/storage/v1/object/public/' + BUCKET + '/' + path;
  }
  async function upsertRow(row) {
    const t = await needToken();
    await ok(await fetch(SB + '/rest/v1/works?on_conflict=slot', {
      method: 'POST', headers: headers({ 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates,return=minimal' }, t), body: JSON.stringify(row)
    }));
  }
  async function deleteRow(slot) {
    const t = await needToken();
    await ok(await fetch(SB + '/rest/v1/works?slot=eq.' + slot, { method: 'DELETE', headers: headers({}, t) }));
  }

  return { signIn, signUp, signOut, refreshAdmin, getSession, onChange, fetchRows, uploadAsset, upsertRow, deleteRow };
}

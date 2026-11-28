// 統一的作品資料介面。config.js 填了 Supabase 就存雲端（所有訪客看到同一批作品），
// 留空就存在這個瀏覽器。3D 展廳與上傳視窗只透過這裡存取，不需要知道背後是哪一種。
//
// 作品資料（artwork）的形狀：{ title, artist, year, medium, desc, img }，img 是可以直接載入的圖片網址。
import { createSupabaseClient } from './supabaseClient.js';
import * as local from './indexedDbClient.js';

const FIELDS = ['title', 'artist', 'year', 'medium', 'desc'];
const pick = m => Object.fromEntries(FIELDS.map(k => [k, m[k] || '']));

export function createRepository(config = {}) {
  const remote = !!(config.supabaseUrl && config.supabaseKey);
  const sb = remote ? createSupabaseClient(config) : null;
  const objectUrls = {}; // 本機模式：slot → 目前使用中的 blob: 網址（換圖時釋放舊的）

  function localUrl(slot, rec) {
    if (objectUrls[slot]) { URL.revokeObjectURL(objectUrls[slot]); delete objectUrls[slot]; }
    if (rec && rec.blob) return (objectUrls[slot] = URL.createObjectURL(rec.blob));
    return rec ? rec.img || null : null;
  }

  // 回傳 { [slot]: artwork }
  async function fetchAllArtworks() {
    const out = {};
    if (remote) {
      for (const w of await sb.fetchRows()) out[w.slot] = { ...pick({ ...w, desc: w.description }), img: w.image_url };
    } else {
      const all = await local.getAllRecords();
      for (const k of Object.keys(all)) if (all[k]) out[k] = { ...pick(all[k]), img: localUrl(+k, all[k]) };
    }
    return out;
  }

  // blob：新圖片（Blob）；null 表示只改文字、沿用 metadata.img 原本的圖片。回傳存好的 artwork。
  async function saveArtwork(slot, blob, metadata) {
    const meta = pick(metadata);
    if (remote) {
      const url = blob ? await sb.uploadImage(slot, blob) : metadata.img;
      if (!url) throw new Error('沒有圖片');
      await sb.upsertRow({
        slot, title: meta.title, artist: meta.artist, year: meta.year, medium: meta.medium, description: meta.desc,
        image_url: url, updated_at: new Date().toISOString()
      });
      return { ...meta, img: url };
    }
    let rec;
    if (blob) rec = { ...meta, blob };
    else {
      const old = await local.getRecord(slot);
      rec = { ...meta, blob: old && old.blob, img: old && old.img };
    }
    await local.putRecord(slot, rec);
    return { ...meta, img: blob ? localUrl(slot, rec) : metadata.img };
  }

  async function deleteArtwork(slot) {
    if (remote) await sb.deleteRow(slot);
    else { await local.deleteRecord(slot); localUrl(slot, null); }
  }

  // 登入狀態：本機模式不需要登入，任何人都能改自己瀏覽器裡的作品
  const getAuthSession = () => (remote ? sb.getSession() : { remote: false, signedIn: false, isAdmin: false });
  const canEdit = () => !remote || sb.getSession().isAdmin;

  return {
    isRemote: remote,
    fetchAllArtworks, saveArtwork, deleteArtwork, getAuthSession, canEdit,
    signIn: (email, password) => sb.signIn(email, password),
    signUp: (email, password) => sb.signUp(email, password),
    signOut: () => { if (sb) sb.signOut(); },
    refreshAuth: () => (sb && sb.getSession().signedIn ? sb.refreshAdmin() : Promise.resolve(false)),
    onAuthChange: fn => (sb ? sb.onChange(fn) : () => {})
  };
}

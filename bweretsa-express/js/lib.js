// Shared helpers: database client, safe HTML, dialogs, cart, uploads, CSV, offline queue.
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config.js?v=34';

export const configured = !String(SUPABASE_URL).startsWith('PASTE') && !String(SUPABASE_ANON_KEY).startsWith('PASTE');
export const sb = configured && window.supabase
  ? window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } })
  : null;

export const state = {
  session: null, customer: null, role: 'customer', isStaff: false,
  settings: {}, fares: {}, markets: [], levels: [], catalog: [],
  notifs: [], unread: 0,
};
// What each staff role may open (the database enforces this too)
export const ROLE_LABEL = { owner: 'Owner', manager: 'Manager', order_staff: 'Order staff', catalogue_staff: 'Catalogue staff', customer: 'Customer' };
export function can(area) {
  const r = state.role;
  if (r === 'owner') return true;
  if (r === 'manager') return !['staff', 'audit'].includes(area);
  if (r === 'order_staff') return ['orders', 'messages', 'customers'].includes(area);
  if (r === 'catalogue_staff') return ['products', 'categories'].includes(area);
  return false;
}
export const isAdminRole = () => ['owner', 'manager'].includes(state.role);

// ---------- safe HTML: values inside h`...` are escaped automatically ----------
const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ESC[c]);
class Raw { constructor(s) { this.s = s; } toString() { return this.s; } }
export const raw = (s) => new Raw(String(s ?? ''));
function part(v) {
  if (v instanceof Raw) return v.s;
  if (Array.isArray(v)) return v.map(part).join('');
  if (v === null || v === undefined || v === false) return '';
  return esc(v);
}
// Lets lists of ready-made HTML (for example <option> rows built with esc()) go inside h`...` without being escaped again.
Object.defineProperty(Array.prototype, 'joinRaw', { value() { return raw(this.join('')); }, enumerable: false });
export function h(strings, ...vals) {
  let out = '';
  strings.forEach((s, i) => { out += s; if (i < vals.length) out += part(vals[i]); });
  return new Raw(out);
}
export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
export function on(root, type, selector, fn) {
  root.addEventListener(type, (e) => {
    const el = e.target.closest(selector);
    if (el && root.contains(el)) fn(e, el);
  });
}

// ---------- formatting ----------
export const mwk = (n) => 'MWK ' + Math.round(Number(n) || 0).toLocaleString('en-US');
export const num = (n) => (Math.round((Number(n) || 0) * 100) / 100).toLocaleString('en-US');
export const fmtDate = (d) => (d ? new Date(String(d).length === 10 ? d + 'T00:00:00' : d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '');
export const fmtTime = (d) => (d ? new Date(d).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) : '');
export const fmtDateTime = (d) => (d ? `${fmtDate(d)}, ${fmtTime(d)}` : '');
export const isoDate = (d = new Date()) => { const z = new Date(d.getTime() - d.getTimezoneOffset() * 60000); return z.toISOString().slice(0, 10); };
export function nextSaturday(from = new Date()) {
  const d = new Date(from); d.setDate(d.getDate() + ((6 - d.getDay() + 7) % 7)); return isoDate(d);
}
// Customer-facing steps follow the blueprint: Pending, Bought, In Transit, Delivered
export const STATUSES = ['new', 'bought', 'on_the_way', 'delivered', 'cancelled'];
export const STATUS_LABEL = { new: 'Pending', confirmed: 'Confirmed', bought: 'Bought', on_the_way: 'In Transit', delivered: 'Delivered', paid: 'Delivered and paid', cancelled: 'Cancelled' };
export const STEPS = ['new', 'bought', 'on_the_way', 'delivered'];
export const PAY_LABEL = { cash: 'Cash on delivery', airtel_money: 'Airtel Money', tnm_mpamba: 'TNM Mpamba' };
export const statusBadge = (s) => h`<span class="badge st-${s}">${STATUS_LABEL[s] || s}</span>`;
export const UNITS = ['kg', 'bag', 'piece', 'bunch', 'litre', 'bottle', 'packet', 'other'];
export const AVAIL_LABEL = { available: 'Available', limited: 'Limited stock', out: 'Out of stock' };

// ---------- navigation ----------
export const go = (path) => { location.hash = '#' + path; };
export function hashParts() {
  const r = location.hash.replace(/^#/, '') || '/';
  const [path, query = ''] = r.split('?');
  return { path, query: Object.fromEntries(new URLSearchParams(query)) };
}

// ---------- toast and dialogs ----------
export function toast(msg, type = 'info') {
  let box = document.getElementById('toasts');
  if (!box) { box = document.createElement('div'); box.id = 'toasts'; box.setAttribute('aria-live', 'polite'); document.body.appendChild(box); }
  const t = document.createElement('div');
  t.className = 'toast ' + type; t.textContent = msg; box.appendChild(t);
  setTimeout(() => t.remove(), type === 'error' ? 6000 : 3500);
}
export function modal(title, body, { wide = false } = {}) {
  const ov = document.createElement('div');
  ov.className = 'overlay';
  ov.innerHTML = `<div class="dialog ${wide ? 'wide' : ''}" role="dialog" aria-modal="true"><div class="dialog-head"><h3>${esc(title)}</h3><button class="icon-btn" data-close aria-label="Close">&times;</button></div><div class="dialog-body"></div></div>`;
  const bodyEl = ov.querySelector('.dialog-body');
  if (body instanceof Node) bodyEl.appendChild(body); else bodyEl.innerHTML = String(body);
  const close = () => ov.remove();
  ov.addEventListener('click', (e) => { if (e.target === ov || e.target.closest('[data-close]')) close(); });
  document.body.appendChild(ov);
  return { el: bodyEl, close };
}
export function confirmBox(message, yes = 'Yes', title = 'Please confirm') {
  return new Promise((resolve) => {
    const m = modal(title, h`<p>${message}</p><div class="row end"><button class="btn ghost" data-no>Cancel</button><button class="btn" data-yes>${yes}</button></div>`);
    m.el.addEventListener('click', (e) => {
      if (e.target.closest('[data-yes]')) { m.close(); resolve(true); }
      if (e.target.closest('[data-no]')) { m.close(); resolve(false); }
    });
    m.el.closest('.overlay').addEventListener('click', (e) => { if (e.target.classList.contains('overlay')) resolve(false); });
  });
}
export function errMsg(e) { return (e && (e.message || e.error_description || e.details)) || 'Something went wrong. Please try again.'; }
export async function guard(btn, fn) {
  if (btn) { btn.disabled = true; btn.dataset.t = btn.textContent; btn.textContent = 'Please wait...'; }
  try { return await fn(); } catch (e) { console.error(e); toast(errMsg(e), 'error'); } finally { if (btn) { btn.disabled = false; btn.textContent = btn.dataset.t; } }
}

// ---------- cart (kept on the phone until the order is sent) ----------
const CKEY = 'bx_cart_v1';
export const cart = {
  get() { try { return JSON.parse(localStorage.getItem(CKEY) || '[]'); } catch { return []; } },
  save(list) { localStorage.setItem(CKEY, JSON.stringify(list)); window.dispatchEvent(new Event('cartchange')); },
  add(item) {
    const list = this.get();
    const key = item.product_id ? 'p:' + item.product_id : 'c:' + String(item.name).trim().toLowerCase() + '|' + (item.unit || '');
    const hit = list.find((x) => x.key === key);
    if (hit) hit.qty = Math.round((Number(hit.qty) + Number(item.qty || 1)) * 100) / 100;
    else list.push({ key, product_id: item.product_id || null, name: item.name, unit: item.unit || 'piece', qty: Number(item.qty || 1), market: item.market || '', note: item.note || '', image: item.image || '' });
    this.save(list);
  },
  setQty(key, qty) { const l = this.get(); const i = l.find((x) => x.key === key); if (i) { i.qty = Math.max(0.5, Number(qty) || 1); this.save(l); } },
  remove(key) { this.save(this.get().filter((x) => x.key !== key)); },
  clear() { this.save([]); },
  count() { return this.get().length; },
};

// ---------- uploads ----------
export async function compressImage(file, maxW = 1280, q = 0.8) {
  if (!file.type.startsWith('image/') || file.type === 'image/svg+xml' || file.type === 'image/gif') return file;
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, maxW / bmp.width);
    const c = document.createElement('canvas');
    c.width = Math.round(bmp.width * scale); c.height = Math.round(bmp.height * scale);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', q));
    if (!blob) return file;
    return new File([blob], file.name.replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' });
  } catch { return file; }
}
export async function uploadFile(bucket, folder, file, { compress = true } = {}) {
  const f = compress ? await compressImage(file) : file;
  const ext = ((f.name.split('.').pop() || 'bin').toLowerCase()).replace(/[^a-z0-9]/g, '') || 'bin';
  const path = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const { error } = await sb.storage.from(bucket).upload(path, f, { contentType: f.type || undefined, upsert: false });
  if (error) throw error;
  return path;
}
export const publicUrl = (bucket, path) => (path ? sb.storage.from(bucket).getPublicUrl(path).data.publicUrl : '');
export async function signedUrl(bucket, path) {
  if (!path) return '';
  const { data } = await sb.storage.from(bucket).createSignedUrl(path, 3600);
  return data ? data.signedUrl : '';
}
/** Upload to the public bucket and return the full public address */
export async function uploadPublic(folder, file, opts) { return publicUrl('public-media', await uploadFile('public-media', folder, file, opts)); }
export async function removePublicFile(url) {
  const m = String(url || '').match(/\/public-media\/(.+)$/);
  if (m) await sb.storage.from('public-media').remove([decodeURIComponent(m[1])]);
}

// ---------- CSV ----------
export function toCSV(rows) {
  const cols = [...new Set(rows.flatMap((r) => Object.keys(r)))];
  const q = (v) => {
    if (v === null || v === undefined) return '';
    const s = typeof v === 'object' ? JSON.stringify(v) : String(v);
    return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  };
  return [cols.join(','), ...rows.map((r) => cols.map((c) => q(r[c])).join(','))].join('\r\n');
}
export function downloadText(name, text, type = 'text/csv') {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['\ufeff' + text], { type: type + ';charset=utf-8' }));
  a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
export function downloadCSV(name, rows) {
  if (!rows || !rows.length) { toast('Nothing to export yet'); return; }
  downloadText(name, toCSV(rows));
  sb.rpc('log_event', { p_action: 'export', p_details: name }).then(() => {}, () => {});
}
export async function fetchAll(table, select = '*', build = (q) => q) {
  const out = []; const size = 1000;
  for (let from = 0; ; from += size) {
    const { data, error } = await build(sb.from(table).select(select)).range(from, from + size - 1);
    if (error) throw error;
    out.push(...data);
    if (data.length < size) break;
  }
  return out;
}
export const debounce = (fn, ms = 300) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };

// ---------- offline queue (orders and messages wait until the phone is online) ----------
const QKEY = 'bx_queue_v1';
const handlers = {};
export const queue = {
  all() { try { return JSON.parse(localStorage.getItem(QKEY) || '[]'); } catch { return []; } },
  save(list) { localStorage.setItem(QKEY, JSON.stringify(list)); },
  add(type, payload) { const l = this.all(); l.push({ id: Date.now() + Math.random(), type, payload }); this.save(l); },
  register(type, fn) { handlers[type] = fn; },
  async flush() {
    if (!navigator.onLine) return 0;
    let done = 0;
    for (const item of this.all()) {
      try { await handlers[item.type]?.(item.payload); this.save(this.all().filter((x) => x.id !== item.id)); done++; }
      catch (e) { console.warn('Queue item failed, will retry', e); break; }
    }
    if (done) toast(`${done} waiting item(s) sent.`, 'success');
    return done;
  },
};
export function loadScript(src) {
  return new Promise((res, rej) => {
    if ([...document.scripts].some((s) => s.src === src)) return res();
    const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('Could not load ' + src)); document.head.appendChild(s);
  });
}
/** Open WhatsApp with a ready message. The person must press Send inside WhatsApp. */
export function waLink(number, text) {
  let d = String(number || '').replace(/[^\d]/g, '');
  if (d.startsWith('00')) d = d.slice(2);
  if (d.startsWith('0')) d = '265' + d.slice(1);
  return `https://wa.me/${d}?text=${encodeURIComponent(text)}`;
}

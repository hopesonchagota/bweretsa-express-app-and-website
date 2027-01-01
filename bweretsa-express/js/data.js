// Loads shared reference data (settings, fares, markets...) and gives easy access to it.
import { sb, state } from './lib.js?v=36';
import { levelFor, orderFee } from './pricing.js?v=36';

const PUBLIC_CACHE_KEY = 'bx_public_cache_v1';

export function restorePublicData() {
  try {
    const raw = localStorage.getItem(PUBLIC_CACHE_KEY);
    if (!raw) return false;
    const saved = JSON.parse(raw);
    if (!saved || typeof saved !== 'object') return false;
    if (saved.settings) state.settings = saved.settings;
    if (Array.isArray(saved.markets)) state.markets = saved.markets;
    if (saved.fares) state.fares = saved.fares;
    if (Array.isArray(saved.levels)) state.levels = saved.levels;
    if (Array.isArray(saved.catalog)) state.catalog = saved.catalog;
    return true;
  } catch {
    return false;
  }
}

export async function loadPublicData() {
  const [s, m, f, l, c] = await Promise.all([
    sb.from('settings').select('*'),
    sb.from('markets').select('*').eq('active', true).order('sort'),
    sb.from('fares').select('*'),
    sb.from('loyalty_levels').select('*').order('min_orders'),
    sb.from('items_catalog').select('*').eq('active', true).order('name'),
  ]);
  for (const r of [s, m, f, l, c]) if (r.error) throw r.error;
  state.settings = Object.fromEntries(s.data.map((r) => [r.key, r.value]));
  state.markets = m.data;
  state.fares = Object.fromEntries(f.data.map((r) => [r.leg, { cheap: Number(r.cheap), normal: Number(r.normal), label: r.label }]));
  state.levels = l.data.map((x) => ({ ...x, min_orders: Number(x.min_orders), discount_percent: Number(x.discount_percent) }));
  state.catalog = c.data;
  try {
    localStorage.setItem(PUBLIC_CACHE_KEY, JSON.stringify({
      settings: state.settings,
      markets: state.markets,
      fares: state.fares,
      levels: state.levels,
      catalog: state.catalog,
    }));
  } catch { /* ignore quota issues */ }
}
export const setting = (k, d = '') => (state.settings[k] !== undefined && state.settings[k] !== null ? state.settings[k] : d);
export const flag = (k, d = 'off') => setting(k, d) === 'on';
export const fareMode = () => setting('fare_setting', 'average');
export const feeShare = () => parseFloat(setting('customer_fee_share', '0.5')) || 0.5;
export const marketName = (key) => (state.markets.find((m) => m.key === key) || {}).name || key || '';
export const feeFor = (markets, discountPct = 0, extra = 0) =>
  orderFee({ markets, fares: state.fares, mode: fareMode(), share: feeShare(), discountPct, extra });
export const levelInfo = (count, override = null) => levelFor(count, state.levels, override);

/** Intro video settings, or null when no video is set */
export function introVideo() {
  const src = setting('intro_video_source', 'none');
  const link = setting('intro_video_url');
  const file = setting('intro_video_file_url');
  const meta = { title: setting('intro_video_title', 'Watch: how Bweretsa Express works'), description: setting('intro_video_description'), poster: setting('intro_video_poster_url'), transcript: setting('intro_video_transcript') };
  if (src === 'link' && link) return { kind: 'link', url: link, ...meta };
  if (src === 'file' && file) return { kind: 'file', url: file, ...meta };
  return null;
}
export function parseVideoLink(url) {
  const yt = String(url).match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/))([\w-]{11})/);
  if (yt) return { provider: 'youtube', id: yt[1] };
  const vm = String(url).match(/vimeo\.com\/(?:video\/)?(\d+)/);
  if (vm) return { provider: 'vimeo', id: vm[1] };
  return null;
}

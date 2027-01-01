// ---------------------------------------------------------------
// STEP 1 OF SETUP: paste your two Supabase values here.
// Supabase > Project Settings > API
//   Project URL        -> SUPABASE_URL
//   anon / public key  -> SUPABASE_ANON_KEY   (this key is safe to publish)
// Never paste the "service_role" key here.
// ---------------------------------------------------------------
export const SUPABASE_URL = 'https://weissmutyzxasnyjnidx.supabase.co';
export const SUPABASE_ANON_KEY = 'sb_publishable_4CdACZXP2iyJZwCh-2JdcQ_hHY76f_T';

export const SITE_NAME = 'Bweretsa Express';
export const TAGLINE = 'Shop. Order. Get it delivered.';
export const SLOGAN = 'You place an order for me, I move, I deliver.';

// Live Node.js backend used for email alerts when running inside the standalone Android APK.
export const API_BASE_URL = 'https://bweretsa-express-api.onrender.com';
export const isNativeApp = () => Boolean(
  (typeof window !== 'undefined' && window.Capacitor && typeof window.Capacitor.isNativePlatform === 'function' && window.Capacitor.isNativePlatform())
  || (typeof location !== 'undefined' && (location.protocol === 'capacitor:' || location.protocol === 'file:'))
  || (typeof location !== 'undefined' && location.hostname === 'localhost' && !location.port)
);
export const apiUrl = (path) => {
  const onOldStatic = typeof location !== 'undefined' && location.hostname === 'bweretsa-express.onrender.com';
  return isNativeApp() || onOldStatic ? `${API_BASE_URL}${path}` : path;
};

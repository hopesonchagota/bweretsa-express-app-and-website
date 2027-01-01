// Bweretsa Express: starts the app, shows the menu, and moves between pages.
import { sb, state, configured, h, raw, esc, $, $$, go, hashParts, toast, queue, errMsg, fmtDateTime, cart, can } from './lib.js?v=36';
import { loadPublicData, restorePublicData, setting, introVideo } from './data.js?v=36';
import { SITE_NAME, TAGLINE, isNativeApp, apiUrl } from './config.js?v=36';
import { notifPermission, requestPhoneNotifs, showPopupNotif, shouldPromptBanner, dismissPromptBanner } from './notify.js?v=36';
import { applyTheme, openThemeModal } from './theme.js?v=36';
import * as pub from './pages/public.js?v=36';
import * as shop from './pages/shop.js?v=36';
import * as acc from './pages/account.js?v=36';
import * as adm from './pages/admin.js?v=36';
import * as adm2 from './pages/admin2.js?v=36';
import * as adm3 from './pages/admin3.js?v=36';
import './chat.js?v=36';

const cameFrom = location.search + location.hash; // detect both PKCE (?code=) and hash email-verification links
let verifyToasted = false;
const A = { auth: true };
const S = (area) => ({ auth: true, area });
const routes = [
  ['/', pub.home], ['/how', pub.how], ['/agree', pub.agree], ['/prices', pub.prices], ['/stories', pub.stories], ['/partners', pub.partners],
  ['/about', pub.about], ['/help', pub.help], ['/contact', pub.help], ['/terms', pub.terms], ['/privacy', pub.privacy],
  ['/login', pub.login], ['/register', pub.register], ['/forgot', pub.forgot], ['/reset', pub.reset],
  ['/shop', shop.shop], ['/shop/c/:id', shop.category], ['/product/:id', shop.product], ['/search', shop.search], ['/cart', shop.cartPage],
  ['/review', shop.review, A], ['/handoff/:id', shop.handoff, A], ['/sent/:id', shop.sent, A],
  ['/watch', acc.watch, A], ['/account', acc.profile, A], ['/account/profile/edit', acc.profileEdit, A],
  ['/account/orders', acc.orders, A], ['/account/orders/:id', acc.orderDetail, A],
  ['/account/notifications', acc.notifications, A], ['/account/messages', acc.messages, A],
  ['/admin/login', adm.adminLogin],
  ['/admin', adm.dashboard, S('staff-any')], ['/admin/orders', adm.orders, S('orders')], ['/admin/orders/:id', adm.orderDetail, S('orders')],
  ['/admin/products', adm.products, S('products')], ['/admin/products/new', adm.productForm, S('products')], ['/admin/products/:id', adm.productForm, S('products')],
  ['/admin/categories', adm.categories, S('categories')], ['/admin/pricing', adm.pricing, S('pricing')],
  ['/admin/customers', adm.customers, S('customers')], ['/admin/customers/:id', adm.customerProfile, S('customers')],
  ['/admin/reports', adm.reports, S('reports')], ['/admin/staff', adm.staff, S('staff')], ['/admin/settings', adm.settings, S('settings')],
  ['/admin/privacy', adm.privacyAudit, S('settings')], ['/admin/profile', adm.adminProfile, S('staff-any')],
  ['/admin/trip', adm2.trip, S('orders')], ['/admin/messages', adm2.messages, S('messages')], ['/admin/reviews', adm2.reviews, S('settings')],
  ['/admin/partners', adm2.partners, S('settings')], ['/admin/discounts', adm2.discounts, S('settings')], ['/admin/flyer', adm3.flyer, S('settings')],
];
const ADMIN_NAV = [
  ['/admin', 'Dashboard', 'staff-any'], ['/admin/orders', 'Orders', 'orders'], ['/admin/trip', 'Trip planner', 'orders'],
  ['/admin/messages', 'Messages', 'messages'], ['/admin/products', 'Products', 'products'], ['/admin/categories', 'Categories', 'categories'],
  ['/admin/pricing', 'Internal pricing', 'pricing'], ['/admin/customers', 'Customers', 'customers'], ['/admin/reviews', 'Reviews & photos', 'settings'],
  ['/admin/partners', 'Partners', 'settings'], ['/admin/discounts', 'Discounts', 'settings'], ['/admin/reports', 'Reports', 'reports'],
  ['/admin/flyer', 'Flyer maker', 'settings'], ['/admin/staff', 'Staff accounts', 'staff'], ['/admin/settings', 'Business settings', 'settings'],
  ['/admin/privacy', 'Privacy & audit', 'settings'], ['/admin/profile', 'My profile', 'staff-any'],
];
const allowed = (area) => (area === 'staff-any' ? state.isStaff : area === 'pricing' || area === 'reports' ? can('settings') : can(area));
let leaveFns = [], installEvent = null, welcomeChecked = false, notifChan = null;

function match(path) {
  const parts = path.split('/').filter(Boolean);
  for (const [pat, fn, opts = {}] of routes) {
    const pp = pat.split('/').filter(Boolean);
    if (pp.length !== parts.length) continue;
    const params = {};
    if (pp.every((seg, i) => seg.startsWith(':') ? ((params[seg.slice(1)] = decodeURIComponent(parts[i])), true) : seg === parts[i])) return { fn, opts, params };
  }
  return null;
}

// ------------------------------------------------------------ shell (menu, tabs, footer)
function renderShell() {
  const loggedIn = !!state.session;
  const { path } = hashParts();
  const onAdmin = path.startsWith('/admin');
  const links = [['/', 'Home'], ['/shop', 'Shop'], ['/how', 'How it works'], ['/help', 'Help']];
  const banner = setting('banner_text');
  const phone = setting('contact_phone'), email = setting('contact_email');
  document.body.classList.toggle('has-tabs', loggedIn && !onAdmin);
  $('#app').innerHTML = h`
    <header class="topbar"><div class="wrap">
      <a class="brand" href="#/"><img src="icons/bweretsa-icon.jpg" alt="" width="34" height="34"><span>${SITE_NAME}</span></a>
      <button class="menu-btn" id="menuBtn" aria-label="Menu" aria-expanded="false">&#9776;</button>
      <nav class="nav" id="nav" aria-label="Main">
        ${links.map(([p, t]) => h`<a href="#${p}" data-p="${p}">${t}</a>`)}
        <a class="link-icon" href="#/cart" data-p="/cart" aria-label="Cart">&#128722; Cart<span class="badge-count" id="cartCount" ${cart.count() ? '' : 'hidden'}>${cart.count()}</span></a>
        <a class="link-icon" href="#/stories" data-p="/stories" aria-label="Testimonials">&#11088; Testimonials</a>
        <button class="link link-icon" id="themeBtn" type="button" aria-label="Theme and background" title="Change theme or background photo">&#127912; Theme</button>
        ${loggedIn ? h`
          <button class="link" id="bellBtn" aria-label="Notifications">&#128276;<span class="badge-count" id="bellCount" ${state.unread ? '' : 'hidden'}>${state.unread}</span></button>
          <a href="#/account/orders" data-p="/account/orders">My orders</a>
          <a href="#/account" data-p="/account">Profile</a>
          ${state.isStaff ? h`<a href="#/admin" data-p="/admin">Admin panel</a>` : ''}
          <button class="link" id="logoutBtn">Sign out</button>` : h`<a class="btn sm" href="#/login" data-p="/login">Sign in</a>`}
        <button class="link" id="installBtn" hidden>Install app</button>
      </nav>
    </div></header>
    ${banner ? h`<div class="banner" role="status">${banner}</div>` : ''}
    <div class="banner" id="offlineBanner" role="status" ${state.offline ? '' : 'hidden'} style="background:#1e293b;color:#f8fafc;font-weight:600;font-size:.86rem">Offline mode &mdash; you can browse products, change your theme, and build your order. It will sync once you're back online.</div>
    ${loggedIn && shouldPromptBanner() ? h`<div class="banner" id="notifBanner" role="region" aria-label="Enable notifications" style="background:#FFF1D6;color:#0B2545;display:flex;gap:10px;align-items:center;justify-content:center;flex-wrap:wrap">
      <span>&#128276; Allow pop-up alerts while open (order &amp; reply emails also arrive when closed)</span>
      <button type="button" class="btn sm" id="enableNotifBannerBtn">Allow notifications</button>
      <button type="button" class="btn sm ghost" id="dismissNotifBannerBtn">Later</button>
    </div>` : ''}
    <main><div class="wrap" id="outlet"></div></main>
    <footer class="foot"><div class="wrap">
      <b>${SITE_NAME}</b> &middot; ${TAGLINE}<br>
      Mitundu Market &middot; Lilongwe Town &middot; Bunda, Lilongwe, Malawi<br>
      ${phone ? h`Business phone: <a href="tel:${phone}">${phone}</a> &middot; ` : ''}${email ? h`<a href="mailto:${email}">${email}</a> &middot; ` : ''}<a href="#/help">Help</a> &middot; <a href="#/terms">Terms</a> &middot; <a href="#/privacy">Privacy</a> &middot; <a href="#/admin/login">Admin sign in</a>
      <div class="small" style="margin-top:6px">No online payment. You pay the business directly, outside the app.</div>
    </div></footer>
    <nav class="tabs" aria-label="App tabs">
      <a href="#/" data-p="/"><b>&#8962;</b>Home</a>
      <a href="#/shop" data-p="/shop"><b>&#128717;</b>Shop</a>
      <a href="#/cart" data-p="/cart"><b>&#128722;</b>Cart<span class="tab-badge" id="tabCartCount" ${cart.count() ? '' : 'hidden'}>${cart.count()}</span></a>
      <a href="#/account/orders" data-p="/account/orders"><b>&#128230;</b>Orders</a>
      <a href="#/account" data-p="/account"><b>&#128100;</b>Profile</a>
    </nav>`.toString();
  if (installEvent) $('#installBtn').hidden = false;
  highlightNav();
}
function highlightNav() {
  const { path } = hashParts();
  const act = (a) => {
    const p = a.dataset.p;
    if (p === path) return true;
    if (p === '/shop' && (path.startsWith('/shop/') || path.startsWith('/product/') || path === '/search')) return true;
    if (p === '/cart' && (path === '/review' || path.startsWith('/sent/'))) return true;
    return p !== '/' && p !== '/admin' && path.startsWith(p + '/');
  };
  $$('#nav [data-p], .tabs [data-p], .side [data-p]').forEach((a) => a.classList.toggle('active', act(a)));
}
function updateBadges() {
  const count = cart.count();
  const c = $('#bellCount'); if (c) { c.textContent = state.unread; c.hidden = !state.unread; }
  const k = $('#cartCount'); if (k) { k.textContent = count; k.hidden = !count; }
  const tk = $('#tabCartCount'); if (tk) { tk.textContent = count; tk.hidden = !count; }
}

// ------------------------------------------------------------ routing
async function route() {
  leaveFns.forEach((f) => { try { f(); } catch { /* ignore */ } }); leaveFns = [];
  const { path, query } = hashParts();
  const m = match(path);
  const outlet = $('#outlet');
  if (!outlet) return;
  const wantTabs = !!state.session && !path.startsWith('/admin');
  if (document.body.classList.contains('has-tabs') !== wantTabs) { renderShell(); return route(); }
  window.scrollTo(0, 0);
  $('#nav')?.classList.remove('open');
  if (!m) { outlet.innerHTML = '<div class="card center"><h2>Page not found</h2><p><a class="btn" href="#/">Go to the home page</a></p></div>'; return; }
  if (m.opts.auth && !state.session) {
    go((path.startsWith('/admin') ? '/admin/login?next=' : '/login?next=') + encodeURIComponent(path)); return;
  }
  if (m.opts.area && !allowed(m.opts.area)) {
    outlet.innerHTML = '<div class="card center narrow"><h2>Staff area</h2><p>Your account does not have access to this page. If you think this is a mistake, ask the owner.</p><a class="btn" href="#/">Home</a></div>'; return;
  }
  if (state.session && state.customer && !state.isStaff && !welcomeChecked && !state.customer.welcome_video_seen && introVideo() && path !== '/watch') {
    welcomeChecked = true; go('/watch'); return;
  }
  welcomeChecked = true;
  if (path.startsWith('/admin') && path !== '/admin/login') {
    outlet.innerHTML = h`<div class="admin"><nav class="side no-print" aria-label="Staff menu">${ADMIN_NAV.filter(([, , a]) => allowed(a)).map(([p, t]) => h`<a href="#${p}" data-p="${p}">${t}</a>`)}</nav><div id="view"></div></div>`.toString();
  } else outlet.innerHTML = '<div id="view"></div>';
  const view = $('#view');
  view.innerHTML = '<p class="loading">Loading...</p>';
  highlightNav();
  const ctx = { view, params: m.params, query, onLeave: (f) => leaveFns.push(f), render: (r) => { view.innerHTML = String(r); } };
  document.title = SITE_NAME;
  try { await m.fn(ctx); } catch (e) {
    console.error(e);
    view.innerHTML = h`<div class="card"><h2>Sorry, something went wrong</h2><p class="err">${errMsg(e)}</p><p><button class="btn" onclick="location.reload()">Try again</button></p></div>`.toString();
  }
  highlightNav(); updateBadges();
}

// ------------------------------------------------------------ session and notifications
async function loadCustomer() {
  if (!state.session) { state.customer = null; state.role = 'customer'; state.isStaff = false; return; }
  const { data } = await sb.from('customers').select('*').eq('user_id', state.session.user.id).maybeSingle();
  state.customer = data || null;
  state.role = data && data.account_status === 'active' ? data.role : 'customer';
  state.isStaff = state.role !== 'customer';
}
export async function refreshCustomer() { await loadCustomer(); renderShell(); }
async function loadNotifs() {
  if (!state.session) { state.notifs = []; state.unread = 0; return; }
  const { data } = await sb.from('notifications').select('*').order('created_at', { ascending: false }).limit(40);
  state.notifs = data || [];
  state.unread = state.notifs.filter((n) => !n.read).length;
}
function listenNotifs() {
  if (notifChan) { sb.removeChannel(notifChan); notifChan = null; }
  if (!state.session) return;
  const uid = state.session.user.id;
  notifChan = sb.channel('notifs-' + uid)
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notifications', filter: 'user_id=eq.' + uid }, (p) => {
      state.notifs.unshift(p.new);
      state.unread++;
      updateBadges();
      toast(p.new.text);
      showPopupNotif(p.new);
    }).subscribe();
}
function openBell() {
  let panel = $('#notifPanel');
  if (panel) { panel.remove(); return; }
  const perm = notifPermission();
  const topControl = perm === 'default'
    ? `<div class="n" style="background:#FFF1D6;display:flex;gap:8px;align-items:center;justify-content:space-between;flex-wrap:wrap"><span>Get phone pop-up alerts</span><button type="button" class="btn sm" data-enable-notif>Allow</button></div>`
    : perm === 'granted'
      ? `<div class="n" style="display:flex;gap:8px;align-items:center;justify-content:space-between"><small class="ok">Phone alerts: ON</small><button type="button" class="btn sm ghost" data-test-notif>Test alert</button></div>`
      : perm === 'denied'
        ? `<div class="n"><small class="err">Phone alerts are blocked in browser settings. Enable them in Site Settings to receive pop-ups.</small></div>`
        : '';
  panel = document.createElement('div'); panel.id = 'notifPanel'; panel.className = 'notif-panel';
  panel.innerHTML = topControl + (state.notifs.length
    ? state.notifs.slice(0, 12).map((n) => `<a class="n ${n.read ? '' : 'unread'}" href="${esc(n.link || '#/account/notifications')}">${esc(n.text)}<br><small>${esc(fmtDateTime(n.created_at))}</small></a>`).join('')
    : '<p class="center muted" style="padding:16px">No notifications yet.</p>') + '<a class="n center" href="#/account/notifications"><b>See all notifications</b></a>';
  document.body.appendChild(panel);
  panel.addEventListener('click', async (e) => {
    if (e.target.closest('[data-enable-notif]')) {
      e.stopPropagation();
      const res = await requestPhoneNotifs();
      panel.remove();
      $('#notifBanner')?.remove();
      if (res === 'granted') toast('Phone notifications enabled!', 'success');
      else if (res === 'denied') toast('Notifications were blocked. You can allow them in browser settings.', 'error');
      return;
    }
    if (e.target.closest('[data-test-notif]')) {
      e.stopPropagation();
      await showPopupNotif({ type: 'message', title: 'Bweretsa Express', text: 'Test alert: pop-up notifications are working!', link: state.isStaff ? '#/admin/orders' : '#/account/orders' });
      panel.remove();
      return;
    }
    panel.remove();
  });
  if (state.unread) {
    state.unread = 0; state.notifs.forEach((n) => { n.read = true; }); updateBadges();
    sb.from('notifications').update({ read: true }).eq('user_id', state.session.user.id).eq('read', false).then(() => {});
  }
}

function setupScreen(msg) {
  $('#app').innerHTML = h`<div class="wrap narrow" style="padding:40px 16px"><div class="card">
    <h2>Almost ready</h2><p>${msg}</p>
    <ol><li>Open <b>js/config.js</b> and paste your Supabase project URL and anon key.</li>
    <li>Run <b>supabase/schema.sql</b> in the Supabase SQL Editor.</li>
    <li>Upload the files again and refresh this page.</li></ol>
    <p class="small muted">The step-by-step guide is in README.md.</p></div></div>`.toString();
}

function withTimeout(promise, ms) {
  let timer;
  return Promise.race([
    promise.finally(() => clearTimeout(timer)),
    new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error('timeout')), ms);
    }),
  ]);
}

function showBootError(msg) {
  const el = $('#app');
  if (!el) return;
  el.innerHTML = h`<div class="wrap narrow" style="padding:40px 16px"><div class="card center">
    <h2>Having trouble loading</h2>
    <p class="muted">${msg || 'Your internet connection may be slow or an old saved version is stuck.'}</p>
    <p style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap">
      <button type="button" class="btn" id="bootRetryBtn">Try again</button>
      <button type="button" class="btn ghost" id="bootResetBtn">Reset cache &amp; reload</button>
    </p>
  </div></div>`.toString();
  $('#bootRetryBtn')?.addEventListener('click', () => location.reload());
  $('#bootResetBtn')?.addEventListener('click', async () => {
    try {
      if ('serviceWorker' in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((r) => r.unregister()));
      }
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
    } catch { /* ignore */ }
    location.reload();
  });
}

// ------------------------------------------------------------ start
async function boot() {
  window.__bxBooted = true;
  restorePublicData();
  applyTheme();
  if (!configured) { setupScreen('The app does not know your database yet.'); return; }
  state.offline = !navigator.onLine || !sb;
  let publicSyncDone = false;
  let bgPublicPromise = null;
  if (!state.offline) {
    bgPublicPromise = loadPublicData().then(() => {
      publicSyncDone = true;
      state.offline = false;
      applyTheme();
      const ob = $('#offlineBanner'); if (ob) ob.hidden = true;
    }).catch((e) => {
      console.warn('Starting in offline mode:', errMsg(e));
      state.offline = true;
    });
    try { await withTimeout(bgPublicPromise, 3500); } catch { /* render immediately; finish sync in background */ }
  }
  applyTheme();
  if (sb && !state.offline) {
    try {
      const { data } = await withTimeout(sb.auth.getSession(), 3000);
      state.session = data?.session || null;
      if (state.session) {
        await withTimeout(Promise.allSettled([loadCustomer(), loadNotifs()]), 3000);
      }
    } catch (e) {
      console.warn('Session skipped during slow start:', errMsg(e));
    }
  }
  renderShell();
  if (sb && !state.offline) listenNotifs();
  await route();
  if (bgPublicPromise && !publicSyncDone) {
    bgPublicPromise.then(() => {
      if (publicSyncDone && hashParts().path === '/') {
        renderShell();
        route().catch(() => {});
      }
    }).catch(() => {});
  }
  const pendingReset = (() => { try { return sessionStorage.getItem('bx_pending_reset') === '1'; } catch { return false; } })();
  const isRecovery = /type=recovery|#\/reset/.test(cameFrom) || (pendingReset && /[?&]code=/.test(cameFrom));
  if (isRecovery && state.session) {
    try { sessionStorage.removeItem('bx_pending_reset'); } catch { /* ignore */ }
    go('/reset');
  } else if (!isRecovery && /type=signup|type=email|type=magiclink|[?&]code=/.test(cameFrom) && state.session && !verifyToasted) {
    verifyToasted = true;
    toast('Your email is verified. Welcome!', 'success');
  }

  if (sb) {
    sb.auth.onAuthStateChange(async (event, session) => {
      if (event === 'INITIAL_SESSION') return;
      if (event === 'TOKEN_REFRESHED') {
        if (session) state.session = session;
        return;
      }
      state.session = session; welcomeChecked = false;
      try { await loadCustomer(); await loadNotifs(); listenNotifs(); } catch { /* ignore offline */ }
      renderShell();
      if (event === 'PASSWORD_RECOVERY' || (event === 'SIGNED_IN' && isRecovery)) {
        try { sessionStorage.removeItem('bx_pending_reset'); } catch { /* ignore */ }
        go('/reset');
        return;
      }
      if (event === 'SIGNED_IN' && !isRecovery && /type=signup|type=email|type=magiclink|[?&]code=/.test(cameFrom) && !verifyToasted) {
        verifyToasted = true;
        toast('Your email is verified. Welcome!', 'success');
      }
      await route();
    });
  }
  window.addEventListener('hashchange', route);
  window.addEventListener('cartchange', updateBadges);
  window.addEventListener('offline', () => {
    state.offline = true;
    const ob = $('#offlineBanner'); if (ob) ob.hidden = false;
  });
  window.addEventListener('online', async () => {
    state.offline = !sb;
    const ob = $('#offlineBanner'); if (ob) ob.hidden = !state.offline;
    if (sb) {
      try { await loadPublicData(); applyTheme(); await queue.flush(); } catch { /* retry next time */ }
    }
  });
  if (sb && navigator.onLine) queue.flush();
  document.addEventListener('click', async (e) => {
    if (e.target.closest('#menuBtn')) { const n = $('#nav'); const open = n.classList.toggle('open'); $('#menuBtn').setAttribute('aria-expanded', open); }
    else if (e.target.closest('#themeBtn')) { $('#nav')?.classList.remove('open'); openThemeModal(); }
    else if (e.target.closest('#logoutBtn')) { await acc.signOutFlow(); }
    else if (e.target.closest('#bellBtn')) { e.stopPropagation(); openBell(); }
    else if (e.target.closest('#enableNotifBannerBtn')) {
      const res = await requestPhoneNotifs();
      $('#notifBanner')?.remove();
      if (res === 'granted') toast('Phone notifications enabled!', 'success');
      else if (res === 'denied') toast('Notifications were blocked. You can allow them in browser settings.', 'error');
      else if (res === 'unsupported') toast('This browser does not support pop-up notifications.', 'error');
    }
    else if (e.target.closest('#dismissNotifBannerBtn')) { dismissPromptBanner(); $('#notifBanner')?.remove(); }
    else if (e.target.closest('#installBtn') && installEvent) { installEvent.prompt(); installEvent = null; $('#installBtn').hidden = true; }
    else if (!e.target.closest('#notifPanel')) $('#notifPanel')?.remove();
  });
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvent = e; const b = $('#installBtn'); if (b) b.hidden = false; });
  if (navigator.onLine) {
    setTimeout(() => {
      fetch(apiUrl('/health'), { method: 'GET', mode: 'cors' }).catch(() => {});
    }, 1500);
  }
  if ('serviceWorker' in navigator && location.protocol.startsWith('http') && !isNativeApp()) {
    const hadController = Boolean(navigator.serviceWorker.controller);
    let reloaded = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (hadController && !reloaded) {
        reloaded = true;
        location.reload();
      }
    });
    setTimeout(() => {
      navigator.serviceWorker.register('/sw.js?v=36', { updateViaCache: 'none' }).then((reg) => { reg.update().catch(() => {}); }).catch(() => {});
    }, 2000);
    navigator.serviceWorker.addEventListener('message', (e) => {
      if (e.data?.type === 'BX_NAV' && typeof e.data.link === 'string') {
        const l = e.data.link;
        if (l.startsWith('#')) location.hash = l;
        else if (l.startsWith('/')) go(l);
      }
    });
  }
}
boot().catch((e) => {
  console.error('Boot failed:', e);
  showBootError(errMsg(e));
});
